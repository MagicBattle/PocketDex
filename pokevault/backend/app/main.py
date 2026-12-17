import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .database import Base, engine
from .routers import alerts, auth, cards, folders, packs, prices, wishlist


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Create tables on startup. For a portfolio project this is simpler than
    # wiring Alembic; swap in migrations if the schema starts changing.
    #
    # This runs on startup rather than at import so that importing the module
    # does not open a database connection. On serverless that import happens on
    # every cold start, and a module that talks to Postgres just by being
    # imported is one that cannot be imported by anything else, tests included.
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(title="PokeVault API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(alerts.router)
app.include_router(auth.router)
app.include_router(cards.router)
app.include_router(folders.router)
app.include_router(packs.router)
app.include_router(prices.router)
app.include_router(wishlist.router)


# A running app that anyone can sign into as betatester should say so out loud
# every time it starts, so this can never be on by accident.
if settings.demo_mode:
    logging.getLogger("uvicorn.error").warning(
        "DEMO_MODE is on: POST /api/auth/demo signs any caller in as "
        "betatester without a password. Do not run this against real accounts."
    )


@app.get("/api/health", tags=["meta"])
def health():
    return {"status": "ok"}
