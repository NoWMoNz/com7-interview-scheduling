// An interviewer can work in several regions (ภาค). staff.region keeps them in one text, separated by commas, and
// set_my_profile() in the database writes it the same way.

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

/** what is ticked for an interviewer now: the events they are on, plus saved regions that have no event yet */
export function myRegions(who: { userId: string; region: string }, events: { id: string; name: string }[], interviewers: Map<string, string[]>) {
  const on = events.filter((e) => interviewers.get(e.id)?.includes(who.userId)).map((e) => e.name)
  const waiting = splitRegions(who.region).filter((r) => !events.some((e) => sameRegion(e.name, r)))
  return unique([...on, ...waiting])
}
