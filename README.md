# COM7 Careers · Interview Scheduling System

Online interview booking for internship candidates, plus an admin area for HR. Candidates on HR's applicant sheet come in with their national ID and phone number (no sign-up), see the result of HR's first interview and, if they passed, pick a region and a time slot, and get a Google Meet room made automatically. HR runs the queue, records decisions and announces results.

Live: https://com7-interview-scheduling.vercel.app (HR area at `/#/admin`). Every push to `main` deploys to production.

Stack: Vite, React, TypeScript, Framer Motion · Supabase (Postgres, Auth, Storage, Edge Functions, Realtime) · Google Apps Script (Calendar + Meet) · hosted on Vercel.

```
npm install
npm run dev      # http://localhost:5173
npm run build
npm test
```

## Setup

1. Create a Supabase project and run the migrations in `supabase/migrations/` in order.
2. Deploy the functions in `supabase/functions/` (`enter`, `staff-admin`, `meet-sync` with JWT verification off, they check the caller themselves; `roster-check`, `roster-notes` with it on).
3. Copy the project URL and publishable key into `.env`:
   ```
   VITE_SUPABASE_URL=https://<project>.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```
   Never put a secret key in the front end.
4. Create the first admin: add an Auth user `<username>@staff.internal` (email confirmed) and a matching row in `public.staff` with `role = 'admin'`. More staff are added from the admin area.
5. Meet automation (optional): create `apps-script/meet.gs` from the template in its header comment, deploy it as a web app, then store three secrets in Vault: `meet_hook_secret`, `meet_script_secret` (the same value as `SECRET` in the script) and `meet_script_url`. The file holds a secret and is git-ignored. Without it, bookings still work and HR attaches links by hand.

## How it works

- **Candidate flow** (`/`): enter a national ID and phone number, see HR's first-interview result, complete the application, choose a region, a day and a slot, confirm, then wait in a room with a countdown and the Meet link. One active booking per candidate. A seat is a database constraint: two people can never take the last seat.
- **HR admin** (`/#/admin`): dashboard, events (regions) and their slots, the interview queue per day, candidates with their full application and resume, announcing results, attaching links by hand, and user management. Interviewers see only the queue and candidates.
- **Results stay private** until HR announces an event. This is enforced by row level security, not just hidden in the UI.
- **Meet**: a booking, a move or a cancel fires a database trigger, which calls `meet-sync`, which asks the Apps Script to create, move or delete one Calendar event with a Meet room. Google emails the invite. If Apps Script fails (quota, overload), a cron job calls `meet-sync` every minute to retry: rooms up to 6 times with growing waits, deletions up to 12 times (they are tracked in `meet_cleanup`, since the booking row is already gone). A room that still fails is marked failed and HR attaches a link by hand.
- **Speed**: screens read an in-memory copy (`src/store.ts`) and writes go to the server in the background; Realtime keeps other people's changes in sync. The admin screens are a separate download.

Slot generation lives in `src/events.ts`, the application form rules in `src/application.ts`.
