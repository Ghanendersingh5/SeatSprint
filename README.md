# SeatSprint

[![Live Demo](https://img.shields.io/badge/Live_Demo-Open_SeatSprint-174b42?style=for-the-badge)](https://ghanendersingh5.github.io/SeatSprint/)

[Explore the interactive concurrency report](https://ghanendersingh5.github.io/SeatSprint/report.html). The live demo uses browser-local IndexedDB. Open two tabs in the same browser profile to try competing bookings.

SeatSprint is a bus reservation demo for a simulated Delhi–Jaipur trip. Pick one of 24 seats, hold it for 90 seconds, then pay or release it. A separate concurrency lab shows how two passengers can receive the same seat when a reservation check and write happen separately.

## Try it

- **Windows** — Extract the project, install Python 3.12 or 3.13, and double-click `START.bat`. The launcher creates a virtual environment, installs dependencies, and opens [SeatSprint](http://127.0.0.1:8765). Keep the terminal open. Press Ctrl+C to stop.
- **Offline** — Open [SeatSprint-Demo.html](SeatSprint-Demo.html) from a local copy in Chrome or Edge. Bookings stay in IndexedDB. Reset demo clears this browser’s offline bookings.
- **Docker** — Run `docker compose up --build` and visit the same local address. Compose stores bookings in a named volume.

For a two-passenger walkthrough, open the local address in two independently created tabs. Hold a seat in one tab and watch it become unavailable in the other. Release it or let the hold expire. Keep the original tab open to manage its bookings.

## Features

- Live seat availability refreshed every 1.5 seconds
- One active hold per rider, with server-side expiry
- Simulated payment, release and refund operations with retry handling
- Replayable [race report](sample/SeatSprint.html) and [experiments](LAB.md) with configurable riders, seats, delay and workers

## Architecture and technology

```text
Browser (HTML, CSS, JavaScript)
    | HTTP requests with a per-tab rider ID
    v
Uvicorn -> FastAPI + Pydantic (booking.py)
    | BEGIN IMMEDIATE
    v
SQLite (bookings.db, WAL mode)
```

The API acquires the SQLite write lock before expiring old holds and checking availability. Partial unique indexes enforce one active reservation per seat and one hold per rider. Retrying a hold with the same reference preserves its original deadline. Even reads perform expiry cleanup, so frequent polling can increase write contention.

The standalone lab in `seatsprint.py` uses Python’s standard library and synthetic riders. Its reports are separate from the booking database. Run `python seatsprint.py --open` to generate a fresh report under `results/`.

## Manual installation

From the project directory, use Python 3.12 or 3.13 with SQLite support. Internet access is required for the first dependency installation.

**Windows PowerShell**

```powershell
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe server.py
```

**macOS or Linux**

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python server.py
```

The server provides the [booking page](http://127.0.0.1:8765/), [API documentation](http://127.0.0.1:8765/docs), [health check](http://127.0.0.1:8765/health) and [race replay](http://127.0.0.1:8765/lab). Set `SEAT_DB` to change the database path or `HOLD_SECONDS` to change hold duration. Rebuild the offline page with `python build_demo.py` after editing `index.html` or `offline.js`.

## Tests and results

Run these commands in the virtual environment. On Windows, replace `python` with `.\.venv\Scripts\python.exe`.

```bash
python -m pip check
python -m unittest -v
python rush.py
```

| Local check on Windows with Python 3.13.3 | Observed result |
| --- | --- |
| Dependency consistency | No broken requirements |
| Booking API and concurrency lab | 14 of 14 tests passed |
| 100 HTTP attempts for one seat using 20 workers | 1 success, 99 HTTP 409 conflicts, 1 paid reservation |

The race check uses HTTPX and a temporary database. It measures booking correctness for this scenario. The [GitHub Actions workflow](.github/workflows/tests.yml) runs the tests and race check on Python 3.12.

## Scope

Keep the service on localhost. Rider IDs identify browser tabs and provide no account authentication. The trip, payments and refunds are simulated. The offline demo and server maintain independent data.

Created by Ghanender Singh.
