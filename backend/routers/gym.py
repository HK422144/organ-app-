from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models import gym as models
from schemas import gym as schemas
from typing import List
from datetime import date

router = APIRouter(prefix="/gym", tags=["gym"])

# ── Seed data ─────────────────────────────────────────────
SEED_EXERCISES = [
    # Chest
    ("Bench Press", "Chest"), ("Incline Bench Press", "Chest"), ("Decline Bench Press", "Chest"),
    ("Dumbbell Bench Press", "Chest"), ("Incline Dumbbell Press", "Chest"), ("Decline Dumbbell Press", "Chest"),
    ("Chest Fly (Machine)", "Chest"), ("Dumbbell Fly", "Chest"), ("Cable Fly (Mid)", "Chest"),
    ("Cable Fly (Low to High)", "Chest"), ("Cable Fly (High to Low)", "Chest"), ("Push Ups", "Chest"),
    ("Weighted Push Ups", "Chest"), ("Chest Dips", "Chest"), ("Pec Deck", "Chest"),
    ("Smith Machine Bench Press", "Chest"), ("Guillotine Press", "Chest"), ("Svend Press", "Chest"),
    # Back
    ("Deadlift", "Back"), ("Romanian Deadlift", "Back"), ("Rack Pull", "Back"),
    ("Lat Pulldown", "Back"), ("Wide Grip Lat Pulldown", "Back"), ("Close Grip Lat Pulldown", "Back"),
    ("Pull Ups", "Back"), ("Chin Ups", "Back"), ("Assisted Pull Ups", "Back"),
    ("Bent Over Row", "Back"), ("Barbell Row", "Back"), ("Dumbbell Row", "Back"),
    ("T-Bar Row", "Back"), ("Seated Cable Row", "Back"), ("Chest Supported Row", "Back"),
    ("Machine Row", "Back"), ("Single Arm Cable Row", "Back"), ("Straight Arm Pulldown", "Back"),
    ("Face Pull", "Back"), ("Inverted Row", "Back"),
    # Shoulders
    ("Overhead Press (Barbell)", "Shoulders"), ("Dumbbell Shoulder Press", "Shoulders"),
    ("Arnold Press", "Shoulders"), ("Machine Shoulder Press", "Shoulders"),
    ("Lateral Raise (Dumbbell)", "Shoulders"), ("Cable Lateral Raise", "Shoulders"),
    ("Front Raise (Dumbbell)", "Shoulders"), ("Front Raise (Plate)", "Shoulders"),
    ("Rear Delt Fly (Dumbbell)", "Shoulders"), ("Reverse Pec Deck", "Shoulders"),
    ("Upright Row", "Shoulders"), ("Shrugs (Barbell)", "Shoulders"), ("Shrugs (Dumbbell)", "Shoulders"),
    ("Cable Upright Row", "Shoulders"), ("Landmine Press", "Shoulders"),
    # Biceps
    ("Barbell Curl", "Biceps"), ("Dumbbell Curl", "Biceps"), ("Alternating Dumbbell Curl", "Biceps"),
    ("Hammer Curl", "Biceps"), ("Incline Dumbbell Curl", "Biceps"), ("Preacher Curl", "Biceps"),
    ("Cable Curl", "Biceps"), ("EZ Bar Curl", "Biceps"), ("Concentration Curl", "Biceps"),
    ("Spider Curl", "Biceps"), ("Reverse Curl", "Biceps"), ("Cross Body Hammer Curl", "Biceps"),
    # Triceps
    ("Tricep Pushdown", "Triceps"), ("Rope Pushdown", "Triceps"),
    ("Overhead Tricep Extension (Dumbbell)", "Triceps"), ("Overhead Cable Extension", "Triceps"),
    ("Skull Crushers", "Triceps"), ("Close Grip Bench Press", "Triceps"),
    ("Tricep Dips", "Triceps"), ("Machine Tricep Extension", "Triceps"),
    ("Kickbacks", "Triceps"), ("Single Arm Pushdown", "Triceps"),
    # Legs - Quads
    ("Squat (Barbell)", "Legs (Quads)"), ("Front Squat", "Legs (Quads)"), ("Goblet Squat", "Legs (Quads)"),
    ("Hack Squat", "Legs (Quads)"), ("Leg Press", "Legs (Quads)"), ("Bulgarian Split Squat", "Legs (Quads)"),
    ("Walking Lunges", "Legs (Quads)"), ("Reverse Lunges", "Legs (Quads)"), ("Step Ups", "Legs (Quads)"),
    ("Leg Extension", "Legs (Quads)"), ("Smith Machine Squat", "Legs (Quads)"),
    # Legs - Hamstrings
    ("Stiff Leg Deadlift", "Legs (Hamstrings)"), ("Lying Leg Curl", "Legs (Hamstrings)"),
    ("Seated Leg Curl", "Legs (Hamstrings)"), ("Nordic Curl", "Legs (Hamstrings)"),
    ("Good Mornings", "Legs (Hamstrings)"), ("Single Leg RDL", "Legs (Hamstrings)"),
    ("Cable Leg Curl", "Legs (Hamstrings)"),
    # Glutes
    ("Hip Thrust", "Glutes"), ("Glute Bridge", "Glutes"), ("Cable Kickback", "Glutes"),
    ("Barbell Hip Thrust", "Glutes"), ("Frog Pumps", "Glutes"), ("Step Ups (Glute Focus)", "Glutes"),
    ("Sumo Deadlift", "Glutes"), ("Sumo Squat", "Glutes"),
    # Calves
    ("Standing Calf Raise", "Calves"), ("Seated Calf Raise", "Calves"),
    ("Leg Press Calf Raise", "Calves"), ("Single Leg Calf Raise", "Calves"), ("Donkey Calf Raise", "Calves"),
    # Core
    ("Plank", "Core"), ("Side Plank", "Core"), ("Hanging Leg Raise", "Core"),
    ("Lying Leg Raise", "Core"), ("Cable Crunch", "Core"), ("Ab Crunch Machine", "Core"),
    ("Russian Twist", "Core"), ("Bicycle Crunch", "Core"), ("Toe Touches", "Core"),
    ("Decline Sit Up", "Core"), ("Hanging Knee Raise", "Core"), ("Ab Wheel Rollout", "Core"),
    # Full Body
    ("Burpees", "Full Body"), ("Kettlebell Swing", "Full Body"), ("Thrusters", "Full Body"),
    ("Clean and Press", "Full Body"), ("Snatch", "Full Body"), ("Farmer's Carry", "Full Body"),
    ("Battle Ropes", "Full Body"), ("Sled Push", "Full Body"), ("Sled Pull", "Full Body"),
    ("Box Jumps", "Full Body"), ("Jump Squats", "Full Body"), ("Mountain Climbers", "Full Body"),
    # Cardio
    ("Running", "Cardio"), ("Sprinting", "Cardio"), ("Jogging", "Cardio"),
    ("Cycling", "Cardio"), ("Rowing Machine", "Cardio"), ("Stair Climber", "Cardio"),
    ("Swimming", "Cardio"), ("Skipping Rope", "Cardio"), ("Walking", "Cardio"),
]

