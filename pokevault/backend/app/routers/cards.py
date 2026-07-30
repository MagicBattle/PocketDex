import httpx
from fastapi import APIRouter, HTTPException, Query

from .. import poketcg
from ..schemas import Card

router = APIRouter(prefix="/api/cards", tags=["cards"])


@router.get("/search", response_model=list[Card])
async def search(
    q: str = Query(min_length=1, description="Card name to search for"),
    page: int = Query(1, ge=1),
    page_size: int = Query(24, ge=1, le=50),
):
    try:
        return await poketcg.search_cards(q, page=page, page_size=page_size)
    except httpx.HTTPError:
        raise HTTPException(
            status_code=502, detail="The PokéTCG card service is unavailable."
        )


@router.get("/{card_id}", response_model=Card)
async def get_one(card_id: str):
    try:
        card = await poketcg.get_card(card_id)
    except httpx.HTTPError:
        raise HTTPException(
            status_code=502, detail="The PokéTCG card service is unavailable."
        )
    if card is None:
        raise HTTPException(status_code=404, detail="Card not found.")
    return card
