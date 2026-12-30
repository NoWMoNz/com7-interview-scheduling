import { describe, expect, it } from 'vitest'
import { timeGrid, placeLabel } from './events'

const times = (dayStart: string, dayEnd: string, minutes: number, lunch = false) =>
  timeGrid({ dayStart, dayEnd, minutes, lunch }).map((s) => `${s.time}-${s.end}`)

describe('the time grid of an interview day', () => {
  it('leaves 5 minutes between one interview and the next, without shortening either', () => {
    expect(times('09:00', '11:00', 30)).toEqual(['09:00-09:30', '09:35-10:05', '10:10-10:40'])
  })

  it('needs no break after the last interview of the day', () => {
    expect(times('09:00', '10:05', 30)).toEqual(['09:00-09:30', '09:35-10:05'])
  })

  it('still moves an interview that would run into lunch to after it', () => {
    expect(times('09:00', '17:00', 45, true)).toEqual([
      '09:00-09:45', '09:50-10:35', '10:40-11:25',
      '13:00-13:45', '13:50-14:35', '14:40-15:25', '15:30-16:15',
    ])
  })
})

describe('placeLabel', () => {
  const sheet = { region: 'ภาคใต้', bu: 'banana' as const }
  it('is the booked event, or the region and BU on the sheet before that', () => {
    expect(placeLabel({ name: 'ภาคเหนือ', bu: 'icare' }, sheet)).toBe('ภาคเหนือ · iCare')
    expect(placeLabel(undefined, sheet)).toBe('ภาคใต้ · BaNANA / Studio7')
  })
  it('leaves out what the sheet does not say', () => {
    expect(placeLabel(undefined, { region: 'ภาคใต้', bu: '' })).toBe('ภาคใต้')
    expect(placeLabel(undefined, { region: '', bu: 'icare' })).toBe('iCare')
    expect(placeLabel()).toBe('')
  })
})
