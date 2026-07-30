from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .database import Base, engine
from .routers import auth, cards, folders, packs, wishlist

# Create tables on startup. For a portfolio project this is simpler than wiring
# Alembic; swap in migrations if the schema starts changing in production.
Base.metadata.create_all(bind=engine)

app = FastAPI(title="PokeVault API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(cards.router)
app.include_router(folders.router)
app.include_router(packs.router)
app.include_router(wishlist.router)


@app.get("/api/health", tags=["meta"])
def health():
    return {"status": "ok"}
