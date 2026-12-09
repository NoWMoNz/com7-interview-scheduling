# Candidate Application Form Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Candidates fill a full application after choosing a slot; HR sees it in the candidate drawer and saves it as PDF.

**Architecture:** A new timeline step `ApplicationStep` (5 sub-pages) holds a draft in `App` state and saves it with the booking. Pure logic (types, validation, age) lives in `src/application.ts` and is unit-tested. Data: application in localStorage via `store.ts`, resume bytes in IndexedDB (`src/idb.ts`), provinces/districts in a static JSON loaded lazily. HR side adds an A4 print sheet.

**Tech Stack:** Vite 8, React 19, TypeScript, Framer Motion; vitest (new, dev only) for pure logic.

**Spec:** `docs/superpowers/specs/2026-12-09-application-form-design.md`

## Global Constraints
- No new runtime dependency (vitest is dev-only). UI copy Thai. Sample data only.
- Dropdown lists copied verbatim from the spec (gender, marital, military, education).
- Resume: PDF only, ≤ 5MB (`5 * 1024 * 1024` bytes). National ID 13 digits, phone 10 digits (`/^0\d{9}$/`), weight 20–300, height 100–250, salary ≥ 0, sale years ≥ 0, start date today or later.
- Position type and position applied are read-only = `event.department` / `event.position`.
- Vite misses rapid writes: write each file once per edit; verify on the user's dev server `:5173` (not only preview).
- The folder is not a git repository: skip commit steps; checkpoint with `npm run build` and `npm run lint` instead.

## Review Focus
- Ctrl-back/forward between sub-pages keeps typed values (draft lives in `App`, not in the step).
- Changing event after filling: personal data kept, position fields follow the new event.
- Military "ได้รับการยกเว้น" then switching away: reason must stop being required and be cleared.
- Birth date in the future or today: age must not go negative; show validation error.
- Province changed after district chosen: district resets.
- Non-PDF or 5MB+1 byte file rejected with message; selecting then removing a file returns to "no resume".
- IndexedDB unavailable (private mode): booking still succeeds, resume silently skipped with a notice.
- Cancelling a booking removes application and resume; reschedule keeps them and skips the step.

## File Structure
- Create `src/application.ts` — `Application` type, `emptyApplication`, `ageFromBirth`, `validateGroup`, constants (option lists, limits).
- Create `src/application.test.ts` — vitest.
- Create `src/idb.ts` — `putResume`, `getResume`, `deleteResume`.
- Create `src/data/thai-locations.json` + `src/locations.ts` — lazy loader.
- Create `src/components/SearchableSelect.tsx` — combobox for province/district.
- Create `src/steps/ApplicationStep.tsx` — the 5 groups + progress line.
- Create `src/admin/ApplicationSheet.tsx` — A4 print view.
- Modify `src/store.ts`, `src/App.tsx`, `src/steps/ConfirmStep.tsx`, `src/admin/CandidateDrawer.tsx`, `src/index.css` (and the admin css file the drawer uses).

---

### Task 1: Application model and validation (TDD)

**Files:** Create `src/application.ts`, `src/application.test.ts`; Modify `package.json` (add `vitest` dev dep, script `"test": "vitest run"`).

**Interfaces — Produces:**
- `type Group = 'job' | 'personal' | 'education' | 'experience' | 'resume'`; `GROUPS: Group[]` in that order.
- `type Application` with all spec fields (strings, plus `weight`, `height`, `expectedSalary`, `saleExperience` as strings in the draft; `age: number | null`; `pdpa: boolean`; `resume?: { name: string; size: number }`; `submittedAt?: number`).
- `emptyApplication(init: { name: string; phone: string; email: string; university: string; major: string; positionType: string; positionApplied: string }): Application`
- `ageFromBirth(birth: string, now?: Date): number | null` (ISO `yyyy-mm-dd`; `null` if empty, invalid or in the future).
- `validateGroup(group: Group, a: Application, today?: Date): Record<string, string>` — map of field name → Thai message; empty map = valid.
- Option lists: `GENDERS`, `MARITAL`, `MILITARY`, `EDUCATION`; `RESUME_MAX = 5 * 1024 * 1024`; `checkResume(file: { type: string; size: number; name: string }): string | null`.

