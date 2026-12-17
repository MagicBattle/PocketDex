# PokeVault API

FastAPI backend for PokeVault: auth, binders, pack ROI tracking, wishlist, and a
cached card/pricing proxy.

## Stack
- **FastAPI** + **Uvicorn**
- **SQLAlchemy 2.0** (SQLite locally, Postgres in production via `DATABASE_URL`)
- **PyJWT** + **bcrypt** for auth
- **httpx** proxy to the **PokéWallet** card API (retry + in-memory TTL cache)

## Local setup
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env          # then edit and set POKEWALLET_API_KEY
uvicorn app.main:app --reload --port 8000
```
Interactive API docs: http://localhost:8000/docs

> **Get a free PokéWallet API key** (no credit card) at https://www.pokewallet.io/
> and put it in `.env`. PokéWallet provides card data plus real TCGplayer/Cardmarket
> prices, including brand-new sets. Card art is derived from the TCGplayer product
> image CDN. Note: the set-listing endpoint omits prices, so PokeVault fetches a
> card's price from the single-card endpoint at the moment you save it.

## API surface
| Area     | Endpoints |
|----------|-----------|
| Auth     | `POST /api/auth/signup`, `POST /api/auth/login`, `GET /api/auth/me` |
| Cards    | `GET /api/cards/search?q=`, `GET /api/cards/sets?q=`, `GET /api/cards/set/{setId}`, `GET /api/cards/{id}` |
| Binders  | `GET/POST /api/folders`, `GET/PATCH/DELETE /api/folders/{id}`, `POST/DELETE /api/folders/{id}/cards[/{rowId}]` |
| Sharing  | `GET /api/folders/shared/{share_id}`, `POST /api/folders/shared/{share_id}/copy` |
| Rip/Skip | `GET/POST /api/packs`, `GET /api/packs/stats`, `GET/PATCH/DELETE /api/packs/{id}`, `POST /api/packs/{id}/pulls`, `PATCH/DELETE /api/packs/{id}/pulls/{pullId}` |
| Wishlist | `GET/POST /api/wishlist`, `PATCH/DELETE /api/wishlist/{id}`, `POST /api/wishlist/{id}/refresh` |
| Prices   | `GET /api/prices/{card_id}/history?days=`, `GET /api/prices/trends` |
| Alerts   | `GET /api/alerts`, `GET /api/alerts/unread`, `POST /api/alerts/{id}/read`, `POST /api/alerts/read-all` |
| Cron     | `GET /api/cron/prices` (needs `Authorization: Bearer <CRON_SECRET>`) |

## Daily price job
Vercel Cron calls `/api/cron/prices` once a day (set in `vercel.json`). It saves
today's price for every card in a watchlist or binder, at most 60 cards a run
because the free card API allows 100 requests an hour. Cards that waited the
longest go first. When a saved price goes from above someone's target to at or
below it, they get one price alert. If the price goes back above the target, the
next drop makes a new alert.

## Deploy (Vercel)
Vercel's Python runtime looks for a `FastAPI` instance named `app` at
`app/main.py`, which is where it already is, so there is nothing to configure
beyond pointing a project's root directory at `pokevault/backend`.

- **Env vars:** `DATABASE_URL` (the Neon integration injects it, use the pooled
  one), `JWT_SECRET`, `POKEWALLET_API_KEY`, `CORS_ORIGINS` (the frontend's URL,
  exact, no trailing slash), `CRON_SECRET` for the daily price job (Vercel Cron
  sends it on its own once it's set), `DEMO_MODE` to skip login.
- **`.python-version` pins 3.12 and is load bearing.** Left to itself Vercel
  picks a newer interpreter, and `pydantic-core` has no wheel past 3.13, so pip
  falls back to building it from Rust and the build fails.
- Serverless notes: tables are created in a lifespan handler rather than at
  import, and the engine drops its connection pool when `VERCEL` is set so the
  managed pooler does that job.
