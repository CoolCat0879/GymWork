# GymWork

Веб-приложение для учета тренировок по троеборью. Frontend и Backend разделены, данные и авторизация хранятся в Supabase.

## Возможности
- Регистрация и вход через Supabase Auth.
- Роли `user` и `admin`. Админская панель доступна только после серверной проверки роли.
- Создание, просмотр, изменение и удаление тренировок.
- Упражнения и подходы с весом и повторениями.
- Автоматический расчет объема: вес × повторения, сумма по всем подходам.
- История, календарь, статистика и сравнение четырех условий: зал, дом, улица, горы.
- Администратор может просматривать пользователей и управлять справочником упражнений.
- Tailwind CSS, адаптивный интерфейс.
- Docker Compose + nginx для локальной репетиции деплоя по `https://gymwork.localhost`.

## 1. Что установить
- Node.js 20+
- Git (необязательно)
- Docker Desktop (для запуска через Docker)
- Visual Studio Code
- Аккаунт Supabase

## 2. Создание облачной базы Supabase
1. Создайте проект в https://supabase.com/dashboard.
2. Откройте SQL Editor → New query.
3. Скопируйте весь файл `database/schema.sql`, нажмите Run.
4. Откройте Project Settings → API. Скопируйте Project URL и `anon/public` key.
5. Скопируйте `service_role` key (секретный; никому не отправляйте и не добавляйте в frontend).
6. В Supabase → Authentication → URL Configuration добавьте `http://localhost:5173` и `https://gymwork.localhost` в Redirect URLs. В Site URL укажите `http://localhost:5173`.

## 3. Настройка переменных окружения
Создайте:
- `frontend/.env` по примеру `frontend/.env.example`
- `backend/.env` по примеру `backend/.env.example`

Вставьте реальные значения Supabase. `SUPABASE_SERVICE_ROLE_KEY` хранится ТОЛЬКО в backend/.env. Не публикуйте `.env`.

## 4. Запуск для разработки (самый простой)
Откройте папку GymWork в VS Code.
Откройте два терминала.

Терминал №1:
```bash
cd backend
npm install
npm run dev
```

Терминал №2:
```bash
cd frontend
npm install
npm run dev
```
Откройте `http://localhost:5173`.

## 5. Первый администратор
1. Зарегистрируйте обычную учетную запись через сайт.
2. В Supabase → SQL Editor выполните запрос, заменив email:
```sql
update public.profiles
set role = 'admin'
where email = 'ВАШ_EMAIL_ПРИ_РЕГИСТРАЦИИ';
```
3. Выйдите из аккаунта и войдите снова. Пункт «Админ-панель» появится в боковом меню.
Роль нельзя назначить через форму регистрации. Сервер проверяет роль в базе при каждом admin-запросе.

## 6. Запуск через Docker и nginx (по методичке)
Для HTTPS локально нужен mkcert. В PowerShell от имени администратора:
```powershell
winget install FiloSottile.mkcert
mkcert -install
```
В корне проекта:
```powershell
mkdir deploy\certs
cd deploy\certs
mkcert -cert-file gymwork.localhost.pem -key-file gymwork.localhost-key.pem gymwork.localhost
cd ..\..
```
Скопируйте корневой `.env.example` в `.env` и заполните `SUPABASE_URL` и `SUPABASE_ANON_KEY` (они используются для сборки frontend).
Также создайте `deploy/.env` по примеру `deploy/.env.example` и заполните все три значения, включая секретный `SUPABASE_SERVICE_ROLE_KEY` (он нужен backend).
Затем:
```bash
docker compose up --build -d
```
Откройте `https://gymwork.localhost`. Остановить:
```bash
docker compose down
```
Проверить:
```bash
docker compose ps
docker compose logs backend
docker compose logs frontend
```
Порты наружу опубликованы только у nginx. Supabase — облачная база, отдельный контейнер БД не нужен.

## Структура
```text
GymWork/
├── .github/workflows/build.yml
├── backend/                 # Express API
│   ├── server.js
│   ├── store.js
│   ├── package.json
│   ├── Dockerfile
│   └── .env.example
├── database/schema.sql      # Supabase схема и RLS
├── deploy/
│   ├── nginx/nginx.conf
│   ├── certs/                # локальные сертификаты, не коммитить
│   ├── .env.example
│   └── README.md
├── frontend/
│   ├── pages/index.html
│   ├── assets/
│   ├── src/
│   ├── package.json
│   ├── tailwind.config.js
│   ├── vite.config.js
│   ├── Dockerfile
│   └── .env.example
├── docker-compose.yml
└── .gitignore
```

## Важно
- Не вставляйте `service_role` ключ в frontend и не отправляйте его другим людям.
- Администратор назначается только вручную в Supabase SQL Editor.
- Это учебный проект. Перед публикацией для реальных пользователей нужны аудит безопасности, политика конфиденциальности, резервное копирование и проверка требований законодательства о персональных данных.
