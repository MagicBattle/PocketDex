"""Price trends worked out with Pandas from the saved daily prices.

The rule here is to never make up a number. If there isn't a saved price far
enough back to compare against, the change is None and the site says "not
enough history yet" instead of guessing."""

from datetime import date

import pandas as pd

# The changes we show, in days.
WINDOWS = (7, 30)

# The job is meant to run every day, but some days it won't get a price (API
# down, out of requests). For a 7 day change we compare against the price from
# 7 days ago, or the closest saved day before that, as long as it's no more
# than this many days older. Further back than that and it isn't really a 7
# day change anymore, so we say there's no answer.
MAX_GAP_DAYS = 3

# How many cards the "biggest movers" list shows.
MOVERS_COUNT = 5


def _change(prices: pd.Series, days: int) -> float | None:
    """Percent change from `days` days before the newest saved price to the
    newest saved price. `prices` is one card's prices indexed by date, oldest
    first."""
    newest_day = prices.index[-1]
    target_day = newest_day - pd.Timedelta(days=days)

    # every saved price on or before the target day
    before = prices.loc[:target_day]
    if before.empty:
        return None  # history doesn't go back far enough yet

    base_day = before.index[-1]
    if target_day - base_day > pd.Timedelta(days=MAX_GAP_DAYS):
        return None  # the closest saved day is too far off to count

    base = before.iloc[-1]
    if base <= 0:
        return None  # the job never saves zero, but don't divide by it anyway
    return round(float((prices.iloc[-1] - base) / base * 100), 1)


def card_trends(rows: list[tuple[str, date, float]]) -> dict[str, dict]:
    """Takes saved (card_id, date, price) rows and gives back, for each card,
    its newest price, how many days we have, and the 7 and 30 day changes."""
    if not rows:
        return {}

    df = pd.DataFrame(rows, columns=["card_id", "date", "price"])
    df["date"] = pd.to_datetime(df["date"])
    df = df.sort_values("date")

    out = {}
    for card_id, group in df.groupby("card_id"):
        prices = group.set_index("date")["price"]
        trend = {
            "latest_price": round(float(prices.iloc[-1]), 2),
            "latest_date": prices.index[-1].date(),
            "points": len(prices),
        }
        for days in WINDOWS:
            trend[f"change_{days}d"] = _change(prices, days)
        out[card_id] = trend
    return out


def biggest_movers(trends: dict[str, dict], count: int = MOVERS_COUNT) -> list[str]:
    """Card ids with the biggest 7 day change, up or down. Cards without a 7
    day change yet are left out instead of counted as 0%."""
    changes = pd.Series(
        {cid: t["change_7d"] for cid, t in trends.items() if t["change_7d"] is not None},
        dtype=float,
    )
    changes = changes[changes != 0]  # a card that didn't move isn't a mover
    if changes.empty:
        return []
    # sort by size of the move, so -20% ranks above +5%
    return list(changes.abs().sort_values(ascending=False, kind="stable").head(count).index)
