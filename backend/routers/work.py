from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from database import get_db
from models.work import Client, Job
from schemas import work as schemas
from datetime import date, timedelta
from typing import List
from collections import defaultdict

router = APIRouter(prefix="/work", tags=["work"])


def get_or_404(db, Model, id):
    obj = db.query(Model).filter(Model.id == id).first()
    if not obj:
        raise HTTPException(status_code=404, detail="Not found")
    return obj


# ── Jobs ──────────────────────────────────────────────────

@router.get("/jobs", response_model=List[schemas.Job])
def get_jobs(db: Session = Depends(get_db)):
    return db.query(Job).order_by(Job.date, Job.time).all()


@router.post("/jobs", response_model=schemas.Job)
def create_job(body: schemas.JobCreate, db: Session = Depends(get_db)):
    data = body.model_dump()

    # Resolve client: prefer explicit client_id, then match/create by name
    if data["client_id"]:
        client = db.query(Client).filter(Client.id == data["client_id"]).first()
        if client:
            if not data["client_name"]:
                data["client_name"] = client.name
            if not data["address"]:
                data["address"] = client.address
    elif data["client_name"]:
        name = data["client_name"].strip()
        # Case-insensitive match against existing clients
        client = db.query(Client).filter(
            Client.name.ilike(name)
        ).first()
        if client:
            data["client_id"] = client.id
        else:
            # Auto-create a new client profile
            new_client = Client(
                name=name,
                address=data.get("address", ""),
            )
            db.add(new_client); db.flush()  # get id without full commit
            data["client_id"] = new_client.id

    obj = Job(**data)
    db.add(obj); db.commit(); db.refresh(obj)
    return obj


@router.put("/jobs/{id}", response_model=schemas.Job)
def update_job(id: int, body: schemas.JobCreate, db: Session = Depends(get_db)):
    obj = get_or_404(db, Job, id)
    for k, v in body.model_dump().items():
        setattr(obj, k, v)
    db.commit(); db.refresh(obj)
    return obj


@router.delete("/jobs/{id}")
def delete_job(id: int, db: Session = Depends(get_db)):
    obj = get_or_404(db, Job, id)
    db.delete(obj); db.commit()
    return {"ok": True}


# ── Clients ───────────────────────────────────────────────

@router.get("/clients", response_model=List[schemas.ClientSummary])
def get_clients(db: Session = Depends(get_db)):
    clients = db.query(Client).order_by(Client.name).all()
    result = []
    for c in clients:
        completed = [j for j in c.jobs if j.status == "Completed"]
        total_spent   = sum(j.price_charged for j in completed)
        job_count     = len(c.jobs)
        last_job_date = max((j.date for j in completed), default=None)
        result.append(schemas.ClientSummary(
            id=c.id, name=c.name, phone=c.phone,
            address=c.address, notes=c.notes,
            created_at=c.created_at,
            total_spent=total_spent,
            job_count=job_count,
            last_job_date=last_job_date,
        ))
    return result


@router.get("/clients/{id}", response_model=schemas.Client)
def get_client(id: int, db: Session = Depends(get_db)):
    return get_or_404(db, Client, id)


@router.post("/clients", response_model=schemas.ClientSummary)
def create_client(body: schemas.ClientCreate, db: Session = Depends(get_db)):
    obj = Client(**body.model_dump())
    db.add(obj); db.commit(); db.refresh(obj)
    return schemas.ClientSummary(
        id=obj.id, name=obj.name, phone=obj.phone,
        address=obj.address, notes=obj.notes,
        created_at=obj.created_at,
        total_spent=0, job_count=0, last_job_date=None,
    )


@router.put("/clients/{id}", response_model=schemas.ClientSummary)
def update_client(id: int, body: schemas.ClientCreate, db: Session = Depends(get_db)):
    obj = get_or_404(db, Client, id)
    for k, v in body.model_dump().items():
        setattr(obj, k, v)
    db.commit(); db.refresh(obj)
    completed = [j for j in obj.jobs if j.status == "Completed"]
    return schemas.ClientSummary(
        id=obj.id, name=obj.name, phone=obj.phone,
        address=obj.address, notes=obj.notes,
        created_at=obj.created_at,
        total_spent=sum(j.price_charged for j in completed),
        job_count=len(obj.jobs),
        last_job_date=max((j.date for j in completed), default=None),
    )


@router.delete("/clients/{id}")
def delete_client(id: int, db: Session = Depends(get_db)):
    obj = get_or_404(db, Client, id)
    db.delete(obj); db.commit()
    return {"ok": True}


# ── Stats ─────────────────────────────────────────────────

@router.get("/stats")
def get_stats(db: Session = Depends(get_db)):
    today = date.today()
    week_start = today - timedelta(days=today.weekday())
    month_start = today.replace(day=1)

    all_jobs = db.query(Job).all()
    completed = [j for j in all_jobs if j.status == "Completed"]

    week_jobs     = [j for j in completed if j.date >= week_start]
    month_jobs    = [j for j in completed if j.date >= month_start]
    upcoming_jobs = [j for j in all_jobs if j.status in ("Booked","Confirmed") and j.date >= today]

    total_clients = db.query(Client).count()
    clients_with_multi = db.query(Job.client_id)\
        .filter(Job.status == "Completed", Job.client_id != None)\
        .group_by(Job.client_id)\
        .having(func.count(Job.id) > 1)\
        .count()

    repeat_pct = round(clients_with_multi / total_clients * 100) if total_clients else 0

    avg_price = round(sum(j.price_charged for j in completed) / len(completed), 2) if completed else 0
    avg_time  = round(sum(j.time_taken for j in completed) / len(completed)) if completed else 0

    return {
        "jobs_this_week":    len(week_jobs),
        "earned_this_week":  round(sum(j.price_charged for j in week_jobs), 2),
        "earned_this_month": round(sum(j.price_charged for j in month_jobs), 2),
        "avg_job_price":     avg_price,
        "avg_time_mins":     avg_time,
        "repeat_client_pct": repeat_pct,
        "upcoming_count":    len(upcoming_jobs),
        "total_clients":     total_clients,
    }


