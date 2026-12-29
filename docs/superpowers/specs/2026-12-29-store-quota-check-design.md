# Store quota check on a pass (approved 2026-12-29)

## Intent
When HR or an interviewer marks a candidate "ผ่าน" and names a store, say whether that store still has a free internship
place. If it has none, ask before saving. Going over quota stays possible.

## Source
`คอนเฟิร์มโควต้าจากต้นสังกัด 21.12.69 จำนวน 414 อั.xlsx`, sheet `Sheet1`, column B (store ID) and column J
(places added for trainees). Columns I (staff vacancy) and K (trainees already there) are not used.

- 414 places in the file; one row (ลำดับ 835) has no store ID, so 413 are usable.
- ID 459 appears twice, once with J = 1 and once blank: 1 place.
- ID 3199 has a place but is missing from `public.stores`: add it.

## Rules
- used = candidates saved as "pass" for the store, over all events, not counting the person being saved.
- free = quota − used.
- A store absent from the file has quota 0.
- Under the store name: "โควต้าว่าง {free} จาก {quota}", or that it is full or has no quota.
- On save with free <= 0: dialog, buttons "ไม่" and "ยืนยัน", "คุณจะรับเกินโควต้าใช่ไหม" under
  "ร้านนี้ไม่ได้อยู่ในโควต้า" (quota 0) or "ร้านนี้โควต้าเต็มแล้ว (used/quota)".
- The dialog is not repeated when the candidate is already saved as pass at that same store.
- If the quota cannot be read, saving stops with a message to retry.

## Approaches
1. **Quota column in the database (picked).** Least work, no new screen; a new file is reloaded by hand.
2. Admin uploads the Excel file: no help needed to update, but a new screen and a parser that breaks on layout changes.
3. Live Google Sheet, as for the applicant roster: edits apply at once, but the file must move into Sheets.

## How
- `stores.quota integer not null default 0`, loaded from the file by a migration.
- The used count comes from a `security definer` function, staff only: interviewers can read only their own events'
  reviews, so the browser cannot count.
- The dialog is the existing `Confirm` component.
- No lock between two people saving at once: the check warns, it does not block.