def seed_exercises(db: Session):
    if db.query(models.Exercise).count() == 0:
        for name, group in SEED_EXERCISES:
            db.add(models.Exercise(name=name, muscle_group=group))
        db.commit()


# ── Exercises ─────────────────────────────────────────────

@router.get("/exercises", response_model=List[schemas.Exercise])
def get_exercises(db: Session = Depends(get_db)):
    seed_exercises(db)
    return db.query(models.Exercise).order_by(models.Exercise.muscle_group, models.Exercise.name).all()


@router.post("/exercises", response_model=schemas.Exercise)
def create_exercise(body: schemas.ExerciseCreate, db: Session = Depends(get_db)):
    existing = db.query(models.Exercise).filter(models.Exercise.name.ilike(body.name)).first()
    if existing:
        raise HTTPException(status_code=400, detail="Exercise already exists")
    obj = models.Exercise(**body.model_dump())
    db.add(obj); db.commit(); db.refresh(obj)
    return obj


@router.put("/exercises/{id}", response_model=schemas.Exercise)
def update_exercise(id: int, body: schemas.ExerciseCreate, db: Session = Depends(get_db)):
    obj = db.query(models.Exercise).filter(models.Exercise.id == id).first()
    if not obj:
        raise HTTPException(status_code=404)
    for k, v in body.model_dump().items():
        setattr(obj, k, v)
    db.commit(); db.refresh(obj)
    return obj


