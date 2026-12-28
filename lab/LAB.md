# SeatSprint | A reproducible booking race

A local systems lab for Ghanender Singh. Explore what happens when several passengers claim the first available bus seat at once. All traffic stays on loopback. All riders are synthetic.

## Start in two minutes

Extract the ZIP first. Open sample/SeatSprint.html in a browser for the recorded run. Click Replay, pause, then choose Conflicted seats. A repeated seat number across different riders is the evidence.

For a fresh run use Python 3.10+ with SQLite support. No pip packages, API keys or account needed. In the extracted folder containing seatsprint.py run these commands on Windows.

```
py seatsprint.py --open
py -m unittest -v
```

On macOS or Linux replace py with python3. Tested on Linux. If the browser does not open, copy the printed path into your browser. Each run writes a new results folder with an offline HTML report and raw JSON. Keep report.html beside seatsprint.py. It is a template.

## Three experiments

```
py seatsprint.py --workers 1 --open
py seatsprint.py --workers 12 --seats 12 --riders 60 --delay 20 --open
py seatsprint.py --workers 12 --seats 12 --riders 60 --delay 0 --open
```

Predict the result first. With one client the two methods should agree. More clients and a longer delay usually make the bug easier to see. Zero delay does not guarantee safety. Timing changes between runs. Use the barrier test to reproduce the bug deterministically.

## Read the code in this order

1. In test_seatsprint.py, test_force_stale_read forces both threads to finish the read before either may write.
2. In seatsprint.py, Inventory.book implements both strategies. SQLite starts the unsafe transaction at UPDATE under Python's legacy transaction control. Both clients can see an empty seat, then the second update overwrites the first owner. Both tickets survive. Counting occupied seats alone hides the bug.
3. BEGIN IMMEDIATE reserves the database writer before the lookup. The next writer sees the committed state. The atomic path also checks rider identity inside the transaction so a repeat returns the same ticket.
4. experiment starts a temporary threaded HTTP server for POST /book with a JSON rider field. Each request opens its own connection. The client pool sends a burst, then refills as requests finish. After shutdown the audit compares HTTP receipts to committed tickets. The database is temporary.
5. report.html renders events in response order. The two runs happen sequentially. Request latency includes local HTTP and lock waits. Total time includes client startup. Neither measures internet traffic.

## Recorded example

The sample used 60 riders, 12 seats, 12 workers and a 20 ms artificial delay.

| Strategy | Tickets | Distinct seats | Extra tickets | p95 ms |
|---|---:|---:|---:|---:|
| Read first | 60 | 6 | 54 | 72.91 |
| Begin immediate | 12 | 12 | 0 | 343.34 |

Extra tickets = tickets minus distinct booked seats. A slow correct response and a fast incorrect response are different outcomes. The delay is intentionally inside the atomic transaction. A real service should keep that transaction short. The schema deliberately allows repeated seat IDs to expose the race. Never deploy the unsafe path or this lab server.

## Make it your own — 7 दिन का प्लान

- दिन 1–2 में एक और बारह workers वाले runs की तुलना करो। दो riders की timeline कागज़ पर बनाओ और समझाओ कि आखिरी UPDATE से क्या छिप गया।
- दिन 3 पर एक नया test लिखो। 20 अलग riders को आखिरी एक सीट चाहिए। ठीक एक टिकट मिलना चाहिए और 19 बार full आना चाहिए।
- दिन 4–5 पर तीसरा mode जोड़ो। UPDATE में AND owner IS NULL लगाओ। rowcount शून्य आए तो transaction छोड़कर अगली कोशिश में फिर से सीट पढ़ो। retries की सीमा तय करो और conflicts गिनो। नए mode की अलग schema में tickets.seat पर UNIQUE लगाओ। पुराने दोनों modes तुलना के लिए बचाओ।
- दिन 6 पर 1, 4, 8 और 16 workers की हर setting को पाँच बार चलाओ। अलग-अलग runs के p95 का median और duplicate count लिखो। मशीन और Python version भी दर्ज करो।
- दिन 7 पर README में अपने नतीजे और design decisions लिखो। दो मिनट का demo record करो। अपने बदलाव और AI की मदद साफ बताओ।

## Interview prompt

Why not add a UNIQUE constraint alone? It can block duplicate tickets, but the service must also roll back the failed claim and decide whether to retry or report a conflict. Explain what happens when the same rider retries after the database commits but before the HTTP reply arrives.
