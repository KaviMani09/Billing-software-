import { apiRequest } from '../utils/apiClient'

const basePath = '/customers.php'

export const fetchCustomers = (searchTerm) => {
  const query = searchTerm ? `?search=${encodeURIComponent(searchTerm)}` : ''
  return apiRequest(`${basePath}${query}`)
}

// Fetch a single customer by id – used for auto-fill on invoice creation
export const fetchCustomerById = (id) => {
  if (!id) {
    return Promise.reject(new Error('Customer id is required'))
  }
  return apiRequest(`${basePath}?id=${encodeURIComponent(id)}`)
}

export const createCustomer = (payload) => {
  return apiRequest(basePath, {
    method: 'POST',
    body: payload,
  })
}

export const updateCustomer = (id, payload) => {
  return apiRequest(`${basePath}?id=${id}`, {
    method: 'PUT',
    body: payload,
  })
}

export const deleteCustomer = (id) => {
  return apiRequest(`${basePath}?id=${id}`, {
    method: 'DELETE',
  })
}

export const fetchCustomerCounts = () => {
  return apiRequest(`${basePath}?summary=counts`)
}


