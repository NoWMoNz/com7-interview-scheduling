import { describe, expect, it } from 'vitest'
import { RESUME_MAX, ageFromBirth, applicationGroups, checkResume, emptyApplication, validateGroup, type Application } from './application'

const base = (): Application =>
  emptyApplication({
    name: 'นภัทร ใจดี',
    phone: '0812345678',
    email: 'a@b.co',
    university: 'จุฬาลงกรณ์มหาวิทยาลัย',
    major: 'ออกแบบ',
    positionType: 'ออกแบบ',
    positionApplied: 'นักศึกษาฝึกงาน',
  })

const TODAY = new Date(2026, 11, 9)

describe('ageFromBirth', () => {
  it('counts whole years', () => {
    expect(ageFromBirth('2000-06-15', new Date(2026, 5, 14))).toBe(25)
    expect(ageFromBirth('2000-06-15', new Date(2026, 5, 15))).toBe(26)
  })
  it('returns null for empty, invalid or future dates', () => {
    expect(ageFromBirth('', TODAY)).toBeNull()
    expect(ageFromBirth('abc', TODAY)).toBeNull()
    expect(ageFromBirth('2030-01-01', TODAY)).toBeNull()
  })
})

const personal = (): Application => ({
  ...base(),
  nickname: 'นัท',
  gender: 'ชาย',
  birthdate: '2002-01-01',
  age: 24,
  weight: '60',
  height: '170',
  shirtSize: 'L',
  nationalId: '1234567890123',
  nationality: 'ไทย',
})

const contact = (): Application => ({
  ...base(),
  maritalStatus: 'โสด',
  military: 'ผ่านการเกณฑ์ทหารแล้ว',
  currentAddress: 'กรุงเทพ',
  lineId: 'nat',
})

describe('validateGroup personal', () => {
  const ok = personal
  it('accepts a complete group', () => {
    expect(validateGroup('personal', ok(), TODAY)).toEqual({})
  })
  it('checks the national id length', () => {
    expect(validateGroup('personal', { ...ok(), nationalId: '123' }, TODAY)).toHaveProperty('nationalId')
  })
  it('bounds weight and height', () => {
    for (const w of ['19', '301']) expect(validateGroup('personal', { ...ok(), weight: w }, TODAY)).toHaveProperty('weight')
    for (const h of ['99', '251']) expect(validateGroup('personal', { ...ok(), height: h }, TODAY)).toHaveProperty('height')
    expect(validateGroup('personal', { ...ok(), weight: '20', height: '100' }, TODAY)).toEqual({})
    expect(validateGroup('personal', { ...ok(), weight: '300', height: '250' }, TODAY)).toEqual({})
  })
  it('rejects a birth date in the future', () => {
    expect(validateGroup('personal', { ...ok(), birthdate: '2030-01-01', age: null }, TODAY)).toHaveProperty('birthdate')
  })
})

describe('validateGroup contact', () => {
  const ok = contact
  it('accepts a complete group', () => {
    expect(validateGroup('contact', ok(), TODAY)).toEqual({})
  })
  it('checks the phone length', () => {
    expect(validateGroup('contact', { ...ok(), phone: '812345678' }, TODAY)).toHaveProperty('phone')
  })
  it('requires a reason only for the exempt military status', () => {
    const exempt = { ...ok(), military: 'ได้รับการยกเว้น', militaryReason: '' }
    expect(validateGroup('contact', exempt, TODAY)).toHaveProperty('militaryReason')
    expect(validateGroup('contact', { ...ok(), militaryReason: '' }, TODAY)).not.toHaveProperty('militaryReason')
  })
})

describe('validateGroup job', () => {
  const ok = (): Application => ({
    ...base(),
    preferredProvince: 'กรุงเทพมหานคร',
    preferredProvince2: 'นนทบุรี',
    preferredProvince3: '',
  })
  it('accepts a complete group', () => {
    expect(validateGroup('job', ok(), TODAY)).toEqual({})
  })
  it('needs the first province, the other two are optional but must differ', () => {
    expect(validateGroup('job', { ...ok(), preferredProvince: '' }, TODAY)).toHaveProperty('preferredProvince')
    expect(validateGroup('job', { ...ok(), preferredProvince2: '' }, TODAY)).toEqual({})
    expect(validateGroup('job', { ...ok(), preferredProvince3: 'นนทบุรี' }, TODAY)).toHaveProperty('preferredProvince3')
  })
})

describe('validateGroup education', () => {
  const ok = (): Application => ({ ...base(), highestEducation: 'ปริญญาตรี', studyYear: 'ปี 3' })
  it('accepts a complete group', () => {
    expect(validateGroup('education', ok(), TODAY)).toEqual({})
  })
  it('requires level, year of study and major', () => {
    expect(Object.keys(validateGroup('education', { ...ok(), highestEducation: '', studyYear: '', major: '' }, TODAY))).toEqual(
      expect.arrayContaining(['highestEducation', 'studyYear', 'major']),
    )
  })
})

describe('validateGroup resume', () => {
  it('requires PDPA, the file is optional', () => {
    expect(validateGroup('resume', { ...base(), pdpa: false }, TODAY)).toHaveProperty('pdpa')
    expect(validateGroup('resume', { ...base(), pdpa: true }, TODAY)).toEqual({})
  })
})

describe('checkResume', () => {
  it('accepts a PDF up to 5MB', () => {
    expect(checkResume({ type: 'application/pdf', size: RESUME_MAX, name: 'a.pdf' })).toBeNull()
  })
  it('rejects oversize and non-PDF files', () => {
    expect(checkResume({ type: 'application/pdf', size: RESUME_MAX + 1, name: 'a.pdf' })).toEqual(expect.any(String))
    expect(checkResume({ type: 'image/png', size: 10, name: 'a.png' })).toEqual(expect.any(String))
  })
})

describe('personal t-shirt size', () => {
  it('is required', () => {
    expect(validateGroup('personal', { ...base(), shirtSize: '' }, TODAY)).toHaveProperty('shirtSize')
  })
})

describe('applicationGroups', () => {
  it('shows the birth date the Thai way, like the rest of the site', () => {
    const rows = applicationGroups({ ...base(), birthdate: '2002-03-14', age: 24, shirtSize: 'L', studyYear: 'ปี 3' }).flatMap((g) => g.rows)
    expect(rows).toContainEqual(['วันเกิด / อายุ', '14 มี.ค. 2545 · 24 ปี'])
    expect(rows).toContainEqual(['ไซส์เสื้อ', 'L'])
    expect(rows).toContainEqual(['ชั้นปี', 'ปี 3'])
  })

  it('shows the region HR knows, even before a booking writes one on the application', () => {
    const region = (type: string, place?: string) => applicationGroups({ ...base(), positionType: type }, place)[0].rows[0]
    expect(region('', 'ภาคใต้ · BaNANA / Studio7')).toEqual(['ภาค', 'ภาคใต้ · BaNANA / Studio7'])
    expect(region('ภาคเหนือ')).toEqual(['ภาค', 'ภาคเหนือ'])
    expect(region('')).toEqual(['ภาค', '—'])
  })
})
