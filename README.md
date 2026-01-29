# Duble Cost Portal

Внутренний портал учета затрат по проектам с ролями доступа, CRUD справочников и базовыми отчетами.

## Экспериментальный режим: все в одном контейнере
В этом режиме внутри одного контейнера запускаются MySQL‑совместимый сервер (MariaDB) + backend + nginx + frontend.
Если контейнер падает с ошибкой доступа к root, удалите volume с данными MariaDB (`duble-mysql-data`) или задайте корректный `MYSQL_ROOT_PASSWORD`.

### Быстрый старт
1) Скопируйте `.env.example` в `.env` и заполните значения.
2) Запуск:
   ```bash
   docker compose up -d --build
   ```
3) Первый admin будет создан автоматически, если заданы `ADMIN_USER` и `ADMIN_PASS`.

Контейнер сам применяет миграции при старте.

### Продакшн порт
- В `docker-compose.yml` поменяйте `8080:80` на `80:80`.

## Локальная разработка
```bash
# backend
cd backend
npm install
npm run dev

# frontend
cd ../frontend
npm install
npm run dev
```

## Конфигурация
Все секреты только в `.env`.

Обязательные переменные:
- `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_DB`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_ROOT_PASSWORD`
- `JWT_SECRET`

Дополнительно:
- `JWT_EXPIRES_IN` (по умолчанию `8h`)
- `ADMIN_USER`, `ADMIN_PASS` для seed admin

## Авторизация
Используется JWT access token (по умолчанию 8 часов). Токен хранится в `localStorage` (для внутреннего сервиса). Все запросы идут на `/api` с `Authorization: Bearer`.

## Роли
- admin: полный доступ (справочники, затраты, отчеты, пользователи)
- research: доступ к данным своего отдела, проекты только просмотр
- promo: доступ к данным своего отдела, проекты только просмотр

## Примеры API
```bash
# login
curl -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"secret"}'

# создать проект (admin)
curl -X POST http://localhost:8080/api/projects \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{"code":"PRJ-001","name":"Сайт","customer_name":"Acme"}'

# отчет с разбивкой
curl -X GET "http://localhost:8080/api/reports/balance?from=2026-01-01&to=2026-12-31&breakdown=project,month" \
  -H "Authorization: Bearer <TOKEN>"
```

## Тесты (backend)
```bash
cd backend
npm install
npm test
```

## Структура
- `backend/` — API и миграции
- `frontend/` — SPA (React + Vite)
- `nginx/nginx.conf` — reverse proxy
- `migrations/` — SQL миграции
- `scripts/db_init.sql` — инициализация БД и пользователя (для внешней MySQL при возврате к multi-container)
