from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from .models import CARD_ID_LENGTH


# ---- Auth ----
class UserCreate(BaseModel):
    email: EmailStr
    username: str = Field(min_length=2, max_length=80)
    password: str = Field(min_length=6, max_length=128)


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    email: EmailStr
    username: str
    created_at: datetime


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ---- Cards (PokéTCG passthrough shape) ----
class Card(BaseModel):
    card_id: str
    name: str
    set_name: str = ""
    image_url: str = ""
    rarity: str = ""
    market_price: float = 0.0


class SetOut(BaseModel):
    set_id: str
    name: str
    series: str = ""
    release_date: str = ""
    total: int = 0
    logo_url: str = ""


# ---- Folder cards ----
class FolderCardCreate(BaseModel):
    # too long gets a clear 422 instead of a database crash
    card_id: str = Field(min_length=1, max_length=CARD_ID_LENGTH)
    name: str
    set_name: str = ""
    image_url: str = ""
    rarity: str = ""
    market_price: float = 0.0
    quantity: int = Field(default=1, ge=1)


class FolderCardOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    card_id: str
    name: str
    set_name: str
    image_url: str
    rarity: str
    quantity: int
    market_price: float
    added_at: datetime


# ---- Folders / Binders ----
class FolderCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: str = ""


class FolderUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    description: str | None = None
    is_public: bool | None = None


class FolderSummary(BaseModel):
    """Lightweight view used in list screens; no per-card payload."""

    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    description: str
    share_id: str
    is_public: bool
    created_at: datetime
    card_count: int = 0
    total_value: float = 0.0


class FolderDetail(FolderSummary):
    cards: list[FolderCardOut] = []
    owner_username: str = ""


class TopCardOut(FolderCardOut):
    """A card from the user's collection, with the binder it lives in. Powers the
    dashboard hero, which leads with the most valuable cards the user owns."""

    folder_id: int
    folder_name: str = ""
    line_value: float = 0.0  # market_price * quantity


# ---- Rip or Skip: pack sets & pulls ----
class PackSetCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    pack_count: int = Field(default=0, ge=0)
    price_per_pack: float = Field(default=0.0, ge=0)


class PackSetUpdate(BaseModel):
    pack_count: int | None = Field(default=None, ge=0)
    price_per_pack: float | None = Field(default=None, ge=0)


class PackPullCreate(BaseModel):
    # too long gets a clear 422 instead of a database crash
    card_id: str = Field(min_length=1, max_length=CARD_ID_LENGTH)
    name: str
    set_name: str = ""
    image_url: str = ""
    market_price: float = Field(default=0.0, ge=0)
    quantity: int = Field(default=1, ge=1)


class PackPullUpdate(BaseModel):
    market_price: float | None = Field(default=None, ge=0)
    quantity: int | None = Field(default=None, ge=1)


class PackPullOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    card_id: str
    name: str
    set_name: str
    image_url: str
    market_price: float
    quantity: int
    added_at: datetime


class PackSetOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    pack_count: int
    price_per_pack: float
    created_at: datetime
    total_spent: float = 0.0
    total_pulled: float = 0.0
    net: float = 0.0
    roi: float = 0.0  # (pulled - spent) / spent, as a fraction
    pull_count: int = 0
    silly_goose: bool = False  # pulled less than spent


class PackSetDetail(PackSetOut):
    pulls: list[PackPullOut] = []


class PackStats(BaseModel):
    """Aggregate across the selected sets (or all of them)."""

    total_spent: float
    total_pulled: float
    net: float
    roi: float
    session_count: float  # number of sets included
    silly_goose: bool = False


# ---- Wishlist ----
class WishlistCreate(BaseModel):
    # too long gets a clear 422 instead of a database crash
    card_id: str = Field(min_length=1, max_length=CARD_ID_LENGTH)
    name: str
    set_name: str = ""
    image_url: str = ""
    market_price: float = Field(default=0.0, ge=0)
    target_price: float = Field(default=0.0, ge=0)


class WishlistUpdate(BaseModel):
    target_price: float = Field(ge=0)


class WishlistOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    card_id: str
    name: str
    set_name: str
    image_url: str
    market_price: float
    target_price: float
    created_at: datetime
    # Positive => current price is above target ("X% over"); negative => below.
    # None when the price or the target isn't known.
    pct_from_target: float | None = None


class BinderSlice(BaseModel):
    id: int
    name: str
    value: float
    cards: int


class RaritySlice(BaseModel):
    rarity: str
    value: float
    cards: int


class Composition(BaseModel):
    """How a vault's value is split up, for the dashboard's composition bars."""

    total_value: float
    total_cards: int
    top_share: float
    by_binder: list[BinderSlice]
    by_rarity: list[RaritySlice]


# ---- Price history ----
class PricePoint(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    date: date
    price: float


class CronResult(BaseModel):
    """What one run of the daily price job did."""

    recorded: int  # cards that got today's price saved
    no_price: int  # the API had no price for them, so nothing was saved
    failed: int  # the API call failed
    left: int  # not reached this run, they go first next time


class CardTrend(BaseModel):
    """How one of the user's cards has moved. Any change is None when there
    isn't enough saved history to work it out."""

    card_id: str
    name: str
    image_url: str = ""
    latest_price: float | None = None  # newest saved daily price
    latest_date: date | None = None
    points: int = 0  # how many days of prices we have in the window
    change_7d: float | None = None  # percent
    change_30d: float | None = None  # percent


class TrendsOut(BaseModel):
    cards: list[CardTrend]
    movers: list[CardTrend]  # biggest 7 day changes, up or down


# ---- Target price alerts ----
class AlertOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    card_id: str
    name: str
    image_url: str
    target_price: float
    price: float
    date: date
    is_read: bool
    created_at: datetime


class UnreadCount(BaseModel):
    unread: int
