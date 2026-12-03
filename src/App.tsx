import { lazy, Suspense } from 'react'
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { ToastProvider } from './ToastContext'
import { useAshhub } from './store'
import type { Role } from './types'

const Welcome = lazy(() => import('./screens/Welcome'))
const GeneratorDashboard = lazy(() => import('./screens/Generator').then((module) => ({ default: module.GeneratorDashboard })))
const LogBatchScreen = lazy(() => import('./screens/Generator').then((module) => ({ default: module.LogBatchScreen })))
const StockScreen = lazy(() => import('./screens/Generator').then((module) => ({ default: module.StockScreen })))
const PlantsScreen = lazy(() => import('./screens/Generator').then((module) => ({ default: module.PlantsScreen })))
const GradeSpecsScreen = lazy(() => import('./screens/Generator').then((module) => ({ default: module.GradeSpecsScreen })))
const OperatorScreen = lazy(() => import('./screens/Operator'))
const BuyerScreen = lazy(() => import('./screens/Buyer'))
const OrdersScreen = lazy(() => import('./screens/Buyer').then((module) => ({ default: module.OrdersScreen })))
const PassportScreen = lazy(() => import('./screens/Passport'))
const LiveMapScreen = lazy(() => import('./screens/Shared').then((module) => ({ default: module.LiveMapScreen })))
const ModulesScreen = lazy(() => import('./screens/Shared').then((module) => ({ default: module.ModulesScreen })))
const RegulatorScreen = lazy(() => import('./screens/Shared').then((module) => ({ default: module.RegulatorScreen })))
const CertificateScreen = lazy(() => import('./screens/Certificate'))

const roleOptions: { value: Role; label: string; home: string }[] = [
  { value: 'generator', label: 'Generator', home: '/generator' },
  { value: 'operator', label: 'Bio-Cart Operator', home: '/operator' },
  { value: 'buyer', label: 'Buyer', home: '/buyer' },
]

const navigation: Record<Role, { label: string; to: string }[]> = {
  generator: [
    { label: 'Overview', to: '/generator' },
    { label: 'Log batch', to: '/generator/log-batch' },
    { label: 'Stock ledger', to: '/generator/stock' },
    { label: 'Plants', to: '/generator/plants' },
    { label: 'Grade specs', to: '/generator/specs' },
  ],
  operator: [{ label: 'Route desk', to: '/operator' }],
  buyer: [
    { label: 'Marketplace', to: '/buyer' },
    { label: 'My orders', to: '/buyer/orders' },
  ],
}

function Workspace() {
  const role = useAshhub((state) => state.role)
  const setRole = useAshhub((state) => state.setRole)
  const navigate = useNavigate()
  const location = useLocation()
  if (!role) return <Suspense fallback={<div className="loading-screen" role="status">Loading Ashhub</div>}><Welcome /></Suspense>
  const roleInfo = roleOptions.find((item) => item.value === role) ?? roleOptions[0]
  const activeSection = navigation[role]
  const sharedNavigation = [
    { label: 'Live map', to: '/live-map' },
    { label: 'Passport lookup', to: '/passport' },
    { label: 'Regulator view', to: '/regulator' },
    { label: 'CAB-OS modules', to: '/modules' },
  ]

  const switchRole = (next: Role) => {
    setRole(next)
    navigate(roleOptions.find((item) => item.value === next)?.home ?? '/')
  }
  const isWorkspaceRoute = location.pathname === '/' || location.pathname === '/welcome'

  return (
    <div className="app-shell">
      <a className="skip-link" href="#workspace-main" onClick={(event) => {
        event.preventDefault()
        document.getElementById('workspace-main')?.focus()
      }}>Skip to workspace</a>
      <aside className="sidebar">
        <button type="button" className="brand brand-sidebar" onClick={() => { setRole(null); navigate('/') }}>
          ASHHUB <span>LOCAL</span>
        </button>
        <div className="sidebar-role">
          <small>WORKSPACE</small>
          <strong>{roleInfo.label}</strong>
        </div>
        <nav className="sidebar-nav" aria-label="Workspace navigation">
          <span className="nav-heading">ROLE</span>
          {activeSection.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.to === '/generator' || item.to === '/buyer'}>
              {item.label}
            </NavLink>
          ))}
          <span className="nav-heading nav-heading-shared">SHARED</span>
          {sharedNavigation.map((item) => <NavLink key={item.to} to={item.to}>{item.label}</NavLink>)}
        </nav>
        <div className="sidebar-foot">
          <span>Shared local ledger</span>
          <span>Browser storage</span>
          <a href="https://github.com/blipnandan/canehub" target="_blank" rel="noreferrer">GitHub source</a>
        </div>
      </aside>
      <div className="workspace-frame">
        <header className="topbar">
          <div className="breadcrumb"><span>Ashhub</span><b>/</b><strong>{roleInfo.label}</strong></div>
          <label className="role-switcher">Role
            <select value={role} onChange={(event) => switchRole(event.target.value as Role)}>
              {roleOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
        </header>
        <main className="workspace-main" id="workspace-main" tabIndex={-1}>
          <Suspense fallback={<div className="loading-screen" role="status">Loading workspace</div>}>
            {isWorkspaceRoute ? <Navigate to={roleInfo.home} replace /> : (
              <Routes>
                <Route path="/generator" element={<GeneratorDashboard />} />
                <Route path="/generator/log-batch" element={<LogBatchScreen />} />
                <Route path="/generator/stock" element={<StockScreen />} />
                <Route path="/generator/plants" element={<PlantsScreen />} />
                <Route path="/generator/specs" element={<GradeSpecsScreen />} />
                <Route path="/operator" element={<OperatorScreen />} />
                <Route path="/buyer" element={<BuyerScreen />} />
                <Route path="/buyer/orders" element={<OrdersScreen />} />
                <Route path="/live-map" element={<LiveMapScreen />} />
                <Route path="/passport" element={<PassportScreen />} />
                <Route path="/regulator" element={<RegulatorScreen />} />
                <Route path="/modules" element={<ModulesScreen />} />
                <Route path="/certificate/:orderId" element={<CertificateScreen />} />
                <Route path="*" element={<Navigate to={roleInfo.home} replace />} />
              </Routes>
            )}
          </Suspense>
        </main>
      </div>
    </div>
  )
}

export default function App() {
  return (
    <ToastProvider>
      <Workspace />
    </ToastProvider>
  )
}
