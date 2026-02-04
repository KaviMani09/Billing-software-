import { Link, useNavigate } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout'
import TextInput from '../components/TextInput'
import PasswordInput from '../components/PasswordInput'
import { User, AtSign } from 'lucide-react'
import { useState, useEffect } from 'react'
import { useLanguage } from '../contexts/LanguageContext'
import { getPreferredDashboard } from '../utils/auth'
import { apiRequest, ApiError } from '../utils/apiClient'
import { clearAdminSession, clearUserSession, emitSessionChange } from '../utils/auth'
const USERNAME_REGEX = /^[A-Za-z0-9._@+-]+$/

const Register = () => {
  const { t } = useLanguage()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [nameError, setNameError] = useState('')
  const [usernameError, setUsernameError] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [formError, setFormError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    const destination = getPreferredDashboard()
    if (destination) {
      navigate(destination, { replace: true })
    }
  }, [navigate])

  useEffect(() => {
    sessionStorage.removeItem('logoutFlag')
  }, [])

  const validateName = (name) => {
    if (!name.trim()) {
      return t('nameRequired')
    }
    return ''
  }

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
    if (password.length < 8) {
      return 'Password must be at least 8 characters'
    }
    if (password.length > 72) {
      return 'Password must be 72 characters or fewer'
    }
    return ''
  }

  const validatePasswords = () => {
    if (!confirmPassword.trim()) {
      setPasswordError('Please confirm your password')
      return false
    }
    if (password !== confirmPassword) {
      setPasswordError(t('passwordsDoNotMatch'))
      return false
    }
    setPasswordError('')
    return true
  }

  const handleNameChange = (e) => {
    const value = e.target.value
    setName(value)
    setNameError('')
    setSuccessMessage('')
  }

  const handleUsernameChange = (e) => {
    const value = e.target.value
    setUsername(value)
    setUsernameError('')
    setSuccessMessage('')
  }

  const handlePasswordChange = (e) => {
    const value = e.target.value
    setPassword(value)
    setPasswordError('')
    setSuccessMessage('')
    if (confirmPassword) {
      validatePasswords()
    }
  }

  const handleConfirmPasswordChange = (e) => {
    const value = e.target.value
    setConfirmPassword(value)
    if (value && password !== value) {
      setPasswordError(t('passwordsDoNotMatch'))
    } else {
      setPasswordError('')
    }
    setSuccessMessage('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (isSubmitting) return
    
    // Reset errors
    setNameError('')
    setUsernameError('')
    setPasswordError('')
    setFormError('')
    setSuccessMessage('')
    
    // Validate all fields
    const nameValidation = validateName(name)
    const usernameValidation = validateUsername(username)
    const passwordValidation = validatePassword(password)
    const passwordsMatch = validatePasswords()

    if (nameValidation) {
      setNameError(nameValidation)
    }

    if (usernameValidation) {
      setUsernameError(usernameValidation)
    }

    if (passwordValidation) {
      setPasswordError(passwordValidation)
    }

    // If validation fails, stop here
    if (nameValidation || usernameValidation || passwordValidation || !passwordsMatch) {
      return
    }

    try {
      setIsSubmitting(true)
      const data = await apiRequest('/signup.php', {
        method: 'POST',
        body: {
          name: name.trim(),
          username: username.trim().toLowerCase(),
          password,
        },
      })

      setSuccessMessage(data.message || 'Registration successful! Redirecting to login...')
      
      // Clear any existing sessions before redirecting to login
      clearUserSession()
      clearAdminSession()
      emitSessionChange()

      // Navigate to login page after a short delay to show success message
      setTimeout(() => {
        navigate('/login', { replace: true })
      }, 2000)
    } catch (error) {
      if (error instanceof ApiError) {
        const fieldErrors = error.payload?.errors
        if (fieldErrors?.name) setNameError(fieldErrors.name)
        if (fieldErrors?.username) setUsernameError(fieldErrors.username)
        if (fieldErrors?.password) setPasswordError(fieldErrors.password)
        setFormError(error.message || 'Unable to register. Please try again.')
      } else if (error instanceof TypeError && (error.message.includes('fetch') || error.message.includes('Failed to fetch'))) {
        setFormError('Unable to reach the server. Please make sure the backend is running.')
      } else {
        setFormError(error.message || 'Unexpected error. Please try again later.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthLayout title={t('Staff signUp')}>
      <form onSubmit={handleSubmit} className="w-full">
        <TextInput
          label={t('name')}
          type="text"
          placeholder={t('name')}
          value={name}
          onChange={handleNameChange}
          icon={<User className="w-5 h-5" />}
          error={nameError}
          dark={true}
        />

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
          dark={true}
        />

        <PasswordInput
          label={t('confirmPassword')}
          placeholder={t('confirmPassword')}
          value={confirmPassword}
          onChange={handleConfirmPasswordChange}
          error={passwordError}
          dark={true}
        />

        {successMessage && (
          <div className="mb-4 p-3 bg-green-500/20 backdrop-blur-sm border border-green-400/30 rounded-lg">
            <p className="text-sm text-green-200">{successMessage}</p>
          </div>
        )}

        {formError && (
          <div className="mb-4 p-3 bg-red-500/20 backdrop-blur-sm border border-red-400/30 rounded-lg">
            <p className="text-sm text-red-200">{formError}</p>
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full bg-gradient-to-r from-purple-600 via-pink-500 to-purple-600 text-white py-3 rounded-lg font-semibold hover:from-purple-500 hover:via-pink-400 hover:to-purple-500 transition-all duration-300 mb-4 disabled:opacity-70 disabled:cursor-not-allowed shadow-lg shadow-[0_18px_38px_rgba(124,58,237,0.35)] hover:shadow-[0_22px_44px_rgba(124,58,237,0.45)] transform hover:scale-[1.02]"
        >
          {isSubmitting ? 'Submitting...' : t('register')}
        </button>

        <div className="text-center text-sm text-white/70">
          {t('Already have an account?')}{' '}
          <Link to="/login" className="text-purple-300 font-semibold hover:text-purple-200 hover:underline transition-colors">
            {t('Login')}
          </Link>
        </div>
      </form>
    </AuthLayout>
  )
}

export default Register

