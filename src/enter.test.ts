import { describe, expect, it, vi } from 'vitest'
import { pickRow, screening, type SheetPerson } from '../supabase/functions/_shared/person'
import { enter, type Account, type CandidateFound, type EnterDeps } from '../supabase/functions/_shared/enter'

describe('what HR\'s interview column means for getting in', () => {
  it.each([
    ['ผ่านสัมภาษณ์ HR รอบที่ 1', 'pass'],
    ['', 'waiting'],
    ['ไม่ผ่านสัมภาษณ์', 'failed'],
    ['สละสัมภาษณ์', 'contact'],
    ['ไม่เข้าสัมภาษณ์', 'contact'],
    ['อื่นๆ', 'contact'],
  ])('%s → %s', (cell, want) => expect(screening(cell)).toBe(want))
})

describe('someone who is on the sheet more than once', () => {
  const row = (region: string, result: string, ta = '', unit = '') => ({ region, result, ta, unit })

  it('keeps the result when only the region was filled in on the newer row', () => {
    expect(pickRow([row('', 'ผ่าน', 'พี่เอ'), row('ภาคใต้', '')])).toEqual(row('ภาคใต้', 'ผ่าน', 'พี่เอ'))
  })
  it('takes the newest of two results, and the newest region', () => {
    expect(pickRow([row('ภาคเหนือ', 'ไม่ผ่าน'), row('ภาคใต้', 'ผ่าน')])).toEqual(row('ภาคใต้', 'ผ่าน'))
    expect(pickRow([row('ภาคเหนือ', 'ผ่าน'), row('', 'ไม่ผ่าน')])).toEqual(row('ภาคเหนือ', 'ไม่ผ่าน'))
  })
  it('takes the newest BU cell that is filled in', () => {
    expect(pickRow([row('ภาคใต้', 'ผ่าน', '', 'BaNANA'), row('', '', '', 'iCare'), row('', '')])).toEqual(row('ภาคใต้', 'ผ่าน', '', 'iCare'))
  })
  it('is the newest row while HR has written nothing', () => {
    expect(pickRow([row('', '', 'พี่เอ'), row('', '', 'พี่บี')])).toEqual(row('', '', 'พี่บี'))
  })
})

const person: SheetPerson = {
  prefix: 'นางสาว', first: 'ทดสอบ', last: 'ระบบ', nickname: 'ที', birth: '01/01/2548', phone: '0812345678',
  address: '', level: 'ปริญญาตรี', major: '', school: 'วิทยาลัยตัวอย่าง', zones: '', email: 'Sheet@Mail.com',
}
const ID = '1100000000001'
const PASS = 'ผ่านสัมภาษณ์ HR รอบที่ 1'

const row = (over: Partial<CandidateFound> = {}): CandidateFound => ({ email: 'old@mail.com', userId: 'u9', phone: '081-234-5678', nationalId: ID, ...over })
const login = (over: Partial<Account> = {}): Account => ({ email: 'old@mail.com', ours: false, ...over })

function deps(over: Partial<EnterDeps> = {}, result = PASS): EnterDeps {
  return {
    countTry: vi.fn(async () => [1, 2]),
    forgetTry: vi.fn(async () => {}),
    find: vi.fn(async () => ({ person, phones: ['0812345678'], entry: { listed: true as const, region: 'ภาคใต้', bu: 'icare' as const, result }, ta: 'พี่เอ' })),
    onSheet: vi.fn(async () => false),
    candidate: vi.fn(async () => null),
    candidateByEmail: vi.fn(async () => null),
    hasBooking: vi.fn(async () => false),
    account: vi.fn(async () => null),
    isStaff: vi.fn(async () => false),
    createUser: vi.fn(async () => 'user-1'),
    deleteUser: vi.fn(async () => {}),
    saveCandidate: vi.fn(async () => true),
    setNationalId: vi.fn(async () => {}),
    saveStatus: vi.fn(async () => {}),
    token: vi.fn(async () => 'token-hash'),
    alias: vi.fn(async () => 'c-abc@candidate.internal'),
    ...over,
  }
}

const ask = (d: EnterDeps, id = ID, phone = '081-234-5678') => enter(d, id, phone, 'net')

