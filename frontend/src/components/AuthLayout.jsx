import LanguageSelector from './LanguageSelector'
import { Home, Search, Bell, Mail, TrendingUp, Users, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLanguage } from '../contexts/LanguageContext'
import ParticleOrbitEffect from './ParticleOrbitEffect'

const AuthLayout = ({ children, title }) => {
  const { t } = useLanguage()

  return (
    <div className="min-h-screen w-full relative overflow-hidden bg-[#0a0a0f]">
      {/* Dark Base Background */}
      <div className="absolute inset-0 z-0 bg-gradient-to-br from-[#0a0a0f] via-[#1a0a1f] to-[#0a0a2a]"></div>

      {/* Smooth Flowing Wave Shapes with Neon Gradients */}
      <div className="absolute inset-0 z-0 overflow-hidden">
        {/* Primary Swirling Wave - Left to Right */}
        <div
          className="absolute -left-[20%] top-0 w-[140%] h-[120%] blur-3xl opacity-80"
          style={{
            background: 'radial-gradient(ellipse 60% 40% at 30% 50%, rgba(255, 0, 150, 0.6) 0%, rgba(138, 43, 226, 0.5) 25%, rgba(75, 0, 130, 0.4) 50%, transparent 70%)',
            transform: 'rotate(-15deg) translateY(-10%)',
            animation: 'swirl 20s ease-in-out infinite',
          }}
        ></div>

        {/* Secondary Wave - Electric Blue to Purple */}
        <div
          className="absolute -right-[15%] top-1/4 w-[100%] h-[100%] blur-3xl opacity-70"
          style={{
            background: 'radial-gradient(ellipse 50% 60% at 70% 40%, rgba(0, 191, 255, 0.5) 0%, rgba(138, 43, 226, 0.4) 30%, rgba(75, 0, 130, 0.3) 50%, transparent 70%)',
            transform: 'rotate(25deg)',
            animation: 'swirl 25s ease-in-out infinite reverse',
          }}
        ></div>

        {/* Tertiary Wave - Magenta to Violet */}
        <div
          className="absolute left-1/3 bottom-0 w-[90%] h-[80%] blur-3xl opacity-60"
          style={{
            background: 'radial-gradient(ellipse 55% 45% at 50% 60%, rgba(255, 20, 147, 0.5) 0%, rgba(148, 0, 211, 0.4) 25%, rgba(75, 0, 130, 0.3) 50%, transparent 70%)',
            transform: 'rotate(10deg)',
            animation: 'swirl 30s ease-in-out infinite',
          }}
        ></div>

        {/* Accent Glow - Top Center */}
        <div
          className="absolute left-1/2 top-0 w-[60%] h-[50%] blur-3xl opacity-50"
          style={{
            background: 'radial-gradient(ellipse 40% 50% at 50% 0%, rgba(138, 43, 226, 0.4) 0%, rgba(75, 0, 130, 0.3) 40%, transparent 70%)',
            transform: 'translateX(-50%)',
            animation: 'pulse 15s ease-in-out infinite',
          }}
        ></div>

        {/* Bottom Accent - Electric Blue */}
        <div
          className="absolute left-0 bottom-0 w-[70%] h-[60%] blur-3xl opacity-[0.55]"
          style={{
            background: 'radial-gradient(ellipse 50% 40% at 20% 80%, rgba(0, 191, 255, 0.4) 0%, rgba(138, 43, 226, 0.3) 30%, transparent 60%)',
            transform: 'rotate(-20deg)',
            animation: 'swirl 22s ease-in-out infinite reverse',
          }}
        ></div>
      </div>

      {/* Additional Glow Layers for Depth */}
      <div className="absolute inset-0 z-0">
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-purple-900/10 to-transparent"></div>
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-indigo-900/15"></div>
      </div>

      {/* Subtle Mesh Overlay for Texture */}
      <div
        className="absolute inset-0 z-0 opacity-[0.02]"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='100' height='100' viewBox='0 0 100 100' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M11 18c3.866 0 7-3.134 7-7s-3.134-7-7-7-7 3.134-7 7 3.134 7 7 7zm48 25c3.866 0 7-3.134 7-7s-3.134-7-7-7-7 3.134-7 7 3.134 7 7 7zm-43-7c1.657 0 3-1.343 3-3s-1.343-3-3-3-3 1.343-3 3 1.343 3 3 3zm63 31c1.657 0 3-1.343 3-3s-1.343-3-3-3-3 1.343-3 3 1.343 3 3 3zM34 90c1.657 0 3-1.343 3-3s-1.343-3-3-3-3 1.343-3 3 1.343 3 3 3zm56-76c1.657 0 3-1.343 3-3s-1.343-3-3-3-3 1.343-3 3 1.343 3 3 3zM12 86c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm28-65c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm23-11c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zm-6 60c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm29 22c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zM32 63c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zm57-13c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zm-9-21c1.105 0 2-.895 2-2s-.895-2-2-2-2 .895-2 2 .895 2 2 2zM60 91c1.105 0 2-.895 2-2s-.895-2-2-2-2 .895-2 2 .895 2 2 2zM35 41c1.105 0 2-.895 2-2s-.895-2-2-2-2 .895-2 2 .895 2 2 2zM12 60c1.105 0 2-.895 2-2s-.895-2-2-2-2 .895-2 2 .895 2 2 2z' fill='%23ffffff' fill-opacity='1' fill-rule='evenodd'/%3E%3C/svg%3E")`,
        }}
      ></div>

      <ParticleOrbitEffect
        className="z-10 opacity-90 mix-blend-screen"
        particleCount={140}
        radius={140}
        particleSpeed={0.02}
        radiusScale={1.4}
        intensity={1.15}
        fadeOpacity={0.08}
        colorRange={[250, 360]}
        particleSize={3}
      />

      {/* CSS Animations */}
      <style dangerouslySetInnerHTML={{
        __html: `
        @keyframes swirl {
          0%, 100% {
            transform: rotate(-15deg) translateY(-10%) scale(1);
          }
          50% {
            transform: rotate(5deg) translateY(5%) scale(1.1);
          }
        }
        @keyframes pulse {
          0%, 100% {
            opacity: 0.5;
            transform: translateX(-50%) scale(1);
          }
          50% {
            opacity: 0.7;
            transform: translateX(-50%) scale(1.05);
          }
        }
      `}} />

      {/* Top Navigation */}
      <div className="relative z-30 pt-6 px-4 sm:px-8">
        <div className="">
          <div className="flex items-center gap-3 text-white w-full md:w-auto">
            <div className="">
              <LanguageSelector />
            </div>
          </div>
        </div>
      </div>

      {/* Left Side Messaging */}
      <div className="absolute inset-y-0 left-0 hidden lg:flex items-center pl-16 pr-[35%] z-20">
        <div className="max-w-xl space-y-6 text-white">
          <h1 className="text-5xl md:text-6xl font-bold text-white leading-tight drop-shadow-lg">
            {' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 via-pink-300 to-purple-300 drop-shadow-2xl">
            Welcome Back!{' '}
            </span>
          </h1>
          <p className="text-4xl font-semibold leading-tight drop-shadow-lg">
            Log in to continue exploring your dashboard, manage your data, and access all features.
          </p>
          <p className="text-lg text-white/80 drop-shadow-md">
            New here? Create an account and get started instantly.
          </p>
        </div>
      </div>

      {/* Form Container - Overlay on Right Side */}
      <div className="absolute right-0 top-0 bottom-0 w-full md:w-[500px] lg:w-[550px] flex items-center justify-center p-8 md:p-12 z-20">
        <div className="w-full max-w-md">
          {/* Glassmorphism Form Card with Modern Styling */}
          <div className="relative rounded-3xl shadow-2xl border border-white/20 p-8 md:p-10">
            {/* Neon glow effect around card */}
            <div className="absolute -inset-1 bg-gradient-to-r from-purple-500/30 via-pink-500/20 to-blue-500/30 rounded-3xl blur-2xl opacity-60 -z-10 animate-pulse"></div>

            {/* Subtle inner glow and lighting effects */}
            <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-white/20 via-white/5 to-transparent pointer-events-none"></div>
            <div className="absolute inset-0 rounded-3xl bg-gradient-to-t from-purple-900/20 via-transparent to-transparent pointer-events-none"></div>

            {/* Additional neon accent */}
            <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-purple-400/50 to-transparent"></div>

            <h1 className="text-3xl md:text-4xl font-bold text-white mb-4 relative z-10 drop-shadow-lg">
              {title}
            </h1>
            <div className="relative z-10">
              {children}
            </div>
          </div>
        </div>
      </div>

      {/* Floating Insight Chips */}
      {/* <div className="pointer-events-none absolute inset-x-0 bottom-8 hidden lg:block z-20">
        <div className="mx-auto flex max-w-5xl items-center gap-4">
          <div className="flex-1 rounded-2xl border border-white/15 bg-white/10 px-5 py-4 text-white shadow-xl backdrop-blur-2xl">
            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-white/15 p-3">
                <TrendingUp className="h-5 w-5 text-emerald-300" />
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-white/50">Win rate</p>
                <p className="text-xl font-semibold">+18% conversion uplift</p>
              </div>
            </div>
          </div>
          <div className="flex-1 rounded-2xl border border-white/15 bg-white/10 px-5 py-4 text-white shadow-xl backdrop-blur-2xl">
            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-white/15 p-3">
                <Users className="h-5 w-5 text-sky-300" />
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-white/50">Active teams</p>
                <p className="text-xl font-semibold">42 workspaces synced</p>
              </div>
            </div>
          </div>
          <div className="flex-1 rounded-2xl border border-white/15 bg-white/10 px-5 py-4 text-white shadow-xl backdrop-blur-2xl">
            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-white/15 p-3">
                <ShieldCheck className="h-5 w-5 text-purple-300" />
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-white/50">Access</p>
                <p className="text-xl font-semibold">SAML + MFA enforced</p>
              </div>
            </div>
          </div>
        </div>
      </div> */}
    </div>
  )
}

export default AuthLayout

