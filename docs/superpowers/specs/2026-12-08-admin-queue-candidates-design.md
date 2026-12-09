# Admin area: interview queue + candidates (round 1)

## Why
The redesigned candidate flow mirrors the original Apps Script scheduler (`Script_Interview_Scheduler`).
HR needs the daily-work part of that app's admin side in the new design: see who is interviewing
when, track whether each interview happened, and record a hiring decision per candidate.

## Scope
- **In:** admin login at `/#/admin`; **Interview queue** page; **Candidates** page with a detail drawer.
- **Out (this round):** dashboard, managing days/slots, attaching interview links, managing users/positions,
  showing the decision to the candidate. Interviews are **online only** (onsite removed from the candidate flow).

## Approaches considered
1. **Hash route + localStorage store (picked).** `#/admin` swaps the root component; bookings and accounts
   persist in localStorage so the admin sees what candidates book in the same browser. No new dependencies.
2. React Router + same store: more machinery than two pages need.
3. Admin with its own separate mock data: cheaper, but the admin would never see the candidate's real booking.

## Design
- **Data (`src/data.ts`, `src/store.ts`):**
  - Account gains `result` (`pending | pass | fail | keep`), `reason`, `reviewedAt`.
  - Booking per candidate email: date, time, queue, note, Meet link, interview status (`waiting | done | noshow`).
  - Booking upserts by email (reschedule replaces), cancel deletes. A slot is taken if the mock hash says so or
    another candidate booked it. ~12 sample candidates are seeded once, placed on the mock "taken" slots so the
    two views agree.
  - Logging in with an email that has a booking reopens the waiting step.
  - Admin views listen to the `storage` event, so a booking made in another tab appears live.
- **Admin login:** separate form, mock demo account, session in sessionStorage.
- **Queue page:** day navigation (defaults to the nearest day with bookings from today), search by name, status
  filter, counts; each row: queue code, time, name, university · major, copy/open Meet link, status select.
- **Candidates page:** search + decision filter; table of name, university/major, interview date, decision.
  Row opens a drawer with full details and decision buttons; `fail` and `keep` require a reason (as in the original).

## Left to the builder
Visual details within the existing brand tokens (green `--brand`, dark `--card`, Prompt / IBM Plex Sans Thai).

---

# Round 2: interview links + user management

## Decisions (user)
- **Links:** keep the automatic Meet room per candidate as the default; HR can override it (picked over "no link until HR attaches").
- **Interviewers log in** with a limited view (picked over "interviewers are just a list" and "assign an interviewer per slot").

## Design
- **Attach links page (admin only):** day navigation shared with the queue; tick candidates or "select all";
  paste one link (must be http/https) and attach to the selected, or to the whole day after a confirm dialog.
  Each row shows the current link, tagged automatic / attached, with "back to automatic". The candidate's
  waiting step, the queue and the candidate drawer all use the same effective link (`linkFor`).
- **Users page (admin only):** table of staff (name, username, role, title, created); filter by role.
  Add / edit in a side panel: name, username (2–30 chars, unique, fixed after creation), password (min 6, as in the
  original; blank on edit keeps it), role (HR admin / interviewer), title. Delete asks first; you cannot delete
  yourself, demote yourself, or remove / demote the last admin.
- **Login:** username + password checked against the staff list; demo buttons for admin
  and interviewer. Interviewers see only Queue and Candidates.
- **Mock caveat:** staff passwords are stored in localStorage so the mock login can check them. Demo only.

## Not in this round
Assigning an interviewer to a slot (the candidate's confirm step still names the fixed interviewer), status-change history.

---

# Round 3: events (admin creates, candidate chooses)

## Decisions (user)
- Slots are **generated automatically** from event settings (picked over building slots by hand).
- A candidate has **one active booking**; to change event they cancel first.
- The user does not yet know which departments interns will join, so **department and position are free text per event**, not fixed. "Put whatever fields make sense."

## Event
`name`, `department`, `position`, `description` (note to candidates), booking window (`bookFrom`–`bookUntil`),
interview dates (`interviewFrom`–`interviewTo`, weekdays only), daily hours (`dayStart`–`dayEnd`), lunch break 12:00–13:00 on/off,
`minutes` per interview, `capacity` per slot, `active` switch, `closedDays` (dates admin closed).
Slots per day are computed from these (`src/events.ts`); a slot is full when bookings in it reach `capacity`.
Online only, so no type / location field yet.

## Candidate flow
Six steps: log in → **choose event** → day → time → confirm → waiting room. Day and time availability come from the chosen event.
Cards show department, position, interview dates, booking deadline, note, seats left. Inactive events are hidden;
events not yet open / past the booking deadline / full show a disabled card with the reason. Reschedule stays in the same
event; cancel goes back to choosing an event. The headline and confirm ticket use the event's position.
The fixed interviewer row on the confirm ticket is removed (it named one person for every department).

## Admin
New **Events** page (admin only): table with interview range, booking window, seats booked/total, on/off switch;
add/edit in a side panel with a live "N slots/day, M seats" preview and per-day close chips; delete only while the event has no bookings.
Queue, candidates and attach-links pages get an **event filter**; each queue row shows its event; the candidate drawer shows the event.

## Data / migration
`Booking.eventId` added. Three sample events are seeded (Design Intern open, Marketing Intern open with capacity 2, Business Intern inactive).
Existing bookings without an event are moved into the Design event (its default grid matches the old one: 45 min, 09:00–17:00, lunch).
Queue code stays the slot's position in the day (A01…), so two people sharing a slot (capacity > 1) share a code.

## Not in this round
Closing single slots (days only), booking several events at once, onsite type / location, dashboard.

---

# Round 4: dashboard

Modelled on the original's admin dashboard (KPI cards, daily trend, status distribution, filters), built with the
dataviz method instead of a chart library.

- **Admin only**, and the admin's landing page (interviewers still land on the queue).
- **One filter row** (the shared event filter) scopes every number on the page.
- **KPI tiles:** candidates (+ new in the last 7 days), booked (share of candidates, or of seats for one event),
  interviewed (no-shows, waiting), passed (decided, pending).
- **Charts:** interviews per weekday for today + 9 working days (one-series columns, peak labelled);
  interview status and decision as tall segmented bars (status palette, always with legend + counts);
  seats booked per event as a meter list; candidates' universities as ranked bars (top 5 + "others").
- Original's "daily candidate trend" became the forward-looking interview load: sign-up dates in this mock are too clustered to show a trend, and HR plans around upcoming load.
- Every chart: tooltip on hover and keyboard focus, and a "table view" toggle. Colors: dataviz reference slot-1 blue
  (validated: contrast >= 3:1 on white) for magnitude; status palette only where the color means status.
- No dark mode (the admin area has none).
