# Candidate application form ("กรอกใบสมัคร")

## Why
The original scheduler (`Script_Interview_Scheduler`, `AddInterviewPage`) collects a full application when a
candidate books an interview. The redesigned flow only asks for name, phone, email, university and major, so
HR would interview people without the data they relied on before. The same fields come back, in the new
design, so HR can retire the old site.

## Goals
- After choosing a time slot, the candidate fills the application; it is stored with the booking.
- HR sees the whole application in the candidate drawer and can download a PDF of it.
- Name, email, phone, university and major are pre-filled from the account.

## Non-goals
- No server, no email confirmation, no real PDF stored on the server (mock-up, localStorage + IndexedDB).
- No change to the event model: the site stays internship-only. Position type and position applied are
  locked to the event (`event.department`, `event.position`).
- No editing of the application after booking (cancel and rebook; see open calls).

## Anti-goals
- A 30-field wall of inputs on one card. A candidate must never see more than one group at a time.
- Inventing options the old site did not have (all dropdown lists below are copied from it).

## Approaches considered
1. **Extra timeline step with 5 sub-pages (picked).** A new step "กรอกใบสมัคร" between "เลือกคิว" and
   "ยืนยันการจอง"; inside it, 5 groups with a progress line. Fits the existing timeline and the narrow card.
2. One long scrolling form in the step: simplest, but 30 fields on a card beside the mascot is the anti-goal.
3. Fold the fields into registration: asks for everything before the candidate knows the event; also breaks
   "profile once, book many times".

PDF when no resume is attached:
- **A. Print-styled "ใบสมัคร" page, HR saves it as PDF via the browser (picked).** Browser renders Thai
  correctly, no dependency. Downside: not a stored file; generated when HR asks.
- B. Generate a real PDF in the browser with an embedded Thai font: stored file, but ~300KB library and
  risk of mis-stacked Thai vowels/tone marks.
- Chosen by the user: **A**.

## Design

### Candidate flow (`src/App.tsx`, new `src/steps/ApplicationStep.tsx`)
- Steps become: login · event · day · time · **application** · confirm · waiting · result. Constants
  `WAIT`/`RESULT` and the mood array shift by one.
- `ApplicationStep` holds the draft in App state (like `note`) so going back and forth keeps it. Changing
  event keeps personal data and clears position-dependent data (province/district stay).
- Five groups, each validated on "ถัดไป", error text in Thai, same field style as `RegisterForm`:
  1. **งาน**: ประเภทตำแหน่ง (read-only, = event.department), ตำแหน่งที่สมัคร (read-only, = event.position),
     จังหวัด and อำเภอที่สะดวก (searchable, district depends on province), เงินเดือนที่คาดหวัง,
     วันที่เริ่มงานได้ (date, today or later).
  2. **ส่วนตัว**: ชื่อ-นามสกุล, ชื่อเล่น, เพศ (ชาย/หญิง/ไม่ระบุเพศ), วันเกิด, อายุ (computed from birth date,
     read-only), น้ำหนัก, ส่วนสูง, เลขบัตรประชาชน (13 digits), สัญชาติ, สถานภาพ
     (โสด/สมรส/หม้าย/หย่าร้าง/แยกกันอยู่), สถานะทางทหาร
     (ผ่านการเกณฑ์ทหารแล้ว/ได้รับการยกเว้น/ยังไม่ได้เกณฑ์), เหตุผลการยกเว้น (only when "ได้รับการยกเว้น"),
     ที่อยู่ปัจจุบัน, เบอร์โทร (10 digits), อีเมล, Line ID.
  3. **การศึกษา**: ระดับสูงสุด (มัธยมศึกษาตอนต้น/ตอนปลาย/ปวช./ปวส./ปริญญาตรี/สูงกว่าปริญญาตรี), สถาบัน
     (prefilled from account university), คณะ, สาขาวิชา (prefilled from account major).
  4. **ประสบการณ์**: สถานที่ทำงาน, ระยะเวลา, ตำแหน่ง, รายละเอียดงาน, ประสบการณ์ด้านการขาย (ปี, ≥ 0).
  5. **เรซูเม่ และ PDPA**: optional PDF upload (PDF only, ≤ 5MB, rejected with a message otherwise) and a
     required PDPA checkbox. If no file: a line says the system builds the PDF from the form.
- All fields required except เหตุผลการยกเว้น (only when exempt) and the resume. Name, phone, email stay
  editable but pre-filled; email is read-only (it is the account key).
