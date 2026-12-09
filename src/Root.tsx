import { Suspense, lazy, useEffect, useState } from 'react'
import App from './App'

// HR's screens are a separate download: candidates never load them
const loadAdmin = () => import('./admin/AdminApp')
const AdminApp = lazy(() => loadAdmin().then((m) => ({ default: m.AdminApp })))

const isAdmin = () => window.location.hash.startsWith('#/admin')

/** two entry points, no router: "/" is the candidate flow, "/#/admin" is HR */
export function Root() {
  const [admin, setAdmin] = useState(isAdmin)
  useEffect(() => {
    const onHash = () => setAdmin(isAdmin())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  return admin ? (
    <Suspense fallback={null}>
      <AdminApp />
    </Suspense>
  ) : (
    <App />
  )
}
