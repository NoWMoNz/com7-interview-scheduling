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
  /** a number is "ขั้นที่ n"; text is shown as it is */
  step: number | string
  title: string
  hl: string
  lead: string
  shot: ShotName
  /** the part the PNG card shows, in css px of the 1600×1000 screenshot */
  crop: Box
  /** the part the page zooms to; widened to the window's 16:10 */
  view: Box
  rings: Ring[]
  tips: Tip[]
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
    lead: 'ใช้ชื่อผู้ใช้และรหัสผ่านที่ได้รับจาก HR',
    shot: 's01-login',
    crop: { x: 300, y: 80, w: 1000, h: 680 },
    view: { x: 320, y: 120, w: 960, h: 600 },
    rings: [
      { mark: 'fields', label: 'ชื่อผู้ใช้และรหัสผ่าน', side: 'left' },
      { mark: 'submit', label: 'กด "เข้าสู่ระบบ"', side: 'below' },
    ],
    tips: [
      { b: 'เข้าทางลิงก์ที่ลงท้ายด้วย /#/admin', t: 'ใช้คอมพิวเตอร์จะดูคิวและใบสมัครได้สะดวกที่สุด' },
      { b: 'เข้าจากหน้าผู้สมัครก็ได้', t: 'พิมพ์ชื่อผู้ใช้แทนอีเมล ระบบจะพาไปหน้าผู้สัมภาษณ์ให้เอง' },
      { b: 'ลืมรหัสผ่าน?', t: 'ติดต่อ HR ให้ตั้งรหัสผ่านใหม่ให้' },
    ],
    mood: 'welcome',
    say: 'เริ่มตรงนี้เลย!',
    coach: 'เริ่มจากชื่อผู้ใช้กับรหัสผ่านที่ HR ให้มาเลยค่ะ',
  },
  {
    step: 2,
    title: 'ใส่อีเมล',
    hl: 'รับนัดสัมภาษณ์',
    lead: 'เข้าระบบครั้งแรก จะมีหน้าต่างนี้ขึ้นมาให้กรอก',
    shot: 's02-email',
    crop: { x: 330, y: 170, w: 940, h: 620 },
    view: { x: 360, y: 200, w: 880, h: 550 },
    rings: [
      { mark: 'input', label: 'อีเมล Google ของคุณ', side: 'left' },
      { mark: 'save', label: 'กด "บันทึกอีเมล"', side: 'below' },
    ],
    tips: [
      { b: 'ใช้อีเมล Google ที่ใช้งานอยู่', t: 'คำเชิญพร้อมลิงก์ Meet จะเข้า Google Calendar ของอีเมลนี้' },
      { b: 'กรอกครั้งเดียวพอ', t: 'ครั้งต่อไปหน้าต่างนี้จะไม่ขึ้นอีก' },
      { b: 'กด "ไว้ทีหลัง" ได้', t: 'แต่จะยังไม่ได้รับคำเชิญ และหน้าต่างจะขึ้นอีกเมื่อเข้าระบบครั้งหน้า' },
    ],
    mood: 'present',
    say: 'ใส่ครั้งเดียวพอ',
    coach: 'ใส่อีเมล Google ไว้ จะได้ไม่พลาดนัดสัมภาษณ์นะคะ',
  },
  {
    step: 3,
    title: 'ดู',
    hl: 'ตารางสัมภาษณ์',
    lead: 'เลือกวันจากปฏิทิน คิวของวันนั้นจะเรียงตามเวลา',
    shot: 's03-queue',
    crop: FULL,
    view: FULL,
    rings: [
      { mark: 'calendar', label: 'ตัวเลขใต้วัน = จำนวนคิว', side: 'below' },
      { mark: 'live', label: 'คิวที่กำลังสัมภาษณ์', side: 'above-left' },
    ],
    tips: [
      { b: 'เห็นเฉพาะภาคที่ดูแล', t: 'HR เป็นผู้กำหนดภาคให้ ถ้ายังไม่เห็นคิว ติดต่อ HR' },
      { b: 'แถบสรุปด้านบน', t: 'บอกจำนวนคิวที่ยังไม่สัมภาษณ์ สัมภาษณ์แล้ว และไม่เข้าร่วม' },
      { b: 'ค้นหาชื่อหรือกรองสถานะได้', t: 'ข้อความที่ผู้สมัครฝากไว้จะขึ้นใต้ชื่อ' },
    ],
    mood: 'curious',
    say: 'ดูคิววันนี้กัน',
    coach: 'ตัวเลขใต้วันในปฏิทิน คือจำนวนคิวของวันนั้นค่ะ',
  },
  {
    step: 4,
    title: 'เข้าห้อง Meet',
    hl: 'แล้วอัปเดตสถานะ',
    lead: 'ถึงเวลาคิว กดเข้าห้องจากแถวของผู้สมัครได้เลย',
    shot: 's04-status',
    crop: { x: 660, y: 360, w: 940, h: 620 },
    view: { x: 640, y: 400, w: 960, h: 600 },
    rings: [
      { mark: 'meet', label: 'กด "เข้าห้อง Meet"', side: 'below' },
      { mark: 'menu', label: 'เลือกสถานะ', side: 'above' },
    ],
    tips: [
      { b: 'กด "เข้าห้อง Meet" ตามเวลาคิว', t: 'ปุ่มข้าง ๆ ใช้คัดลอกลิงก์ห้องได้' },
      { b: 'สัมภาษณ์เสร็จ เลือก "สัมภาษณ์แล้ว"', t: 'ถ้าผู้สมัครไม่เข้าห้อง เลือก "ไม่เข้าร่วม"' },
      { b: 'อัปเดตทุกคิว', t: 'HR ใช้สถานะนี้ติดตามว่าคิวไหนเสร็จแล้ว' },
    ],
    mood: 'excited',
    say: 'กดเข้าห้องได้เลย',
    coach: 'สัมภาษณ์เสร็จแล้ว อย่าลืมเปลี่ยนสถานะนะคะ',
    helper: 'alert',
  },
  {
    step: 5,
    title: 'ดู',
    hl: 'ข้อมูลผู้สมัคร',
    lead: 'กดที่ชื่อผู้สมัคร ข้อมูลทั้งหมดจะเปิดขึ้นทางขวา',
    shot: 's06-drawer',
    crop: { x: 1110, y: 0, w: 490, h: 860 },
    view: { x: 736, y: 350, w: 864, h: 540 },
    rings: [
      { mark: 'group', label: 'กดหัวข้อเพื่อเปิดหรือพับ', side: 'above' },
      { mark: 'files', label: 'ดูหรือดาวน์โหลดใบสมัคร', side: 'below' },
    ],
    tips: [
      { b: 'อ่านใบสมัครก่อนเริ่มสัมภาษณ์', t: 'มีภาคที่สมัคร จังหวัดที่สะดวก ข้อมูลส่วนตัว และการศึกษา' },
      { b: '"ดูใบสมัคร" หรือ "ดาวน์โหลด"', t: 'ถ้าผู้สมัครแนบเรซูเม่ไว้ จะดาวน์โหลดเรซูเม่ได้' },
      { b: 'ใต้ใบสมัครคือข้อมูลการสัมภาษณ์', t: 'วัน เวลา คิว และลิงก์ห้อง Meet' },
    ],
    mood: 'present',
    say: 'ดูใบสมัครก่อนนะ',
    coach: 'อ่านใบสมัครก่อนเริ่ม จะคุยได้ลื่นขึ้นค่ะ',
  },
  {
    step: 6,
    title: 'บันทึก',
    hl: 'ผลพิจารณา',
    lead: 'เลื่อนลงไปล่างสุดของหน้าข้อมูลผู้สมัคร',
    shot: 's07-decide',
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
  {
    step: 'ตัวช่วย',
    title: 'มี',
    hl: 'ผู้ช่วยเตือนให้',
    lead: 'ตัวการ์ตูนมุมขวาล่าง บอกสิ่งที่ควรทำต่อ',
    shot: 's05-helper',
    crop: { x: 660, y: 380, w: 940, h: 620 },
    view: { x: 640, y: 400, w: 960, h: 600 },
    rings: [{ mark: 'card', label: 'สิ่งที่ควรทำตอนนี้', side: 'left' }],
    tips: [
      { b: 'กดที่ตัวการ์ตูนเพื่อเปิด', t: 'ตัวเลขสีแดงคือจำนวนเรื่องที่รอคุณอยู่' },
      { b: 'บอกคิวถัดไป และงานที่ค้าง', t: 'เช่น คิวที่เลยเวลาแต่ยังไม่อัปเดตสถานะ หรือยังไม่บันทึกผล' },
      { b: 'กดปุ่มในการ์ด', t: 'ระบบจะพาไปที่คิวหรือรายชื่อนั้นให้ทันที' },
      { b: 'บังตรงไหน ลากไปวางที่อื่นได้', t: 'กดค้างที่ตัวการ์ตูนแล้วลากไปมุมไหนก็ได้ ระบบจะจำตำแหน่งไว้ให้' },
    ],
    mood: 'wave',
    say: 'มีอะไรจะเตือนนะ',
    coach: 'นี่ฉันเองค่ะ!',
    wave: true,
  },
  {
    step: 'เพิ่มเติม',
    title: 'ดู',
    hl: 'ผู้สมัครทั้งหมด',
    lead: 'เมนู "ผู้สมัคร" รวมทุกคนในภาคที่คุณดูแล',
    shot: 's08-candidates',
    crop: { x: 290, y: 24, w: 1310, h: 900 },
    view: { x: 280, y: 30, w: 1320, h: 825 },
    rings: [
      { mark: 'chips', label: 'กรองตามผลพิจารณา', side: 'below' },
      { mark: 'export', label: 'ดาวน์โหลดเป็นไฟล์', side: 'below-right' },
    ],
    tips: [
      { b: 'ค้นหาด้วยชื่อ อีเมล มหาวิทยาลัย หรือสาขา' },
      { b: 'กรองดูเฉพาะผล', t: 'รอพิจารณา ผ่าน หรือไม่ผ่าน' },
      { b: 'กด "Export ข้อมูล"', t: 'ได้ไฟล์ของรายชื่อที่กรองไว้ เปิดใน Excel ได้' },
    ],
    mood: 'browse',
    say: 'ดูได้ครบในหน้านี้',
    coach: 'ดูรายชื่อทุกคนในภาคได้ที่หน้านี้ค่ะ',
  },
]