- ConfirmStep gets one more ticket row ("ใบสมัคร": filled / resume attached) and saves the application together
  with the booking.
- Copy: the step title "กรอกใบสมัคร", short Thai helper lines; headline unchanged.

### Data (`src/store.ts`, new `src/application.ts`, `src/idb.ts`, `src/thai-locations.ts`)
- `Application` type in `application.ts` with every field above plus `submittedAt`, `resume?: { name, size }`.
  Stored as `comm7.applications` (localStorage, keyed by email, one per booking). Cancelling a booking removes
  its application and resume; rebooking asks for the application again (blank except account pre-fills).
  Rescheduling (new day/time, same booking) keeps the application and skips the application step.
- Resume bytes in IndexedDB (`comm7-files` / `resumes`, key = email); localStorage cannot hold 5MB files.
- `thai-locations.ts`: 77 provinces with their districts as a static module, loaded lazily (dynamic import)
  when the application step opens. Source: the same dataset the old site fetched
  (`kongvut/thai-province-data`), converted once to a compact `{ province: string[] }` map. Thai names only.
- Seed candidates get no application (the drawer shows "ยังไม่มีใบสมัคร").

### HR side (`src/admin/CandidateDrawer.tsx`, new `src/admin/ApplicationSheet.tsx`)
- Drawer gets a section "ใบสมัคร" listing the data in groups, and two buttons: **ดูใบสมัคร** and
  **ดาวน์โหลดเรซูเม่**.
- ApplicationSheet: A4-styled print view in a dialog (`@media print` shows only the sheet, Prompt/IBM Plex
  Sans Thai, black on white). Its "บันทึกเป็น PDF" button calls `window.print()`.
- Download resume: attached PDF if one exists in IndexedDB; otherwise the button opens the print sheet.
- Admin list/queue/dashboard are unchanged.

### Visual
Reuse existing field, card and button styles on both sides (`RegisterForm` for the candidate form, drawer
styles for HR). The candidate page stays within its current look; the only new element is the 5-segment
progress line inside the step, drawn in the existing track-green. The user has delegated the look.

## Constraints
- Stack unchanged: Vite, React 19, TypeScript, Framer Motion, no new runtime dependency.
- UI copy Thai; sample data only, no invented real figures.
- Desktop first, but the candidate page already works on a phone; the form must not break at narrow width.
- Vite can miss rapid writes: edit each file once and check on the user's dev server (:5173).

## Left to the builder
- Field layout inside each group, validation messages, exact error wording.
- Searchable select component (build one; the old `SearchableSelect` is a reference, not code to copy).
- Print stylesheet details, file naming of the download (`resume-<name>.pdf`).

## Open calls (my defaults, say if wrong)
- Application is not editable after booking; to change it the candidate cancels and rebooks.
- National ID is stored as typed, only length-checked (13 digits), no checksum.
- Weight/height/salary are numeric inputs with sensible bounds (weight 20–300, height 100–250, salary ≥ 0).

## Revisions after the first build (decided with the user, 2026-12-09)
These supersede the sections above where they differ.

- **The application is filled at registration, not at booking.** Registration = account page + 5 parts
  (งานที่สมัคร without the position fields, ส่วนตัว, การศึกษา, ประสบการณ์, เรซูเม่ + PDPA). The
  "กรอกใบสมัคร" timeline step is gone: time slot → confirm. Booking stamps `positionType` /
  `positionApplied` (= event department / position) and `submittedAt` onto the stored application.
- **Cancel keeps the application and resume** (it is the person's profile now). Rebooking asks nothing.
- **Accounts without an application** (login-page demo account, seeded candidates) can still book; the
  ticket shows no "ใบสมัคร" row and HR sees "ยังไม่มีใบสมัคร". There is no screen to edit the
  application after registration yet.
- **Controls:** pick lists and the date field are our own components (`SearchableSelect`,
  `DatePicker`, Thai months, Buddhist years, year grid for birth dates); number spinners hidden; the
  resume box is clickable as a whole and takes drag-and-drop.
- **Mascot:** one face + line per part (`STAGES` in `ApplicationStep.tsx`), a new `shy` mood, head
  sway / nod and a hop on the account page; short reactions for a miss ("กรอกให้ครบนะ") and a good
  answer ("เยี่ยมเลย!").
- **HR drawer:** the whole application, one collapsible card per part (job part open first, expand /
  collapse all); dates shown the Thai way. The print sheet opens and closes with a fade, closes on a
  click outside the paper, and Esc closes only the sheet.
