import { useState } from 'react'
import MainLayout from '../components/MainLayout'
import { Bell, Lock, ShieldCheck, SlidersHorizontal, Globe } from 'lucide-react'

const initialPrefs = {
  notifications: {
    productUpdates: true,
    paymentEvents: true,
    weeklyDigest: false,
  },
  security: {
    mfa: true,
    trustedDevices: false,
    sessionTimeout: 30,
  },
  localization: {
    timezone: 'UTC',
    currency: 'USD',
    language: 'en',
  },
}

const Settings = () => {
  const [preferences, setPreferences] = useState(initialPrefs)

  const handleToggle = (section, key) => {
    setPreferences((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        [key]: !prev[section][key],
      },
    }))
  }

  const handleInputChange = (section, key, value) => {
    setPreferences((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        [key]: value,
      },
    }))
  }

  const Toggle = ({ checked, onChange, label, description }) => (
    <label className="flex items-start justify-between gap-4 rounded-2xl border border-white/10 bg-white/5 p-4">
      <div>
        <p className="text-sm font-semibold text-white/90">{label}</p>
        <p className="text-xs text-white/50">{description}</p>
      </div>
      <button
        type="button"
        onClick={onChange}
        className={`relative h-7 w-12 rounded-full transition ${
          checked ? 'bg-emerald-400/80' : 'bg-white/20'
        }`}
      >
        <span
          className={`absolute top-1/2 -translate-y-1/2 h-5 w-5 rounded-full bg-white transition ${
            checked ? 'right-1' : 'left-1'
          }`}
        ></span>
      </button>
    </label>
  )

  // return (
  //   <MainLayout>
  //     <div className="space-y-8 text-white">
  //       <header className="rounded-3xl border border-white/10 bg-gradient-to-br from-white/15 via-white/5 to-transparent p-7 shadow-[0_25px_80px_rgba(9,7,30,0.55)]">
  //         <p className="text-xs uppercase tracking-[0.4em] text-white/50">Control center</p>
  //         <div className="mt-4 flex flex-wrap items-center justify-between gap-6">
  //           <div className="space-y-2">
  //             <h1 className="text-3xl font-semibold">Personalize your workspace</h1>
  //             <p className="text-sm text-white/70">
  //               Update notification preferences, tighten security, and localize the experience for global teams—all without leaving this page.
  //             </p>
  //           </div>
  //           <div className="flex gap-3">
  //             <button className="flex items-center gap-2 rounded-2xl border border-white/20 px-4 py-2 text-sm font-semibold text-white/80 hover:bg-white/10 transition">
  //               <ShieldCheck className="h-4 w-4" />
  //               Security review
  //             </button>
  //             <button className="flex items-center gap-2 rounded-2xl bg-white px-4 py-2 text-sm font-semibold text-[#090415] hover:bg-white/90 transition">
  //               <SlidersHorizontal className="h-4 w-4" />
  //               Save changes
  //             </button>
  //           </div>
  //         </div>
  //       </header>

  //       <section className="grid gap-6 lg:grid-cols-2">
  //         <div className="space-y-4 rounded-3xl border border-white/10 bg-[#090415]/70 p-6 shadow-[0_20px_60px_rgba(5,3,12,0.55)]">
  //           <div className="flex items-center gap-3">
  //             <div className="rounded-2xl bg-white/10 p-3">
  //               <Bell className="h-5 w-5 text-white" />
  //             </div>
  //             <div>
  //               <p className="text-xs uppercase tracking-[0.3em] text-white/50">Notifications</p>
  //               <h2 className="text-lg font-semibold">Stay informed</h2>
  //             </div>
  //           </div>
  //           <div className="space-y-3">
  //             <Toggle
  //               checked={preferences.notifications.productUpdates}
  //               onChange={() => handleToggle('notifications', 'productUpdates')}
  //               label="Product announcements"
  //               description="Roadmap highlights, releases, and incident summaries."
  //             />
  //             <Toggle
  //               checked={preferences.notifications.paymentEvents}
  //               onChange={() => handleToggle('notifications', 'paymentEvents')}
  //               label="Payment events"
  //               description="Alerts for payouts, disputes, and failed transactions."
  //             />
  //             <Toggle
  //               checked={preferences.notifications.weeklyDigest}
  //               onChange={() => handleToggle('notifications', 'weeklyDigest')}
  //               label="Weekly digest"
  //               description="Performance snapshot delivered every Monday."
  //             />
  //           </div>
  //         </div>

  //         <div className="space-y-4 rounded-3xl border border-white/10 bg-[#090415]/70 p-6 shadow-[0_20px_60px_rgba(5,3,12,0.55)]">
  //           <div className="flex items-center gap-3">
  //             <div className="rounded-2xl bg-white/10 p-3">
  //               <Lock className="h-5 w-5 text-white" />
  //             </div>
  //             <div>
  //               <p className="text-xs uppercase tracking-[0.3em] text-white/50">Security</p>
  //               <h2 className="text-lg font-semibold">Protect access</h2>
  //             </div>
  //           </div>
  //           <div className="space-y-3">
  //             <Toggle
  //               checked={preferences.security.mfa}
  //               onChange={() => handleToggle('security', 'mfa')}
  //               label="Multi-factor authentication"
  //               description="Require OTP for every login attempt."
  //             />
  //             <Toggle
  //               checked={preferences.security.trustedDevices}
  //               onChange={() => handleToggle('security', 'trustedDevices')}
  //               label="Trusted devices"
  //               description="Auto-approve recognized hardware for 30 days."
  //             />
  //             <label className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-white/5 p-4">
  //               <span className="text-sm font-semibold text-white/90">Session timeout</span>
  //               <input
  //                 type="number"
  //                 min={5}
  //                 max={120}
  //                 value={preferences.security.sessionTimeout}
  //                 onChange={(event) => handleInputChange('security', 'sessionTimeout', Number(event.target.value))}
  //                 className="rounded-2xl border border-white/10 bg-[#0d041d]/70 px-3 py-2 text-white focus:border-white/40 focus:outline-none"
  //               />
  //               <span className="text-xs text-white/50">Minutes of inactivity before logout.</span>
  //             </label>
  //           </div>
  //         </div>
  //       </section>

  //       <section className="rounded-3xl border border-white/10 bg-[#090415]/70 p-6 shadow-[0_20px_60px_rgba(5,3,12,0.55)]">
  //         <div className="flex items-center gap-3">
  //           <div className="rounded-2xl bg-white/10 p-3">
  //             <Globe className="h-5 w-5 text-white" />
  //           </div>
  //           <div>
  //             <p className="text-xs uppercase tracking-[0.3em] text-white/50">Localization</p>
  //             <h2 className="text-lg font-semibold">Regional defaults</h2>
  //           </div>
  //         </div>
  //         <div className="mt-4 grid gap-5 md:grid-cols-3">
  //           <label className="space-y-2 text-sm text-white/70">
  //             <span className="block text-xs uppercase tracking-[0.3em] text-white/50">Timezone</span>
  //             <select
  //               value={preferences.localization.timezone}
  //               onChange={(event) => handleInputChange('localization', 'timezone', event.target.value)}
  //               className="w-full rounded-2xl border border-white/10 bg-[#0d041d]/70 px-3 py-3 text-white focus:border-white/40 focus:outline-none"
  //             >
  //               {['UTC', 'America/New_York', 'Europe/London', 'Asia/Kolkata'].map((zone) => (
  //                 <option key={zone} value={zone}>
  //                   {zone}
  //                 </option>
  //               ))}
  //             </select>
  //           </label>
  //           <label className="space-y-2 text-sm text-white/70">
  //             <span className="block text-xs uppercase tracking-[0.3em] text-white/50">Currency</span>
  //             <select
  //               value={preferences.localization.currency}
  //               onChange={(event) => handleInputChange('localization', 'currency', event.target.value)}
  //               className="w-full rounded-2xl border border-white/10 bg-[#0d041d]/70 px-3 py-3 text-white focus:border-white/40 focus:outline-none"
  //             >
  //               {['USD', 'EUR', 'INR', 'GBP'].map((currency) => (
  //                 <option key={currency} value={currency}>
  //                   {currency}
  //                 </option>
  //               ))}
  //             </select>
  //           </label>
  //           <label className="space-y-2 text-sm text-white/70">
  //             <span className="block text-xs uppercase tracking-[0.3em] text-white/50">Language</span>
  //             <select
  //               value={preferences.localization.language}
  //               onChange={(event) => handleInputChange('localization', 'language', event.target.value)}
  //               className="w-full rounded-2xl border border-white/10 bg-[#0d041d]/70 px-3 py-3 text-white focus:border-white/40 focus:outline-none"
  //             >
  //               {[
  //                 { code: 'en', label: 'English' },
  //                 { code: 'es', label: 'Spanish' },
  //                 { code: 'fr', label: 'French' },
  //                 { code: 'de', label: 'German' },
  //               ].map((language) => (
  //                 <option key={language.code} value={language.code}>
  //                   {language.label}
  //                 </option>
  //               ))}
  //             </select>
  //           </label>
  //         </div>
  //       </section>
  //     </div>
  //   </MainLayout>
  // )
}

export default Settings


