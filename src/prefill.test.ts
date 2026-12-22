import { describe, expect, it } from 'vitest'
import { findByPhone, isoBirth, toPrefill, type SheetPerson } from '../supabase/functions/_shared/person'
import { emptyApplication } from './application'
import places from './data/thai-locations.json'
import { prefillApplication, provincesIn } from './prefill'

const person = (over: Partial<SheetPerson> = {}): SheetPerson => ({
  prefix: 'นางสาว',
  first: 'สมหญิง',
  last: 'ใจดี',
  nickname: 'หญิง',
  birth: '05/03/2550',
  phone: '081-234-5678',
  address: '1 ถนนสุขุมวิท',
  level: 'ปวส.1',
  major: 'เทคโนโลยีสารสนเทศ',
  school: 'วิทยาลัยเทคนิคระยอง',
  zones: 'ระยอง ชลบุรี',
  email: ' Somying@Example.com ',
  ...over,
})

const provinces = Object.keys(places)
const blank = () => emptyApplication({ name: 'สมหญิง ใจดี', phone: '0812345678', email: 'a@b.co', university: '', major: '', positionType: '', positionApplied: '' })

describe('reading a row of the applicant sheet', () => {
  it('reads birth dates typed in the Buddhist era, in the ways people type them', () => {
    expect(isoBirth('05/03/2550')).toBe('2007-03-05')
    expect(isoBirth('5 / 3 / 50')).toBe('2007-03-05')
    expect(isoBirth('05-03-2007')).toBe('2007-03-05')
  })

  it('leaves a birth date empty when it cannot be trusted', () => {
    expect(isoBirth('31/02/2550')).toBe('')
    expect(isoBirth('15พฤศจิกายน')).toBe('')
    expect(isoBirth('05/03/255000')).toBe('')
  })

  it('turns the row into what the form asks', () => {
    expect(toPrefill(person())).toEqual({
      name: 'สมหญิง ใจดี',
      nickname: 'หญิง',
      gender: 'หญิง',
      birthdate: '2007-03-05',
      address: '1 ถนนสุขุมวิท',
      email: 'somying@example.com',
      highestEducation: 'ปวส.',
      studyYear: 'ปี 1',
      institution: 'วิทยาลัยเทคนิคระยอง',
      major: 'เทคโนโลยีสารสนเทศ',
      zones: 'ระยอง ชลบุรี',
    })
    expect(toPrefill(person({ prefix: 'นาย', level: 'ปริญญาตรี' }))).toMatchObject({ gender: 'ชาย', highestEducation: 'ปริญญาตรี', studyYear: '' })
  })

  it('gives a row only to someone who knows the phone number on it, the newest submission first', () => {
    const old = person({ nickname: 'เก่า' })
    const latest = person({ nickname: 'ใหม่', phone: '0812345678' })
    expect(findByPhone([old, latest], '0812345678')?.nickname).toBe('ใหม่')
    expect(findByPhone([old], '0899999999')).toBeUndefined()
    expect(findByPhone([person({ phone: '' })], '')).toBeUndefined()
  })
})

describe('provinces from the free-text zone answer', () => {
  it('finds up to three, in the order written, under any of their usual names', () => {
    expect(provincesIn('1.กรุงเทพฯ 2.เซ็นทรัลชลบุรี 3.หาดใหญ่ 4.ภูเก็ต', provinces)).toEqual(['กรุงเทพมหานคร', 'ชลบุรี', 'สงขลา'])
  })

  it('does not mistake ordinary words for จ.เลย or จ.น่าน', () => {
    expect(provincesIn('จัดสรรให้ได้เลยครับ บานาน่านครปฐม', provinces)).toEqual(['นครปฐม'])
    expect(provincesIn('จ.เลย, น่าน', provinces)).toEqual(['เลย', 'น่าน'])
  })
})

describe('filling the application', () => {
  it('fills what is empty', () => {
    const a = prefillApplication(blank(), toPrefill(person()), provinces)
    expect(a).toMatchObject({
      nickname: 'หญิง',
      birthdate: '2007-03-05',
      currentAddress: '1 ถนนสุขุมวิท',
      highestEducation: 'ปวส.',
      studyYear: 'ปี 1',
      preferredProvince: 'ระยอง',
      preferredProvince2: 'ชลบุรี',
      preferredProvince3: '',
    })
    expect(a.age).toBeGreaterThan(15)
  })

  it('never overwrites what the person typed', () => {
    const typed = { ...blank(), nickname: 'ของฉัน', preferredProvince: 'ตรัง' }
    const a = prefillApplication(typed, toPrefill(person()), provinces)
    expect(a.nickname).toBe('ของฉัน')
    expect([a.preferredProvince, a.preferredProvince2]).toEqual(['ตรัง', ''])
  })
})
