import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

if (!url || !key) throw new Error('VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY are missing (see .env)')

/**
 * Which side of the app this page is: HR ("/#/admin") or the candidate flow ("/").
 * Supabase keeps its session in localStorage under one key, shared by every tab of the browser. With one key,
 * signing in as a candidate in one tab replaced HR's session and logged the HR tab out. So the candidate side
 * keeps its session under a key of its own. HR keeps the default key, so staff stay signed in as before.
 */
export const area: 'staff' | 'candidate' = window.location.hash.startsWith('#/admin') ? 'staff' : 'candidate'

export const CANDIDATE_STORAGE_KEY = 'sb-candidate-auth-token'

export const supabase = createClient(url, key, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    ...(area === 'candidate' ? { storageKey: CANDIDATE_STORAGE_KEY } : {}),
  },
})

/**
 * A client on HR's session key, for a staff member who signs in from the candidate page. The page itself stays on the
 * candidate key (its area is fixed when it loads), so the sign-in is saved for the HR side and the page then opens it.
 */
export const staffSideClient = () => createClient(url, key, { auth: { persistSession: true, autoRefreshToken: false } })

/** staff sign in with a username; Supabase Auth needs an email, so each username maps to one that never receives mail */
export const staffEmail = (username: string) => `${username.trim().toLowerCase()}@staff.internal`
