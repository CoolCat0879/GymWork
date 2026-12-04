
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { db, publicDb } from './store.js';

const app = express();
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: true, allowedHeaders: ['Content-Type', 'Authorization'] }));
app.use(express.json({ limit: '1mb' }));

const asyncRoute = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

async function auth(req, res, next) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Требуется авторизация' });
  const { data, error } = await publicDb.auth.getUser(token);
  if (error || !data?.user) return res.status(401).json({ error: 'Недействительная сессия' });
  req.user = data.user;
  const { data: profile } = await db.from('profiles').select('id,email,full_name,role').eq('id', req.user.id).maybeSingle();
  req.profile = profile || { id: req.user.id, email: req.user.email, role: 'user', full_name: '' };
  next();
}
function admin(req, res, next) {
  if (req.profile?.role !== 'admin') return res.status(403).json({ error: 'Доступ только для администратора' });
  next();
}
app.get('/api/health', (req,res) => res.json({ ok: true, service: 'GymWork API' }));
app.use('/api', auth);

app.get('/api/me', (req,res) => res.json({ profile: req.profile }));
app.get('/api/conditions', asyncRoute(async (req,res) => {
  const { data, error } = await db.from('conditions').select('*').order('id');
  if (error) throw error; res.json(data);
}));
app.get('/api/exercises', asyncRoute(async (req,res) => {
  const { data, error } = await db.from('exercises').select('*').order('name');
  if (error) throw error; res.json(data);
}));

app.get('/api/trainings', asyncRoute(async (req,res) => {
  const { data, error } = await db.from('trainings')
    .select('*, conditions(name), training_exercises(*, sets(*))')
    .eq('user_id', req.user.id).order('training_date', { ascending: false });
  if (error) throw error; res.json(data);
}));

app.post('/api/trainings', asyncRoute(async (req,res) => {
  const { training_date, condition_id, title, notes, exercises = [] } = req.body;
  if (!training_date || !condition_id || !Array.isArray(exercises)) return res.status(400).json({ error: 'Заполните дату, условие и упражнения' });
  const { data: training, error } = await db.from('trainings').insert({
    user_id: req.user.id, training_date, condition_id: Number(condition_id),
    title: String(title || 'Тренировка').slice(0,100), notes: String(notes || '').slice(0,1000)
  }).select().single();
  if (error) throw error;
  try {
    for (let i=0; i<exercises.length; i++) {
      const ex = exercises[i];
      if (!ex.exercise_name?.trim()) continue;
      const { data: te, error: teError } = await db.from('training_exercises').insert({
        training_id: training.id, exercise_id: ex.exercise_id || null,
        exercise_name: String(ex.exercise_name).slice(0,100), position: i
      }).select().single();
      if (teError) throw teError;
      const sets = (ex.sets || []).map((s,j) => ({
        training_exercise_id: te.id, set_number: j+1,
        weight: Math.max(0, Number(s.weight) || 0),
        repetitions: Math.max(0, Math.floor(Number(s.repetitions) || 0))
      }));
      if (sets.length) { const { error: sError } = await db.from('sets').insert(sets); if (sError) throw sError; }
    }
  } catch (e) {
    await db.from('trainings').delete().eq('id', training.id).eq('user_id', req.user.id);
    throw e;
  }
  res.status(201).json({ id: training.id });
}));

app.put('/api/trainings/:id', asyncRoute(async (req,res) => {
  const { training_date, condition_id, title, notes, exercises = [] } = req.body;
  const { data: training, error } = await db.from('trainings').update({
    training_date, condition_id: Number(condition_id), title: String(title || 'Тренировка').slice(0,100),
    notes: String(notes || '').slice(0,1000), updated_at: new Date().toISOString()
  }).eq('id', req.params.id).eq('user_id', req.user.id).select().maybeSingle();
  if (error) throw error;
  if (!training) return res.status(404).json({ error: 'Тренировка не найдена' });
  const { error: delError } = await db.from('training_exercises').delete().eq('training_id', training.id);
  if (delError) throw delError;
  for (let i=0; i<exercises.length; i++) {
    const ex = exercises[i]; if (!ex.exercise_name?.trim()) continue;
    const { data: te, error: teError } = await db.from('training_exercises').insert({
      training_id: training.id, exercise_id: ex.exercise_id || null,
      exercise_name: String(ex.exercise_name).slice(0,100), position: i
    }).select().single();
    if (teError) throw teError;
    const sets = (ex.sets || []).map((s,j) => ({ training_exercise_id: te.id, set_number:j+1,
      weight: Math.max(0, Number(s.weight)||0), repetitions: Math.max(0, Math.floor(Number(s.repetitions)||0)) }));
    if (sets.length) { const { error: se } = await db.from('sets').insert(sets); if (se) throw se; }
  }
  res.json({ ok: true });
}));

app.delete('/api/trainings/:id', asyncRoute(async (req,res) => {
  const { error, count } = await db.from('trainings').delete({ count:'exact' })
    .eq('id', req.params.id).eq('user_id', req.user.id);
  if (error) throw error; res.json({ ok: true, count });
}));

// Маршруты шаблонов тренировок

app.get('/api/templates', asyncRoute(async (req, res) => {
  const { data, error } = await db
    .from('training_templates')
    .select('*')
    .eq('user_id', req.user.id)
    .order('created_at', { ascending: false });

  if (error) throw error;
  res.json(data || []);
}));

app.post('/api/templates', asyncRoute(async (req, res) => {
  const name = String(req.body.name || '').trim();
  const description = String(req.body.description || '').trim();

  if (!name) {
    return res.status(400).json({ error: 'Введите название шаблона' });
  }

  const { data, error } = await db
    .from('training_templates')
    .insert({
      user_id: req.user.id,
      name: name.slice(0, 100),
      description: description.slice(0, 1000)
    })
    .select()
    .single();

  if (error) throw error;
  res.status(201).json(data);
}));

app.delete('/api/templates/:id', asyncRoute(async (req, res) => {
  const { error } = await db
    .from('training_templates')
    .delete()
    .eq('id', req.params.id)
    .eq('user_id', req.user.id);

  if (error) throw error;
  res.json({ ok: true });
}));

// Admin API: role is read from profiles using the service key, never trusted from browser.
app.get('/api/admin/users', admin, asyncRoute(async (req,res) => {
  const { data, error } = await db.from('profiles').select('id,email,full_name,role,created_at').order('created_at',{ascending:false});
  if (error) throw error; res.json(data);
}));
app.get('/api/admin/exercises', admin, asyncRoute(async (req,res) => {
  const { data, error } = await db.from('exercises').select('*').order('name');
  if (error) throw error; res.json(data);
}));
app.post('/api/admin/exercises', admin, asyncRoute(async (req,res) => {
  const name = String(req.body.name || '').trim();
  if (!name) return res.status(400).json({ error:'Введите название упражнения' });
  const { data, error } = await db.from('exercises').insert({ name:name.slice(0,100), muscle_group:String(req.body.muscle_group||'Общее').slice(0,60) }).select().single();
  if (error) throw error; res.status(201).json(data);
}));
app.delete('/api/admin/exercises/:id', admin, asyncRoute(async (req,res) => {
  const { error } = await db.from('exercises').delete().eq('id',req.params.id);
  if (error) throw error; res.json({ ok:true });
}));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: err.message || 'Внутренняя ошибка сервера' });
});
const port = Number(process.env.PORT || 5000);
app.listen(port, '0.0.0.0', () => console.log(`GymWork API listening on ${port}`));
