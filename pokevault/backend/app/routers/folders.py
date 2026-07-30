from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user
from ..models import Folder, FolderCard, User
from ..schemas import (
    FolderCardCreate,
    FolderCardOut,
    FolderCreate,
    FolderDetail,
    FolderSummary,
    FolderUpdate,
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

    copy = Folder(
        owner_id=user.id,
        name=f"{source.name} (copy)",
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
