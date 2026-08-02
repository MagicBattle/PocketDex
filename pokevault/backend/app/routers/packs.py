from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user
from ..models import PackPull, PackSet, User
from ..schemas import (
    PackPullCreate,
    PackPullOut,
    PackPullUpdate,
    PackSetCreate,
    PackSetDetail,
    PackSetOut,
    PackSetUpdate,
    PackStats,
)

router = APIRouter(prefix="/api/packs", tags=["packs"])


def _roi(spent: float, pulled: float) -> float:
    if spent <= 0:
        return 0.0
    return round((pulled - spent) / spent, 4)


def _totals(pack: PackSet) -> tuple[float, float]:
    spent = round(pack.pack_count * pack.price_per_pack, 2)
    pulled = round(sum(p.market_price * p.quantity for p in pack.pulls), 2)
    return spent, pulled


def _to_out(pack: PackSet) -> PackSetOut:
    spent, pulled = _totals(pack)
    out = PackSetOut.model_validate(pack)
    out.total_spent = spent
    out.total_pulled = pulled
    out.net = round(pulled - spent, 2)
    out.roi = _roi(spent, pulled)
    out.pull_count = sum(p.quantity for p in pack.pulls)
    out.silly_goose = spent > 0 and pulled < spent
    return out


def _to_detail(pack: PackSet) -> PackSetDetail:
    detail = PackSetDetail.model_validate(_to_out(pack).model_dump())
    detail.pulls = [PackPullOut.model_validate(p) for p in pack.pulls]
    return detail


def _get_owned(pack_id: int, user: User, db: Session) -> PackSet:
    pack = db.get(PackSet, pack_id)
    if pack is None or pack.owner_id != user.id:
        raise HTTPException(status_code=404, detail="Set not found.")
    return pack


@router.get("", response_model=list[PackSetOut])
def list_sets(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    sets = (
        db.query(PackSet)
        .filter(PackSet.owner_id == user.id)
        .order_by(PackSet.created_at.desc())
        .all()
    )
    return [_to_out(s) for s in sets]


@router.get("/stats", response_model=PackStats)
def stats(
    ids: str | None = Query(
        default=None,
        description="Comma-separated set ids to include; omit for all sets.",
    ),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(PackSet).filter(PackSet.owner_id == user.id)
    if ids:
        wanted = {int(x) for x in ids.split(",") if x.strip().isdigit()}
        query = query.filter(PackSet.id.in_(wanted))
    sets = query.all()

    total_spent = 0.0
    total_pulled = 0.0
    for s in sets:
        spent, pulled = _totals(s)
        total_spent += spent
        total_pulled += pulled
    total_spent = round(total_spent, 2)
    total_pulled = round(total_pulled, 2)

    return PackStats(
        total_spent=total_spent,
        total_pulled=total_pulled,
        net=round(total_pulled - total_spent, 2),
        roi=_roi(total_spent, total_pulled),
        session_count=len(sets),
        silly_goose=total_spent > 0 and total_pulled < total_spent,
    )


@router.post("", response_model=PackSetDetail, status_code=status.HTTP_201_CREATED)
def create_set(
    payload: PackSetCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Case-insensitive uniqueness per user: "Ascended Heroes" == "ascended heroes".
    existing = (
        db.query(PackSet)
        .filter(
            PackSet.owner_id == user.id,
            func.lower(PackSet.name) == payload.name.strip().lower(),
        )
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"You already have a set called “{existing.name}”.",
        )

    pack = PackSet(
        owner_id=user.id,
        name=payload.name.strip(),
        pack_count=payload.pack_count,
        price_per_pack=payload.price_per_pack,
    )
    db.add(pack)
    db.commit()
    db.refresh(pack)
    return _to_detail(pack)


@router.get("/{pack_id}", response_model=PackSetDetail)
def get_set(
    pack_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _to_detail(_get_owned(pack_id, user, db))


@router.patch("/{pack_id}", response_model=PackSetDetail)
def update_set(
    pack_id: int,
    payload: PackSetUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    pack = _get_owned(pack_id, user, db)
    if payload.pack_count is not None:
        pack.pack_count = payload.pack_count
    if payload.price_per_pack is not None:
        pack.price_per_pack = payload.price_per_pack
    db.commit()
    db.refresh(pack)
    return _to_detail(pack)


@router.delete("/{pack_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_set(
    pack_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    pack = _get_owned(pack_id, user, db)
    db.delete(pack)
    db.commit()


# ---- Pulls within a set ----
@router.post(
    "/{pack_id}/pulls",
    response_model=PackPullOut,
    status_code=status.HTTP_201_CREATED,
)
def add_pull(
    pack_id: int,
    payload: PackPullCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    pack = _get_owned(pack_id, user, db)
    existing = next((p for p in pack.pulls if p.card_id == payload.card_id), None)
    if existing:
        existing.quantity += payload.quantity
        existing.market_price = payload.market_price or existing.market_price
        db.commit()
        db.refresh(existing)
        return PackPullOut.model_validate(existing)

    pull = PackPull(pack_set_id=pack.id, **payload.model_dump())
    db.add(pull)
    db.commit()
    db.refresh(pull)
    return PackPullOut.model_validate(pull)


@router.patch("/{pack_id}/pulls/{pull_id}", response_model=PackPullOut)
def update_pull(
    pack_id: int,
    pull_id: int,
    payload: PackPullUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Manually override a pull's price/quantity — needed for brand-new sets the
    PokéTCG API has no market price for yet."""
    pack = _get_owned(pack_id, user, db)
    pull = db.get(PackPull, pull_id)
    if pull is None or pull.pack_set_id != pack.id:
        raise HTTPException(status_code=404, detail="Pull not found in this set.")
    if payload.market_price is not None:
        pull.market_price = payload.market_price
    if payload.quantity is not None:
        pull.quantity = payload.quantity
    db.commit()
    db.refresh(pull)
    return PackPullOut.model_validate(pull)


@router.delete(
    "/{pack_id}/pulls/{pull_id}", status_code=status.HTTP_204_NO_CONTENT
)
def remove_pull(
    pack_id: int,
    pull_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    pack = _get_owned(pack_id, user, db)
    pull = db.get(PackPull, pull_id)
    if pull is None or pull.pack_set_id != pack.id:
        raise HTTPException(status_code=404, detail="Pull not found in this set.")
    db.delete(pull)
    db.commit()
