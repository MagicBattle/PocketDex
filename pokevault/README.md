# PokeVault

A full-stack Pokémon TCG **portfolio tracker**: part stock dashboard, part card
binder. Search live card prices, organize your collection into shareable binders,
track pack-opening ROI, and watch cards against a target price.

![stack](https://img.shields.io/badge/React-19-61dafb) ![stack](https://img.shields.io/badge/FastAPI-0.115-009688) ![stack](https://img.shields.io/badge/PostgreSQL-ready-336791)

## Features
- **Live card search:** real art, sets, and market prices via the PokéWallet API.
- **Binders:** folder your cards, see live per-binder totals, **share a binder by
  link** and let others **copy it** into their own vault.
- **Rip or Skip:** log pack openings and get an honest ROI reality check: total
  spend vs. what you actually pulled.
- **Watchlist:** set a target price per card and see how far the market is from it
  (e.g. “20% over”), with on-demand price refresh.
- **Price history:** a daily job saves the price of every card in a watchlist or
  binder. The watchlist shows a chart for each card, the 7 and 30 day change
  (worked out with Pandas), and the cards that moved the most this week.
- **Price alerts:** when the daily job sees a card drop to your target price, you
  get one alert in the app. It can alert again after the price goes back above.
- **Auth:** email/username signup, bcrypt-hashed passwords, JWT sessions; every
  user's collection is private.

## Stack
| Layer     | Tech |
|-----------|------|
| Frontend  | React 19, Vite, React Router, Tailwind CSS v4 |
| Backend   | Python, FastAPI, SQLAlchemy 2.0, PyJWT, bcrypt, httpx |
| Database  | SQLite (local) / PostgreSQL (production) |
| External  | [PokéWallet API](https://www.pokewallet.io) |
| Deploy    | Vercel (two projects: frontend and backend) + Neon Postgres |

## Repo layout
```
pokevault/
├── src/               # React app (pages, components, api client, auth context)
├── backend/           # FastAPI app (see backend/README.md)
├── index.html
└── package.json
```

## Run it locally
Two terminals.

**1. Backend** (http://localhost:8000)
```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env          # set POKETCG_API_KEY for reliable search
uvicorn app.main:app --reload --port 8000
```

**2. Frontend** (http://localhost:5173)
```bash
npm install
cp .env.example .env          # VITE_API_URL defaults to http://localhost:8000
npm run dev
```

Open http://localhost:5173, sign up, and start building your vault.

> **Tip:** grab a free PokéWallet API key (no credit card) at
> https://www.pokewallet.io/ and set `POKEWALLET_API_KEY` in `backend/.env`.
> It provides card data plus real TCGplayer/Cardmarket prices, including new sets.

## Deployment
Two Vercel projects from this one repo, told apart by their root directory.

- **Frontend:** root = `pokevault`, framework = Vite. Set `VITE_API_URL` to the
  backend project's URL. Vite inlines it at build time, so changing it needs a
  redeploy, not just an env var edit. `vercel.json` handles SPA routing.
- **Backend:** root = `pokevault/backend`, framework = FastAPI. Vercel finds the
  app at `app/main.py` on its own, so there is no config file for it. Env vars:
  `DATABASE_URL` (injected by the Neon integration), `JWT_SECRET`,
  `POKEWALLET_API_KEY`, `CORS_ORIGINS` (the frontend's URL, exact, no trailing
  slash), `CRON_SECRET` (any long random string, the daily price job won't run
  without it), and `DEMO_MODE` if you want login skipped.

Attach the Neon database to the **backend** project only. The frontend never
touches a database.
