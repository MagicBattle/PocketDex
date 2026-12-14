from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user
from ..models import Folder, FolderCard, User
from ..schemas import (
    Composition,
    FolderCardCreate,
    FolderCardOut,
    FolderCreate,
    FolderDetail,
    FolderSummary,
    FolderUpdate,
    TopCardOut,
)

router = APIRouter(prefix="/api/folders", tags=["folders"])


def _summary(folder: Folder) -> FolderSummary:
    count = sum(c.quantity for c in folder.cards)
    value = sum(c.market_price * c.quantity for c in folder.cards)
    data = FolderSummary.model_validate(folder)
    data.card_count = count
    data.total_value = round(value, 2)
    return data


def _detail(folder: Folder) -> FolderDetail:
    detail = FolderDetail.model_validate(folder)
    detail.card_count = sum(c.quantity for c in folder.cards)
    detail.total_value = round(sum(c.market_price * c.quantity for c in folder.cards), 2)
    detail.cards = [FolderCardOut.model_validate(c) for c in folder.cards]
    detail.owner_username = folder.owner.username if folder.owner else ""
    return detail


def _get_owned_folder(folder_id: int, user: User, db: Session) -> Folder:
    folder = db.get(Folder, folder_id)
    if folder is None or folder.owner_id != user.id:
        raise HTTPException(status_code=404, detail="Binder not found.")
    return folder


