import { useMemo, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import AddressField from '../AddressField'
import LocationPicker from '../LocationPicker'
import MapView, { type MapMarker } from '../MapView'
import { classifyGrade, gradeSpecs } from '../content'
import { distanceKm, formatDistance } from '../geo'
import { makeMapMarkers } from '../mapData'
import { useRoutes } from '../hooks/useRoutes'
import { useAshhub, batchStatuses } from '../store'
import { useToast } from '../ToastContext'
import type { Batch, BatchStatus, Facility, Grade, GradeProfile, LatLng, Material, Pond } from '../types'
import { pondRiskFor } from '../pondRisk'
import { MapDrawer, MetricStrip, PageTitle, Panel, StatusTag, formatTimestamp } from '../ui'

const numericFields = [
  ['loiPercent', 'LOI (%)'],
  ['moisturePercent', 'Moisture (%)'],
  ['silicaAluminaRatio', 'Silica/alumina ratio'],
  ['salinity', 'Salinity test value'],
] as const

function isGrade(value: string): value is Grade {
  return value === 'A' || value === 'B' || value === 'C'
}

function profileFromForm(data: FormData, material: Material): GradeProfile | null {
  if (material === 'bagasse') {
    const route = String(data.get('bagasseRoute') ?? '')
    return isGrade(route) ? { bagasseRoute: route } : null
  }
  const carbon = String(data.get('carbon') ?? '')
  const silica = String(data.get('silica') ?? '')
  const salinity = String(data.get('salinityProfile') ?? '')
  const ashCharacter = String(data.get('ashCharacter') ?? '')
  if (
    !['low', 'moderate', 'high'].includes(carbon) ||
    !['high', 'other'].includes(silica) ||
    !['low', 'other'].includes(salinity) ||
    !['oxidized', 'partially-combusted', 'other'].includes(ashCharacter)
  ) return null
  return {
    carbon: carbon as GradeProfile['carbon'],
    silica: silica as GradeProfile['silica'],
    salinity: salinity as GradeProfile['salinity'],
    ashCharacter: ashCharacter as GradeProfile['ashCharacter'],
  }
}

function BatchStatusSelect({ batch }: { batch: Batch }) {
  const setBatchStatus = useAshhub((state) => state.setBatchStatus)
  const showToast = useToast()
  return (
    <select
      aria-label={`Status for ${batch.id}`}
      value={batch.status}
      onChange={(event) => {
        try {
          setBatchStatus(batch.id, event.currentTarget.value as BatchStatus)
          showToast(`Batch ${batch.id} status recorded.`)
        } catch (error) {
          showToast(error instanceof Error ? error.message : 'Batch update failed.')
        }
      }}
    >
      {batchStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
    </select>
  )
}

function ListingPriceEditor({ batch }: { batch: Batch }) {
  const listing = useAshhub((state) => state.listings.find((item) => item.batchId === batch.id))
  const setListingPrice = useAshhub((state) => state.setListingPrice)
  const showToast = useToast()
  const [value, setValue] = useState(String(listing?.priceDemo ?? 0))
  if (!listing) return <span className="table-dash">Not listed</span>
  return (
    <div className="price-editor">
      <label className="visually-hidden" htmlFor={`price-${listing.id}`}>Demo price for {listing.id}</label>
      <input id={`price-${listing.id}`} type="number" min="0" step="any" value={value} onChange={(event) => setValue(event.target.value)} />
      <button
        type="button"
        className="text-button"
        onClick={() => {
          try {
            setListingPrice(listing.id, Number(value))
            showToast('Demo price saved.')
          } catch (error) {
            showToast(error instanceof Error ? error.message : 'Price update failed.')
          }
        }}
      >
        Save
      </button>
    </div>
  )
}

function PondRow({ pond, facility }: { pond: Pond; facility?: Facility }) {
  const save = useAshhub((state) => state.setPondReading)
  const showToast = useToast()
  const [fill, setFill] = useState(pond.fillPercent === null ? '' : String(pond.fillPercent))
  const fillValue = fill.trim() === '' ? null : Number(fill)
  const risk = fillValue === null || !Number.isFinite(fillValue) ? 'unrated' : pondRiskFor(fillValue)
  const riskLabel = risk === 'unrated' ? 'Unrated' : risk === 'high' ? 'High' : risk === 'moderate' ? 'Moderate' : 'Normal'
  return (
    <tr>
      <td><strong>{facility?.name ?? pond.plantId}</strong><small>{pond.name}</small></td>
      <td>
        <input
          aria-label={`Fill level for ${facility?.name ?? pond.plantId}`}
          className="table-number"
          type="number"
          min="0"
          max="100"
          step="any"
          value={fill}
          onChange={(event) => setFill(event.target.value)}
        />
      </td>
      <td><StatusTag value={riskLabel} /></td>
      <td>
        <button
          type="button"
          className="text-button"
          disabled={fill === ''}
          onClick={() => {
            try {
              save(pond.id, Number(fill))
              showToast('Pond reading saved.')
            } catch (error) {
              showToast(error instanceof Error ? error.message : 'Pond update failed.')
            }
          }}
        >Save</button>
      </td>
    </tr>
  )
}

export function GeneratorDashboard() {
  const batches = useAshhub((state) => state.batches)
  const ponds = useAshhub((state) => state.ponds)
  const plants = useAshhub((state) => state.plants)
  const divertedStatuses = new Set(['Processed', 'Listed', 'Sold', 'Delivered'])
  const logged = batches.reduce((sum, batch) => sum + batch.weightTonnes, 0)
  const diverted = batches.filter((batch) => divertedStatuses.has(batch.status)).reduce((sum, batch) => sum + batch.weightTonnes, 0)
  const recent = [...batches].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6)

  return (
    <div className="screen-stack">
      <PageTitle eyebrow="Feedstock Producer workspace" title="Overview" detail="Local demo dataset / shared across all roles" />
      <MetricStrip items={[
        { label: 'Tonnes logged', value: logged.toFixed(1), detail: 'Demo + local entries' },
        { label: 'Tonnes diverted', value: diverted.toFixed(1), detail: 'Processed to delivered' },
        { label: 'Grade A', value: String(batches.filter((batch) => batch.grade === 'A').length), detail: 'Batches' },
        { label: 'Grade B', value: String(batches.filter((batch) => batch.grade === 'B').length), detail: 'Batches' },
        { label: 'Grade C', value: String(batches.filter((batch) => batch.grade === 'C').length), detail: 'Batches' },
      ]} />
      <div className="dashboard-grid">
        <Panel title="Ash pond tracker" meta={<span className="demo-label">Sample readings / editable</span>}>
          <div className="table-scroll">
            <table className="data-table compact-table">
              <thead><tr><th>Plant / pond</th><th>Fill %</th><th>Risk</th><th>Update</th></tr></thead>
              <tbody>
                {ponds.map((pond) => <PondRow key={pond.id} pond={pond} facility={plants.find((site) => site.id === pond.plantId)} />)}
              </tbody>
            </table>
          </div>
          <span className="panel-footnote">Risk auto-assigns: High &gt; 80%, Moderate 65–80%, Normal &lt; 65%.</span>
        </Panel>
        <Panel title="Recent batches" meta={<Link to="/producer/stock" className="text-link">View stock</Link>}>
          <div className="table-scroll">
            <table className="data-table compact-table">
              <thead><tr><th>Batch</th><th>Grade</th><th>Tonnes</th><th>Status</th></tr></thead>
              <tbody>
                {recent.map((batch) => (
                  <tr key={batch.id}>
                    <td><Link to={`/passport?batch=${batch.id}`}>{batch.id}</Link></td>
                    <td><b className={`grade-text grade-text-${batch.grade.toLowerCase()}`}>{batch.grade}</b></td>
                    <td>{batch.weightTonnes.toFixed(1)}</td>
                    <td><StatusTag value={batch.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
      <Panel title="Source context" meta={<span className="demo-label">Blueprint figures</span>}>
        <div className="context-strip">
          {useAshhub.getState().indiaContext.map((item) => (
            <div key={item.label}><strong>{item.value}</strong><span>{item.label}</span></div>
          ))}
        </div>
      </Panel>
    </div>
  )
}

export function LogBatchScreen() {
  const formRef = useRef<HTMLFormElement>(null)
  const plants = useAshhub((state) => state.plants)
  const batches = useAshhub((state) => state.batches)
  const pickups = useAshhub((state) => state.pickupRequests)
  const addBatch = useAshhub((state) => state.addBatch)
  const showToast = useToast()
  const sites = useMemo(() => makeMapMarkers(plants, batches, pickups), [plants, batches, pickups])
  const [material, setMaterial] = useState<Material>('ash')
  const sampleGrades = [...new Set(batches.filter((batch) => batch.demo && batch.material === material).map((batch) => batch.grade))]
  const sourceSites = plants.filter((site) => site.kind === (material === 'ash' ? 'plant' : 'mill'))
  const [sourceId, setSourceId] = useState('rtps')
  const source = plants.find((site) => site.id === sourceId) ?? sourceSites[0]
  const [position, setPosition] = useState<LatLng | null>(source?.position ?? null)
  const [gradePreview, setGradePreview] = useState<Grade | null>(null)
  const [sampleGrade, setSampleGrade] = useState<Grade>('A')
  const [filledSample, setFilledSample] = useState<Batch | null>(null)
  const [sampleFormKey, setSampleFormKey] = useState(0)

  const updatePreview = () => {
    const form = formRef.current
    if (!form) return
    const data = new FormData(form)
    const currentMaterial = String(data.get('material') ?? 'ash') as Material
    setMaterial(currentMaterial)
    setFilledSample(null)
    setGradePreview(classifyGrade(currentMaterial, profileFromForm(data, currentMaterial) ?? {}))
  }

  const changeMaterial = (value: Material) => {
    setMaterial(value)
    setGradePreview(null)
    setFilledSample(null)
    setSampleFormKey((key) => key + 1)
    const firstGradeSample = batches.find((batch) => batch.demo && batch.material === value)
    if (firstGradeSample) setSampleGrade(firstGradeSample.grade)
    const first = plants.find((site) => site.kind === (value === 'ash' ? 'plant' : 'mill'))
    if (first) {
      setSourceId(first.id)
      setPosition(first.position)
    }
  }

  const fillSampleBatch = () => {
    const matches = batches.filter((batch) =>
      batch.demo && batch.material === material && batch.grade === sampleGrade,
    )
    const sample = matches.find((batch) => material === 'ash' && batch.sourceId === 'rtps') ?? matches[0]
    if (!sample) {
      showToast(`No Grade ${sampleGrade} ${material} sample is available.`)
      return
    }
    setFilledSample(sample)
    setMaterial(sample.material)
    setSourceId(sample.sourceId)
    setPosition(sample.position)
    setGradePreview(sample.grade)
    setSampleFormKey((key) => key + 1)
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!position) {
      showToast('Choose a map pin or use your location.')
      return
    }
    const data = new FormData(event.currentTarget)
    const currentMaterial = String(data.get('material')) as Material
    const profile = profileFromForm(data, currentMaterial)
    const grade = profile && classifyGrade(currentMaterial, profile)
    if (!grade || !profile) {
      showToast('No source-grade profile matches these selections.')
      return
    }
    const metrics = {
      loiPercent: Number(data.get('loiPercent')),
      moisturePercent: Number(data.get('moisturePercent')),
      silicaAluminaRatio: Number(data.get('silicaAluminaRatio')),
      salinity: Number(data.get('salinity')),
    }
    const product = String(data.get('product') ?? gradeSpecs[grade].products[0])
    try {
      const batch = addBatch({
        material: currentMaterial,
        sourceId: String(data.get('sourceId')),
        weightTonnes: Number(data.get('weightTonnes')),
        metrics,
        profile,
        grade,
        product,
        status: 'Generated',
        position,
      })
      showToast(`Grade ${grade} batch ${batch.id} logged.`)
      event.currentTarget.reset()
      setFilledSample(null)
      setSampleFormKey((key) => key + 1)
      setGradePreview(null)
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Batch could not be saved.')
    }
  }

  return (
    <div className="screen-stack">
      <PageTitle eyebrow="Feedstock Producer / source logging" title="Log batch" detail="Numeric values are recorded; grade cutoffs are qualitative in the blueprint." />
      <div className="work-split log-batch-layout">
        <Panel title="Batch details" meta={<span className="demo-label">A/B/C auto-grade enabled</span>}>
          <div className="sample-batch-tools">
            <label>
              Sample grade
              <select value={sampleGrade} onChange={(event) => setSampleGrade(event.target.value as Grade)}>
                {sampleGrades.map((grade) => <option key={grade} value={grade}>Grade {grade}</option>)}
              </select>
            </label>
            <button type="button" className="button button-outline" onClick={fillSampleBatch}>Fill Sample Batch</button>
          </div>
          <form key={sampleFormKey} ref={formRef} className="form-grid" onSubmit={submit} onChange={updatePreview}>
            <label>
              Material
              <select name="material" value={material} onChange={(event) => changeMaterial(event.target.value as Material)}>
                <option value="ash">Coal ash</option>
                <option value="bagasse">Sugarcane bagasse</option>
              </select>
            </label>
            <label>
              Source {material === 'ash' ? 'plant' : 'mill'}
              <select name="sourceId" value={source?.id ?? ''} onChange={(event) => {
                setSourceId(event.target.value)
                const next = plants.find((site) => site.id === event.target.value)
                if (next) setPosition(next.position)
              }}>
                {sourceSites.map((site) => <option key={site.id} value={site.id}>{site.name}</option>)}
              </select>
            </label>
            <label>
              Weight (tonnes)
              <input name="weightTonnes" type="number" min="0.01" step="any" required defaultValue={filledSample?.weightTonnes ?? ''} />
            </label>
            {numericFields.map(([name, label]) => (
              <label key={name}>
                {label}
                <input name={name} type="number" min="0" step="any" required defaultValue={filledSample?.metrics[name] ?? ''} />
              </label>
            ))}
            {material === 'ash' ? (
              <>
                <label>Carbon profile<select name="carbon" required defaultValue={filledSample?.material === 'ash' ? filledSample.profile.carbon ?? '' : ''}><option value="" disabled>Select</option><option value="low">Low carbon</option><option value="moderate">Moderate carbon</option><option value="high">Carbon-rich</option></select></label>
                <label>Silica profile<select name="silica" required defaultValue={filledSample?.material === 'ash' ? filledSample.profile.silica ?? '' : ''}><option value="" disabled>Select</option><option value="high">High silica</option><option value="other">Not confirmed high</option></select></label>
                <label>Salinity profile<select name="salinityProfile" required defaultValue={filledSample?.material === 'ash' ? filledSample.profile.salinity ?? '' : ''}><option value="" disabled>Select</option><option value="low">Low salinity</option><option value="other">Not confirmed low</option></select></label>
                <label>Ash character<select name="ashCharacter" required defaultValue={filledSample?.material === 'ash' ? filledSample.profile.ashCharacter ?? '' : ''}><option value="" disabled>Select</option><option value="oxidized">Well-oxidized</option><option value="partially-combusted">Partially combusted, high-surface-area</option><option value="other">Other / unconfirmed</option></select></label>
              </>
            ) : (
              <label className="wide-field">Bagasse use profile<select name="bagasseRoute" required defaultValue={filledSample?.material === 'bagasse' ? filledSample.profile.bagasseRoute ?? filledSample.grade : ''}><option value="" disabled>Select blend route</option><option value="A">Grade A fiber blend</option><option value="B">Grade B agro-composite</option><option value="C">Activated bagasse bio-char</option></select></label>
            )}
            {gradePreview && (
              <div className={`grade-preview grade-preview-${gradePreview.toLowerCase()}`}>
                <span>Auto-routed grade</span><strong>Grade {gradePreview}</strong><small>{gradeSpecs[gradePreview].label}</small>
              </div>
            )}
            <label className="wide-field">
              Product
              <select
                name="product"
                required
                disabled={!gradePreview}
                key={gradePreview ?? 'unrouted'}
                defaultValue={filledSample?.grade === gradePreview ? filledSample.product : gradePreview ? gradeSpecs[gradePreview].products[0] : ''}
              >
                {gradePreview
                  ? gradeSpecs[gradePreview].products.map((product) => <option key={product} value={product}>{product}</option>)
                  : <option value="">Select a grade profile first</option>}
              </select>
            </label>
            <button type="submit" className="button button-dark">Log batch + QR passport</button>
          </form>
        </Panel>
        <Panel title="Location pin" meta={<span className="demo-label">Approximate seed sites</span>}>
          <LocationPicker
            position={position}
            onChange={setPosition}
            markers={sites}
            onError={showToast}
            height="410px"
          />
        </Panel>
      </div>
    </div>
  )
}

export function StockScreen() {
  const batches = useAshhub((state) => state.batches)
  const plants = useAshhub((state) => state.plants)
  return (
    <div className="screen-stack">
      <PageTitle eyebrow="Feedstock Producer / inventory" title="Stock ledger" detail={`${batches.length} local batches`} />
      <Panel title="Source-to-sink batches" meta={<span className="demo-label">Demo seed + local records</span>}>
        <div className="table-scroll">
          <table className="data-table stock-table">
            <thead><tr><th>Batch</th><th>Material / source</th><th>Grade / product</th><th>Tonnes</th><th>Status</th><th>Demo price / unit</th><th>Chain</th></tr></thead>
            <tbody>
              {batches.map((batch) => (
                <tr key={batch.id}>
                  <td><Link to={`/passport?batch=${batch.id}`}>{batch.id}</Link><small>{formatTimestamp(batch.createdAt)}</small></td>
                  <td>{batch.material}<small>{plants.find((site) => site.id === batch.sourceId)?.name ?? batch.sourceName}</small></td>
                  <td><b className={`grade-text grade-text-${batch.grade.toLowerCase()}`}>Grade {batch.grade}</b><small>{batch.product}</small></td>
                  <td>{batch.weightTonnes.toFixed(1)}</td>
                  <td><BatchStatusSelect batch={batch} /></td>
                  <td><ListingPriceEditor batch={batch} /></td>
                  <td><Link className="text-link" to={`/passport?batch=${batch.id}`}>Passport</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  )
}

export function PlantsScreen() {
  const plants = useAshhub((state) => state.plants)
  const batches = useAshhub((state) => state.batches)
  const pickups = useAshhub((state) => state.pickupRequests)
  const addPlant = useAshhub((state) => state.addPlant)
  const distanceCache = useAshhub((state) => state.distanceCache)
  const showToast = useToast()
  const [selectedPlantId, setSelectedPlantId] = useState(plants.find((site) => site.kind === 'plant')?.id ?? '')
  const selectedPlant = plants.find((site) => site.id === selectedPlantId && site.kind === 'plant')
  const [radiusKm, setRadiusKm] = useState(25)
  const [pin, setPin] = useState<LatLng | null>(null)
  const [selectedMarker, setSelectedMarker] = useState<MapMarker | null>(null)
  const [adding, setAdding] = useState(false)
  const [facilityKind, setFacilityKind] = useState<'plant' | 'mill'>('plant')
  const [address, setAddress] = useState('')
  const [facilityName, setFacilityName] = useState('')
  const markers = useMemo(() => makeMapMarkers(plants, batches, pickups), [plants, batches, pickups])
  const mills = plants.filter((site) => site.kind === 'mill')
  const { activeRoute, directions, setActiveRoute } = useRoutes()

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      showToast('Location access unavailable.')
      return
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => setPin({ lat: coords.latitude, lng: coords.longitude }),
      () => showToast('Location permission denied or unavailable.'),
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  const saveFacility = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!pin) {
      showToast('Choose a map pin or use your location.')
      return
    }
    const data = new FormData(event.currentTarget)
    try {
      const site = addPlant({
        name: String(data.get('name')).trim(),
        kind: facilityKind,
        address: address || 'Location entered by operator',
        position: pin,
      })
      setSelectedPlantId(site.kind === 'plant' ? site.id : selectedPlantId)
      setAdding(false)
      setAddress('')
      setFacilityName('')
      setPin(null)
      showToast('Site added to shared maps.')
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Site could not be added.')
    }
  }

  return (
    <div className="screen-stack">
      <PageTitle
        eyebrow="Shared spatial intelligence"
        title="Plants and mill clusters"
        detail="Plant pins are approximate. Cluster pins are schematic demo locations."
        action={<button type="button" className="button button-dark" onClick={() => setAdding((value) => !value)}>{adding ? 'Close form' : 'Add plant / mill'}</button>}
      />
      <div className="plant-workspace">
        <div className="plant-left">
          <Panel title="Sites" meta={<span>{plants.length} mapped</span>}>
            <div className="table-scroll">
              <table className="data-table compact-table">
                <thead><tr><th>Site</th><th>Type</th><th>Coordinates</th></tr></thead>
                <tbody>
                  {plants.map((site) => (
                    <tr key={site.id} className={site.id === selectedPlantId ? 'row-selected' : ''}>
                      <td><button className="row-button" type="button" onClick={() => site.kind === 'plant' && setSelectedPlantId(site.id)}>{site.name}</button><small>{site.address}</small></td>
                      <td>{site.kind}</td>
                      <td><code>{site.position.lat.toFixed(2)}, {site.position.lng.toFixed(2)}</code></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
          {adding && (
            <Panel title="Add site">
              <form className="form-grid form-grid-two" onSubmit={saveFacility}>
                <label>Name<input name="name" value={facilityName} onChange={(event) => setFacilityName(event.target.value)} required /></label>
                <label>Type<select value={facilityKind} onChange={(event) => setFacilityKind(event.target.value as 'plant' | 'mill')}><option value="plant">Power plant</option><option value="mill">Sugar mill</option></select></label>
                <div className="wide-field"><AddressField onResult={(location, foundAddress) => { setPin(location); setAddress(foundAddress) }} onError={showToast} /></div>
                <label className="wide-field">Address<input value={address} onChange={(event) => setAddress(event.target.value)} /></label>
                <p className="form-note wide-field">Click the map to pin, or use browser location.</p>
                <button className="button button-dark" type="submit">Save site</button>
              </form>
              <button className="text-button" type="button" onClick={useMyLocation}>Use my location</button>
            </Panel>
          )}
          <Panel title="Plant radius filter" meta={<span>{radiusKm} km</span>}>
            <label className="field-inline">
              Selected plant
              <select value={selectedPlantId} onChange={(event) => { setSelectedPlantId(event.target.value); setActiveRoute(null) }}>
                {plants.filter((site) => site.kind === 'plant').map((site) => <option key={site.id} value={site.id}>{site.name}</option>)}
              </select>
            </label>
            <label className="range-field">
              <span>10 km</span>
              <input type="range" min="10" max="100" step="5" value={radiusKm} onChange={(event) => setRadiusKm(Number(event.target.value))} />
              <span>100 km</span>
            </label>
          </Panel>
        </div>
        <div className="plant-right">
          <Panel title="Live map" meta={<span className="demo-label">Shared markers</span>}>
            <MapView
              markers={markers}
              center={selectedPlant?.position}
              radius={selectedPlant ? { center: selectedPlant.position, km: radiusKm } : null}
              selectedMarkerId={selectedMarker?.id}
              onMarkerSelect={setSelectedMarker}
              onPinSelect={adding ? setPin : undefined}
              pin={adding ? pin : null}
              route={activeRoute}
              className="plant-map"
              onMapError={showToast}
            />
            <MapDrawer marker={selectedMarker} onClose={() => setSelectedMarker(null)} />
            {selectedMarker?.kind === 'plant' && <span className="panel-footnote">Choose a plant row to set the radius origin.</span>}
          </Panel>
          <Panel title={`Distance table / ${selectedPlant?.name ?? 'Plant'}`} meta={<span>Road values load on request</span>}>
            <div className="table-scroll">
              <table className="data-table compact-table distance-table">
                <thead><tr><th>Mill cluster</th><th>Straight-line</th><th>Road km</th><th>Drive time (min)</th><th>Route</th></tr></thead>
                <tbody>
                  {mills.map((mill) => {
                    const cached = distanceCache[`${selectedPlant?.id}::${mill.id}`]
                    const route = activeRoute && activeRoute.originId === selectedPlant?.id && activeRoute.destinationId === mill.id ? activeRoute : cached
                    return (
                      <tr key={mill.id}>
                        <td>{mill.name}<small>Schematic location</small></td>
                        <td>{selectedPlant ? formatDistance(distanceKm(selectedPlant.position, mill.position)) : 'Not set'}</td>
                        <td>{route ? formatDistance(route.distanceKm) : 'Not calculated'}
                          {route && <small>{route.source === 'osrm' ? 'OSRM road route' : route.source === 'estimated' ? 'Offline estimate' : route.source === 'google' ? 'Google road route' : 'Straight-line only'}</small>}
                        </td>
                        <td>{route
                          ? route.durationSeconds === null ? 'Unavailable' : `${Math.round(route.durationSeconds / 60)} min`
                          : 'Not calculated'}</td>
                        <td><button type="button" className="text-button" disabled={!selectedPlant} onClick={() => {
                          if (selectedPlant) void directions(selectedPlant, mill)
                        }}>Get directions</button></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <span className="panel-footnote">The blueprint gives a 15–85 km regional range; pairwise road values use OSRM.</span>
          </Panel>
        </div>
      </div>
    </div>
  )
}

export function GradeSpecsScreen() {
  return (
    <div className="screen-stack">
      <PageTitle eyebrow="Material routing" title="Grade specifications" detail="Qualitative rules from the blueprint. Numeric cutoffs are not specified." />
      <div className="grade-spec-table">
        {(Object.keys(gradeSpecs) as Grade[]).map((grade) => {
          const spec = gradeSpecs[grade]
          return (
            <section className={`grade-spec-row grade-preview-${grade.toLowerCase()}`} key={grade}>
              <div className="grade-spec-label"><b>Grade {grade}</b><span>{spec.label}</span></div>
              <div><small>Feedstock</small><p>{spec.feedstock}</p></div>
              <div><small>Products</small><p>{spec.products.join(' / ')}</p><small>Performance</small><p>{spec.performance}</p></div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
