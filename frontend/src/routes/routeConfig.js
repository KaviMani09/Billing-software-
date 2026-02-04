import { lazy } from 'react'

const lazyPage = (importer) => lazy(() => importer())

const Home = lazyPage(() => import('../pages/Home'))
const Login = lazyPage(() => import('../pages/Login'))
const AdminLogin = lazyPage(() => import('../pages/AdminLogin'))
const Register = lazyPage(() => import('../pages/Register'))
const ForgotPassword = lazyPage(() => import('../pages/ForgotPassword'))
const AdminForgotPassword = lazyPage(() => import('../pages/AdminForgotPassword'))
const CustomerLogin = lazyPage(() => import('../pages/CustomerLogin'))
const CustomerSignup = lazyPage(() => import('../pages/CustomerSignup'))
const CustomerForgotPassword = lazyPage(() => import('../pages/CustomerForgotPassword'))
const CustomerDashboard = lazyPage(() => import('../pages/CustomerDashboard'))
const VendorLogin = lazyPage(() => import('../pages/VendorLogin'))
const VendorSignup = lazyPage(() => import('../pages/VendorSignup'))
const VendorDashboard = lazyPage(() => import('../pages/VendorDashboard'))
const Dashboard = lazyPage(() => import('../pages/Dashboard'))
const Customers = lazyPage(() => import('../pages/Customers'))
const Invoices = lazyPage(() => import('../pages/Invoices'))
const Quote = lazyPage(() => import('../pages/Quote'))
const Payments = lazyPage(() => import('../pages/Payments'))
const PaymentsMode = lazyPage(() => import('../pages/PaymentsMode'))
const Taxes = lazyPage(() => import('../pages/Taxes'))
const Settings = lazyPage(() => import('../pages/Settings'))
const About = lazyPage(() => import('../pages/About'))
const AdminDashboard = lazyPage(() => import('../pages/AdminDashboard'))
const AdminStaff = lazyPage(() => import('../pages/AdminStaff'))
const AdminAdmins = lazyPage(() => import('../pages/AdminAdmins'))

export const publicRoutes = [
  { path: '/', Component: Home },
  { path: '/login', Component: Login },
  { path: '/admin/login', Component: AdminLogin },
  { path: '/register', Component: Register },
  { path: '/forgot-password', Component: ForgotPassword },
  { path: '/admin/forgot-password', Component: AdminForgotPassword },
  { path: '/customer/login', Component: CustomerLogin },
  { path: '/customer/signup', Component: CustomerSignup },
  { path: '/customer/forgot-password', Component: CustomerForgotPassword },
  { path: '/vendor/login', Component: VendorLogin },
  { path: '/vendor/signup', Component: VendorSignup },
]

export const userRoutes = [
  { path: '/dashboard', Component: Dashboard },
  { path: '/customers', Component: Customers },
  { path: '/invoices', Component: Invoices },
  { path: '/quote', Component: Quote },
  { path: '/payments', Component: Payments },
  { path: '/payments-mode', Component: PaymentsMode },
  { path: '/taxes', Component: Taxes },
  { path: '/settings', Component: Settings },
  { path: '/about', Component: About },
]

export const customerRoutes = [
  { path: '/customer/dashboard', Component: CustomerDashboard },
]

export const vendorRoutes = [
  { path: '/vendor/dashboard', Component: VendorDashboard },
]

export const adminRoutes = [
  { path: '/admin/dashboard', Component: AdminDashboard },
  { path: '/admin/staff', Component: AdminStaff },
  { path: '/admin/admins', Component: AdminAdmins },
]


