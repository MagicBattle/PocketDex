import secrets

from fastapi import APIRouter, Depends, Header, HTTPException, Query
from sqlalchemy.orm import Session

from .. import price_history, trends
from ..config import settings
from ..database import get_db
from ..deps import get_current_user
from ..models import Folder, FolderCard, User, WishlistItem
from ..schemas import CardTrend, CronResult, PricePoint, TrendsOut

router = APIRouter(prefix="/api", tags=["prices"])

# The 30 day change needs prices from a bit over 30 days back (see
# trends.MAX_GAP_DAYS), so the trends route loads this many days.
TREND_DAYS = 45


def _check_cron_secret(authorization: str | None) -> None:
    expected = settings.cron_secret
    if not expected:
        # no secret set means nobody can be trusted to run the job
        raise HTTPException(status_code=503, detail="Price job is not set up.")
    given = authorization or ""
    # compare_digest takes the same time whether the first letter or the last
    # one is wrong, so the secret can't be guessed one letter at a time
    if not secrets.compare_digest(given.encode(), f"Bearer {expected}".encode()):
        raise HTTPException(status_code=401, detail="Not allowed.")


@router.get("/cron/prices", response_model=CronResult)
async def run_price_job(
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    """Saves today's price for the cards in everyone's watchlists and binders.
    Vercel Cron calls this once a day (see vercel.json). It's a GET because that's
    what Vercel Cron sends."""
    _check_cron_secret(authorization)
    return await price_history.record_prices(db)


@router.get("/prices/{card_id}/history", response_model=list[PricePoint])
def card_history(
    card_id: str,
    days: int = Query(default=90, ge=1, le=365),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """The saved daily prices for one card, oldest first. Days the job didn't
    get a price are just missing, nothing gets filled in."""
    return price_history.history_for(db, card_id, days)


@router.get("/prices/trends", response_model=TrendsOut)
def my_trends(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """7 and 30 day price changes for every card in the user's watchlist and
    binders, plus the ones that moved the most this week."""
    # name and picture for each card, from wherever the user has it. The same
    # card can be in the watchlist and a binder, the first one found wins.
    watched = db.query(WishlistItem).filter(WishlistItem.owner_id == user.id).all()
    owned = (
        db.query(FolderCard)
        .join(Folder, FolderCard.folder_id == Folder.id)
        .filter(Folder.owner_id == user.id)
        .all()
    )
    cards = {}
    for row in [*watched, *owned]:
        cards.setdefault(row.card_id, row)

    rows = price_history.rows_for(db, list(cards), TREND_DAYS)
    by_card = trends.card_trends(rows)

    out = {}
    for card_id, row in cards.items():
        out[card_id] = CardTrend(
            card_id=card_id,
            name=row.name,
            image_url=row.image_url,
            **by_card.get(card_id, {}),  # nothing saved yet leaves the Nones
        )

    movers = trends.biggest_movers(by_card)
    return TrendsOut(cards=list(out.values()), movers=[out[cid] for cid in movers])
