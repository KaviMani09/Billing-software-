import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useState } from 'react'
import { AtSign, Mail } from 'lucide-react'
import AuthLayout from '../components/AuthLayout'
import TextInput from '../components/TextInput'
import PasswordInput from '../components/PasswordInput'
import { apiRequest, ApiError } from '../utils/apiClient'
import { storeVendorSession, getRoleDashboardPath } from '../utils/auth'

const USERNAME_REGEX = /^[A-Za-z0-9._@+-]+$/
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const VendorLogin = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const redirectPath = location.state?.from || '/vendor/dashboard'

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [email, setEmail] = useState('')
  const [usernameError, setUsernameError] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [emailError, setEmailError] = useState('')
  const [loginError, setLoginError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const validateUsername = (value) => {
    if (!value.trim()) return 'Username is required.'
    if (value.length < 3) return 'Username must be at least 3 characters'
    if (value.length > 32) return 'Username must be 32 characters or fewer'
    if (!USERNAME_REGEX.test(value)) return 'Use letters, numbers, ., _, -, +, and @ only'
    return ''
  }

  const validatePassword = (value) => {
    if (!value.trim()) return 'Password is required.'
    return ''
  }

  const validateEmail = (value) => {
    if (!value.trim()) return 'Email is required.'
    if (!EMAIL_REGEX.test(value)) return 'Please provide a valid email address.'
    if (value.length > 150) return 'Email must be 150 characters or fewer'
    return ''
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (isSubmitting) return

    setUsernameError('')
    setPasswordError('')
    setEmailError('')
    setLoginError('')

    const usernameValidation = validateUsername(username)
    const passwordValidation = validatePassword(password)
    const emailValidation = validateEmail(email)

    if (usernameValidation || passwordValidation || emailValidation) {
      setUsernameError(usernameValidation)
      setPasswordError(passwordValidation)
      setEmailError(emailValidation)
      return
    }

    try {
      setIsSubmitting(true)
      const data = await apiRequest('/vendor-login.php', {
        method: 'POST',
        body: {
          username: username.trim().toLowerCase(),
          password,
          email: email.trim().toLowerCase(),
        },
      })

      const vendor = data.vendor || {}
      const storedVendor = storeVendorSession({
        ...vendor,
        username: vendor.username || username.trim().toLowerCase(),
        email: vendor.email || email.trim().toLowerCase(),
      })

      const targetPath = getRoleDashboardPath(storedVendor.role) || redirectPath
      navigate(targetPath, { replace: true })
    } catch (error) {
      if (error instanceof ApiError) {
        const fieldErrors = error.payload?.errors
        if (fieldErrors?.username) setUsernameError(fieldErrors.username)
        if (fieldErrors?.password) setPasswordError(fieldErrors.password)
        if (fieldErrors?.email) setEmailError(fieldErrors.email)
        setLoginError(error.message || 'Invalid vendor credentials.')
      } else if (
        error instanceof TypeError &&
        (error.message.includes('fetch') || error.message.includes('Failed to fetch'))
      ) {
        setLoginError('Network error. Please make sure the backend server is running.')
      } else {
        setLoginError(error.message || 'Unexpected error. Please try again.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthLayout title="Vendor Login">
      <form onSubmit={handleSubmit} className="w-full space-y-2">
        <TextInput
          label="Vendor Username"
          type="text"
          placeholder="Enter your username"
          value={username}
          onChange={(e) => {
            setUsername(e.target.value)
            setUsernameError('')
            setLoginError('')
          }}
          icon={<AtSign className="w-5 h-5" />}
          error={usernameError}
          dark
        />

        <TextInput
          label="Email"
          type="email"
          placeholder="Enter your email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value)
            setEmailError('')
            setLoginError('')
          }}
          icon={<Mail className="w-5 h-5" />}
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

        <div className="flex justify-end mb-2">
          <Link
            to="/forgot-password"
            className="text-sm text-purple-200 hover:text-white transition-colors font-medium"
          >
            Forgot password?
          </Link>
        </div>

        {loginError && (
          <div className="mb-3 p-3 bg-red-500/20 backdrop-blur-sm border border-red-400/30 rounded-lg">
            <p className="text-sm text-red-200">{loginError}</p>
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full bg-gradient-to-r from-purple-600 via-pink-500 to-purple-600 text-white py-3 rounded-lg font-semibold hover:from-purple-500 hover:via-pink-400 hover:to-purple-500 transition-all duration-300 mb-3 disabled:opacity-70 disabled:cursor-not-allowed shadow-lg shadow-[0_18px_38px_rgba(124,58,237,0.35)] hover:shadow-[0_22px_44px_rgba(124,58,237,0.45)] transform hover:scale-[1.02]"
        >
          {isSubmitting ? 'Signing In...' : 'Login'}
        </button>

        <div className="text-center text-sm text-white/70">
          New vendor?{' '}
          <Link to="/vendor/signup" className="text-purple-300 font-semibold hover:text-purple-200 hover:underline transition-colors">
            Create an Account
          </Link>
        </div>
      </form>
    </AuthLayout>
  )
}

export default VendorLogin


