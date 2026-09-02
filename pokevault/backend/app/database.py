import os

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from sqlalchemy.pool import NullPool

from .config import settings

# Some hosts hand out the older "postgres://" scheme. SQLAlchemy wants the
# other spelling, so normalise it rather than depending on who is hosting.
db_url = settings.database_url
if db_url.startswith("postgres://"):
    db_url = db_url.replace("postgres://", "postgresql://", 1)

# check_same_thread is a SQLite-only concern; ignore it for other backends.
connect_args = {"check_same_thread": False} if db_url.startswith("sqlite") else {}

# Serverless gets no pool. Each invocation may land on a fresh instance, so a
# pool here would hold connections that the next request cannot reuse and that
# Postgres still counts against its limit. The managed pooler in front of the
# database does the pooling instead. A long running server keeps a normal pool.
serverless = bool(os.environ.get("VERCEL"))
pool_args = {"poolclass": NullPool} if serverless and not db_url.startswith("sqlite") else {}

engine = create_engine(db_url, connect_args=connect_args, pool_pre_ping=True, **pool_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
