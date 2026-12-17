import datetime as dt
import uuid
from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


# PokeWallet card ids look like "pk_" plus 88 letters and numbers, 91 in all.
# SQLite ignores column lengths but Postgres doesn't, so this has to fit them.
CARD_ID_LENGTH = 128


def _uuid() -> str:
    return uuid.uuid4().hex


def _now() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    username: Mapped[str] = mapped_column(String(80), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    folders: Mapped[list["Folder"]] = relationship(
        back_populates="owner", cascade="all, delete-orphan"
    )
    packs: Mapped[list["PackSet"]] = relationship(
        back_populates="owner", cascade="all, delete-orphan"
    )
    wishlist: Mapped[list["WishlistItem"]] = relationship(
        back_populates="owner", cascade="all, delete-orphan"
    )


class Folder(Base):
    """A Binder: a named collection of cards owned by a user."""

    __tablename__ = "folders"

    id: Mapped[int] = mapped_column(primary_key=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    description: Mapped[str] = mapped_column(Text, default="")
    # Stable public token used for share links; sharing is opt-in.
    share_id: Mapped[str] = mapped_column(String(32), unique=True, index=True, default=_uuid)
    is_public: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    owner: Mapped["User"] = relationship(back_populates="folders")
    cards: Mapped[list["FolderCard"]] = relationship(
        back_populates="folder", cascade="all, delete-orphan"
    )


class FolderCard(Base):
    """A card placed into a binder. We snapshot the card data from the PokéTCG
    API so binders render without a live API call, while `market_price` can be
    refreshed on demand."""

    __tablename__ = "folder_cards"

    id: Mapped[int] = mapped_column(primary_key=True)
    folder_id: Mapped[int] = mapped_column(ForeignKey("folders.id"), index=True)
    card_id: Mapped[str] = mapped_column(String(CARD_ID_LENGTH), index=True)
    name: Mapped[str] = mapped_column(String(200))
    set_name: Mapped[str] = mapped_column(String(200), default="")
    image_url: Mapped[str] = mapped_column(String(500), default="")
    rarity: Mapped[str] = mapped_column(String(120), default="")
    quantity: Mapped[int] = mapped_column(Integer, default=1)
    market_price: Mapped[float] = mapped_column(Float, default=0.0)
    added_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    folder: Mapped["Folder"] = relationship(back_populates="cards")


class PackSet(Base):
    """A 'Rip or Skip' rip session for one TCG set the user has opened, e.g.
    "Ascended Heroes". Tracks how many packs were opened and the per-pack price;
    the cards pulled live in PackPull. Set name is unique per user (case-insensitive)."""

    __tablename__ = "pack_sets"

    id: Mapped[int] = mapped_column(primary_key=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    name: Mapped[str] = mapped_column(String(200))
    pack_count: Mapped[int] = mapped_column(Integer, default=0)
    price_per_pack: Mapped[float] = mapped_column(Float, default=0.0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    owner: Mapped["User"] = relationship(back_populates="packs")
    pulls: Mapped[list["PackPull"]] = relationship(
        back_populates="pack_set", cascade="all, delete-orphan"
    )


class PackPull(Base):
    """A card the user pulled from a PackSet, snapshotted from the PokéTCG API so
    its market price counts toward the rip's total value."""

    __tablename__ = "pack_pulls"

    id: Mapped[int] = mapped_column(primary_key=True)
    pack_set_id: Mapped[int] = mapped_column(ForeignKey("pack_sets.id"), index=True)
    card_id: Mapped[str] = mapped_column(String(CARD_ID_LENGTH), index=True)
    name: Mapped[str] = mapped_column(String(200))
    set_name: Mapped[str] = mapped_column(String(200), default="")
    image_url: Mapped[str] = mapped_column(String(500), default="")
    market_price: Mapped[float] = mapped_column(Float, default=0.0)
    quantity: Mapped[int] = mapped_column(Integer, default=1)
    added_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    pack_set: Mapped["PackSet"] = relationship(back_populates="pulls")


class WishlistItem(Base):
    __tablename__ = "wishlist_items"

    id: Mapped[int] = mapped_column(primary_key=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    card_id: Mapped[str] = mapped_column(String(CARD_ID_LENGTH), index=True)
    name: Mapped[str] = mapped_column(String(200))
    set_name: Mapped[str] = mapped_column(String(200), default="")
    image_url: Mapped[str] = mapped_column(String(500), default="")
    market_price: Mapped[float] = mapped_column(Float, default=0.0)
    target_price: Mapped[float] = mapped_column(Float, default=0.0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    owner: Mapped["User"] = relationship(back_populates="wishlist")


class PriceHistory(Base):
    """One saved market price for one card on one day. Filled in by the daily
    cron job. It keys on card_id instead of pointing at a user's row, because the
    price of a card is the same for everyone who owns or watches it."""

    __tablename__ = "price_history"
    # one row per card per day, so running the job twice can't double up
    __table_args__ = (UniqueConstraint("card_id", "date", name="uq_price_card_day"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    card_id: Mapped[str] = mapped_column(String(CARD_ID_LENGTH), index=True)
    # dt.date and not plain `date`, because inside this class `date` is the
    # column itself
    date: Mapped[dt.date] = mapped_column(Date)
    price: Mapped[float] = mapped_column(Float)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class PriceAlert(Base):
    """A note for a user that a card on their watchlist dropped to their target
    price. The daily price job makes these. It copies the card's name and picture
    in, so the alert still makes sense after the card leaves the watchlist."""

    __tablename__ = "price_alerts"
    # at most one alert per user, card and day, even if something runs twice
    __table_args__ = (
        UniqueConstraint("owner_id", "card_id", "date", name="uq_alert_user_card_day"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    card_id: Mapped[str] = mapped_column(String(CARD_ID_LENGTH))
    name: Mapped[str] = mapped_column(String(200))
    image_url: Mapped[str] = mapped_column(String(500), default="")
    target_price: Mapped[float] = mapped_column(Float)
    price: Mapped[float] = mapped_column(Float)  # the price that crossed the target
    date: Mapped[dt.date] = mapped_column(Date)  # the day the job saw it
    is_read: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
