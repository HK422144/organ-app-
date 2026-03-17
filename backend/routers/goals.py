from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database import get_db
from models.goals import Goal
from schemas.goals import GoalUpsert, Goal as GoalSchema
from datetime import datetime

router = APIRouter(prefix="/goals", tags=["goals"])


@router.get("/{section}", response_model=GoalSchema)
def get_goal(section: str, db: Session = Depends(get_db)):
    obj = db.query(Goal).filter(Goal.section == section).first()
    if not obj:
        obj = Goal(section=section, text="")
        db.add(obj); db.commit(); db.refresh(obj)
    return obj


@router.put("/{section}", response_model=GoalSchema)
def upsert_goal(section: str, body: GoalUpsert, db: Session = Depends(get_db)):
    obj = db.query(Goal).filter(Goal.section == section).first()
    if obj:
        obj.text = body.text
        obj.updated_at = datetime.utcnow()
    else:
        obj = Goal(section=section, text=body.text)
        db.add(obj)
    db.commit(); db.refresh(obj)
    return obj
