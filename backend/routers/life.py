from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models import life as models
from schemas import life as schemas
from typing import List
from datetime import date, timedelta

router = APIRouter(prefix="/life", tags=["life"])


def get_or_404(db, Model, id):
    obj = db.query(Model).filter(Model.id == id).first()
    if not obj:
        raise HTTPException(status_code=404)
    return obj


# ── Events ────────────────────────────────────────────────

@router.get("/events", response_model=List[schemas.LifeEvent])
def get_events(db: Session = Depends(get_db)):
    return db.query(models.LifeEvent).order_by(models.LifeEvent.date, models.LifeEvent.start_time).all()

@router.post("/events", response_model=schemas.LifeEvent)
def create_event(body: schemas.LifeEventCreate, db: Session = Depends(get_db)):
    obj = models.LifeEvent(**body.model_dump())
    db.add(obj); db.commit(); db.refresh(obj)
    return obj

@router.put("/events/{id}", response_model=schemas.LifeEvent)
def update_event(id: int, body: schemas.LifeEventCreate, db: Session = Depends(get_db)):
    obj = get_or_404(db, models.LifeEvent, id)
    for k, v in body.model_dump().items():
        setattr(obj, k, v)
    db.commit(); db.refresh(obj)
    return obj

@router.delete("/events/{id}")
def delete_event(id: int, db: Session = Depends(get_db)):
    obj = get_or_404(db, models.LifeEvent, id)
    db.delete(obj); db.commit()
    return {"ok": True}


# ── Goals ─────────────────────────────────────────────────

@router.get("/goals", response_model=List[schemas.LifeGoal])
def get_goals(db: Session = Depends(get_db)):
    return db.query(models.LifeGoal).order_by(models.LifeGoal.status, models.LifeGoal.created_at).all()

@router.post("/goals", response_model=schemas.LifeGoal)
def create_goal(body: schemas.LifeGoalCreate, db: Session = Depends(get_db)):
    obj = models.LifeGoal(**body.model_dump())
    db.add(obj); db.commit(); db.refresh(obj)
    return obj

@router.put("/goals/{id}", response_model=schemas.LifeGoal)
def update_goal(id: int, body: schemas.LifeGoalCreate, db: Session = Depends(get_db)):
    obj = get_or_404(db, models.LifeGoal, id)
    for k, v in body.model_dump().items():
        setattr(obj, k, v)
    db.commit(); db.refresh(obj)
    return obj

@router.delete("/goals/{id}")
def delete_goal(id: int, db: Session = Depends(get_db)):
    obj = get_or_404(db, models.LifeGoal, id)
    db.delete(obj); db.commit()
    return {"ok": True}


# ── Habits ────────────────────────────────────────────────

@router.get("/habits", response_model=List[schemas.Habit])
def get_habits(db: Session = Depends(get_db)):
    return db.query(models.Habit).order_by(models.Habit.created_at).all()

@router.post("/habits", response_model=schemas.Habit)
def create_habit(body: schemas.HabitCreate, db: Session = Depends(get_db)):
    obj = models.Habit(**body.model_dump())
    db.add(obj); db.commit(); db.refresh(obj)
    return obj

@router.put("/habits/{id}", response_model=schemas.Habit)
def update_habit(id: int, body: schemas.HabitCreate, db: Session = Depends(get_db)):
    obj = get_or_404(db, models.Habit, id)
    for k, v in body.model_dump().items():
        setattr(obj, k, v)
    db.commit(); db.refresh(obj)
    return obj

@router.delete("/habits/{id}")
def delete_habit(id: int, db: Session = Depends(get_db)):
    obj = get_or_404(db, models.Habit, id)
    db.query(models.HabitLog).filter(models.HabitLog.habit_id == id).delete()
    db.delete(obj); db.commit()
    return {"ok": True}

@router.get("/habits/logs")
def get_all_logs(db: Session = Depends(get_db)):
    """Return all logs for the past 60 days."""
    since = date.today() - timedelta(days=60)
    logs = db.query(models.HabitLog).filter(models.HabitLog.date >= since).all()
    return [{"id": l.id, "habit_id": l.habit_id, "date": str(l.date), "completed": l.completed} for l in logs]

@router.post("/habits/{id}/log")
def toggle_habit_log(id: int, body: schemas.HabitLogCreate, db: Session = Depends(get_db)):
    """Toggle completion for a habit on a given date."""
    get_or_404(db, models.Habit, id)
    existing = db.query(models.HabitLog).filter(
        models.HabitLog.habit_id == id,
        models.HabitLog.date == body.date
    ).first()
    if existing:
        db.delete(existing)
        db.commit()
        return {"toggled": "off"}
    log = models.HabitLog(habit_id=id, date=body.date, completed=True)
    db.add(log); db.commit()
    return {"toggled": "on"}


# ── Notes ─────────────────────────────────────────────────

@router.get("/notes", response_model=List[schemas.Note])
def get_notes(db: Session = Depends(get_db)):
    return db.query(models.Note).order_by(
        models.Note.done,
        models.Note.priority.desc(),
        models.Note.created_at.desc()
    ).all()

@router.post("/notes", response_model=schemas.Note)
def create_note(body: schemas.NoteCreate, db: Session = Depends(get_db)):
    obj = models.Note(**body.model_dump())
    db.add(obj); db.commit(); db.refresh(obj)
    return obj

@router.put("/notes/{id}", response_model=schemas.Note)
def update_note(id: int, body: schemas.NoteCreate, db: Session = Depends(get_db)):
    obj = get_or_404(db, models.Note, id)
    for k, v in body.model_dump().items():
        setattr(obj, k, v)
    db.commit(); db.refresh(obj)
    return obj

@router.delete("/notes/{id}")
def delete_note(id: int, db: Session = Depends(get_db)):
    obj = get_or_404(db, models.Note, id)
    db.delete(obj); db.commit()
    return {"ok": True}
