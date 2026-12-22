import httpx
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from .. import cards_api as poketcg
from ..database import get_db
from ..deps import get_current_user
from ..models import User, WishlistItem
from ..schemas import WishlistCreate, WishlistOut, WishlistUpdate

router = APIRouter(prefix="/api/wishlist", tags=["wishlist"])


def _to_out(item: WishlistItem) -> WishlistOut:
    out = WishlistOut.model_validate(item)
    # A price of 0 means we don't know it, so there's nothing to compare yet.
    if item.target_price > 0 and item.market_price > 0:
        out.pct_from_target = round(
            (item.market_price - item.target_price) / item.target_price * 100, 1
        )
    return out


def _get_owned(item_id: int, user: User, db: Session) -> WishlistItem:
    item = db.get(WishlistItem, item_id)
    if item is None or item.owner_id != user.id:
        raise HTTPException(status_code=404, detail="Wishlist item not found.")
    return item


@router.get("", response_model=list[WishlistOut])
def list_wishlist(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    items = (
        db.query(WishlistItem)
        .filter(WishlistItem.owner_id == user.id)
        .order_by(WishlistItem.created_at.desc())
        .all()
    )
    return [_to_out(i) for i in items]


@router.post("", response_model=WishlistOut, status_code=status.HTTP_201_CREATED)
def add_item(
    payload: WishlistCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    existing = (
        db.query(WishlistItem)
        .filter(
            WishlistItem.owner_id == user.id, WishlistItem.card_id == payload.card_id
        )
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="That card is already on your watchlist.",
        )
    item = WishlistItem(owner_id=user.id, **payload.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return _to_out(item)


@router.patch("/{item_id}", response_model=WishlistOut)
def update_item(
    item_id: int,
    payload: WishlistUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = _get_owned(item_id, user, db)
    item.target_price = payload.target_price
    db.commit()
    db.refresh(item)
    return _to_out(item)


@router.post("/{item_id}/refresh", response_model=WishlistOut)
async def refresh_price(
    item_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Re-fetch the live market price for a watchlisted card."""
    item = _get_owned(item_id, user, db)
    try:
        card = await poketcg.get_card(item.card_id)
    except httpx.HTTPError:
        raise HTTPException(status_code=502, detail="Card price service unavailable.")
    if card and card.get("market_price"):
        item.market_price = card["market_price"]
        db.commit()
        db.refresh(item)
    return _to_out(item)


@router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_item(
    item_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = _get_owned(item_id, user, db)
    db.delete(item)
    db.commit()
