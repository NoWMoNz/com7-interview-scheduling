import { useMemo } from 'react'
import type { EventDef } from '../events'
import { Dropdown, type DropdownOption } from './Dropdown'
import { IcEvent } from './icons'

/** picks which event a page shows ("all" = every event) */
export function EventSelect({
  events,
  value,
  onChange,
}: {
  events: EventDef[]
  value: string
  onChange: (id: string) => void
}) {
  const options = useMemo<DropdownOption[]>(
    () => [
      { value: 'all', label: 'อีเวนต์ทั้งหมด', hint: `${events.length} อีเวนต์` },
      ...events.map((ev) => ({
        value: ev.id,
        label: ev.name,
        hint: ev.active ? undefined : 'ปิดรับสมัครแล้ว',
        muted: !ev.active,
      })),
    ],
    [events],
  )

  return (
    <Dropdown
      label="อีเวนต์"
      options={options}
      value={value}
      onChange={onChange}
      icon={<IcEvent width={18} height={18} />}
    />
  )
}
