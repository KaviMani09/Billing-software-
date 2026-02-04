import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { getStoredUserSession } from '../utils/auth'
import FullScreenSpinner from './FullScreenSpinner'

const ProtectedRoute = () => {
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
      setIsAuthenticated(Boolean(getStoredUserSession()))
    }

    refreshSessionState()
    setIsChecking(false)

    window.addEventListener('userSessionChanged', refreshSessionState)

    return () => {
      window.removeEventListener('userSessionChanged', refreshSessionState)
    }
  }, [])

  if (isChecking) {
    return <FullScreenSpinner />
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  return <Outlet />
}

export default ProtectedRoute


