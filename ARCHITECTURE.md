# Reservation lifecycle

The React client sends requests to the local Node server. The service uses a D1-style database interface implemented locally by checks/sqlite.mjs with node:sqlite. The schema comes from drizzle/ on first use.

A claim retires expired holds and attempts the new insert in a transaction. A partial unique index limits each date, trip and seat to one active reservation. The server caps a hold at the earlier of 90 seconds and departure.

Only the owner can confirm a live hold. Payment changes the existing row to paid, keeping the seat occupied. A release, expiry or refund makes the seat available again. The operator view aggregates reservations by departure.

The recorded Python race experiment is independent of this database. GitHub Pages continues to serve the static files under docs/.
