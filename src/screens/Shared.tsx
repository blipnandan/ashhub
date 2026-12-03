import { useMemo, useState } from 'react'
import MapView, { type MapMarker } from '../MapView'
import { useRoutes } from '../hooks/useRoutes'
import { distanceKm, formatDistance } from '../geo'
import { makeHeatZones, makeMapMarkers } from '../mapData'
import { useAshhub } from '../store'
import { useToast } from '../ToastContext'
import type { BatchStatus, Facility, Grade } from '../types'
import { MapDrawer, PageTitle, Panel, StatusTag, formatTimestamp } from '../ui'
import { moduleSpecs } from '../content'

export function LiveMapScreen() {
  const plants = useAshhub((state) => state.plants)
  const batches = useAshhub((state) => state.batches)
  const pickups = useAshhub((state) => state.pickupRequests)
  const distanceCache = useAshhub((state) => state.distanceCache)
  const showToast = useToast()
  const [plantId, setPlantId] = useState(plants.find((site) => site.kind === 'plant')?.id ?? '')
  const [heatMode, setHeatMode] = useState<'ash' | 'bagasse'>('ash')
  const [selectedMarker, setSelectedMarker] = useState<MapMarker | null>(null)
  const [calculating, setCalculating] = useState(false)
  const selectedPlant = plants.find((site) => site.id === plantId && site.kind === 'plant')
  const mills = plants.filter((site) => site.kind === 'mill')
  const markers = useMemo(() => makeMapMarkers(plants, batches, pickups), [plants, batches, pickups])
  const heatZones = useMemo(() => makeHeatZones(batches, pickups), [batches, pickups])
  const { activeRoute, calculate, directions, setActiveRoute } = useRoutes()

  const routeFor = (mill: Facility) =>
    activeRoute && selectedPlant && activeRoute.originId === selectedPlant.id && activeRoute.destinationId === mill.id
      ? activeRoute
      : distanceCache[`${selectedPlant?.id}::${mill.id}`]

  const loadRoute = async (mill: Facility, external: boolean) => {
    if (!selectedPlant) return
    try {
      if (external) await directions(selectedPlant, mill)
      else await calculate(selectedPlant, mill)
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Route unavailable.')
    }
  }

  const calculateAllRoutes = async () => {
    if (!selectedPlant) return
    setCalculating(true)
    try {
      const results = await Promise.all(mills.map((mill) => calculate(selectedPlant, mill, [], false)))
      const estimated = results.filter((result) => result.source === 'estimated' || result.source === 'straight-line').length
      showToast(`${results.length} routes ready; ${estimated} offline estimates.`)
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Road routes could not be calculated.')
    } finally {
      setCalculating(false)
    }
  }

  return (
    <div className="screen-stack">
      <PageTitle eyebrow="Spatial intelligence" title="Live map" detail="Approximate plant pins / schematic mill clusters" />
      <div className="live-map-grid">
        <Panel title="Corridor map" meta={<span className="demo-label">Heat zones by source</span>}>
          <div className="map-filter-bar">
            <label>Power plant
              <select value={plantId} onChange={(event) => { setPlantId(event.target.value); setActiveRoute(null) }}>
                {plants.filter((site) => site.kind === 'plant').map((site) => <option value={site.id} key={site.id}>{site.name}</option>)}
              </select>
            </label>
            <div className="toggle-row" role="group" aria-label="Heat zone material">
              <button type="button" aria-pressed={heatMode === 'ash'} onClick={() => setHeatMode('ash')}>Ash zones</button>
              <button type="button" aria-pressed={heatMode === 'bagasse'} onClick={() => setHeatMode('bagasse')}>Bagasse zones</button>
            </div>
          </div>
          <MapView
            markers={markers}
            center={selectedPlant?.position}
            selectedMarkerId={selectedMarker?.id}
            onMarkerSelect={setSelectedMarker}
            heatZones={heatZones}
            heatMode={heatMode}
            route={activeRoute}
            className="live-map-canvas"
            onMapError={showToast}
          />
          <MapDrawer marker={selectedMarker} onClose={() => setSelectedMarker(null)} />
          <div className="map-legend"><span><i className="legend-plant" />Power plant</span><span><i className="legend-mill" />Sugar mill</span><span><i className="legend-batch" />Batch / pickup</span></div>
        </Panel>
        <Panel title="Plant-to-mill distance" meta={<button className="text-button" type="button" disabled={!selectedPlant || calculating} onClick={() => void calculateAllRoutes()}>{calculating ? 'Calculating' : 'Calculate all roads'}</button>}>
          <div className="table-scroll">
            <table className="data-table compact-table">
              <thead><tr><th>Plant / mill</th><th>Straight-line</th><th>Road km</th><th>Drive time (min)</th><th>Action</th></tr></thead>
              <tbody>
                {mills.map((mill) => {
                  const route = routeFor(mill)
                  const straight = selectedPlant ? distanceKm(selectedPlant.position, mill.position) : null
                  return (
                    <tr key={mill.id} className="route-select-row" onClick={() => void loadRoute(mill, false)}>
                      <td>
                        <button type="button" className="row-button" aria-label={`Calculate road route to ${mill.name}`} onClick={(event) => {
                          event.stopPropagation()
                          void loadRoute(mill, false)
                        }}>{mill.name}</button>
                        <small>Location schematic</small>
                      </td>
                      <td>{straight === null ? 'Not set' : formatDistance(straight)}</td>
                      <td>{route ? formatDistance(route.distanceKm) : 'Not calculated'}
                        {route && <small>{route.source === 'osrm' ? 'OSRM road route' : route.source === 'estimated' ? 'Offline estimate' : route.source === 'google' ? 'Google road route' : 'Straight-line only'}</small>}
                      </td>
                      <td>{route
                        ? route.durationSeconds === null ? 'Unavailable' : `${Math.round(route.durationSeconds / 60)} min`
                        : 'Not calculated'}</td>
                      <td><button className="text-button" type="button" disabled={!selectedPlant} onClick={(event) => {
                        event.stopPropagation()
                        void loadRoute(mill, true)
                      }}>Get directions</button></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="panel-footnote">OSRM driving routes. Offline fallback: straight-line distance × 1.28, at 45 km/h.</p>
        </Panel>
      </div>
    </div>
  )
}

function csvCell(value: string | number) {
  const text = String(value)
  const safeText = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
  return `"${safeText.replaceAll('"', '""')}"`
}

export function RegulatorScreen() {
  const batches = useAshhub((state) => state.batches)
  const plants = useAshhub((state) => state.plants)
  const showToast = useToast()
  const divertedStatuses = new Set<BatchStatus>(['Processed', 'Listed', 'Sold', 'Delivered'])
  const totals = (['A', 'B', 'C'] as Grade[]).map((grade) => ({
    grade,
    count: batches.filter((batch) => batch.grade === grade).length,
    tonnes: batches.filter((batch) => batch.grade === grade && divertedStatuses.has(batch.status))
      .reduce((sum, batch) => sum + batch.weightTonnes, 0),
  }))
  const divertedTonnes = batches
    .filter((batch) => divertedStatuses.has(batch.status))
    .reduce((sum, batch) => sum + batch.weightTonnes, 0)

  const exportCsv = () => {
    const header = ['batch_id', 'material', 'source', 'grade', 'product', 'weight_tonnes', 'status', 'moisture_percent', 'carbon_profile', 'custody_events']
    const rows = batches.map((batch) => [
      batch.id,
      batch.material,
      plants.find((site) => site.id === batch.sourceId)?.name ?? batch.sourceName,
      batch.grade,
      batch.product,
      batch.weightTonnes,
      batch.status,
      batch.metrics.moisturePercent ?? '',
      batch.profile.carbon ?? '',
      batch.custody.map((event) => `${event.status} @ ${event.at}`).join(' | '),
    ])
    try {
      const blob = new Blob([`\uFEFF${[header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')}`], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = 'ashhub-batch-audit.csv'
      document.body.append(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      showToast('Audit CSV exported.')
    } catch {
      showToast('CSV export unavailable.')
    }
  }

  return (
    <div className="screen-stack">
      <PageTitle eyebrow="Compliance" title="Regulator view" detail="Audit ledger / demo and local entries" action={<button className="button button-dark" type="button" onClick={exportCsv}>Export CSV</button>} />
      <div className="audit-summary">
        <div><span>EPR diversion</span><strong>{divertedTonnes.toFixed(1)} t</strong><small>Processed / listed / sold / delivered</small></div>
        {totals.map((item) => <div key={item.grade}><span>Grade {item.grade}</span><strong>{item.count} batches</strong><small>{item.tonnes.toFixed(1)} t diverted</small></div>)}
      </div>
      <Panel title="Batch audit" meta={<span>{batches.length} records</span>}>
        <div className="table-scroll">
          <table className="data-table compact-table audit-table">
            <thead><tr><th>Batch</th><th>Source</th><th>Material / grade</th><th>Tonnes</th><th>Moisture</th><th>Carbon</th><th>Status</th><th>Custody</th></tr></thead>
            <tbody>{batches.map((batch) => (
              <tr key={batch.id}>
                <td>{batch.id}<small>{formatTimestamp(batch.createdAt)}</small></td>
                <td>{plants.find((site) => site.id === batch.sourceId)?.name ?? batch.sourceName}</td>
                <td>{batch.material} / {batch.grade}<small>{batch.product}</small></td>
                <td>{batch.weightTonnes}</td>
                <td>{batch.metrics.moisturePercent === null ? 'Not recorded' : `${batch.metrics.moisturePercent}%`}</td>
                <td>{batch.profile.carbon ?? 'Not recorded'}</td>
                <td><StatusTag value={batch.status} /></td>
                <td>{batch.custody.length}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </Panel>
      <span className="panel-footnote">Diversion totals are local demo-ledger sums, not reported national statistics.</span>
    </div>
  )
}

export function ModulesScreen() {
  return (
    <div className="screen-stack">
      <PageTitle eyebrow="Platform" title="CAB-OS modules" detail="Expandable capability ledger" />
      <Panel title="System modules" meta={<span>7 modules</span>}>
        <div className="module-ledger">
          {moduleSpecs.map((item, index) => (
            <details key={item.module} className="module-row">
              <summary><span className="module-number">{String(index + 1).padStart(2, '0')}</span><span className="module-gap">{item.gap}</span><strong>{item.module}</strong><span className="module-open">Expand</span></summary>
              <div><small>Covers</small><span>{item.coverage}</span></div>
            </details>
          ))}
        </div>
      </Panel>
    </div>
  )
}

