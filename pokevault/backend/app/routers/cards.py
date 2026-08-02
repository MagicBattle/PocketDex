import httpx
from fastapi import APIRouter, HTTPException, Query

from .. import cards_api as poketcg
from ..schemas import Card, SetOut

router = APIRouter(prefix="/api/cards", tags=["cards"])

_UNAVAILABLE = HTTPException(
    status_code=502, detail="The PokéTCG card service is unavailable."
)


@router.get("/search", response_model=list[Card])
async def search(
    q: str = Query(min_length=1, description="Card name to search for"),
    page: int = Query(1, ge=1),
    page_size: int = Query(24, ge=1, le=50),
):
    try:
        return await poketcg.search_cards(q, page=page, page_size=page_size)
    except httpx.HTTPError:
        raise _UNAVAILABLE


# Declared before /{card_id} so "sets" isn't captured as a card id.
@router.get("/sets", response_model=list[SetOut])
async def search_sets(q: str = Query(min_length=1, description="Set name to search")):
    try:
        return await poketcg.search_sets(q)
    except httpx.HTTPError:
        raise _UNAVAILABLE


@router.get("/set/{set_id}", response_model=list[Card])
async def cards_in_set(set_id: str):
    """Every card in a set, so the UI can browse it and filter by rarity."""
    try:
        return await poketcg.get_set_cards(set_id)
    except httpx.HTTPError:
        raise _UNAVAILABLE


@router.get("/{card_id}", response_model=Card)
async def get_one(card_id: str):
    try:
        card = await poketcg.get_card(card_id)
    except httpx.HTTPError:
        raise _UNAVAILABLE
    if card is None:
        raise HTTPException(status_code=404, detail="Card not found.")
    return card
