from pydantic import BaseModel
from datetime import date
from typing import Optional, List


class ExerciseCreate(BaseModel):
    name:         str
    muscle_group: str
    notes:        str = ""
    is_custom:    bool = False

class Exercise(ExerciseCreate):
    id: int
    class Config:
        from_attributes = True


class SessionSetCreate(BaseModel):
    exercise_name: str
    exercise_id:   Optional[int] = None
    set_num:       int = 1
    reps:          int = 0
    weight:        float = 0.0
    notes:         str = ""

class SessionSet(SessionSetCreate):
    id:         int
    session_id: int
    class Config:
        from_attributes = True


class WorkoutSessionCreate(BaseModel):
    date:          date
    plan_name:     str = ""
    duration_mins: int = 0
    notes:         str = ""

class WorkoutSessionWithSets(WorkoutSessionCreate):
    sets: List[SessionSetCreate] = []

class WorkoutSession(WorkoutSessionCreate):
    id:   int
    sets: List[SessionSet] = []
    class Config:
        from_attributes = True


class PlanExerciseCreate(BaseModel):
    exercise_name: str
    target_sets:   int = 3
    target_reps:   str = "8"
    target_weight: float = 0.0
    order_num:     int = 0

class PlanExercise(PlanExerciseCreate):
    id:      int
    plan_id: int
    class Config:
        from_attributes = True


class WorkoutPlanCreate(BaseModel):
    name:      str
    day_label: str = ""
    notes:     str = ""
    exercises: List[PlanExerciseCreate] = []

class WorkoutPlan(BaseModel):
    id:        int
    name:      str
    day_label: str
    notes:     str
    exercises: List[PlanExercise] = []
    class Config:
        from_attributes = True


class ActivityLogCreate(BaseModel):
    date:          date
    activity_type: str
    label:         str = ""
    duration_mins: int = 0
    notes:         str = ""
    session_id:    Optional[int] = None

class ActivityLog(ActivityLogCreate):
    id: int
    class Config:
        from_attributes = True


# ── PB / history helpers ───────────────────────────────────
class ExerciseHistory(BaseModel):
    session_id:   int
    date:         date
    sets:         List[SessionSet]

class ExercisePB(BaseModel):
    best_weight:    float
    best_reps:      int
    estimated_1rm:  float
    last_date:      Optional[date]
    last_weight:    float
    last_reps:      int