describe('coming in with national ID and phone', () => {
  it('makes an account for someone HR passed and hands back a sign-in', async () => {
    const d = deps()
    const reply = await ask(d)
    expect(reply).toMatchObject({ status: 'in', token: 'token-hash', name: 'ทดสอบ ระบบ', school: 'วิทยาลัยตัวอย่าง', ta: 'พี่เอ', absent: '' })
    expect(d.createUser).toHaveBeenCalledWith('sheet@mail.com', 'ทดสอบ ระบบ')
    expect(d.saveCandidate).toHaveBeenCalledWith(expect.objectContaining({ email: 'sheet@mail.com', user_id: 'user-1', national_id: ID, phone: '0812345678' }), false)
    expect(d.forgetTry).toHaveBeenCalledWith([1, 2])
  })

  it.each([
    ['', 'waiting', ''],
    ['ไม่ผ่านสัมภาษณ์', 'failed', ''],
    ['สละสัมภาษณ์', 'contact', 'สละสัมภาษณ์'],
    ['ไม่เข้าสัมภาษณ์', 'contact', 'ไม่เข้าสัมภาษณ์'],
    ['อื่นๆ โน้ตของ HR', 'contact', ''], // HR's own words never reach the candidate
  ])('only announces the result when the sheet says %j', async (cell, status, absent) => {
    const d = deps({}, cell)
    expect(await ask(d)).toEqual({ status, name: 'ทดสอบ ระบบ', school: 'วิทยาลัยตัวอย่าง', ta: 'พี่เอ', absent })
    expect(d.createUser).not.toHaveBeenCalled()
    expect(d.token).not.toHaveBeenCalled()
  })

  it('says the same for an unknown ID and a wrong phone, and counts the try', async () => {
    const d = deps({ find: vi.fn(async () => null) })
    expect(await ask(d)).toEqual({ status: 'not_found' })
    expect(d.forgetTry).not.toHaveBeenCalled()
  })

  it('stops after too many wrong tries, before reading the sheet', async () => {
    const d = deps({ countTry: vi.fn(async () => null) })
    expect(await ask(d)).toEqual({ status: 'limited' })
    expect(d.find).not.toHaveBeenCalled()
  })

  it.each([['123', '0812345678'], [ID, '081'], ['', '']])('refuses %j / %j without counting it', async (id, phone) => {
    const d = deps()
    expect(await ask(d, id, phone)).toEqual({ status: 'not_found' })
    expect(d.countTry).not.toHaveBeenCalled()
  })

  it('signs a returning candidate into their own account', async () => {
    const d = deps({ candidate: vi.fn(async () => row()), account: vi.fn(async () => login()) })
    expect(await ask(d)).toMatchObject({ status: 'in' })
    expect(d.createUser).not.toHaveBeenCalled()
    expect(d.token).toHaveBeenCalledWith('old@mail.com')
  })

  it('keeps someone with a booking in while HR has not filled the column', async () => {
    const d = deps({ candidate: vi.fn(async () => row()), account: vi.fn(async () => login()), hasBooking: vi.fn(async () => true) }, '')
    expect(await ask(d)).toMatchObject({ status: 'in' })
  })

  it('never signs anyone into a staff account', async () => {
    const d = deps({ candidate: vi.fn(async () => row({ email: 'hr@mail.com', userId: 'boss' })), account: vi.fn(async () => login({ email: 'hr@mail.com' })), isStaff: vi.fn(async () => true) })
    expect(await ask(d)).toMatchObject({ status: 'contact', name: 'ทดสอบ ระบบ' })
    expect(d.token).not.toHaveBeenCalled()
  })

  it('never signs in by an address the candidate row and the account disagree on', async () => {
    const d = deps({ candidate: vi.fn(async () => row({ email: 'a@mail.com' })), account: vi.fn(async () => login({ email: 'b@mail.com' })) })
    expect(await ask(d)).toMatchObject({ status: 'contact' })
    expect(d.token).not.toHaveBeenCalled()
  })

  it('uses a made-up address when the sheet one belongs to another account', async () => {
    const createUser = vi.fn(async (email: string) => (email === 'sheet@mail.com' ? null : 'user-2'))
    const d = deps({ createUser })
    expect(await ask(d)).toMatchObject({ status: 'in' })
    expect(d.token).toHaveBeenCalledWith('c-abc@candidate.internal')
  })

  it.each(['', 'ไม่มี', 'boss@staff.internal'])('uses a made-up address when the sheet has %j', async (email) => {
    const d = deps({ find: vi.fn(async () => ({ person: { ...person, email }, phones: ['0812345678'], entry: { listed: true as const, region: '', bu: '' as const, result: PASS }, ta: '' })) })
    await ask(d)
    expect(d.createUser).toHaveBeenCalledWith('c-abc@candidate.internal', 'ทดสอบ ระบบ')
  })

  it('removes the new account when the profile cannot be saved', async () => {
    const d = deps({ saveCandidate: vi.fn(async () => false) })
    expect(await ask(d)).toEqual({ status: 'unavailable' })
    expect(d.deleteUser).toHaveBeenCalledWith('user-1')
  })
})

