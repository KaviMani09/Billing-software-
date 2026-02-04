const SESSION_KEYS = {
  user: 'currentUser',
  admin: 'currentAdmin',
  vendor: 'currentVendor',
  customer: 'currentCustomer',
  rememberMe: 'rememberMe',
  adminLoggedIn: 'adminLoggedIn',
}

const getStorage = (type) => {
  if (typeof window === 'undefined') return null
  try {
    return window[type]
  } catch {
    return null
  }
}

const getSessionStorage = () => getStorage('sessionStorage')
const getLocalStorage = () => getStorage('localStorage')

const readSessionValue = (key) => {
  const storage = getSessionStorage()
  return storage ? storage.getItem(key) : null
}

const writeSessionValue = (key, value) => {
  const storage = getSessionStorage()
  if (!storage) return
  storage.setItem(key, value)
}

const removeSessionValue = (key) => {
  const storage = getSessionStorage()
  if (!storage) return
  storage.removeItem(key)
}

const safeParse = (value) => {
  if (!value) return null
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

const normalizeString = (value) => (typeof value === 'string' ? value.trim() : '')
const normalizeUsername = (value) => normalizeString(value).toLowerCase()

const updateRememberPreference = (rememberValue) => {
  if (rememberValue === undefined) return
  const storage = getLocalStorage()
  if (!storage) return
  if (rememberValue) {
    storage.setItem(SESSION_KEYS.rememberMe, 'true')
  } else {
    storage.removeItem(SESSION_KEYS.rememberMe)
  }
}

export const emitSessionChange = () => {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event('userSessionChanged'))
}

export const storeUserSession = (userPayload = {}, options = {}) => {
  const normalizedUsername =
    normalizeUsername(userPayload.username) || normalizeUsername(userPayload.email)

  const sanitizedUser = {
    ...userPayload,
    username: normalizedUsername,
    name: userPayload.name || normalizedUsername || 'User',
    role: userPayload.role || 'User',
    isAdmin: false,
  }

  writeSessionValue(SESSION_KEYS.user, JSON.stringify(sanitizedUser))
  updateRememberPreference(options.rememberMe)
  emitSessionChange()
  return sanitizedUser
}

export const storeCustomerSession = (customerPayload = {}) => {
  const normalizedUsername =
    normalizeUsername(customerPayload.username) || normalizeUsername(customerPayload.email)

  const sanitizedCustomer = {
    ...customerPayload,
    username: normalizedUsername,
    name: customerPayload.name || normalizedUsername || 'Customer',
    role: 'customer',
    dashboard: customerPayload.dashboard || '/customer/dashboard',
  }

  writeSessionValue(SESSION_KEYS.customer, JSON.stringify(sanitizedCustomer))
  emitSessionChange()
  return sanitizedCustomer
}

export const storeVendorSession = (vendorPayload = {}) => {
  const normalizedUsername =
    normalizeUsername(vendorPayload.username) || normalizeUsername(vendorPayload.email)

  const sanitizedVendor = {
    ...vendorPayload,
    username: normalizedUsername,
    name: vendorPayload.name || normalizedUsername || 'Vendor',
    role: 'vendor',
    dashboard: vendorPayload.dashboard || '/vendor/dashboard',
  }

  writeSessionValue(SESSION_KEYS.vendor, JSON.stringify(sanitizedVendor))
  emitSessionChange()
  return sanitizedVendor
}

export const storeAdminSession = (adminPayload = {}) => {
  const sanitizedAdmin = {
    ...adminPayload,
    username: normalizeUsername(adminPayload.username),
    email: normalizeUsername(adminPayload.email || adminPayload.username),
    name: adminPayload.name || 'Administrator',
    role: 'admin',
    isAdmin: true,
  }

  writeSessionValue(SESSION_KEYS.admin, JSON.stringify(sanitizedAdmin))
  writeSessionValue(SESSION_KEYS.adminLoggedIn, 'true')
  emitSessionChange()
  return sanitizedAdmin
}

export const getStoredUserSession = () => {
  const user = safeParse(readSessionValue(SESSION_KEYS.user))
  if (!user) return null
  if (user.role === 'admin' || user.isAdmin === true) {
    return null
  }
  return user
}

export const getStoredAdminSession = () => {
  const admin = safeParse(readSessionValue(SESSION_KEYS.admin))
  if (!admin) return null
  if (admin.role === 'admin' && admin.isAdmin === true) {
    return admin
  }
  return null
}

export const getStoredCustomerSession = () => safeParse(readSessionValue(SESSION_KEYS.customer))

export const getStoredVendorSession = () => safeParse(readSessionValue(SESSION_KEYS.vendor))

export const getRememberMePreference = () => {
  const storage = getLocalStorage()
  if (!storage) return null
  const value = storage.getItem(SESSION_KEYS.rememberMe)
  if (value === null) return null
  return value === 'true'
}

export const isUserAuthenticated = () => Boolean(getStoredUserSession())
export const isAdminAuthenticated = () => Boolean(getStoredAdminSession())
export const isCustomerAuthenticated = () => Boolean(getStoredCustomerSession())
export const isVendorAuthenticated = () => Boolean(getStoredVendorSession())

export const clearUserSession = () => {
  removeSessionValue(SESSION_KEYS.user)
  const storage = getLocalStorage()
  if (storage) {
    storage.removeItem(SESSION_KEYS.rememberMe)
  }
}

export const clearAdminSession = () => {
  removeSessionValue(SESSION_KEYS.admin)
  removeSessionValue(SESSION_KEYS.adminLoggedIn)
}

export const clearCustomerSession = () => {
  removeSessionValue(SESSION_KEYS.customer)
}

export const clearVendorSession = () => {
  removeSessionValue(SESSION_KEYS.vendor)
}

export const getPreferredDashboard = () => {
  if (isAdminAuthenticated()) {
    return '/admin/dashboard'
  }
  if (isUserAuthenticated()) {
    return '/dashboard'
  }
  return null
}

export const getRoleDashboardPath = (role) => {
  switch ((role || '').toLowerCase()) {
    case 'admin':
      return '/admin/dashboard'
    case 'vendor':
      return '/vendor/dashboard'
    case 'customer':
      return '/customer/dashboard'
    default:
      return '/dashboard'
  }
}

export const resolveDashboardFromSession = () => {
  const admin = getStoredAdminSession()
  if (admin) return getRoleDashboardPath(admin.role)

  const vendor = getStoredVendorSession()
  if (vendor) return vendor.dashboard || getRoleDashboardPath(vendor.role)

  const customer = getStoredCustomerSession()
  if (customer) return customer.dashboard || getRoleDashboardPath(customer.role)

  const user = getStoredUserSession()
  if (user) return user.dashboard || getRoleDashboardPath(user.role)

  return null
}


