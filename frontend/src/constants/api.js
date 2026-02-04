const resolveBaseUrl = (envValue, fallback) => {
  if (typeof envValue === 'string' && envValue.trim().length > 0) {
    return envValue.trim().replace(/\/+$/, '')
  }
  return fallback
}

export const API_BASE_URL = resolveBaseUrl(
  import.meta.env?.VITE_API_BASE_URL,
  'http://127.0.0.1:4000/api'
)

export const PHP_BASE_URL = resolveBaseUrl(
  import.meta.env?.VITE_PHP_BASE_URL,
  'http://127.0.0.1:8000'
)


