import { useState, useRef, useEffect } from 'react'
import { Search } from 'lucide-react'
import { useLanguage } from '../contexts/LanguageContext'

// Helper function to get country code from language code
const getCountryCode = (code) => {
  const parts = code.split('-')
  return parts[parts.length - 1].toLowerCase()
}

// Helper function to get flag image URL
const getFlagUrl = (code) => {
  const countryCode = getCountryCode(code)
  return `https://flagcdn.com/w20/${countryCode}.png`
}

const languages = [
  { code: 'en-US', name: 'English', flag: '🇺🇸', country: 'United States' },
  { code: 'zh-CN', name: 'Chinese', flag: '🇨🇳', country: 'China' },
  { code: 'es-MX', name: 'Spanish', flag: '🇲🇽', country: 'Mexico' },
  { code: 'pt-BR', name: 'Portuguese', flag: '🇧🇷', country: 'Brazil' },
  { code: 'fr-FR', name: 'French', flag: '🇫🇷', country: 'France' },
  { code: 'ar-EG', name: 'Arabic', flag: '🇪🇬', country: 'Egypt' },
  { code: 'az-AZ', name: 'Azerbaijani', flag: '🇦🇿', country: 'Azerbaijan' },
  { code: 'bg-BG', name: 'Bulgarian', flag: '🇧🇬', country: 'Bulgaria' },
  { code: 'fa-AF', name: 'Dari', flag: '🇦🇫', country: 'Afghanistan' },
  { code: 'ps-AF', name: 'Pashto', flag: '🇦🇫', country: 'Afghanistan' },
  { code: 'sq-AL', name: 'Albanian', flag: '🇦🇱', country: 'Albania' },
  { code: 'ber-DZ', name: 'Berber', flag: '🇩🇿', country: 'Algeria' },
  { code: 'de-DE', name: 'German', flag: '🇩🇪', country: 'Germany' },
  { code: 'ta-IN', name: 'Tamil', flag: '🇮🇳', country: 'India' },
  { code: 'hi-IN', name: 'Hindi', flag: '🇮🇳', country: 'India' },
  { code: 'ja-JP', name: 'Japanese', flag: '🇯🇵', country: 'Japan' },
  { code: 'ur-PK', name: 'Urdu', flag: '🇵🇰', country: 'Pakistan' },
  { code: 'ru-RU', name: 'Russian', flag: '🇷🇺', country: 'Russia' },
  { code: 'hr-HR', name: 'Croatian', flag: '🇭🇷', country: 'Croatia' },
  { code: 'cs-CZ', name: 'Czech', flag: '🇨🇿', country: 'Czech Republic' },
  { code: 'da-DK', name: 'Danish', flag: '🇩🇰', country: 'Denmark' },
  { code: 'nl-NL', name: 'Dutch', flag: '🇳🇱', country: 'Netherlands' },
  { code: 'et-EE', name: 'Estonian', flag: '🇪🇪', country: 'Estonia' },
  { code: 'fi-FI', name: 'Finnish', flag: '🇫🇮', country: 'Finland' },
  { code: 'el-GR', name: 'Greek', flag: '🇬🇷', country: 'Greece' },
  { code: 'hu-HU', name: 'Hungarian', flag: '🇭🇺', country: 'Hungary' },
  { code: 'id-ID', name: 'Indonesian', flag: '🇮🇩', country: 'Indonesia' },
  { code: 'it-IT', name: 'Italian', flag: '🇮🇹', country: 'Italy' },
  { code: 'kk-KZ', name: 'Kazakh', flag: '🇰🇿', country: 'Kazakhstan' },
  { code: 'ko-KR', name: 'Korean', flag: '🇰🇷', country: 'South Korea' },
  { code: 'lv-LV', name: 'Latvian', flag: '🇱🇻', country: 'Latvia' },
  { code: 'lt-LT', name: 'Lithuanian', flag: '🇱🇹', country: 'Lithuania' },
  { code: 'no-NO', name: 'Norwegian', flag: '🇳🇴', country: 'Norway' },
  { code: 'fa-IR', name: 'Persian', flag: '🇮🇷', country: 'Iran' },
  { code: 'pl-PL', name: 'Polish', flag: '🇵🇱', country: 'Poland' },
  { code: 'ro-RO', name: 'Romanian', flag: '🇷🇴', country: 'Romania' },
  { code: 'sk-SK', name: 'Slovak', flag: '🇸🇰', country: 'Slovakia' },
  { code: 'sv-SE', name: 'Swedish', flag: '🇸🇪', country: 'Sweden' },
  { code: 'th-TH', name: 'Thai', flag: '🇹🇭', country: 'Thailand' },
  { code: 'tr-TR', name: 'Turkish', flag: '🇹🇷', country: 'Turkey' },
  { code: 'uk-UA', name: 'Ukrainian', flag: '🇺🇦', country: 'Ukraine' },
  { code: 'uz-UZ', name: 'Uzbek', flag: '🇺🇿', country: 'Uzbekistan' },
  { code: 'vi-VN', name: 'Vietnamese', flag: '🇻🇳', country: 'Vietnam' },
  { code: 'hy-AM', name: 'Armenian', flag: '🇦🇲', country: 'Armenia' },
  { code: 'ka-GE', name: 'Georgian', flag: '🇬🇪', country: 'Georgia' },
  { code: 'ms-MY', name: 'Malay', flag: '🇲🇾', country: 'Malaysia' },
  { code: 'fil-PH', name: 'Filipino', flag: '🇵🇭', country: 'Philippines' },
]

