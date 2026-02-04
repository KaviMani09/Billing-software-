import { PHP_BASE_URL } from '../constants/api'
import { ApiError, apiRequest } from '../utils/apiClient'

// Use the unified PHP invoices endpoint so it matches the rest of the backend.
// This also ensures apiClient routes the request through PHP_BASE_URL.
const basePath = '/invoices.php'

const buildQueryString = (params = {}) => {
  const searchParams = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.append(key, value)
    }
  })
  const queryString = searchParams.toString()
  return queryString ? `?${queryString}` : ''
}

export const fetchInvoices = (filters) => {
  return apiRequest(`${basePath}${buildQueryString(filters)}`)
}

export const fetchInvoiceStatusCounts = () => {
  return apiRequest(`${basePath}?summary=status-counts`)
}

export const fetchInvoice = (id) => {
  return apiRequest(`${basePath}/${id}`)
}

export const fetchNextInvoiceNumber = (year) => {
  return apiRequest(`${basePath}/next-number${buildQueryString({ year })}`)
}

export const createInvoice = (payload) => {
  return apiRequest(basePath, {
    method: 'POST',
    body: payload,
  })
}

export const updateInvoice = (id, payload) => {
  return apiRequest(`${basePath}/${id}`, {
    method: 'PUT',
    body: payload,
  })
}

export const deleteInvoice = (id) => {
  return apiRequest(`${basePath}/${id}`, {
    method: 'DELETE',
  })
}

export const updateInvoiceStatus = (id, status) => {
  return apiRequest(`${basePath}/${id}/status`, {
    method: 'PATCH',
    body: { status },
  })
}

export const duplicateInvoice = (id) => {
  return apiRequest(`${basePath}/${id}/duplicate`, {
    method: 'POST',
  })
}

export const sendInvoiceEmail = (id, payload) => {
  return apiRequest(`${basePath}/${id}/email`, {
    method: 'POST',
    body: payload,
  })
}

export const sendInvoiceSms = (id, payload) => {
  return apiRequest(`${basePath}/${id}/sms`, {
    method: 'POST',
    body: payload,
  })
}

export const sendInvoiceWhatsapp = (id, payload) => {
  return apiRequest(`${basePath}/${id}/whatsapp`, {
    method: 'POST',
    body: payload,
  })
}

export const generateInvoicePaymentLink = (id) => {
  return apiRequest(`${basePath}/${id}/payment-link`, {
    method: 'POST',
  })
}

export const downloadInvoicePdf = async (id) => {
  try {
    const response = await fetch(`${PHP_BASE_URL}${basePath}?id=${encodeURIComponent(id)}&format=pdf`, {
      method: 'GET',
      headers: {
        'Accept': 'application/pdf, application/octet-stream, */*',
      },
    })
    
    // Check if response is not OK
    if (!response.ok) {
      let errorMessage = 'Unable to download invoice PDF'
      try {
        // Clone to read error without consuming body
        const clonedResponse = response.clone()
        const errorData = await clonedResponse.json()
        errorMessage = errorData.message || errorMessage
      } catch {
        errorMessage = response.statusText || `HTTP ${response.status}`
      }
      throw new ApiError(errorMessage, {
        status: response.status,
      })
    }
    
    // Get content type
    const contentType = response.headers.get('content-type') || ''
    
    // If content type is JSON, it's an error
    if (contentType.includes('application/json')) {
      const clonedResponse = response.clone()
      const errorData = await clonedResponse.json()
      throw new ApiError(errorData.message || 'Server returned an error', {
        status: response.status,
      })
    }
    
    // Get the blob directly - don't check content type as some servers don't set it correctly
    let blob = await response.blob()
    
    // Verify blob size - PDFs should be at least a few hundred bytes
    if (blob.size < 100) {
      // Might be an error message, check it
      const text = await blob.text()
      if (text.trim().startsWith('{')) {
        try {
          const errorData = JSON.parse(text)
          throw new ApiError(errorData.message || 'Server returned an error instead of PDF', {
            status: response.status,
          })
        } catch {
          throw new ApiError('Server returned invalid PDF. Please check if TCPDF is installed.', {
            status: response.status,
          })
        }
      }
      throw new ApiError('Received empty or invalid PDF file', {
        status: response.status,
      })
    }
    
    // Ensure blob has correct MIME type for PDF
    // Some browsers need this to properly display the PDF
    if (!blob.type || !blob.type.includes('pdf')) {
      blob = new Blob([blob], { type: 'application/pdf' })
    }
    
    return blob
  } catch (error) {
    // Re-throw ApiError as-is
    if (error instanceof ApiError) {
      throw error
    }
    // Wrap other errors
    throw new ApiError(error.message || 'Failed to download PDF', {
      status: 0,
    })
  }
}

export const downloadInvoiceExcel = async (id) => {
  const response = await fetch(`${PHP_BASE_URL}${basePath}?id=${encodeURIComponent(id)}&format=excel`)
  if (!response.ok) {
    throw new ApiError('Unable to download invoice Excel', {
      status: response.status,
    })
  }
  return response.blob()
}


