import { useState } from 'react'
import { Eye, EyeOff, Lock } from 'lucide-react'

const PasswordInput = ({ label, error, className = '', dark = false, ...props }) => {
  const [showPassword, setShowPassword] = useState(false)
  
  const labelClass = dark 
    ? 'block text-sm font-medium text-white/90 mb-2' 
    : 'block text-sm font-medium text-gray-700 mb-2'
  const iconClass = dark
    ? 'absolute left-3 top-1/2 transform -translate-y-1/2 text-white/60'
    : 'absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400'
  const inputClass = dark
    ? `w-full px-4 py-3 bg-white/10 border border-white/20 rounded-lg text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-purple-400/50 focus:border-purple-400/50 transition-all pl-11 pr-11 ${
        error ? 'border-red-400/50 focus:ring-red-400/50' : ''
      } ${className}`
    : `text-black w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent pl-11 pr-11 ${
        error ? 'border-red-500' : ''
      } ${className}`
  const buttonClass = dark
    ? 'absolute right-3 top-1/2 transform -translate-y-1/2 text-white/60 hover:text-white/90 transition-colors'
    : 'absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600'
  const errorClass = dark
    ? 'mt-1 text-sm text-red-300'
    : 'mt-1 text-sm text-red-600'

  return (
    <div className="mb-4">
      <label className={labelClass}>
        {label}
      </label>
      <div className="relative">
        <div className={iconClass}>
          <Lock className="w-5 h-5" />
        </div>
        <input
          type={showPassword ? 'text' : 'password'}
          className={inputClass}
          {...props}
        />
        <button
          type="button"
          onClick={() => setShowPassword(!showPassword)}
          className={buttonClass}
        >
          {showPassword ? (
            <EyeOff className="w-5 h-5" />
          ) : (
            <Eye className="w-5 h-5" />
          )}
        </button>
      </div>
      {error && <p className={errorClass}>{error}</p>}
    </div>
  )
}

export default PasswordInput

