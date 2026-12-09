import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'framer-motion'
import '@fontsource/prompt/300.css'
import '@fontsource/prompt/400.css'
import '@fontsource/prompt/500.css'
import '@fontsource/prompt/600.css'
import '@fontsource/ibm-plex-sans-thai/300.css'
import '@fontsource/ibm-plex-sans-thai/400.css'
import '@fontsource/ibm-plex-sans-thai/500.css'
import './index.css'
import { Root } from './Root.tsx'
import { initStore } from './store.ts'

const render = () =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <MotionConfig reducedMotion="user">
        <Root />
      </MotionConfig>
    </StrictMode>,
  )

// paint once the first data is in, so screens don't open empty; a slow network still gets the page after 2.5s
let painted = false
const paint = () => {
  if (painted) return
  painted = true
  render()
}
// on the HR page, fetch its screens while the data loads instead of after
if (window.location.hash.startsWith('#/admin')) void import('./admin/AdminApp')

initStore().then(paint, (e) => {
  console.error(e)
  paint()
})
window.setTimeout(paint, 2500)
