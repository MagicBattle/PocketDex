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

## Deploy (Render)
- **Build command:** `pip install -r requirements.txt`
- **Start command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- **Env vars:** `DATABASE_URL` (Supabase/Postgres), `JWT_SECRET`, `POKEWALLET_API_KEY`,
  `CORS_ORIGINS` (your Vercel URL).
