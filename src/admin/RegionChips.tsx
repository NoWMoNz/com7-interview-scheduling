import { useStore } from '../store'
import { hasRegion, regionOptions, sameRegion } from '../regions'
import { REGIONS } from './labels'

/** tick one or more regions; event names and saved names outside the standard list are offered too */
export function RegionChips({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const { events } = useStore()
  const options = regionOptions(REGIONS, events.map((e) => e.name), value)
  return (
    <div className="adm-chips" role="group" aria-label="ภาค">
      {options.map((r) => {
        const on = hasRegion(value, r)
        return (
          <button
            key={r}
            type="button"
            aria-pressed={on}
            className={`adm-chip ${on ? 'on' : ''}`}
            onClick={() => onChange(on ? value.filter((x) => !sameRegion(x, r)) : [...value, r])}
          >
            {r}
          </button>
        )
      })}
    </div>
  )
}
