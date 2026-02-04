import dayjs from 'dayjs'
import {
  ArrowUpDown,
  Download,
  Edit3,
  Eye,
  FilePlus2,
  Loader2,
  Mail,
  Plus,
  RefreshCw,
  Repeat,
  Search,
  Trash2,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import MainLayout from '../components/MainLayout'
import { fetchCustomers, fetchCustomerById, createCustomer as createCustomerRequest } from '../services/customerService'
import {
  createInvoice as createInvoiceRequest,
  deleteInvoice as deleteInvoiceRequest,
  duplicateInvoice as duplicateInvoiceRequest,
  fetchInvoices,
  fetchInvoice,
  fetchNextInvoiceNumber,
  sendInvoiceEmail,
  sendInvoiceSms,
  sendInvoiceWhatsapp,
  generateInvoicePaymentLink,
  updateInvoice as updateInvoiceRequest,
  updateInvoiceStatus as updateInvoiceStatusRequest,
  downloadInvoicePdf,
  downloadInvoiceExcel,
} from '../services/invoiceService'
import { computeInvoiceTotals } from '../utils/invoiceMath'

const statusOptions = [
  { value: '', label: 'All statuses' },
  { value: 'draft', label: 'Draft' },
  { value: 'pending', label: 'Pending' },
  { value: 'paid', label: 'Paid' },
  { value: 'overdue', label: 'Overdue' },
]

const discountTaxOptions = [
  { value: 'percent', label: 'Percent' },
  { value: 'fixed', label: 'Fixed amount' },
]

const statusStyles = {
  draft: 'bg-slate-500/20 text-slate-200 border border-slate-500/30',
  pending: 'bg-amber-500/20 text-amber-200 border border-amber-500/30',
  paid: 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/30',
  overdue: 'bg-rose-500/20 text-rose-200 border border-rose-500/30',
}

const newLineItem = () => ({
  id: crypto.randomUUID(),
  description: '',
  quantity: 1,
  unitPrice: 0,
  discountType: 'percent',
  discountValue: 0,
  taxType: 'percent',
  taxValue: 0,
})

const buildDraftInvoice = (invoiceNumber = '', clientId = '') => ({
  invoiceNumber,
  clientId: clientId || '',
  issueDate: dayjs().format('YYYY-MM-DD'),
  dueDate: dayjs().add(30, 'day').format('YYYY-MM-DD'),
  status: 'draft',
  // Company details for branding on the invoice / PDF
  companyName: '',
  companyLogo: '',
  // Extended business details
  companyAddress: '',
  companyPhone: '',
  companyBusinessNumber: '',
  companyWebsite: '',
  companyOwner: '',
  // Signature image
  signatureImage: '',
  // Pricing configuration
  discountType: 'percent',
  discountValue: 0,
  taxType: 'percent',
  taxValue: 0,
  // Free‑form notes (e.g. payment terms)
  notes: '',
  // Optional secure payment link returned by the backend
  paymentLink: '',
  // At least one line item
  items: [newLineItem()],
})

const initialClientForm = {
  name: '',
  country: '',
  email: '',
  phone: '',
  address: '',
}

const StatusBadge = ({ status }) => (
  <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${statusStyles[status] || ''}`}>{status}</span>
)

const SummaryCard = ({ label, value, sublabel }) => (
  <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
    <p className="text-xs uppercase tracking-[0.3em] text-white/50">{label}</p>
    <p className="mt-2 text-3xl font-semibold text-white">${value.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
    {sublabel ? <p className="mt-1 text-sm text-white/60">{sublabel}</p> : null}
  </div>
)

const Invoices = () => {
  const [clients, setClients] = useState([])
  const [invoices, setInvoices] = useState([])
  const [selectedInvoice, setSelectedInvoice] = useState(null)
  const [loading, setLoading] = useState(true)
  const [toast, setToast] = useState(null)
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    clientId: '',
    year: '',
    from: '',
    to: '',
  })
  const [showForm, setShowForm] = useState(false)
  const [formMode, setFormMode] = useState('create')
  const [draftInvoice, setDraftInvoice] = useState(buildDraftInvoice())
  const [editingInvoiceId, setEditingInvoiceId] = useState(null)
  const [formErrors, setFormErrors] = useState({})
  const [isSaving, setIsSaving] = useState(false)
  const [emailForm, setEmailForm] = useState({ to: '', message: 'Please see the attached invoice.' })
  const [smsForm, setSmsForm] = useState({ to: '', message: 'Please see the attached invoice.' })
  const [whatsappForm, setWhatsappForm] = useState({ to: '', message: 'Please see the attached invoice.' })
  const [sendingEmail, setSendingEmail] = useState(false)
  const [loadingClientDetails, setLoadingClientDetails] = useState(false)
  const [sendingSms, setSendingSms] = useState(false)
  const [sendingWhatsapp, setSendingWhatsapp] = useState(false)
  const [generatingPaymentLink, setGeneratingPaymentLink] = useState(false)
  const [paymentLink, setPaymentLink] = useState('')
  const [downloadFormat, setDownloadFormat] = useState('')
  const [showSendModal, setShowSendModal] = useState(false)
  const [sendChannel, setSendChannel] = useState('email')

  const totals = useMemo(() => computeInvoiceTotals(draftInvoice), [draftInvoice])

  const emitInvoiceMetricsRefresh = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('invoiceMetricsRefresh'))
    }
  }, [])

  const resolveClientContact = useCallback(
    async (preferredFields) => {
      if (!selectedInvoice?.client) {
        return null
      }

      const tryFields = (source) => {
        if (!source) return null
        for (const field of preferredFields) {
          const value = source[field]
          if (typeof value === 'string' && value.trim() !== '') {
            return { value: value.trim(), field }
          }
        }
        return null
      }

      const cached = tryFields(selectedInvoice.client)
      if (cached) {
        return cached
      }

      const clientId = selectedInvoice.client.id || selectedInvoice.clientId
      if (!clientId) {
        return null
      }

      try {
        const response = await fetchCustomerById(clientId)
        const customer = response?.customer
        const remote = tryFields(customer)
        if (remote) {
          setSelectedInvoice((previous) => {
            if (!previous || previous.id !== selectedInvoice.id) {
              return previous
            }
            return {
              ...previous,
              client: {
                ...(previous.client || {}),
                [remote.field]: remote.value,
              },
            }
          })
          return remote
        }
      } catch (error) {
        console.error('Failed to resolve client contact', error)
      }

      return null
    },
    [selectedInvoice],
  )

  useEffect(() => {
    const loadInitialData = async () => {
      try {
        const [customersResponse, invoicesResponse] = await Promise.all([fetchCustomers(), fetchInvoices(filters)])
        setClients(customersResponse.customers || [])
        setInvoices(invoicesResponse.data || [])
        setSelectedInvoice(invoicesResponse.data?.[0] || null)
      } catch (error) {
        setToast({ type: 'error', message: error.message || 'Unable to load invoices.' })
      } finally {
        setLoading(false)
      }
    }
    loadInitialData()
  }, [])

  useEffect(() => {
    if (!selectedInvoice && invoices.length) {
      setSelectedInvoice(invoices[0])
    }
  }, [invoices, selectedInvoice])

  useEffect(() => {
    if (!selectedInvoice) return
    setEmailForm((prev) => ({
      ...prev,
      to: selectedInvoice.client?.email || prev.to,
    }))
    setSmsForm((prev) => ({
      ...prev,
      to: selectedInvoice.client?.phone || selectedInvoice.client?.whatsappNumber || prev.to,
    }))
    setWhatsappForm((prev) => ({
      ...prev,
      to: selectedInvoice.client?.whatsappNumber || selectedInvoice.client?.phone || prev.to,
    }))
    setPaymentLink(selectedInvoice.paymentLink || '')
  }, [selectedInvoice])

  useEffect(() => {
    if (!showSendModal || !sendChannel || !selectedInvoice) {
      return
    }

    let cancelled = false
    const fieldPriority = {
      email: ['email'],
      sms: ['phone', 'whatsapp', 'whatsappNumber', 'whatsappPhone'],
      whatsapp: ['whatsapp', 'whatsappNumber', 'whatsappPhone', 'phone'],
    }

    const hydrateContact = async () => {
      try {
        const resolved = await resolveClientContact(fieldPriority[sendChannel] || [])
        if (cancelled || !resolved?.value) {
          if (!cancelled) {
            const contactLabel =
              sendChannel === 'email'
                ? 'email address'
                : sendChannel === 'whatsapp'
                  ? 'WhatsApp number'
                  : 'phone number'
            setToast({ type: 'error', message: `No ${contactLabel} on file for this client.` })
          }
          return
        }

        const setter = sendChannel === 'email' ? setEmailForm : sendChannel === 'sms' ? setSmsForm : setWhatsappForm
        setter((prev) => ({ ...prev, to: resolved.value }))
      } catch (error) {
        if (!cancelled) {
          setToast({ type: 'error', message: error.message || 'Unable to fetch client contact details.' })
        }
      }
    }

    hydrateContact()

    return () => {
      cancelled = true
    }
  }, [showSendModal, sendChannel, selectedInvoice, resolveClientContact])

  useEffect(() => {
    if (!toast) return
    const timeout = setTimeout(() => setToast(null), 3500)
    return () => clearTimeout(timeout)
  }, [toast])

  useEffect(() => {
    let isMounted = true
    const timeout = setTimeout(async () => {
      try {
        const response = await fetchInvoices(filters)
        if (!isMounted) return
        setInvoices(response.data || [])
        setSelectedInvoice((previous) => {
          const fallback = response.data?.[0] || null
          if (!previous) {
            return fallback
          }
          const refreshed = response.data?.find((invoice) => invoice.id === previous.id)
          return refreshed || fallback
        })
      } catch (error) {
        if (!isMounted) return
        setToast({ type: 'error', message: error.message || 'Unable to refresh invoices.' })
      }
    }, 300)
    return () => {
      isMounted = false
      clearTimeout(timeout)
    }
  }, [filters])

  const availableYears = useMemo(() => {
    const years = new Set(invoices.map((invoice) => invoice.year).filter(Boolean))
    years.add(new Date().getFullYear())
    return Array.from(years).sort((a, b) => b - a)
  }, [invoices])

  const statusTotals = useMemo(() => {
    return statusOptions
      .filter((option) => option.value)
      .map((option) => {
        const matches = invoices.filter((invoice) => invoice.status === option.value)
        const sum = matches.reduce((acc, invoice) => acc + (invoice.totals?.grandTotal || 0), 0)
        return { status: option.value, count: matches.length, total: sum }
      })
  }, [invoices])

  const outstandingTotal = useMemo(
    () =>
      invoices
        .filter((invoice) => invoice.status !== 'paid')
        .reduce((sum, invoice) => sum + (invoice.totals?.grandTotal || 0), 0),
    [invoices],
  )

  // When a client is selected on the New Invoice form, fetch the latest
  // customer details (name, email, phone, country, address) from the
  // PHP customers endpoint and merge them into the local clients list.
  //
  // This keeps the invoice client dropdown in sync with the CRM customers
  // table and enables automatic form auto-fill.
  useEffect(() => {
    const clientId = draftInvoice.clientId
    if (!clientId) return

    // If we already have rich details for this client, skip the network call.
    const existing = clients.find((client) => String(client.id) === String(clientId))
    if (existing && (existing.email || existing.phone || existing.address || existing.country)) {
      return
    }

    let isCancelled = false

    const hydrateClientFromCustomer = async () => {
      try {
        setLoadingClientDetails(true)
        const response = await fetchCustomerById(clientId)
        const customer = response?.customer
        if (!customer || isCancelled) return

        setClients((previous) => {
          const hasClient = previous.some((client) => String(client.id) === String(customer.id))
          if (!hasClient) {
            // If the client wasn't in the list (edge‑case), append it so the
            // dropdown and preview can use the full data.
            return [...previous, customer]
          }

          // Merge richer customer details into the existing client entry.
          return previous.map((client) =>
            String(client.id) === String(customer.id) ? { ...client, ...customer } : client,
          )
        })
      } catch (error) {
        if (!isCancelled) {
          setToast({ type: 'error', message: error.message || 'Unable to load customer details.' })
        }
      } finally {
        if (!isCancelled) {
          setLoadingClientDetails(false)
        }
      }
    }

    hydrateClientFromCustomer()

    return () => {
      isCancelled = true
    }
  }, [draftInvoice.clientId, clients])

  const handleFilterChange = (field, value) => {
    setFilters((prev) => ({ ...prev, [field]: value }))
  }

  const openCreateModal = async () => {
    setFormMode('create')
    setFormErrors({})
    setEditingInvoiceId(null)
    try {
      const year = new Date().getFullYear()
      const response = await fetchNextInvoiceNumber(year)
      const invoiceNumber = response.data?.invoiceNumber || `INV-${year}-${Date.now()}`
      const defaultClientId = clients[0]?.id ?? ''
      setDraftInvoice(buildDraftInvoice(invoiceNumber, defaultClientId))
    } catch {
      setDraftInvoice(buildDraftInvoice(`INV-${Date.now()}`))
    }
    setShowForm(true)
  }

  const openEditModal = (invoice) => {
    setFormMode('edit')
    setFormErrors({})
    setEditingInvoiceId(invoice.id)
    setDraftInvoice({
      invoiceNumber: invoice.invoiceNumber,
      clientId: invoice.clientId,
      issueDate: dayjs(invoice.issueDate).format('YYYY-MM-DD'),
      dueDate: dayjs(invoice.dueDate).format('YYYY-MM-DD'),
      status: invoice.status,
      // Company branding (may be absent on older invoices)
      companyName: invoice.companyName || '',
      companyLogo: invoice.companyLogo || '',
      companyAddress: invoice.companyAddress || '',
      companyPhone: invoice.companyPhone || '',
      companyBusinessNumber: invoice.companyBusinessNumber || '',
      companyWebsite: invoice.companyWebsite || '',
      companyOwner: invoice.companyOwner || '',
      signatureImage: invoice.signatureImage || '',
      // Pricing configuration
      discountType: invoice.discountType,
      discountValue: invoice.discountValue,
      taxType: invoice.taxType,
      taxValue: invoice.taxValue,
      // Notes and payment link
      notes: invoice.notes || '',
      paymentLink: invoice.paymentLink || '',
      // Line items
      items: invoice.items.map((item) => ({
        id: item.id || crypto.randomUUID(),
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        discountType: item.discountType,
        discountValue: item.discountValue,
        taxType: item.taxType,
        taxValue: item.taxValue,
      })),
    })
    setShowForm(true)
  }

  const validateInvoice = (invoice) => {
    const errors = {}
    if (!invoice.invoiceNumber?.trim()) {
      errors.invoiceNumber = 'Invoice number is required.'
    }
    if (!invoice.clientId) {
      errors.clientId = 'Select a client.'
    }
    if (!invoice.issueDate) {
      errors.issueDate = 'Issue date is required.'
    }
    if (!invoice.dueDate) {
      errors.dueDate = 'Due date is required.'
    }
    if (invoice.issueDate && invoice.dueDate) {
      const issue = dayjs(invoice.issueDate)
      const due = dayjs(invoice.dueDate)
      if (due.isBefore(issue)) {
        errors.dueDate = 'Due date must be after the issue date.'
      }
    }
    if (!invoice.items?.length) {
      errors.items = { _error: 'At least one line item is required.' }
    } else {
      const itemErrors = {}
      invoice.items.forEach((item) => {
        const rowErrors = {}
        if (!item.description?.trim()) {
          rowErrors.description = 'Description required'
        }
        if (!item.quantity || Number(item.quantity) <= 0) {
          rowErrors.quantity = 'Quantity > 0'
        }
        if (item.unitPrice === undefined || Number(item.unitPrice) < 0) {
          rowErrors.unitPrice = 'Price must be positive'
        }
        if (Object.keys(rowErrors).length) {
          itemErrors[item.id] = rowErrors
        }
      })
      if (Object.keys(itemErrors).length) {
        errors.items = itemErrors
      }
    }
    return errors
  }

  const normalizePayload = (invoice) => ({
    invoiceNumber: invoice.invoiceNumber,
    clientId: Number(invoice.clientId),
    issueDate: new Date(invoice.issueDate).toISOString(),
    dueDate: new Date(invoice.dueDate).toISOString(),
    status: invoice.status,
    // Company branding
    companyName: invoice.companyName || '',
    companyLogo: invoice.companyLogo || '',
    companyAddress: invoice.companyAddress || '',
    companyPhone: invoice.companyPhone || '',
    companyBusinessNumber: invoice.companyBusinessNumber || '',
    companyWebsite: invoice.companyWebsite || '',
    companyOwner: invoice.companyOwner || '',
    // Free‑form notes and payment link
    notes: invoice.notes || '',
    paymentLink: invoice.paymentLink || '',
    // Pricing configuration
    discountType: invoice.discountType,
    discountValue: Number(invoice.discountValue) || 0,
    taxType: invoice.taxType,
    taxValue: Number(invoice.taxValue) || 0,
    // Line items
    items: invoice.items.map((item, index) => ({
      description: item.description.trim(),
      quantity: Number(item.quantity) || 0,
      unitPrice: Number(item.unitPrice) || 0,
      discountType: item.discountType,
      discountValue: Number(item.discountValue) || 0,
      taxType: item.taxType,
      taxValue: Number(item.taxValue) || 0,
      position: index + 1,
    })),
  })

  const handleSaveInvoice = async () => {
    const errors = validateInvoice(draftInvoice)
    setFormErrors(errors)
    if (Object.keys(errors).length) {
      return
    }
    setIsSaving(true)
    try {
      const payload = normalizePayload(draftInvoice)
      const response =
        formMode === 'edit'
          ? await updateInvoiceRequest(editingInvoiceId, payload)
          : await createInvoiceRequest(payload)
      setToast({ type: 'success', message: `Invoice ${formMode === 'edit' ? 'updated' : 'created'} successfully.` })
      setShowForm(false)
      setDraftInvoice(buildDraftInvoice())
      setEditingInvoiceId(null)
      setSelectedInvoice(response.data)
      const refreshed = await fetchInvoices(filters)
      setInvoices(refreshed.data || [])
      emitInvoiceMetricsRefresh()
    } catch (error) {
      setToast({ type: 'error', message: error.message || 'Unable to save invoice.' })
    } finally {
      setIsSaving(false)
    }
  }

  const handleDeleteInvoice = async (invoice) => {
    if (!window.confirm(`Delete invoice ${invoice.invoiceNumber}? This cannot be undone.`)) {
      return
    }
    try {
      await deleteInvoiceRequest(invoice.id)
      setToast({ type: 'success', message: 'Invoice deleted.' })
      const refreshed = await fetchInvoices(filters)
      setInvoices(refreshed.data || [])
      emitInvoiceMetricsRefresh()
      setSelectedInvoice((prev) => (prev?.id === invoice.id ? refreshed.data?.[0] || null : prev))
    } catch (error) {
      setToast({ type: 'error', message: error.message || 'Unable to delete invoice.' })
    }
  }

  const handleDuplicateInvoice = async (invoice) => {
    try {
      const response = await duplicateInvoiceRequest(invoice.id)
      setToast({ type: 'success', message: `Invoice duplicated (${response.data.invoiceNumber}).` })
      setSelectedInvoice(response.data)
      const refreshed = await fetchInvoices(filters)
      setInvoices(refreshed.data || [])
      emitInvoiceMetricsRefresh()
    } catch (error) {
      setToast({ type: 'error', message: error.message || 'Unable to duplicate invoice.' })
    }
  }

  const handleStatusChange = async (invoiceId, status) => {
    try {
      const response = await updateInvoiceStatusRequest(invoiceId, status)
      setToast({ type: 'success', message: 'Status updated.' })
      setSelectedInvoice(response.data)
      const refreshed = await fetchInvoices(filters)
      setInvoices(refreshed.data || [])
      emitInvoiceMetricsRefresh()
    } catch (error) {
      setToast({ type: 'error', message: error.message || 'Unable to update status.' })
    }
  }

  const handleDownloadPdf = async (invoice) => {
    if (!invoice || !invoice.id) {
      setToast({ type: 'error', message: 'Invalid invoice data.' })
      return
    }
    
    try {
      setToast({ type: 'info', message: 'Generating PDF...' })
      console.log('Starting PDF download for invoice ID:', invoice.id)
      
      const blob = await downloadInvoicePdf(invoice.id)
      console.log('PDF blob received, size:', blob.size, 'type:', blob.type)
      
      if (!blob || blob.size === 0) {
        throw new Error('Received empty PDF file')
      }
      
      // Create download link
      const blobUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = blobUrl
      link.download = `${invoice.invoiceNumber || 'invoice'}.pdf`
      link.style.display = 'none'
      link.setAttribute('download', `${invoice.invoiceNumber || 'invoice'}.pdf`)
      
      // Append to body (required for some browsers)
      document.body.appendChild(link)
      
      // Trigger download
      link.click()
      console.log('Download link clicked')
      
      // Clean up after a delay to ensure download starts
      setTimeout(() => {
        if (document.body.contains(link)) {
          document.body.removeChild(link)
        }
        URL.revokeObjectURL(blobUrl)
        console.log('Cleanup completed')
      }, 200)
      
      setToast({ type: 'success', message: 'PDF downloaded successfully.' })
    } catch (error) {
      console.error('PDF download error:', error)
      const errorMessage = error.message || 'Unable to download PDF. Please check the console for details.'
      setToast({ type: 'error', message: errorMessage })
    }
  }

  const handleDownloadExcel = async (invoice) => {
    try {
      setToast({ type: 'info', message: 'Generating Excel file...' })
      const blob = await downloadInvoiceExcel(invoice.id)
      
      // Create download link
      const blobUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = blobUrl
      link.download = `${invoice.invoiceNumber || 'invoice'}.xlsx`
      link.style.display = 'none'
      
      // Append to body, click, then remove
      document.body.appendChild(link)
      link.click()
      
      // Clean up after a short delay
      setTimeout(() => {
        document.body.removeChild(link)
        URL.revokeObjectURL(blobUrl)
      }, 100)
      
      setToast({ type: 'success', message: 'Excel file downloaded successfully.' })
    } catch (error) {
      console.error('Excel download error:', error)
      setToast({ type: 'error', message: error.message || 'Unable to download Excel. Please check the console for details.' })
    }
  }

  const handleSendEmail = async () => {
    if (!selectedInvoice) return
    let recipient = emailForm.to?.trim()
    if (!recipient) {
      const resolved = await resolveClientContact(['email'])
      if (resolved?.value) {
        recipient = resolved.value
        setEmailForm((prev) => ({ ...prev, to: resolved.value }))
      }
    }
    if (!recipient) {
      setToast({ type: 'error', message: 'Recipient email is required.' })
      return
    }
    setSendingEmail(true)
    try {
      await sendInvoiceEmail(selectedInvoice.id, { ...emailForm, to: recipient })
      setToast({ type: 'success', message: 'Invoice email queued.' })
      setShowSendModal(false)
      // Refresh invoice to get updated send history
      const refreshed = await fetchInvoice(selectedInvoice.id)
      setSelectedInvoice(refreshed.data)
    } catch (error) {
      setToast({ type: 'error', message: error.message || 'Unable to send email.' })
    } finally {
      setSendingEmail(false)
    }
  }

  const handleSendSms = async () => {
    if (!selectedInvoice) return
    let recipient = smsForm.to?.trim()
    if (!recipient) {
      const resolved = await resolveClientContact(['phone', 'whatsapp', 'whatsappNumber', 'whatsappPhone'])
      if (resolved?.value) {
        recipient = resolved.value
        setSmsForm((prev) => ({ ...prev, to: resolved.value }))
      }
    }
    if (!recipient) {
      setToast({ type: 'error', message: 'Recipient phone number is required.' })
      return
    }
    setSendingSms(true)
    try {
      await sendInvoiceSms(selectedInvoice.id, { ...smsForm, to: recipient })
      setToast({ type: 'success', message: 'Invoice SMS queued.' })
      setShowSendModal(false)
      // Refresh invoice to get updated send history
      const refreshed = await fetchInvoice(selectedInvoice.id)
      setSelectedInvoice(refreshed.data)
    } catch (error) {
      setToast({ type: 'error', message: error.message || 'Unable to send SMS.' })
    } finally {
      setSendingSms(false)
    }
  }

  const handleSendWhatsapp = async () => {
    if (!selectedInvoice) return
    let recipient = whatsappForm.to?.trim()
    if (!recipient) {
      const resolved = await resolveClientContact(['whatsapp', 'whatsappNumber', 'whatsappPhone', 'phone'])
      if (resolved?.value) {
        recipient = resolved.value
        setWhatsappForm((prev) => ({ ...prev, to: resolved.value }))
      }
    }
    if (!recipient) {
      setToast({ type: 'error', message: 'Recipient phone number is required.' })
      return
    }
    setSendingWhatsapp(true)
    try {
      await sendInvoiceWhatsapp(selectedInvoice.id, { ...whatsappForm, to: recipient })
      setToast({ type: 'success', message: 'WhatsApp message queued.' })
      setShowSendModal(false)
      // Refresh invoice to get updated send history
      const refreshed = await fetchInvoice(selectedInvoice.id)
      setSelectedInvoice(refreshed.data)
    } catch (error) {
      setToast({ type: 'error', message: error.message || 'Unable to send WhatsApp message.' })
    } finally {
      setSendingWhatsapp(false)
    }
  }

  const handleGeneratePaymentLink = async () => {
    if (!selectedInvoice) return
    setGeneratingPaymentLink(true)
    try {
      const response = await generateInvoicePaymentLink(selectedInvoice.id)
      const link = response?.data?.paymentLink || response?.paymentLink || ''
      if (!link) {
        throw new Error('Payment link not returned by server.')
      }
      setPaymentLink(link)
      setSelectedInvoice((previous) =>
        previous && previous.id === selectedInvoice.id ? { ...previous, paymentLink: link } : previous,
      )
      setToast({ type: 'success', message: 'Secure payment link generated.' })
    } catch (error) {
      setToast({ type: 'error', message: error.message || 'Unable to generate payment link.' })
    } finally {
      setGeneratingPaymentLink(false)
    }
  }

  const handleCreateClient = async (clientPayload) => {
    // Create a new customer in the unified PHP customers table so that:
    // - They appear in the Customers page
    // - They are available in the "Select client" dropdown for future invoices
    const response = await createCustomerRequest(clientPayload)

    // The API may wrap the created record as { customer } or { data }.
    const created = response?.customer || response?.data || response

    if (created && created.id != null) {
      setClients((prev) => [...prev, created])
      emitInvoiceMetricsRefresh()
    }

    return created
  }

  return (
    <MainLayout>
      <div className="space-y-8 text-white">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-white/10 bg-gradient-to-br from-white/15 via-white/5 to-transparent p-6 shadow-[0_25px_80px_rgba(9,7,30,0.55)]">
          <div>
            <p className="text-xs uppercase tracking-[0.5em] text-white/60">Invoice operations</p>
            <h1 className="mt-2 text-3xl font-semibold">Invoices</h1>
            <p className="mt-2 max-w-2xl text-sm text-white/70">
              Craft invoices with granular discounts, live tax calculations, and instant exports. Filter, search, duplicate, or send invoices in one place.
            </p>
          </div>
          <button
            onClick={openCreateModal}
            className="inline-flex items-center rounded-2xl bg-white px-4 py-2 text-sm font-semibold text-[#120625] transition hover:bg-white/90"
          >
            <FilePlus2 className="mr-2 h-4 w-4" />
            New Invoice
          </button>
        </header>

        {toast ? (
          <div
            className={`rounded-2xl border px-4 py-3 text-sm ${
              toast.type === 'error' ? 'border-rose-500/40 bg-rose-500/10 text-rose-100' : 'border-emerald-400/40 bg-emerald-500/10 text-emerald-100'
            }`}
          >
            {toast.message}
          </div>
        ) : null}

        <section className="space-y-4 rounded-3xl border border-white/10 bg-white/5 p-6">
          <div className="grid gap-4 md:grid-cols-4">
            <div className="md:col-span-2">
              <label className="text-xs uppercase tracking-[0.4em] text-white/50">Search</label>
              <div className="mt-2 flex items-center gap-2 rounded-2xl border border-white/10 bg-[#0c051d]/70 px-3">
                <Search className="h-4 w-4 text-white/50" />
                <input
                  type="text"
                  value={filters.search}
                  onChange={(event) => handleFilterChange('search', event.target.value)}
                  placeholder="Search by invoice number, client, or country"
                  className="w-full bg-transparent py-3 text-sm text-white placeholder:text-white/40 focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="text-xs uppercase tracking-[0.4em] text-white/50">Status</label>
              <select
                value={filters.status}
                onChange={(event) => handleFilterChange('status', event.target.value)}
                className="mt-2 w-full rounded-2xl border border-white/10 bg-[#0c051d]/70 px-3 py-3 text-sm text-white focus:outline-none"
              >
                {statusOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs uppercase tracking-[0.4em] text-white/50">Client</label>
              <select
                value={filters.clientId}
                onChange={(event) => handleFilterChange('clientId', event.target.value)}
                className="mt-2 w-full rounded-2xl border border-white/10 bg-[#0c051d]/70 px-3 py-3 text-sm text-white focus:outline-none"
              >
                <option value="">All clients</option>
                {clients.map((client) => (
                  <option key={client.id} value={client.id}>
                    {client.name}
                    {client.country ? ` (${client.country})` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-4">
            <div>
              <label className="text-xs uppercase tracking-[0.4em] text-white/50">Year</label>
              <select
                value={filters.year}
                onChange={(event) => handleFilterChange('year', event.target.value)}
                className="mt-2 w-full rounded-2xl border border-white/10 bg-[#0c051d]/70 px-3 py-3 text-sm text-white focus:outline-none"
              >
                <option value="">All years</option>
                {availableYears.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs uppercase tracking-[0.4em] text-white/50">From</label>
              <input
                type="date"
                value={filters.from}
                onChange={(event) => handleFilterChange('from', event.target.value)}
                className="mt-2 w-full rounded-2xl border border-white/10 bg-[#0c051d]/70 px-3 py-3 text-sm text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs uppercase tracking-[0.4em] text-white/50">To</label>
              <input
                type="date"
                value={filters.to}
                onChange={(event) => handleFilterChange('to', event.target.value)}
                className="mt-2 w-full rounded-2xl border border-white/10 bg-[#0c051d]/70 px-3 py-3 text-sm text-white focus:outline-none"
              />
            </div>
            <div className="flex items-end justify-end">
              <button
                onClick={() =>
                  setFilters({
                    search: '',
                    status: '',
                    clientId: '',
                    year: '',
                    from: '',
                    to: '',
                  })
                }
                className="inline-flex w-full items-center justify-center rounded-2xl border border-white/10 px-3 py-3 text-sm text-white/80 hover:bg-white/10"
              >
                <RefreshCw className="mr-2 h-4 w-4" />
                Reset filters
              </button>
            </div>
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-3">
          <SummaryCard label="Outstanding" value={outstandingTotal} sublabel="Draft, pending, and overdue invoices" />
          <SummaryCard
            label="Paid (this view)"
            value={invoices
              .filter((invoice) => invoice.status === 'paid')
              .reduce((sum, invoice) => sum + (invoice.totals?.grandTotal || 0), 0)}
            sublabel="Settled within the applied filters"
          />
          <SummaryCard label="Invoices loaded" value={invoices.length || 0} sublabel="Total entries in table below" />
        </section>

        <section className="">
          <div className="rounded-3xl border border-white/10 bg-[#0b061c]/90 p-6 lg:col-span-2">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.4em] text-white/50">Invoice list</p>
                <h2 className="mt-2 text-xl font-semibold">All invoices</h2>
              </div>
              <button
                onClick={() => handleFilterChange('search', '')}
                className="inline-flex items-center rounded-2xl border border-white/10 px-3 py-2 text-xs text-white/70 hover:bg-white/10"
              >
                <ArrowUpDown className="mr-2 h-4 w-4" />
                Sorted by issue date
              </button>
            </div>
            <div className="mt-6 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="text-xs uppercase tracking-[0.3em] text-white/40">
                    <th className="pb-3">Invoice</th>
                    <th className="pb-3">Client</th>
                    <th className="pb-3">Issued</th>
                    <th className="pb-3 text-right">Total</th>
                    <th className="pb-3 text-right">Status</th>
                    <th className="pb-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-white/60">
                        <Loader2 className="mx-auto h-6 w-6 animate-spin text-white/60" />
                      </td>
                    </tr>
                  ) : invoices.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-white/60">
                        No invoices match the filters.
                      </td>
                    </tr>
                  ) : (
                    invoices.map((invoice) => (
                      <tr key={invoice.id} className="text-white/80">
                        <td className="py-4">
                          <p className="font-semibold text-white">{invoice.invoiceNumber}</p>
                          <p className="text-xs text-white/50">Due {dayjs(invoice.dueDate).format('MMM D')}</p>
                        </td>
                        <td className="py-4">
                          <p className="font-semibold">
                            {invoice.client?.name}
                            {invoice.client?.country ? ` (${invoice.client.country})` : ''}
                          </p>
                          <p className="text-xs text-white/50">{invoice.client?.email}</p>
                        </td>
                        <td className="py-4 text-white/70">{dayjs(invoice.issueDate).format('MMM D, YYYY')}</td>
                        <td className="py-4 text-right font-semibold text-white">
                          ${invoice.totals?.grandTotal?.toFixed(2) ?? '0.00'}
                        </td>
                        <td className="py-4 text-right">
                          <StatusBadge status={invoice.status} />
                        </td>
                        <td className="py-4">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => setSelectedInvoice(invoice)}
                              className="rounded-full border border-white/20 p-2 text-white/70 hover:text-white"
                              title="View"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => openEditModal(invoice)}
                              className="rounded-full border border-white/20 p-2 text-white/70 hover:text-white"
                              title="Edit"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleDuplicateInvoice(invoice)}
                              className="rounded-full border border-white/20 p-2 text-white/70 hover:text-white"
                              title="Duplicate"
                            >
                              <Repeat className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleDownloadPdf(invoice)}
                              className="rounded-full border border-white/20 p-2 text-white/70 hover:text-white"
                              title="PDF"
                            >
                              <Download className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteInvoice(invoice)}
                              className="rounded-full border border-white/20 p-2 text-white/70 hover:text-white"
                              title="Delete"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-4 mt-6 rounded-3xl border border-white/10 bg-[#0b061c]/90 p-6">
            <div>
              <p className="text-xs uppercase tracking-[0.4em] text-white/50">Status overview</p>
              <div className="mt-3 space-y-3">
                {statusTotals.map((entry) => (
                  <div key={entry.status} className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-sm">
                    <div>
                      <p className="font-semibold capitalize text-white">{entry.status}</p>
                      <p className="text-xs text-white/50">{entry.count} invoices</p>
                    </div>
                    <p className="text-right font-semibold text-white">${entry.total.toFixed(2)}</p>
                  </div>
                ))}
              </div>
            </div>

            {selectedInvoice ? (
              <div className="rounded-3xl border border-white/10 bg-[#070312]/80 p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs uppercase tracking-[0.4em] text-white/50">Selected invoice</p>
                    <h3 className="mt-2 text-lg font-semibold">{selectedInvoice.invoiceNumber}</h3>
                  </div>
                  <select
                    value={selectedInvoice.status}
                    onChange={(event) => handleStatusChange(selectedInvoice.id, event.target.value)}
                    className="rounded-2xl border border-white/10 bg-transparent px-3 py-2 text-sm text-white focus:outline-none"
                  >
                    {statusOptions
                      .filter((option) => option.value)
                      .map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                  </select>
                </div>
                <div className="mt-4 grid gap-4 text-sm text-white/70 md:grid-cols-2">
                  <div>
                    <p className="text-xs uppercase tracking-[0.3em] text-white/40">From</p>
                    <p className="mt-1 font-semibold text-white">{selectedInvoice.companyName || 'Your business'}</p>
                    {selectedInvoice.companyOwner ? <p>Owner: {selectedInvoice.companyOwner}</p> : null}
                    {selectedInvoice.companyBusinessNumber ? <p>Business No: {selectedInvoice.companyBusinessNumber}</p> : null}
                    {selectedInvoice.companyAddress ? <p>{selectedInvoice.companyAddress}</p> : null}
                    {selectedInvoice.companyPhone ? <p>Phone: {selectedInvoice.companyPhone}</p> : null}
                    {selectedInvoice.companyWebsite ? <p>Website: {selectedInvoice.companyWebsite}</p> : null}
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-[0.3em] text-white/40">Bill To</p>
                    <p className="mt-1 font-semibold text-white">
                      {selectedInvoice.client?.name}
                      {selectedInvoice.client?.country ? ` (${selectedInvoice.client.country})` : ''}
                    </p>
                    <p>{selectedInvoice.client?.email}</p>
                    <p>{selectedInvoice.client?.phone}</p>
                    <p>{selectedInvoice.client?.address}</p>
                  </div>
                </div>
                <p className="mt-3 text-xs text-white/50">
                  Issued {dayjs(selectedInvoice.issueDate).format('MMM D, YYYY')} • Due {dayjs(selectedInvoice.dueDate).format('MMM D, YYYY')}
                </p>
                <div className="mt-4 space-y-2 rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-white/70">
                  <p className="flex items-center justify-between">
                    <span>Subtotal</span>
                    <span className="font-semibold text-white">${selectedInvoice.totals?.subtotal?.toFixed(2)}</span>
                  </p>
                  <p className="flex items-center justify-between">
                    <span>Discounts</span>
                    <span className="font-semibold text-white">-${selectedInvoice.totals?.discount?.toFixed(2)}</span>
                  </p>
                  <p className="flex items-center justify-between">
                    <span>Tax</span>
                    <span className="font-semibold text-white">${selectedInvoice.totals?.tax?.toFixed(2)}</span>
                  </p>
                  <p className="flex items-center justify-between text-lg">
                    <span className="text-white/60">Grand total</span>
                    <span className="font-semibold text-white">${selectedInvoice.totals?.grandTotal?.toFixed(2)}</span>
                  </p>
                </div>
                <div className="mt-4 space-y-3">
                  <div>
                    <label className="text-xs uppercase tracking-[0.3em] text-white/40">Download</label>
                    <select
                      value={downloadFormat}
                      onChange={async (event) => {
                        const value = event.target.value
                        setDownloadFormat(value)
                        if (!value) return
                        if (value === 'pdf') {
                          await handleDownloadPdf(selectedInvoice)
                        } else if (value === 'excel') {
                          await handleDownloadExcel(selectedInvoice)
                        }
                        setDownloadFormat('')
                      }}
                      className="mt-2 w-full rounded-2xl border border-white/10 bg-transparent px-3 py-2 text-sm text-white focus:outline-none"
                    >
                      <option value="">Select format</option>
                      <option value="pdf">PDF</option>
                      <option value="excel">Excel</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs uppercase tracking-[0.3em] text-white/40">Send invoice</label>
                    <div className="flex flex-col gap-2">
                      <button
                        onClick={() => {
                          setSendChannel('email')
                          setShowSendModal(true)
                        }}
                        className="flex w-full items-center justify-center rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-semibold text-white/80 hover:bg-white/10"
                      >
                        <Mail className="mr-2 h-4 w-4" />
                        Send via Email
                      </button>
                      <button
                        onClick={() => {
                          setSendChannel('sms')
                          setShowSendModal(true)
                        }}
                        className="flex w-full items-center justify-center rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-semibold text-white/80 hover:bg-white/10"
                      >
                        Send via SMS
                      </button>
                      <button
                        onClick={() => {
                          setSendChannel('whatsapp')
                          setShowSendModal(true)
                        }}
                        className="flex w-full items-center justify-center rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-semibold text-white/80 hover:bg-white/10"
                      >
                        Send via WhatsApp
                      </button>
                    </div>
                    {selectedInvoice.sendHistory && selectedInvoice.sendHistory.length > 0 ? (
                      <div className="mt-3 rounded-2xl border border-white/10 bg-white/5 p-3">
                        <p className="mb-2 text-xs uppercase tracking-[0.3em] text-white/40">Send History</p>
                        <div className="space-y-2">
                          {selectedInvoice.sendHistory.map((entry) => (
                            <div key={entry.id} className="flex items-center justify-between rounded-xl border border-white/5 bg-white/5 px-2 py-1 text-xs">
                              <div>
                                <span className="font-semibold capitalize text-white/80">{entry.channel}</span>
                                <span className="ml-2 text-white/50">to {entry.recipient}</span>
                              </div>
                              <span className="text-white/40">{dayjs(entry.sentAt).format('MMM D, h:mm A')}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}
                    <div className="mt-3 space-y-2 rounded-2xl border border-dashed border-emerald-400/40 bg-emerald-500/5 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs uppercase tracking-[0.3em] text-emerald-200">Payment link</span>
                        <button
                          type="button"
                          onClick={handleGeneratePaymentLink}
                          disabled={generatingPaymentLink}
                          className="rounded-2xl border border-emerald-400/60 px-3 py-1 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/10 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {generatingPaymentLink ? 'Generating…' : 'Generate link'}
                        </button>
                      </div>
                      {paymentLink ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            readOnly
                            value={paymentLink}
                            className="flex-1 rounded-2xl border border-emerald-400/40 bg-transparent px-3 py-2 text-xs text-emerald-50"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(paymentLink)
                              setToast({ type: 'success', message: 'Payment link copied to clipboard.' })
                            }}
                            className="rounded-2xl border border-emerald-400/60 px-3 py-2 text-xs text-emerald-100 hover:bg-emerald-500/10"
                          >
                            Copy
                          </button>
                        </div>
                      ) : (
                        <p className="text-xs text-emerald-200/80">Generate a secure payment link to share with the client.</p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-3xl border border-white/10 bg-[#070312]/80 p-5 text-sm text-white/60">
                Select an invoice from the table to view details, update the status, send reminders, or download a PDF.
              </div>
            )}
          </div>
        </section>
      </div>

      <InvoiceFormModal
        open={showForm}
        mode={formMode}
        invoice={draftInvoice}
        totals={totals}
        clients={clients}
        errors={formErrors}
        isSaving={isSaving}
        editingInvoiceId={editingInvoiceId}
        onClose={() => setShowForm(false)}
        onChange={setDraftInvoice}
        onSubmit={handleSaveInvoice}
        onCreateClient={handleCreateClient}
        onDownloadPdf={handleDownloadPdf}
        onDownloadExcel={handleDownloadExcel}
      />

      {showSendModal && selectedInvoice ? (
        <SendInvoiceModal
          open={showSendModal}
          channel={sendChannel}
          invoice={selectedInvoice}
          emailForm={emailForm}
          smsForm={smsForm}
          whatsappForm={whatsappForm}
          onClose={() => setShowSendModal(false)}
          onEmailChange={setEmailForm}
          onSmsChange={setSmsForm}
          onWhatsappChange={setWhatsappForm}
          onSendEmail={handleSendEmail}
          onSendSms={handleSendSms}
          onSendWhatsapp={handleSendWhatsapp}
          sendingEmail={sendingEmail}
          sendingSms={sendingSms}
          sendingWhatsapp={sendingWhatsapp}
        />
      ) : null}
    </MainLayout>
  )
}

const InvoiceFormModal = ({ open, mode, invoice, totals, clients, errors, isSaving, editingInvoiceId, onClose, onChange, onSubmit, onCreateClient, onDownloadPdf, onDownloadExcel }) => {
  const [showClientForm, setShowClientForm] = useState(false)
  const [clientForm, setClientForm] = useState(initialClientForm)
  const [creatingClient, setCreatingClient] = useState(false)
  const [clientError, setClientError] = useState('')
  const [downloadFormat, setDownloadFormat] = useState('')
  const [showBusinessDetails, setShowBusinessDetails] = useState(
    () =>
      !!(
        invoice.companyAddress ||
        invoice.companyPhone ||
        invoice.companyBusinessNumber ||
        invoice.companyWebsite ||
        invoice.companyOwner
      ),
  )
  const selectedClient = useMemo(
    () => clients.find((client) => String(client.id) === String(invoice.clientId)),
    [clients, invoice.clientId],
  )

  useEffect(() => {
    if (!open) {
      setShowClientForm(false)
      setClientForm(initialClientForm)
      setClientError('')
    }
  }, [open])

  if (!open) return null

  const updateInvoiceField = (field, value) => {
    onChange((prev) => ({ ...prev, [field]: value }))
  }

  const updateItem = (id, field, value) => {
    onChange((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.id === id
          ? {
              ...item,
              [field]: ['quantity', 'unitPrice', 'discountValue', 'taxValue'].includes(field) ? Number(value) : value,
            }
          : item,
      ),
    }))
  }

  const addLineItem = () => {
    onChange((prev) => ({ ...prev, items: [...prev.items, newLineItem()] }))
  }

  const removeLineItem = (id) => {
    onChange((prev) => ({
      ...prev,
      items: prev.items.length === 1 ? prev.items : prev.items.filter((item) => item.id !== id),
    }))
  }

  const moveLineItem = (index, direction) => {
    onChange((prev) => {
      const items = [...prev.items]
      const newIndex = index + direction
      if (newIndex < 0 || newIndex >= items.length) {
        return prev
      }
      const [removed] = items.splice(index, 1)
      items.splice(newIndex, 0, removed)
      return { ...prev, items }
    })
  }

  const handleCreateClient = async (event) => {
    event.preventDefault()
    setCreatingClient(true)
    setClientError('')
    try {
      const newClient = await onCreateClient(clientForm)
      updateInvoiceField('clientId', newClient.id)
      setClientForm(initialClientForm)
      setShowClientForm(false)
    } catch (error) {
      setClientError(error.message || 'Unable to create client.')
    } finally {
      setCreatingClient(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur">
      <div className="max-h-[95vh] w-full max-w-5xl overflow-y-auto rounded-3xl border border-white/10 bg-[#0b061c] p-6 text-white shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.4em] text-white/50">{mode === 'edit' ? 'Edit invoice' : 'New invoice'}</p>
            <h2 className="mt-2 text-2xl font-semibold">{invoice.invoiceNumber || 'Draft invoice'}</h2>
            {selectedClient?.name ? (
              <p className="mt-1 text-sm text-white/60">Bill To: {selectedClient.name}</p>
            ) : null}
          </div>
          <button onClick={onClose} className="rounded-full border border-white/20 px-3 py-1 text-sm text-white/70 hover:bg-white/10">
            Close
          </button>
        </div>

        <form
          className="mt-6 space-y-8"
          onSubmit={(event) => {
            event.preventDefault()
            onSubmit()
          }}
        >
          <section className="rounded-3xl border border-white/10 bg-white/5 p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.4em] text-white/50">Bill To</p>
                <h3 className="text-lg font-semibold">Client details</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowClientForm((prev) => !prev)}
                className="rounded-2xl border border-white/10 px-3 py-2 text-xs text-white/80 hover:bg-white/10"
              >
                {showClientForm ? 'Hide form' : 'New client'}
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <label className="text-sm text-white/70">
                Client
                <select
                  value={invoice.clientId}
                  onChange={(event) => updateInvoiceField('clientId', event.target.value)}
                  className="mt-2 w-full rounded-2xl border border-white/10 bg-[#090415]/60 px-3 py-3 text-white focus:outline-none"
                >
                  <option value="">Select client</option>
                  {clients.map((client) => (
                    <option value={client.id} key={client.id}>
                      {client.name}
                      {client.country ? ` (${client.country})` : ''}
                    </option>
                  ))}
                </select>
                {errors.clientId ? <p className="mt-1 text-xs text-rose-300">{errors.clientId}</p> : null}
              </label>
              <div className="rounded-2xl border border-white/10 bg-[#070312]/70 p-4">
                {selectedClient ? (
                  <div className="grid gap-3 md:grid-cols-2 text-sm text-white/70">
                    <label className="md:col-span-2 text-xs uppercase tracking-[0.3em] text-white/40">
                      Name
                      <input
                        type="text"
                        value={selectedClient.name || ''}
                        readOnly
                        className="mt-1 w-full rounded-2xl border border-white/10 bg-[#05020d] px-3 py-2 text-sm text-white/80"
                      />
                    </label>
                    <label className="text-xs uppercase tracking-[0.3em] text-white/40">
                      Email
                      <input
                        type="text"
                        value={selectedClient.email || ''}
                        readOnly
                        className="mt-1 w-full rounded-2xl border border-white/10 bg-[#05020d] px-3 py-2 text-sm text-white/80"
                      />
                    </label>
                    <label className="text-xs uppercase tracking-[0.3em] text-white/40">
                      Phone
                      <input
                        type="text"
                        value={selectedClient.phone || ''}
                        readOnly
                        className="mt-1 w-full rounded-2xl border border-white/10 bg-[#05020d] px-3 py-2 text-sm text-white/80"
                      />
                    </label>
                    <label className="text-xs uppercase tracking-[0.3em] text-white/40">
                      Country
                      <input
                        type="text"
                        value={selectedClient.country || ''}
                        readOnly
                        className="mt-1 w-full rounded-2xl border border-white/10 bg-[#05020d] px-3 py-2 text-sm text-white/80"
                      />
                    </label>
                    <label className="md:col-span-2 text-xs uppercase tracking-[0.3em] text-white/40">
                      Address
                      <textarea
                        rows={2}
                        value={selectedClient.address || ''}
                        readOnly
                        className="mt-1 w-full rounded-2xl border border-white/10 bg-[#05020d] px-3 py-2 text-sm text-white/80"
                      />
                    </label>
                  </div>
                ) : (
                  <p className="text-sm text-white/50">Select or create a client to preview their details.</p>
                )}
              </div>

              {showClientForm ? (
                <div className="rounded-2xl border border-dashed border-white/20 p-4">
                  <p className="text-sm font-semibold">New client</p>
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    {['name', 'email', 'phone', 'country'].map((field) => (
                      <label key={field} className="text-xs uppercase tracking-[0.3em] text-white/40">
                        {field}
                        <input
                          type="text"
                          value={clientForm[field]}
                          onChange={(event) => setClientForm((prev) => ({ ...prev, [field]: event.target.value }))}
                          className="mt-1 w-full rounded-2xl border border-white/10 bg-transparent px-3 py-2 text-sm text-white focus:outline-none"
                        />
                      </label>
                    ))}
                    <label className="md:col-span-2 text-xs uppercase tracking-[0.3em] text-white/40">
                      address
                      <textarea
                        rows={2}
                        value={clientForm.address}
                        onChange={(event) => setClientForm((prev) => ({ ...prev, address: event.target.value }))}
                        className="mt-1 w-full rounded-2xl border border-white/10 bg-transparent px-3 py-2 text-sm text-white focus:outline-none"
                      />
                    </label>
                  </div>
                  {clientError ? <p className="mt-2 text-xs text-rose-400">{clientError}</p> : null}
                  <div className="mt-3 flex justify-end">
                    <button
                      type="button"
                      onClick={handleCreateClient}
                      disabled={creatingClient}
                      className="inline-flex items-center rounded-2xl bg-white/90 px-3 py-2 text-xs font-semibold text-[#090415] hover:bg-white disabled:opacity-60"
                    >
                      {creatingClient ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
                      Save client
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </section>

          <section className="rounded-3xl border border-white/10 bg-white/5 p-5">
            <p className="text-xs uppercase tracking-[0.4em] text-white/50">From</p>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <label className="text-sm text-white/70">
                Company name
                <input
                  type="text"
                  value={invoice.companyName || ''}
                  onChange={(event) => updateInvoiceField('companyName', event.target.value)}
                  placeholder="Your business name"
                  className="mt-2 w-full rounded-2xl border border-white/10 bg-transparent px-3 py-3 text-white focus:outline-none"
                />
              </label>
              <div className="md:col-span-2 mt-2 flex items-center justify-between rounded-2xl border border-white/10 bg-[#090415]/60 px-3 py-2 text-xs text-white/70">
                <span>Additional business details</span>
                <button
                  type="button"
                  onClick={() => setShowBusinessDetails((prev) => !prev)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition ${
                    showBusinessDetails ? 'bg-emerald-500' : 'bg-white/20'
                  }`}
                  aria-pressed={showBusinessDetails}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${
                      showBusinessDetails ? 'translate-x-5' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
              {showBusinessDetails ? (
                <div className="md:col-span-2 grid gap-4 md:grid-cols-2">
                  <label className="text-sm text-white/70">
                    Address
                    <textarea
                      rows={2}
                      value={invoice.companyAddress || ''}
                      onChange={(event) => updateInvoiceField('companyAddress', event.target.value)}
                      className="mt-2 w-full rounded-2xl border border-white/10 bg-transparent px-3 py-3 text-white focus:outline-none"
                    />
                  </label>
                  <label className="text-sm text-white/70">
                    Phone
                    <input
                      type="text"
                      value={invoice.companyPhone || ''}
                      onChange={(event) => updateInvoiceField('companyPhone', event.target.value)}
                      className="mt-2 w-full rounded-2xl border border-white/10 bg-transparent px-3 py-3 text-white focus:outline-none"
                    />
                  </label>
                  <label className="text-sm text-white/70">
                    Business Number
                    <input
                      type="text"
                      value={invoice.companyBusinessNumber || ''}
                      onChange={(event) => updateInvoiceField('companyBusinessNumber', event.target.value)}
                      className="mt-2 w-full rounded-2xl border border-white/10 bg-transparent px-3 py-3 text-white focus:outline-none"
                    />
                  </label>
                  <label className="text-sm text-white/70">
                    Website
                    <input
                      type="text"
                      value={invoice.companyWebsite || ''}
                      onChange={(event) => updateInvoiceField('companyWebsite', event.target.value)}
                      className="mt-2 w-full rounded-2xl border border-white/10 bg-transparent px-3 py-3 text-white focus:outline-none"
                    />
                  </label>
                  <label className="text-sm text-white/70">
                    Owner
                    <input
                      type="text"
                      value={invoice.companyOwner || ''}
                      onChange={(event) => updateInvoiceField('companyOwner', event.target.value)}
                      className="mt-2 w-full rounded-2xl border border-white/10 bg-transparent px-3 py-3 text-white focus:outline-none"
                    />
                  </label>
                </div>
              ) : null}
              <div className="text-sm text-white/70">
                <span>Company logo</span>
                <div className="mt-2 flex items-center gap-3">
                  <div className="flex-1 rounded-2xl border border-dashed border-white/20 bg-[#090415]/60 p-3 text-xs text-white/60">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(event) => {
                        const file = event.target.files?.[0]
                        if (!file) return
                        const reader = new FileReader()
                        reader.onloadend = () => {
                          updateInvoiceField('companyLogo', reader.result)
                        }
                        reader.readAsDataURL(file)
                      }}
                      className="block w-full text-xs text-white/70 file:mr-3 file:rounded-xl file:border-0 file:bg-white/90 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#120625] hover:file:bg-white"
                    />
                    <p className="mt-1 text-[10px] text-white/40">PNG or JPG, up to ~1MB. Shown on the invoice and PDF.</p>
                  </div>
                  {invoice.companyLogo ? (
                    <div className="h-12 w-12 overflow-hidden rounded-2xl border border-white/20 bg-[#05020d]">
                      <img src={invoice.companyLogo} alt="Company logo preview" className="h-full w-full object-contain" />
                    </div>
                  ) : null}
                </div>
              </div>
              <div className="text-sm text-white/70">
                <span>Signature image</span>
                <div className="mt-2 flex items-center gap-3">
                  <div className="flex-1 rounded-2xl border border-dashed border-white/20 bg-[#090415]/60 p-3 text-xs text-white/60">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(event) => {
                        const file = event.target.files?.[0]
                        if (!file) return
                        const reader = new FileReader()
                        reader.onloadend = () => {
                          updateInvoiceField('signatureImage', reader.result)
                        }
                        reader.readAsDataURL(file)
                      }}
                      className="block w-full text-xs text-white/70 file:mr-3 file:rounded-xl file:border-0 file:bg-white/90 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#120625] hover:file:bg-white"
                    />
                    <p className="mt-1 text-[10px] text-white/40">PNG or JPG, up to ~1MB. Embedded on PDF invoices.</p>
                  </div>
                  {invoice.signatureImage ? (
                    <div className="h-12 w-12 overflow-hidden rounded-2xl border border-white/20 bg-[#05020d]">
                      <img src={invoice.signatureImage} alt="Signature preview" className="h-full w-full object-contain" />
                    </div>
                  ) : null}
                </div>
              </div>
              <div className="text-sm text-white/70">
                <label className="text-xs uppercase tracking-[0.3em] text-white/40">Download</label>
                <select
                  value={downloadFormat}
                  onChange={async (event) => {
                    const value = event.target.value
                    setDownloadFormat(value)
                    if (!value) return
                    // For new invoices, we need to save first or use draft data
                    if (mode === 'create' && !editingInvoiceId) {
                      setToast({ type: 'error', message: 'Please save the invoice first before downloading.' })
                      setDownloadFormat('')
                      return
                    }
                    // For existing invoices, use the invoice ID
                    if (editingInvoiceId) {
                      if (value === 'pdf' && onDownloadPdf) {
                        await onDownloadPdf({ id: editingInvoiceId, invoiceNumber: invoice.invoiceNumber })
                      } else if (value === 'excel' && onDownloadExcel) {
                        await onDownloadExcel({ id: editingInvoiceId, invoiceNumber: invoice.invoiceNumber })
                      }
                    }
                    setDownloadFormat('')
                  }}
                  className="mt-2 w-full rounded-2xl border border-white/10 bg-transparent px-3 py-2 text-sm text-white focus:outline-none"
                >
                  <option value="">Select format</option>
                  <option value="pdf">PDF</option>
                  <option value="excel">Excel</option>
                </select>
              </div>
              <label className="text-sm text-white/70">
                Invoice number
                <input
                  type="text"
                  value={invoice.invoiceNumber}
                  onChange={(event) => updateInvoiceField('invoiceNumber', event.target.value)}
                  className="mt-2 w-full rounded-2xl border border-white/10 bg-transparent px-3 py-3 text-white focus:outline-none"
                />
                {errors.invoiceNumber ? <p className="mt-1 text-xs text-rose-300">{errors.invoiceNumber}</p> : null}
              </label>
              <label className="text-sm text-white/70">
                Status
                <select
                  value={invoice.status}
                  onChange={(event) => updateInvoiceField('status', event.target.value)}
                  className="mt-2 w-full rounded-2xl border border-white/10 bg-transparent px-3 py-3 text-white focus:outline-none"
                >
                  {statusOptions
                    .filter((option) => option.value)
                    .map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                </select>
              </label>
              <label className="text-sm text-white/70">
                Issue date
                <input
                  type="date"
                  value={invoice.issueDate}
                  onChange={(event) => updateInvoiceField('issueDate', event.target.value)}
                  className="mt-2 w-full rounded-2xl border border-white/10 bg-transparent px-3 py-3 text-white focus:outline-none"
                />
                {errors.issueDate ? <p className="mt-1 text-xs text-rose-300">{errors.issueDate}</p> : null}
              </label>
              <label className="text-sm text-white/70">
                Due date
                <input
                  type="date"
                  value={invoice.dueDate}
                  onChange={(event) => updateInvoiceField('dueDate', event.target.value)}
                  className="mt-2 w-full rounded-2xl border border-white/10 bg-transparent px-3 py-3 text-white focus:outline-none"
                />
                {errors.dueDate ? <p className="mt-1 text-xs text-rose-300">{errors.dueDate}</p> : null}
              </label>
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <label className="text-sm text-white/70">
                Invoice-level discount
                <div className="mt-2 flex gap-2">
                  <select
                    value={invoice.discountType}
                    onChange={(event) => updateInvoiceField('discountType', event.target.value)}
                    className="w-1/2 rounded-2xl border border-white/10 bg-transparent px-3 py-3 text-white focus:outline-none"
                  >
                    {discountTaxOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="0"
                    value={invoice.discountValue}
                    onChange={(event) => updateInvoiceField('discountValue', event.target.value)}
                    className="w-1/2 rounded-2xl border border-white/10 bg-transparent px-3 py-3 text-white focus:outline-none"
                  />
                </div>
              </label>
              <label className="text-sm text-white/70">
                Invoice-level tax
                <div className="mt-2 flex gap-2">
                  <select
                    value={invoice.taxType}
                    onChange={(event) => updateInvoiceField('taxType', event.target.value)}
                    className="w-1/2 rounded-2xl border border-white/10 bg-transparent px-3 py-3 text-white focus:outline-none"
                  >
                    {discountTaxOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="0"
                    value={invoice.taxValue}
                    onChange={(event) => updateInvoiceField('taxValue', event.target.value)}
                    className="w-1/2 rounded-2xl border border-white/10 bg-transparent px-3 py-3 text-white focus:outline-none"
                  />
                </div>
              </label>
            </div>

            <div className="mt-6">
              <p className="text-xs uppercase tracking-[0.3em] text-white/50">Line items</p>
              <div className="mt-3 overflow-x-auto rounded-2xl border border-white/10 bg-[#090415]/60">
                <table className="w-full text-sm">
                  <thead className="text-xs uppercase tracking-[0.2em] text-white/50">
                    <tr>
                      <th className="px-3 py-2 text-left">Item</th>
                      <th className="px-3 py-2 text-right">Quantity</th>
                      <th className="px-3 py-2 text-right">Price</th>
                      <th className="px-3 py-2 text-right">Total</th>
                      <th className="px-3 py-2" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {invoice.items.map((item, index) => {
                      const itemError = errors.items && (errors.items[item.id] || errors.items._error)
                      const rowTotal = (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0)
                      return (
                        <tr key={item.id}>
                          <td className="px-3 py-2 align-top">
                            <input
                              type="text"
                              value={item.description}
                              onChange={(event) => updateItem(item.id, 'description', event.target.value)}
                              placeholder="Item description"
                              className="w-full rounded-2xl border border-white/10 bg-[#05020d] px-3 py-2 text-sm text-white focus:outline-none"
                            />
                            {itemError?.description ? (
                              <p className="mt-1 text-xs text-rose-300">{itemError.description}</p>
                            ) : null}
                          </td>
                          <td className="px-3 py-2 align-top text-right">
                            <input
                              type="number"
                              min="0"
                              value={item.quantity}
                              onChange={(event) => updateItem(item.id, 'quantity', event.target.value)}
                              className="w-24 rounded-2xl border border-white/10 bg-[#05020d] px-3 py-2 text-right text-sm text-white focus:outline-none"
                            />
                            {itemError?.quantity ? (
                              <p className="mt-1 text-xs text-rose-300">{itemError.quantity}</p>
                            ) : null}
                          </td>
                          <td className="px-3 py-2 align-top text-right">
                            <input
                              type="number"
                              min="0"
                              value={item.unitPrice}
                              onChange={(event) => updateItem(item.id, 'unitPrice', event.target.value)}
                              className="w-28 rounded-2xl border border-white/10 bg-[#05020d] px-3 py-2 text-right text-sm text-white focus:outline-none"
                            />
                            {itemError?.unitPrice ? (
                              <p className="mt-1 text-xs text-rose-300">{itemError.unitPrice}</p>
                            ) : null}
                          </td>
                          <td className="px-3 py-2 align-top text-right">
                            <span className="inline-block min-w-[5rem] rounded-2xl border border-white/10 bg-[#05020d] px-3 py-2 text-sm font-semibold text-white">
                              ${rowTotal.toFixed(2)}
                            </span>
                          </td>
                          <td className="px-3 py-2 align-top">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => moveLineItem(index, -1)}
                                className="rounded-full border border-white/20 px-2 py-1 text-xs text-white/70 hover:bg-white/10 disabled:opacity-40"
                                disabled={index === 0}
                              >
                                ↑
                              </button>
                              <button
                                type="button"
                                onClick={() => moveLineItem(index, 1)}
                                className="rounded-full border border-white/20 px-2 py-1 text-xs text-white/70 hover:bg-white/10 disabled:opacity-40"
                                disabled={index === invoice.items.length - 1}
                              >
                                ↓
                              </button>
                              <button
                                type="button"
                                onClick={() => removeLineItem(item.id)}
                                className="rounded-full border border-rose-500/40 px-2 py-1 text-xs text-rose-200 hover:bg-rose-500/10"
                              >
                                ✕
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              {errors.items && errors.items._error ? (
                <p className="mt-2 text-xs text-rose-300">{errors.items._error}</p>
              ) : null}
              <div className="mt-3 flex justify-start">
                <button
                  type="button"
                  onClick={addLineItem}
                  className="inline-flex items-center rounded-2xl border border-white/20 px-3 py-2 text-xs text-white/80 hover:bg-white/10"
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Add line item
                </button>
              </div>
            </div>
          </section>

          <section className="rounded-3xl border border-white/10 bg-white/5 p-5">
            <p className="text-xs uppercase tracking-[0.4em] text-white/50">Summary & notes</p>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div className="space-y-3 rounded-2xl border border-white/10 bg-[#090415]/60 p-4">
                <div className="flex items-center justify-between text-sm text-white/70">
                  <span>Subtotal</span>
                  <span className="font-semibold text-white">${totals.subtotal.toFixed(2)}</span>
                </div>
                <div className="flex items-center justify-between text-sm text-white/70">
                  <span>Discounts</span>
                  <span className="font-semibold text-white">-${totals.totalDiscount.toFixed(2)}</span>
                </div>
                <div className="flex items-center justify-between text-sm text-white/70">
                  <span>Tax</span>
                  <span className="font-semibold text-white">${totals.totalTax.toFixed(2)}</span>
                </div>
                <div className="flex items-center justify-between border-t border-white/10 pt-3 text-lg">
                  <span className="text-white/70">Grand total</span>
                  <span className="font-semibold text-white">${totals.grandTotal.toFixed(2)}</span>
                </div>
              </div>
              <label className="text-sm text-white/70">
                Notes
                <textarea
                  rows={6}
                  value={invoice.notes}
                  onChange={(event) => updateInvoiceField('notes', event.target.value)}
                  className="mt-2 w-full rounded-2xl border border-white/10 bg-transparent px-3 py-3 text-white focus:outline-none"
                />
              </label>
            </div>
          </section>

          <div className="flex justify-end gap-3">
            <button type="button" onClick={onClose} className="rounded-2xl border border-white/20 px-4 py-2 text-sm text-white/80 hover:bg-white/10">
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center rounded-2xl bg-white/90 px-4 py-2 text-sm font-semibold text-[#120625] hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FilePlus2 className="mr-2 h-4 w-4" />}
              {mode === 'edit' ? 'Save changes' : 'Create invoice'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

const SendInvoiceModal = ({
  open,
  channel,
  invoice,
  emailForm,
  smsForm,
  whatsappForm,
  onClose,
  onEmailChange,
  onSmsChange,
  onWhatsappChange,
  onSendEmail,
  onSendSms,
  onSendWhatsapp,
  sendingEmail,
  sendingSms,
  sendingWhatsapp,
}) => {
  if (!open) return null

  const currentForm = channel === 'email' ? emailForm : channel === 'sms' ? smsForm : whatsappForm
  const setCurrentForm = channel === 'email' ? onEmailChange : channel === 'sms' ? onSmsChange : onWhatsappChange
  const handleSend = channel === 'email' ? onSendEmail : channel === 'sms' ? onSendSms : onSendWhatsapp
  const sending = channel === 'email' ? sendingEmail : channel === 'sms' ? sendingSms : sendingWhatsapp

  const channelLabels = {
    email: 'Email',
    sms: 'SMS',
    whatsapp: 'WhatsApp',
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#0b061c] p-6 text-white shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.4em] text-white/50">Send invoice</p>
            <h2 className="mt-2 text-xl font-semibold">Send via {channelLabels[channel]}</h2>
          </div>
          <button onClick={onClose} className="rounded-full border border-white/20 px-3 py-1 text-sm text-white/70 hover:bg-white/10">
            Close
          </button>
        </div>

        <div className="mt-6 space-y-4">
          <div>
            <label className="text-xs uppercase tracking-[0.3em] text-white/40">
              Recipient {channel === 'email' ? 'Email' : 'Phone'}
            </label>
            <input
              type={channel === 'email' ? 'email' : 'tel'}
              placeholder={channel === 'email' ? 'recipient@example.com' : '+1234567890'}
              value={currentForm.to}
              onChange={(event) => setCurrentForm((prev) => ({ ...prev, to: event.target.value }))}
              className="mt-2 w-full rounded-2xl border border-white/10 bg-transparent px-3 py-2 text-sm text-white focus:outline-none"
            />
          </div>
          <div>
            <label className="text-xs uppercase tracking-[0.3em] text-white/40">Message template</label>
            <textarea
              rows={4}
              value={currentForm.message}
              onChange={(event) => setCurrentForm((prev) => ({ ...prev, message: event.target.value }))}
              placeholder="Customize your message template..."
              className="mt-2 w-full rounded-2xl border border-white/10 bg-transparent px-3 py-2 text-sm text-white focus:outline-none"
            />
            <p className="mt-1 text-xs text-white/40">
              The invoice PDF will be attached. You can include a link to the Excel file or hosted invoice if available.
            </p>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-2xl border border-white/20 px-4 py-2 text-sm text-white/80 hover:bg-white/10"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSend}
              disabled={sending || !currentForm.to?.trim()}
              className="flex-1 rounded-2xl bg-white/90 px-4 py-2 text-sm font-semibold text-[#120625] hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {sending ? (
                <>
                  <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
                  Sending...
                </>
              ) : (
                `Send via ${channelLabels[channel]}`
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Invoices

