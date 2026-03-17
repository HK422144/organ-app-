from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models import school as models
from schemas import school as schemas

router = APIRouter(prefix="/school", tags=["school"])

# ── Helpers ───────────────────────────────────────────────
def get_or_404(db, Model, id):
    obj = db.query(Model).filter(Model.id == id).first()
    if not obj:
        raise HTTPException(status_code=404, detail="Not found")
    return obj

def crud(router, path, Model, CreateSchema, ResponseSchema, order_by=None):
    @router.get(path, response_model=list[ResponseSchema])
    def get_all(db: Session = Depends(get_db)):
        q = db.query(Model)
        if order_by:
            q = q.order_by(order_by)
        return q.all()

    @router.post(path, response_model=ResponseSchema)
    def create(body: CreateSchema, db: Session = Depends(get_db)):
        obj = Model(**body.model_dump())
        db.add(obj); db.commit(); db.refresh(obj)
        return obj

    @router.put(f"{path}/{{id}}", response_model=ResponseSchema)
    def update(id: int, body: CreateSchema, db: Session = Depends(get_db)):
        obj = get_or_404(db, Model, id)
        for k, v in body.model_dump().items():
            setattr(obj, k, v)
        db.commit(); db.refresh(obj)
        return obj

    @router.delete(f"{path}/{{id}}")
    def delete(id: int, db: Session = Depends(get_db)):
        obj = get_or_404(db, Model, id)
        db.delete(obj); db.commit()
        return {"ok": True}

# Register all resources
crud(router, "/deadlines",      models.Deadline,       schemas.DeadlineCreate,       schemas.Deadline,       models.Deadline.due_datetime)
crud(router, "/timetable",      models.TimetableEntry, schemas.TimetableEntryCreate, schemas.TimetableEntry, models.TimetableEntry.day_of_week)
crud(router, "/study-sessions", models.StudySession,   schemas.StudySessionCreate,   schemas.StudySession,   models.StudySession.date)
crud(router, "/notices",        models.SchoolNotice,   schemas.SchoolNoticeCreate,   schemas.SchoolNotice,   models.SchoolNotice.created_at)
crud(router, "/assignments",    models.Assignment,     schemas.AssignmentCreate,     schemas.Assignment,     models.Assignment.due_date)
