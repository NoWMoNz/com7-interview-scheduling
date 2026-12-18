// ---------- Small chart kit for the admin dashboard (plain HTML, no chart library) ----------
// Follows the dataviz method: thin marks, recessive grid, selective labels,
// a tooltip on every mark (hover and keyboard focus) and a table view on every chart.

import { useRef, useState, type FocusEvent, type PointerEvent, type ReactNode } from 'react'

// ---------- tooltip ----------

type Tip = { x: number; y: number; value: string; label: string } | null

/** one tooltip per chart: `bind(value, label)` goes on each mark. A new `data` signature clears it,
 *  since the hovered or focused mark may be gone (no blur fires for a removed element). */
function useTip(data: string) {
  const ref = useRef<HTMLDivElement>(null)
  const [tip, setTip] = useState<Tip>(null)
  const [seen, setSeen] = useState(data)
  if (seen !== data) {
    setSeen(data)
    setTip(null)
  }

  const place = (clientX: number, clientY: number, value: string, label: string) => {
    const r = ref.current?.getBoundingClientRect()
    if (r) setTip({ x: clientX - r.left, y: clientY - r.top, value, label })
  }

  const bind = (value: string, label: string) => ({
    onPointerMove: (e: PointerEvent<HTMLElement>) => place(e.clientX, e.clientY, value, label),
    onPointerLeave: () => setTip(null),
    onFocus: (e: FocusEvent<HTMLElement>) => {
      const b = e.currentTarget.getBoundingClientRect()
      place(b.left + b.width / 2, b.top + 8, value, label)
    },
    onBlur: () => setTip(null),
  })

  const node = tip && (
    <div className="viz-tip" style={{ left: tip.x, top: tip.y }} role="presentation">
      <strong>{tip.value}</strong>
      <span>{tip.label}</span>
    </div>
  )

  return { ref, bind, node }
}

// ---------- card with a table-view twin ----------

export type TableView = { head: string[]; rows: (string | number)[][] }

