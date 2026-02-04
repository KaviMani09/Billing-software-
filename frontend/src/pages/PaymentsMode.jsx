import { CreditCard, Smartphone, Banknote, Globe } from 'lucide-react'
import SecondaryPage from '../components/SecondaryPage'

const PaymentsMode = () => (
  <SecondaryPage
    title="Payment Modes"
    subtitle="Control which payment rails are exposed to customers and how they roll up into reporting."
    description="Configure card brands, bank transfers, wallets, and cash equivalents per geography. Fine-grained entitlements will let you switch methods on or off for specific customer segments without redeploying the frontend."
    stats={[
      { label: 'Live methods', value: '7', caption: 'Cards, UPI, ACH, SEPA, wallet', icon: CreditCard },
      { label: 'Mobile adoption', value: '64%', caption: 'Wallet + UPI', icon: Smartphone },
      { label: 'Cash orders', value: '9%', caption: 'Partner assisted', icon: Banknote },
      { label: 'Global coverage', value: '12 regions', caption: 'Localized currencies', icon: Globe },
    ]}
    highlights={[
      { title: 'Per-market controls', body: 'Tailor default payment methods for every region you operate in.' },
      { title: 'Fee modeling', body: 'Simulate processor fees before exposing a new rail to customers.' },
      { title: 'Fallback logic', body: 'Define cascading rules when a preferred method is temporarily down.' },
      { title: 'Customer messaging', body: 'Auto-update checkout copy when a payment option changes state.' },
    ]}
  />
)

export default PaymentsMode