describe('accounts left by the old sign-up, which asked for no proof of the ID', () => {
  it('does not hand a candidate an account somebody else made with their ID', async () => {
    const d = deps({ candidate: vi.fn(async () => row({ phone: '0999999999' })), account: vi.fn(async () => login()) })
    expect(await ask(d)).toMatchObject({ status: 'contact' })
    expect(d.token).not.toHaveBeenCalled()
  })

  it('accepts any phone the sheet has for that person', async () => {
    const find = vi.fn(async () => ({ person, phones: ['0812345678', '0899999999'], entry: { listed: true as const, region: '', bu: '' as const, result: PASS }, ta: '' }))
    const d = deps({ find, candidate: vi.fn(async () => row({ phone: '0899999999' })), account: vi.fn(async () => login()) })
    expect(await ask(d)).toMatchObject({ status: 'in' })
  })

  it('lets someone in who changed their phone on the sheet after this way in made their account', async () => {
    const d = deps({ candidate: vi.fn(async () => row({ phone: '0999999999' })), account: vi.fn(async () => login({ ours: true })) })
    expect(await ask(d)).toMatchObject({ status: 'in' })
  })

  it('finds an account signed up with a mistyped ID by its email and phone, and corrects the ID', async () => {
    const d = deps({ candidateByEmail: vi.fn(async () => row({ email: 'sheet@mail.com', nationalId: '1100000000002' })), account: vi.fn(async () => login({ email: 'sheet@mail.com' })) })
    expect(await ask(d)).toMatchObject({ status: 'in' })
    expect(d.setNationalId).toHaveBeenCalledWith('sheet@mail.com', ID)
    expect(d.createUser).not.toHaveBeenCalled()
  })

  it('asks for HR instead of making a second account when the phone on it differs', async () => {
    const d = deps({ candidateByEmail: vi.fn(async () => row({ email: 'sheet@mail.com', nationalId: '1100000000002', phone: '0999999999' })), account: vi.fn(async () => login({ email: 'sheet@mail.com', ours: true })) })
    expect(await ask(d)).toMatchObject({ status: 'contact' })
    expect(d.createUser).not.toHaveBeenCalled()
    expect(d.setNationalId).not.toHaveBeenCalled()
  })

  it('leaves the account alone when its ID is another person on the sheet (a shared address)', async () => {
    const createUser = vi.fn(async (email: string) => (email === 'sheet@mail.com' ? null : 'user-2'))
    const d = deps({ createUser, onSheet: vi.fn(async () => true), candidateByEmail: vi.fn(async () => row({ email: 'sheet@mail.com', nationalId: '1100000000002' })) })
    expect(await ask(d)).toMatchObject({ status: 'in' })
    expect(d.token).toHaveBeenCalledWith('c-abc@candidate.internal')
    expect(d.setNationalId).not.toHaveBeenCalled()
  })

  it('does not correct the ID of someone who only gets to read their result', async () => {
    const d = deps({ candidateByEmail: vi.fn(async () => row({ email: 'sheet@mail.com', nationalId: '1100000000002' })) }, '')
    expect(await ask(d)).toMatchObject({ status: 'waiting' })
    expect(d.setNationalId).not.toHaveBeenCalled()
  })
})
