from sqlalchemy import Column, Integer, String, Date, Text, Float, Boolean, ForeignKey
from sqlalchemy.orm import relationship
from database import Base


class Exercise(Base):
    __tablename__ = "exercises"
    id           = Column(Integer, primary_key=True, index=True)
    name         = Column(String, unique=True, index=True)
    muscle_group = Column(String)
    notes        = Column(Text, default="")
    is_custom    = Column(Boolean, default=False)


class WorkoutSession(Base):
    __tablename__ = "workout_sessions"
    id            = Column(Integer, primary_key=True, index=True)
    date          = Column(Date, index=True)
    plan_name     = Column(String, default="")   # e.g. "Push Day"
    duration_mins = Column(Integer, default=0)
    notes         = Column(Text, default="")

    sets = relationship("SessionSet", back_populates="session", cascade="all, delete-orphan",
                        order_by="SessionSet.exercise_name, SessionSet.set_num")


class SessionSet(Base):
    __tablename__ = "session_sets"
    id            = Column(Integer, primary_key=True, index=True)
    session_id    = Column(Integer, ForeignKey("workout_sessions.id"))
    exercise_id   = Column(Integer, ForeignKey("exercises.id"), nullable=True)
    exercise_name = Column(String)
    set_num       = Column(Integer, default=1)
    reps          = Column(Integer, default=0)
    weight        = Column(Float, default=0.0)   # kg
    notes         = Column(Text, default="")

    session = relationship("WorkoutSession", back_populates="sets")


class WorkoutPlan(Base):
    __tablename__ = "workout_plans"
    id        = Column(Integer, primary_key=True, index=True)
    name      = Column(String)               # "Push Day"
    day_label = Column(String, default="")   # "Monday", optional
    notes     = Column(Text, default="")

    exercises = relationship("PlanExercise", back_populates="plan",
                             cascade="all, delete-orphan", order_by="PlanExercise.order_num")


class PlanExercise(Base):
    __tablename__ = "plan_exercises"
    id             = Column(Integer, primary_key=True, index=True)
    plan_id        = Column(Integer, ForeignKey("workout_plans.id"))
    exercise_name  = Column(String)
    target_sets    = Column(Integer, default=3)
    target_reps    = Column(String, default="8")   # "8" or "8–12"
    target_weight  = Column(Float, default=0.0)
    order_num      = Column(Integer, default=0)

    plan = relationship("WorkoutPlan", back_populates="exercises")


class ActivityLog(Base):
    __tablename__ = "activity_logs"
    id            = Column(Integer, primary_key=True, index=True)
    date          = Column(Date, index=True)
    activity_type = Column(String)          # Gym | Run | Sport | Rest | Other
    label         = Column(String, default="")
    duration_mins = Column(Integer, default=0)
    notes         = Column(Text, default="")
    session_id    = Column(Integer, ForeignKey("workout_sessions.id"), nullable=True)
