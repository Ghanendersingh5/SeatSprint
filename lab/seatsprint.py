"""Run two local HTTP booking experiments and build an offline report."""
import argparse
import json
import sqlite3
import tempfile
import threading
import time
import webbrowser
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing, contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.request import Request, urlopen
from uuid import uuid4

MODES = ("unsafe", "atomic")


class Inventory:
    def __init__(self, path, capacity):
        self.path = path
        self.capacity = capacity
        with self.connection() as db:
            db.executescript("""
                PRAGMA journal_mode=WAL;
                CREATE TABLE seats(id INTEGER PRIMARY KEY, owner TEXT);
                CREATE TABLE tickets(seq INTEGER PRIMARY KEY, rider TEXT UNIQUE, seat INTEGER);
            """)
            db.executemany("INSERT INTO seats(id) VALUES(?)", [(i+1,) for i in range(capacity)])

    @contextmanager
    def connection(self):
        with closing(sqlite3.connect(self.path, timeout=15)) as db, db:
            yield db

    def book(self, rider, mode, delay, after_read=None):
        if mode not in MODES:
            raise ValueError("Unknown mode")
        with self.connection() as db:
            if mode == "atomic":
                # Obtain the writer reservation BEFORE checking availability.
                db.execute("BEGIN IMMEDIATE")
            previous = db.execute("SELECT seat FROM tickets WHERE rider=?", (rider,)).fetchone()
            if previous:
                return {"seat": previous[0], "status": "replay"}
            row = db.execute("SELECT id FROM seats WHERE owner IS NULL ORDER BY id LIMIT 1").fetchone()
            if not row:
                return {"seat": None, "status": "full"}
            seat = row[0]
            if after_read:
                after_read()
            time.sleep(delay / 1000)
            # Unsafe mode starts its transaction only here. Its read may be stale.
            db.execute("UPDATE seats SET owner=? WHERE id=?", (rider, seat))
            db.execute("INSERT INTO tickets(rider,seat) VALUES(?,?)", (rider, seat))
            return {"seat": seat, "status": "issued"}

    def tickets(self):
        with self.connection() as db:
            return db.execute("SELECT rider,seat FROM tickets ORDER BY seq").fetchall()


class Server(ThreadingHTTPServer):
    request_queue_size = 128


def handler(inventory, mode, delay):
    class Booking(BaseHTTPRequestHandler):
        def do_POST(self):
            if self.path != "/book":
                return self.send_error(404)
            try:
                size = int(self.headers.get("Content-Length", "0"))
                if not 0 < size <= 256:
                    raise ValueError
                rider = json.loads(self.rfile.read(size))["rider"]
                if not isinstance(rider, str) or not 1 <= len(rider) <= 40:
                    raise ValueError
            except (TypeError, ValueError, KeyError):
                return self.send_error(400)
            result = inventory.book(rider, mode, delay)
            data = json.dumps(result).encode()
            self.send_response(201 if result["status"] == "issued" else 200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def log_message(self, *args):
            pass
    return Booking


def experiment(path, mode, seats, riders, workers, delay):
    inventory = Inventory(path, seats)
    with Server(("127.0.0.1", 0), handler(inventory, mode, delay)) as server:
        endpoint = f"http://127.0.0.1:{server.server_port}/book"
        service = threading.Thread(target=server.serve_forever, args=(0.05,))
        service.start()
        gate = threading.Barrier(workers)
        start = time.perf_counter()

        def request(i):
            if i < workers:
                gate.wait(timeout=10)
            name = f"P{i+1:03}"
            body = json.dumps({"rider": name}).encode()
            t = time.perf_counter()
            with urlopen(Request(endpoint, body, {"Content-Type": "application/json"}), timeout=30) as res:
                result = json.load(res)
            end = time.perf_counter()
            return dict(result, rider=name, start=round((t-start)*1000, 2),
                        end=round((end-start)*1000, 2), ms=round((end-t)*1000, 2))

        try:
            with ThreadPoolExecutor(max_workers=workers) as pool:
                events = list(pool.map(request, range(riders)))
        finally:
            server.shutdown()
            service.join()
    tickets = inventory.tickets()
    issued = [(e["rider"], e["seat"]) for e in events if e["status"] == "issued"]
    if sorted(issued) != sorted(tickets):
        raise RuntimeError("HTTP receipts differ from persisted tickets")
    unique = len({seat for _, seat in tickets})
    if mode == "atomic" and not unique == len(tickets) == min(seats, riders):
        raise RuntimeError("Booking invariant failed")
    latencies = sorted(e["ms"] for e in events)
    return dict(mode=mode, events=sorted(events, key=lambda e: e["end"]),
                issued=len(tickets), unique=unique, duplicates=len(tickets)-unique,
                p95=latencies[(95*riders-1)//100], duration=max(e["end"] for e in events))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name, default, low, high in [("seats", 12, 1, 80), ("riders", 60, 1, 500),
                                    ("workers", 12, 1, 32), ("delay", 20, 0, 100)]:
        parser.add_argument("--"+name, type=int, default=default, help=f"{low}–{high}, default {default}")
    parser.add_argument("--open", action="store_true", dest="show")
    args = parser.parse_args()
    if not (1 <= args.seats <= 80 and 1 <= args.riders <= 500 and
            1 <= args.workers <= 32 and 0 <= args.delay <= 100):
        parser.error("Value out of range. See --help.")
    config = dict(seats=args.seats, riders=args.riders, workers=min(args.workers,args.riders), delay=args.delay)
    runs = []
    with tempfile.TemporaryDirectory() as folder:
        for mode in MODES:
            run = experiment(Path(folder)/mode, mode, **config)
            print(f"{mode:8} | {run['issued']} tickets | {run['unique']} seats | "
                  f"{run['duplicates']} duplicate tickets | p95 {run['p95']} ms")
            runs.append(run)
    data = json.dumps(dict(config=config, runs=runs))
    template = Path(__file__).with_name("report.html").read_text(encoding="utf8")
    out = Path("results") / uuid4().hex[:8]
    out.mkdir(parents=True)
    (out/"events.json").write_text(data, encoding="utf8")
    report = out/"SeatSprint.html"
    report.write_text(template.replace("__DATA__", data), encoding="utf8")
    print(report.resolve())
    if args.show:
        webbrowser.open(report.resolve().as_uri())


if __name__ == "__main__":
    main()
