import { describe, expect, it } from 'vitest'
import { byRegion, joinRegions, myRegions, regionOptions, splitRegions } from './regions'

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
    { id: 'n', name: 'ภาคเหนือ' },
    { id: 's', name: 'ภาคใต้' },
    { id: 'c', name: 'ภาคกลาง' },
  ]

  it('are the events they are on, plus saved regions that have no event yet', () => {
    const on = new Map([['c', ['me']]])
    // ภาคเหนือ is saved but HR took them off that event, so it is not ticked
    expect(myRegions({ userId: 'me', region: 'ภาคเหนือ, ภาคตะวันออก' }, events, on)).toEqual(['ภาคกลาง', 'ภาคตะวันออก'])
  })

  it('are none for someone new', () => {
    expect(myRegions({ userId: 'me', region: '' }, events, new Map())).toEqual([])
  })
})
