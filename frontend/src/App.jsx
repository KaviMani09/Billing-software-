import { BrowserRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom'
import { Suspense, useEffect } from 'react'
import ProtectedRoute from './components/ProtectedRoute'
import ProtectedAdminRoute from './components/ProtectedAdminRoute'
import FullScreenSpinner from './components/FullScreenSpinner'
import { publicRoutes, userRoutes, adminRoutes, customerRoutes, vendorRoutes } from './routes/routeConfig'
import {
  clearAdminSession,
  clearUserSession,
  emitSessionChange,
  getStoredAdminSession,
  getStoredUserSession,
} from './utils/auth'

const PROTECTED_PATHS = [...userRoutes, ...adminRoutes].map(({ path }) => path)
const PUBLIC_PATHS = publicRoutes.map(({ path }) => path)
const ACTIVE_SESSION_SENTINEL = 'activeSessionTab'

const getSessionStorage = () => {
  if (typeof window === 'undefined') return null
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

const matchesRoute = (pathname, routePath) => {
  if (routePath === '/') return pathname === '/'
  return pathname === routePath || pathname.startsWith(`${routePath}/`)
}

const renderRoutes = (routes) =>
  routes.map(({ path, Component }) => <Route key={path} path={path} element={<Component />} />)

const SessionLifecycleManager = () => {
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    if (typeof window === 'undefined') return
    const storage = getSessionStorage()
    if (!storage) return

    const syncSentinel = () => {
      const hasSession = Boolean(getStoredUserSession() || getStoredAdminSession())
      if (!hasSession) {
        storage.removeItem(ACTIVE_SESSION_SENTINEL)
        return
      }
      storage.setItem(ACTIVE_SESSION_SENTINEL, 'true')
    }

    syncSentinel()
    window.addEventListener('userSessionChanged', syncSentinel)
    window.addEventListener('storage', syncSentinel)

    return () => {
      window.removeEventListener('userSessionChanged', syncSentinel)
      window.removeEventListener('storage', syncSentinel)
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const storage = getSessionStorage()
    if (!storage) return

    const hasSession = Boolean(getStoredUserSession() || getStoredAdminSession())
    const hasActiveTabSentinel = Boolean(storage.getItem(ACTIVE_SESSION_SENTINEL))

    if (hasSession && !hasActiveTabSentinel) {
      clearUserSession()
      clearAdminSession()
      emitSessionChange()
      navigate('/', { replace: true })
      return
    }

    if (hasSession) return

    const onPublicPath = PUBLIC_PATHS.some((path) => matchesRoute(location.pathname, path))
    if (!onPublicPath) {
      const onProtectedPath = PROTECTED_PATHS.some((path) => matchesRoute(location.pathname, path))
      if (onProtectedPath || location.pathname !== '/') {
        navigate('/', { replace: true })
      }
    }
  }, [location.pathname, navigate])

  return null
}

function App() {
  return (
    <BrowserRouter>
      <SessionLifecycleManager />
      <Suspense fallback={<FullScreenSpinner />}>
      <Routes>
          {renderRoutes(publicRoutes)}

          <Route element={<ProtectedRoute />}>{renderRoutes(userRoutes)}</Route>

          <Route element={<ProtectedAdminRoute />}>{renderRoutes(adminRoutes)}</Route>

          {renderRoutes(customerRoutes)}
          {renderRoutes(vendorRoutes)}
      </Routes>
      </Suspense>
    </BrowserRouter>
  )
}

export default App

