import type { ReactNode } from 'react'
import type { MapMarker } from './MapView'

export function PageTitle({
  eyebrow,
  title,
  detail,
  action,
}: {
  eyebrow: string
  title: string
  detail?: string
  action?: ReactNode
}) {
  return (
    <header className="page-title">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        {detail && <span>{detail}</span>}
      </div>
      {action && <div className="page-title-action">{action}</div>}
    </header>
  )
}

export function Panel({
  title,
  meta,
  children,
  className = '',
}: {
  title: string
  meta?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`panel ${className}`}>
      <header className="panel-heading">
        <h2>{title}</h2>
        {meta && <div>{meta}</div>}
      </header>
      {children}
    </section>
  )
}

export function MetricStrip({ items }: { items: { label: string; value: string; detail?: string }[] }) {
  return (
    <div className="metric-strip">
      {items.map((item) => (
        <div className="metric-cell" key={item.label}>
          <span>{item.label}</span>
          <strong>{item.value}</strong>
          {item.detail && <small>{item.detail}</small>}
        </div>
      ))}
    </div>
  )
}

export function StatusTag({ value }: { value: string }) {
  return <span className={`status-tag status-${value.toLowerCase().replace(/[^a-z]+/g, '-')}`}>{value}</span>
}

export function MapDrawer({
  marker,
  onClose,
}: {
  marker: MapMarker | null
  onClose: () => void
}) {
  if (!marker) return null
  return (
    <aside className="map-side-drawer" aria-label="Map location details">
      <div className="drawer-heading">
        <div>
          <p className="eyebrow">Map selection</p>
          <h3>{marker.name}</h3>
        </div>
        <button type="button" className="text-button" onClick={onClose}>Close</button>
      </div>
      <span>{marker.detail ?? 'Location record'}</span>
      <code>{marker.position.lat.toFixed(5)}, {marker.position.lng.toFixed(5)}</code>
      {marker.tonnes !== undefined && <strong>{marker.tonnes.toLocaleString()} demo tonnes</strong>}
    </aside>
  )
}

export function EmptyRow({ children, colSpan = 5 }: { children: string; colSpan?: number }) {
  return <tr><td className="empty-row" colSpan={colSpan}>{children}</td></tr>
}

export function money(value: number, unit: string) {
  return `₹${value.toLocaleString('en-IN')} / ${unit}`
}

export function formatTimestamp(value: string) {
  return new Date(value).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}
