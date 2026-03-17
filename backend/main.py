from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import engine, Base

# Import all routers
from routers import school, work, gym, goals, life
import models.work   # ensure work tables are registered
import models.gym    # ensure gym tables are registered
import models.goals  # ensure goals table is registered
import models.life   # ensure life tables are registered

# Create all tables
Base.metadata.create_all(bind=engine)

app = FastAPI(title="Hunter's Personal App")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(school.router)
app.include_router(work.router)
app.include_router(gym.router)
app.include_router(goals.router)
app.include_router(life.router)

@app.get("/")
def root():
    return {"status": "running"}
