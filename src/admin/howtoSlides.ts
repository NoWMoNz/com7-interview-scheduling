// The interviewer's guide (ต้นสังกัด), one step per slide. Used twice: the "วิธีใช้งาน" page of the HR area
// (HowToPage.tsx) and the 1920×1080 PNG cards (guide/staff.tsx). The screenshots, and the boxes the slides ring,
// come from guide/staff-shoot.mjs (public/howto-staff/*.webp, ./howto-shots.json): run it again after these pages change.

import type { Mood } from '../components/Illustration'
import shots from './howto-shots.json'

export type Box = { x: number; y: number; w: number; h: number }
export type ShotName = keyof typeof shots.marks
export type Side = 'left' | 'right' | 'below' | 'above' | 'below-left' | 'above-left' | 'below-right' | 'inside'
export type Ring = { mark: string; label: string; side?: Side }
export type Tip = { b: string; t?: string }

export type StaffSlide = {
  step: number
  title: string
  hl: string
  shot: ShotName
  /** the part the PNG card shows, in css px of the 1600×1000 screenshot */
  crop: Box
  /** the part the page zooms to; widened to the window's 16:10 */
  view: Box
  rings: Ring[]
  tips?: Tip[]
  /** what the HR area's helper (Mascot.tsx) says on this step, and how she looks while she says it */
  coach: string
  helper?: 'happy' | 'alert'
  /** she waves: the step is about her */
  wave?: boolean
  /** the mascot on the PNG card */
  mood: Mood
  say: string
}

export const SHOT_W = shots.width
export const SHOT_H = shots.height
export const shotMarks = (s: ShotName) => shots.marks[s] as Record<string, Box | null>

export const SITE = 'com7-interview-scheduling.vercel.app'
export const ADMIN_URL = `${SITE}/#/admin`

const FULL: Box = { x: 0, y: 0, w: 1600, h: 1000 }

export const STAFF_SLIDES: StaffSlide[] = [
  {
    step: 1,
    title: '',
    hl: 'เข้าสู่ระบบ',
    shot: 's01-login',
    crop: { x: 300, y: 80, w: 1000, h: 680 },
    view: { x: 320, y: 120, w: 960, h: 600 },
    rings: [
      { mark: 'fields', label: 'ชื่อผู้ใช้และรหัสผ่าน', side: 'left' },
      { mark: 'submit', label: 'กด "เข้าสู่ระบบ"', side: 'below' },
    ],
    mood: 'welcome',
    say: 'เริ่มตรงนี้เลย!',
    coach: 'เริ่มจากชื่อผู้ใช้กับรหัสผ่านที่ HR ให้มาเลยค่ะ',
  },
  {
    step: 2,
    title: 'กรอกอีเมล',
    hl: 'และเลือกภาค',
    shot: 's02-email',
    crop: { x: 330, y: 170, w: 940, h: 620 },
    view: { x: 320, y: 200, w: 960, h: 600 },
    rings: [
      { mark: 'input', label: 'อีเมล Google ของคุณ', side: 'left' },
      { mark: 'regions', label: 'ภาคที่สัมภาษณ์', side: 'left' },
      { mark: 'save', label: 'กด "บันทึก"', side: 'below' },
    ],
    mood: 'present',
    say: 'ใส่ครั้งเดียวพอ',
    coach: 'ใส่อีเมล Google แล้วเลือกภาคที่ดูแลด้วยนะคะ',
  },
  {
    step: 3,
    title: '',
    hl: 'ตารางสัมภาษณ์',
    shot: 's03-queue',
    crop: FULL,
    view: { x: 280, y: 92, w: 1320, h: 825 },
    rings: [
      { mark: 'calendar', label: 'ตัวเลขใต้วัน = จำนวนคิว', side: 'below' },
      { mark: 'live', label: 'คิวที่กำลังสัมภาษณ์', side: 'above-left' },
    ],
    mood: 'curious',
    say: 'ดูคิววันนี้กัน',
    coach: 'ตัวเลขใต้วันในปฏิทิน คือจำนวนคิวของวันนั้นค่ะ',
  },
  {
    step: 4,
    title: 'เข้าห้อง',
    hl: 'Google Meet',
    shot: 's04-status',
    crop: { x: 660, y: 360, w: 940, h: 620 },
    view: { x: 640, y: 400, w: 960, h: 600 },
    rings: [
      { mark: 'meet', label: 'กด "เข้าห้อง Meet"', side: 'below' },
      { mark: 'menu', label: 'เลือกสถานะ', side: 'above' },
    ],
    mood: 'excited',
    say: 'กดเข้าห้องได้เลย',
    coach: 'สัมภาษณ์เสร็จแล้ว อย่าลืมเปลี่ยนสถานะนะคะ',
    helper: 'alert',
  },
  {
    step: 5,
    title: '',
    hl: 'ข้อมูลผู้สมัคร',
    shot: 's05-drawer',
    crop: { x: 1110, y: 0, w: 490, h: 860 },
    view: { x: 736, y: 350, w: 864, h: 540 },
    rings: [
      { mark: 'group', label: 'กดหัวข้อเพื่อเปิดหรือพับ', side: 'above' },
      { mark: 'files', label: 'ดูหรือดาวน์โหลดใบสมัคร', side: 'below' },
    ],
    mood: 'present',
    say: 'ดูใบสมัครก่อนนะ',
    coach: 'อ่านใบสมัครก่อนเริ่ม จะคุยได้ลื่นขึ้นค่ะ',
  },
  {
    step: 6,
    title: 'บันทึก',
    hl: 'ผลพิจารณา',
    shot: 's06-decide',
    crop: { x: 1110, y: 430, w: 490, h: 520 },
    view: { x: 800, y: 450, w: 800, h: 500 },
    rings: [
      { mark: 'result', label: 'เลือกผล', side: 'above' },
      { mark: 'shopbox', label: 'ผ่าน: ใส่ ID ร้าน', side: 'inside' },
      { mark: 'save', label: 'กด "บันทึกผล"', side: 'left' },
    ],
    tips: [
      { b: 'เลือก "ผ่าน" หรือ "ไม่ผ่าน"', t: 'ต้องใส่เหตุผลทุกครั้ง ผู้สมัครจะไม่เห็นข้อความนี้' },
      { b: 'ผ่าน: ใส่ ID ร้านที่จะไปฝึกงาน', t: 'ชื่อร้านจะขึ้นใต้ช่องให้ตรวจว่าถูกร้าน' },
      { b: 'กด "บันทึกผล" ทุกครั้ง', t: 'ผู้สมัครจะเห็นผลเมื่อ HR ประกาศผลแล้วเท่านั้น' },
    ],
    mood: 'happy',
    say: 'อย่าลืมกดบันทึกนะ',
    coach: 'ถ้าผ่าน ต้องใส่ ID ร้านด้วยนะคะ แล้วกดบันทึกผล',
    helper: 'alert',
  },
]
