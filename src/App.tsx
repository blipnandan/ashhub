import { lazy, Suspense } from 'react'
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { ToastProvider } from './ToastContext'
import { useAshhub } from './store'
import { getRoleOption, roleOptions } from './roles'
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
const PhotoLogScreen = lazy(() => import('./screens/PhotoLog'))
const LiveMapScreen = lazy(() => import('./screens/Shared').then((module) => ({ default: module.LiveMapScreen })))
const ModulesScreen = lazy(() => import('./screens/Shared').then((module) => ({ default: module.ModulesScreen })))
const RegulatorScreen = lazy(() => import('./screens/Shared').then((module) => ({ default: module.RegulatorScreen })))
const CertificateScreen = lazy(() => import('./screens/Certificate'))

const navigation: Record<Role, { label: string; to: string }[]> = {
  generator: [
    { label: 'Overview', to: '/producer' },
    { label: 'Log batch', to: '/producer/log-batch' },
    { label: 'Stock ledger', to: '/producer/stock' },
    { label: 'Plants', to: '/producer/plants' },
    { label: 'Grade specs', to: '/producer/specs' },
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
  const roleInfo = getRoleOption(role)
  const activeSection = navigation[role]
  const roleIndex = roleOptions.findIndex((item) => item.value === role)
  const nextRole = roleOptions[(roleIndex + 1) % roleOptions.length]
  const sharedNavigation = [
    { label: 'Photo log', to: '/photo-log' },
    { label: 'Live map', to: '/live-map' },
    { label: 'Passport lookup', to: '/passport' },
    { label: 'Regulator view', to: '/regulator' },
    { label: 'CAB-OS modules', to: '/modules' },
  ]

  const switchRole = () => {
    setRole(nextRole.value)
    navigate(nextRole.home)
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
            <NavLink key={item.to} to={item.to} end={item.to === '/producer' || item.to === '/buyer'}>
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
          <div className="topbar-context">
            <div className="breadcrumb"><span>Ashhub</span><b>/</b><strong>{roleInfo.label}</strong></div>
            <span className="topbar-organization">{roleInfo.organization}</span>
          </div>
          <button
            type="button"
            className="role-switch-button"
            aria-label={`Switch role to ${nextRole.label}`}
            onClick={switchRole}
          >Switch Role</button>
        </header>
        <main className="workspace-main" id="workspace-main" tabIndex={-1}>
          <Suspense fallback={<div className="loading-screen" role="status">Loading workspace</div>}>
            {isWorkspaceRoute ? <Navigate to={roleInfo.home} replace /> : (
              <Routes>
                <Route path="/producer" element={<GeneratorDashboard />} />
                <Route path="/producer/log-batch" element={<LogBatchScreen />} />
                <Route path="/producer/stock" element={<StockScreen />} />
                <Route path="/producer/plants" element={<PlantsScreen />} />
                <Route path="/producer/specs" element={<GradeSpecsScreen />} />
                <Route path="/generator" element={<Navigate to="/producer" replace />} />
                <Route path="/generator/log-batch" element={<Navigate to="/producer/log-batch" replace />} />
                <Route path="/generator/stock" element={<Navigate to="/producer/stock" replace />} />
                <Route path="/generator/plants" element={<Navigate to="/producer/plants" replace />} />
                <Route path="/generator/specs" element={<Navigate to="/producer/specs" replace />} />
                <Route path="/operator" element={<OperatorScreen />} />
                <Route path="/buyer" element={<BuyerScreen />} />
                <Route path="/buyer/orders" element={<OrdersScreen />} />
                <Route path="/live-map" element={<LiveMapScreen />} />
                <Route path="/photo-log" element={<PhotoLogScreen />} />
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
