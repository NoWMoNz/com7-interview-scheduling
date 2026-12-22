// Walks the candidate flow on the running dev server (npm run dev, :5173) at phone size, with Supabase mocked
// (guide/mock.mjs), and saves a full-page screenshot of each step plus where its key parts sit on the page.
// Output: guide/shots/<name>.png (for the PNG cards), public/howto/<name>.webp (for the in-site guide, needs ffmpeg
// on PATH) and src/guide/shots.json (page heights and the boxes the guides ring)
//
//   node guide/shoot.mjs

import { chromium } from 'playwright'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { DEMO, installMock, makeMock } from './mock.mjs'

const env = readFileSync(new URL('../.env', import.meta.url), 'utf8')
const SUPA = /VITE_SUPABASE_URL=(\S+)/.exec(env)[1].replace(/\/$/, '')
// one fixed look for the mascot (no seasonal hat), so every page of the guide matches whatever the date
const APP = (process.env.APP_URL ?? 'http://localhost:5173/') + '?look=headphones,clip'
const OUT = new URL('./shots/', import.meta.url)
mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch()
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  locale: 'th-TH',
  reducedMotion: 'reduce',
})
const page = await ctx.newPage()
const s = makeMock()
await installMock(page, SUPA, s)

const boxes = {}
const settle = (ms = 1200) => page.waitForTimeout(ms)
const box = async (locator) => {
  const b = await locator.first().boundingBox()
  const y = await page.evaluate(() => window.scrollY)
  return b && { x: Math.round(b.x), y: Math.round(b.y + y), w: Math.round(b.width), h: Math.round(b.height) }
}
/** full-page shot; marks = named locators whose boxes the guide rings */
async function shot(name, card, marks = {}) {
  await page.addStyleTag({ content: '.toasts{display:none!important}' }) // toasts would cover what the guide points at
  await page.evaluate(() => window.scrollTo(0, 0))
  await settle(400)
  const entry = { card: await box(card), marks: {} }
  for (const [k, loc] of Object.entries(marks)) entry.marks[k] = await box(loc)
  entry.height = await page.evaluate(() => document.documentElement.scrollHeight)
  boxes[name] = entry
  await page.screenshot({ path: fileURLToPath(new URL(`${name}.png`, OUT)), fullPage: true })
  console.log('shot', name)
}

const card = page.locator('.card').first()

// 1 · sign-in page
await page.goto(APP)
await settle(3200)
await shot('01-login', card, { register: page.getByRole('button', { name: 'สมัครสมาชิก' }), login: page.locator('button[type=submit]') })

// 2 · new account
await page.getByRole('button', { name: 'สมัครสมาชิก' }).click()
await settle()
const fields = page.locator('form.register .field input')
// ID and phone first: the sheet then fills name and email
await fields.nth(0).fill('1103701234567')
await fields.nth(1).fill('081-234-5678')
await page.locator('.reg-lookup.found').waitFor()
await fields.nth(4).fill(DEMO.password)
await fields.nth(5).fill(DEMO.password)
await settle(500)
await shot('02-register', card, { next: page.locator('form.register button[type=submit]') })

// 3 · the application form (5 parts)
await page.locator('form.register button[type=submit]').click()
await settle(2000)
await shot('03-application', card, { steps: page.locator('.app-steps'), head: page.locator('.app-head') })

// sign in as a candidate who already filled the application
s.application = {
  email: DEMO.email,
  fullname: DEMO.name,
  phone: DEMO.phone,
  institution: DEMO.university,
  major: DEMO.major,
}
await page.goto(APP)
await settle(3000)
await page.locator('form.login input').nth(0).fill(DEMO.email)
await page.locator('form.login input').nth(1).fill(DEMO.password)
await page.locator('form.login button[type=submit]').click()
await settle(2500)

// 4 · pick a region
await shot('04-region', card, { pick: page.locator('.evcard').first() })

// 5 · pick a day
await page.locator('.evcard').first().click()
await settle(1500)
const day = page.locator('.day.open').nth(2)
await day.click()
await settle(800)
await shot('05-date', card, { day: page.locator('.day.picked'), next: page.locator('.datestep .btn-brand') })

// 6 · pick a queue
await page.locator('.datestep .btn-brand').click()
await settle(1500)
await page.locator('.slot:not(.taken)').nth(1).click()
await settle(800)
await shot('06-time', card, { slot: page.locator('.slot.picked, .slot[aria-pressed=true]'), next: page.locator('.timestep .btn-brand') })

// 7 · confirm
await page.locator('.timestep .btn-brand').click()
await settle(1500)
await shot('07-confirm', card, { ticket: page.locator('.ticket'), confirm: page.locator('.confirmstep .btn-brand') })

// 8 · waiting room with the Meet link
await page.locator('.confirmstep .btn-brand').click()
await settle(6000) // let the "booked" toast leave: it sits over the Meet link
await shot('08-waiting', card, { meet: page.locator('.meet'), cancel: page.getByRole('button', { name: /ยกเลิกคิว/ }) })

// 9 · menu: my application, regions, FAQ
await page.locator('.user-chip, .menu-btn').filter({ visible: true }).first().click()
await settle(900)
await shot('09-menu', page.locator('.pop'), { pop: page.locator('.pop') })
await page.keyboard.press('Escape')
await page.mouse.click(10, 700)
await settle(600)

// 10 · results announced (pass)
s.review = { result: 'pass', reason: '', reviewed_at: new Date().toISOString(), store_id: null, stores: null }
for (const e of s.events) e.announce_at = new Date(Date.now() - 3600e3).toISOString()
await page.reload()
await settle(4500)
await shot('10-result', page.locator('.resultstep'), { result: page.locator('.resultstep') })

await browser.close()

const SITE_DIR = new URL('../public/howto/', import.meta.url)
const DATA_DIR = new URL('../src/guide/', import.meta.url)
mkdirSync(SITE_DIR, { recursive: true })
mkdirSync(DATA_DIR, { recursive: true })
writeFileSync(new URL('shots.json', DATA_DIR), JSON.stringify(boxes, null, 2) + '\n')
for (const name of Object.keys(boxes)) {
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', fileURLToPath(new URL(`${name}.png`, OUT)),
    '-c:v', 'libwebp', '-quality', '78', fileURLToPath(new URL(`${name}.webp`, SITE_DIR))])
}
console.log('webp + shots.json written')
