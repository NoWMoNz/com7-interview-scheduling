// An interviewer can work in several regions (ภาค). staff.region keeps them in one text, separated by commas, and
// set_my_profile() in the database writes it the same way.

import { fitsBu, type BuOrAny } from '../supabase/functions/_shared/bu'

export type Place = { name: string; bu: BuOrAny }

/** region names compare without spaces or zero-width characters (same rule as region_key() in the database) */
const regionKey = (s: string) => s.replace(/[\s\u200b-\u200d\ufeff]/g, '')

export const sameRegion = (a: string, b: string) => regionKey(a) === regionKey(b)

export const hasRegion = (list: string[], name: string) => list.some((r) => sameRegion(r, name))

const unique = (list: string[]) => list.map((r) => r.trim()).filter((r, i, all) => r && all.findIndex((x) => sameRegion(x, r)) === i)

export const splitRegions = (text: string) => unique(text.split(','))

export const joinRegions = (list: string[]) => unique(list).join(', ')

/** the choices to tick: the standard regions, then any event or saved name that is not one of them */
export const regionOptions = (standard: string[], eventNames: string[], chosen: string[]) => unique([...standard, ...eventNames, ...chosen])

/** people per region, largest first; regions with an event show even at zero, people without one come last */
export function byRegion(emails: string[], eventNames: string[], regionOf: (email: string) => string | undefined) {
  const rows = unique(eventNames).map((name) => ({ name, emails: [] as string[] }))
  const none: string[] = []
  for (const email of emails) {
    const name = regionOf(email)?.trim()
    if (!name) {
      none.push(email)
      continue
    }
    const row = rows.find((r) => sameRegion(r.name, name))
    if (row) row.emails.push(email)
    else rows.push({ name, emails: [email] })
  }
  rows.sort((a, b) => b.emails.length - a.emails.length)
  if (none.length) rows.push({ name: 'ยังไม่เลือกภาค', emails: none })
  return rows
}

/** is this event in one of the interviewer's regions, and for their BU? */
export const worksOn = (who: { region: string; bu: BuOrAny }, ev: Place) => hasRegion(splitRegions(who.region), ev.name) && fitsBu(who.bu, ev.bu)

/** may a candidate book this event, going by what HR's sheet says? A blank region or BU restricts nothing. */
export const mayBook = (sheet: { region: string; bu: BuOrAny }, ev: Place) =>
  (!sheet.region || sameRegion(ev.name, sheet.region)) && fitsBu(sheet.bu, ev.bu)

/** what is ticked for an interviewer now: the events they are on, plus saved regions with no event for their BU yet */
export function myRegions(who: { userId: string; region: string; bu: BuOrAny }, events: (Place & { id: string })[], interviewers: Map<string, string[]>) {
  const on = events.filter((e) => interviewers.get(e.id)?.includes(who.userId)).map((e) => e.name)
  const waiting = splitRegions(who.region).filter((r) => !events.some((e) => sameRegion(e.name, r) && fitsBu(who.bu, e.bu)))
  return unique([...on, ...waiting])
}

/** what HR narrows a page to; '' = any */
export type PlaceFilter = { region: string; bu: BuOrAny }

export const ANYWHERE: PlaceFilter = { region: '', bu: '' }

/** where a candidate belongs: the event they booked, or before that what HR's sheet says; name '' = not known */
export const placeOf = (ev?: Place, sheet?: { region: string; bu: BuOrAny }, applied = ''): Place =>
  ev ? { name: ev.name, bu: ev.bu } : { name: sheet?.region || applied, bu: sheet?.bu ?? '' }

/** does this fall under the filter? Someone who has not chosen a BU yet counts only while every BU is shown */
export const inPlace = (f: PlaceFilter, at: Place) => (!f.region || sameRegion(at.name, f.region)) && (!f.bu || at.bu === f.bu)
