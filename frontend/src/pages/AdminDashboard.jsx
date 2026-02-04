import { useState, useEffect } from 'react'
import AdminLayout from '../components/AdminLayout'
import {
  ShieldCheck,
  Users,
  UserCheck,
  UserX,
  Activity,
  AlertTriangle,
  Cpu,
  CalendarClock,
  CheckCircle2,
} from 'lucide-react'
import { Link } from 'react-router-dom'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'

const systemHealth = [
  {
    title: 'Auth posture',
    value: '98',
    unit: '/100',
    change: '+2.3% WoW',
    icon: ShieldCheck,
    color: 'text-purple-600',
  },
  {
    title: 'Infra load',
    value: '63%',
    change: 'Stable',
    icon: Cpu,
    color: 'text-slate-600',
  },
  {
    title: 'Breaches',
    value: '0',
    change: 'Last 90 days',
    icon: CheckCircle2,
    color: 'text-emerald-600',
  },
]

const AdminDashboard = () => {
  const [staff, setStaff] = useState([])
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    inactive: 0,
  })

  useEffect(() => {
    fetchStaff()
  }, [])

  const fetchStaff = async () => {
    try {
      setLoading(true)
      const response = await fetch(`${API_BASE_URL}/admin/staff.php`)
      const data = await response.json()

      if (response.ok && data.staff) {
        setStaff(data.staff)
        const active = data.staff.filter((s) => s.status === 'active').length
        const inactive = data.staff.filter((s) => s.status === 'inactive').length
        setStats({
          total: data.staff.length,
          active,
          inactive,
        })
      } else {
        console.error('Failed to fetch staff:', data.message || 'Unknown error')
      }
    } catch (err) {
      console.error('Failed to fetch staff:', err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AdminLayout>
      <div className="space-y-8">
        <div className="rounded-3xl border border-slate-200 bg-gradient-to-br from-purple-50 via-white to-emerald-50 px-6 py-6 shadow-[0_25px_80px_rgba(15,12,47,0.08)]">
          <div className="flex flex-wrap items-end gap-4">
            <div className="flex-1">
              <p className="text-xs uppercase tracking-[0.4em] text-slate-500">Enterprise command</p>
              <div className="mt-2 flex items-center gap-2 text-3xl font-semibold text-slate-900">
                Admin Dashboard
                <ShieldCheck className="h-7 w-7 text-purple-600" />
              </div>
              <p className="text-sm text-slate-500">
                Audit access, staff productivity, and compliance workflows from a single pane.
              </p>
            </div>
            <div className="flex items-center gap-4 rounded-2xl border border-white/60 bg-white/80 px-4 py-3 shadow-lg">
              <CalendarClock className="h-5 w-5 text-purple-500" />
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-slate-500">Next audit</p>
                <p className="text-lg font-semibold text-slate-900">Dec 4 · 09:30 AM</p>
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {[
            { label: 'Total staff', value: stats.total, Icon: Users, accent: 'from-purple-100 to-white' },
            { label: 'Active staff', value: stats.active, Icon: UserCheck, accent: 'from-emerald-100 to-white' },
            { label: 'Inactive staff', value: stats.inactive, Icon: UserX, accent: 'from-rose-100 to-white' },
          ].map((metric) => (
            <div
              key={metric.label}
              className="rounded-2xl border border-slate-200 bg-white px-5 py-6 shadow-[0_15px_40px_rgba(15,14,36,0.08)]"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.3em] text-slate-500">{metric.label}</p>
                  <p className="mt-2 text-3xl font-semibold text-slate-900">{loading ? '–' : metric.value}</p>
                </div>
                <div className={`rounded-2xl bg-gradient-to-br ${metric.accent} p-3`}>
                  <metric.Icon className="h-6 w-6 text-slate-700" />
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 rounded-3xl border border-slate-200 bg-white/90 shadow-[0_25px_60px_rgba(15,12,47,0.08)]">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h2 className="text-xl font-semibold text-slate-900">Staff overview</h2>
                <p className="text-sm text-slate-500">Snapshot of the latest 10 team members</p>
              </div>
              <Link
                to="/admin/staff"
                className="text-sm font-medium text-purple-600 hover:text-purple-700 transition"
              >
                View directory →
              </Link>
            </div>
            <div className="overflow-x-auto">
              {loading ? (
                <div className="py-10 text-center text-slate-500">Loading staff data…</div>
              ) : staff.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="text-slate-500">No staff members found.</p>
                  <Link
                    to="/admin/staff"
                    className="mt-4 inline-flex rounded-2xl bg-purple-600 px-5 py-2 text-sm font-semibold text-white shadow-lg shadow-[0_15px_35px_rgba(147,51,234,0.3)] hover:bg-purple-700"
                  >
                    Add staff member
                  </Link>
                </div>
              ) : (
                <table className="min-w-full divide-y divide-slate-100 text-left text-sm text-slate-600">
                  <thead className="bg-slate-50/70 text-xs uppercase tracking-widest text-slate-500">
                    <tr>
                      <th className="px-6 py-3">Name</th>
                      <th className="px-6 py-3">Username</th>
                      <th className="px-6 py-3">Role</th>
                      <th className="px-6 py-3">Email</th>
                      <th className="px-6 py-3">Status</th>
                      <th className="px-6 py-3">Created</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 bg-white/70">
                    {staff.slice(0, 10).map((member) => (
                      <tr key={member.id} className="transition hover:bg-purple-50/50">
                        <td className="px-6 py-4 font-medium text-slate-900">{member.name}</td>
                        <td className="px-6 py-4">{member.username}</td>
                        <td className="px-6 py-4 text-slate-500">{member.role || 'Staff'}</td>
                        <td className="px-6 py-4 text-slate-500">{member.email || '—'}</td>
                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                              member.status === 'active'
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {member.status || 'active'}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-slate-500">
                          {member.created_at ? new Date(member.created_at).toLocaleDateString() : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
            {staff.length > 10 && !loading && (
              <div className="border-t border-slate-100 px-6 py-3 text-center text-sm text-purple-600">
                <Link to="/admin/staff" className="font-medium hover:text-purple-700">
                  View all {staff.length} staff members →
                </Link>
              </div>
            )}
          </div>

          <div className="space-y-6">
            <div className="rounded-3xl border border-slate-200 bg-white px-6 py-5 shadow-[0_20px_50px_rgba(15,12,47,0.08)]">
              <div className="flex items-center gap-2 text-slate-900">
                <Activity className="h-5 w-5 text-emerald-500" />
                <h3 className="text-lg font-semibold">Control center</h3>
              </div>
              <p className="mt-2 text-sm text-slate-500">Monitor compliance signals and operational readiness.</p>
              <div className="mt-5 space-y-3">
                {systemHealth.map((item) => (
                  <div key={item.title} className="flex items-center justify-between rounded-2xl border border-slate-100 px-4 py-3">
                    <div>
                      <p className="text-xs uppercase tracking-[0.3em] text-slate-400">{item.title}</p>
                      <p className="text-2xl font-semibold text-slate-900">
                        {item.value}
                        <span className="text-base font-medium text-slate-400">{item.unit}</span>
                      </p>
                      <p className="text-xs text-emerald-500">{item.change}</p>
                    </div>
                    <item.icon className={`h-8 w-8 ${item.color}`} />
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white px-6 py-5 shadow-[0_20px_50px_rgba(15,12,47,0.08)]">
              <div className="flex items-center gap-2 text-slate-900">
                <AlertTriangle className="h-5 w-5 text-amber-500" />
                <h3 className="text-lg font-semibold">Quick actions</h3>
              </div>
              <ul className="mt-4 space-y-3 text-sm text-slate-600">
                <li className="flex items-center justify-between rounded-2xl border border-slate-100 px-4 py-3">
                  <span>Review pending access changes</span>
                  <span className="text-xs text-amber-500">6 pending</span>
                </li>
                <li className="flex items-center justify-between rounded-2xl border border-slate-100 px-4 py-3">
                  <span>Approve staff onboarding</span>
                  <span className="text-xs text-purple-500">3 requests</span>
                </li>
                <li className="flex items-center justify-between rounded-2xl border border-slate-100 px-4 py-3">
                  <span>Schedule compliance drill</span>
                  <span className="text-xs text-slate-400">Due Friday</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  )
}

export default AdminDashboard

