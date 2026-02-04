import MainLayout from '../components/MainLayout'
import {
  Users,
  FileText,
  BadgeDollarSign,
  AlertTriangle,
  TrendingUp,
  Activity,
  CheckCircle2,
  Gauge,
  BarChart3,
  Sparkles,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { getStoredUserSession } from '../utils/auth'
import { fetchCustomerCounts } from '../services/customerService'
import { fetchInvoiceStatusCounts, fetchInvoices } from '../services/invoiceService'

const monthSnapshots = [
  { title: 'Subscriptions', amount: '$0.00', meta: 'This month', indicator: '+0.0%', color: 'from-slate-900 via-slate-800 to-slate-900' },
  { title: 'Collections', amount: '$0.00', meta: 'This month', indicator: '↔ stable', color: 'from-purple-900 via-purple-800 to-purple-900' },
  { title: 'Refunds', amount: '$0.00', meta: 'This month', indicator: '-0.0%', color: 'from-rose-900 via-rose-800 to-rose-900' },
  { title: 'Adjustments', amount: '$0.00', meta: 'This month', indicator: 'No change', color: 'from-cyan-900 via-cyan-800 to-cyan-900' },
]

const invoiceStatusBreakdown = [
  { label: 'Draft', percent: 12, color: 'bg-slate-400' },
  { label: 'Pending', percent: 18, color: 'bg-amber-400' },
  { label: 'Overdue', percent: 6, color: 'bg-rose-500' },
  { label: 'Paid', percent: 44, color: 'bg-emerald-400' },
  { label: 'Unpaid', percent: 8, color: 'bg-orange-400' },
  { label: 'Partially Paid', percent: 4, color: 'bg-blue-400' },
  { label: 'Accepted', percent: 3, color: 'bg-indigo-400' },
  { label: 'Declined', percent: 3, color: 'bg-red-400' },
  { label: 'Expired', percent: 2, color: 'bg-slate-500' },
]

const pulseHighlights = [
  { title: 'No churn events detected', icon: CheckCircle2, tone: 'text-emerald-300', badge: 'Healthy' },
  { title: 'Cash runway stable at 12.4 months', icon: Gauge, tone: 'text-cyan-300', badge: 'Forecast' },
  { title: 'Automation saved 18h this week', icon: Sparkles, tone: 'text-indigo-300', badge: 'Ops' },
]

const Dashboard = () => {
  const [customerCounts, setCustomerCounts] = useState({ total: 0 })
  const [invoiceCounts, setInvoiceCounts] = useState({
    total: 0,
    paid: 0,
    unpaid: 0,
    byStatus: {
      draft: 0,
      pending: 0,
      overdue: 0,
      paid: 0,
    },
  })
  const [invoiceCountsLoading, setInvoiceCountsLoading] = useState(false)
  const [recentInvoices, setRecentInvoices] = useState([])
  const [recentInvoicesLoading, setRecentInvoicesLoading] = useState(false)

  const formatCount = (value) => new Intl.NumberFormat('en-US').format(Number(value) || 0)
  const formatCurrency = (value) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(value) || 0)
  const formatDate = (dateString) => {
    if (!dateString) return '—'
    const date = new Date(dateString)
    if (Number.isNaN(date.getTime())) return '—'
    return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
  }

  useEffect(() => {
    if (typeof window === 'undefined') return undefined

    const user = getStoredUserSession()
    if (!user || user.role === 'admin' || user.isAdmin === true) {
      return undefined
    }

    sessionStorage.setItem('preventBackToLogin', 'true')
    window.history.pushState(null, '', window.location.href)

    const handlePopState = () => {
      const stillAuthenticated = Boolean(getStoredUserSession())
      const preventBack = sessionStorage.getItem('preventBackToLogin')

      if (stillAuthenticated && preventBack === 'true') {
        window.history.pushState(null, '', window.location.href)
      } else {
        sessionStorage.removeItem('preventBackToLogin')
      }
    }

    const handleLogout = () => sessionStorage.removeItem('preventBackToLogin')

    window.addEventListener('popstate', handlePopState)
    window.addEventListener('userSessionChanged', handleLogout)

    return () => {
      window.removeEventListener('popstate', handlePopState)
      window.removeEventListener('userSessionChanged', handleLogout)
    }
  }, [])

  useEffect(() => {
    let isMounted = true

    const loadCounts = async () => {
      try {
        const response = await fetchCustomerCounts()
        if (isMounted && response?.counts) {
          setCustomerCounts({
            total: Number(response.counts.total ?? 0),
          })
        }
      } catch {
        if (isMounted) {
          setCustomerCounts((prev) => ({ ...prev, error: true }))
        }
      }
    }

    loadCounts()

    return () => {
      isMounted = false
    }
  }, [])

  const refreshInvoiceCounts = useCallback(async () => {
    setInvoiceCountsLoading(true)
    try {
      const response = await fetchInvoiceStatusCounts()
      const countsPayload = response?.counts || response?.data || response || {}
      setInvoiceCounts({
        total: Number(countsPayload.total ?? 0),
        paid: Number(countsPayload.paid ?? 0),
        unpaid: Number(countsPayload.unpaid ?? 0),
        byStatus: {
          draft: Number(countsPayload.byStatus?.draft ?? 0),
          pending: Number(countsPayload.byStatus?.pending ?? 0),
          overdue: Number(countsPayload.byStatus?.overdue ?? 0),
          paid: Number(countsPayload.byStatus?.paid ?? 0),
        },
      })
    } catch {
      setInvoiceCounts((prev) => ({ ...prev, error: true }))
    } finally {
      setInvoiceCountsLoading(false)
    }
  }, [])

  const refreshRecentInvoices = useCallback(async () => {
    setRecentInvoicesLoading(true)
    try {
      const response = await fetchInvoices({})
      const list = response?.data || []
      setRecentInvoices(list.slice(0, 8))
    } catch {
      setRecentInvoices([])
    } finally {
      setRecentInvoicesLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshInvoiceCounts()
    refreshRecentInvoices()
    if (typeof window === 'undefined') {
      return undefined
    }

    const handler = () => {
      refreshInvoiceCounts()
      refreshRecentInvoices()
    }
    window.addEventListener('invoiceMetricsRefresh', handler)
    return () => window.removeEventListener('invoiceMetricsRefresh', handler)
  }, [refreshInvoiceCounts, refreshRecentInvoices])

  const formattedTotalCustomers = new Intl.NumberFormat('en-US').format(customerCounts.total || 0)

  const invoiceHeadlineStats = [
    {
      title: 'Invoices',
      value: formatCount(invoiceCounts.total),
      detail: invoiceCountsLoading
        ? 'Refreshing counts...'
        : `Draft ${formatCount(invoiceCounts.byStatus.draft)} • Pending ${formatCount(invoiceCounts.byStatus.pending)} • Overdue ${formatCount(
            invoiceCounts.byStatus.overdue,
          )}`,
      accent: 'from-purple-500/30 via-purple-500/10 to-transparent border-purple-500/40',
      iconColor: 'text-purple-200',
      Icon: FileText,
    },
    {
      title: 'Paid invoices',
      value: formatCount(invoiceCounts.paid),
      detail: invoiceCountsLoading ? 'Refreshing counts...' : 'Cleared balances',
      accent: 'from-emerald-500/30 via-emerald-500/10 to-transparent border-emerald-500/40',
      iconColor: 'text-emerald-200',
      Icon: BadgeDollarSign,
    },
    {
      title: 'Unpaid invoices',
      value: formatCount(invoiceCounts.unpaid),
      detail: invoiceCountsLoading ? 'Refreshing counts...' : 'Awaiting payment',
      accent: 'from-amber-500/30 via-amber-500/10 to-transparent border-amber-500/40',
      iconColor: 'text-amber-200',
      Icon: AlertTriangle,
    },
  ]

  const headlineStats = [
    {
      title: 'Total Customers',
      value: formattedTotalCustomers,
      detail: '+0 this month',
      accent: 'from-indigo-500/30 via-indigo-500/10 to-transparent border-indigo-500/40',
      iconColor: 'text-indigo-200',
      Icon: Users,
    },
    ...invoiceHeadlineStats,
  ]

  const statusTone = {
    Paid: 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40',
    Pending: 'bg-amber-500/20 text-amber-200 border border-amber-500/40',
    Draft: 'bg-slate-500/20 text-slate-200 border border-slate-500/40',
    Overdue: 'bg-rose-500/20 text-rose-200 border border-rose-500/40',
    Unpaid: 'bg-orange-500/20 text-orange-200 border border-orange-500/40',
    'Partially Paid': 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/40',
  }

  const renderStatusBadge = (status) => {
    const tone = statusTone[status] || 'bg-white/10 text-white/70 border border-white/20'
    return <span className={`rounded-full px-3 py-1 text-xs font-semibold ${tone}`}>{status}</span>
  }

  return (
    <MainLayout>
      <div className="space-y-8 text-white">
      <div>
            <h1 className="text-3xl font-semibold">Dashboard</h1>
            {/* <p className="text-white/70">
              Keep every customer record up to date, action next steps, and maintain a healthy pipeline.
            </p> */}
          </div>
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {headlineStats.map((card) => (
            <div
              key={card.title}
              className={`rounded-3xl border ${card.accent} bg-gradient-to-br px-5 py-6 shadow-lg shadow-black/30`}
            >
              <div className="flex items-center justify-between">
                <p className="text-xs uppercase tracking-[0.35em] text-white/60">{card.title}</p>
                <card.Icon className={`h-5 w-5 ${card.iconColor}`} />
              </div>
              <p className="mt-4 text-3xl font-semibold">{card.value}</p>
              <p className="mt-1 text-sm text-white/70">{card.detail}</p>
            </div>
          ))}
        </section>

        <section className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-6">
            <div className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-[0_20px_60px_rgba(4,3,15,0.7)]">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.35em] text-white/60">Cash tracker</p>
                  <h2 className="text-2xl font-semibold">This month</h2>
                </div>
                <span className="rounded-full border border-white/15 px-4 py-1 text-xs uppercase tracking-[0.4em] text-white/60">
                  $0.00
                </span>
              </div>
              <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {monthSnapshots.map((item) => (
                  <div
                    key={item.title}
                    className={`rounded-2xl border border-white/10 bg-gradient-to-br ${item.color} px-4 py-4 shadow-inner`}
                  >
                    <p className="text-xs uppercase tracking-[0.35em] text-white/50">{item.meta}</p>
                    <p className="mt-2 text-xl font-semibold">{item.amount}</p>
                    <p className="text-sm text-white/70">{item.title}</p>
                    <p className="mt-2 text-xs text-white/50">{item.indicator}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.35em] text-white/60">Invoices</p>
                  <h3 className="text-xl font-semibold">Status distribution</h3>
                </div>
                <span className="flex items-center gap-2 text-sm text-emerald-300">
                  <TrendingUp className="h-4 w-4" />
                  Collection rate 91.2%
                </span>
              </div>
              <div className="mt-6 space-y-3">
                {invoiceStatusBreakdown.map((status) => (
                  <div key={status.label} className="flex items-center gap-4">
                    <p className="w-32 text-sm text-white/70">{status.label}</p>
                    <div className="flex-1">
                      <div className="h-2 w-full rounded-full bg-white/10">
                        <div
                          className={`h-full rounded-full ${status.color}`}
                          style={{ width: `${status.percent}%` }}
                        ></div>
                      </div>
                    </div>
                    <span className="w-12 text-right text-sm font-semibold">{status.percent}%</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-gradient-to-br from-indigo-900/70 via-purple-900/40 to-transparent p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.35em] text-white/60">Performance pulse</p>
                  <h3 className="text-xl font-semibold">Operating outlook</h3>
                </div>
                <div className="rounded-full border border-white/20 px-3 py-1 text-xs text-white/60">Updated 2m ago</div>
              </div>
              <div className="mt-4 grid gap-4 md:grid-cols-3">
                {pulseHighlights.map((insight) => (
                  <div key={insight.title} className="rounded-2xl border border-white/15 bg-white/5 px-4 py-3">
                    <div className="flex items-center justify-between">
                      <insight.icon className={`h-5 w-5 ${insight.tone}`} />
                      <span className="text-xs text-white/50">{insight.badge}</span>
                    </div>
                    <p className="mt-3 text-sm text-white/80">{insight.title}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-[0_20px_60px_rgba(4,3,15,0.5)]">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.35em] text-white/60">Customers</p>
                  <h3 className="text-xl font-semibold">Engagement summary</h3>
                </div>
                <Activity className="h-5 w-5 text-emerald-300" />
              </div>
              <div className="mt-6 space-y-4">
                <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                  <p className="text-xs uppercase tracking-[0.3em] text-white/60">New customers · this month</p>
                  <div className="mt-2 flex items-end gap-2">
                    <p className="text-3xl font-semibold">+0</p>
                    <span className="text-sm text-white/60">awaiting first activation</span>
                  </div>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                  <p className="text-xs uppercase tracking-[0.3em] text-white/60">Active customers</p>
                  <div className="mt-2 flex items-end gap-3">
                    <p className="text-3xl font-semibold">0.00%</p>
                    <span className="text-sm text-white/60">engaged in last 30 days</span>
                  </div>
                  <div className="mt-3 h-2 rounded-full bg-white/10">
                    <div className="h-full w-[12%] rounded-full bg-rose-400"></div>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">Ops insights</h3>
                <BarChart3 className="h-5 w-5 text-cyan-300" />
              </div>
              <div className="mt-4 space-y-4 text-sm text-white/70">
                <div className="flex items-center justify-between">
                  <span>Collection SLA</span>
                  <span className="text-emerald-300">On track</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Automation coverage</span>
                  <span className="text-cyan-300">74%</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Escalations</span>
                  <span className="text-amber-300">2 open</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-[0_20px_60px_rgba(4,3,15,0.6)]">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.35em] text-white/60">Recent invoices</p>
              <h3 className="text-xl font-semibold">Finance queue</h3>
            </div>
            <button
              type="button"
              className="rounded-2xl border border-white/20 px-4 py-2 text-sm font-semibold text-white hover:border-white/40"
            >
              View all
            </button>
          </div>
          <div className="mt-6 overflow-x-auto">
            {recentInvoicesLoading ? (
              <div className="p-6 text-center text-sm text-white/60">Refreshing invoices…</div>
            ) : recentInvoices.length === 0 ? (
              <div className="p-6 text-center text-sm text-white/60">No invoices found yet.</div>
            ) : (
              <table className="min-w-full text-left text-sm">
                <thead className="text-xs uppercase tracking-[0.3em] text-white/50">
                  <tr>
                    <th className="px-4 py-3">Number</th>
                    <th className="px-4 py-3">Client</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Due date</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recentInvoices.map((invoice) => (
                    <tr key={invoice.id || invoice.invoiceNumber} className="border-t border-white/10 text-white/80">
                      <td className="px-4 py-4 font-semibold text-white">{invoice.invoiceNumber}</td>
                      <td className="px-4 py-4">
                        <div className="font-medium text-white">{invoice.client?.name || 'Unnamed client'}</div>
                        <div className="text-xs text-white/50">
                          {invoice.client?.email || invoice.client?.phone || invoice.client?.country || 'Contact unavailable'}
                        </div>
                      </td>
                      <td className="px-4 py-4">{formatCurrency(invoice.totals?.grandTotal)}</td>
                      <td className="px-4 py-4 text-white/70">{formatDate(invoice.dueDate)}</td>
                      <td className="px-4 py-4">
                        {renderStatusBadge(
                          invoice.status ? invoice.status.charAt(0).toUpperCase() + invoice.status.slice(1) : 'Draft',
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      </div>
    </MainLayout>
  )
}

export default Dashboard

