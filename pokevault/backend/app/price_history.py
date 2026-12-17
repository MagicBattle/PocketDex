"""The daily price job. Once a day it saves today's market price for every card
someone has in a watchlist or a binder, so later we can show how prices moved."""

import time
from datetime import date, datetime, timedelta, timezone

import httpx
from sqlalchemy import func, select, union
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from . import alerts, cards_api
from .models import FolderCard, PriceHistory, WishlistItem

# The free card API allows 100 requests an hour, and people still need some of
# that for searching. So one run looks up at most this many cards.
MAX_CARDS_PER_RUN = 60

# Serverless functions get killed after a time limit. Stop starting new cards
# after this many seconds. Each card is saved as soon as it's fetched, so if a
# run does get cut off, the cards it already did are kept.
TIME_BUDGET_SECONDS = 25


def _today() -> date:
    return datetime.now(timezone.utc).date()


def cards_to_record(db: Session, today: date) -> list[str]:
    """Every distinct card in a watchlist or a binder that has no price for
    today yet. Cards that were never recorded come first, then the ones that
    were recorded longest ago, so every card gets its turn when there are more
    cards than one run can do."""
    tracked = union(select(WishlistItem.card_id), select(FolderCard.card_id)).subquery()
    last_seen = dict(
        db.execute(
            select(PriceHistory.card_id, func.max(PriceHistory.date)).group_by(
                PriceHistory.card_id
            )
        ).all()
    )

    todo = [cid for (cid,) in db.execute(select(tracked.c.card_id)).all()]
    todo = [cid for cid in todo if last_seen.get(cid) != today]
    # date.min puts never-recorded cards in front; card_id breaks ties so the
    # order is the same every time
    todo.sort(key=lambda cid: (last_seen.get(cid) or date.min, cid))
    return todo


async def record_prices(
    db: Session,
    max_cards: int = MAX_CARDS_PER_RUN,
    time_budget: float = TIME_BUDGET_SECONDS,
) -> dict:
    """Fetch and save today's price for up to `max_cards` cards. Gives back a
    count of what happened, which the cron route returns so it shows up in logs."""
    today = _today()
    todo = cards_to_record(db, today)
    started = time.monotonic()
    result = {"recorded": 0, "no_price": 0, "failed": 0, "left": 0}

    for i, card_id in enumerate(todo):
        if i >= max_cards or time.monotonic() - started > time_budget:
            result["left"] = len(todo) - i  # picked up first on the next run
            break

        try:
            card = await cards_api.get_card(card_id)
        except httpx.HTTPStatusError as exc:
            if exc.response.status_code == 429:
                # we're out of API requests for the hour, so every card after
                # this would fail too. Stop and let the next run carry on.
                result["failed"] += 1
                result["left"] = len(todo) - i - 1
                break
            result["failed"] += 1
            continue
        except httpx.HTTPError:
            # one broken card or a slow reply shouldn't stop the rest
            result["failed"] += 1
            continue

        price = (card or {}).get("market_price") or 0
        if price <= 0:
            # a missing price is not a price of zero, so save nothing
            result["no_price"] += 1
            continue

        db.add(PriceHistory(card_id=card_id, date=today, price=price))
        try:
            db.commit()
        except IntegrityError:
            # another run saved this card for today first. The unique rule on
            # (card_id, date) stopped a second row, so there's nothing to do.
            db.rollback()
            continue
        result["recorded"] += 1

        # a new price is saved, so check it against people's target prices.
        # Only here, so a card gets checked once a day at most.
        alerts.make_alerts(db, card_id, today, price)

    return result


def history_for(db: Session, card_id: str, days: int) -> list[PriceHistory]:
    """Saved prices for one card over the last `days` days, oldest first."""
    since = _today() - timedelta(days=days - 1)
    return (
        db.query(PriceHistory)
        .filter(PriceHistory.card_id == card_id, PriceHistory.date >= since)
        .order_by(PriceHistory.date)
        .all()
    )


def rows_for(db: Session, card_ids: list[str], days: int) -> list[tuple[str, date, float]]:
    """Saved (card_id, date, price) rows for many cards at once, over the last
    `days` days. One query instead of one per card."""
    if not card_ids:
        return []
    since = _today() - timedelta(days=days - 1)
    return [
        tuple(row)
        for row in db.execute(
            select(PriceHistory.card_id, PriceHistory.date, PriceHistory.price).where(
                PriceHistory.card_id.in_(card_ids), PriceHistory.date >= since
            )
        ).all()
    ]