# ── Money stats ───────────────────────────────────────────

@router.get("/money")
def get_money_stats(db: Session = Depends(get_db)):
    today = date.today()
    week_start  = today - timedelta(days=today.weekday())
    month_start = today.replace(day=1)
    prev_week_start  = week_start  - timedelta(weeks=1)
    prev_month_start = (month_start - timedelta(days=1)).replace(day=1)

    all_completed = db.query(Job).filter(Job.status == "Completed").order_by(Job.date).all()

    def income(jobs): return round(sum(j.price_charged or 0 for j in jobs), 2)

    week_jobs  = [j for j in all_completed if j.date >= week_start]
    month_jobs = [j for j in all_completed if j.date >= month_start]
    prev_week  = [j for j in all_completed if prev_week_start <= j.date < week_start]
    prev_month = [j for j in all_completed if prev_month_start <= j.date < month_start]

    week_income  = income(week_jobs)
    month_income = income(month_jobs)
    prev_week_income  = income(prev_week)
    prev_month_income = income(prev_month)

    def pct_change(curr, prev):
        if not prev: return None
        return round((curr - prev) / prev * 100, 1)

    # Weekly breakdown — last 12 weeks
    weekly = []
    for i in range(11, -1, -1):
        ws = week_start - timedelta(weeks=i)
        we = ws + timedelta(days=6)
        wj = [j for j in all_completed if ws <= j.date <= we]
        label = ws.strftime("%-d %b")
        weekly.append({"week": label, "income": income(wj), "jobs": len(wj)})

    # Monthly breakdown — last 12 months
    monthly = []
    for i in range(11, -1, -1):
        # Roll back i months
        m = today.month - i
        y = today.year
        while m <= 0:
            m += 12; y -= 1
        ms = date(y, m, 1)
        me_m = m + 1 if m < 12 else 1
        me_y = y if m < 12 else y + 1
        me = date(me_y, me_m, 1) - timedelta(days=1)
        mj = [j for j in all_completed if ms <= j.date <= me]
        monthly.append({"month": ms.strftime("%b '%y"), "income": income(mj), "jobs": len(mj)})

    # Top clients
    client_totals = defaultdict(lambda: {"name": "", "total": 0, "jobs": 0})
    for j in all_completed:
        key = j.client_id or j.client_name or "Unknown"
        client_totals[key]["name"]  = j.client_name or "Unknown"
        client_totals[key]["total"] = round(client_totals[key]["total"] + (j.price_charged or 0), 2)
        client_totals[key]["jobs"] += 1
    top_clients = sorted(client_totals.values(), key=lambda x: x["total"], reverse=True)[:5]

    # Best earning day
    day_totals = defaultdict(float)
    for j in all_completed:
        day_totals[str(j.date)] += j.price_charged or 0
    best_day = max(day_totals.items(), key=lambda x: x[1], default=(None, 0))

    # Job type breakdown
    type_totals = defaultdict(lambda: {"type": "", "total": 0, "jobs": 0})
    for j in all_completed:
        t = j.job_type or "Other"
        type_totals[t]["type"]  = t
        type_totals[t]["total"] = round(type_totals[t]["total"] + (j.price_charged or 0), 2)
        type_totals[t]["jobs"] += 1
    job_types = sorted(type_totals.values(), key=lambda x: x["total"], reverse=True)[:6]

    # Money per hour
    timed_jobs = [j for j in all_completed if j.time_taken and j.time_taken > 0 and j.price_charged]
    avg_per_hour = round(
        sum(j.price_charged / (j.time_taken / 60) for j in timed_jobs) / len(timed_jobs), 2
    ) if timed_jobs else 0

    # Smart insights
    insights = []
    wc = pct_change(week_income, prev_week_income)
    mc = pct_change(month_income, prev_month_income)
    if wc is not None:
        word = "more" if wc >= 0 else "less"
        insights.append(f"You earned {abs(wc)}% {word} this week than last week")
    if mc is not None:
        word = "more" if mc >= 0 else "less"
        insights.append(f"You earned {abs(mc)}% {word} this month than last month")
    avg = round(income(all_completed) / len(all_completed), 2) if all_completed else 0
    if week_jobs:
        w_avg = round(income(week_jobs) / len(week_jobs), 2)
        if w_avg > avg:
            insights.append(f"Your average job value this week (${w_avg}) is above your overall average (${avg})")
    if not insights:
        insights.append("Complete jobs to start seeing insights")

    return {
        "week_income":       week_income,
        "month_income":      month_income,
        "week_jobs":         len(week_jobs),
        "month_jobs":        len(month_jobs),
        "total_completed":   len(all_completed),
        "avg_job_price":     avg,
        "avg_per_hour":      avg_per_hour,
        "week_change_pct":   wc,
        "month_change_pct":  mc,
        "weekly_breakdown":  weekly,
        "monthly_breakdown": monthly,
        "top_clients":       top_clients,
        "job_types":         job_types,
        "best_day":          {"date": best_day[0], "income": round(best_day[1], 2)},
        "insights":          insights,
    }
