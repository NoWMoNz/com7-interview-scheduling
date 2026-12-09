# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Comm7's HR team (admins) and interviewers (limited role), working at a laptop or desktop. Daily jobs: see who is interviewing when and mark whether each interview happened, record a hiring decision per candidate, open and attach interview links, open and manage internship events, manage staff accounts, and read an overview of the intake. Interviewers only need the queue and the candidate list.

Candidates are a separate audience on the same product (the applicant page at `/`). That page is settled and stays as it is, apart from the result step after the waiting room.

## Product Purpose

Comm7 Careers interview scheduling: candidates choose an internship event, a day and a time slot; HR runs the interviews from the admin area at `/#/admin`. Success for the admin is that HR can answer "who is next, did it happen, what did we decide" in seconds, and read the intake at a glance.

## Positioning

A scheduler built around Comm7's internship events: HR defines an event once (dates, hours, minutes per interview, seats) and the system generates the slots, the queue codes (A01, A02 …) and an automatic Meet room per candidate.

## Operating Context

Live app: data lives in Supabase (`src/store.ts` keeps an in-memory copy and syncs in the background; slots are generated in `src/events.ts`). Interviews are online only, each with an automatically created Google Meet room. See README.md for setup.

## Capabilities and Constraints

Seven admin pages, all of which keep their function: Dashboard (admin landing; KPI tiles, interview load for the next two weeks, status and decision splits, seats per event, universities; every chart has a tooltip and a table view), Interview queue (per day, per event, Meet link, status), Candidates (filter, detail drawer, pass / keep / fail with reasons for keep and fail), Events (create, edit, switch on/off, delete while unbooked), Announce results (per event, now or scheduled; until then candidates see no result), Attach interview links, Staff users. Roles: admin sees all seven, interviewer sees queue and candidates. UI copy is Thai. Stack: Vite, React, TypeScript, Framer Motion, `@fontsource/prompt` and `@fontsource/ibm-plex-sans-thai`.

## Brand Commitments

Comm7 logo (grey wordmark with a green mark, `public/comm7-logo.png`) and its green. The applicant page (black cards, Comm7 green buttons, Prompt for display and IBM Plex Sans Thai for body) is liked and unchanged; the admin stays in the same family but may reinterpret it.

## Evidence on Hand

Sample data only (3 events, about 12 candidates, demo staff). No real HR figures or customer claims exist; none may be invented.

## Product Principles

- Scanning beats decoration: the queue and candidate lists are used all day.
- State is always spelled out in words as well as colour (waiting / done / no-show; pass / keep / fail).
- Every number on a page is scoped by the one event filter in view.
- Desktop first; no requirement to work well on a phone.
