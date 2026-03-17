from pydantic import BaseModel
from datetime import date, datetime
from typing import Optional

# ── Assignments ───────────────────────────────────────────
class AssignmentCreate(BaseModel):
    subject:   str
    title:     str
    due_date:  Optional[date] = None
    priority:  str = "medium"
    status:    str = "not_started"
    progress:  int = 0
    est_hours: int = 0
    notes:     str = ""

class Assignment(AssignmentCreate):
    id: int
    class Config:
        from_attributes = True

# ── Deadlines ─────────────────────────────────────────────
class DeadlineCreate(BaseModel):
    title:        str
    subject:      str
    type_label:   str
    due_datetime: datetime

class Deadline(DeadlineCreate):
    id: int
    class Config:
        from_attributes = True

# ── Timetable ─────────────────────────────────────────────
class TimetableEntryCreate(BaseModel):
    week:        str = "A"
    day_of_week: int
    period:      int
    subject:     str
    start_time:  str
    end_time:    str
    room:        str = ""
    notes:       str = ""

class TimetableEntry(TimetableEntryCreate):
    id: int
    class Config:
        from_attributes = True

# ── Study sessions ────────────────────────────────────────
class StudySessionCreate(BaseModel):
    date:       date
    start_time: str
    end_time:   str
    subject:    str
    topic:      str = ""

class StudySession(StudySessionCreate):
    id: int
    class Config:
        from_attributes = True

# ── School notices ────────────────────────────────────────
class SchoolNoticeCreate(BaseModel):
    text: str

class SchoolNotice(SchoolNoticeCreate):
    id:         int
    created_at: datetime
    class Config:
        from_attributes = True
