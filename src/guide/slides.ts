// The slides of the how-to guide (วิธีใช้งาน, src/components/HowTo.tsx). The screenshots and the boxes they ring
// come from guide/shoot.mjs: run it again after the candidate pages change.

import shots from './shots.json'

export type Shot = keyof typeof shots
export type Box = { x: number; y: number; w: number; h: number }
export type Ring = { mark: string; label: string; side?: 'above' | 'below' | 'below-left' | 'above-left' }

export type Slide = {
  title: string
  /** the page headline while this slide is shown */
  head: { lines: string[]; tail: string; hl: string }
  shot: Shot
  /** where the phone screen starts on the screenshot (css px of a 390 px wide page) */
  top: number
  rings: Ring[]
  tips: { b: string; t?: string }[]
}

export const SLIDES: Slide[] = [
  {
    title: 'เช็คผลสัมภาษณ์',
    head: { lines: ['ครั้งแรก เริ่มที่'], tail: '', hl: 'เช็คผลสัมภาษณ์' },
    shot: '01-login',
    top: 311,
    rings: [
      { mark: 'fields', label: 'กรอกเลขบัตรและเบอร์โทร', side: 'above' },
      { mark: 'login', label: 'กด "ผลสัมภาษณ์"', side: 'below' },
    ],
    tips: [
      { b: 'กรอกเลขบัตรและเบอร์โทร', t: 'ใช้เลขบัตรประชาชนและเบอร์โทรเดียวกับในใบสมัครฝึกงาน' },
      { b: 'ระบบจะแจ้งผลสัมภาษณ์ HR รอบที่ 1', t: 'ผ่านแล้วจึงจะกรอกใบสมัครและจองคิวได้' },
      { b: 'ตรวจใบสมัครให้ครบ', t: 'กรอกเฉพาะส่วนที่ยังขาด และเช็คอีเมลที่จะรับคำเชิญ Google Meet ให้ถูกต้อง' },
    ],
  },
  {
    title: 'เลือกภาค',
    head: { lines: ['เลือกภาค'], tail: '', hl: 'ที่อยากฝึกงาน' },
    shot: '04-region',
    top: 491,
    rings: [{ mark: 'pick', label: 'แตะการ์ดภาคที่ต้องการ', side: 'below' }],
    tips: [
      { b: 'การ์ดแต่ละภาคบอกข้อมูลไว้ครบ', t: 'ช่วงวันสัมภาษณ์ วันปิดรับจอง และจำนวนคิวที่ยังว่าง' },
      { b: 'ถ้า HR กำหนดภาคและ BU ให้คุณแล้ว', t: 'จะเลือกได้เฉพาะภาคและ BU นั้น' },
    ],
  },
  {
    title: 'เลือกวัน',
    head: { lines: ['เลือกวันสัมภาษณ์'], tail: '', hl: 'จากปฏิทิน' },
    shot: '05-date',
    top: 591,
    rings: [
      { mark: 'day', label: 'แตะวันที่สะดวก', side: 'above' },
      { mark: 'next', label: 'กด "เลือกเวลา"', side: 'below-left' },
    ],
    tips: [
      { b: 'วันที่มีจุดสีเขียว', t: 'แปลว่ายังมีคิวว่าง เลือกได้เลย' },
      { b: 'จองได้ตั้งแต่พรุ่งนี้เป็นต้นไป', t: 'วันนี้และวันที่ผ่านไปแล้วจะกดไม่ได้' },
    ],
  },
  {
    title: 'เลือกเวลา',
    head: { lines: ['เลือกเวลา'], tail: '', hl: 'ที่สะดวก' },
    shot: '06-time',
    top: 696,
    rings: [{ mark: 'slot', label: 'แตะเวลาที่สะดวก', side: 'above' }],
    tips: [
      { b: 'เวลาที่มีเส้นขีดทับ', t: 'แปลว่าคิวเต็มแล้ว ให้เลือกเวลาอื่น' },
      { b: 'เลือกเวลาแล้วกด "ตรวจสอบการจอง"', t: 'ปุ่มอยู่ใต้รายการเวลา' },
    ],
  },
  {
    title: 'ยืนยันการจอง',
    head: { lines: ['ตรวจรายละเอียด'], tail: 'แล้ว', hl: 'ยืนยันการจอง' },
    shot: '07-confirm',
    top: 789,
    rings: [
      { mark: 'ticket', label: 'ตรวจภาค วัน และเวลา', side: 'above' },
      { mark: 'confirm', label: 'กด "ยืนยันการจอง"', side: 'above' },
    ],
    tips: [
      { b: 'ตรวจภาค วัน และเวลาให้ถูกต้อง', t: 'ถ้ายังไม่ใช่ กด "เปลี่ยนเวลา" เพื่อกลับไปเลือกใหม่' },
      { b: '"คิวของคุณ" เช่น A03', t: 'คือหมายเลขคิวของคุณในวันนั้น' },
      { b: 'มีอะไรอยากแจ้ง HR?', t: 'พิมพ์ไว้ในช่อง "ข้อความถึง HR" ได้ (ไม่บังคับ)' },
    ],
  },
  {
    title: 'วันสัมภาษณ์',
    head: { lines: ['วันสัมภาษณ์'], tail: 'เข้าห้อง', hl: 'Google Meet' },
    shot: '08-waiting',
    top: 491,
    rings: [
      { mark: 'meet', label: 'ลิงก์ห้องสัมภาษณ์', side: 'below' },
      { mark: 'cancel', label: 'อยากเปลี่ยนวันหรือเวลา', side: 'above-left' },
    ],
    tips: [
      { b: 'ลิงก์ห้องสัมภาษณ์อยู่ในหน้านี้', t: 'คำเชิญจะส่งไปที่อีเมลของคุณด้วย กด "เพิ่มลงปฏิทิน" กันลืมได้' },
      { b: 'ทดสอบกล้องและไมค์ก่อนเริ่ม', t: 'ล่วงหน้า 15 นาที และเตรียมผลงานให้พร้อมแชร์หน้าจอ' },
      { b: 'อยากเปลี่ยนวันหรือเวลา?', t: 'กด "ยกเลิกคิว" แล้วจองใหม่ ทำได้จนถึง 24 ชั่วโมงก่อนสัมภาษณ์' },
    ],
  },
  {
    title: 'ดูผลสัมภาษณ์',
    head: { lines: ['หลังสัมภาษณ์'], tail: '', hl: 'รอดูผลที่นี่' },
    shot: '10-result',
    top: 204,
    rings: [],
    tips: [
      { b: 'ผลจะขึ้นในหน้านี้เอง', t: 'ทันทีที่ HR ประกาศผลของภาคที่คุณสมัคร' },
      { b: 'ดูย้อนหลังได้ที่ "การสมัครของฉัน"', t: 'แตะชื่อของคุณที่มุมขวาบน เพื่อดูคิว ลิงก์ Meet ผลสัมภาษณ์ และแก้ไขใบสมัคร' },
    ],
  },
]
