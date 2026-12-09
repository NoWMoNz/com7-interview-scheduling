import { useEffect } from 'react'
import type { Spot } from './insights'

type Props = { spot: Spot; onClear: () => void }

/** the sign at the top of a page the assistant sent the person to: says what is being pointed at, and lets them drop it */
export function SpotBar({ spot, onClear }: Props) {
  return (
    <div className="adm-page">
      <div className="adm-spotbar" role="status">
        <span className="adm-spotbar-node" aria-hidden />
        <p>
          <strong>ผู้ช่วยพามาดูตรงนี้</strong>
          <span>{spot.text}</span>
        </p>
        <button type="button" className="adm-spotbar-x" onClick={onClear}>
          {spot.emails && !spot.status ? 'ดูทั้งหมด' : 'ล้างไฮไลต์'}
        </button>
      </div>
    </div>
  )
}

/** once the page has settled, bring the first highlighted row into view */
export function useScrollToSpot(spot: Spot | null) {
  useEffect(() => {
    if (!spot) return
    const id = window.setTimeout(() => {
      document.querySelector('[data-spot]')?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }, 380) // after the page change has finished fading in
    return () => window.clearTimeout(id)
  }, [spot])
}
