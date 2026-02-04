import { Link, useNavigate } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout'
import TextInput from '../components/TextInput'
import PasswordInput from '../components/PasswordInput'
import { Mail, CheckCircle2, AlertCircle, KeyRound, Lock } from 'lucide-react'
import { useState } from 'react'
import { useLanguage } from '../contexts/LanguageContext'
import { useEffect } from 'react'
import { getStoredUserSession, getStoredAdminSession, getStoredCustomerSession } from '../utils/auth'
import { apiRequest, ApiError } from '../utils/apiClient'

const ForgotPassword = ({ accountType = 'user' }) => {
  const { t } = useLanguage()
  const navigate = useNavigate()
  const [step, setStep] = useState(1) // 1: Email, 2: OTP, 3: New Password
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [verificationToken, setVerificationToken] = useState('')
  
  const [emailError, setEmailError] = useState('')
  const [otpError, setOtpError] = useState('')
  const [newPasswordError, setNewPasswordError] = useState('')
  const [confirmPasswordError, setConfirmPasswordError] = useState('')
  const [status, setStatus] = useState({ type: null, message: '' })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isResending, setIsResending] = useState(false)

  const resolvedAccountType = ['admin', 'customer'].includes(accountType) ? accountType : 'user'
  const isAdminFlow = resolvedAccountType === 'admin'
  const isCustomerFlow = resolvedAccountType === 'customer'
  useEffect(() => {
    if (isAdminFlow && getStoredAdminSession()) {
      navigate('/admin/dashboard', { replace: true })
    } else if (isCustomerFlow) {
      if (getStoredCustomerSession()) {
        navigate('/customer/dashboard', { replace: true })
      }
    } else if (!isAdminFlow && getStoredUserSession()) {
      navigate('/dashboard', { replace: true })
    }
  }, [isAdminFlow, isCustomerFlow, navigate])
  const loginPath = isAdminFlow ? '/admin/login' : isCustomerFlow ? '/customer/login' : '/login'
  const stepTitles = {
    1: isAdminFlow ? 'Admin Password Recovery' : isCustomerFlow ? 'Customer Password Recovery' : t('forgetPassword'),
    2: isAdminFlow ? 'Verify Admin OTP' : isCustomerFlow ? 'Verify Customer OTP' : 'Verify OTP',
    3: isAdminFlow ? 'Reset Admin Password' : isCustomerFlow ? 'Reset Customer Password' : 'Reset Password',
  }

  const validateEmail = (value) => {
    if (!value.trim()) {
      return 'Please enter your email address'
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(value.trim())) {
      return 'Enter a valid email address'
    }

    return ''
  }

  const validateOTP = (value) => {
    if (!value.trim()) {
      return 'Please enter the OTP'
    }

    if (!/^\d{6}$/.test(value.trim())) {
      return 'OTP must be 6 digits'
    }

    return ''
  }

  const validatePassword = (value) => {
    if (!value.trim()) {
      return 'Password is required'
    }

    if (value.length < 8) {
      return 'Password must be at least 8 characters'
    }

    if (value.length > 72) {
      return 'Password must be 72 characters or fewer'
    }

    return ''
  }

  const handleEmailSubmit = async (e) => {
    e.preventDefault()
    setStatus({ type: null, message: '' })

    const validationMessage = validateEmail(email)
    if (validationMessage) {
      setEmailError(validationMessage)
      return
    }

    setEmailError('')
    setIsSubmitting(true)

    try {
      const data = await apiRequest('/forgot-password-request.php', {
        method: 'POST',
        body: { email: email.trim(), accountType: resolvedAccountType },
      })

      setStatus({
        type: 'success',
        message: data?.message || 'OTP has been sent to your email.',
      })

      // Move to OTP step
      setStep(2)
    } catch (error) {
      if (error instanceof ApiError) {
        const fieldErrors = error.payload?.errors
        if (fieldErrors?.email) setEmailError(fieldErrors.email)
        setStatus({
          type: 'error',
          message: error.message || 'Failed to send OTP. Please try again.',
        })
      } else if (error instanceof TypeError && error.message.includes('fetch')) {
        setStatus({
          type: 'error',
          message: 'Unable to reach the server. Please try again later.',
        })
      } else {
        setStatus({
          type: 'error',
          message: error.message || 'Unable to reach the server. Please try again later.',
        })
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleOTPSubmit = async (e) => {
    e.preventDefault()
    setStatus({ type: null, message: '' })

    const validationMessage = validateOTP(otp)
    if (validationMessage) {
      setOtpError(validationMessage)
      return
    }

    setOtpError('')
    setIsSubmitting(true)

    try {
      const data = await apiRequest('/forgot-password-verify.php', {
        method: 'POST',
        body: {
          email: email.trim(),
          otp: otp.trim(),
          accountType: resolvedAccountType,
        },
      })

      // Store verification token for next step
      setVerificationToken(data.token)
      setStatus({
        type: 'success',
        message: data.message || 'OTP verified successfully.',
      })

      // Move to password reset step
      setStep(3)
    } catch (error) {
      if (error instanceof ApiError) {
        const fieldErrors = error.payload?.errors
        if (fieldErrors?.email) setEmailError(fieldErrors.email)
        if (fieldErrors?.otp) setOtpError(fieldErrors.otp)

        let errorMessage = error.message || 'Invalid OTP. Please try again.'
        const messageText = error.payload?.message?.toLowerCase() || ''

        if (error.payload?.expired === true || messageText.includes('expired')) {
          errorMessage = 'The OTP has expired. Please click "Resend OTP" below to receive a new code.'
        } else if (messageText.includes('invalid')) {
          errorMessage =
            'The OTP you entered is incorrect. Please check the code and try again, or click "Resend OTP" to get a new one.'
        }

        setStatus({
          type: 'error',
          message: errorMessage,
        })
      } else if (error instanceof TypeError && error.message.includes('fetch')) {
        setStatus({
          type: 'error',
          message: 'Unable to reach the server. Please try again later.',
        })
      } else {
        setStatus({
          type: 'error',
          message: error.message || 'Unable to reach the server. Please try again later.',
        })
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const handlePasswordReset = async (e) => {
    e.preventDefault()
    setStatus({ type: null, message: '' })

    const passwordValidation = validatePassword(newPassword)
    const confirmValidation = newPassword !== confirmPassword ? 'Passwords do not match' : ''

    if (passwordValidation) {
      setNewPasswordError(passwordValidation)
    }

    if (confirmValidation) {
      setConfirmPasswordError(confirmValidation)
    }

    if (passwordValidation || confirmValidation) {
      return
    }

    setNewPasswordError('')
    setConfirmPasswordError('')
    setIsSubmitting(true)

    try {
      const data = await apiRequest('/forgot-password-reset.php', {
        method: 'POST',
        body: {
          email: email.trim(),
          token: verificationToken,
          newPassword,
          confirmPassword,
          accountType: resolvedAccountType,
        },
      })

      setStatus({
        type: 'success',
        message: data.message || 'Password has been reset successfully.',
      })

      // Redirect to login after 2 seconds
      setTimeout(() => {
        navigate(loginPath)
      }, 2000)
    } catch (error) {
      if (error instanceof ApiError) {
        const fieldErrors = error.payload?.errors
        if (fieldErrors?.newPassword) setNewPasswordError(fieldErrors.newPassword)
        if (fieldErrors?.confirmPassword) setConfirmPasswordError(fieldErrors.confirmPassword)
        setStatus({
          type: 'error',
          message: error.message || 'Failed to reset password. Please try again.',
        })
      } else if (error instanceof TypeError && error.message.includes('fetch')) {
        setStatus({
          type: 'error',
          message: 'Unable to reach the server. Please try again later.',
        })
      } else {
        setStatus({
          type: 'error',
          message: error.message || 'Unable to reach the server. Please try again later.',
        })
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleResendOTP = async () => {
    setStatus({ type: null, message: '' })
    setOtpError('')
    setOtp('')
    setIsResending(true)

    try {
      const data = await apiRequest('/forgot-password-request.php', {
        method: 'POST',
        body: { email: email.trim(), accountType: resolvedAccountType },
      })

      setStatus({
        type: 'success',
        message: data.message || 'A new OTP has been sent to your email. Please check your inbox.',
      })
    } catch (error) {
      if (error instanceof ApiError) {
        const fieldErrors = error.payload?.errors
        if (fieldErrors?.email) setEmailError(fieldErrors.email)
        setStatus({
          type: 'error',
          message: error.message || 'Failed to resend OTP. Please try again.',
        })
      } else if (error instanceof TypeError && error.message.includes('fetch')) {
        setStatus({
          type: 'error',
          message: 'Unable to reach the server. Please try again later.',
        })
      } else {
        setStatus({
          type: 'error',
          message: error.message || 'Unable to reach the server. Please try again later.',
        })
      }
    } finally {
      setIsResending(false)
    }
  }

  const renderStepContent = () => {
    if (step === 1) {
      return (
        <>
          <div className="mb-8 space-y-2 text-gray-600">
            <p className="text-base font-semibold text-gray-900">
              {isAdminFlow
                ? 'Reset your admin access'
                : isCustomerFlow
                ? 'Reset your customer password'
                : 'Forgot your password?'}
            </p>
            <p className="text-white/70 leading-relaxed">
              {isAdminFlow
                ? 'Enter the verified email linked to your admin console. We\'ll send a one-time OTP to confirm your identity before allowing a password reset.'
                : isCustomerFlow
                ? 'Enter the email associated with your customer portal. We\'ll email you a 6-digit OTP to verify ownership before letting you reset the password.'
                : 'Enter the email address you use to sign in. We\'ll send a 6-digit OTP to verify your identity.'}
            </p>
          </div>

          {status.type && (
            <div
              className={`mb-6 flex items-start gap-3 rounded-lg border px-4 py-3 ${
                status.type === 'success'
                  ? 'border-green-200 bg-green-50 text-green-700'
                  : 'border-red-400 bg-red-50 text-red-700'
              }`}
            >
              {status.type === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 flex-shrink-0" />
              ) : (
                <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0" />
              )}
              <p className="text-sm font-medium">{status.message}</p>
            </div>
          )}

          <form onSubmit={handleEmailSubmit}>
            <TextInput
              label={t('email')}
              type="email"
              placeholder={t('email')}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                setEmailError('')
                setStatus({ type: null, message: '' })
              }}
              icon={<Mail className="w-5 h-5" />}
              error={emailError}
            />

            <button
              type="submit"
              className="w-full bg-primary text-white py-3 rounded-lg font-semibold hover:bg-primary-dark transition-colors mb-6 disabled:cursor-not-allowed disabled:opacity-70"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Sending OTP...' : 'Send OTP'}
            </button>

            <div className="text-center text-sm text-gray-600">
              {isAdminFlow ? (
                <>
                  Remembered your credentials?{' '}
                  <Link to={loginPath} className="text-sm text-white/70 font-semibold hover:underline">
                    Back to Admin Login
                  </Link>
                </>
              ) : isCustomerFlow ? (
                <>
                  Remembered your password?{' '}
                  <Link to={loginPath} className="text-sm text-white/70 font-semibold hover:underline">
                    Back to Customer Login
                  </Link>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <Link to={loginPath} className="text-sm text-white/70 font-semibold hover:underline">
                    {t('alreadyHaveAccountLogin')}
                  </Link>
                </>
              )}
            </div>
          </form>
        </>
      )
    }

    if (step === 2) {
      return (
        <>
          <div className="mb-8 space-y-2 text-gray-600">
            <p className="text-base font-semibold text-gray-900">
              {isAdminFlow
                ? 'Verify your admin OTP'
                : isCustomerFlow
                ? 'Verify your customer OTP'
                : 'Enter Verification Code'}
            </p>
            <p className="text-sm leading-relaxed">
              We&apos;ve sent a 6-digit OTP to <span className="font-semibold text-gray-900">{email}</span>.{' '}
              {isAdminFlow
                ? 'This confirms your admin identity before we authorize a password reset.'
                : isCustomerFlow
                ? 'Use the code to confirm you control this customer account.'
                : 'Please enter it below.'}
            </p>
          </div>

          {status.type && (
            <div
              className={`mb-6 flex items-start gap-3 rounded-lg border px-4 py-3 ${
                status.type === 'success'
                  ? 'border-green-200 bg-green-50 text-green-700'
                  : status.message.toLowerCase().includes('expired')
                  ? 'border-orange-200 bg-orange-50 text-orange-700'
                  : 'border-red-200 bg-red-50 text-red-700'
              }`}
            >
              {status.type === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 flex-shrink-0" />
              ) : (
                <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0" />
              )}
              <div className="flex-1">
                <p className="text-sm font-medium">{status.message}</p>
                {status.type === 'error' && status.message.toLowerCase().includes('expired') && (
                  <p className="text-xs mt-1 opacity-90">
                    Click the "Resend OTP" button below to receive a new code.
                  </p>
                )}
              </div>
            </div>
          )}

          <form onSubmit={handleOTPSubmit}>
            <TextInput
              label="OTP Code"
              type="text"
              placeholder="Enter 6-digit OTP"
              value={otp}
              onChange={(e) => {
                const value = e.target.value.replace(/\D/g, '').slice(0, 6)
                setOtp(value)
                setOtpError('')
                setStatus({ type: null, message: '' })
              }}
              icon={<KeyRound className="w-5 h-5" />}
              error={otpError}
              maxLength={6}
            />

            <button
              type="submit"
              className="w-full bg-primary text-white py-3 rounded-lg font-semibold hover:bg-primary-dark transition-colors mb-6 disabled:cursor-not-allowed disabled:opacity-70"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Verifying...' : 'Verify OTP'}
            </button>

            <div className="space-y-3">
              {/* Resend OTP Button */}
              <button
                type="button"
                onClick={handleResendOTP}
                disabled={isResending || isSubmitting}
                className="w-full bg-gray-100 text-gray-700 py-2.5 rounded-lg font-medium hover:bg-gray-200 transition-colors disabled:cursor-not-allowed disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isResending ? (
                  <>
                    <span className="animate-spin">⏳</span>
                    <span>Sending new OTP...</span>
                  </>
                ) : (
                  <>
                    <Mail className="w-4 h-4" />
                    <span>Resend OTP</span>
                  </>
                )}
              </button>

              <div className="text-center text-sm text-gray-600 space-y-2">
                <div className="text-xs text-gray-500">
                  {isAdminFlow
                    ? 'Use the same email address registered for the admin console. Security events are logged.'
                    : isCustomerFlow
                    ? 'Need help? Resend the OTP or contact the billing team linked to your customer account.'
                    : 'Note: Make sure you\'re using the same email address you used to register your account.'}
                </div>
                <div>
                  <Link to={loginPath} className="text-primary font-semibold hover:underline">
                    {isAdminFlow ? 'Back to Admin Login' : isCustomerFlow ? 'Back to Customer Login' : 'Back to Login'}
                  </Link>
                </div>
              </div>
            </div>
          </form>
        </>
      )
    }

    if (step === 3) {
      return (
        <>
          <div className="mb-8 space-y-2 text-gray-600">
            <p className="text-base font-semibold text-gray-900">
              {isAdminFlow
                ? 'Create a new admin password'
                : isCustomerFlow
                ? 'Create a new customer password'
                : 'Create New Password'}
            </p>
            <p className="text-sm leading-relaxed">
              {isAdminFlow
                ? 'Choose a strong password for the admin console. It must be at least 8 characters and will replace your current admin credentials.'
                : isCustomerFlow
                ? 'Enter a new password for your customer portal. Keep it private and at least 8 characters long.'
                : 'Please enter your new password below. Make sure it\'s at least 8 characters long.'}
            </p>
          </div>

          {status.type && (
            <div
              className={`mb-6 flex items-start gap-3 rounded-lg border px-4 py-3 ${
                status.type === 'success'
                  ? 'border-green-200 bg-green-50 text-green-700'
                  : 'border-red-200 bg-red-50 text-red-700'
              }`}
            >
              {status.type === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 flex-shrink-0" />
              ) : (
                <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0" />
              )}
              <p className="text-sm font-medium">{status.message}</p>
            </div>
          )}

          <form onSubmit={handlePasswordReset}>
            <PasswordInput
              label="New Password"
              placeholder="Enter new password"
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value)
                setNewPasswordError('')
                setStatus({ type: null, message: '' })
              }}
              error={newPasswordError}
            />

            <PasswordInput
              label="Confirm New Password"
              placeholder="Confirm new password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value)
                setConfirmPasswordError('')
                setStatus({ type: null, message: '' })
              }}
              error={confirmPasswordError}
            />

            <button
              type="submit"
              className="w-full bg-primary text-white py-3 rounded-lg font-semibold hover:bg-primary-dark transition-colors mb-6 disabled:cursor-not-allowed disabled:opacity-70"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Resetting Password...' : 'Reset Password'}
            </button>

            <div className="text-center text-sm text-gray-600">
              <Link to={loginPath} className="text-primary font-semibold hover:underline">
                {isAdminFlow ? 'Back to Admin Login' : isCustomerFlow ? 'Back to Customer Login' : 'Back to Login'}
              </Link>
            </div>
          </form>
        </>
      )
    }
  }

  return (
    <AuthLayout title={stepTitles[step]}>
      {renderStepContent()}
    </AuthLayout>
  )
}

export default ForgotPassword

