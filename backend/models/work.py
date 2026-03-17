from sqlalchemy import Column, Integer, String, Date, DateTime, Text, Float, ForeignKey
from sqlalchemy.orm import relationship
from database import Base
from datetime import datetime


class Client(Base):
    __tablename__ = "clients"
    id         = Column(Integer, primary_key=True, index=True)
    name       = Column(String)
    phone      = Column(String, default="")
    address    = Column(String, default="")
    notes      = Column(Text, default="")
    created_at = Column(DateTime, default=datetime.utcnow)

    jobs = relationship("Job", back_populates="client", cascade="all, delete-orphan")


class Job(Base):
    __tablename__ = "jobs"
    id            = Column(Integer, primary_key=True, index=True)
    client_id     = Column(Integer, ForeignKey("clients.id"), nullable=True)
    client_name   = Column(String, default="")       # denormalised for quick display
    address       = Column(String, default="")
    date          = Column(Date)
    time          = Column(String, default="")        # "09:00"
    job_type      = Column(String, default="")        # Driveway, House Wash, etc.
    price_quoted  = Column(Float, default=0.0)
    price_charged = Column(Float, default=0.0)
    status        = Column(String, default="Booked")  # Booked|Confirmed|Completed|Cancelled
    time_taken    = Column(Integer, default=0)        # minutes
    costs         = Column(Float, default=0.0)        # fuel + chemicals
    notes         = Column(Text, default="")
    created_at    = Column(DateTime, default=datetime.utcnow)

    client = relationship("Client", back_populates="jobs")
