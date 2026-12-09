import { useCallback, useEffect, useLayoutEffect, useState, type CSSProperties, type RefObject } from 'react'

const GAP = 6
const EDGE = 12

export type PopupPlace = { style: CSSProperties; up: boolean }

/**
 * Where a popup sits when it is drawn on the page (portal + position: fixed) instead of inside its field.
 * Inside the field a card's rounded edge or overflow clips it; on the page nothing does.
 * Opens below the field, flips above when there is no room, and follows the field on scroll and resize.
 * `want` is the height the popup would like; `minWidth` keeps a narrow field from squeezing it.
 */
export function useAnchoredPopup(open: boolean, box: RefObject<HTMLElement | null>, want: number, minWidth = 0, cap = Infinity) {
  const [place, setPlace] = useState<PopupPlace | null>(null)

  const measure = useCallback(() => {
    const host = box.current
    if (!host) return
    const r = (host.querySelector('input') ?? host).getBoundingClientRect()
    const below = window.innerHeight - r.bottom - GAP - EDGE
    const above = r.top - GAP - EDGE
    const up = below < want && above > below
    const width = Math.min(Math.max(r.width, minWidth), window.innerWidth - EDGE * 2)
    const left = Math.max(EDGE, Math.min(r.left, window.innerWidth - width - EDGE))
    const maxHeight = Math.min(cap, Math.max(180, up ? above : below))
    setPlace({
      up,
      style: up
        ? { left, width, maxHeight, bottom: window.innerHeight - r.top + GAP }
        : { left, width, maxHeight, top: r.bottom + GAP },
    })
  }, [box, want, minWidth, cap])

  useLayoutEffect(() => {
    if (open) measure()
  }, [open, measure])

  useEffect(() => {
    if (!open) return
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    return () => {
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure, true)
    }
  }, [open, measure])

  return place
}