const LanguageSelector = () => {
  const { currentLanguage, changeLanguage, t } = useLanguage()
  const [isOpen, setIsOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const dropdownRef = useRef(null)

  // Find the current language in the languages array to ensure it exists
  const selectedLanguage = languages.find(lang => lang.code === currentLanguage.code) || languages[0]

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false)
        setSearchQuery('')
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const filteredLanguages = languages.filter(
    (lang) =>
      lang.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      lang.country.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const handleSelect = (language) => {
    // Immediately update the selected language for real-time display
    changeLanguage(language)
    setIsOpen(false)
    setSearchQuery('')
  }

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-300 bg-white hover:border-primary transition-colors"
      >
        <img 
          key={selectedLanguage.code}
          src={getFlagUrl(selectedLanguage.code)} 
          alt={selectedLanguage.country}
          className="w-5 h-4 object-cover rounded-sm transition-opacity duration-200"
          onError={(e) => {
            // Fallback to emoji if image fails to load
            e.target.style.display = 'none'
            e.target.nextSibling.style.display = 'inline'
          }}
        />
        <span className="text-xl hidden">{selectedLanguage.flag}</span>
        <span className="text-sm font-medium text-gray-700 transition-colors duration-200">
          {selectedLanguage.name}
        </span>
        <Search className="w-4 h-4 text-gray-500" />
      </button>

      {isOpen && (
        <div className="absolute top-full right-100 mt-2 w-64 bg-white rounded-lg shadow-lg border border-gray-200 z-50 max-h-96 overflow-hidden">
          {/* Search Input */}
          <div className="p-3 border-b border-gray-200">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder={t('searchLanguage')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                autoFocus
              />
            </div>
          </div>

          {/* Language List */}
          <div className="max-h-80 overflow-y-auto">
            {filteredLanguages.length > 0 ? (
              filteredLanguages.map((language) => (
                <button
                  key={language.code}
                  onClick={() => handleSelect(language)}
                  className={`w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-blue-50 transition-all duration-150 active:scale-[0.98] ${
                    selectedLanguage.code === language.code
                      ? 'bg-blue-50 text-primary font-semibold'
                      : 'text-gray-700'
                  }`}
                >
                  <img 
                    src={getFlagUrl(language.code)} 
                    alt={language.country}
                    className="w-6 h-4 object-cover rounded-sm flex-shrink-0 border border-gray-200"
                    onError={(e) => {
                      // Fallback to emoji if image fails to load
                      e.target.style.display = 'none'
                      const emojiSpan = e.target.nextSibling
                      if (emojiSpan) emojiSpan.style.display = 'inline'
                    }}
                  />
                  <span className="text-xl hidden">{language.flag}</span>
                  <div className="flex-1">
                    <div className="font-medium">{language.name}</div>
                    <div className="text-xs text-gray-500">{language.country}</div>
                  </div>
                  {selectedLanguage.code === language.code && (
                    <svg
                      className="w-5 h-5 text-primary"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path
                        fillRule="evenodd"
                        d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                        clipRule="evenodd"
                      />
                    </svg>
                  )}
                </button>
              ))
            ) : (
              <div className="px-4 py-8 text-center text-gray-500 text-sm">
                {t('noLanguagesFound')}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default LanguageSelector

