from pydantic import BaseModel
from datetime import date, datetime
from typing import Optional, List


# ── Jobs ──────────────────────────────────────────────────
class JobCreate(BaseModel):
    client_id:     Optional[int] = None
    client_name:   str = ""
    address:       str = ""
    date:          date
    time:          str = ""
    job_type:      str = ""
    price_quoted:  float = 0.0
    price_charged: float = 0.0
    status:        str = "Booked"
    time_taken:    int = 0
    costs:         float = 0.0
    notes:         str = ""


class Job(JobCreate):
    id:         int
    created_at: datetime
    class Config:
        from_attributes = True


# ── Clients ───────────────────────────────────────────────
class ClientCreate(BaseModel):
    name:    str
    phone:   str = ""
    address: str = ""
    notes:   str = ""


class Client(ClientCreate):
    id:         int
    created_at: datetime
    jobs:       List[Job] = []
    class Config:
        from_attributes = True


class ClientSummary(ClientCreate):
    """Lightweight version without nested jobs (for list views)."""
    id:              int
    created_at:      datetime
    total_spent:     float = 0.0
    job_count:       int   = 0
    last_job_date:   Optional[date] = None
    class Config:
        from_attributes = True
