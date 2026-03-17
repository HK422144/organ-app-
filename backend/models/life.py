from sqlalchemy import Column, Integer, String, Date, Text, Boolean, Float, DateTime
from database import Base
from datetime import datetime


class LifeEvent(Base):
    __tablename__ = "life_events"
    id         = Column(Integer, primary_key=True, index=True)
    title      = Column(String)
    date       = Column(Date, index=True)
    start_time = Column(String, default="")
    end_time   = Column(String, default="")
    category   = Column(String, default="Plan")   # Plan|Appointment|Social|Errand|Other
    notes      = Column(Text, default="")


class LifeGoal(Base):
    __tablename__ = "life_goals"
    id         = Column(Integer, primary_key=True, index=True)
    title      = Column(String)
    category   = Column(String, default="Personal")  # School|Gym|Business|Personal
    deadline   = Column(Date, nullable=True)
    progress   = Column(Integer, default=0)           # 0–100
    why        = Column(Text, default="")
    next_step  = Column(Text, default="")
    status     = Column(String, default="active")     # active|completed|paused
    created_at = Column(DateTime, default=datetime.utcnow)


class Habit(Base):
    __tablename__ = "habits"
    id              = Column(Integer, primary_key=True, index=True)
    name            = Column(String)
    target_per_week = Column(Integer, default=7)
    emoji           = Column(String, default="")
    created_at      = Column(DateTime, default=datetime.utcnow)


class HabitLog(Base):
    __tablename__ = "habit_logs"
    id         = Column(Integer, primary_key=True, index=True)
    habit_id   = Column(Integer, index=True)
    date       = Column(Date, index=True)
    completed  = Column(Boolean, default=True)


class Note(Base):
    __tablename__ = "notes"
    id         = Column(Integer, primary_key=True, index=True)
    text       = Column(Text)
    priority   = Column(String, default="medium")   # high|medium|low
    due_date   = Column(Date, nullable=True)
    done       = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)
