# PokeVault API

FastAPI backend for PokeVault: auth, binders, pack ROI tracking, wishlist, and a
cached PokéTCG proxy.

## Stack
- **FastAPI** + **Uvicorn**
- **SQLAlchemy 2.0** (SQLite locally, Postgres in production via `DATABASE_URL`)
- **PyJWT** + **bcrypt** for auth
- **httpx** for the PokéTCG proxy (with retry + in-memory TTL cache)

## Local setup
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env          # then edit and set POKETCG_API_KEY for reliable search
uvicorn app.main:app --reload --port 8000
```
Interactive API docs: http://localhost:8000/docs

> **Get a free PokéTCG API key** at https://dev.pokemontcg.io/ and put it in `.env`.
> The keyless tier is heavily rate-limited and card search will be unreliable
> without one.

## API surface
| Area     | Endpoints |
|----------|-----------|
| Auth     | `POST /api/auth/signup`, `POST /api/auth/login`, `GET /api/auth/me` |
| Cards    | `GET /api/cards/search?q=`, `GET /api/cards/{id}` |
| Binders  | `GET/POST /api/folders`, `GET/PATCH/DELETE /api/folders/{id}`, `POST/DELETE /api/folders/{id}/cards[/{rowId}]` |
| Sharing  | `GET /api/folders/shared/{share_id}`, `POST /api/folders/shared/{share_id}/copy` |
| Packs    | `GET/POST /api/packs`, `GET /api/packs/stats`, `DELETE /api/packs/{id}` |
| Wishlist | `GET/POST /api/wishlist`, `PATCH/DELETE /api/wishlist/{id}`, `POST /api/wishlist/{id}/refresh` |

## Deploy (Render)
- **Build command:** `pip install -r requirements.txt`
- **Start command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- **Env vars:** `DATABASE_URL` (Render Postgres), `JWT_SECRET`, `POKETCG_API_KEY`,
  `CORS_ORIGINS` (your Vercel URL).
