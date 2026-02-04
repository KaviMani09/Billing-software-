import { useState } from 'react'
import { Search, Bell, Mail, ShieldCheck, CalendarDays } from 'lucide-react'
import AdminSidebar from './AdminSidebar'
import UserProfileDropdown from './UserProfileDropdown'
import useIsDesktop from '../hooks/useIsDesktop'

const AdminLayout = ({ children }) => {
  const isDesktop = useIsDesktop()
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const sidebarWidth = isSidebarCollapsed ? 80 : 256
  const layoutOffsetStyles = {
    paddingLeft: isDesktop ? `${sidebarWidth}px` : 0,
    transition: 'padding 300ms ease',
  }

  return (
    <div
      className="relative min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100 text-slate-900"
      style={layoutOffsetStyles}
    >
      <AdminSidebar
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        onRequestExpand={() => setIsSidebarCollapsed(false)}
      />
      <main className="flex flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/80 backdrop-blur-2xl">
          <div className="px-4 py-5 sm:px-8">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex min-w-[200px] flex-1 flex-col">
                <p className="text-xs uppercase tracking-[0.3em] text-slate-500">Admin control</p>
                <div className="flex items-center gap-2 text-2xl font-semibold text-slate-900">
                  <ShieldCheck className="h-6 w-6 text-purple-600" />
                  Security Command
                </div>
                <p className="text-sm text-slate-500">Run governance, compliance, and staff workflows.</p>
              </div>

              <div className="relative flex-1 min-w-[220px] max-w-xl">
                <Search className="pointer-events-none absolute left-5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  placeholder="Search staff, approvals, escalations…"
                  className="w-full rounded-2xl border border-slate-200 bg-white/70 px-12 py-2.5 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-purple-500/40 focus:ring-2 focus:ring-purple-500/30 transition-all"
                />
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:border-purple-200 hover:text-purple-600"
                >
                  <CalendarDays className="h-4 w-4" />
                  Today
                </button>
                <button
                  type="button"
                  className="relative inline-flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:border-purple-200 hover:text-purple-600"
                >
                  <Bell className="w-5 h-5" />
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-pink-500"></span>
                  <span className="sr-only">View notifications</span>
                </button>
                <button
                  type="button"
                  className="relative inline-flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:border-purple-200 hover:text-purple-600"
                >
                  <Mail className="w-5 h-5" />
                  <span className="sr-only">View messages</span>
                </button>
                <div className="hidden h-10 w-px bg-slate-200/80 md:block" aria-hidden="true"></div>
                <UserProfileDropdown />
              </div>
            </div>
          </div>
        </header>

        <div className="flex-1 px-4 py-6 sm:px-8">
          <div className="mx-auto w-full max-w-6xl space-y-8">{children}</div>
        </div>
      </main>
    </div>
  )
}

export default AdminLayout

