const TextInput = ({ label, icon, error, className = '', dark = false, ...props }) => {
  const labelClass = dark 
    ? 'block text-sm font-medium text-white/90 mb-2' 
    : 'block text-sm font-medium text-white/70 mb-2'
  const iconClass = dark
    ? 'absolute left-3 top-1/2 transform -translate-y-1/2 text-white/60'
    : 'absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400'
  const inputClass = dark
    ? `text-black w-full px-4 py-3 bg-white/10 border border-white/20 rounded-lg text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-purple-400/50 focus:border-purple-400/50 transition-all ${
        icon ? 'pl-11' : ''
      } ${error ? 'border-red-400/50 focus:ring-red-400/50' : ''} ${className}`
    : `text-black w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent ${
        icon ? 'pl-11' : ''
      } ${error ? 'border-red-500' : ''} ${className}`
  const errorClass = dark
    ? 'mt-1 text-sm text-red-300'
    : 'mt-1 text-sm text-red-600'

  return (
    <div className="mb-4">
      <label className={labelClass}>
        {label}
      </label>
      <div className="relative">
        {icon && (
          <div className={iconClass}>
            {icon}
          </div>
        )}
        <input
          type="text"
          className={inputClass}
          {...props}
        />
      </div>
      {error && <p className={errorClass}>{error}</p>}
    </div>
  )
}

export default TextInput

