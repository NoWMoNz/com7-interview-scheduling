// The slides of the how-to guide (วิธีใช้งาน, src/components/HowTo.tsx). The screenshots and the boxes they ring
// come from guide/shoot.mjs: run it again after the candidate pages change.

import type { Mood } from '../components/Illustration'
import shots from './shots.json'

export type Shot = keyof typeof shots
export type Box = { x: number; y: number; w: number; h: number }
export type Ring = { mark: string; label: string; side?: 'above' | 'below' | 'below-left' | 'above-left' }

export type Slide = {
  title: string
  /** the page headline while this slide is shown */
  head: { lines: string[]; tail: string; hl: string }
  mood: Mood
  say: string
  suit?: boolean
  shot: Shot
  /** where the phone screen starts on the screenshot (css px of a 390 px wide page) */
  top: number
  rings: Ring[]
  tips: { b: string; t?: string }[]
}

export const SLIDES: Slide[] = [
  {
    title: 'สมัครสมาชิก',
    head: { lines: ['ครั้งแรก เริ่มที่'], tail: '', hl: 'สมัครสมาชิก' },
    mood: 'welcome',
    say: 'เริ่มตรงนี้เลย!',
    shot: '02-register',
    top: 470,
    rings: [{ mark: 'next', label: 'กรอกครบแล้วกด "ถัดไป"', side: 'above' }],
    tips: [
      { b: 'ยังไม่มีบัญชี กด "สมัครสมาชิก"', t: 'ลิงก์อยู่ใต้ปุ่มเข้าสู่ระบบ ถ้ามีบัญชีแล้ว เข้าสู่ระบบได้เลย' },
      { b: 'ใช้อีเมลที่ใช้งานอยู่', t: 'คำเชิญสัมภาษณ์และขั้นตอนต่อไปจะส่งไปที่อีเมลนี้' },
      { b: 'ใส่เลขบัตรกับเบอร์โทรก่อน', t: 'ถ้าเคยยื่นใบสมัครฝึกงานไว้ ระบบจะเติมข้อมูลให้ เลขบัตรแก้ภายหลังไม่ได้' },
    ],
  },
  {
    title: 'กรอกใบสมัคร',
    head: { lines: ['กรอกใบสมัคร'], tail: 'ให้ครบ ', hl: '5 ส่วน' },
    mood: 'present',
    say: 'ทีละส่วนนะ',
    shot: '03-application',
    top: 430,
    rings: [{ mark: 'steps', label: 'ส่วนที่กำลังกรอก', side: 'below' }],
    tips: [
      { b: 'กรอกทีละส่วน แล้วกด "ถัดไป"', t: 'ครบส่วนที่ 5 แล้วกด "สมัครสมาชิก" ระบบจะพาไปเลือกภาคต่อทันที' },
      { b: 'ไม่มีเรซูเม่ก็สมัครได้', t: 'ถ้าไม่แนบ ระบบจะสร้างใบสมัครเป็น PDF จากข้อมูลที่กรอกให้' },
      { b: 'กรอกครั้งเดียว ใช้ได้ทุกภาค', t: 'แก้ไขภายหลังได้ที่ "การสมัครของฉัน"' },
    ],
  },
  {
    title: 'เลือกภาค',
    head: { lines: ['เลือกภาค'], tail: '', hl: 'ที่อยากฝึกงาน' },
    mood: 'browse',
    say: 'ดูบนการ์ดได้เลย',
    shot: '04-region',
    top: 540,
    rings: [{ mark: 'pick', label: 'แตะการ์ดภาคที่ต้องการ', side: 'below' }],
    tips: [
      { b: 'การ์ดแต่ละภาคบอกข้อมูลไว้ครบ', t: 'ช่วงวันสัมภาษณ์ วันปิดรับจอง และจำนวนคิวที่ยังว่าง' },
      { b: 'ถ้า HR กำหนดภาคให้คุณแล้ว', t: 'จะเลือกได้เฉพาะภาคนั้นภาคเดียว' },
    ],
  },
  {
    title: 'เลือกวัน',
    head: { lines: ['เลือกวันสัมภาษณ์'], tail: '', hl: 'จากปฏิทิน' },
    mood: 'curious',
    say: 'จุดเขียวคือว่างนะ',
    shot: '05-date',
    top: 640,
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
    mood: 'present',
    say: 'ขีดทับคือเต็มแล้ว',
    shot: '06-time',
    top: 745,
    rings: [{ mark: 'slot', label: 'แตะเวลาที่สะดวก', side: 'above' }],
    tips: [
      { b: 'เวลาที่มีเส้นขีดทับ', t: 'แปลว่าคิวเต็มแล้ว ให้เลือกเวลาอื่น' },
      { b: 'เลือกเวลาแล้วกด "ตรวจสอบการจอง"', t: 'ปุ่มอยู่ใต้รายการเวลา' },
    ],
  },
  {
    title: 'ยืนยันการจอง',
    head: { lines: ['ตรวจรายละเอียด'], tail: 'แล้ว', hl: 'ยืนยันการจอง' },
    mood: 'excited',
    say: 'ตรวจก่อนกดนะ',
    suit: true,
    shot: '07-confirm',
    top: 800,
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
    mood: 'happy',
    say: 'เข้าก่อนเวลานะ',
    suit: true,
    shot: '08-waiting',
    top: 540,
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
    mood: 'wave',
    say: 'โชคดีนะ!',
    shot: '10-result',
    top: 418,
    rings: [],
    tips: [
      { b: 'ผลจะขึ้นในหน้านี้เอง', t: 'ทันทีที่ HR ประกาศผลของภาคที่คุณสมัคร' },
      { b: 'ดูย้อนหลังได้ที่ "การสมัครของฉัน"', t: 'แตะชื่อของคุณที่มุมขวาบน เพื่อดูคิว ลิงก์ Meet ผลสัมภาษณ์ และแก้ไขใบสมัคร' },
    ],
  },
]
