# Albatros — серверная часть (backend)

Эта ветка (`server`) содержит **только серверную часть** проекта: FastAPI-бэкенд
для Mini App, бизнес-логику и интеграцию с 1С. Кода Telegram-бота и фронтенда
(React/Vite) здесь нет — их подключает каждый разработчик на своей стороне.

## Что внутри

| Путь | Назначение |
|------|------------|
| `api/` | FastAPI-приложение: эндпоинты каталога, корзины, заказов + авторизация по Telegram WebApp `initData` |
| `services/` | Бизнес-логика: клиент 1С (`onec_client.py`), синхронизация (`sync.py`), заказы (`orders.py`), лимиты (`limits.py`) |
| `models.py` | SQLAlchemy-модели (пользователи, организации, товары, заказы и т.д.) |
| `db.py` | Подключение к БД и инициализация схемы |
| `config.py` | Настройки из переменных окружения (`.env`) |
| `utils/` | Вспомогательные хелперы |
| `mock_1c/` | Мок-сервер 1С для локальной разработки без реальной 1С |
| `onec_examples/` | Пример HTTP-сервиса на стороне 1С (`.bsl`) |
| `sql/` | Стартовые SQL-скрипты (лимиты по тарифам) |

## Зависимости

Серверная часть зависит только от `models.py`, `db.py`, `config.py` и `services/` —
она не импортирует код Telegram-бота, поэтому её можно подключить к любому
аналогичному боту.

> `config.py` требует переменную `BOT_TOKEN`: она используется в `api/auth.py`
> для валидации Telegram WebApp `initData`. Укажите токен своего бота.

## Быстрый старт (Docker)

```bash
cp .env.example .env          # заполните BOT_TOKEN и параметры 1С
docker compose --profile dev up -d   # postgres + redis + mock 1С + api
```

API поднимется на `http://localhost:8002` (проверка: `GET /health`).
Без профиля `dev` мок 1С не запускается — нужна реальная 1С (см. `ONE_C_*` в `.env`).

## Локальный запуск (без Docker)

```bash
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
# поднимите PostgreSQL и пропишите DATABASE_URL с localhost в .env
uvicorn api.main:app --host 0.0.0.0 --port 8002 --reload
```

## Подключение к своему боту

1. Сделайте `git pull` этой ветки (`server`) в отдельную папку или подмодуль.
2. Заполните `.env` своим `BOT_TOKEN` и доступами к 1С.
3. Поднимите API (Docker или uvicorn).
4. Со стороны бота/Mini App обращайтесь к эндпоинтам `api/` (`/me`, `/catalog`,
   `/cart`, `/orders`), передавая Telegram WebApp `initData` для авторизации.
