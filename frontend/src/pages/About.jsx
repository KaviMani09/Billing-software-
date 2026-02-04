import { Info, Globe, Users, Sparkles } from 'lucide-react'
import SecondaryPage from '../components/SecondaryPage'

const About = () => (
  <SecondaryPage
    title="About Cognivio"
    subtitle="We are building the control center for subscription finance and operations teams."
    description="Cognivio unifies billing, revenue, and admin workflows so scale-ups can run finance and customer success from the same cockpit. This page will soon house team bios, platform principles, roadmap snapshots, and trust artifacts (compliance, uptime, security)."
    stats={[
      { label: 'Customers supported', value: '4,200+', caption: 'Across SaaS, Fintech, B2B commerce', icon: Users },
      { label: 'Countries live', value: '26', caption: 'Multi-currency native', icon: Globe },
      { label: 'Invoices processed', value: '$1.2B', caption: 'Since 2022', icon: Info },
      { label: 'NPS', value: '67', caption: 'Customer love score', icon: Sparkles },
    ]}
    highlights={[
      { title: 'Our thesis', body: 'Billing, collections, and admin tooling belong in a single trusted workspace.' },
      { title: 'Security', body: 'SOC 2 Type II controls, granular RBAC, field-level encryption in transit and rest.' },
      { title: 'Enablement', body: 'Concierge onboarding plus a library of guided playbooks for every team.' },
      { title: 'Roadmap', body: 'Usage-based billing, embedded payments, and partner APIs are in active development.' },
    ]}
    badge="address "
  />
)

export default About

