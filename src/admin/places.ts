// Where each candidate belongs, and what the region / BU filter offers. Pure.

import { inPlace, placeOf, regionOptions, type Place, type PlaceFilter } from '../regions'
import { BUS, buLabel, type BuOrAny } from '../../supabase/functions/_shared/bu'
import type { useStore } from '../store'

type Store = ReturnType<typeof useStore>

/** lower-case email → place: the event they booked, or else what HR's sheet says */
export function placesOf(store: Pick<Store, 'accounts' | 'bookings' | 'events' | 'applications'>): Map<string, Place> {
  const events = new Map(store.events.map((e) => [e.id, e]))
  const booked = new Map(store.bookings.map((b) => [b.email.toLowerCase(), events.get(b.eventId)]))
  const applied = new Map(store.applications.map((a) => [a.email.toLowerCase(), a.positionType]))
  return new Map(
    store.accounts.map((a) => {
      const email = a.email.toLowerCase()
      return [email, placeOf(booked.get(email), a.sheet, applied.get(email))]
    }),
  )
}

/** the interviews under the filter, and where every interview is (for the filter's counts) */
export function bookingsIn({ events, bookings }: Pick<Store, 'events' | 'bookings'>, filter: PlaceFilter) {
  const at = new Map<string, Place>(events.map((e) => [e.id, e]))
  const known = bookings.filter((b) => at.has(b.eventId))
  return { bookings: known.filter((b) => inPlace(filter, at.get(b.eventId)!)), places: known.map((b) => at.get(b.eventId)!) }
}

/** HR may pick any region and BU (`standard` = the regions there are); an interviewer (null) only from the events they are on */
export function placeChoices(store: Pick<Store, 'events'>, standard: string[] | null, value: PlaceFilter): { regions: string[]; bus: BuOrAny[] } {
  const names = store.events.map((e) => e.name)
  const regions = regionOptions(standard ?? [], names, value.region ? [value.region] : [])
  return { regions, bus: BUS.map((b) => b.id).filter((id) => standard || store.events.some((e) => e.bu === id)) }
}

/** "ภาคใต้ · iCare" for a heading or a file name; '' when nothing is picked */
export const filterLabel = (f: PlaceFilter) => [f.region, buLabel(f.bu)].filter(Boolean).join(' · ')

