"""Card data + pricing via the PokéWallet API (https://pokewallet.io).

Chosen over pokemontcg.io because it returns real TCGplayer/Cardmarket prices for
brand-new sets that pokemontcg.io leaves unpriced. PokéWallet has no image URLs of
its own, so we derive card art from the TCGplayer product id embedded in each
record (TCGplayer's image CDN is public)."""

import asyncio
import re
import time

import httpx

from .config import settings

_MAX_RETRIES = 3

# Cache aggressively: the free tier is 100 req/hour. Card/set contents rarely
# change; prices we tolerate being a few hours stale for a portfolio app.
_CACHE: dict[str, tuple[float, object]] = {}
_TTL_SEARCH = 60 * 10       # 10 min
_TTL_SETS = 60 * 60 * 24    # 24 h (the master set list barely changes)
_TTL_SETCARDS = 60 * 60 * 6  # 6 h

_TCGPLAYER_PRODUCT_RE = re.compile(r"/product/(\d+)")


def _headers() -> dict[str, str]:
    key = settings.pokewallet_api_key
    return {"X-API-Key": key} if key else {}


def _cache_get(key: str):
    hit = _CACHE.get(key)
    if hit and hit[0] > time.time():
        return hit[1]
    _CACHE.pop(key, None)
    return None


def _cache_set(key: str, value: object, ttl: int) -> None:
    _CACHE[key] = (time.time() + ttl, value)


async def _get(
    path: str, params: dict | None = None, timeout: float = 20
) -> httpx.Response:
    """GET with retry/backoff on 429/5xx."""
    last_exc: Exception | None = None
    async with httpx.AsyncClient(timeout=timeout) as client:
        for attempt in range(_MAX_RETRIES):
            try:
                resp = await client.get(
                    f"{settings.pokewallet_base_url}{path}",
                    params=params,
                    headers=_headers(),
                )
                if resp.status_code != 429 and resp.status_code < 500:
                    return resp
                last_exc = httpx.HTTPStatusError(
                    f"{resp.status_code}", request=resp.request, response=resp
                )
            except httpx.HTTPError as exc:
                last_exc = exc
            if attempt < _MAX_RETRIES - 1:
                await asyncio.sleep(0.5 * (attempt + 1))
    raise last_exc if last_exc else httpx.HTTPError("request failed")


def _json(resp: httpx.Response) -> dict:
    """The body of a good reply. A reply that isn't JSON (like an html error page)
    is raised as an httpx error, so routes treat it like any other API failure."""
    resp.raise_for_status()
    try:
        return resp.json()
    except ValueError:
        raise httpx.DecodingError("reply was not JSON", request=resp.request)


def _image_url(raw: dict) -> str:
    """PokéWallet exposes no image URLs; derive one from the TCGplayer product id."""
    url = (raw.get("tcgplayer") or {}).get("url") or ""
    m = _TCGPLAYER_PRODUCT_RE.search(url)
    if m:
        return f"https://product-images.tcgplayer.com/fit-in/437x437/{m.group(1)}.jpg"
    return ""


def _extract_price(raw: dict) -> float:
    """Representative market price. Prefer TCGplayer (US), variant priority
    holo → reverse holo → normal; fall back to Cardmarket trend/avg."""
    order = {
        "Holofoil": 0,
        "Reverse Holofoil": 1,
        "Normal": 2,
        "1st Edition Holofoil": 3,
    }
    tcg = (raw.get("tcgplayer") or {}).get("prices") or []
    for entry in sorted(tcg, key=lambda e: order.get(e.get("sub_type_name"), 9)):
        price = entry.get("market_price") or entry.get("mid_price")
        if price:
            return round(float(price), 2)

    cm = (raw.get("cardmarket") or {}).get("prices") or []
    if isinstance(cm, dict):
        cm = [cm]
    for entry in cm:
        price = entry.get("trend") or entry.get("avg") or entry.get("avg7")
        if price:
            return round(float(price), 2)
    return 0.0


def _normalize(raw: dict) -> dict:
    ci = raw.get("card_info") or {}
    return {
        "card_id": raw.get("id", ""),
        "name": ci.get("clean_name") or ci.get("name") or "",
        "set_name": ci.get("set_name", "") or "",
        "image_url": _image_url(raw),
        "rarity": ci.get("rarity", "") or "",
        "market_price": _extract_price(raw),
    }


def _normalize_set(raw: dict) -> dict:
    return {
        # set_code is what the cards-in-set endpoint keys on.
        "set_id": raw.get("set_code", "") or "",
        "name": raw.get("name", "") or "",
        "series": (raw.get("language", "") or "").upper(),
        "release_date": raw.get("release_date", "") or "",
        "total": raw.get("card_count", 0) or 0,
        "logo_url": "",
    }


async def search_cards(query: str, page: int = 1, page_size: int = 24) -> list[dict]:
    query = query.strip()
    if not query:
        return []
    cache_key = f"search:{query.lower()}:{page}:{page_size}"
    cached = _cache_get(cache_key)
    if cached is not None:
        return cached  # type: ignore[return-value]

    resp = await _get("/search", {"q": query, "page": page, "limit": page_size})
    cards = [_normalize(c) for c in _json(resp).get("results", [])]
    _cache_set(cache_key, cards, _TTL_SEARCH)
    return cards


async def get_card(card_id: str) -> dict | None:
    cache_key = f"card:{card_id}"
    cached = _cache_get(cache_key)
    if cached is not None:
        return cached  # type: ignore[return-value]

    # Short timeout: this call sits in the path of an interactive save, so a slow
    # upstream must fail fast rather than stall the user's action.
    resp = await _get(f"/cards/{card_id}", timeout=6)
    if resp.status_code == 404:
        return None
    data = _json(resp)
    if not data or not data.get("id"):
        return None
    card = _normalize(data)
    _cache_set(cache_key, card, _TTL_SEARCH)
    return card


async def _all_sets() -> list[dict]:
    cached = _cache_get("allsets")
    if cached is not None:
        return cached  # type: ignore[return-value]
    resp = await _get("/sets")
    sets = _json(resp).get("data", [])
    _cache_set("allsets", sets, _TTL_SETS)
    return sets


async def search_sets(query: str) -> list[dict]:
    """Filter the master set list by name (PokéWallet has no set-name search)."""
    query = query.strip().lower()
    if not query:
        return []
    matches = [s for s in await _all_sets() if query in (s.get("name") or "").lower()]
    # English sets first, then by newest-looking id; keep it bounded.
    matches.sort(key=lambda s: (s.get("language") != "eng",))
    return [_normalize_set(s) for s in matches[:40]]


async def get_set_cards(set_code: str, max_cards: int = 600) -> list[dict]:
    cache_key = f"setcards:{set_code}"
    cached = _cache_get(cache_key)
    if cached is not None:
        return cached  # type: ignore[return-value]

    cards: list[dict] = []
    page = 1
    while len(cards) < max_cards:
        resp = await _get(f"/sets/{set_code}", {"page": page, "limit": 100})
        body = _json(resp)
        batch = body.get("cards", [])
        cards.extend(_normalize(c) for c in batch)
        pagination = body.get("pagination") or {}
        if not batch or page >= pagination.get("total_pages", 1):
            break
        page += 1

    _cache_set(cache_key, cards, _TTL_SETCARDS)
    return cards
