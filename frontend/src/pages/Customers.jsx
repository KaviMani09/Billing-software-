import { useEffect, useMemo, useState } from 'react'
import MainLayout from '../components/MainLayout'
import { fetchCustomers, createCustomer, updateCustomer, deleteCustomer } from '../services/customerService'
import { UserPlus, RefreshCw, Edit3, Trash2, X } from 'lucide-react'
import { ApiError } from '../utils/apiClient'

const statusOptions = [
  { value: 'active', label: 'Active', badge: 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40' },
  { value: 'prospect', label: 'Prospect', badge: 'bg-amber-500/20 text-amber-200 border border-amber-500/40' },
  { value: 'archived', label: 'Archived', badge: 'bg-slate-500/20 text-slate-200 border border-slate-500/40' },
]

const initialFormState = {
  name: '',
  username: '',
  address: '',
  country: '',
  email: '',
  phone: '',
  whatsappNumber: '',
  status: 'active',
  notes: '',
  password: '',
  confirmPassword: '',
}

const Customers = () => {
  const [customers, setCustomers] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [formData, setFormData] = useState(initialFormState)
  const [formErrors, setFormErrors] = useState({})
  const [editingId, setEditingId] = useState(null)
  const [feedback, setFeedback] = useState({ type: null, message: '' })
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)

  const isEditing = Boolean(editingId)

  const loadCustomers = async () => {
    setError('')
    setIsRefreshing(true)
    try {
      const response = await fetchCustomers()
      setCustomers(response.customers || [])
    } catch (err) {
      setError(err.message || 'Unable to load customers.')
    } finally {
      setIsLoading(false)
      setIsRefreshing(false)
    }
  }

  useEffect(() => {
    loadCustomers()
  }, [])

  const summary = useMemo(() => {
    const total = customers.length
    const active = customers.filter((customer) => customer.status === 'active').length
    const prospects = customers.filter((customer) => customer.status === 'prospect').length
    return { total, active, prospects }
  }, [customers])

  const filteredCustomers = useMemo(() => {
    if (!searchQuery.trim()) return customers
    const term = searchQuery.toLowerCase()
    return customers.filter((customer) => {
      const fields = [
        customer.name,
        customer.username,
        customer.email,
        customer.address,
        customer.country,
        customer.phone,
        customer.whatsapp_number,
      ]
      return fields.some((field) => field?.toLowerCase().includes(term))
    })
  }, [customers, searchQuery])

  const validateForm = () => {
    const errors = {}
    const trimmedName = formData.name.trim()
    const trimmedUsername = formData.username.trim()
    const password = formData.password
    const confirmPassword = formData.confirmPassword
    const passwordProvided = password.trim().length > 0
    const confirmProvided = confirmPassword.trim().length > 0

    if (!trimmedName) {
      errors.name = 'Name is required.'
    }

    if (!trimmedUsername) {
      errors.username = 'Username is required.'
    } else if (!/^[A-Za-z0-9._@+-]{3,32}$/.test(trimmedUsername)) {
      errors.username = 'Username must be 3-32 characters using letters, numbers, ., _, -, +, or @.'
    }

    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      errors.email = 'Enter a valid email address.'
    }
    if (formData.phone && formData.phone.length > 40) {
      errors.phone = 'Phone must be 40 characters or fewer.'
    }
    if (formData.whatsappNumber && formData.whatsappNumber.length > 40) {
      errors.whatsappNumber = 'WhatsApp number must be 40 characters or fewer.'
    }
    if (formData.country && formData.country.length > 120) {
      errors.country = 'Country must be 120 characters or fewer.'
    }

    if (!isEditing || passwordProvided || confirmProvided) {
      if (!passwordProvided) {
        errors.password = 'Password is required.'
      } else if (password.length < 8 || password.length > 72) {
        errors.password = 'Password must be 8-72 characters.'
      }

      if (!confirmProvided) {
        errors.confirmPassword = 'Please confirm the password.'
      } else if (password !== confirmPassword) {
        errors.confirmPassword = 'Passwords must match.'
      }
    }

    return errors
  }

  const handleInputChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
    setFormErrors((prev) => ({ ...prev, [name]: '' }))
    setFeedback({ type: null, message: '' })
  }

  const openCreateCustomerModal = () => {
    setFormData(initialFormState)
    setFormErrors({})
    setEditingId(null)
    setFeedback({ type: null, message: '' })
    setIsModalOpen(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const errors = validateForm()
    if (Object.keys(errors).length) {
      setFormErrors(errors)
      return
    }

    setIsSubmitting(true)
    setError('')
    setFeedback({ type: null, message: '' })

    const payload = {
      ...formData,
      name: formData.name.trim(),
      username: formData.username.trim(),
      address: formData.address?.trim() || '',
      country: formData.country?.trim() || '',
      email: formData.email?.trim() || '',
      phone: formData.phone?.trim() || '',
      whatsappNumber: formData.whatsappNumber?.trim() || '',
      notes: formData.notes?.trim() || '',
      status: formData.status,
    }

    try {
      if (editingId) {
        await updateCustomer(editingId, payload)
        setFeedback({ type: 'success', message: 'Customer updated successfully.' })
      } else {
        await createCustomer(payload)
        setFeedback({ type: 'success', message: 'Customer added successfully.' })
      }

      setFormData(initialFormState)
      setEditingId(null)
      setIsModalOpen(false)
      loadCustomers()
    } catch (err) {
      const fallbackMessage = err?.message || 'Unable to save customer.'
      let fieldAssigned = false

      if (err instanceof ApiError) {
        const serverMessage = err.payload?.message || fallbackMessage
        const lowerMessage = serverMessage?.toLowerCase() || ''

        if (lowerMessage.includes('email')) {
          setFormErrors((prev) => ({ ...prev, email: serverMessage }))
          fieldAssigned = true
        } else if (lowerMessage.includes('username')) {
          setFormErrors((prev) => ({ ...prev, username: serverMessage }))
          fieldAssigned = true
        } else if (lowerMessage.includes('password')) {
          setFormErrors((prev) => ({ ...prev, password: serverMessage }))
          fieldAssigned = true
        }

        if (!fieldAssigned && serverMessage) {
          setError(serverMessage)
        } else if (fieldAssigned) {
          setError('')
        }
      } else {
        setError(fallbackMessage)
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleEdit = (customer) => {
    setFormData({
      name: customer.name || '',
      username: customer.username || '',
      address: customer.address || '',
      email: customer.email || '',
      phone: customer.phone || '',
      whatsappNumber: customer.whatsapp_number || '',
      country: customer.country || '',
      status: customer.status || 'active',
      notes: customer.notes || '',
      password: '',
      confirmPassword: '',
    })
    setEditingId(customer.id)
    setFeedback({ type: null, message: '' })
    setFormErrors({})
    setIsModalOpen(true)
  }

  const handleCancelEdit = () => {
    setEditingId(null)
    setFormData(initialFormState)
    setFormErrors({})
    setFeedback({ type: null, message: '' })
    setIsModalOpen(false)
  }

  const handleDelete = async (customer) => {
    const confirmed = window.confirm(`Delete ${customer.name}? This action cannot be undone.`)
    if (!confirmed) return

    setError('')
    setFeedback({ type: null, message: '' })
    try {
      await deleteCustomer(customer.id)
      setFeedback({ type: 'success', message: 'Customer deleted successfully.' })
      if (editingId === customer.id) {
        handleCancelEdit()
      }
      loadCustomers()
    } catch (err) {
      setError(err.message || 'Unable to delete customer.')
    }
  }

  const renderStatusBadge = (status) => {
    const option = statusOptions.find((item) => item.value === status) || statusOptions[0]
    return (
      <span className={`px-3 py-1 rounded-full text-xs font-semibold ${option.badge}`}>
        {option.label}
      </span>
    )
  }

  return (
    <MainLayout>
      <div className="space-y-8 text-white">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-semibold">Customers</h1>
            <p className="text-white/70">
              Keep every customer record up to date, action next steps, and maintain a healthy pipeline.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={openCreateCustomerModal}
              className="inline-flex items-center gap-2 rounded-2xl border border-emerald-400/20 bg-emerald-500/10 px-4 py-2 text-sm font-semibold text-emerald-100 hover:border-emerald-300/60 hover:bg-emerald-500/20 transition-colors"
            >
              <UserPlus className="w-4 h-4" />
              Add customer
            </button>
            <button
              type="button"
              onClick={loadCustomers}
              className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-white/80 hover:border-white/30 hover:bg-white/10 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs uppercase tracking-[0.4em] text-white/50">Total customers</p>
            <p className="mt-2 text-3xl font-semibold">{summary.total}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs uppercase tracking-[0.4em] text-white/50">Active</p>
            <p className="mt-2 text-3xl font-semibold text-emerald-300">{summary.active}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs uppercase tracking-[0.4em] text-white/50">Prospects</p>
            <p className="mt-2 text-3xl font-semibold text-amber-300">{summary.prospects}</p>
          </div>
        </div>

        {(error || feedback.message) && (
          <div
            className={`rounded-2xl border px-4 py-3 ${error ? 'border-red-400/40 bg-red-500/10 text-red-200' : 'border-emerald-400/40 bg-emerald-500/10 text-emerald-100'
              }`}
          >
            {error || feedback.message}
          </div>
        )}

        <div className="rounded-3xl border border-white/10 bg-white/5 p-0">
          <div className="flex flex-col gap-4 border-b border-white/10 px-6 py-4 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-lg font-semibold">Customer records</p>
              <p className="text-sm text-white/60">Track every relationship from one place.</p>
            </div>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, username, email, address, or phone"
              className="rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white placeholder:text-white/40 focus:border-white/40 focus:outline-none"
            />
          </div>

          {isLoading ? (
            <div className="p-6 text-center text-white/70">Loading customers...</div>
          ) : filteredCustomers.length === 0 ? (
            <div className="p-6 text-center text-white/70">No customers match your filters yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="text-xs uppercase tracking-[0.3em] text-white/50">
                  <tr>
                    <th className="px-6 py-4">Name</th>
                    <th className="px-6 py-4">Username</th>
                    <th className="px-6 py-4">Contact</th>
                    <th className="px-6 py-4">Address</th>
                    <th className="px-6 py-4">Country</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4">Activity</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCustomers.map((customer) => (
                    <tr key={customer.id} className="border-t border-white/10 text-white/80">
                      <td className="px-6 py-4">
                        <div className="font-semibold text-white">{customer.name}</div>
                        {customer.notes && <p className="text-xs text-white/60">{customer.notes}</p>}
                      </td>
                      <td className="px-6 py-4">
                        {customer.username ? (
                          <code className="rounded bg-white/10 px-2 py-1 text-xs text-white/80">{customer.username}</code>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm">
                          {customer.email && <p>{customer.email}</p>}
                          {customer.phone && <p className="text-white/60">{customer.phone}</p>}
                          {customer.whatsapp_number && (
                            <p className="text-white/50">WhatsApp: {customer.whatsapp_number}</p>
                          )}
                          {!customer.email && !customer.phone && !customer.whatsapp_number && (
                            <span className="text-white/40">No contact info</span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">{customer.address || '—'}</td>
                      <td className="px-6 py-4">{customer.country || '—'}</td>
                      <td className="px-6 py-4">{renderStatusBadge(customer.status)}</td>
                      <td className="px-6 py-4 text-white/60">
                        <p>Updated: {customer.updated_at ? new Date(customer.updated_at).toLocaleDateString() : '—'}</p>
                        <p className="text-xs text-white/40">
                          Created: {customer.created_at ? new Date(customer.created_at).toLocaleDateString() : '—'}
                        </p>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleEdit(customer)}
                            className="rounded-full border border-white/10 p-2 text-white/80 hover:border-white/40"
                            aria-label={`Edit ${customer.name}`}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(customer)}
                            className="rounded-full border border-white/10 p-2 text-red-300 hover:border-red-400"
                            aria-label={`Delete ${customer.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur">
            <div className="w-full max-w-xl rounded-3xl border border-white/10 bg-slate-900/90 p-6 text-white shadow-2xl">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="rounded-2xl bg-white/10 p-2">
                    <UserPlus className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-lg font-semibold">{editingId ? 'Update customer' : 'Create a new customer profile'}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="rounded-full border border-white/10 p-1 text-white/60 hover:text-white hover:border-white/40"
                  aria-label="Close form"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="mt-4 space-y-2">

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="text-sm font-semibold text-white/80">Full name</label>
                    <input
                      type="text"
                      name="name"
                      value={formData.name}
                      onChange={handleInputChange}
                      className="mt-2 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white placeholder:text-white/40 focus:border-white/40 focus:outline-none"
                      placeholder="Jane Cooper"
                    />
                    {formErrors.name && <p className="mt-1 text-xs text-red-300">{formErrors.name}</p>}

                    <label className="text-sm font-semibold text-white/80">Email</label>
                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleInputChange}
                      className="mt-2 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white placeholder:text-white/40 focus:border-white/40 focus:outline-none"
                      placeholder="customer@example.com"
                    />
                    {formErrors.email && <p className="mt-1 text-xs text-red-300">{formErrors.email}</p>}
                  </div>

                  <div>
                    <label className="text-sm font-semibold text-white/80">Username *</label>
                    <input
                      type="text"
                      name="username"
                      value={formData.username}
                      onChange={handleInputChange}
                      className="mt-2 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white placeholder:text-white/40 focus:border-white/40 focus:outline-none"
                      placeholder="jane.cooper"
                    />
                    {formErrors.username && <p className="mt-1 text-xs text-red-300">{formErrors.username}</p>}

                    <label className="text-sm font-semibold text-white/80">Phone</label>
                    <input
                      type="text"
                      name="phone"
                      value={formData.phone}
                      onChange={handleInputChange}
                      className="mt-2 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white placeholder:text-white/40 focus:border-white/40 focus:outline-none"
                      placeholder="+1 555 013 4567"
                    />
                    {formErrors.phone && <p className="mt-1 text-xs text-red-300">{formErrors.phone}</p>}

                    <label className="text-sm font-semibold text-white/80">WhatsApp number</label>
                    <input
                      type="text"
                      name="whatsappNumber"
                      value={formData.whatsappNumber}
                      onChange={handleInputChange}
                      className="mt-2 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white placeholder:text-white/40 focus:border-white/40 focus:outline-none"
                      placeholder="+1 555 013 4567"
                    />
                    {formErrors.whatsappNumber && <p className="mt-1 text-xs text-red-300">{formErrors.whatsappNumber}</p>}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="text-sm font-semibold text-white/80">
                      Account password {isEditing ? <span className="text-white/50">(optional)</span> : '*'}
                    </label>
                    <input
                      type="password"
                      name="password"
                      value={formData.password}
                      onChange={handleInputChange}
                      className="mt-2 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white placeholder:text-white/40 focus:border-white/40 focus:outline-none"
                      placeholder={isEditing ? 'Leave blank to keep current password' : 'Minimum 8 characters'}
                    />
                    {formErrors.password && <p className="mt-1 text-xs text-red-300">{formErrors.password}</p>}

                    <label className="text-sm font-semibold text-white/80">Address</label>
                    <input
                      type="text"
                      name="address"
                      value={formData.address}
                      onChange={handleInputChange}
                      className="mt-2 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white placeholder:text-white/40 focus:border-white/40 focus:outline-none"
                      placeholder="Acme Robotics"
                    />
                  </div>

                  <div>
                    <label className="text-sm font-semibold text-white/80">Confirm password {isEditing ? <span className="text-white/50">(optional)</span> : '*'} </label>
                    <input
                      type="password"
                      name="confirmPassword"
                      value={formData.confirmPassword}
                      onChange={handleInputChange}
                      className="mt-2 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white placeholder:text-white/40 focus:border-white/40 focus:outline-none"
                      placeholder="Re-enter password"
                    />
                    {formErrors.confirmPassword && <p className="mt-1 text-xs text-red-300">{formErrors.confirmPassword}</p>}

                    <label className="text-sm font-semibold text-white/80">Country</label>
                    <input
                      type="text"
                      name="country"
                      value={formData.country}
                      onChange={handleInputChange}
                      className="mt-2 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white placeholder:text-white/40 focus:border-white/40 focus:outline-none"
                      placeholder="United States"
                    />
                    {formErrors.country && <p className="mt-1 text-xs text-red-300">{formErrors.country}</p>}

                  </div>
                </div>

                <div>
                  <label className="text-sm font-semibold text-white/80">Status</label>
                  <select
                    name="status"
                    value={formData.status}
                    onChange={handleInputChange}
                    className="mt-2 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white focus:border-white/40 focus:outline-none"
                  >
                    {statusOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>

                  <label className="text-sm font-semibold text-white/80">Notes</label>
                  <textarea
                    name="notes"
                    value={formData.notes}
                    onChange={handleInputChange}
                    className="mt-2 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white placeholder:text-white/40 focus:border-white/40 focus:outline-none"
                    placeholder="Key talking points, next action items..."
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-purple-500/30 disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {isSubmitting ? 'Saving...' : editingId ? 'Update customer' : 'Add customer'}
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    className="rounded-2xl border border-white/20 px-4 py-2 text-sm font-semibold text-white/80 hover:border-white/40"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </MainLayout>
  )
}

export default Customers


