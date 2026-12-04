import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.warn('Supabase backend is not configured. Fill backend/.env before using API.');
}
export const db = createClient(url || 'https://example.supabase.co', serviceKey || 'missing', {
  auth: { persistSession: false, autoRefreshToken: false }
});
export const publicDb = createClient(url || 'https://example.supabase.co', process.env.SUPABASE_ANON_KEY || 'missing', {
  auth: { persistSession: false, autoRefreshToken: false }
});
