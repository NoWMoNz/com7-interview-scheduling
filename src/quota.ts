/** the trainee places of one shop: how many it takes, and how many passes already name it */
export type Quota = { quota: number; used: number }

/** the question's heading when one more pass would go over the shop's places; null while a place is free */
export function overQuota({ quota, used }: Quota): string | null {
  if (used < quota) return null
  return quota === 0 ? 'ร้านนี้ไม่ได้อยู่ในโควต้า' : `ร้านนี้โควต้าเต็มแล้ว (${used}/${quota})`
}

/** the line read back under the shop's name */
export function quotaLine({ quota, used }: Quota): string {
  if (used < quota) return `โควต้าว่าง ${quota - used} จาก ${quota}`
  return quota === 0 ? 'ร้านนี้ไม่ได้อยู่ในโควต้า' : `โควต้าเต็มแล้ว (${used}/${quota})`
}
