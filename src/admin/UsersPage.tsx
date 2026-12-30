import { useEffect, useRef, useState, type FormEvent, type InputHTMLAttributes } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { findStaff, removeStaff, saveStaff, updateStaff, useStore, type Role, type Staff, type StaffError } from '../store'
import { Confirm } from './Confirm'
import { ROLE_LABEL, formatStamp, initial } from './labels'
import { IcClose, IcPlus } from './icons'
import { RegionChips } from './RegionChips'
import { joinRegions, splitRegions } from '../regions'
import { Segmented } from './Segmented'
import { BUS, buLabel, type BuOrAny } from '../../supabase/functions/_shared/bu'

type Props = {
  store: ReturnType<typeof useStore>
  me: Staff
  toast: (t: string) => void
}

type Filter = 'all' | Role
type Editing = { mode: 'add' } | { mode: 'edit'; user: Staff } | null

const ROLES: Role[] = ['admin', 'manager']
const USERNAME_RE = /^[a-z0-9._-]{2,30}$/i

const STAFF_ERROR: Record<StaffError, string> = {
  signed_out: 'หมดเวลาเข้าสู่ระบบแล้ว ออกจากระบบแล้วเข้าใหม่อีกครั้ง',
  missing: 'ไม่พบบัญชีนี้แล้ว อาจถูกลบไปก่อนหน้านี้',
  exists: 'ชื่อผู้ใช้นี้มีอยู่แล้ว',
  last_admin: 'ต้องมีแอดมินอย่างน้อย 1 คน',
  self: 'ลบบัญชีที่กำลังใช้อยู่ไม่ได้',
  forbidden: 'เฉพาะแอดมินเท่านั้นที่จัดการผู้ใช้ได้',
  invalid: 'ข้อมูลไม่ครบหรือไม่ถูกต้อง',
  network: 'เชื่อมต่อระบบไม่ได้ ลองอีกครั้ง',
  failed: 'บันทึกไม่สำเร็จ ลองอีกครั้ง',
}

