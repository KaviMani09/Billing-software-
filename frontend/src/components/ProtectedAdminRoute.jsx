import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { getStoredAdminSession } from '../utils/auth'
import FullScreenSpinner from './FullScreenSpinner'

const ProtectedAdminRoute = () => {
  const location = useLocation()
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [isChecking, setIsChecking] = useState(true)

  useEffect(() => {
    if (typeof window === 'undefined') {
      setIsChecking(false)
      setIsAuthenticated(false)
      return
    }

    const refreshSessionState = () => {
      setIsAuthenticated(Boolean(getStoredAdminSession()))
    }

    refreshSessionState()
    setIsChecking(false)

    window.addEventListener('userSessionChanged', refreshSessionState)

    return () => {
      window.removeEventListener('userSessionChanged', refreshSessionState)
    }
  }, [])

  // Show loading state while checking (prevents flash of login page)
  if (isChecking) {
    return <FullScreenSpinner />
  }

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />
  }

  return <Outlet />
}

export default ProtectedAdminRoute

