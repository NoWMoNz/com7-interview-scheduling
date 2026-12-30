import { describe, expect, it } from 'vitest'
import { byRegion, inPlace, joinRegions, mayBook, myRegions, placeOf, regionOptions, splitRegions, worksOn } from './regions'
import { placeChoices, placesOf } from './admin/places'
import { buOfSheet, buOfText } from '../supabase/functions/_shared/bu'

describe('regions kept in one text field', () => {
  it('splits and joins, dropping blanks and repeats', () => {
    expect(splitRegions('ภาคเหนือ, ภาคใต้')).toEqual(['ภาคเหนือ', 'ภาคใต้'])
    expect(splitRegions('')).toEqual([])
    expect(joinRegions(['ภาคเหนือ', ' ', 'ภาค เหนือ', 'ภาคใต้'])).toBe('ภาคเหนือ, ภาคใต้')
  })

  it('offers the standard regions first, then event names and saved ones that are not among them', () => {
    expect(regionOptions(['ภาคเหนือ'], ['ภาค เหนือ', 'สำนักงานใหญ่'], ['ภาคใต้'])).toEqual(['ภาคเหนือ', 'สำนักงานใหญ่', 'ภาคใต้'])
  })
})

describe('applicants by region', () => {
  const rows = byRegion(
    ['A@x.com', 'b@x.com', 'c@x.com', 'd@x.com'],
    ['ภาคเหนือ', 'ภาคใต้'],
    // the booking says where they are; without one, the region on the application does
    (email) => ({ 'a@x.com': 'ภาคกลาง', 'b@x.com': 'ภาค กลาง', 'c@x.com': 'ภาคเหนือ' })[email.toLowerCase()],
  )

  it('counts each person once, largest first, keeping regions that have an event but nobody yet', () => {
    expect(rows.map((r) => [r.name, r.emails.length])).toEqual([
      ['ภาคกลาง', 2],
      ['ภาคเหนือ', 1],
      ['ภาคใต้', 0],
      ['ยังไม่เลือกภาค', 1],
    ])
  })
})

describe('the regions ticked for an interviewer', () => {
  const events = [
    { id: 'n', name: 'ภาคเหนือ', bu: 'banana' as const },
    { id: 's', name: 'ภาคใต้', bu: 'banana' as const },
    { id: 'c', name: 'ภาคกลาง', bu: 'banana' as const },
  ]

  it('are the events they are on, plus saved regions that have no event yet', () => {
    const on = new Map([['c', ['me']]])
    // ภาคเหนือ is saved but HR took them off that event, so it is not ticked
    expect(myRegions({ userId: 'me', region: 'ภาคเหนือ, ภาคตะวันออก', bu: 'banana' }, events, on)).toEqual(['ภาคกลาง', 'ภาคตะวันออก'])
  })

  it('are none for someone new', () => {
    expect(myRegions({ userId: 'me', region: '', bu: '' }, events, new Map())).toEqual([])
  })

  it('keep a saved region whose only event is for the other BU: otherwise the set-up dialog would never close', () => {
    expect(myRegions({ userId: 'me', region: 'ภาคเหนือ', bu: 'icare' }, events, new Map())).toEqual(['ภาคเหนือ'])
  })
})

describe('BU', () => {
  it.each([
    ['BaNANA', 'banana'],
    ['Studio7', 'banana'],
    ['Studio 7', 'banana'],
    ['iCare', 'icare'],
    ['HQ', ''],
    ['', ''],
  ])('the sheet cell "%s" means "%s"', (cell, want) => expect(buOfSheet(cell)).toBe(want))

  it.each([
    ['BaNANA / Studio7', 'banana'],
    [' icare ', 'icare'],
    ['studio7', 'banana'],
    ['iCa', ''],
  ])('typing "%s" into the BU box means "%s"', (text, want) => expect(buOfText(text)).toBe(want))

  const north = { name: 'ภาคเหนือ', bu: 'banana' as const }
  const northCare = { name: 'ภาคเหนือ', bu: 'icare' as const }
  const south = { name: 'ภาคใต้', bu: 'banana' as const }

  it('a candidate books only the region and BU on the sheet', () => {
    expect([north, northCare, south].map((e) => mayBook({ region: 'ภาค เหนือ', bu: 'banana' }, e))).toEqual([true, false, false])
  })
  it('HQ or a blank BU chooses the BU, still inside the region', () => {
    expect([north, northCare, south].map((e) => mayBook({ region: 'ภาคเหนือ', bu: '' }, e))).toEqual([true, true, false])
  })
  it('an interviewer goes with the events of their regions and BU', () => {
    expect([north, northCare, south].map((e) => worksOn({ region: 'ภาคเหนือ, ภาคใต้', bu: 'icare' }, e))).toEqual([false, true, false])
  })
})

describe('narrowing a page to a region and BU', () => {
  const store = {
    events: [{ id: 'e-i', name: 'ภาคตะวันออก', bu: 'icare' }],
    bookings: [{ email: 'Booked@x.com', eventId: 'e-i' }],
    applications: [{ email: 'old@x.com', positionType: 'ภาคเหนือ' }],
    accounts: [
      { email: 'booked@x.com', sheet: { region: 'ภาคตะวันออก', bu: '' } },
      { email: 'wait@x.com', sheet: { region: 'ภาค ตะวันออก', bu: 'icare' } },
      { email: 'hq@x.com', sheet: { region: 'ภาคตะวันออก', bu: '' } },
      { email: 'south@x.com', sheet: { region: 'ภาคใต้', bu: 'banana' } },
      { email: 'old@x.com' },
    ],
  } as unknown as Parameters<typeof placesOf>[0]
  const places = placesOf(store)
  const who = (region: string, bu: '' | 'banana' | 'icare') => [...places].filter(([, p]) => inPlace({ region, bu }, p)).map(([e]) => e)

  it('counts people who have not booked, under what the sheet says', () => {
    expect(who('ภาคตะวันออก', 'icare')).toEqual(['booked@x.com', 'wait@x.com'])
    expect(who('ภาคใต้', '')).toEqual(['south@x.com'])
    expect(who('ภาคเหนือ', '')).toEqual(['old@x.com'])
    expect(who('', '')).toHaveLength(5)
  })

  it('counts someone who may choose a BU only under "every BU" until they book', () => {
    expect(who('ภาคตะวันออก', '')).toContain('hq@x.com')
    expect([...who('ภาคตะวันออก', 'icare'), ...who('ภาคตะวันออก', 'banana')]).not.toContain('hq@x.com')
    expect(placeOf({ name: 'ภาคใต้', bu: 'icare' }, { region: 'ภาคใต้', bu: '' })).toEqual({ name: 'ภาคใต้', bu: 'icare' })
  })

  it('offers an interviewer only the regions and BU of their own events', () => {
    expect(placeChoices(store, null, { region: '', bu: '' })).toEqual({ regions: ['ภาคตะวันออก'], bus: ['icare'] })
    expect(placeChoices(store, ['ภาคใต้', 'ภาคตะวันออก'], { region: '', bu: '' })).toEqual({ regions: ['ภาคใต้', 'ภาคตะวันออก'], bus: ['banana', 'icare'] })
  })
})