- [ ] **Step 1:** `npm i -D vitest`; add the `test` script.
- [ ] **Step 2: Write failing tests** in `src/application.test.ts`:
  - `ageFromBirth('2000-06-15', new Date('2026-06-14')) === 25` and `…06-15` → `26`; `ageFromBirth('2030-01-01', new Date('2026-12-09')) === null`; `''` → `null`.
  - `validateGroup('personal', a)` with `nationalId: '123'` has key `nationalId`; with 13 digits no such key; `phone: '0812345678'` ok, `'812345678'` errors.
  - military `'ได้รับการยกเว้น'` with empty `militaryReason` errors on `militaryReason`; with `'ผ่านการเกณฑ์ทหารแล้ว'` and empty reason no error.
  - `validateGroup('job', …)` errors on `availableStartDate: '2026-12-08'` with `today = 2026-12-09`, accepts `2026-12-09`.
  - `validateGroup('personal')` errors for `weight: '19'`, `'301'`, `height: '99'`, `'251'`; accepts bounds.
  - `validateGroup('resume', a)` errors `pdpa` when `pdpa: false`.
  - `checkResume({type:'application/pdf', size: RESUME_MAX, name:'a.pdf'}) === null`; `size: RESUME_MAX + 1` and `type:'image/png'` both return a message.
- [ ] **Step 3:** Run `npx vitest run` — expect FAIL (module missing).
- [ ] **Step 4:** Implement `src/application.ts` to the interfaces above. Required fields per group follow the spec; `militaryReason` required only for "ได้รับการยกเว้น"; experience group all required, `saleExperience` ≥ 0.
- [ ] **Step 5:** Run `npx vitest run` — expect all PASS.

### Task 2: Thai locations data (lazy)

**Files:** Create `src/data/thai-locations.json`, `src/locations.ts`.

**Interfaces — Produces:** `loadLocations(): Promise<Record<string, string[]>>` (province → districts, both sorted with `localeCompare('th')`, cached in a module variable).

- [ ] **Step 1:** Using a throwaway script in the scratchpad (not in `src/`), fetch `https://raw.githubusercontent.com/kongvut/thai-province-data/refs/heads/master/api/latest/province_with_district_and_sub_district.json`, reduce to `{ [name_th]: districtNames[] }`, write `src/data/thai-locations.json`. Check: 77 keys, "กรุงเทพมหานคร" contains "บางนา".
- [ ] **Step 2:** Implement `loadLocations` with dynamic `import('./data/thai-locations.json')`.
- [ ] **Step 3:** `npm run build` passes; JSON lands in its own chunk (check `dist/assets`).

### Task 3: Persistence (localStorage application + IndexedDB resume)

**Files:** Create `src/idb.ts`; Modify `src/store.ts`.

**Interfaces — Produces:**
- `idb.ts`: `putResume(email: string, file: Blob, name: string): Promise<boolean>`, `getResume(email: string): Promise<{ blob: Blob; name: string } | null>`, `deleteResume(email: string): Promise<void>`. DB `comm7-files`, store `resumes`, key = lower-cased email. All three swallow errors (return `false`/`null`/nothing).
- `store.ts`: key `comm7.applications`; `findApplication(email: string): Application | undefined`; `saveApplication(email: string, a: Application): void` (upsert by email, goes through `write` so subscribers update); `removeApplication(email: string): void`; `useStore()` snapshot gains `applications: Application[]` — look at how `snapshot` is built and add it without breaking existing consumers.
- `removeBooking(email)` also calls `removeApplication(email)` and `void deleteResume(email)`.
- Application stored with its `email` field so lookups work — add `email: string` to `Application` in Task 1's type if not present (builder: reconcile).

- [ ] **Step 1:** Implement `idb.ts`.
- [ ] **Step 2:** Add store functions and extend snapshot; reuse existing `read`/`write`/`same`.
- [ ] **Step 3:** `npm run build` passes. In the dev console: `localStorage.getItem('comm7.applications')` is null on a fresh seed, no errors on load.

### Task 4: Form components

**Files:** Create `src/components/SearchableSelect.tsx`, `src/steps/ApplicationStep.tsx`; Modify `src/index.css`.

**Interfaces — Consumes:** Tasks 1–2. **Produces:**
- `SearchableSelect(props: { label: string; value: string; options: string[]; onChange: (v: string) => void; disabled?: boolean; error?: string })` — typing filters, arrow keys + Enter select, Escape closes, `role="combobox"`.
- `ApplicationStep(props: { event: EventDef; value: Application; onChange: (a: Application) => void; resumeFile: File | null; onResumeFile: (f: File | null) => void; onBack: () => void; onNext: () => void })`.

