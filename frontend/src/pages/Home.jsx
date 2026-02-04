import { Link, useNavigate } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'
import { LogIn, UserPlus, ShieldCheck, Facebook, Instagram, Linkedin, ChevronDown } from 'lucide-react'
import { FaWhatsapp } from 'react-icons/fa'
import { FaXTwitter } from 'react-icons/fa6'
import image2 from '../assets/images/image2.png'
import { getPreferredDashboard } from '../utils/auth'

const Home = () => {
  const navigate = useNavigate()
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const menuRef = useRef(null)
  // Redirect authenticated sessions to their respective dashboards
  useEffect(() => {
    const destination = getPreferredDashboard()
    if (destination) {
      navigate(destination, { replace: true })
    }
  }, [navigate])

  useEffect(() => {
    if (!isMenuOpen) return

    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setIsMenuOpen(false)
      }
    }

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setIsMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [isMenuOpen])

  return (
    <div className="h-screen relative overflow-hidden bg-gradient-to-br from-purple-900 via-purple-800 to-indigo-900">
      {/* Base purple gradient background */}
      <div className="absolute inset-0 bg-gradient-to-br from-purple-900 via-purple-800 to-indigo-900 pointer-events-none"></div>

      {/* Animated gradient orbs for depth */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {/* Large purple orb - top left */}
        <div className="absolute -top-40 -left-40 w-[800px] h-[800px] bg-gradient-to-br from-purple-600/30 via-violet-500/20 to-fuchsia-500/20 rounded-full blur-3xl animate-pulse"></div>

        {/* Medium purple orb - top right */}
        <div className="absolute top-0 right-0 w-[700px] h-[700px] bg-gradient-to-bl from-indigo-600/25 via-purple-500/20 to-pink-500/15 rounded-full blur-3xl transform translate-x-1/4 -translate-y-1/4"></div>

        {/* Medium purple orb - center */}
        <div className="absolute top-1/2 left-1/2 w-[600px] h-[600px] bg-gradient-to-r from-violet-600/20 via-purple-500/15 to-indigo-500/20 rounded-full blur-3xl transform -translate-x-1/2 -translate-y-1/2"></div>

        {/* Small purple orb - bottom left */}
        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-gradient-to-tr from-purple-600/20 via-pink-500/15 to-rose-500/20 rounded-full blur-3xl transform -translate-x-1/4 translate-y-1/4"></div>

        {/* Small purple orb - bottom right */}
        <div className="absolute bottom-0 right-0 w-[550px] h-[550px] bg-gradient-to-tl from-indigo-600/25 via-purple-500/20 to-violet-500/15 rounded-full blur-3xl transform translate-x-1/4 translate-y-1/4"></div>
      </div>

      {/* Subtle mesh gradient overlay for texture */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(139,92,246,0.1),transparent_50%)] pointer-events-none"></div>

      {/* Additional depth with diagonal gradient */}
      <div className="absolute inset-0 bg-gradient-to-br from-transparent via-purple-900/20 to-indigo-900/30 pointer-events-none"></div>

      {/* Subtle pattern overlay */}
      <div
        className="absolute inset-0 opacity-[0.03] pointer-events-none"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
        }}
      ></div>

      {/* Header */}
      <header className="relative z-10 bg-white/10 backdrop-blur-md border-b border-white/20 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center gap-4">
            <h1 className="text-2xl font-bold text-white drop-shadow-lg">COGNIVIO</h1>

            {/* Right side dropdown menu */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setIsMenuOpen((prev) => !prev)}
                className="flex items-center gap-2 px-4 py-2 sm:px-5 sm:py-2.5 bg-gradient-to-r from-yellow-400 via-pink-500 to-purple-600 rounded-lg text-white font-medium hover:from-yellow-300 hover:via-pink-400 hover:to-purple-500 transition-all duration-300 hover:scale-105 shadow-lg hover:shadow-purple-500/50 border border-white/20"
                aria-haspopup="true"
                aria-expanded={isMenuOpen}
              >
                <ShieldCheck className="w-5 h-5 text-white" />
                <span>Login</span>
                <ChevronDown className="w-4 h-4" />
              </button>

              {isMenuOpen && (
                <div className="absolute right-[-70px] mt-5 rounded-xl bg-white/80 backdrop-blur-md border border-gray-200/20 shadow-2xl overflow-hidden">
                  <div className="py-2 divide-y divide-black/10">
                    <Link
                      to="/admin/login"
                      className="w-full flex items-center gap-2 px-2 py-2 text-black/90 hover:bg-white/15 transition-colors"
                      onClick={() => setIsMenuOpen(false)}
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <div>
                        <p className="text-sm font-semibold">Admin</p>
                      </div>
                    </Link>
                    <Link
                      to="/login"
                      className="w-full flex items-center gap-2 px-4 py-3 text-left text-black/90 hover:bg-white/15 transition-colors"
                      onClick={() => setIsMenuOpen(false)}
                    >
                      <UserPlus className="w-4 h-4" />
                      <div>
                        <p className="text-sm font-semibold">Staff</p>
                      </div>
                    </Link>
                    <Link
                      to="/customer/login"
                      className="w-full flex items-center gap-2 px-4 py-3 text-left text-black/90 hover:bg-white/15 transition-colors"
                      onClick={() => setIsMenuOpen(false)}
                    >
                      <LogIn className="w-4 h-4" />
                      <div>
                        <p className="text-sm font-semibold">Customer</p>
                      </div>
                    </Link>
                    <Link
                      to="/vendor/login"
                      className="w-full flex items-center gap-2 px-4 py-3 text-left text-black/90 hover:bg-white/15 transition-colors"
                      onClick={() => setIsMenuOpen(false)}
                    >
                      <LogIn className="w-4 h-4" />
                      <div>
                        <p className="text-sm font-semibold">Vendor</p>
                      </div>
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content - Split Layout */}
      <main className="relative min-h-[calc(100vh-80px)] flex items-center">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-16">
          <div className="grid lg:grid-cols-2 gap-8 lg:gap-12 items-center">
            {/* Left Side - Text Content */}
            <div className="space-y-8">
              <div className="space-y-6">
                <h1 className="text-5xl md:text-6xl font-bold text-white leading-tight drop-shadow-lg">
                  Hi, welcome to{' '}
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 via-pink-300 to-purple-300 drop-shadow-2xl">
                    Cognivio
                  </span>
                </h1>
                <p className="text-xl text-white/90 leading-relaxed drop-shadow-md">
                  Cognivio helps to manage your works!
                </p>
              </div>

              {/* Social Media Icons */}
              <div className="flex items-center gap-6 pt-8">
                <div className="flex items-center gap-4">
                  <a
                    href="https://facebook.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-10 h-10 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 hover:bg-blue-500 hover:border-blue-500 hover:text-white flex items-center justify-center text-white/80 transition-all duration-300 hover:scale-110 shadow-lg hover:shadow-blue-500/50"
                    aria-label="Facebook"
                  >
                    <Facebook className="w-5 h-5" />
                  </a>
                  <a
                    href="https://twitter.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-10 h-10 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 hover:bg-blue-400 hover:border-blue-400 hover:text-white flex items-center justify-center text-white/80 transition-all duration-300 hover:scale-110 shadow-lg hover:shadow-blue-400/50"
                    aria-label="Twitter"
                  >
                    <FaXTwitter className="w-5 h-5" />
                  </a>
                  <a
                    href="https://instagram.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-10 h-10 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 hover:bg-gradient-to-r hover:from-purple-500 hover:to-pink-500 hover:border-transparent hover:text-white flex items-center justify-center text-white/80 transition-all duration-300 hover:scale-110 shadow-lg hover:shadow-pink-500/50"
                    aria-label="Instagram"
                  >
                    <Instagram className="w-5 h-5" />
                  </a>
                  <a
                    href="https://linkedin.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-10 h-10 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 hover:bg-blue-600 hover:border-blue-600 hover:text-white flex items-center justify-center text-white/80 transition-all duration-300 hover:scale-110 shadow-lg hover:shadow-blue-600/50"
                    aria-label="LinkedIn"
                  >
                    <Linkedin className="w-5 h-5" />
                  </a>
                  <a
                    href="https://wa.me/1234567890"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-10 h-10 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 hover:bg-green-500 hover:border-green-500 hover:text-white flex items-center justify-center text-white/80 transition-all duration-300 hover:scale-110 shadow-lg hover:shadow-green-500/50"
                    aria-label="WhatsApp"
                  >
                    <FaWhatsapp className="w-5 h-5" />
                  </a>
                </div>
              </div>
            </div>

            {/* Right Side - Visual Element */}
            <div className="relative w-full lg:w-auto flex items-center justify-center">
              <div className="relative w-full max-w-lg">
                {/* Decorative dots */}
                <div className="absolute -left-4 lg:-left-8 bottom-20 space-y-3 hidden lg:block">
                  <div className="w-3 h-3 rounded-full bg-gradient-to-r from-blue-400 to-purple-500 opacity-60"></div>
                  <div className="w-2.5 h-2.5 rounded-full bg-gradient-to-r from-purple-400 to-pink-500 opacity-60 ml-1"></div>
                  <div className="w-2 h-2 rounded-full bg-gradient-to-r from-pink-400 to-red-500 opacity-60 ml-2"></div>
                </div>

                {/* Image Box - Always Visible */}
                <div className="relative bg-white rounded-2xl shadow-2xl p-4 lg:p-8 transform rotate-0 lg:rotate-3 hover:rotate-0 transition-transform duration-500">
                  <div className="bg-gradient-to-br from-gray-50 to-gray-100 rounded-xl p-4 lg:p-6 border-4 border-gray-200">
                    <div className="relative w-full aspect-video rounded-lg overflow-hidden">
                      <img
                        src={image2}
                        alt="Billing Software Dashboard"
                        className="w-full h-full object-cover object-center"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}

export default Home

