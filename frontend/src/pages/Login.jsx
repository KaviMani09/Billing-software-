import { Link, useNavigate, useLocation } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout'
import TextInput from '../components/TextInput'
import PasswordInput from '../components/PasswordInput'
import { AtSign } from 'lucide-react'

// Google Icon SVG Component
const GoogleIcon = () => (
  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      fill="#4285F4"
    />
    <path
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      fill="#34A853"
    />
    <path
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      fill="#FBBC05"
    />
    <path
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      fill="#EA4335"
    />
  </svg>
)
import { useState, useEffect } from 'react'
import { useLanguage } from '../contexts/LanguageContext'
import { getStoredUserSession, getRememberMePreference, storeUserSession } from '../utils/auth'
import { apiRequest, ApiError } from '../utils/apiClient'

const USERNAME_REGEX = /^[A-Za-z0-9._@+-]+$/
const LOGOUT_FLAG_KEY = 'justLoggedOutUser'

const Login = () => {
  const { t } = useLanguage()
  const navigate = useNavigate()
  const location = useLocation()
  const redirectPath =
    typeof location.state?.from === 'string' && !location.state.from.startsWith('/admin/')
      ? location.state.from
      : '/dashboard'
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(() => {
    const storedPreference = getRememberMePreference()
    return storedPreference === null ? true : storedPreference
  })
  const [usernameError, setUsernameError] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [loginError, setLoginError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [logoutMessage, setLogoutMessage] = useState(false)

  useEffect(() => {
    if (getStoredUserSession()) {
      navigate(redirectPath, { replace: true })
      return
    }

    if (sessionStorage.getItem(LOGOUT_FLAG_KEY) === 'true') {
      setLogoutMessage(true)
      sessionStorage.removeItem(LOGOUT_FLAG_KEY)
    }
  }, [navigate, redirectPath])

  useEffect(() => {
    if (!logoutMessage) return
    const timer = setTimeout(() => setLogoutMessage(false), 5000)
    return () => clearTimeout(timer)
  }, [logoutMessage])

  const validateUsername = (username) => {
    if (!username.trim()) {
      return t('usernameRequired')
    }
    if (username.length < 3) {
      return 'Username must be at least 3 characters'
    }
    if (username.length > 32) {
      return 'Username must be 32 characters or fewer'
    }
    if (!USERNAME_REGEX.test(username)) {
      return 'Username can only contain letters, numbers, ., _, -, +, and @'
    }
    return ''
  }

  const validatePassword = (password) => {
    if (!password.trim()) {
      return t('passwordRequired')
    }
    return ''
  }

  const handleUsernameChange = (e) => {
    const value = e.target.value
    setUsername(value)
    setUsernameError('')
    setLoginError('')
  }

  const handlePasswordChange = (e) => {
    const value = e.target.value
    setPassword(value)
    setPasswordError('')
    setLoginError('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (isSubmitting) return
    
    // Reset previous errors
    setUsernameError('')
    setPasswordError('')
    setLoginError('')

    // Validate fields
    const usernameValidation = validateUsername(username)
    const passwordValidation = validatePassword(password)

    if (usernameValidation) {
      setUsernameError(usernameValidation)
    }

    if (passwordValidation) {
      setPasswordError(passwordValidation)
    }

    // If validation fails, stop here
    if (usernameValidation || passwordValidation) {
      return
    }

    try {
      setIsSubmitting(true)
      const data = await apiRequest('/login.php', {
        method: 'POST',
        body: {
          username: username.trim().toLowerCase(),
          password,
        },
      })

      const userPayload = data.user || {}
      storeUserSession(
        {
        username: userPayload.username || username.trim().toLowerCase(),
        name: userPayload.name || username.trim(),
          role: userPayload.role || 'User',
        },
        { rememberMe }
      )

      // Clear the justLoggedOut flag since user is logging in again
      sessionStorage.removeItem(LOGOUT_FLAG_KEY)
      
      // Use replace to remove login page from history
      navigate(redirectPath, { replace: true })
    } catch (error) {
      if (error instanceof ApiError) {
        const fieldErrors = error.payload?.errors
        if (fieldErrors?.username) setUsernameError(fieldErrors.username)
        if (fieldErrors?.password) setPasswordError(fieldErrors.password)
        setLoginError(error.message || t('invalidCredentials'))
      } else if (error instanceof TypeError && (error.message.includes('fetch') || error.message.includes('Failed to fetch'))) {
        setLoginError('Network error. Please make sure the backend server is running.')
      } else {
        setLoginError(error.message || 'Unexpected error. Please try again.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthLayout title={t('Staff Login')}>
      <form onSubmit={handleSubmit} className="w-full">
        <TextInput
          label={t('username')}
          type="text"
          placeholder={t('username')}
          value={username}
          onChange={handleUsernameChange}
          icon={<AtSign className="w-5 h-5" />}
          error={usernameError}
          dark={true}
        />

        <PasswordInput
          label={t('password')}
          placeholder={t('password')}
          value={password}
          onChange={handlePasswordChange}
          error={passwordError}
          dark={true}
        />

        {logoutMessage && (
          <div className="mb-4 p-3 bg-blue-500/20 backdrop-blur-sm border border-blue-400/30 rounded-lg">
            <p className="text-sm text-blue-200">You have been successfully logged out.</p>
          </div>
        )}

        {loginError && (
          <div className="mb-4 p-3 bg-red-500/20 backdrop-blur-sm border border-red-400/30 rounded-lg">
            <p className="text-sm text-red-200">{loginError}</p>
          </div>
        )}

        <div className="flex items-center justify-between mb-6">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="w-4 h-4 text-purple-500 bg-white/10 border-white/30 rounded focus:ring-purple-400/50 focus:ring-2"
            />
            <span className="text-sm text-white/90">{t('rememberMe')}</span>
          </label>
          <Link
            to="/forgot-password"
            className="text-sm text-purple-300 hover:text-purple-200 hover:underline transition-colors"
          >
            {t('forgotPassword')}
          </Link>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full bg-gradient-to-r from-purple-600 via-pink-500 to-purple-600 text-white py-3 rounded-lg font-semibold hover:from-purple-500 hover:via-pink-400 hover:to-purple-500 transition-all duration-300 mb-4 disabled:opacity-70 disabled:cursor-not-allowed shadow-lg shadow-[0_18px_38px_rgba(124,58,237,0.35)] hover:shadow-[0_22px_44px_rgba(124,58,237,0.45)] transform hover:scale-[1.02]"
        >
          {isSubmitting ? 'Signing In...' : t('logIn')}
        </button>

      

        {/* Google Login Button */}
        <button
          type="button"
          onClick={() => {
            // TODO: Implement Google OAuth login
            console.log('Google login clicked')
          }}
          className="w-full bg-white/10 backdrop-blur-sm border border-white/20 text-white py-3 rounded-lg font-semibold hover:bg-white/20 hover:border-white/30 transition-all duration-300 mb-6 shadow-lg shadow-[0_16px_32px_rgba(5,8,22,0.45)] hover:shadow-[0_20px_40px_rgba(255,255,255,0.2)] transform hover:scale-[1.02] flex items-center justify-center gap-3"
        >
          <GoogleIcon />
          <span>Sign in with Google</span>
        </button>

        <div className="text-center text-sm text-white/70">
          {t("Don't have an account?")}{' '}
          <Link to="/register" className="text-purple-300 font-semibold hover:text-purple-200 hover:underline transition-colors">
            {t('Create an Account')}
          </Link>
        </div>
      </form>
    </AuthLayout>
  )
}

export default Login

