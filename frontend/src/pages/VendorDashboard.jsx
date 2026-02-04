import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { User, Mail, Phone, Building2, LogOut, FileText, Package, TrendingUp, ShieldCheck } from 'lucide-react'
import { getStoredVendorSession, clearVendorSession, getRoleDashboardPath } from '../utils/auth'

const VendorDashboard = () => {
  const navigate = useNavigate()
  const [vendor, setVendor] = useState(null)

  useEffect(() => {
    const storedVendor = getStoredVendorSession()
    if (!storedVendor) {
      navigate('/vendor/login', { replace: true })
      return
    }
    setVendor(storedVendor)
  }, [navigate])

  const handleLogout = () => {
    clearVendorSession()
    navigate('/vendor/login', { replace: true })
  }

  if (!vendor) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#05030c] via-[#0f0a1e] to-[#05030c] flex items-center justify-center">
        <div className="text-white">Loading...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#05030c] via-[#0f0a1e] to-[#05030c] text-white">
      {/* Header */}
      <header className="border-b border-white/10 bg-[#05030c]/80 backdrop-blur-3xl">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-semibold">Vendor Dashboard</h1>
              <p className="text-sm text-white/60">Welcome back, {vendor.name || vendor.username}</p>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 rounded-lg border border-red-400/20 bg-red-500/10 px-4 py-2 text-sm font-semibold text-red-200 hover:border-red-300/60 hover:bg-red-500/20 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        <div className="space-y-8">
          {/* Welcome Section */}
          <div className="rounded-3xl border border-white/10 bg-gradient-to-br from-white/10 via-white/5 to-transparent p-8 shadow-[0_25px_80px_rgba(9,7,30,0.55)]">
            <h2 className="text-2xl font-semibold mb-4">Vendor Profile</h2>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
                <div className="flex items-center gap-3 mb-3">
                  <User className="w-5 h-5 text-purple-300" />
                  <h3 className="text-sm font-semibold text-white/70">Name</h3>
                </div>
                <p className="text-lg font-semibold">{vendor.name || 'N/A'}</p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
                <div className="flex items-center gap-3 mb-3">
                  <Mail className="w-5 h-5 text-purple-300" />
                  <h3 className="text-sm font-semibold text-white/70">Email</h3>
                </div>
                <p className="text-lg font-semibold">{vendor.email || 'N/A'}</p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
                <div className="flex items-center gap-3 mb-3">
                  <Phone className="w-5 h-5 text-purple-300" />
                  <h3 className="text-sm font-semibold text-white/70">Phone</h3>
                </div>
                <p className="text-lg font-semibold">{vendor.phone || 'N/A'}</p>
              </div>

              {vendor.company && (
                <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
                  <div className="flex items-center gap-3 mb-3">
                    <Building2 className="w-5 h-5 text-purple-300" />
                    <h3 className="text-sm font-semibold text-white/70">Company</h3>
                  </div>
                  <p className="text-lg font-semibold">{vendor.company}</p>
                </div>
              )}

          <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
            <div className="flex items-center gap-3 mb-3">
              <ShieldCheck className="w-5 h-5 text-purple-300" />
              <h3 className="text-sm font-semibold text-white/70">Dashboard</h3>
            </div>
            <p className="text-lg font-semibold">
              {getRoleDashboardPath(vendor.role || 'vendor')}
            </p>
          </div>

              <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
                <div className="flex items-center gap-3 mb-3">
                  <TrendingUp className="w-5 h-5 text-purple-300" />
                  <h3 className="text-sm font-semibold text-white/70">Status</h3>
                </div>
                <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${
                  vendor.status === 'active' 
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40'
                    : 'bg-slate-500/20 text-slate-200 border border-slate-500/40'
                }`}>
                  {vendor.status || 'N/A'}
                </span>
              </div>
            </div>
          </div>

          {/* Stats Section */}
          <div className="grid gap-6 md:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-purple-500/10 to-purple-500/5 p-6">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-semibold text-white/70">Total Orders</h3>
                <Package className="w-5 h-5 text-purple-300" />
              </div>
              <p className="text-3xl font-semibold">0</p>
              <p className="text-xs text-white/50 mt-1">No orders yet</p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-blue-500/10 to-blue-500/5 p-6">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-semibold text-white/70">Pending Invoices</h3>
                <FileText className="w-5 h-5 text-blue-300" />
              </div>
              <p className="text-3xl font-semibold">0</p>
              <p className="text-xs text-white/50 mt-1">All clear</p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-emerald-500/10 to-emerald-500/5 p-6">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-semibold text-white/70">Revenue</h3>
                <TrendingUp className="w-5 h-5 text-emerald-300" />
              </div>
              <p className="text-3xl font-semibold">$0</p>
              <p className="text-xs text-white/50 mt-1">This month</p>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="rounded-3xl border border-white/10 bg-white/5 p-8">
            <h2 className="text-2xl font-semibold mb-6">Quick Actions</h2>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-purple-500/10 to-purple-500/5 p-6 hover:border-purple-400/30 transition-colors cursor-pointer">
                <FileText className="w-8 h-8 text-purple-300 mb-3" />
                <h3 className="text-lg font-semibold mb-2">Manage Invoices</h3>
                <p className="text-sm text-white/60">Create and manage your invoices</p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-blue-500/10 to-blue-500/5 p-6 hover:border-blue-400/30 transition-colors cursor-pointer">
                <Package className="w-8 h-8 text-blue-300 mb-3" />
                <h3 className="text-lg font-semibold mb-2">Products & Services</h3>
                <p className="text-sm text-white/60">Manage your product catalog</p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-emerald-500/10 to-emerald-500/5 p-6 hover:border-emerald-400/30 transition-colors cursor-pointer">
                <User className="w-8 h-8 text-emerald-300 mb-3" />
                <h3 className="text-lg font-semibold mb-2">Profile Settings</h3>
                <p className="text-sm text-white/60">Update your vendor information</p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}

export default VendorDashboard