@router.delete("/exercises/{id}")
def delete_exercise(id: int, db: Session = Depends(get_db)):
    obj = db.query(models.Exercise).filter(models.Exercise.id == id).first()
    if not obj:
        raise HTTPException(status_code=404)
    db.delete(obj); db.commit()
    return {"ok": True}


@router.get("/exercises/{id}/history")
def get_exercise_history(id: int, db: Session = Depends(get_db)):
    ex = db.query(models.Exercise).filter(models.Exercise.id == id).first()
    if not ex:
        raise HTTPException(status_code=404)

    sets = (db.query(models.SessionSet, models.WorkoutSession.date)
            .join(models.WorkoutSession, models.SessionSet.session_id == models.WorkoutSession.id)
            .filter(models.SessionSet.exercise_name.ilike(ex.name))
            .order_by(models.WorkoutSession.date.desc())
            .all())

    # Group by session
    sessions: dict = {}
    for s, d in sets:
        if s.session_id not in sessions:
            sessions[s.session_id] = {"session_id": s.session_id, "date": d, "sets": []}
        sessions[s.session_id]["sets"].append({
            "id": s.id, "set_num": s.set_num,
            "reps": s.reps, "weight": s.weight, "notes": s.notes,
        })

    history = list(sessions.values())

    # PB calculation
    all_sets = [s for s, _ in sets]
    pb_weight = max((s.weight for s in all_sets), default=0)
    pb_reps   = max((s.reps   for s in all_sets if s.weight == pb_weight), default=0)
    # Epley estimated 1RM: weight * (1 + reps/30)
    best_1rm  = round(pb_weight * (1 + pb_reps / 30), 1) if pb_weight else 0

    last_session = history[0] if history else None
    last_sets    = last_session["sets"] if last_session else []
    last_best    = max(last_sets, key=lambda s: s["weight"], default=None)

    return {
        "history": history[:20],
        "pb": {
            "best_weight":   pb_weight,
            "best_reps":     pb_reps,
            "estimated_1rm": best_1rm,
            "last_date":     last_session["date"].isoformat() if last_session else None,
            "last_weight":   last_best["weight"] if last_best else 0,
            "last_reps":     last_best["reps"]   if last_best else 0,
        },
    }


# ── Workout sessions ──────────────────────────────────────

@router.get("/sessions", response_model=List[schemas.WorkoutSession])
def get_sessions(db: Session = Depends(get_db)):
    return db.query(models.WorkoutSession).order_by(models.WorkoutSession.date.desc()).all()


@router.post("/sessions", response_model=schemas.WorkoutSession)
def create_session(body: schemas.WorkoutSessionWithSets, db: Session = Depends(get_db)):
    data = body.model_dump()
    sets_data = data.pop("sets")
    session = models.WorkoutSession(**data)
    db.add(session); db.flush()
    for s in sets_data:
        db.add(models.SessionSet(session_id=session.id, **s))
    db.commit(); db.refresh(session)
    return session


@router.get("/sessions/{id}", response_model=schemas.WorkoutSession)
def get_session(id: int, db: Session = Depends(get_db)):
    obj = db.query(models.WorkoutSession).filter(models.WorkoutSession.id == id).first()
    if not obj:
        raise HTTPException(status_code=404)
    return obj


@router.put("/sessions/{id}", response_model=schemas.WorkoutSession)
def update_session(id: int, body: schemas.WorkoutSessionWithSets, db: Session = Depends(get_db)):
    session = db.query(models.WorkoutSession).filter(models.WorkoutSession.id == id).first()
    if not session:
        raise HTTPException(status_code=404)
    data = body.model_dump()
    sets_data = data.pop("sets")
    for k, v in data.items():
        setattr(session, k, v)
    # Replace sets
    db.query(models.SessionSet).filter(models.SessionSet.session_id == id).delete()
    for s in sets_data:
        db.add(models.SessionSet(session_id=id, **s))
    db.commit(); db.refresh(session)
    return session


@router.delete("/sessions/{id}")
def delete_session(id: int, db: Session = Depends(get_db)):
    session = db.query(models.WorkoutSession).filter(models.WorkoutSession.id == id).first()
    if not session:
        raise HTTPException(status_code=404)
    db.delete(session); db.commit()
    return {"ok": True}


