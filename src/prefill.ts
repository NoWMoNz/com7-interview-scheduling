// ---------- Putting what the applicant sheet knows into the application ----------
// Pure, so it can be unit-tested.

import type { Prefill } from '../supabase/functions/_shared/person'
import { ageFromBirth, realEmail, type Application } from './application'

export type { Prefill }

/** what people write instead of the province's full name */
const ALIASES: Record<string, string> = {
  กรุงเทพ: 'กรุงเทพมหานคร',
  โคราช: 'นครราชสีมา',
  อยุธยา: 'พระนครศรีอยุธยา',
  พัทยา: 'ชลบุรี',
  หาดใหญ่: 'สงขลา',
  หัวหิน: 'ประจวบคีรีขันธ์',
  สมุย: 'สุราษฎร์ธานี',
}

/** these also turn up inside ordinary words ("ได้เลย", "บานาน่านคร…"), so they count only when standing alone */
const ALONE_ONLY = ['เลย', 'น่าน']

function firstAt(text: string, word: string): number {
  if (!ALONE_ONLY.includes(word)) return text.indexOf(word)
  return new RegExp(`(^|[\\s,/.\\d]|จังหวัด)${word}($|[\\s,/.\\d])`).exec(text)?.index ?? -1
}

/** up to three provinces named in a free-text answer, in the order written */
export function provincesIn(text: string, provinces: string[]): string[] {
  const at = new Map<string, number>()
  const words = [...provinces.map((p) => [p, p]), ...Object.entries(ALIASES)]
  for (const [word, province] of words) {
    if (!provinces.includes(province)) continue
    const i = firstAt(text, word)
    if (i >= 0 && i < (at.get(province) ?? Infinity)) at.set(province, i)
  }
  return [...at].sort((a, b) => a[1] - b[1]).slice(0, 3).map(([p]) => p)
}

/** fills the empty fields only: what the person typed always wins */
export function prefillApplication(a: Application, p: Prefill, provinces: string[]): Application {
  const birthdate = a.birthdate || p.birthdate
  const places = a.preferredProvince || a.preferredProvince2 || a.preferredProvince3 ? [] : provincesIn(p.zones, provinces)
  return {
    ...a,
    // only for an account under a made-up address: otherwise the account's own one stands
    meetEmail: a.meetEmail ?? (realEmail(a.email) ? undefined : p.email || undefined),
    nickname: a.nickname || p.nickname,
    gender: a.gender || p.gender,
    birthdate,
    age: ageFromBirth(birthdate),
    currentAddress: a.currentAddress || p.address,
    highestEducation: a.highestEducation || p.highestEducation,
    studyYear: a.studyYear || p.studyYear,
    institution: a.institution || p.institution,
    major: a.major || p.major,
    preferredProvince: places[0] ?? a.preferredProvince,
    preferredProvince2: places[1] ?? a.preferredProvince2,
    preferredProvince3: places[2] ?? a.preferredProvince3,
  }
}
