# Казанская афиша

Учебное приложение: каталог событий Казани. Frontend ходит в существующий API Kazan Events, своей серверной логики у него нет.

## Технологии

- PostgreSQL 17 с PostGIS 3.6
- FastAPI backend (`apps/api`)
- React, TypeScript, Vite, Tailwind CSS, TanStack Query (`apps/web`)
- NGINX раздаёт собранный frontend и проксирует `/api`, `/health`, `/docs`, `/redoc`, `/openapi.json` на backend

## Архитектура

Три сервиса в одной сети Compose:

| Сервис | Роль | Порт на хосте |
| --- | --- | --- |
| `database` | PostgreSQL + PostGIS, volume `db_data` | значение `PG_PORT` (в примере 5432) |
| `api` | FastAPI | 8000 |
| `web` | NGINX со статикой React | 3000 |

Backend подключается к базе по имени `database`. Браузер открывает только `http://localhost:3000`: запросы `/api/v1/...` уходят в NGINX и оттуда на `http://api:8000`.

Интерфейс покрывает обзор, события, площадки, бронирования, короткую аналитику и импорт/экспорт CSV. Геопоиск, GeoJSON и полный справочник артистов отдельными разделами не вынесены.

## Требования

Нужны Docker и Docker Compose. Node.js и Python на хосте не требуются.

## Настройка `.env`

Файл уже лежит в `infra/.env` и не коммитится. Обязательные переменные:

```text
PG_USER_NAME=postgres
PG_USER_PASSWORD=password
PG_HOST=database
PG_PORT=5432
PG_DB_NAME=kazan_events
```

`PG_HOST` внутри API должен быть `database`. `PG_PORT` одновременно публикует PostgreSQL на хост и задаёт порт, по которому API стучится в контейнер базы, поэтому оставьте `5432`.

Пароли в git не попадают: корневой `.gitignore` игнорирует `.env`.

## Запуск

```bash
cd infra
docker compose up -d --build
```

Приложение: http://localhost:3000

## Остановка

```bash
cd infra
docker compose stop
```

Полностью убрать контейнеры, не трогая volume:

```bash
docker compose down
```

## Логи и статус

```bash
docker compose ps
docker compose logs -f
docker compose logs -f api
docker compose logs -f web
docker compose logs -f database
```

## Сервисы и проверка API

- Frontend: http://localhost:3000
- API напрямую: http://localhost:8000
- Процесс жив: http://localhost:8000/health/live и через NGINX http://localhost:3000/health/live
- База готова: http://localhost:8000/health/ready и http://localhost:3000/health/ready
- Swagger UI: http://localhost:8000/docs или http://localhost:3000/docs
- ReDoc: http://localhost:3000/redoc
- Схема: http://localhost:3000/openapi.json

Пока база поднимается, `/health/ready` отвечает 503. Интерфейс в шапке показывает «API недоступен», пока проверка не станет `ready`.

## Пересборка

```bash
cd infra
docker compose up -d --build
```

Только frontend:

```bash
docker compose up -d --build web
```

## Удаление контейнеров и данных

```bash
cd infra
docker compose down -v
```

Флаг `-v` удаляет volume `db_data` вместе с каталогом. Следующий запуск снова заполнит пустую базу демоданными.

## Возможные проблемы

- Порт 3000, 8000 или 5432 занят. Освободите его или поменяйте левую часть проброса в `docker-compose.yml`. `PG_PORT` лучше не менять: API использует его и для подключения к Postgres.
- `API недоступен` сразу после старта. Подождите healthcheck backend и посмотрите `docker compose logs -f api`.
- Ошибка подключения к базе. Проверьте, что в `infra/.env` указаны `PG_HOST=database` и те же имя, пароль и база, что у сервиса `database`.
- Импорт CSV остановился на одном пакете. Пакет до 200 строк либо сохраняется целиком, либо откатывается. Уже записанные предыдущие пакеты остаются.
- Удаление события или площадки возвращает отказ. Сервер не даёт удалить запись, на которую ссылаются другие сущности.