# ── Workout plans ─────────────────────────────────────────

@router.get("/plans", response_model=List[schemas.WorkoutPlan])
def get_plans(db: Session = Depends(get_db)):
    return db.query(models.WorkoutPlan).order_by(models.WorkoutPlan.id).all()


@router.post("/plans", response_model=schemas.WorkoutPlan)
def create_plan(body: schemas.WorkoutPlanCreate, db: Session = Depends(get_db)):
    data = body.model_dump()
    exs  = data.pop("exercises")
    plan = models.WorkoutPlan(**data)
    db.add(plan); db.flush()
    for i, e in enumerate(exs):
        e["order_num"] = i
        db.add(models.PlanExercise(plan_id=plan.id, **e))
    db.commit(); db.refresh(plan)
    return plan


@router.put("/plans/{id}", response_model=schemas.WorkoutPlan)
def update_plan(id: int, body: schemas.WorkoutPlanCreate, db: Session = Depends(get_db)):
    plan = db.query(models.WorkoutPlan).filter(models.WorkoutPlan.id == id).first()
    if not plan:
        raise HTTPException(status_code=404)
    data = body.model_dump()
    exs  = data.pop("exercises")
    for k, v in data.items():
        setattr(plan, k, v)
    db.query(models.PlanExercise).filter(models.PlanExercise.plan_id == id).delete()
    for i, e in enumerate(exs):
        e["order_num"] = i
        db.add(models.PlanExercise(plan_id=id, **e))
    db.commit(); db.refresh(plan)
    return plan


@router.delete("/plans/{id}")
def delete_plan(id: int, db: Session = Depends(get_db)):
    plan = db.query(models.WorkoutPlan).filter(models.WorkoutPlan.id == id).first()
    if not plan:
        raise HTTPException(status_code=404)
    db.delete(plan); db.commit()
    return {"ok": True}


# ── Activity log ──────────────────────────────────────────

@router.get("/activity", response_model=List[schemas.ActivityLog])
def get_activity(db: Session = Depends(get_db)):
    return db.query(models.ActivityLog).order_by(models.ActivityLog.date.desc()).all()


@router.post("/activity", response_model=schemas.ActivityLog)
def log_activity(body: schemas.ActivityLogCreate, db: Session = Depends(get_db)):
    obj = models.ActivityLog(**body.model_dump())
    db.add(obj); db.commit(); db.refresh(obj)
    return obj


@router.put("/activity/{id}", response_model=schemas.ActivityLog)
def update_activity(id: int, body: schemas.ActivityLogCreate, db: Session = Depends(get_db)):
    obj = db.query(models.ActivityLog).filter(models.ActivityLog.id == id).first()
    if not obj:
        raise HTTPException(status_code=404)
    for k, v in body.model_dump().items():
        setattr(obj, k, v)
    db.commit(); db.refresh(obj)
    return obj


@router.delete("/activity/{id}")
def delete_activity(id: int, db: Session = Depends(get_db)):
    obj = db.query(models.ActivityLog).filter(models.ActivityLog.id == id).first()
    if not obj:
        raise HTTPException(status_code=404)
    db.delete(obj); db.commit()
    return {"ok": True}


# ── Stats ─────────────────────────────────────────────────

@router.get("/stats")
def get_stats(db: Session = Depends(get_db)):
    from datetime import timedelta
    today = date.today()
    week_start = today - timedelta(days=today.weekday())

    sessions_this_week = db.query(models.WorkoutSession).filter(
        models.WorkoutSession.date >= week_start
    ).count()

    all_sessions = db.query(models.WorkoutSession).order_by(
        models.WorkoutSession.date.desc()
    ).limit(30).all()

    # Streak: consecutive days with any activity
    activity_dates = set(
        str(a.date) for a in db.query(models.ActivityLog).filter(
            models.ActivityLog.date >= today - timedelta(days=60)
        ).all()
    )
    streak = 0
    check = today
    while str(check) in activity_dates:
        streak += 1
        check = check - timedelta(days=1)

    return {
        "sessions_this_week": sessions_this_week,
        "total_sessions":     db.query(models.WorkoutSession).count(),
        "streak_days":        streak,
    }
