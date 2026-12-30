// The two business units (BU) an event, an interviewer and a candidate can belong to. Pure (no imports), so the app
// uses it too. The database keeps the ids (events.bu, staff.bu, roster_status.bu).

export type Bu = 'banana' | 'icare'
/** '' = not tied to one BU */
export type BuOrAny = Bu | ''

export const BUS: { id: Bu; label: string }[] = [
  { id: 'banana', label: 'BaNANA / Studio7' },
  { id: 'icare', label: 'iCare' },
]

export const buLabel = (bu: BuOrAny) => BUS.find((b) => b.id === bu)?.label ?? ''

/** a value from the database or a request; anything unknown counts as "not tied to one" */
export const toBu = (v: unknown): BuOrAny => BUS.find((b) => b.id === v)?.id ?? ''

/** HR's sheet cell: BaNANA and Studio7 are one BU, iCare the other; HQ and blank let the candidate choose */
export function buOfSheet(cell: string): BuOrAny {
  const c = cell.replace(/[\s\u200B-\u200D\uFEFF]/g, '').toLowerCase()
  if (c === 'banana' || c === 'studio7') return 'banana'
  return c === 'icare' ? 'icare' : ''
}

/** what someone typed into a BU box: a name from the list, or just one of its brands; '' = not one of ours */
export const buOfText = (text: string): BuOrAny => BUS.find((b) => b.label.toLowerCase() === text.trim().toLowerCase())?.id ?? buOfSheet(text)

/** may these two go together? Whoever is not tied to a BU goes with any (same rule as bu_fits() in the database) */
export const fitsBu = (a: BuOrAny, b: BuOrAny) => !a || !b || a === b
