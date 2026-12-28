"""Persistent, single-trip reservation service. All timestamps are Unix seconds."""
import os
import sqlite3
import time
from contextlib import contextmanager

from fastapi import FastAPI, Header, HTTPException
from fastapi.responses import FileResponse
from pathlib import Path
from pydantic import BaseModel, Field

ROOT = Path(__file__).resolve().parent
DB = os.getenv("SEAT_DB", str(ROOT / "bookings.db"))
TTL = int(os.getenv("HOLD_SECONDS", "90"))
app = FastAPI(title="SeatSprint", version="2.0")


@contextmanager
def transaction():
    db = sqlite3.connect(DB, timeout=15, isolation_level=None)
    db.row_factory = sqlite3.Row
    try:
        db.execute("BEGIN IMMEDIATE")
        now = int(time.time())
        db.execute("UPDATE reservations SET state='expired' WHERE state='held' AND deadline<=?", (now,))
        yield db, now
        db.commit()
    finally:
        db.close()  # Uncommitted changes roll back on exceptions.


def initialize():
    with sqlite3.connect(DB) as db:
        db.executescript("""
        PRAGMA journal_mode=WAL;
        CREATE TABLE IF NOT EXISTS reservations(
            ref TEXT PRIMARY KEY, rider TEXT NOT NULL,
            seat INTEGER NOT NULL CHECK(seat BETWEEN 1 AND 24),
            state TEXT NOT NULL CHECK(state IN ('held','paid','expired','released','refunded')),
            created INTEGER NOT NULL, deadline INTEGER NOT NULL);
        CREATE UNIQUE INDEX IF NOT EXISTS occupied ON reservations(seat)
          WHERE state IN ('held','paid');
        CREATE UNIQUE INDEX IF NOT EXISTS one_hold ON reservations(rider)
          WHERE state='held';
        CREATE INDEX IF NOT EXISTS by_rider ON reservations(rider,created);
        """)


initialize()


class Claim(BaseModel):
    seat: int = Field(ge=1, le=24, strict=True)
    ref: str = Field(pattern=r"^[a-f0-9]{32}$")


def snapshot(db, now, rider):
    seats = {row["seat"]: row["state"] for row in db.execute(
        "SELECT seat,state FROM reservations WHERE state IN ('held','paid')")}
    mine = [dict(row) for row in db.execute(
        "SELECT ref,seat,state,deadline FROM reservations WHERE rider=? AND state IN ('held','paid','refunded') ORDER BY rowid DESC",
        (rider,))]
    return {"now": now, "seats": seats, "mine": mine, "ttl": TTL}


Rider = Header(alias="X-Rider", pattern=r"^[a-f0-9]{32}$")


@app.get("/api/seats")
def seats(rider: str = Rider):
    with transaction() as (db, now):
        return snapshot(db, now, rider)


@app.post("/api/hold")
def hold(claim: Claim, rider: str = Rider):
    with transaction() as (db, now):
        old = db.execute("SELECT * FROM reservations WHERE ref=?", (claim.ref,)).fetchone()
        if old:
            if old["rider"] != rider or old["seat"] != claim.seat or old["state"] != "held":
                raise HTTPException(409, "Request already closed. Refresh and try again.")
        else:
            try:
                db.execute("INSERT INTO reservations VALUES(?,?,?,'held',?,?)",
                           (claim.ref, rider, claim.seat, now, now + TTL))
            except sqlite3.IntegrityError:
                raise HTTPException(409, "Seat unavailable or you already have a hold.")
        return snapshot(db, now, rider)


@app.post("/api/{ref}/{action}")
def transition(ref: str, action: str, rider: str = Rider):
    rules = {"pay": ("held", "paid"), "release": ("held", "released"),
             "refund": ("paid", "refunded")}
    if action not in rules:
        raise HTTPException(404, "Unknown action")
    source, target = rules[action]
    with transaction() as (db, now):
        row = db.execute("SELECT state FROM reservations WHERE ref=? AND rider=?", (ref,rider)).fetchone()
        if not row:
            raise HTTPException(404, "Booking not found")
        if row["state"] == source:
            db.execute("UPDATE reservations SET state=? WHERE ref=?", (target,ref))
        elif row["state"] != target:
            raise HTTPException(409, "Booking is " + row["state"] + ". Refresh to see available seats.")
        return snapshot(db, now, rider)


@app.get("/")
def home():
    return FileResponse(ROOT / "index.html")


@app.get("/lab")
def lab():
    return FileResponse(ROOT / "sample" / "SeatSprint.html")


@app.get("/health")
def health():
    with transaction() as (db, now):
        counts = dict(db.execute("SELECT state,count(*) FROM reservations GROUP BY state"))
        return {"status":"up", "counts":counts}
