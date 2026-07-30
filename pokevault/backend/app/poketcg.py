"""Thin client for the PokéTCG API (https://pokemontcg.io) with a small
in-memory TTL cache to stay friendly with rate limits."""

import asyncio
import time

import httpx

from .config import settings

# The public API (especially keyless) intermittently returns 429/5xx; retry.
_MAX_RETRIES = 4

_CACHE: dict[str, tuple[float, object]] = {}
_CACHE_TTL_SECONDS = 60 * 10  # 10 minutes


def _headers() -> dict[str, str]:
    if settings.poketcg_api_key:
        return {"X-Api-Key": settings.poketcg_api_key}
    return {}


def _cache_get(key: str):
    hit = _CACHE.get(key)
    if hit and hit[0] > time.time():
        return hit[1]
    _CACHE.pop(key, None)
    return None


def _cache_set(key: str, value: object) -> None:
    _CACHE[key] = (time.time() + _CACHE_TTL_SECONDS, value)


def _extract_price(raw: dict) -> float:
    """Pull a representative market price out of a PokéTCG card record.
    Prefers TCGplayer market/mid, falls back to Cardmarket trend price."""
    tcg = (raw.get("tcgplayer") or {}).get("prices") or {}
    for variant in ("holofoil", "reverseHolofoil", "normal", "1stEditionHolofoil"):
        entry = tcg.get(variant) or {}
        price = entry.get("market") or entry.get("mid")
        if price:
            return round(float(price), 2)
    cm = (raw.get("cardmarket") or {}).get("prices") or {}
    price = cm.get("trendPrice") or cm.get("averageSellPrice")
    return round(float(price), 2) if price else 0.0


async def _get(path: str, params: dict | None = None) -> httpx.Response:
    """GET with retry/backoff on 5xx, which the public API emits intermittently."""
    last_exc: Exception | None = None
    async with httpx.AsyncClient(timeout=15) as client:
        for attempt in range(_MAX_RETRIES):
            try:
                resp = await client.get(
                    f"{settings.poketcg_base_url}{path}",
                    params=params,
                    headers=_headers(),
                )
                # Retry on rate-limit (429) and server errors (5xx); the keyless
                # public tier emits both intermittently. Everything else returns.
                if resp.status_code != 429 and resp.status_code < 500:
                    return resp
                last_exc = httpx.HTTPStatusError(
                    f"{resp.status_code}", request=resp.request, response=resp
                )
            except httpx.HTTPError as exc:
                last_exc = exc
            if attempt < _MAX_RETRIES - 1:
                await asyncio.sleep(0.4 * (attempt + 1))
    raise last_exc if last_exc else httpx.HTTPError("request failed")


def _normalize(raw: dict) -> dict:
    return {
        "card_id": raw.get("id", ""),
        "name": raw.get("name", ""),
        "set_name": (raw.get("set") or {}).get("name", ""),
        "image_url": (raw.get("images") or {}).get("small", ""),
        "rarity": raw.get("rarity", "") or "",
        "market_price": _extract_price(raw),
    }


async def search_cards(query: str, page: int = 1, page_size: int = 24) -> list[dict]:
    query = query.strip()
    if not query:
        return []
    cache_key = f"search:{query.lower()}:{page}:{page_size}"
    cached = _cache_get(cache_key)
    if cached is not None:
        return cached  # type: ignore[return-value]

    # Newest sets first so recent releases (e.g. White Flare) surface at the top
    # instead of being buried behind decade-old printings. _get retries the
    # intermittent 5xx the API throws with or without this ordering.
    params = {
        "q": f'name:"{query}*"',
        "page": page,
        "pageSize": page_size,
        "orderBy": "-set.releaseDate",
    }
    resp = await _get("/cards", params=params)
    resp.raise_for_status()
    data = resp.json().get("data", [])

    cards = [_normalize(c) for c in data]
    _cache_set(cache_key, cards)
    return cards


async def get_card(card_id: str) -> dict | None:
    cache_key = f"card:{card_id}"
    cached = _cache_get(cache_key)
    if cached is not None:
        return cached  # type: ignore[return-value]

    resp = await _get(f"/cards/{card_id}")
    if resp.status_code == 404:
        return None
    resp.raise_for_status()
    data = resp.json().get("data")

    if not data:
        return None
    card = _normalize(data)
    _cache_set(cache_key, card)
    return card
