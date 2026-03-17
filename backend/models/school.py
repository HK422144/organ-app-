from sqlalchemy import Column, Integer, String, Date, DateTime, Text
from database import Base
from datetime import datetime

class Assignment(Base):
    __tablename__ = "assignments"
    id        = Column(Integer, primary_key=True, index=True)
    subject   = Column(String)
    title     = Column(String)
    due_date  = Column(Date, nullable=True)
    priority  = Column(String, default="medium")
    status    = Column(String, default="not_started")
    progress  = Column(Integer, default=0)
    est_hours = Column(Integer, default=0)
    notes     = Column(Text, default="")

class Deadline(Base):
    __tablename__ = "deadlines"
    id           = Column(Integer, primary_key=True, index=True)
    title        = Column(String)
    subject      = Column(String)
    type_label   = Column(String)   # Exam | Draft | Final | Assignment
    due_datetime = Column(DateTime)

class TimetableEntry(Base):
    __tablename__ = "timetable"
    id          = Column(Integer, primary_key=True, index=True)
    week        = Column(String, default="A")  # "A" or "B"
    day_of_week = Column(Integer)              # 0=Mon … 4=Fri
    period      = Column(Integer)
    subject     = Column(String)
    start_time  = Column(String)               # "09:00"
    end_time    = Column(String)               # "09:50"
    room        = Column(String, default="")
    notes       = Column(Text, default="")

class StudySession(Base):
    __tablename__ = "study_sessions"
    id         = Column(Integer, primary_key=True, index=True)
    date       = Column(Date)
    start_time = Column(String)
    end_time   = Column(String)
    subject    = Column(String)
    topic      = Column(String, default="")

class SchoolNotice(Base):
    __tablename__ = "school_notices"
    id         = Column(Integer, primary_key=True, index=True)
    text       = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)
