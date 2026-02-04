import { useState, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  FileCheck,
  DollarSign,
  CreditCard,
  Info,
  Mountain,
  Home,
  Users,
  ShieldCheck,
  Receipt,
  Menu,
  X
} from 'lucide-react'

const Sidebar = ({
  isCollapsed = false,
  onToggleCollapse = () => { },
  onRequestExpand = () => { },
}) => {
  const location = useLocation()
  const [isMobileOpen, setIsMobileOpen] = useState(false)

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        setIsMobileOpen(false)
      }
    }

    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  const menuItems = [
    {
      path: '/dashboard',
      label: 'Dashboard',
      icon: Home,
    },
    {
      path: '/customers',
      label: 'Customers',
      icon: Users,
    },
    {
      path: '/invoices',
      label: 'Invoices',
      icon: FileCheck,
    },
    {
      path: '/payments',
      label: 'Payments',
      icon: DollarSign,
    },
    {
      path: '/payments-mode',
      label: 'Payments Mode',
      icon: CreditCard,
    },
    {
      path: '/taxes',
      label: 'Taxes',
      icon: Receipt,
    },
    {
      path: '/about',
      label: 'About',
      icon: Info,
    },
  ]

  const isActive = (path) => {
    return location.pathname === path
  }

  const sidebarWidth = isCollapsed ? 'w-72 lg:w-20' : 'w-72 lg:w-64'

  const handleMountainClick = () => {
    if (isCollapsed) {
      onRequestExpand()
    } else {
      onToggleCollapse()
    }

    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setIsMobileOpen(true)
    }
  }

  const linkBase =
    'group flex w-full items-center gap-3 py-1.5 rounded-xl transition-all duration-200'

  const getLinkClass = (active) => {
    const alignment = isCollapsed ? 'justify-center px-0' : 'justify-start px-3'
    const borderStyles = isCollapsed ? '' : 'border border-transparent'
    if (active) {
      return `${linkBase} ${alignment} ${borderStyles} bg-white text-black font-semibold shadow-lg shadow-[0_12px_35px_rgba(88,28,135,0.3)]`
    }

    const hoverState = isCollapsed ? '' : 'hover:bg-white hover:border-white/30'
    return `${linkBase} ${alignment} ${borderStyles} text-white/80 hover:text-black ${hoverState}`
  }

  const getIconWrapperClass = (active) => {
    if (active) return 'w-9 h-9 rounded-lg flex items-center justify-center bg-white text-black'
    if (isCollapsed) return 'w-9 h-9 rounded-lg flex items-center justify-center text-white'
    return 'w-9 h-9 rounded-lg flex items-center justify-center bg-white/10 text-white transition-colors duration-200 group-hover:bg-white group-hover:text-black'
  }

  const renderLabel = (label, active) => (
    <span
      className={`text-sm font-medium transition-all duration-200 ${isCollapsed
          ? 'opacity-0 translate-x-2 w-0 overflow-hidden'
          : `${active ? 'text-black' : 'text-white'} group-hover:text-black opacity-100 translate-x-0`
        }`}
    >
      {label}
    </span>
  )

  return (
    <>
      {/* Mobile Toggle */}
      <button
        className="lg:hidden fixed top-4 left-4 z-50 flex items-center justify-center w-11 h-11 rounded-full bg-purple-900 text-white shadow-xl"
        onClick={() => setIsMobileOpen((prev) => !prev)}
        aria-label="Toggle navigation"
      >
        {isMobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
      </button>

      {/* Backdrop */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-sm lg:hidden z-40"
          onClick={() => setIsMobileOpen(false)}
        ></div>
      )}

      <aside
        className={`${sidebarWidth} bg-[#180828]/95 text-white h-screen lg:h-[calc(100vh-3rem)] flex flex-col fixed left-0 top-0 lg:left-6 lg:top-6 z-50 shadow-2xl lg:shadow-[0_25px_55px_rgba(66,15,128,0.45)] border-r lg:border border-purple-800/40 lg:rounded-3xl backdrop-blur-sm lg:backdrop-blur-xl transform transition-[width,transform,opacity] duration-300 ${isMobileOpen ? 'translate-x-0' : '-translate-x-full'
          } lg:translate-x-0`}
      >
        {/* Logo Section */}
        <div className="px-4 sm:px-4 py-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleMountainClick}
                className="w-11 h-11 bg-gradient-to-br from-purple-600 to-indigo-500 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-lg shadow-[0_15px_35px_rgba(76,29,149,0.4)] focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 transition-all hover:scale-[1.06]"
                aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              >
                <Mountain className="w-6 h-6 text-white" />
              </button>
              <div
                className={`flex flex-col transition-all duration-300 ${isCollapsed ? 'opacity-0 translate-x-2 pointer-events-none' : 'opacity-100 translate-x-0'
                  }`}
              >
                <span className="text-lg font-extrabold leading-tight">COGNIVIO</span>
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Menu */}
        <nav className="flex-1 px-3 py-4 border-t border-white/10">
          <ul className="space-y-1">
            {menuItems.map((item) => {
              const Icon = item.icon
              const active = isActive(item.path)

              return (
                <li key={item.path}>
                  <Link
                    to={item.path}
                    onClick={() => setIsMobileOpen(false)}
                    className={getLinkClass(active)}
                  >
                    <span className={getIconWrapperClass(active)}>
                      <Icon className="w-5 h-5" />
                    </span>
                    {renderLabel(item.label, active)}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>

        {/* Admin Promo Section */}
        <div className="py-2 border-t border-white/10">
          <Link
            to="/admin/login"
            target="_blank"
            onClick={() => setIsMobileOpen(false)}
            className="flex items-center gap-3 rounded-2xl px-4 py-3"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center flex-shrink-0 text-white shadow-lg shadow-[0_18px_35px_rgba(76,29,149,0.4)]">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div
              className={`flex flex-col transition-all duration-200 ${isCollapsed ? 'opacity-0 translate-x-2 pointer-events-none' : 'opacity-100 translate-x-0'
                }`}
            >
              <span className="text-sm font-semibold leading-tight">Admin Portal</span>
              <span className="text-xs text-white/70 leading-tight">Switch to admin view</span>
            </div>
          </Link>
        </div>
      </aside>
    </>
  )
}

export default Sidebar

