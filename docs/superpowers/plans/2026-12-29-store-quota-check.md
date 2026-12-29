# Store Quota Check Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** A "ผ่าน" at a store with no free place asks before it is saved.

**Architecture:** `stores.quota` holds the places; `store_quota()` counts the passes on the server, because an
interviewer's browser only sees their own events' reviews. The drawer shows the figure and asks with `Confirm`.

**Spec:** `docs/superpowers/specs/2026-12-29-store-quota-check-design.md`

## Global Constraints

- Buttons "ไม่" / "ยืนยัน"; body "คุณจะรับเกินโควต้าใช่ไหม".
- Titles "ร้านนี้ไม่ได้อยู่ในโควต้า" (quota 0), "ร้านนี้โควต้าเต็มแล้ว (used/quota)".
- Free: "โควต้าว่าง {free} จาก {quota}".
- Quota rows are loaded by hand, like the store list; they are not committed.

## Review Focus

- Quota already exceeded (used > quota): shown as full with the real figures, never a negative "ว่าง".
- Quota cannot be read (offline): saving stops with a retry message.
- Candidate already passed at this store: editing the reason does not ask again.
- Form changed while the check is running: the old answer is not saved.
- Esc on the dialog closes the dialog only, not the drawer.

### Task 1: Database

- [ ] `supabase/migrations/20261229000000_store_quota.sql`: `stores.quota integer not null default 0 check (quota >= 0)`;
      `store_quota(p_store text, p_email text) returns table (quota int, used int)`, security definer, staff only.
- [ ] Apply to project czdsjshytzoctdmylstm; load column J (add store 3199). Expected: `sum(quota) = 413`.
- [ ] Check as an authenticated interviewer in a rolled-back transaction: figures come back; anon gets nothing.

### Task 2: Quota wording (`src/quota.ts`, test `src/quota.test.ts`)

**Produces:** `type Quota = { quota: number; used: number }`, `quotaLine(q): string`, `overQuota(q): string | null`.

- [ ] Failing tests for free, full, exceeded and no quota; then implement; `npm test` passes.

### Task 3: Drawer

**Files:** `src/store.ts` (`findQuota(storeId, email): Promise<Quota | undefined>`), `src/admin/CandidateDrawer.tsx`,
`src/admin/Confirm.tsx` (`cancelLabel`, portal to the admin root, Esc captured), `src/admin/admin.css`.

- [ ] Implement; `npm run build`, `npm run lint`, `npm test` pass.
- [ ] Drive the drawer in a browser with a mocked backend: free, full, no quota, "ไม่", "ยืนยัน", Esc.
