---
version: 1
slug: "src-admin-adminapp-tsx"
primary_target: "src/admin/AdminApp.tsx"
related_targets: ["src/admin/admin.css"]
---

# Admin area (HR / interviewers)

Mode: Operate. Surfaces: Dashboard, Queue, Candidates, Events, Attach links, Users, login, drawers, dialogs. Desktop first. Function, copy and roles stay as they are; the old look is anti-reference. The applicant page (`/`) is untouched.

Audience and task: Comm7 HR and interviewers at a laptop, in and out of it all day: who is next, did it happen, what did we decide; then events, links, accounts, and an overview of the intake.

Constraints: Comm7 logo and brand green; Prompt (display) and IBM Plex Sans Thai (body); same family as the applicant page (black pill buttons, green, big round forms) but reinterpreted; every state spelled in words as well as colour.

## Direction contract

THESIS: HR's day is a line, not a grid. Anything ordered in time (the day's interviews, the applicant route from sign-up to decision, an event's date range) is drawn as a station line with state on the node, instead of boxes of cards. Refuses the white-tiles, blue-bars SaaS dashboard.

OWN-WORLD: Bangkok skytrain wayfinding in Comm7 colours. Enamel deep-green rail (#14271D), station-tile ground (#EEF2EE), brand-green track, white panels with soft offset shadows, queue codes (A02) as rounded station-code plates, tabular Prompt numerals. Node grammar: ring = waiting, filled disc with tick = done, crossed ring = no-show, haloed ring = now; solid track behind now, dashed ahead.

STORY: HR opens the queue and sees where the day stands before reading a name: track solid behind now, dashed ahead, board counts above. One click opens the candidate. On the dashboard the four-station route (applicants, booked, interviewed, passed) shows where people thin out. Interviewers only ever see queue and candidates.

FIRST VIEWPORT (queue): 264px dark-green rail with a white logo plate, grouped nav and a brand-green active pill; main column with a 34px title and a day pill on the right, a dark summary board with four big counts and a segmented day bar, one toolbar row (event, search, status chips), then the timeline panel: time, node on the track, code plate + name + meta, Meet link, status select.

FORM: grounded candidate 3 of 7 (skytrain wayfinding diagram), seed:2a2ebabd1abfedf3. Signature move: the station line. The decision page was skipped because the user delegated the look in words ("redesign freely"); a re-roll stays on offer.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
