import { API_BASE_URL, PHP_BASE_URL } from '../constants/api'

export class ApiError extends Error {
  constructor(message, { status, payload } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.payload = payload
  }
}

const isPhpEndpoint = (endpoint) => /\.php(\?|$)/i.test(endpoint)

const buildUrl = (endpoint) => {
  if (!endpoint) {
    throw new Error('API endpoint is required')
  }

  if (/^https?:\/\//i.test(endpoint)) {
    return endpoint
  }

  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`
  const baseUrl = isPhpEndpoint(normalizedEndpoint) ? PHP_BASE_URL : API_BASE_URL
  return `${baseUrl}${normalizedEndpoint}`
}

const stringifyBody = (body, headers) => {
  if (body === undefined || body === null) {
    return undefined
  }

  const contentType = headers['Content-Type'] || headers['content-type']
  if (!contentType || contentType.includes('application/json')) {
    return JSON.stringify(body)
  }

  return body
}

export const apiRequest = async (endpoint, options = {}) => {
  const {
    method = 'GET',
    body,
    headers = {},
    signal,
    parseJson = true,
  } = options

  const requestHeaders = { ...headers }
  if (body !== undefined && !requestHeaders['Content-Type']) {
    requestHeaders['Content-Type'] = 'application/json'
  }

  const response = await fetch(buildUrl(endpoint), {
    method,
    headers: requestHeaders,
    body: stringifyBody(body, requestHeaders),
    signal,
  })

  const parseResponse = async () => {
    if (!parseJson) {
      return null
    }
    try {
      return await response.json()
    } catch {
      return null
    }
  }

  const payload = await parseResponse()

  if (!response.ok) {
    throw new ApiError(payload?.message || 'Request failed', {
      status: response.status,
      payload,
    })
  }

  return payload
}


