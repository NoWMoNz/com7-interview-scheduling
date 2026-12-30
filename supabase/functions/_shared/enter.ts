// Coming into the site without signing up: national ID + the phone number on that person's sheet row. HR's result is
// announced, and only someone HR passed (or who already has a booking) gets signed in. What this needs from the
// database and the sheet is passed in, so the app's tests can run it.
import type { BuOrAny } from './bu.ts'
import { mailable } from './email.ts'
import { phoneDigits, screening, type SheetPerson, type Slip } from './person.ts'

export type Entry = { listed: true; region: string; bu: BuOrAny; result: string }

export type CandidateRow = {
  email: string
  user_id: string
  name: string
  phone: string
  university: string
  major: string
  national_id: string
}

/** what the candidates table already has on someone */
export type CandidateFound = { email: string; userId: string | null; phone: string; nationalId: string | null }

/** a sign-in account; `ours` = made here, after its ID and phone were checked against the sheet */
export type Account = { email: string; ours: boolean }

export type EnterDeps = {
  /** notes a try and returns what to forget if it turns out right; null = too many wrong ones */
  countTry(nationalId: string, network: string): Promise<number[] | null>
  forgetTry(tried: number[]): Promise<void>
  /** the sheet row for this ID whose phone matches, every phone the sheet has for the ID, and who at HR interviewed them */
  find(nationalId: string, phone: string): Promise<{ person: SheetPerson; phones: string[]; entry: Entry; ta: string } | null>
  onSheet(nationalId: string): Promise<boolean>
  candidate(nationalId: string): Promise<CandidateFound | null>
  candidateByEmail(email: string): Promise<CandidateFound | null>
  hasBooking(email: string): Promise<boolean>
  account(userId: string): Promise<Account | null>
  isStaff(userId: string): Promise<boolean>
  /** the new account's id; null when the address already has one */
  createUser(email: string, name: string): Promise<string | null>
  deleteUser(userId: string): Promise<void>
  saveCandidate(row: CandidateRow, existing: boolean): Promise<boolean>
  setNationalId(email: string, nationalId: string): Promise<void>
  saveStatus(email: string, entry: Entry): Promise<void>
  /** a one-time sign-in token for this account */
  token(email: string): Promise<string>
  /** an address nobody receives mail at, for someone the sheet has no usable address for */
  alias(nationalId: string): Promise<string>
}

export type EnterReply =
  | ({ status: 'in'; token: string; phone: string; person: SheetPerson } & Slip)
  | ({ status: 'waiting' | 'failed' | 'contact' } & Slip)
  | { status: 'not_found' | 'limited' | 'unavailable' }

/** only the two "did not take part" answers are repeated back: anything else in that cell is HR's own note */
const absentText = (result: string) => (result.includes('สละ') ? 'สละสัมภาษณ์' : result.includes('ไม่เข้า') ? 'ไม่เข้าสัมภาษณ์' : '')

export async function enter(d: EnterDeps, nationalId: string, phone: string, network: string): Promise<EnterReply> {
  const id = nationalId.replace(/\D/g, '')
  const tel = phoneDigits(phone)
  if (id.length !== 13 || tel.length !== 10) return { status: 'not_found' }

  const tried = await d.countTry(id, network)
  if (!tried) return { status: 'limited' }
  const found = await d.find(id, tel)
  // "not on the sheet" and "wrong phone" look the same from outside
  if (!found) return { status: 'not_found' }
  await d.forgetTry(tried) // the right answer does not count against anyone

  const { person, entry } = found
  const name = `${person.first} ${person.last}`.trim()
  const slip: Slip = { name, school: person.school, ta: found.ta, absent: absentText(entry.result) }
  const sheetEmail = mailable(person.email).toLowerCase()

  const byId = await d.candidate(id)
  let mine = byId
  if (!mine && sheetEmail) {
    // the old sign-up took any 13 digits: a mistyped ID leaves this person's account and booking under their email only.
    // When the other ID is on the sheet too, it is another person sharing the address, and theirs is left alone.
    const other = await d.candidateByEmail(sheetEmail)
    if (other && !(other.nationalId && (await d.onSheet(other.nationalId)))) mine = other
  }

  const gate = screening(entry.result)
  const booked = !!mine && (await d.hasBooking(mine.email))
  if (gate !== 'pass' && !(booked && gate !== 'failed')) return { status: gate, ...slip }

  // that sign-up did not check who an ID belongs to either, so what it left behind counts as this person's only when
  // the phone on it is one HR has for them
  const phoneFits = !!mine && found.phones.some((p) => phoneDigits(p) === phoneDigits(mine.phone))
  if (mine && !byId && !phoneFits) return { status: 'contact', ...slip }

  let email: string
  if (mine?.userId) {
    // only the account this person's own row points at, and never a staff one
    const account = await d.account(mine.userId)
    if (!account || account.email.toLowerCase() !== mine.email || (await d.isStaff(mine.userId))) return { status: 'contact', ...slip }
    if (!phoneFits && !account.ours) return { status: 'contact', ...slip }
    email = mine.email
    if (!byId) await d.setNationalId(email, id)
  } else {
    email = mine?.email ?? (sheetEmail || (await d.alias(id)))
    let userId = await d.createUser(email, name)
    if (!userId && !mine) {
      // the sheet address is somebody else's account: never sign into it
      email = await d.alias(id)
      userId = await d.createUser(email, name)
    }
    if (!userId) return { status: 'contact', ...slip }
    const row = { email, user_id: userId, name, phone: tel, university: person.school, major: person.major, national_id: id }
    if (!(await d.saveCandidate(row, !!mine))) {
      await d.deleteUser(userId)
      return { status: 'unavailable' }
    }
  }

  await d.saveStatus(email, entry)
  return { status: 'in', token: await d.token(email), phone: tel, person, ...slip }
}