Behaviour: a 5-segment progress line (existing track-green) above one group at a time; "ถัดไป" runs `validateGroup`, shows messages under fields and shakes like `RegisterForm`; "ย้อนกลับ" goes to previous group, from group 1 calls `onBack`; last group's button calls `onNext`. Age is computed on birth-date change and shown read-only. Field style = `.field` from `RegisterForm`; add `select`/`textarea`/`date` variants in CSS only as needed. District `disabled` until province chosen; changing province clears district. Resume group: file input (accept `application/pdf`), shows file name with "นำออก", message from `checkResume`, line "ไม่แนบก็ได้ ระบบจะสร้างใบสมัครเป็น PDF จากข้อมูลที่กรอกให้", PDPA checkbox.

- [ ] **Step 1:** Build `SearchableSelect`; check by hand in the step.
- [ ] **Step 2:** Build `ApplicationStep` group by group (job, personal, education, experience, resume).
- [ ] **Step 3:** `npm run build` and `npm run lint` pass.

### Task 5: Wire into the candidate flow

**Files:** Modify `src/App.tsx`, `src/steps/ConfirmStep.tsx`.

**Interfaces — Consumes:** Tasks 1, 3, 4.

- [ ] **Step 1:** In `App.tsx` insert step id `'application'` at index 4: constants `WAIT = 6`, `RESULT = 7`, mood array gets one more entry (`'think'` for the application step), every hard-coded step number (`setStep(4)` in TimeStep `onNext`, `setStep(3)` in Confirm `onBack`, etc.) re-checked. Add state `application: Application | null` and `resumeFile: File | null`; build it with `emptyApplication` from `user`, the account (`findAccount`) and `event` when the step first opens, and rebuild position fields when `event` changes (keep everything else).
- [ ] **Step 2:** TimeStep `onNext` goes to the application step, or straight to confirm when `findApplication(user.email)` exists (reschedule). Application `onBack` → time step; `onNext` → confirm.
- [ ] **Step 3:** `ConfirmStep` gets props `applicationFilled: boolean` and `resumeName?: string`; add ticket row `['ใบสมัคร', resumeName ? 'แนบเรซูเม่ ' + resumeName : 'ระบบสร้างให้จากข้อมูลที่กรอก']`.
- [ ] **Step 4:** In `onDone`: `saveApplication(user.email, { ...application, submittedAt: Date.now() })`; if `resumeFile`, `await putResume(...)`; if it returns `false`, `toast('แนบเรซูเม่ไม่สำเร็จ ระบบจะสร้างใบสมัครให้แทน')` and drop `resume` from the saved record.
- [ ] **Step 5:** Cancel (`onCancel`) clears `application` and `resumeFile`. Login for an already-booked user must still land on the waiting room unchanged.
- [ ] **Step 6:** Verify on `:5173`: register → pick event/day/time → fill 5 groups → confirm → waiting room; reload and log in again lands on the waiting room; reschedule skips the application step; cancel then rebook shows an empty form.

### Task 6: HR drawer and print sheet

**Files:** Create `src/admin/ApplicationSheet.tsx`; Modify `src/admin/CandidateDrawer.tsx`, admin CSS (the file defining `.adm-drawer`; plus `@media print`).

**Interfaces — Consumes:** `findApplication`, `getResume`. **Produces:** `ApplicationSheet(props: { application: Application; eventName: string; onClose: () => void })`.

- [ ] **Step 1:** Drawer: new section "ใบสมัคร" after "การศึกษา" showing grouped `adm-dl` rows when `findApplication(email)` exists (use `store.applications` so it re-renders), else `—`/"ยังไม่มีใบสมัคร" (seed candidates). Buttons: "ดูใบสมัคร" and "ดาวน์โหลดเรซูเม่".
- [ ] **Step 2:** `ApplicationSheet`: dialog with A4-width white sheet, grouped like the form, title, event, date submitted; "บันทึกเป็น PDF" calls `window.print()`. `@media print` hides everything except the sheet (`body > *:not(.print-root)` pattern or a portal), black on white, `@page { size: A4; margin: 14mm }`.
- [ ] **Step 3:** "ดาวน์โหลดเรซูเม่": `getResume(email)` → if found, download via `URL.createObjectURL` and `<a download>`; else open the sheet.
- [ ] **Step 4:** Verify on `:5173`: as a candidate submit with a PDF, then as an admin open the drawer, download returns the same file; submit without a file, button opens the sheet, print preview shows only A4 sheet with Thai text intact (vowels/tone marks correct).

### Task 7: Final check

- [ ] `npx vitest run`, `npm run build`, `npm run lint` all pass.
- [ ] Walk the Review Focus list by hand on `:5173`, noting any miss; fix.
- [ ] Narrow width (≈390px): the form fits, no horizontal scroll.