export function ChartCard({
  title,
  sub,
  table,
  className = '',
  children,
}: {
  title: string
  sub?: string
  table: TableView
  className?: string
  children: ReactNode
}) {
  const [asTable, setAsTable] = useState(false)
  return (
    <figure className={`viz-card ${className}`}>
      <header className="viz-head">
        <div>
          <figcaption className="viz-title">{title}</figcaption>
          {sub && <p className="viz-sub">{sub}</p>}
        </div>
        <button className="viz-toggle" aria-pressed={asTable} onClick={() => setAsTable((v) => !v)}>
          {asTable ? 'ดูกราฟ' : 'ดูตาราง'}
        </button>
      </header>
      {asTable ? (
        <div className="viz-table-wrap">
          <table className="viz-table">
            <thead>
              <tr>
                {table.head.map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((r, i) => (
                <tr key={i}>
                  {r.map((c, j) => (
                    <td key={j}>{c}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        children
      )}
    </figure>
  )
}

// ---------- the applicant route: a station line, one station per step ----------

export type Station = {
  key: string
  label: string
  value: number
  /** what this station adds to the line ("จองคิวแล้ว"): shown with the share carried over from the station before */
  leg?: string
  note?: string
}

export function RouteLine({ stations, onPick }: { stations: Station[]; onPick?: (key: string) => void }) {
  return (
    <ol className="route" aria-label="เส้นทางของผู้สมัคร">
      {stations.map((s, i) => {
        const prev = stations[i - 1]
        const carried = prev && prev.value > 0 ? Math.round((s.value / prev.value) * 100) : null
        return (
          <li key={s.key} className={`route-stop ${i === stations.length - 1 ? 'end' : ''} ${s.value === 0 ? 'zero' : ''}`} style={{ ['--i' as string]: i }}>
            {onPick && (
              <button type="button" className="route-hit" aria-label={`${s.label} ${s.value} — กดเพื่อดูรายละเอียด`} onClick={() => onPick(s.key)} />
            )}
            {prev && carried !== null && (
              <span className="route-leg">
                <b>{carried}%</b>
                {s.leg}
              </span>
            )}
            <span className="route-node" aria-hidden />
            <span className="route-label">{s.label}</span>
            <strong className="route-value">{s.value}</strong>
            {s.note && <span className="route-note">{s.note}</span>}
          </li>
        )
      })}
    </ol>
  )
}

// ---------- column chart (one series) ----------

/** a clean top for the y axis and its step */
function niceScale(max: number) {
  if (max <= 4) return { top: Math.max(max, 1), step: 1 }
  const raw = max / 4
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw
  return { top: Math.ceil(max / step) * step, step }
}

export type Column = { key: string; label: string; sub?: string; value: number; tip: string; today?: boolean }

export function ColumnChart({ data, unit, height = 200, onPick }: { data: Column[]; unit: string; height?: number; onPick?: (key: string) => void }) {
  const { ref, bind, node } = useTip(data.map((d) => `${d.key}:${d.value}`).join())
  const max = Math.max(0, ...data.map((d) => d.value))
  const { top, step } = niceScale(max)
  const ticks: number[] = []
  for (let t = 0; t <= top; t += step) ticks.push(t)

  return (
    <div className="viz-rel" ref={ref}>
      <div className="cc">
        <div className="cc-y" style={{ height }} aria-hidden>
          {ticks.map((t) => (
            <span key={t} style={{ bottom: `${(t / top) * 100}%` }}>
              {t}
            </span>
          ))}
        </div>
        <div className="cc-main">
          <div className="cc-plot" style={{ height }}>
            {ticks.map((t) => (
              <i key={t} className={`cc-grid ${t === 0 ? 'base' : ''}`} style={{ bottom: `${(t / top) * 100}%` }} />
            ))}
            <div className="cc-cols">
              {data.map((d) => (
                <button
                  key={d.key}
                  className={`cc-col ${d.today ? 'now' : ''}`}
                  aria-label={`${d.tip}: ${d.value} ${unit}${onPick ? ' — กดเพื่อดูคิวของวันนี้' : ''}`}
                  onClick={onPick ? () => onPick(d.key) : undefined}
                  {...bind(`${d.value} ${unit}`, d.tip)}
                >
                  <span className="cc-bar" style={{ height: `${(d.value / top) * 100}%` }}>
                    {d.value > 0 && <em className="cc-cap">{d.value}</em>}
                  </span>
                </button>
              ))}
            </div>
          </div>
          {/* the days sit on a track, like stations */}
          <div className="cc-x" aria-hidden>
            {data.map((d) => (
              <span key={d.key} className={d.today ? 'now' : ''}>
                {d.label}
                {d.sub && <small>{d.sub}</small>}
              </span>
            ))}
          </div>
        </div>
      </div>
      {node}
    </div>
  )
}

// ---------- tall segmented bar (one whole, <= 6 parts) ----------

export type Part = { key: string; name: string; value: number; color: string; ink: 'light' | 'dark' }

export function SegmentedBar({ parts, unit, onPick }: { parts: Part[]; unit: string; onPick?: (key: string) => void }) {
  const { ref, bind, node } = useTip(parts.map((p) => `${p.key}:${p.value}`).join())
  const total = parts.reduce((n, p) => n + p.value, 0)
  const shown = parts.filter((p) => p.value > 0)
  const pct = (v: number) => (total > 0 ? Math.round((v / total) * 100) : 0)

  return (
    <div className="viz-rel" ref={ref}>
      {total === 0 ? (
        <p className="viz-empty">ยังไม่มีข้อมูล</p>
      ) : (
        <div className="seg" role="group" aria-label={parts.map((p) => `${p.name} ${p.value} ${unit}`).join(', ')}>
          {shown.map((p) => (
            <button
              key={p.key}
              className={`seg-part ink-${p.ink}`}
              style={{ flexGrow: p.value, background: p.color }}
              aria-label={`${p.name} ${p.value} ${unit} (${pct(p.value)}%)${onPick ? ' — กดเพื่อดูรายชื่อ' : ''}`}
              onClick={onPick ? () => onPick(p.key) : undefined}
              {...bind(`${p.value} ${unit} · ${pct(p.value)}%`, p.name)}
            >
              {/* print the share only where it fits */}
              {p.value / total >= 0.12 && <span>{pct(p.value)}%</span>}
            </button>
          ))}
        </div>
      )}
      <ul className="viz-legend">
        {parts.map((p) => (
          <li key={p.key}>
            {onPick ? (
              <button type="button" className="viz-legend-btn" disabled={p.value === 0} onClick={() => onPick(p.key)}>
                <i style={{ background: p.color }} aria-hidden />
                {p.name}
                <b>{p.value}</b>
              </button>
            ) : (
              <>
                <i style={{ background: p.color }} aria-hidden />
                {p.name}
                <b>{p.value}</b>
              </>
            )}
          </li>
        ))}
      </ul>
      {node}
    </div>
  )
}

// ---------- meter list (one ratio per row) ----------

export type MeterRow = { key: string; name: string; tag?: string; value: number; of: number }

export function MeterList({ rows, unit, onPick }: { rows: MeterRow[]; unit: string; onPick?: (key: string) => void }) {
  const { ref, bind, node } = useTip(rows.map((r) => `${r.key}:${r.value}/${r.of}`).join())
  return (
    <div className="viz-rel" ref={ref}>
      {rows.length === 0 && <p className="viz-empty">ยังไม่มีข้อมูล</p>}
      <ul className="meters">
        {rows.map((r) => {
          const p = r.of > 0 ? Math.min(100, (r.value / r.of) * 100) : 0
          return (
            <li key={r.key}>
              {onPick ? (
                <button type="button" className="meter-name link" onClick={() => onPick(r.key)}>
                  {r.name}
                  {r.tag && <em>{r.tag}</em>}
                </button>
              ) : (
                <span className="meter-name">
                  {r.name}
                  {r.tag && <em>{r.tag}</em>}
                </span>
              )}
              <span
                className="meter-track"
                tabIndex={0}
                onClick={onPick ? () => onPick(r.key) : undefined}
                aria-label={`${r.name}: ${r.value} จาก ${r.of} ${unit}`}
                {...bind(`${r.value} / ${r.of} ${unit} · ${Math.round(p)}%`, r.name)}
              >
                <i style={{ width: `${p}%` }} />
              </span>
              <span className="meter-fig">
                {r.value} / {r.of}
              </span>
            </li>
          )
        })}
      </ul>
      {node}
    </div>
  )
}

// ---------- ranked horizontal bars (one hue) ----------

export type Ranked = { key: string; name: string; value: number }

export function RankedBars({ rows, unit, onPick }: { rows: Ranked[]; unit: string; onPick?: (key: string) => void }) {
  const { ref, bind, node } = useTip(rows.map((r) => `${r.key}:${r.value}`).join())
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <div className="viz-rel" ref={ref}>
      {rows.length === 0 && <p className="viz-empty">ยังไม่มีข้อมูล</p>}
      <ul className="ranked">
        {rows.map((r) => (
          <li key={r.key}>
            {onPick && r.key !== '__other' ? (
              <button type="button" className="ranked-name link" title={r.name} onClick={() => onPick(r.key)}>
                {r.name}
              </button>
            ) : (
              <span className="ranked-name" title={r.name}>
                {r.name}
              </span>
            )}
            <span
              className="ranked-lane"
              tabIndex={0}
              onClick={onPick && r.key !== '__other' ? () => onPick(r.key) : undefined}
              aria-label={`${r.name}: ${r.value} ${unit}`}
              {...bind(`${r.value} ${unit}`, r.name)}
            >
              {/* the biggest row fills its whole track; the value sits after the track */}
              <span className="ranked-track">
                <i style={{ width: `${(r.value / max) * 100}%` }} />
              </span>
              <b>{r.value}</b>
            </span>
          </li>
        ))}
      </ul>
      {node}
    </div>
  )
}
