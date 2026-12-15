import secrets

from fastapi import APIRouter, Depends, Header, HTTPException, Query
from sqlalchemy.orm import Session

from .. import price_history
from ..config import settings
from ..database import get_db
from ..deps import get_current_user
from ..models import User
from ..schemas import CronResult, PricePoint

router = APIRouter(prefix="/api", tags=["prices"])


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
