# Deploy GymWork

Локальная репетиция: nginx — единая точка входа; `/api/` направляется в Express backend:5000, остальные адреса — в frontend:3000. Облачная БД Supabase доступна backend по HTTPS, отдельного db-контейнера нет.

| Сервис | Технология | Внутренний порт | Назначение |
|---|---|---:|---|
| nginx | nginx | 80, 443 | HTTPS и reverse proxy |
| frontend | React + Vite build + nginx | 3000 | Статические файлы |
| backend | Node.js + Express | 5000 | API |
| Supabase | Cloud PostgreSQL + Auth + templates | облачный | Данные и авторизация |

Переменные: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_URL`. Значения не добавлять в Git.

Запуск: `docker compose up --build -d`; остановка: `docker compose down`.
