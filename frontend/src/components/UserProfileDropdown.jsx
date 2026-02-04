import { useState, useRef, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { User, Settings, LogOut } from 'lucide-react'
import { useLanguage } from '../contexts/LanguageContext'
import {
  clearAdminSession,
  clearUserSession,
  emitSessionChange,
  getStoredAdminSession,
  getStoredUserSession,
} from '../utils/auth'

const LOGOUT_FLAGS = {
  user: 'justLoggedOutUser',
  admin: 'justLoggedOutAdmin',
}

const UserProfileDropdown = ({ userOverride = null, disableActions = false }) => {
    const { t } = useLanguage()
    const navigate = useNavigate()
    const location = useLocation()
    const [isOpen, setIsOpen] = useState(false)
    const [currentUser, setCurrentUser] = useState(null)
    const dropdownRef = useRef(null)

    // Determine if we're in an admin context based on the current route
    const isAdminContext = location.pathname.startsWith('/admin/')

    // Function to get user data from localStorage
    const getUserData = () => {
        if (userOverride) {
            return userOverride
        }

        const storedCurrentUser = getStoredUserSession()
        const storedCurrentAdmin = getStoredAdminSession()

        if (isAdminContext) {
            return storedCurrentAdmin || storedCurrentUser
        }

        return storedCurrentUser || storedCurrentAdmin
    }

    // Update user data on mount, when localStorage changes, or when route changes
    useEffect(() => {
        const updateUserData = () => {
            setCurrentUser(getUserData())
        }

        // Initial load
        updateUserData()

        // Listen for custom events so we stay in sync inside the same tab
        window.addEventListener('userSessionChanged', updateUserData)
        
        return () => {
            window.removeEventListener('userSessionChanged', updateUserData)
        }
    }, [userOverride, isAdminContext]) // Re-run when context changes

    const userName = currentUser?.name || 'User'
    const userEmail = currentUser?.username || 'user@example.com'

    // Get user's initial for avatar
    const getInitial = (name) => {
        if (!name) return 'U'
        const parts = name.trim().split(' ')
        if (parts.length > 1) {
            return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
        }
        return name[0].toUpperCase()
    }

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsOpen(false)
            }
        }

        document.addEventListener('mousedown', handleClickOutside)
        return () => document.removeEventListener('mousedown', handleClickOutside)
    }, [])

    const handleLogout = () => {
        setIsOpen(false)
        
        // Determine logout type based on current route context
        // Admin routes (/admin/*) → Admin logout
        // User routes (/dashboard, /customers, etc.) → User logout
        const isAdminLogout = isAdminContext
        
        // Clear only the appropriate session type
        if (isAdminLogout) {
            clearAdminSession()
        } else {
            clearUserSession()
        }
        
        // Set a flag to indicate logout just happened (for showing logout message on login page)
        sessionStorage.setItem(isAdminLogout ? LOGOUT_FLAGS.admin : LOGOUT_FLAGS.user, 'true')
        
        emitSessionChange()
        
        // Navigate to appropriate login page based on context
        const loginPath = isAdminLogout ? '/admin/login' : '/login'
        
        navigate(loginPath, { replace: true })
    }

    const handleProfileSettings = () => {
        setIsOpen(false)
        // Navigate to profile settings page (you can create this later)
        // navigate('/profile-settings')
    }

    const handleAppSettings = () => {
        setIsOpen(false)
        navigate('/settings')
    }

    return (
        <div className="relative" ref={dropdownRef}>
            <button
                onClick={() => {
                    if (disableActions) return
                    setIsOpen(!isOpen)
                }}
                className={`flex items-center px-2 py-2 ${disableActions ? 'cursor-default' : ''}`}
            >
                <div className="w-10 h-10 rounded-full bg-primary text-white flex items-center justify-center font-semibold text-sm shadow-sm">
                    {getInitial(userName)}
                </div>
            </button>

            {isOpen && !disableActions && (
                <div className="absolute right-0 mt-2 w-64 bg-gradient-to-br from-[#05030c] via-[#0f0a1e] to-[#05030c] rounded-lg shadow-xl py-2 z-50">
                    {/* User Info Section */}
                    <div className="px-4 py-3">
                        <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-full bg-primary text-white flex items-center justify-center font-semibold text-base shadow-md flex-shrink-0">
                                {getInitial(userName)}
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="text-sm font-semibold text-white truncate">
                                    {userName}
                                </p>
                                <p className="text-xs text-white truncate">
                                    @{userEmail}
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Menu Items */}
                    <div className="py-1">
                        <button
                            onClick={handleProfileSettings}
                            className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 transition-colors duration-150"
                        >
                            <User className="w-4 h-4 text-white" />
                            <span>{t('profileSettings')}</span>
                        </button>

                        <button
                            onClick={handleAppSettings}
                            className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 transition-colors duration-150"
                        >
                            <Settings className="w-4 h-4 text-white" />
                            <span>{t('appSettings')}</span>
                        </button>

                        <div className="my-1"></div>

                        <button
                            onClick={handleLogout}
                            className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors duration-150"
                        >
                            <LogOut className="w-4 h-4" />
                            <span>{t('logout')}</span>
                        </button>
                    </div>
                </div>
            )}
        </div>
    )
}

export default UserProfileDropdown

