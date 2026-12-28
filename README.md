# SeatSprint 3.0

SeatSprint is a local bus reservation simulator. Choose a route and date, hold a seat for up to 90 seconds, simulate payment and download a PDF ticket. Cancelling a ticket records a simulated refund and releases the seat. The administrator can review booking counts and fares.

[Open the 2.0 browser demo](https://ghanendersingh5.github.io/SeatSprint/) | [Explore the race report](https://ghanendersingh5.github.io/SeatSprint/report.html) | [Run version 2.0](version-2.0/README.md) | [Windows setup in Hindi](WINDOWS.md)

The Pages demo uses browser storage. Version 3.0 runs locally with its own SQLite database. Accounts and bookings stay separate across versions.

## Quick start

Install Node.js 24 or newer. From the repository root, run the included client and server together.

```sh
node local.mjs
```

On Windows, double-click START.bat. Open [SeatSprint](http://127.0.0.1:8765) and keep the terminal open. Stop any 2.0 server using the same port first.

1. Create an account. The first account on a fresh database becomes the administrator. Save the sign-in key in a password manager. There is no recovery flow.
2. Open a private browser window and create a second account. Select the same departure, date and seat in both windows.
3. Hold the seat in one window and refresh the other. Confirm payment before expiry, then open **My tickets** to download the PDF. Cancel and try booking again.

Use fictional data. All payments are simulated. Keep the server on loopback and keep sign-in keys and seatsprint3.db private.

## Architecture

| Component | Responsibility |
| --- | --- |
| app/page.tsx and app/globals.css | React and TypeScript booking interface |
| local.mjs | Serves the bundled client and handles POST /api on loopback |
| app/service.mjs and app/trips.mjs | Account roles, departures, seat availability and reservation transitions |
| checks/sqlite.mjs and drizzle/ | Node SQLite adapter and schema with partial unique indexes |
| app/pdf.mjs | Generates printable tickets |
| lab/ | Standalone Python experiment comparing reservation strategies |

See [reservation details](ARCHITECTURE.md) and the [lab guide](lab/LAB.md).

## Development and verification

The compiled client ships in public/. After editing the UI, rebuild it with the locked dependencies. The optional lab requires Python 3.10 or newer.

```sh
npm ci
npm run build
npm test
python -m unittest discover -s lab
```

Local results on Windows with Node.js 24.15 and Python 3.13

| Check | Result |
| --- | --- |
| React bundle | Passed |
| Service and PDF checks | Passed, including registration, permissions, expiry, retries, refunds and reporting |
| 100 overlapping requests on one SQLite connection | 1 hold and 99 conflicts |
| Python race lab | 6 tests passed |
| Version 2.0 regression suite | 14 tests passed |
| Version 2.0 rush simulation | 100 riders, 1 paid booking and 99 conflicts |

The single-connection check measures booking correctness. Production throughput remains unmeasured. To repeat the legacy checks, enter version-2.0, install requirements.txt in a virtual environment, then run python -m unittest and python rush.py.
