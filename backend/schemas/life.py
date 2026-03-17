from pydantic import BaseModel
from datetime import date, datetime
from typing import Optional, List


class LifeEventCreate(BaseModel):
    title:      str
    date:       date
    start_time: str = ""
    end_time:   str = ""
    category:   str = "Plan"
    notes:      str = ""

class LifeEvent(LifeEventCreate):
    id: int
    class Config:
        from_attributes = True


class LifeGoalCreate(BaseModel):
    title:     str
    category:  str = "Personal"
    deadline:  Optional[date] = None
    progress:  int = 0
    why:       str = ""
    next_step: str = ""
    status:    str = "active"

class LifeGoal(LifeGoalCreate):
    id:         int
    created_at: datetime
    class Config:
        from_attributes = True


class HabitCreate(BaseModel):
    name:            str
    target_per_week: int = 7
    emoji:           str = ""

class Habit(HabitCreate):
    id:         int
    created_at: datetime
    class Config:
        from_attributes = True


class HabitLogCreate(BaseModel):
    date: date

class HabitLog(HabitLogCreate):
    id:        int
    habit_id:  int
    completed: bool
    class Config:
        from_attributes = True


class NoteCreate(BaseModel):
    text:     str
    priority: str = "medium"
    due_date: Optional[date] = None
    done:     bool = False

class Note(NoteCreate):
    id:         int
    created_at: datetime
    class Config:
        from_attributes = True
