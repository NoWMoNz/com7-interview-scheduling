import { useId, useMemo, useState } from 'react'
import type { Staff } from '../store'
import { buLabel, type BuOrAny } from '../../supabase/functions/_shared/bu'
import { IcClose, IcSearch } from './icons'
import { initial } from './labels'

const placeOf = (s: Staff) => [s.region, buLabel(s.bu)].filter(Boolean).join(' · ')

/**
 * The interviewers of one event: who is chosen sits on top as a list, and a search box finds the rest by name,
 * username or email. Nobody shows up as a row until they are picked, so an event with a long staff list stays short.
 */
export function InterviewerPicker({
  staff,
  bu,
  value,
  onChange,
}: {
  /** the people who may be picked: those of the event's BU */
  staff: Staff[]
  /** the event's BU, to say why someone cannot be found; '' = not chosen yet */
  bu: BuOrAny
  value: string[]
  onChange: (ids: string[]) => void
}) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const listId = useId()

  const sorted = useMemo(() => [...staff].sort((a, b) => a.name.localeCompare(b.name, 'th')), [staff])
  const chosen = sorted.filter((s) => value.includes(s.userId))
  const needle = q.trim().toLowerCase()
  const found = sorted.filter(
    (s) => !value.includes(s.userId) && (!needle || [s.name, s.username, s.email ?? '', s.title, placeOf(s)].some((t) => t.toLowerCase().includes(needle))),
  )

  const add = (id: string) => {
    onChange([...value, id])
    setQ('')
  }
  const drop = (id: string) => onChange(value.filter((x) => x !== id))

  return (
    <div className="adm-who">
      {chosen.length > 0 ? (
        <ul className="adm-who-chosen" aria-label="ผู้สัมภาษณ์ที่เลือกแล้ว">
          {chosen.map((s) => (
            <li key={s.userId}>
              <span className="adm-ava" aria-hidden>
                {initial(s.name)}
              </span>
              <span className="adm-who-text">
                <b>
                  {s.name}
                  {placeOf(s) && <span className="adm-dim"> · {placeOf(s)}</span>}
                </b>
                <small className={s.email ? '' : 'warn'}>{s.email ?? 'ยังไม่มีอีเมล จึงยังไม่ได้รับเชิญ (เพิ่มในเมนูจัดการผู้ใช้)'}</small>
              </span>
              <button type="button" className="adm-icon" onClick={() => drop(s.userId)} aria-label={`เอา ${s.name} ออก`}>
                <IcClose width={16} height={16} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="adm-who-none">ยังไม่ได้เลือกผู้สัมภาษณ์ ค้นหาชื่อด้านล่างเพื่อเพิ่ม</p>
      )}

      {bu && <small className="adm-dim">เลือกได้เฉพาะผู้สัมภาษณ์ BU {buLabel(bu)} เพราะแต่ละคนเห็นได้แค่ผู้สมัครของ BU ตัวเอง</small>}
      <div className="adm-who-find">
        <label className="adm-searchbox">
          <IcSearch width={18} height={18} />
          <input
            className="adm-search"
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setOpen(true)
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault() // Enter must not save the whole event form
                const first = found.find((s) => s.email)
                if (first) add(first.userId)
              }
              if (e.key === 'Escape' && open) {
                e.stopPropagation()
                setOpen(false)
              }
            }}
            placeholder="ค้นหาชื่อ ชื่อผู้ใช้ หรืออีเมล เพื่อเพิ่มผู้สัมภาษณ์"
            aria-label="ค้นหาผู้สัมภาษณ์"
            aria-controls={listId}
            autoComplete="off"
          />
        </label>

        {open && (
          <ul id={listId} className="adm-who-results" role="listbox" aria-label="ผลการค้นหา">
            {found.length === 0 ? (
              <li className="adm-who-empty">{needle ? `ไม่พบชื่อที่ค้นหา${bu ? `ใน BU ${buLabel(bu)}` : ''}` : 'เลือกครบทุกคนแล้ว'}</li>
            ) : (
              found.map((s) => (
                <li key={s.userId} role="option" aria-selected={false} aria-disabled={!s.email}>
                  <button
                    type="button"
                    disabled={!s.email}
                    onMouseDown={(e) => e.preventDefault()} // keep focus in the box so the list stays open
                    onClick={() => add(s.userId)}
                  >
                    <span className="adm-ava" aria-hidden>
                      {initial(s.name)}
                    </span>
                    <span className="adm-who-text">
                      <b>
                        {s.name}
                        {placeOf(s) && <span className="adm-dim"> · {placeOf(s)}</span>}
                      </b>
                      <small>{s.email ?? 'ยังไม่มีอีเมล (เพิ่มในเมนูจัดการผู้ใช้)'}</small>
                    </span>
                  </button>
                </li>
              ))
            )}
          </ul>
        )}
      </div>
    </div>
  )
}
