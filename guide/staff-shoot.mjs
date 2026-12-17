// Walks the interviewer's side of the HR area (/#/admin) on the running dev server (npm run dev, :5173) at laptop
// size, with Supabase mocked (guide/staff-mock.mjs), and saves a screenshot of each step plus where its key parts sit.
// Output: guide/shots-staff/<name>.png, public/howto-staff/<name>.webp (needs ffmpeg on PATH) and src/admin/howto-shots.json
// (the boxes the guide rings, in css px of a 1600×1000 screen)
//
//   node guide/staff-shoot.mjs

import { chromium } from 'playwright'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { MANAGER, installStaffMock, makeStaffMock } from './staff-mock.mjs'

const env = readFileSync(new URL('../.env', import.meta.url), 'utf8')
const SUPA = /VITE_SUPABASE_URL=(\S+)/.exec(env)[1].replace(/\/$/, '')
const APP = (process.env.APP_URL ?? 'http://localhost:5173/') + '?look=headphones,clip#/admin'
const OUT = new URL('./shots-staff/', import.meta.url)
mkdirSync(OUT, { recursive: true })

const W = 1600
const H = 1000
const now = new Date()
const day = new Date(now.getFullYear(), now.getMonth(), now.getDate())

const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, locale: 'th-TH', reducedMotion: 'reduce' })
const page = await ctx.newPage()
// 10:40 on the interview day: two done, one in the room now, the rest later
await page.clock.setFixedTime(new Date(day.getFullYear(), day.getMonth(), day.getDate(), 10, 40))
const s = makeStaffMock(day)
await installStaffMock(page, SUPA, s)

const marksOut = {}
const settle = (ms = 900) => page.waitForTimeout(ms)
const box = async (loc) => {
  const b = await loc.first().boundingBox({ timeout: 2000 }).catch(() => null)
  return b && { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }
}
async function shot(name, marks = {}) {
  await page.addStyleTag({ content: '.toasts{display:none!important}' })
  await settle(500)
  const m = {}
  for (const [k, loc] of Object.entries(marks)) m[k] = await box(loc)
  marksOut[name] = m
  await page.screenshot({ path: fileURLToPath(new URL(`${name}.png`, OUT)) })
  console.log('shot', name, Object.entries(m).filter(([, v]) => !v).map(([k]) => `missing ${k}`).join(' '))
}

// 1 · sign in
await page.goto(APP)
await settle(2500)
await page.locator('.adm-login input[type=text]').fill(MANAGER.username)
await page.locator('.adm-login input[type=password]').fill(MANAGER.password)
await shot('s01-login', {
  fields: page.locator('.adm-login .fields'),
  submit: page.locator('.adm-login button[type=submit]'),
})

// 2 · first sign-in asks for a Google email
await page.locator('.adm-login button[type=submit]').click()
await settle(2500)
await page.locator('.adm-modal input[type=email]').fill('somsak.demo@gmail.com')
await shot('s02-email', {
  input: page.locator('.adm-modal .adm-input'),
  save: page.locator('.adm-modal button[type=submit]'),
  later: page.locator('.adm-modal button[type=button]'),
})
await page.locator('.adm-modal button[type=submit]').click()
await settle(1500)
// move the mouse off everything so no hover state is caught
await page.mouse.move(5, 5)

// 3 · the queue of the day
const live = page.locator('.adm-q.live')
await shot('s03-queue', {
  calendar: page.locator('.adm-split-side'),
  board: page.locator('.adm-board'),
  list: page.locator('.adm-queue'),
  nav: page.locator('.adm-nav'),
  live: live,
  meet: live.locator('.adm-meet'),
  copy: live.locator('.adm-icon'),
  status: live.locator('.adm-select'),
  who: live.locator('.adm-q-who'),
  helper: page.locator('.mascot-hit'),
})

// 4 · the status menu open on the row in the room now
await live.locator('.adm-select button').first().click()
await settle(600)
await shot('s04-status', {
  status: live.locator('.adm-select'),
  menu: page.locator('[role=listbox]'),
  meet: live.locator('.adm-meet'),
})
await page.keyboard.press('Escape')
await settle(400)

// 5 · the helper's summary
await page.locator('.mascot-hit').click()
await settle(900)
await shot('s05-helper', { card: page.locator('.mascot-card'), go: page.locator('.mascot-go') })
await page.keyboard.press('Escape')
await page.mouse.click(700, 120)
await settle(600)

// 6 · a candidate's details
await live.locator('.adm-q-who').click()
await settle(1200)
const drawer = page.locator('.adm-drawer')
await shot('s06-drawer', {
  drawer,
  app: drawer.locator('.adm-sec').nth(2),
  files: drawer.locator('.adm-sec').nth(2).locator('.adm-save'),
  group: drawer.locator('.adm-app-group').first(),
  buttons: drawer.locator('.adm-sec').nth(2).locator('.adm-save .adm-btn'),
  interview: drawer.locator('.adm-sec').nth(3),
})

// 7 · the decision: pass, the shop ID, the reason, save
await drawer.getByRole('radio', { name: 'ผ่าน', exact: true }).click()
await settle(500)
await drawer.locator('.adm-shopbox input').fill('101')
await settle(1200)
await drawer.locator('.adm-reason textarea').fill('สื่อสารดี กล้าคิดกล้าพูด มีประสบการณ์ขายหน้าร้าน')
await drawer.locator('.adm-sec').nth(4).scrollIntoViewIfNeeded()
await drawer.locator('.adm-drawer-in').evaluate((el) => el.scrollTo(0, el.scrollHeight))
await page.locator('.adm-drawer').evaluate((el) => el.scrollTo(0, el.scrollHeight))
await settle(600)
const decide = drawer.locator('.adm-sec').nth(4)
await shot('s07-decide', {
  result: decide.locator('[role=radiogroup]'),
  shop: decide.locator('.adm-shop'),
  shopbox: decide.locator('.adm-shopbox'),
  reason: decide.locator('.adm-reason'),
  hint: decide.locator('.adm-hint'),
  save: decide.locator('.btn-brand'),
})
await drawer.locator('.btn-brand').last().click()
await settle(600)
await page.keyboard.press('Escape')
await settle(800)

// 8 · every candidate of the region
await page.locator('.adm-nav-btn', { hasText: 'ผู้สมัคร' }).click()
await settle(1200)
await page.mouse.move(5, 5)
await shot('s08-candidates', {
  nav: page.locator('.adm-nav-btn', { hasText: 'ผู้สมัคร' }),
  tools: page.locator('.adm-tools'),
  chips: page.locator('.adm-chips'),
  table: page.locator('.adm-panel').first(),
  export: page.locator('.adm-head .adm-btn'),
})

writeFileSync(new URL('../src/admin/howto-shots.json', import.meta.url), JSON.stringify({ width: W, height: H, marks: marksOut }, null, 2) + '\n')
// the page in the HR area shows them as WebP (1.5× the screen), the PNG cards too
const WEB = new URL('../public/howto-staff/', import.meta.url)
mkdirSync(WEB, { recursive: true })
for (const name of Object.keys(marksOut)) {
  const src = fileURLToPath(new URL(`${name}.png`, OUT))
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', src, '-vf', 'scale=2400:-1', '-c:v', 'libwebp', '-quality', '80', fileURLToPath(new URL(`${name}.webp`, WEB))])
}
await browser.close()
