import { useState } from 'react'
import { Search, Sparkles, Filter, Bell } from 'lucide-react'
import Sidebar from './Sidebar'
import UserProfileDropdown from './UserProfileDropdown'
import useIsDesktop from '../hooks/useIsDesktop'

const MainLayout = ({ children }) => {
  const isDesktop = useIsDesktop()
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const sidebarWidth = isSidebarCollapsed ? 80 : 256
  const layoutOffsetStyles = {
    paddingLeft: isDesktop ? `${sidebarWidth}px` : 0,
    transition: 'padding 300ms ease, background 300ms ease',
  }

  return (
    <div
      className="relative min-h-screen bg-gradient-to-br from-[#05030c] via-[#0f0a1e] to-[#05030c] text-white"
      style={layoutOffsetStyles}
    >
      <Sidebar
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        onRequestExpand={() => setIsSidebarCollapsed(false)}
      />
      <main className="min-h-screen flex flex-col">
        <header className="sticky top-0 z-30 border-b border-white/10 bg-[#05030c]/80 backdrop-blur-3xl">
          <div className="px-12 py-5 sm:px-12">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex-1 min-w-[200px]">
                <p className="text-xs uppercase tracking-widest text-white/50">Customer success cockpit</p>
                <div className="flex items-center gap-2 text-2xl font-semibold">
                  <span>Growth Pulse</span>
                  <Sparkles className="w-5 h-5 text-purple-300" />
                </div>
                <p className="text-sm text-white/60">Monitor revenue, customers, and operational health in realtime.</p>
              </div>

              <div className="flex-1 min-w-[220px] max-w-xl flex items-center gap-3">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
                  <input
                    type="search"
                    placeholder="Search invoices, customers, channels…"
                    className="w-full rounded-2xl border border-white/10 bg-white/5 px-11 py-2.5 text-sm text-white placeholder:text-white/60 focus:border-white/30 focus:outline-none focus:ring-2 focus:ring-purple-500/40 transition-all"
                  />
                </div>
                <button
                  type="button"
                  className="hidden sm:inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/10 px-4 py-2 text-sm font-medium text-white/80 hover:border-white/30 hover:bg-white/15 transition-all"
                >
                  <Filter className="w-4 h-4" />
                  Filters
                </button>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  className="relative inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/80 transition duration-200 hover:scale-105 hover:border-white/40 hover:text-white"
                >
                  <Bell className="w-5 h-5" />
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-emerald-400"></span>
                  <span className="sr-only">Notifications</span>
                </button>
                <UserProfileDropdown />
              </div>
            </div>
          </div>
        </header>

        <div className="flex-1 px-4 py-6 sm:px-12">
          <div className="mx-auto w-full max-w-6xl space-y-8">{children}</div>
        </div>
      </main>
    </div>
  )
}

export default MainLayout

