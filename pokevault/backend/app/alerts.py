"""Target price alerts. When the daily price job saves a new price for a card,
we check it against the target price everyone watching that card has set."""

from datetime import date

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .models import PriceAlert, PriceHistory, WishlistItem


def previous_price(db: Session, card_id: str, today: date) -> float | None:
    """The last saved price for a card before today, or None if there isn't one."""
    return db.execute(
        select(PriceHistory.price)
        .where(PriceHistory.card_id == card_id, PriceHistory.date < today)
        .order_by(PriceHistory.date.desc())
        .limit(1)
    ).scalar()


def crossed(before: float | None, now: float, target: float) -> bool:
    """True only on the day the price goes from above the target to at or below
    it. The next day `before` is already under the target, so there's no second
    alert. Once the price goes back above, the next drop counts again."""
    if target <= 0 or before is None:
        # no target set, or nothing to compare with yet
        return False
    return before > target >= now


def make_alerts(db: Session, card_id: str, today: date, price: float) -> int:
    """Make an alert for every user whose target this card just crossed.
    Gives back how many were made."""
    before = previous_price(db, card_id, today)
    watchers = db.query(WishlistItem).filter(WishlistItem.card_id == card_id).all()

    made = 0
    for item in watchers:
        if not crossed(before, price, item.target_price):
            continue
        db.add(
            PriceAlert(
                owner_id=item.owner_id,
                card_id=card_id,
                name=item.name,
                image_url=item.image_url,
                target_price=item.target_price,
                price=price,
                date=today,
            )
        )
        try:
            db.commit()
        except IntegrityError:
            # this user already got an alert for this card today
            db.rollback()
            continue
        made += 1
    return made
