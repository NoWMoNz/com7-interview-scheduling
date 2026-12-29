// Wrong tries are limited wherever the national ID and phone number open something (table roster_fill_attempts).
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'

/**
 * wrong tries allowed in an hour. The low one is for one national ID from one network, so nobody can lock another
 * person out from somewhere else; the cap on the ID is for guessing from many networks at once (a school lab shares one).
 */
const PER_ID_HERE = 5
const PER_ID = 30
const PER_NETWORK = 60

async function hash(secret: string, value: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${secret}:${value}`))
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** notes this try first, then counts, so requests sent all at once cannot slip past the limit; null = over it */
export async function countTry(admin: SupabaseClient, secret: string, nationalId: string, network: string): Promise<number[] | null> {
  const limits = [
    { key: await hash(secret, `id-net:${nationalId}:${network}`), max: PER_ID_HERE },
    { key: await hash(secret, `id:${nationalId}`), max: PER_ID },
    { key: await hash(secret, `net:${network}`), max: PER_NETWORK },
  ]
  const since = new Date(Date.now() - 60 * 60_000).toISOString()
  await admin.from('roster_fill_attempts').delete().lt('at', since)
  const { data, error } = await admin.from('roster_fill_attempts').insert(limits.map(({ key }) => ({ key }))).select('id')
  if (error) throw error
  const count = async (key: string) => {
    const res = await admin.from('roster_fill_attempts').select('id', { count: 'exact', head: true }).eq('key', key).gte('at', since)
    if (res.error) throw res.error
    return res.count ?? 0
  }
  const counts = await Promise.all(limits.map(({ key }) => count(key)))
  if (counts.every((n, i) => n <= limits[i].max)) return data.map((r) => r.id as number)
  // a refused try is not a try: otherwise typing on would keep the lock alive
  await admin.from('roster_fill_attempts').delete().in('id', data.map((r) => r.id))
  return null
}

export async function forgetTry(admin: SupabaseClient, tried: number[]) {
  await admin.from('roster_fill_attempts').delete().in('id', tried)
}

export const networkOf = (req: Request) => req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown'
