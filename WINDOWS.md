# SeatSprint 3.0 • Ghanender Singh

## Windows पर कैसे चलाएँ

1. ZIP पर right-click करके Extract All चुनें। पुराने SeatSprint 2.0 को अलग रखें। अगर वह चल रहा है तो उसके terminal में Ctrl+C दबाएँ। दोनों versions port 8765 इस्तेमाल करते हैं।
2. Node.js 24 या नया version होना चाहिए। Terminal में node -v लिखकर जाँचें। जरूरत हो तो https://nodejs.org/ से डाउनलोड करें।
3. START.bat पर double-click करें। या इसी folder के terminal में node local.mjs चलाएँ। पहली बार चलाने के लिए npm install की जरूरत नहीं है। http://127.0.0.1:8765 खोलें और terminal खुला रखें।
4. Sign in → New here? Create account पर जाएँ। टिकट पर दिखने वाला नाम English में लिखें। पहला account admin है। Copy sign-in key दबाकर अपनी key किसी password manager में सुरक्षित रखें। Key को GitHub, chat या screenshot में कभी न डालें। Key खोने पर account वापस पाने का विकल्प नहीं है।
5. दूसरा account बनाने के लिए एक अलग incognito window में वही address खोलें। एक ही तारीख और बस पर एक ही seat चुनें। पहले account से hold करें। दूसरी window में अगले refresh पर वह सीट unavailable दिखेगी।
6. Simulate payment → My tickets → PDF ticket से PDF लें। Cancel & refund से seat फिर उपलब्ध होगी। Admin में कुल confirmed seats और simulated fares देखें।

## Local development

The compiled React client is included. Run node checks/verify.mjs from the root for the database and PDF logic tests. To change the UI, edit app/page.tsx and app/globals.css then run npm install and npm run build. To change the API, edit app/service.mjs then restart node local.mjs. Start scripts are for loopback development. Do not deploy this desktop server on a public interface.

The desktop edition uses Node's built-in SQLite module and stores records in seatsprint3.db. The hosted version uses Cloudflare D1. Each installation has separate accounts, keys and reservations. There is no import of previous bookings. Never upload database files or account keys. The project models single-seat purchases and simulated payments. It has no production identity verification, account recovery or real payment integration.

The optional original Python race lab is in lab/. Run python seatsprint.py --open inside that directory with Python 3.10+ to create a fresh local comparison. Its historical replay is independent of the booking system. See ARCHITECTURE.md for hosted design notes.

## Interview proof

Show how the active-seat partial unique index covers day, trip and seat, then show how the hold timer checks expiry on the server. Demonstrate refund and rebooking. The local JavaScript service test makes 100 overlapping handler calls on one SQLite connection. It verifies a single successful hold and 99 conflicts, not deployed throughput.

Suggested resume line after you run and understand the exercise

Developed a React and TypeScript bus reservation demo with timed seat holds, PDF tickets and role-based reporting. Verified one successful hold across 100 competing requests in a local SQLite test.
