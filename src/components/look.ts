// What she wears today. Nobody picks it: each layer is drawn at random once each time the app
// loads, and the applicant page and the admin helper share that one draw, so she never wears
// glasses (or a hat) in one place and not in the other.
//
//   glasses  round black frames, or none
//   head     a headset, a seasonal hat, or nothing
//   clip     a little pink-and-gold star clip in her bangs (only when no hat hides it)
//   hair     long and down, or up in a bun (only when no hat sits on it)
//
// The blazer is not drawn here: it depends on the page (the applicant page puts it on for the
// confirm step and the interview waiting room), not on chance.
//
// For a preview, add ?look=glasses,headphones,clip,bun (any of: glasses, headphones, santa,
// newyear, clip, bun, plain) to the URL and exactly those pieces are worn.

export type Head = 'none' | 'headphones' | 'santa' | 'newyear'

export type Hair = 'down' | 'bun'

export type Look = { glasses: boolean; head: Head; clip: boolean; hair: Hair }

/** a hat sits on the crown, so the bun only comes out when nothing is on top (or just the headset band) */
const bunFits = (head: Head) => head === 'none' || head === 'headphones'

/** the festive hat for this date, if any: Santa through Christmas, a party hat around New Year */
function seasonalHat(now: Date): Head | null {
  const m = now.getMonth() + 1
  const d = now.getDate()
  if (m === 12 && d <= 26) return 'santa'
  if ((m === 12 && d >= 27) || (m === 1 && d <= 7)) return 'newyear'
  return null
}

function fromUrl(): Look | null {
  if (typeof window === 'undefined') return null
  const raw = new URLSearchParams(window.location.search).get('look')
  if (raw == null) return null
  const parts = new Set(raw.split(/[\s,+]+/).filter(Boolean))
  const head: Head = parts.has('santa') ? 'santa' : parts.has('newyear') ? 'newyear' : parts.has('headphones') ? 'headphones' : 'none'
  return {
    glasses: parts.has('glasses'),
    head,
    clip: parts.has('clip') && bunFits(head),
    hair: parts.has('bun') && bunFits(head) ? 'bun' : 'down',
  }
}

function draw(): Look {
  const glasses = Math.random() < 0.5
  const hat = seasonalHat(new Date())
  const r = Math.random()
  // in season, half the visits get the hat; the rest share the headset and a bare head
  const head: Head = hat ? (r < 0.5 ? hat : r < 0.75 ? 'headphones' : 'none') : r < 0.35 ? 'headphones' : 'none'
  const clip = bunFits(head) && Math.random() < 0.35
  const hair: Hair = bunFits(head) && Math.random() < 0.4 ? 'bun' : 'down'
  return { glasses, head, clip, hair }
}

export const LOOK: Look = fromUrl() ?? draw()
