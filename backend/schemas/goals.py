from pydantic import BaseModel
from datetime import datetime
from typing import Optional


class GoalUpsert(BaseModel):
    text: str

class Goal(BaseModel):
    id:         int
    section:    str
    text:       str
    updated_at: Optional[datetime]
    class Config:
        from_attributes = True
