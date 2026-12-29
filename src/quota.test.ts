import { describe, expect, it } from 'vitest'
import { overQuota, quotaLine } from './quota'

describe('the places a shop still has for a trainee', () => {
  it('says how many are free and lets the pass through', () => {
    expect(quotaLine({ quota: 2, used: 1 })).toBe('โควต้าว่าง 1 จาก 2')
    expect(overQuota({ quota: 2, used: 1 })).toBeNull()
  })

  it('asks first when every place is taken', () => {
    expect(quotaLine({ quota: 2, used: 2 })).toBe('โควต้าเต็มแล้ว (2/2)')
    expect(overQuota({ quota: 2, used: 2 })).toBe('ร้านนี้โควต้าเต็มแล้ว (2/2)')
  })

  it('shows the real figures, never a negative number, when the shop is already over', () => {
    expect(quotaLine({ quota: 1, used: 3 })).toBe('โควต้าเต็มแล้ว (3/1)')
    expect(overQuota({ quota: 1, used: 3 })).toBe('ร้านนี้โควต้าเต็มแล้ว (3/1)')
  })

  it('asks first when the shop takes no trainee at all', () => {
    expect(quotaLine({ quota: 0, used: 0 })).toBe('ร้านนี้ไม่ได้อยู่ในโควต้า')
    expect(overQuota({ quota: 0, used: 0 })).toBe('ร้านนี้ไม่ได้อยู่ในโควต้า')
  })
})
