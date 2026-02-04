import { Link, useNavigate, useLocation } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout'
import TextInput from '../components/TextInput'
import PasswordInput from '../components/PasswordInput'
import { AtSign } from 'lucide-react'
import { useState, useEffect } from 'react'
import { useLanguage } from '../contexts/LanguageContext'
import { apiRequest, ApiError } from '../utils/apiClient'
import { storeCustomerSession, getRoleDashboardPath } from '../utils/auth'

const USERNAME_REGEX = /^[A-Za-z0-9._@+-]+$/

const CustomerLogin = () => {
  const { t } = useLanguage()
  const navigate = useNavigate()
  const location = useLocation()
  const redirectPath = location.state?.from || '/customer/dashboard'
  
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [usernameError, setUsernameError] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [loginError, setLoginError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const validateUsername = (username) => {
    if (!username.trim()) {
      return 'Username is required.'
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
      return 'Password is required.'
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
      const data = await apiRequest('/customer-login.php', {
        method: 'POST',
        body: {
          username: username.trim().toLowerCase(),
          password,
        },
      })

      const customer = data.customer || {}
      const storedCustomer = storeCustomerSession({
        ...customer,
        username: customer.username || username.trim().toLowerCase(),
        email: customer.email,
      })

      const targetPath = getRoleDashboardPath(storedCustomer.role) || redirectPath

      // Navigate to dashboard for the role
      navigate(targetPath, { replace: true })
    } catch (error) {
      if (error instanceof ApiError) {
        const fieldErrors = error.payload?.errors
        if (fieldErrors?.username) setUsernameError(fieldErrors.username)
        if (fieldErrors?.password) setPasswordError(fieldErrors.password)
        setLoginError(error.message || 'Invalid username or password.')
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
    <AuthLayout title="Customer Login">
      <form onSubmit={handleSubmit} className="w-full">
        <TextInput
          label="Username"
          type="text"
          placeholder="Enter your username"
          value={username}
          onChange={handleUsernameChange}
          icon={<AtSign className="w-5 h-5" />}
          error={usernameError}
          dark={true}
        />

        <PasswordInput
          label="Password"
          placeholder="Enter your password"
          value={password}
          onChange={handlePasswordChange}
          error={passwordError}
          dark={true}
        />

        <div className="mb-4 text-right">
          <Link to="/customer/forgot-password" className="text-sm text-purple-200 hover:text-white transition-colors font-medium">
            Forgot password?
          </Link>
        </div>

        {loginError && (
          <div className="mb-4 p-3 bg-red-500/20 backdrop-blur-sm border border-red-400/30 rounded-lg">
            <p className="text-sm text-red-200">{loginError}</p>
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full bg-gradient-to-r from-purple-600 via-pink-500 to-purple-600 text-white py-3 rounded-lg font-semibold hover:from-purple-500 hover:via-pink-400 hover:to-purple-500 transition-all duration-300 mb-4 disabled:opacity-70 disabled:cursor-not-allowed shadow-lg shadow-[0_18px_38px_rgba(124,58,237,0.35)] hover:shadow-[0_22px_44px_rgba(124,58,237,0.45)] transform hover:scale-[1.02]"
        >
          {isSubmitting ? 'Signing In...' : 'Login'}
        </button>

        <div className="text-center text-sm text-white/70">
          Don't have an account?{' '}
          <Link to="/customer/signup" className="text-purple-300 font-semibold hover:text-purple-200 hover:underline transition-colors">
          Create an Account
          </Link>
        </div>
      </form>
    </AuthLayout>
  )
}

export default CustomerLogin

