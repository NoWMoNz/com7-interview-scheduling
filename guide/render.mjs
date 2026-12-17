// Saves every page of a guide as PNG: guide/out/<guide>-01.png …
// Needs the dev server (npm run dev) and the screenshots (guide/shoot.mjs, guide/staff-shoot.mjs).
//
//   node guide/render.mjs          the student guide, 1080×1350
//   node guide/render.mjs staff    the ต้นสังกัด (interviewer) guide, 1920×1080

import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const guide = process.argv[2] === 'staff' ? 'staff' : 'student'
const size = guide === 'staff' ? { width: 1920, height: 1080 } : { width: 1080, height: 1350 }
const BASE = (process.env.APP_URL ?? 'http://localhost:5173/') + `guide/${guide}.html`
const OUT = fileURLToPath(new URL('./out/', import.meta.url))
mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: size, deviceScaleFactor: 1, reducedMotion: 'reduce' })
await page.goto(`${BASE}?page=1&look=headphones,clip`)
await page.waitForLoadState('networkidle')
const count = Number(await page.title())
const only = process.argv[3] ? Number(process.argv[3]) : 0
for (let i = 1; i <= count; i++) {
  if (only && i !== only) continue
  await page.goto(`${BASE}?page=${i}&look=headphones,clip`)
  await page.waitForLoadState('networkidle')
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(1500)
  const file = `${OUT}${guide}-${String(i).padStart(2, '0')}.png`
  await page.locator('.g-page').screenshot({ path: file })
  console.log(file)
}
await browser.close()