export function UsersPage({ store, me, toast }: Props) {
  const [filter, setFilter] = useState<Filter>('all')
  const [editing, setEditing] = useState<Editing>(null)
  const [deleting, setDeleting] = useState<Staff | null>(null)

  const list = [...store.staff].sort((a, b) => a.role.localeCompare(b.role) || a.createdAt - b.createdAt)
  const shown = list.filter((s) => filter === 'all' || s.role === filter)
  const admins = list.filter((s) => s.role === 'admin').length
  const count = (f: Filter) => (f === 'all' ? list.length : list.filter((s) => s.role === f).length)

  // why a row cannot be deleted, if it cannot
  const blockDelete = (s: Staff) =>
    s.username === me.username ? 'ลบบัญชีที่กำลังใช้อยู่ไม่ได้' : s.role === 'admin' && admins <= 1 ? 'ต้องมีแอดมินอย่างน้อย 1 คน' : null

  return (
    <section className="adm-page">
      <header className="adm-head">
        <div>
          <h1>จัดการผู้ใช้</h1>
        </div>
        <button className="adm-btn primary" onClick={() => setEditing({ mode: 'add' })}>
          <IcPlus width={18} height={18} />
          เพิ่มผู้ใช้
        </button>
      </header>

      <div className="adm-tools">
        <div className="adm-chips" role="radiogroup" aria-label="กรองบทบาท">
          {(['all', ...ROLES] as Filter[]).map((f) => (
            <button
              key={f}
              role="radio"
              aria-checked={filter === f}
              className={`adm-chip ${filter === f ? 'on' : ''}`}
              onClick={() => setFilter(f)}
            >
              {f === 'all' ? 'ทั้งหมด' : ROLE_LABEL[f]} <small>{count(f)}</small>
            </button>
          ))}
        </div>
      </div>

      <div className="adm-panel">
        {shown.length === 0 ? (
          <div className="adm-empty">
            <strong>ยังไม่มีผู้ใช้ในกลุ่มนี้</strong>
          </div>
        ) : (
          <table className="adm-table adm-users">
            <thead>
              <tr>
                <th>ชื่อ-สกุล</th>
                <th>ชื่อผู้ใช้</th>
                <th>บทบาท</th>
                <th>ภาค</th>
                <th>BU</th>
                <th>สร้างเมื่อ</th>
                <th>
                  <span className="sr-only">จัดการ</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((s) => {
                const blocked = blockDelete(s)
                return (
                  <tr key={s.username} className="static">
                    <td>
                      <span className="adm-cell-btn static">
                        <span className="adm-ava" aria-hidden>
                          {initial(s.name)}
                        </span>
                        <span className="adm-cell-text">
                          <strong>
                            {s.name}
                            {s.username === me.username && <em className="adm-you">คุณ</em>}
                          </strong>
                          {s.title && <small>{s.title}</small>}
                        </span>
                      </span>
                    </td>
                    <td className="adm-mono">{s.username}</td>
                    <td>
                      <span className={`adm-badge ${s.role === 'admin' ? 'role-admin' : 'r-pending'}`}>{ROLE_LABEL[s.role]}</span>
                    </td>
                    <td>{s.region || <span className="adm-dim">–</span>}</td>
                    <td>{buLabel(s.bu) || <span className="adm-dim">{s.role === 'manager' ? 'ทุก BU' : '–'}</span>}</td>
                    <td className="adm-dim">{formatStamp(s.createdAt)}</td>
                    <td className="adm-actions">
                      <button className="adm-link" onClick={() => setEditing({ mode: 'edit', user: s })}>
                        แก้ไข
                      </button>
                      <button
                        className="adm-link danger"
                        disabled={!!blocked}
                        title={blocked ?? undefined}
                        onClick={() => setDeleting(s)}
                      >
                        ลบ
                      </button>
                      {blocked && <small className="adm-hint">{blocked}</small>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      <StaffDrawer
        editing={editing}
        me={me}
        admins={admins}
        onClose={() => setEditing(null)}
        onSaved={(msg) => {
          setEditing(null)
          toast(msg)
        }}
      />

      <Confirm
        open={!!deleting}
        danger
        title={`ลบบัญชี ${deleting?.name ?? ''}?`}
        confirmLabel="ลบบัญชี"
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          const target = deleting
          setDeleting(null)
          if (!target) return
          void removeStaff(target.username).then((err) => toast(err ? STAFF_ERROR[err] : `ลบบัญชี ${target.name} แล้ว`))
        }}
      >
        บัญชี <strong>{deleting?.username}</strong> จะเข้าสู่ระบบไม่ได้อีก การลบย้อนกลับไม่ได้
      </Confirm>
    </section>
  )
}

function StaffDrawer({
  editing,
  me,
  admins,
  onClose,
  onSaved,
}: {
  editing: Editing
  me: Staff
  admins: number
  onClose: () => void
  onSaved: (msg: string) => void
}) {
  useEffect(() => {
    if (!editing) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [editing, onClose])

  return (
    <AnimatePresence>
      {editing && (
        <>
          <motion.div className="adm-scrim" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
          <motion.aside
            className="adm-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={editing.mode === 'add' ? 'เพิ่มผู้ใช้' : 'แก้ไขผู้ใช้'}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 36 }}
          >
            <StaffForm
              key={editing.mode === 'edit' ? editing.user.username : '+'}
              editing={editing}
              me={me}
              admins={admins}
              onClose={onClose}
              onSaved={onSaved}
            />
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}

function StaffForm({
  editing,
  me,
  admins,
  onClose,
  onSaved,
}: {
  editing: Exclude<Editing, null>
  me: Staff
  admins: number
  onClose: () => void
  onSaved: (msg: string) => void
}) {
  const orig = editing.mode === 'edit' ? editing.user : null
  const [name, setName] = useState(orig?.name ?? '')
  const [username, setUsername] = useState(orig?.username ?? '')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<Role>(orig?.role ?? 'manager')
  const [title, setTitle] = useState(orig?.title ?? '')
  const [regions, setRegions] = useState(splitRegions(orig?.region ?? ''))
  // a new interviewer has none until HR picks: guessing would let them see the other BU's candidates
  const [bu, setBu] = useState<BuOrAny | null>(orig?.role === 'manager' ? orig.bu : null)
  const [email, setEmail] = useState(orig?.email ?? '')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const first = useRef<HTMLInputElement>(null)

  useEffect(() => first.current?.focus(), [])

  // the last admin (or yourself) cannot be demoted, or nobody could manage users any more
  const lockRole = !!orig && orig.role === 'admin' && (orig.username === me.username || admins <= 1)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    if (!name.trim()) return setErr('กรุณากรอกชื่อ-สกุล')
    if (!orig) {
      if (!USERNAME_RE.test(username.trim())) return setErr('ชื่อผู้ใช้ต้องเป็นภาษาอังกฤษหรือตัวเลข 2–30 ตัว (ใช้ . _ - ได้)')
      if (findStaff(username)) return setErr('ชื่อผู้ใช้นี้มีอยู่แล้ว')
    }
    if ((!orig || password) && password.length < 5) return setErr('รหัสผ่านต้องมีอย่างน้อย 5 ตัวอักษร')
    if (role === 'manager' && bu === null) return setErr('กรุณาเลือก BU ของผู้สัมภาษณ์')
    const mail = email.trim().toLowerCase()
    if (mail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) return setErr('อีเมลไม่ถูกต้อง ลองตรวจสอบตัวสะกดอีกครั้ง')

    setBusy(true)
    const region = role === 'manager' ? joinRegions(regions) : ''
    const unit = (role === 'manager' && bu) || ''
    const problem = orig
      ? await updateStaff(orig.username, { name: name.trim(), role, title: title.trim(), region, bu: unit, email: mail || undefined, ...(password ? { password } : {}) })
      : await saveStaff({ username: username.trim().toLowerCase(), name: name.trim(), password, role, title: title.trim(), region, bu: unit, email: mail || undefined })
    setBusy(false)
    if (problem) return setErr(STAFF_ERROR[problem])
    onSaved(orig ? `บันทึกข้อมูล ${name.trim()} แล้ว` : `เพิ่มบัญชี ${name.trim()} แล้ว`)
  }

  const input = (label: string, value: string, set: (v: string) => void, extra: InputHTMLAttributes<HTMLInputElement> = {}, hint?: string) => (
    <label className="adm-input">
      <span>{label}</span>
      <input
        value={value}
        onChange={(e) => {
          set(e.target.value)
          setErr(null)
        }}
        {...extra}
      />
      {hint && <small className="adm-dim">{hint}</small>}
    </label>
  )

  return (
    <form className="adm-drawer-in" onSubmit={submit} noValidate>
      <header className="adm-drawer-head">
        <div>
          <h2>{orig ? `แก้ไข ${orig.name}` : 'เพิ่มผู้ใช้'}</h2>
          {orig && <span className="adm-dim adm-mono">{orig.username}</span>}
        </div>
        <button type="button" className="adm-icon" onClick={onClose} aria-label="ปิด">
          <IcClose width={18} height={18} />
        </button>
      </header>

      <div className="adm-form">
        <label className="adm-input">
          <span>ชื่อ-สกุล</span>
          <input
            ref={first}
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              setErr(null)
            }}
            autoComplete="off"
          />
        </label>
        {!orig &&
          input('ชื่อผู้ใช้ (Username)', username, setUsername, { autoComplete: 'off', autoCapitalize: 'none', spellCheck: false }, 'ใช้ล็อกอิน · เปลี่ยนภายหลังไม่ได้')}
        {input(
          orig ? 'รหัสผ่านใหม่' : 'รหัสผ่าน',
          password,
          setPassword,
          { type: 'password', autoComplete: 'new-password' },
          orig ? 'เว้นว่างไว้ถ้าไม่ต้องการเปลี่ยน · อย่างน้อย 5 ตัวอักษร' : 'อย่างน้อย 5 ตัวอักษร',
        )}

        <div className="adm-input">
          <span>บทบาท</span>
          <Segmented
            flush
            label="บทบาท"
            value={role}
            onChange={setRole}
            options={ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r], disabled: lockRole && r !== role }))}
          />
          {lockRole && (
            <small className="adm-dim">
              {orig?.username === me.username ? 'เปลี่ยนบทบาทของตัวเองไม่ได้' : 'ต้องมีแอดมินอย่างน้อย 1 คน'}
            </small>
          )}
        </div>

        {input('ตำแหน่ง', title, setTitle, { placeholder: role === 'manager' ? 'เช่น Area Sales Manager' : 'เช่น Talent Acquisition' })}
        {role === 'manager' && (
          <div className="adm-input">
            <span>ภาค</span>
            <RegionChips value={regions} onChange={(v) => { setRegions(v); setErr(null) }} />
            <small className="adm-dim">ถูกเพิ่มเข้าอีเวนต์ของภาคและ BU ที่เลือกให้อัตโนมัติ · เว้นว่างได้ ผู้สัมภาษณ์จะเลือกเองตอนเข้าระบบ</small>
          </div>
        )}
        {role === 'manager' && (
          <div className="adm-input">
            <span>BU</span>
            <Segmented
              flush
              label="BU"
              value={bu ?? 'none'}
              onChange={(v) => {
                if (v !== 'none') setBu(v)
                setErr(null)
              }}
              options={[...BUS.map((b) => ({ value: b.id as BuOrAny | 'none', label: b.label })), { value: '' as const, label: 'ทุก BU' }]}
            />
          </div>
        )}
        {input('อีเมล (Google)', email, setEmail, { type: 'email', autoComplete: 'off', placeholder: 'name@gmail.com' }, 'ใช้ส่งคำเชิญสัมภาษณ์เข้า Google Calendar เมื่อถูกเลือกเป็นผู้สัมภาษณ์ของภาค · เว้นว่างได้')}
      </div>

      {err && (
        <p className="adm-err" role="alert">
          {err}
        </p>
      )}

      <div className="adm-save">
        <button type="submit" className="btn-brand" disabled={busy}>
          {busy ? 'กำลังบันทึก' : orig ? 'บันทึก' : 'เพิ่มผู้ใช้'}
        </button>
        <button type="button" className="adm-link" onClick={onClose}>
          ยกเลิก
        </button>
      </div>
    </form>
  )
}
