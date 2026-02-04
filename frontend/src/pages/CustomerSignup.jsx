import { Link, useNavigate } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout'
import TextInput from '../components/TextInput'
import PasswordInput from '../components/PasswordInput'
import { User, AtSign, MapPin, Mail, Phone, Globe } from 'lucide-react'
import { useState, useEffect } from 'react'
import { useLanguage } from '../contexts/LanguageContext'
import { apiRequest, ApiError } from '../utils/apiClient'

const USERNAME_REGEX = /^[A-Za-z0-9._@+-]+$/

const CustomerSignup = () => {
  const { t } = useLanguage()
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [country, setCountry] = useState('')

  const [nameError, setNameError] = useState('')
  const [usernameError, setUsernameError] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [emailError, setEmailError] = useState('')
  const [phoneError, setPhoneError] = useState('')
  const [countryError, setCountryError] = useState('')
  const [formError, setFormError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const validateName = (name) => {
    if (!name.trim()) {
      return 'Name is required.'
    }
    if (name.length > 150) {
      return 'Name must be 150 characters or fewer.'
    }
    return ''
  }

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
    if (password.length < 8) {
      return 'Password must be at least 8 characters'
    }
    if (password.length > 72) {
      return 'Password must be 72 characters or fewer'
    }
    return ''
  }

  const validateEmail = (email) => {
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return 'Please provide a valid email address.'
    }
    if (email && email.length > 150) {
      return 'Email must be 150 characters or fewer.'
    }
    return ''
  }

  const validatePhone = (phone) => {
    if (phone && phone.length > 40) {
      return 'Phone must be 40 characters or fewer.'
    }
    return ''
  }

  const validateCountry = (countryValue) => {
    if (countryValue && countryValue.length > 120) {
      return 'Country must be 120 characters or fewer.'
    }
    return ''
  }

  const validatePasswords = () => {
    if (!confirmPassword.trim()) {
      setPasswordError('Please confirm your password')
      return false
    }
    if (password !== confirmPassword) {
      setPasswordError('Passwords do not match')
      return false
    }
    setPasswordError('')
    return true
  }

  const handleNameChange = (e) => {
    const value = e.target.value
    setName(value)
    setNameError('')
    setFormError('')
  }

  const handleUsernameChange = (e) => {
    const value = e.target.value
    setUsername(value)
    setUsernameError('')
    setFormError('')
  }

  const handlePasswordChange = (e) => {
    const value = e.target.value
    setPassword(value)
    setPasswordError('')
    setFormError('')
    if (confirmPassword) {
      validatePasswords()
    }
  }

  const handleConfirmPasswordChange = (e) => {
    const value = e.target.value
    setConfirmPassword(value)
    if (value && password !== value) {
      setPasswordError('Passwords do not match')
    } else {
      setPasswordError('')
    }
    setFormError('')
  }

  const handleEmailChange = (e) => {
    const value = e.target.value
    setEmail(value)
    setEmailError('')
    setFormError('')
  }

  const handlePhoneChange = (e) => {
    const value = e.target.value
    setPhone(value)
    setPhoneError('')
    setFormError('')
  }

  const handleAddressChange = (e) => {
    const value = e.target.value
    setAddress(value)
    setFormError('')
  }

  const handleCountryChange = (e) => {
    const value = e.target.value
    setCountry(value)
    setCountryError('')
    setFormError('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (isSubmitting) return

    // Reset errors
    setNameError('')
    setUsernameError('')
    setPasswordError('')
    setEmailError('')
    setPhoneError('')
    setCountryError('')
    setFormError('')
    setSuccessMessage('')

    // Validate all fields
    const nameValidation = validateName(name)
    const usernameValidation = validateUsername(username)
    const passwordValidation = validatePassword(password)
    const emailValidation = validateEmail(email)
    const phoneValidation = validatePhone(phone)
    const countryValidation = validateCountry(country)
    const passwordsMatch = validatePasswords()

    if (nameValidation) setNameError(nameValidation)
    if (usernameValidation) setUsernameError(usernameValidation)
    if (passwordValidation) setPasswordError(passwordValidation)
    if (emailValidation) setEmailError(emailValidation)
    if (phoneValidation) setPhoneError(phoneValidation)
    if (countryValidation) setCountryError(countryValidation)

    // If validation fails, stop here
    if (nameValidation || usernameValidation || passwordValidation || emailValidation || phoneValidation || countryValidation || !passwordsMatch) {
      return
    }

    try {
      setIsSubmitting(true)
      const data = await apiRequest('/customer-signup.php', {
        method: 'POST',
        body: {
          name: name.trim(),
          username: username.trim().toLowerCase(),
          password,
          confirmPassword,
          email: email.trim() || undefined,
          phone: phone.trim() || undefined,
          address: address.trim() || undefined,
          country: country.trim() || undefined,
        },
      })

      setSuccessMessage(data.message || 'Registration successful! Redirecting to login...')

      // Navigate to customer login page after a short delay
      setTimeout(() => {
        navigate('/customer/login', { replace: true })
      }, 2000)
    } catch (error) {
      if (error instanceof ApiError) {
        const fieldErrors = error.payload?.errors
        if (fieldErrors?.name) setNameError(fieldErrors.name)
        if (fieldErrors?.username) setUsernameError(fieldErrors.username)
        if (fieldErrors?.password) setPasswordError(fieldErrors.password)
        if (fieldErrors?.confirmPassword) setPasswordError(fieldErrors.confirmPassword)
        if (fieldErrors?.email) setEmailError(fieldErrors.email)
        if (fieldErrors?.phone) setPhoneError(fieldErrors.phone)
        if (fieldErrors?.country) setCountryError(fieldErrors.country)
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
    <AuthLayout title="Customer Sign Up">
      <form onSubmit={handleSubmit} className="w-full">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 ">
          <TextInput
            className="h-10"
            label="Full Name"
            type="text"
            placeholder="Enter your full name"
            value={name}
            onChange={handleNameChange}
            icon={<User className="w-5 h-5" />}
            error={nameError}
            dark={true}
          />

          <TextInput
            className="h-10"
            label="Username"
            type="text"
            placeholder="Choose a username"
            value={username}
            onChange={handleUsernameChange}
            icon={<AtSign className="w-5 h-5" />}
            error={usernameError}
            dark={true}
          />

          <PasswordInput
            className="h-10"
            label="Password"
            placeholder="Enter your password"
            value={password}
            onChange={handlePasswordChange}
            error={passwordError}
            dark={true}
          />

          <PasswordInput
            className="h-10"
            label="Confirm Password"
            placeholder="Confirm your password"
            value={confirmPassword}
            onChange={handleConfirmPasswordChange}
            error={passwordError}
            dark={true}
          />

          <TextInput
            className="h-10"
            label="Email"
            type="email"
            placeholder="Enter your email (optional)"
            value={email}
            onChange={handleEmailChange}
            icon={<Mail className="w-5 h-5" />}
            error={emailError}
            dark={true}
          />

          <TextInput
            className="h-10"
            label="Phone"
            type="text"
            placeholder="Enter your phone (optional)"
            value={phone}
            onChange={handlePhoneChange}
            icon={<Phone className="w-5 h-5" />}
            error={phoneError}
            dark={true}
          />

          <TextInput
            className="h-10"
            label="Address"
            type="text"
            placeholder="Enter your address (optional)"
            value={address}
            onChange={handleAddressChange}
            icon={<MapPin className="w-5 h-5" />}
            dark={true}
          />

          <TextInput
            className="h-10"
            label="Country"
            type="text"
            placeholder="Enter your country (optional)"
            value={country}
            onChange={handleCountryChange}
            icon={<Globe className="w-5 h-5" />}
            error={countryError}
            dark={true}
          />
        </div>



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
          {isSubmitting ? 'Submitting...' : 'Sign Up'}
        </button>

        <div className="text-center text-sm text-white/70">
          Already have an account?{' '}
          <Link to="/customer/login" className="text-purple-300 font-semibold hover:text-purple-200 hover:underline transition-colors">
            Login
          </Link>
        </div>
      </form>
    </AuthLayout>
  )
}

export default CustomerSignup