@router.get("", response_model=list[FolderSummary])
def list_folders(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    folders = (
        db.query(Folder)
        .filter(Folder.owner_id == user.id)
        .order_by(Folder.created_at.desc())
        .all()
    )
    return [_summary(f) for f in folders]


# Declared before /{folder_id} so "top-cards" isn't parsed as a folder id.
@router.get("/top-cards", response_model=list[TopCardOut])
def top_cards(
    limit: int = Query(5, ge=1, le=20),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """The user's most valuable cards across every binder, priciest first."""
    rows = (
        db.query(FolderCard)
        .join(Folder, FolderCard.folder_id == Folder.id)
        .filter(Folder.owner_id == user.id)
        .all()
    )
    rows.sort(key=lambda c: c.market_price * c.quantity, reverse=True)

    out: list[TopCardOut] = []
    for card in rows[:limit]:
        item = TopCardOut.model_validate(card)
        item.folder_id = card.folder_id
        item.folder_name = card.folder.name if card.folder else ""
        item.line_value = round(card.market_price * card.quantity, 2)
        out.append(item)
    return out


@router.get("/composition", response_model=Composition)
def composition(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """How the vault's value is split, by binder and by rarity.

    Aggregated here rather than in the browser because the client only ever
    holds the top handful of cards. A split computed from those would quietly
    describe a slice of the collection as though it were all of it.
    """
    rows = (
        db.query(FolderCard, Folder)
        .join(Folder, FolderCard.folder_id == Folder.id)
        .filter(Folder.owner_id == user.id)
        .all()
    )

    by_binder: dict[int, dict] = {}
    by_rarity: dict[str, dict] = {}
    total_value = 0.0
    total_cards = 0
    top_line = 0.0

    for card, folder in rows:
        line = card.market_price * card.quantity
        total_value += line
        total_cards += card.quantity
        top_line = max(top_line, line)

        binder = by_binder.setdefault(
            folder.id, {"id": folder.id, "name": folder.name, "value": 0.0, "cards": 0}
        )
        binder["value"] += line
        binder["cards"] += card.quantity

        label = card.rarity.strip() or "Unlabelled"
        bucket = by_rarity.setdefault(label, {"rarity": label, "value": 0.0, "cards": 0})
        bucket["value"] += line
        bucket["cards"] += card.quantity

    return Composition(
        total_value=round(total_value, 2),
        total_cards=total_cards,
        # The share of the whole vault sitting in its single most valuable line.
        top_share=round(top_line / total_value, 4) if total_value > 0 else 0.0,
        by_binder=sorted(by_binder.values(), key=lambda b: b["value"], reverse=True),
        by_rarity=sorted(by_rarity.values(), key=lambda r: r["value"], reverse=True),
    )


@router.post("", response_model=FolderDetail, status_code=status.HTTP_201_CREATED)
def create_folder(
    payload: FolderCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    folder = Folder(owner_id=user.id, name=payload.name, description=payload.description)
    db.add(folder)
    db.commit()
    db.refresh(folder)
    return _detail(folder)


@router.get("/{folder_id}", response_model=FolderDetail)
def get_folder(
    folder_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _detail(_get_owned_folder(folder_id, user, db))


@router.patch("/{folder_id}", response_model=FolderDetail)
def update_folder(
    folder_id: int,
    payload: FolderUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    folder = _get_owned_folder(folder_id, user, db)
    if payload.name is not None:
        folder.name = payload.name
    if payload.description is not None:
        folder.description = payload.description
    if payload.is_public is not None:
        folder.is_public = payload.is_public
    db.commit()
    db.refresh(folder)
    return _detail(folder)


@router.delete("/{folder_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_folder(
    folder_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    folder = _get_owned_folder(folder_id, user, db)
    db.delete(folder)
    db.commit()


# ---- Cards within a binder ----
@router.post(
    "/{folder_id}/cards",
    response_model=FolderCardOut,
    status_code=status.HTTP_201_CREATED,
)
def add_card(
    folder_id: int,
    payload: FolderCardCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    folder = _get_owned_folder(folder_id, user, db)
    # If the same card is already in the binder, bump the quantity instead.
    existing = next((c for c in folder.cards if c.card_id == payload.card_id), None)
    if existing:
        existing.quantity += payload.quantity
        existing.market_price = payload.market_price or existing.market_price
        db.commit()
        db.refresh(existing)
        return FolderCardOut.model_validate(existing)

    card = FolderCard(folder_id=folder.id, **payload.model_dump())
    db.add(card)
    db.commit()
    db.refresh(card)
    return FolderCardOut.model_validate(card)


@router.delete(
    "/{folder_id}/cards/{card_row_id}", status_code=status.HTTP_204_NO_CONTENT
)
def remove_card(
    folder_id: int,
    card_row_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    folder = _get_owned_folder(folder_id, user, db)
    card = db.get(FolderCard, card_row_id)
    if card is None or card.folder_id != folder.id:
        raise HTTPException(status_code=404, detail="Card not found in this binder.")
    db.delete(card)
    db.commit()


# ---- Sharing ----
@router.get("/shared/{share_id}", response_model=FolderDetail)
def get_shared_folder(share_id: str, db: Session = Depends(get_db)):
    """Public, unauthenticated view of a binder that has sharing enabled."""
    folder = db.query(Folder).filter(Folder.share_id == share_id).first()
    if folder is None or not folder.is_public:
        raise HTTPException(status_code=404, detail="Shared binder not found.")
    return _detail(folder)


@router.post(
    "/shared/{share_id}/copy",
    response_model=FolderDetail,
    status_code=status.HTTP_201_CREATED,
)
def copy_shared_folder(
    share_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Copy someone else's shared binder into the current user's account."""
    source = db.query(Folder).filter(Folder.share_id == share_id).first()
    if source is None or not source.is_public:
        raise HTTPException(status_code=404, detail="Shared binder not found.")

    suffix = " (copy)"
    copy = Folder(
        owner_id=user.id,
        # the name column holds 120 characters and Postgres refuses longer ones
        name=source.name[: 120 - len(suffix)] + suffix,
        description=source.description,
    )
    db.add(copy)
    db.flush()  # assign copy.id before attaching cards
    for c in source.cards:
        db.add(
            FolderCard(
                folder_id=copy.id,
                card_id=c.card_id,
                name=c.name,
                set_name=c.set_name,
                image_url=c.image_url,
                rarity=c.rarity,
                quantity=c.quantity,
                market_price=c.market_price,
            )
        )
    db.commit()
    db.refresh(copy)
    return _detail(copy)
