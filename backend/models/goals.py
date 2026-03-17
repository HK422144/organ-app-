from sqlalchemy import Column, Integer, String, Text, DateTime
from database import Base
from datetime import datetime


class Goal(Base):
    __tablename__ = "goals"
    id         = Column(Integer, primary_key=True, index=True)
    section    = Column(String, unique=True, index=True)  # school | gym | work | money | life
    text       = Column(Text, default="")
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
