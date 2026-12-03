import { useMemo, useState } from 'react'
import MapView, { type MapMarker } from '../MapView'
import { makeMapMarkers } from '../mapData'
import { useRoutes } from '../hooks/useRoutes'
import { useAshhub, orderStatusFor } from '../store'
import { useToast } from '../ToastContext'
import type { LatLng, PickupRequest } from '../types'
import { MapDrawer, MetricStrip, PageTitle, Panel, StatusTag, formatTimestamp } from '../ui'
import { optimizeStopsByProximity, straightLineRoute } from '../geo'

function useDeviceLocation(onPosition: (position: LatLng) => void, onError: (message: string) => void) {
  return () => {
    if (!navigator.geolocation) {
      onError('Location access unavailable.')
      return
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => onPosition({ lat: coords.latitude, lng: coords.longitude }),
      () => onError('Location permission denied or unavailable.'),
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }
}

function PickupActions({ pickup }: { pickup: PickupRequest }) {
  const setPickupStatus = useAshhub((state) => state.setPickupStatus)
  const addEarning = useAshhub((state) => state.addEarning)
  const showToast = useToast()
  const [payout, setPayout] = useState('')

  const advance = () => {
    const next = pickup.status === 'Open'
      ? 'Accepted'
      : pickup.status === 'Accepted'
        ? 'Picked Up'
        : 'Delivered'
    if (next === 'Delivered') {
      const amount = Number(payout)
      if (!payout.trim() || !Number.isFinite(amount) || amount < 0) {
        showToast('Enter a non-negative demo payout.')
        return
      }
    }
    try {
      setPickupStatus(pickup.id, next)
      if (next === 'Delivered') addEarning(pickup.id, Number(payout))
      showToast(`Pickup ${pickup.id}: ${next}.`)
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Pickup update failed.')
    }
  }

  if (pickup.status === 'Delivered') return <StatusTag value="Delivered" />
  return (
    <div className="pickup-action">
      {pickup.status === 'Picked Up' && (
        <label className="payout-input">
          Demo payout (₹)
          <input type="number" min="0" step="any" value={payout} onChange={(event) => setPayout(event.target.value)} />
        </label>
      )}
      <button className="button button-dark" type="button" onClick={advance}>
        {pickup.status === 'Open' ? 'Accept' : pickup.status === 'Accepted' ? 'Picked up' : 'Delivered'}
      </button>
    </div>
  )
}

export default function OperatorScreen() {
  const plants = useAshhub((state) => state.plants)
  const batches = useAshhub((state) => state.batches)
  const pickups = useAshhub((state) => state.pickupRequests)
  const earnings = useAshhub((state) => state.earnings)
  const orders = useAshhub((state) => state.orders)
  const setBatchStatus = useAshhub((state) => state.setBatchStatus)
  const showToast = useToast()
  const [origin, setOrigin] = useState<LatLng | null>(() => plants.find((site) => site.id === 'mill-03')?.position ?? null)
  const [hub, setHub] = useState<LatLng | null>(() => plants.find((site) => site.id === 'rtps')?.position ?? null)
  const [pinTarget, setPinTarget] = useState<'operator' | 'hub'>('operator')
  const [selectedMarker, setSelectedMarker] = useState<MapMarker | null>(null)
  const { activeRoute, calculate, setActiveRoute } = useRoutes()
  const mapMarkers = useMemo(() => {
    const shared = makeMapMarkers(plants, batches, pickups)
    if (origin) shared.push({ id: 'operator-origin', name: 'Shakti Fleet BC-04', kind: 'pickup', position: origin })
    if (hub) shared.push({ id: 'hub-location', name: 'Co-located hub', kind: 'plant', position: hub })
    return shared
  }, [plants, batches, pickups, origin, hub])
  const acceptedStops = useMemo(() => pickups.filter((pickup) => pickup.status === 'Accepted'), [pickups])
  const inboundTonnes = pickups
    .filter((pickup) => pickup.status === 'Accepted' || pickup.status === 'Picked Up')
    .reduce((sum, pickup) => sum + pickup.weightTonnes, 0)
  const outboundProducts = orders.flatMap((order) => order.lines.map((line) => ({
    ...line,
    orderId: order.id,
    status: orderStatusFor(order, batches),
  }))).filter((line) => line.status !== 'Delivered')
  const routeOrigin = origin ? { id: 'operator-origin', position: origin } : null
  const routeHub = hub ? { id: 'hub', position: hub } : null
  const demoRoute = useMemo(() => {
    if (!origin || !hub) return null
    const stops = optimizeStopsByProximity(origin, acceptedStops.map((pickup) => pickup.position))
    return straightLineRoute('operator-origin', origin, 'hub', hub, stops)
  }, [acceptedStops, hub, origin])
  const displayedRoute = activeRoute ?? demoRoute
  const setMyLocation = useDeviceLocation((position) => {
    setOrigin(position)
    setActiveRoute(null)
  }, showToast)

  const buildRoute = async () => {
    if (!routeOrigin || !routeHub) {
      showToast('Set operator and hub pins first.')
      return
    }
    const stops = acceptedStops.map((pickup) => ({ id: pickup.id, position: pickup.position }))
    await calculate(routeOrigin, routeHub, stops)
  }

  const deliverBatch = (id: string) => {
    try {
      setBatchStatus(id, 'Delivered')
      showToast('Order delivery recorded.')
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Delivery update failed.')
    }
  }

  return (
    <div className="screen-stack">
      <PageTitle eyebrow="Logistics Partner" title="Route desk" detail="Shakti Fleet BC-04 / village bagasse inbound / Grade A blocks + Grade B pond blankets outbound" />
      <MetricStrip items={[
        { label: 'Open pickups', value: String(pickups.filter((pickup) => pickup.status === 'Open').length) },
        { label: 'Accepted stops', value: String(acceptedStops.length) },
        { label: 'Inbound bagasse', value: `${inboundTonnes.toFixed(1)} t`, detail: 'Demo + local' },
        { label: 'Completed runs', value: String(earnings.length) },
      ]} />
      <div className="operator-grid">
        <div className="operator-left">
          <Panel title="Pickup requests" meta={<span>{pickups.length} records</span>}>
            <div className="table-scroll">
              <table className="data-table compact-table">
                <thead><tr><th>Village</th><th>Bagasse t</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  {pickups.map((pickup) => (
                    <tr key={pickup.id}>
                      <td><strong>{pickup.village}</strong><small>{pickup.sourceName}</small></td>
                      <td>{pickup.weightTonnes.toFixed(1)}</td>
                      <td><StatusTag value={pickup.status} /></td>
                      <td><PickupActions pickup={pickup} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
          <Panel title="Route pins" meta={<span className="demo-label">Click map to set</span>}>
            <div className="toggle-row" role="group" aria-label="Map pin type">
              <button type="button" aria-pressed={pinTarget === 'operator'} onClick={() => setPinTarget('operator')}>Fleet location</button>
              <button type="button" aria-pressed={pinTarget === 'hub'} onClick={() => setPinTarget('hub')}>Hub</button>
              <button type="button" className="text-button" onClick={setMyLocation}>Use GPS</button>
            </div>
            <div className="route-coordinates">
              <span>Fleet <code>{origin ? `${origin.lat.toFixed(4)}, ${origin.lng.toFixed(4)}` : 'Pin required'}</code></span>
              <span>Hub <code>{hub ? `${hub.lat.toFixed(4)}, ${hub.lng.toFixed(4)}` : 'Pin required'}</code></span>
            </div>
            <button type="button" className="button button-dark" onClick={() => void buildRoute()}>Optimize accepted stops</button>
          </Panel>
          <Panel title="Two-way load" meta={<span className="demo-label">Live store</span>}>
            <div className="load-ledger">
              <div><span>Inbound</span><strong>{inboundTonnes.toFixed(1)} t bagasse</strong></div>
              <div><span>Outbound</span><strong>{outboundProducts.length} product lines</strong></div>
              {outboundProducts.slice(0, 5).map((line) => (
                <div key={`${line.orderId}-${line.batchId}`}>
                  <span>Grade {line.grade} / {line.product}<small>{line.orderId} / {line.status}</small></span>
                  <strong>{line.quantity} {line.unit}</strong>
                </div>
              ))}
              {!outboundProducts.length && <small>No outbound order loads</small>}
            </div>
            {displayedRoute && (
              <div className="route-result" role="status">
                <strong>{displayedRoute.distanceKm.toFixed(1)} km</strong>
                <span>{displayedRoute.durationSeconds === null ? 'Road ETA unavailable' : `${Math.round(displayedRoute.durationSeconds / 60)} min`}</span>
                <small>{displayedRoute.source === 'osrm' ? 'OSRM road route' : displayedRoute.source === 'estimated' ? 'Offline estimate' : displayedRoute.source === 'google' ? 'Google road route' : 'Schematic straight-line route'}</small>
              </div>
            )}
          </Panel>
        </div>
        <div className="operator-right">
          <Panel title="Live route map" meta={<span className="demo-label">Shared markers</span>}>
            <MapView
              markers={mapMarkers}
              center={origin ?? hub ?? plants[0]?.position}
              selectedMarkerId={selectedMarker?.id}
              onMarkerSelect={setSelectedMarker}
              onPinSelect={(position) => {
                if (pinTarget === 'operator') setOrigin(position)
                else setHub(position)
                setActiveRoute(null)
              }}
              route={displayedRoute}
              className="operator-map"
              onMapError={showToast}
            />
            <MapDrawer marker={selectedMarker} onClose={() => setSelectedMarker(null)} />
          </Panel>
          <Panel title="Outbound deliveries" meta={<span>{orders.length} orders</span>}>
            <div className="table-scroll">
              <table className="data-table compact-table">
                <thead><tr><th>Order</th><th>Batch</th><th>Delivery status</th><th>Action</th></tr></thead>
                <tbody>
                  {orders.flatMap((order) => order.lines.map((line) => {
                    const batch = batches.find((item) => item.id === line.batchId)
                    if (!batch) return null
                    const status = orderStatusFor(order, batches)
                    return (
                      <tr key={`${order.id}-${batch.id}`}>
                        <td>{order.id}<small>{order.company}</small></td>
                        <td>{batch.id}</td>
                        <td><StatusTag value={status} /></td>
                        <td>{batch.status === 'Delivered' ? <span>Complete</span> : <button className="text-button" type="button" onClick={() => deliverBatch(batch.id)}>Mark delivered</button>}</td>
                      </tr>
                    )
                  }))}
                  {!orders.length && <tr><td className="empty-row" colSpan={4}>No buyer orders</td></tr>}
                </tbody>
              </table>
            </div>
          </Panel>
          <Panel title="Earnings ledger" meta={<span className="demo-label">User-entered demo payout</span>}>
            <div className="table-scroll">
              <table className="data-table compact-table">
                <thead><tr><th>Run</th><th>Payout</th><th>Recorded</th></tr></thead>
                <tbody>
                  {earnings.map((item) => <tr key={item.id}><td>{item.runId}</td><td>₹{item.amount.toLocaleString('en-IN')}</td><td>{formatTimestamp(item.at)}</td></tr>)}
                  {!earnings.length && <tr><td className="empty-row" colSpan={3}>No completed payouts</td></tr>}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  )
}
