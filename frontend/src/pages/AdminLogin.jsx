import { useState, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import TextInput from '../components/TextInput'
import PasswordInput from '../components/PasswordInput'
import UserProfileDropdown from '../components/UserProfileDropdown'
import { AtSign, ShieldCheck, CheckCircle2, Home } from 'lucide-react'
import { useLanguage } from '../contexts/LanguageContext'
import { isAdminAuthenticated, storeAdminSession } from '../utils/auth'
import { apiRequest, ApiError } from '../utils/apiClient'
const USERNAME_REGEX = /^[A-Za-z0-9._@+-]+$/

const LOGOUT_FLAG_KEY = 'justLoggedOutAdmin'
const ADMIN_PROFILE = {
  name: 'Cognivio',
  username: 'admin@cognivio.in',
  role: 'System Administrator',
  
  region: 'Global Operations',
  avatar: 'https://i.pravatar.cc/200?img=60',
  responsibilities: [
    'Administrator Access — Please log in to continue',
    'Sign in to manage system operations and settings',
    'Enter your admin credentials to access the control pane',
    'Secure Admin Portal — Authorized users only',
    'Welcome Administrator — Authenticate to proceed.',
    'Access restricted — Only verified administrators may log in',
  ],
  supportEmail: 'security@cognivio.in',
}

const AdminLogin = () => {
  const { t } = useLanguage()
  const navigate = useNavigate()
  const location = useLocation()
  const redirectPath =
    typeof location.state?.from === 'string' && location.state.from.startsWith('/admin/')
      ? location.state.from
      : '/admin/dashboard'
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [email, setEmail] = useState('')
  const [usernameError, setUsernameError] = useState('')
  const [emailError, setEmailError] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [loginError, setLoginError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [logoutMessage, setLogoutMessage] = useState(false)

  useEffect(() => {
    if (isAdminAuthenticated()) {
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

  useEffect(() => {
    const originalBodyOverflow = document.body.style.overflow
    const originalHtmlOverflow = document.documentElement.style.overflow
    document.body.style.overflow = 'hidden'
    document.documentElement.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = originalBodyOverflow
      document.documentElement.style.overflow = originalHtmlOverflow
    }
  }, [])

  const validateUsername = (value) => {
    if (!value.trim()) {
      return t('usernameRequired')
    }
    if (value.length < 3) {
      return 'Username must be at least 3 characters'
    }
    if (value.length > 32) {
      return 'Username must be 32 characters or fewer'
    }
    if (!USERNAME_REGEX.test(value)) {
      return 'Use letters, numbers, ., _, -, +, and @ only'
    }
    return ''
  }

  const validateEmail = (value) => {
    if (!value.trim()) {
      return t('emailRequired') || 'Email is required'
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(value)) {
      return 'Enter a valid email address'
    }
    return ''
  }

  const validatePassword = (value) => {
    if (!value.trim()) {
      return t('passwordRequired')
    }
    return ''
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (isSubmitting) return

    setUsernameError('')
    setEmailError('')
    setPasswordError('')
    setLoginError('')

    const usernameValidation = validateUsername(username)
    const emailValidation = validateEmail(email)
    const passwordValidation = validatePassword(password)

    if (usernameValidation || emailValidation || passwordValidation) {
      setUsernameError(usernameValidation)
      setEmailError(emailValidation)
      setPasswordError(passwordValidation)
      return
    }

    try {
      setIsSubmitting(true)
      const data = await apiRequest('/admin/login.php', {
        method: 'POST',
        body: {
          username: username.trim().toLowerCase(),
          email: email.trim().toLowerCase(),
          password,
        },
      })

      const userPayload = data.user || {}
      if (!userPayload.isAdmin && userPayload.role !== 'admin') {
        setLoginError('Access denied. Only admin accounts can access this portal.')
        return
      }

      storeAdminSession({
        username: userPayload.username || username.trim().toLowerCase(),
        email: userPayload.email || email.trim().toLowerCase(),
        name: userPayload.name || 'Administrator',
      })

      // Clear the justLoggedOut flag since admin is logging in again
      sessionStorage.removeItem(LOGOUT_FLAG_KEY)

      // Redirect to admin dashboard after successful login
      navigate(redirectPath, { replace: true })
    } catch (error) {
      if (error instanceof ApiError) {
        const fieldErrors = error.payload?.errors
        if (fieldErrors?.username) setUsernameError(fieldErrors.username)
        if (fieldErrors?.email) setEmailError(fieldErrors.email)
        if (fieldErrors?.password) setPasswordError(fieldErrors.password)
        setLoginError(error.message || t('invalidCredentials'))
      } else if (error instanceof TypeError && (error.message.includes('fetch') || error.message.includes('Failed to fetch'))) {
        setLoginError('Network error. Please make sure the backend server is running.')
      } else {
        setLoginError(error.message || 'Unable to reach the authentication server. Please try again later.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50 overflow-hidden">
      <div className="relative w-full md:w-1/2 text-white flex flex-col justify-between px-8 md:px-16 py-10 overflow-hidden">
        {/* Premium gradient foundation */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#050F2D] via-[#0F2049] to-[#08111F]"></div>
        {/* Soft glow accents */}
        <div className="absolute -top-32 -right-20 w-96 h-96 bg-gradient-to-br from-[#2C7FFF]/40 via-[#6D57F5]/30 to-transparent blur-3xl opacity-70"></div>
        <div className="absolute bottom-0 left-[-10%] w-[70%] h-[60%] bg-gradient-to-tr from-[#0D8BF2]/30 to-[#47F5C2]/20 blur-3xl opacity-70"></div>
        {/* Edge highlight */}
        <div className="absolute inset-y-0 right-0 w-1 bg-gradient-to-b from-transparent via-white/40 to-transparent opacity-50"></div>

        <div className="relative z-10">
          <div className="mb-12">
            <h1 className="text-5xl md:text-4xl font-bold text-white leading-tight drop-shadow-lg mb-6">
              {' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 via-pink-300 to-purple-300 drop-shadow-2xl">
                Welcome to Admin Portal
              </span>
            </h1>
            <div className="flex items-center gap-4">
              <img
                src={ADMIN_PROFILE.avatar}
                alt={ADMIN_PROFILE.name}
                className="w-16 h-16 rounded-2xl border-2 border-white/40 object-cover"
              />
              <div>
                <h2 className="text-2xl font-semibold">{ADMIN_PROFILE.name}</h2>
                <p className="text-white/80">{ADMIN_PROFILE.role}</p>
                <p className="text-white/60 text-sm">{ADMIN_PROFILE.region}</p>
              </div>
            </div>
          </div>

          <div className="bg-white/10 rounded-3xl p-6 mb-10 backdrop-blur">
            <p className="text-sm uppercase tracking-widest text-white/60 mb-4">Security Snapshot</p>
            <ul className="space-y-4">
              {ADMIN_PROFILE.responsibilities.map((item) => (
                <li key={item} className="flex items-start gap-3 text-white/90">
                  <CheckCircle2 className="w-5 h-5 text-emerald-200 flex-shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.4em] text-white/60">Profile Access</p>
            <p className="text-sm text-white/80">Authenticated admins only</p>
          </div>
          <UserProfileDropdown
            userOverride={{
              name: ADMIN_PROFILE.name,
              username: ADMIN_PROFILE.username,
            }}
            disableActions
          />
        </div>
      </div>

      <div className="w-full md:w-1/2 relative flex items-center justify-center px-6 md:px-16 py-14 text-white overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-[#070914] via-[#111a3b] to-[#05060f]"></div>
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.15) 1px, transparent 0)',
            backgroundSize: '18px 18px',
          }}
        ></div>
        <div className="absolute -top-40 right-[-10%] w-72 h-72 bg-purple-500/30 blur-3xl"></div>
        <div className="absolute -bottom-32 left-[-5%] w-80 h-80 bg-cyan-400/20 blur-3xl"></div>

        <div className="relative w-full max-w-md">
          <div className="relative rounded-3xl border border-white/15 bg-white/5 backdrop-blur-2xl shadow-[0_20px_80px_rgba(0,0,0,0.45)] p-8 md:p-10 overflow-hidden">
            <div className="absolute -inset-1 bg-gradient-to-r from-purple-500/30 via-pink-500/20 to-cyan-400/30 blur-2xl opacity-70"></div>
            <div className="relative z-10">
              <div className="mb-8">
                <h2 className="text-3xl font-bold text-white mb-2">Admin Sign In</h2>
              </div>

              <form onSubmit={handleSubmit} className="space-y-6">
                <TextInput
                  label="Admin Username"
                  type="text"
                  placeholder="admin@cognivio.in"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value)
                    setUsernameError('')
                    setLoginError('')
                  }}
                  icon={<ShieldCheck className="w-5 h-5" />}
                  error={usernameError}
                  dark
                />

                <TextInput
                  label="Admin Email"
                  type="email"
                  placeholder="admin@example.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value)
                    setEmailError('')
                    setLoginError('')
                  }}
                  icon={<AtSign className="w-5 h-5" />}
                  error={emailError}
                  dark
                />

                <PasswordInput
                  label="Password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    setPasswordError('')
                    setLoginError('')
                  }}
                  error={passwordError}
                  dark
                />

                {logoutMessage && (
                  <div className="p-3 bg-blue-500/15 border border-blue-400/40 rounded-lg">
                    <p className="text-sm text-blue-100">You have been logged out of the admin console.</p>
                  </div>
                )}

                {loginError && (
                  <div className="p-3 bg-red-500/15 border border-red-400/40 rounded-lg">
                    <p className="text-sm text-red-100">{loginError}</p>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-gradient-to-r from-purple-500 via-pink-500 to-indigo-500 text-white py-3 rounded-lg font-semibold shadow-lg shadow-[0_18px_40px_rgba(49,10,80,0.4)] hover:from-purple-400 hover:via-pink-400 hover:to-indigo-400 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? 'Authorizing…' : 'Secure Login'}
                </button>
              </form>

              <div className="mt-6 text-center">
                <Link
                  to="/admin/forgot-password"
                  className="text-sm font-medium text-purple-200 hover:text-white transition-colors"
                >
                  Forgot admin password?
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default AdminLogin


