import { Chevron } from '../components/icons'
import { addDays, formatLong, sameDay, today } from '../data'

export function DayNav({ day, onDay }: { day: Date; onDay: (d: Date) => void }) {
  const isToday = sameDay(day, today())
  return (
    <div className="adm-day" role="group" aria-label="เลือกวัน">
      <button className="adm-icon" onClick={() => onDay(addDays(day, -1))} aria-label="วันก่อนหน้า">
        <Chevron dir="left" width={18} height={18} />
      </button>
      <span className="adm-day-label">
        {formatLong(day)}
        {isToday && <em>วันนี้</em>}
      </span>
      <button className="adm-icon" onClick={() => onDay(addDays(day, 1))} aria-label="วันถัดไป">
        <Chevron width={18} height={18} />
      </button>
      {!isToday && (
        <button className="adm-today" onClick={() => onDay(today())}>
          กลับมาวันนี้
        </button>
      )}
    </div>
  )
}
