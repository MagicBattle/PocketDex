from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user
from ..models import PriceAlert, User
from ..schemas import AlertOut, UnreadCount

router = APIRouter(prefix="/api/alerts", tags=["alerts"])

# only the newest ones, nobody needs to scroll back through months of alerts
MAX_ALERTS = 50


def _mine(user: User, db: Session):
    return db.query(PriceAlert).filter(PriceAlert.owner_id == user.id)


@router.get("", response_model=list[AlertOut])
def list_alerts(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return (
        _mine(user, db)
        .order_by(PriceAlert.created_at.desc(), PriceAlert.id.desc())
        .limit(MAX_ALERTS)
        .all()
    )


@router.get("/unread", response_model=UnreadCount)
def unread_count(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Just the number, for the badge in the menu."""
    return UnreadCount(unread=_mine(user, db).filter(PriceAlert.is_read.is_(False)).count())


@router.post("/{alert_id}/read", response_model=AlertOut)
def mark_read(
    alert_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    alert = db.get(PriceAlert, alert_id)
    if alert is None or alert.owner_id != user.id:
        raise HTTPException(status_code=404, detail="Alert not found.")
    alert.is_read = True
    db.commit()
    db.refresh(alert)
    return alert


@router.post("/read-all", status_code=status.HTTP_204_NO_CONTENT)
def mark_all_read(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _mine(user, db).filter(PriceAlert.is_read.is_(False)).update({"is_read": True})
    db.commit()
