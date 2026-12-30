import { useMemo } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { BUS, toBu } from '../../supabase/functions/_shared/bu'
import { ANYWHERE, inPlace, type Place, type PlaceFilter as Value } from '../regions'
import { Dropdown, type DropdownOption } from './Dropdown'
import { IcClose, IcPin, IcShop } from './icons'

const ANY = 'any'

/**
 * Region and BU in one capsule, scoping the whole page. Each choice says how many people it holds, counted within the
 * other half, so nobody has to open an empty one. A half with nothing to choose between (an interviewer has one BU) is
 * left out.
 */
export function PlaceFilter({
  people,
  regions,
  bus,
  value,
  onChange,
}: {
  /** where each person of the page belongs */
  people: Place[]
  regions: string[]
  bus: Value['bu'][]
  value: Value
  onChange: (v: Value) => void
}) {
  const regionOptions = useMemo<DropdownOption[]>(() => {
    const n = (region: string) => people.filter((p) => inPlace({ region, bu: value.bu }, p)).length
    return [{ value: ANY, label: 'ทุกภาค', count: n('') }, ...regions.map((r) => ({ value: r, label: r, count: n(r) }))]
  }, [people, regions, value.bu])

  const buOptions = useMemo<DropdownOption[]>(() => {
    const here = people.filter((p) => inPlace({ region: value.region, bu: '' }, p))
    const open = here.filter((p) => !p.bu).length
    return [
      { value: ANY, label: 'ทุก BU', count: here.length, hint: open ? `รวมคนที่ยังไม่เลือก BU ${open} คน` : undefined },
      ...BUS.filter((b) => bus.includes(b.id)).map((b) => ({ value: b.id, label: b.label, count: here.filter((p) => p.bu === b.id).length })),
    ]
  }, [people, bus, value.region])

  const pickRegion = regions.length > 1 || !!value.region
  const pickBu = bus.length > 1 || !!value.bu
  if (!pickRegion && !pickBu) return null
  const active = !!value.region || !!value.bu

  return (
    <div className="adm-place" role="group" aria-label="กรองตามภาคและ BU">
      {pickRegion && (
        <Dropdown
          className={`region${value.region ? ' set' : ''}`}
          label="ภาค"
          icon={<IcPin width={18} height={18} />}
          options={regionOptions}
          value={value.region || ANY}
          onChange={(v) => onChange({ ...value, region: v === ANY ? '' : v })}
          maxHeight={480}
          listWidth={276}
        />
      )}
      {pickRegion && pickBu && <i className="adm-place-line" aria-hidden />}
      {pickBu && (
        <Dropdown
          className={`bu${value.bu ? ' set' : ''}`}
          label="BU"
          icon={<IcShop width={18} height={18} />}
          options={buOptions}
          value={value.bu || ANY}
          onChange={(v) => onChange({ ...value, bu: toBu(v) })}
          listWidth={250}
        />
      )}
      <AnimatePresence initial={false}>
        {active && (
          <motion.span
            className="adm-place-clear"
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 40, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <button type="button" onClick={() => onChange(ANYWHERE)} aria-label="ล้างตัวกรอง ดูทุกภาคและทุก BU" title="ล้างตัวกรอง">
              <IcClose width={15} height={15} />
            </button>
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  )
}
