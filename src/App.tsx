import { useEffect, useRef, useState, type FormEvent } from 'react'
import QRCode from 'qrcode'
import {
  CircleMarker,
  MapContainer,
  Polygon,
  TileLayer,
  Tooltip,
} from 'react-leaflet'
import batchSchema from './data/batch-fields.json'
import {
  endUsers,
  grades,
  millClusterArea,
  modules,
  plants,
  problems,
  sectors,
  workflow,
} from './content'

type GradeId = 'A' | 'B' | 'C'
type Particle = {
  x: number
  y: number
  vx: number
  vy: number
  tx: number
  ty: number
  radius: number
  color: string
}
type GradeResult = GradeId | null
type BatchRecord = {
  id: string
  createdAt: string
  fields: Record<string, string>
}

const navigation = [
  ['problem', 'Problem'],
  ['sectors', 'Sectors'],
  ['grades', 'Grades'],
  ['bio-carts', 'Bio-Carts'],
  ['modules', 'Modules'],
  ['spatial', 'Spatial'],
  ['passport', 'Passport'],
  ['users', 'End users'],
  ['workflow', 'Workflow'],
] as const

function ParticleField() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const colors = ['#9DA19C', '#C9B27C', '#D9531E']
    let particles: Particle[] = []
    let frame = 0
    let width = 0
    let height = 0
    let pointer: { x: number; y: number } | null = null

    const resize = () => {
      const bounds = canvas.getBoundingClientRect()
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      width = bounds.width
      height = bounds.height
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      particles = Array.from({ length: 600 }, (_, index) => {
        const group = Math.floor(index / 200)
        const centerX = width * [0.76, 0.69, 0.81][group]
        const centerY = height * [0.35, 0.59, 0.79][group]
        const angle = Math.random() * Math.PI * 2
        const distance = Math.random() * Math.min(width * 0.045, 38)
        return {
          x: width * 0.53 + (Math.random() - 0.5) * 24,
          y: height * 0.52 + (Math.random() - 0.5) * 24,
          vx: Math.cos(angle) * (3 + Math.random() * 9),
          vy: Math.sin(angle) * (3 + Math.random() * 9),
          tx: centerX + Math.cos(angle) * distance,
          ty: centerY + Math.sin(angle) * distance,
          radius: 0.7 + Math.random() * 1.7,
          color: colors[group],
        }
      })
      if (reducedMotion) draw()
    }

    const draw = () => {
      context.clearRect(0, 0, width, height)
      for (const particle of particles) {
        context.beginPath()
        context.fillStyle = particle.color
        context.globalAlpha = 0.66
        context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2)
        context.fill()
      }
      context.globalAlpha = 1
    }

    const animate = () => {
      context.clearRect(0, 0, width, height)
      for (const particle of particles) {
        particle.vx += (particle.tx - particle.x) * 0.0014
        particle.vy += (particle.ty - particle.y) * 0.0014
        particle.vx *= 0.965
        particle.vy *= 0.965
        if (pointer) {
          const dx = particle.x - pointer.x
          const dy = particle.y - pointer.y
          const distance = Math.hypot(dx, dy)
          if (distance > 0 && distance < 96) {
            const force = ((96 - distance) / 96) * 0.24
            particle.vx += (dx / distance) * force
            particle.vy += (dy / distance) * force
          }
        }
        particle.x += particle.vx
        particle.y += particle.vy
        context.beginPath()
        context.fillStyle = particle.color
        context.globalAlpha = 0.66
        context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2)
        context.fill()
      }
      context.globalAlpha = 1
      frame = window.requestAnimationFrame(animate)
    }

    const movePointer = (event: PointerEvent) => {
      const bounds = canvas.getBoundingClientRect()
      pointer = { x: event.clientX - bounds.left, y: event.clientY - bounds.top }
    }
    const clearPointer = () => {
      pointer = null
    }

    resize()
    if (!reducedMotion) frame = window.requestAnimationFrame(animate)
    window.addEventListener('resize', resize)
    canvas.addEventListener('pointermove', movePointer)
    canvas.addEventListener('pointerleave', clearPointer)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
      canvas.removeEventListener('pointermove', movePointer)
      canvas.removeEventListener('pointerleave', clearPointer)
    }
  }, [])

  return <canvas className="particle-field" ref={canvasRef} aria-hidden="true" />
}

function SectionHeading({
  index,
  title,
  description,
}: {
  index: string
  title: string
  description: string
}) {
  return (
    <header className="section-heading">
      <span className="section-index">{index}</span>
      <div>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
    </header>
  )
}

function GradeRouter({ onRoute }: { onRoute: (grade: GradeResult) => void }) {
  const [result, setResult] = useState<GradeResult>(null)
  const [notice, setNotice] = useState('')
  const [labValues, setLabValues] = useState<Record<string, string>>({})

  const route = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const carbon = String(data.get('carbon'))
    const silica = String(data.get('silica'))
    const salinity = String(data.get('salinity'))
    const ashCharacter = String(data.get('ashCharacter'))
    setLabValues({
      'LOI / unburned carbon': String(data.get('loi')),
      Moisture: String(data.get('moisture')),
      'Silica/alumina ratio': String(data.get('ratio')),
      Salinity: String(data.get('salinityValue')),
    })
    let next: GradeResult = null

    if (ashCharacter === 'oxidized' && silica === 'high' && carbon === 'low') {
      next = 'A'
    } else if (ashCharacter === 'partially-combusted' && carbon === 'high') {
      next = 'C'
    } else if (carbon === 'moderate' && salinity === 'low') {
      next = 'B'
    }

    setResult(next)
    onRoute(next)
    setNotice(
      next
        ? `Source profile routes to Grade ${next}. Numeric test values are recorded, not compared to invented cutoffs.`
        : 'No grade matches the qualitative profile selected. Review the source criteria before routing.',
    )
  }

  return (
    <div className="router-layout">
      <div className="router-copy">
        <p className="eyebrow">Operator-assisted classification</p>
        <h3>Grade router</h3>
        <p>
          The blueprint names qualitative feedstock profiles but sets no numeric cutoffs for
          LOI, moisture, silica/alumina ratio or salinity. Enter test results and select the
          matching source descriptors. Numeric values are captured, not used as invented
          thresholds.
        </p>
        <ul className="rule-list">
          <li><b>A</b> High silica, low carbon, well-oxidized.</li>
          <li><b>B</b> Moderate carbon and low salinity.</li>
          <li><b>C</b> Partially combusted, carbon-rich material.</li>
        </ul>
        {result && (
          <div className={`router-result result-${result.toLowerCase()}`} aria-live="polite">
            <span>Routed grade</span>
            <strong>Grade {result}</strong>
          </div>
        )}
        {Object.keys(labValues).length > 0 && (
          <dl className="router-values">
            {Object.entries(labValues).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
          </dl>
        )}
      </div>
      <form className="router-form" onSubmit={route}>
        <div className="input-grid">
          <label>
            LOI / unburned carbon (%)
            <input name="loi" type="number" min="0" step="any" required />
          </label>
          <label>
            Moisture (%)
            <input name="moisture" type="number" min="0" step="any" required />
          </label>
          <label>
            Silica/alumina ratio
            <input name="ratio" type="number" min="0" step="any" required />
          </label>
          <label>
            Salinity test value
            <input name="salinityValue" type="number" min="0" step="any" required />
          </label>
          <label>
            Carbon profile
            <select name="carbon" required defaultValue="">
              <option value="" disabled>Select descriptor</option>
              <option value="low">Low carbon</option>
              <option value="moderate">Moderate carbon</option>
              <option value="high">Carbon-rich</option>
            </select>
          </label>
          <label>
            Silica/alumina profile
            <select name="silica" required defaultValue="">
              <option value="" disabled>Select descriptor</option>
              <option value="high">High silica</option>
              <option value="other">Not confirmed high</option>
            </select>
          </label>
          <label>
            Salinity profile
            <select name="salinity" required defaultValue="">
              <option value="" disabled>Select descriptor</option>
              <option value="low">Low salinity</option>
              <option value="other">Not confirmed low</option>
            </select>
          </label>
          <label>
            Ash character
            <select name="ashCharacter" required defaultValue="">
              <option value="" disabled>Select descriptor</option>
              <option value="oxidized">Well-oxidized mineral ash</option>
              <option value="partially-combusted">Partially combusted, high-surface-area</option>
              <option value="other">Neither confirmed</option>
            </select>
          </label>
        </div>
        <button className="button button-dark" type="submit">Route by source profile</button>
        <p className="form-message" aria-live="polite">{notice}</p>
      </form>
    </div>
  )
}

function SpatialMap() {
  const [mode, setMode] = useState<'ash' | 'bagasse'>('ash')

  return (
    <div className="map-panel">
      <div className="map-toolbar">
        <div>
          <p className="eyebrow">Krishna-Tungabhadra basin</p>
          <p className="map-note">Plant locations are approximate. Cluster shading is schematic, not measured.</p>
        </div>
        <div className="toggle-group" role="group" aria-label="Waste heat zone layer">
          <button type="button" aria-pressed={mode === 'ash'} onClick={() => setMode('ash')}>Ash zones</button>
          <button type="button" aria-pressed={mode === 'bagasse'} onClick={() => setMode('bagasse')}>Bagasse clusters</button>
        </div>
      </div>
      <MapContainer
        className="basin-map"
        center={[15.76, 76.67]}
        zoom={8}
        scrollWheelZoom={false}
        aria-label="Map of thermal power plants and regional sugar-mill clusters in the Krishna-Tungabhadra basin"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {mode === 'bagasse' && (
          <Polygon
            positions={millClusterArea}
            pathOptions={{ color: '#5B8A5E', fillColor: '#5B8A5E', fillOpacity: 0.24, weight: 2 }}
          >
            <Tooltip sticky>Regional sugar-mill clusters, schematic extent</Tooltip>
          </Polygon>
        )}
        {plants.map((plant) => (
          <CircleMarker
            key={plant.id}
            center={plant.position}
            radius={mode === 'ash' ? 8 : 5}
            pathOptions={{
              color: mode === 'ash' ? '#D9531E' : '#1B1E1C',
              fillColor: mode === 'ash' ? '#D9531E' : '#EDE6D3',
              fillOpacity: 0.9,
              weight: 2,
            }}
          >
            <Tooltip permanent direction="top" offset={[0, -6]}>{plant.id}</Tooltip>
          </CircleMarker>
        ))}
      </MapContainer>
      <div className="map-caption">
        <span><i className={`map-key ${mode}`} />{mode === 'ash' ? 'Named thermal power plants' : 'Generalized sugar-mill cluster area'}</span>
        <span>Five named power stations in North Karnataka</span>
      </div>
    </div>
  )
}

function BatchPassport({ routerGrade }: { routerGrade: GradeResult }) {
  const [records, setRecords] = useState<BatchRecord[]>([])
  const [query, setQuery] = useState('')
  const [lookup, setLookup] = useState<BatchRecord | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [creating, setCreating] = useState(false)
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [qr, setQr] = useState('')
  const [message, setMessage] = useState('')
  const [storageError, setStorageError] = useState('')

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('cab-os-batches')
      if (saved) {
        const parsed: unknown = JSON.parse(saved)
        if (!Array.isArray(parsed)) throw new Error('Stored ledger data is not a list.')
        setRecords(parsed as BatchRecord[])
      }
    } catch (error) {
      setStorageError(
        error instanceof Error ? `Local ledger could not be loaded: ${error.message}` : 'Local ledger could not be loaded.',
      )
    }
  }, [])

  useEffect(() => {
    let active = true
    if (!lookup) {
      setQr('')
      return
    }
    QRCode.toDataURL(JSON.stringify(lookup), {
      errorCorrectionLevel: 'M',
      margin: 1,
      width: 176,
      color: { dark: '#1B1E1C', light: '#EDE6D3' },
    })
      .then((url) => {
        if (active) setQr(url)
      })
      .catch((error: unknown) => {
        if (active) {
          setMessage(error instanceof Error ? `QR generation failed: ${error.message}` : 'QR generation failed.')
        }
      })
    return () => {
      active = false
    }
  }, [lookup])

  const findBatch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const match = records.find((record) => record.id.toLowerCase() === query.trim().toLowerCase())
    setLookup(match ?? null)
    setNotFound(!match)
    setMessage('')
  }

  const createBatch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const id = String(data.get('batchId')).trim()
    if (records.some((record) => record.id.toLowerCase() === id.toLowerCase())) {
      setMessage('That batch ID already exists in this browser ledger.')
      return
    }
    const fields = Object.fromEntries(
      batchSchema.fields.map((field) => [field.key, String(data.get(field.key) ?? '').trim()]),
    )
    const record: BatchRecord = { id, createdAt: new Date().toISOString(), fields }
    const next = [record, ...records]
    try {
      window.localStorage.setItem('cab-os-batches', JSON.stringify(next))
      setRecords(next)
      setQuery(id)
      setLookup(record)
      setNotFound(false)
      setCreating(false)
      setDraft({})
      setMessage('Batch saved to this browser and added to the QR ledger.')
    } catch (error) {
      setMessage(error instanceof Error ? `Batch was not saved: ${error.message}` : 'Batch was not saved.')
    }
  }

  const downloadRecord = () => {
    if (!lookup) return
    const blob = new Blob([JSON.stringify(lookup, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `${lookup.id}.json`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="passport-layout">
      <div className="passport-search">
        <p className="eyebrow">Local source-to-sink ledger</p>
        <h3>Find a batch</h3>
        <p>The blueprint describes the passport fields, but provides no real batch records. Add a locally held record to create its chain and QR.</p>
        <form className="search-form" onSubmit={findBatch}>
          <label htmlFor="batch-search">Batch ID</label>
          <div className="search-row">
            <input id="batch-search" value={query} onChange={(event) => setQuery(event.target.value)} required />
            <button type="submit" className="button button-light">Find</button>
          </div>
        </form>
        <button
          type="button"
          className="button button-outline"
          onClick={() => {
            setCreating((value) => !value)
            setMessage('')
            setDraft((current) => ({ ...current, grade: routerGrade ?? current.grade ?? '' }))
          }}
        >
          {creating ? 'Close batch form' : 'Create a batch record'}
        </button>
        {notFound && <p className="inline-alert" role="status">No local batch matches that ID. Create a record to add it to this browser ledger.</p>}
        {storageError && <p className="inline-alert" role="alert">{storageError}</p>}
        {message && <p className="inline-alert" role="status">{message}</p>}
      </div>
      <div className="passport-content">
        {creating && (
          <form className="batch-form" onSubmit={createBatch}>
            <div className="batch-form-heading">
              <h3>Register source-to-sink batch</h3>
              <span className="micro-label">Saved in this browser only</span>
            </div>
            <label>
              Batch ID
              <input name="batchId" required />
            </label>
            <div className="batch-fields">
              {batchSchema.fields.map((field) => (
                <label key={field.key}>
                  {field.label}
                  {field.key === 'grade' ? (
                    <select
                      name={field.key}
                      required
                      value={draft.grade ?? ''}
                      onChange={(event) => setDraft((current) => ({ ...current, grade: event.target.value }))}
                    >
                      <option value="" disabled>Select grade</option>
                      {grades.map((grade) => <option key={grade.id} value={grade.id}>Grade {grade.id}</option>)}
                    </select>
                  ) : (
                    <input
                      name={field.key}
                      type={['moisture', 'carbonLoi', 'silicaAlumina', 'salinity'].includes(field.key) ? 'number' : 'text'}
                      min={['moisture', 'carbonLoi', 'silicaAlumina', 'salinity'].includes(field.key) ? '0' : undefined}
                      step={['moisture', 'carbonLoi', 'silicaAlumina', 'salinity'].includes(field.key) ? 'any' : undefined}
                      required={field.required}
                    />
                  )}
                </label>
              ))}
            </div>
            <div className="form-actions">
              <button className="button button-dark" type="submit">Save batch and generate QR</button>
              <p>Numeric criteria are recorded as entered. CAB-OS does not invent safety thresholds.</p>
            </div>
          </form>
        )}
        {lookup ? (
          <div className="record-view">
            <div className="record-heading">
              <div>
                <p className="eyebrow">Source-to-sink digital batch passport</p>
                <h3>{lookup.id}</h3>
              </div>
              <button className="button button-outline" type="button" onClick={downloadRecord}>Download JSON</button>
            </div>
            <div className="custody-line" aria-label="Batch chain of custody">
              {[
                ['Generator', lookup.fields.generatorId],
                ['Hub', lookup.fields.hub],
                ['Grade', lookup.fields.grade ? `Grade ${lookup.fields.grade}` : 'Not entered'],
                ['Destination', lookup.fields.destination],
              ].map(([label, value], index) => (
                <div className="custody-step" key={label}>
                  <span className="custody-count">0{index + 1}</span>
                  <b>{label}</b>
                  <span>{value || 'Not entered'}</span>
                </div>
              ))}
            </div>
            <div className="record-bottom">
              <dl className="record-metrics">
                {batchSchema.fields
                  .filter((field) => field.group === 'metrics' || field.key === 'combustionParameters' || field.key === 'batchWeight' || field.key === 'gps')
                  .map((field) => (
                    <div key={field.key}>
                      <dt>{field.label}</dt>
                      <dd>{lookup.fields[field.key] || 'Not entered'}</dd>
                    </div>
                  ))}
              </dl>
              <div className="qr-box">
                {qr ? <img src={qr} alt={`QR code for batch ${lookup.id}`} /> : <span>Preparing QR code</span>}
                <p>QR contains this batch record</p>
              </div>
            </div>
          </div>
        ) : !creating ? (
          <div className="ledger-empty">
            <span className="empty-index">01</span>
            <div>
              <h3>Ledger ready for source data</h3>
              <p>No example batches are supplied in the blueprint. Create a record with verified operational values to see its chain of custody and QR code here.</p>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  )
}

export default function App() {
  const [routerGrade, setRouterGrade] = useState<GradeResult>(null)

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <nav className="site-nav" aria-label="Section navigation">
        <a className="wordmark" href="#home" aria-label="CAB-OS home"><span>CAB</span><i />OS</a>
        <div className="nav-links">
          {navigation.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
        </div>
      </nav>

      <main id="main-content">
        <section className="hero" id="home" aria-labelledby="project-title">
          <ParticleField />
          <div className="hero-inner">
            <div className="hero-copy">
              <p className="eyebrow hero-eyebrow">Industrial circular economy / digital system blueprint</p>
              <h1 id="project-title">Co-Located Coal Ash &amp; Sugarcane Bagasse Circular Valorization Framework</h1>
              <p className="hero-summary">
                A traceable source-to-sink system that grades ash and bagasse into construction,
                agricultural and filtration products.
              </p>
              <a className="hero-link" href="#problem">Explore the framework <span aria-hidden="true">↓</span></a>
            </div>
            <div className="cluster-label label-a">Grade A <span>Structural</span></div>
            <div className="cluster-label label-b">Grade B <span>Agro-composite</span></div>
            <div className="cluster-label label-c">Grade C <span>Filtration</span></div>
            <div className="hero-stats" aria-label="India-scale context from the blueprint">
              <div><strong>500 MMT</strong><span>Sugarcane output<br />(2025–26)</span></div>
              <div><strong>~100–105 MMT</strong><span>Bagasse</span></div>
              <div><strong>340.11 MMT/yr</strong><span>Thermal / industrial ash</span></div>
              <div><strong>100,000+</strong><span>Brick kilns</span></div>
              <div><strong>3,186</strong><span>Grossly Polluting Industries</span></div>
            </div>
            <div className="hero-index"><span>CAB-OS</span><span>01 / 10</span></div>
          </div>
        </section>

        <section className="content-section problem-section" id="problem">
          <div className="section-shell">
            <SectionHeading index="01" title="The problem ledger" description="Seven linked gaps from source waste to village impact." />
            <div className="ledger-table problem-table">
              <div className="table-head problem-grid"><span>No.</span><span>Problem</span><span>System gap</span><span>Village-level impact</span></div>
              {problems.map((problem, index) => (
                <article className="problem-row problem-grid" key={problem.title}>
                  <span className="row-number">{String(index + 1).padStart(2, '0')}</span>
                  <h3>{problem.title}</h3>
                  <p>{problem.description}</p>
                  <p>{problem.village}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="content-section sectors-section" id="sectors">
          <div className="section-shell">
            <SectionHeading index="02" title="Sectors and impact" description="India-scale conditions and the affected value chain, as stated in the blueprint." />
            <div className="table-scroll">
              <table className="data-table sector-table">
                <thead><tr><th>Sector and role</th><th>Core pain point</th><th>Quantified scale and impact in India</th></tr></thead>
                <tbody>
                  {sectors.map((sector, index) => (
                    <tr key={sector.sector}>
                      <td><span className="table-index">0{index + 1}</span><strong>{sector.sector}</strong><small>{sector.role}</small></td>
                      <td>{sector.pain}</td>
                      <td className="impact-copy">{sector.impact}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="source-note">Figures and thresholds shown here are transcribed from the supplied project blueprint.</p>
          </div>
        </section>

        <section className="content-section grades-section" id="grades">
          <div className="section-shell">
            <SectionHeading index="03" title="Three-tier grading" description="Distinct feedstock profiles route into specific circular product families." />
            <div className="grade-stack">
              {grades.map((grade) => (
                <article className={`grade-row grade-${grade.color}`} key={grade.id}>
                  <div className="grade-label">
                    <span>Grade {grade.id}</span>
                    <h3>{grade.name}</h3>
                  </div>
                  <div className="grade-detail"><h4>Feedstock specification</h4><p>{grade.feedstock}</p></div>
                  <div className="grade-detail"><h4>Products and performance</h4><p><strong>{grade.products}</strong> {grade.performance}</p></div>
                </article>
              ))}
            </div>
            <GradeRouter onRoute={setRouterGrade} />
          </div>
        </section>

        <section className="content-section biocart-section" id="bio-carts">
          <div className="section-shell">
            <SectionHeading index="04" title="Bio-Cart loop" description="Village collection and rural delivery share one route; mobile units also stabilize ash-pond slopes." />
            <div className="loop-layout">
              <div className="loop-diagram">
                <svg viewBox="0 0 760 330" role="img" aria-labelledby="loop-title loop-desc">
                  <title id="loop-title">Two-way Bio-Cart logistics loop</title>
                  <desc id="loop-desc">Raw bagasse moves from village collection points to the co-located hub. Grade A, B and C products return to rural users. A mobile unit also applies Grade B pond-capping blankets.</desc>
                  <path d="M170 112 C255 25 500 25 590 112" fill="none" stroke="#C9B27C" strokeWidth="3" />
                  <path d="M590 218 C500 306 255 306 170 218" fill="none" stroke="#D9531E" strokeWidth="3" />
                  <path d="M380 133 L380 196" fill="none" stroke="#5B8A5E" strokeWidth="2" strokeDasharray="5 6" />
                  <rect x="34" y="111" width="160" height="106" rx="2" fill="#EDE6D3" stroke="#C9B27C" />
                  <rect x="300" y="103" width="160" height="122" rx="2" fill="#EDE6D3" stroke="#9DA19C" />
                  <rect x="566" y="111" width="160" height="106" rx="2" fill="#EDE6D3" stroke="#D9531E" />
                  <text x="54" y="143" className="svg-kicker">01 / INBOUND</text>
                  <text x="54" y="171" className="svg-title">Village collection</text>
                  <text x="54" y="195" className="svg-copy">Surplus raw bagasse</text>
                  <text x="320" y="137" className="svg-kicker">02 / HUB</text>
                  <text x="320" y="165" className="svg-title">Co-located hub</text>
                  <text x="320" y="190" className="svg-copy">Grade, press, route</text>
                  <text x="586" y="143" className="svg-kicker">03 / OUTBOUND</text>
                  <text x="586" y="171" className="svg-title">Rural users</text>
                  <text x="586" y="195" className="svg-copy">Grade A / B / C</text>
                  <text x="380" y="51" textAnchor="middle" className="svg-route">BIO-CART COLLECTION</text>
                  <text x="380" y="292" textAnchor="middle" className="svg-route">TWO-WAY DELIVERY</text>
                  <text x="394" y="167" className="svg-small">Grade B</text>
                  <text x="394" y="184" className="svg-small">pond capping</text>
                </svg>
              </div>
              <aside className="loop-aside">
                <p className="eyebrow">Rural last mile</p>
                <h3>Collect. Process. Return.</h3>
                <p>Inbound carts collect surplus bagasse from village cane crushers and farm collection points within 48 hours before it rots or burns.</p>
                <p>Outbound carts deliver lightweight eco-blocks, biodegradable pots and storage pods to rural builders and farms.</p>
                <p className="aside-callout">Towable mini-mixers blend Grade B pond ash, shredded bagasse and lime on-site for erosion blankets.</p>
                <span className="micro-label">Electric or tractor-hitched rural utility carts</span>
              </aside>
            </div>
          </div>
        </section>

        <section className="content-section modules-section" id="modules">
          <div className="section-shell">
            <SectionHeading index="05" title="CAB-OS modules" description="Seven platform modules connect traceability, quality, logistics and compliance." />
            <div className="module-table">
              <div className="module-head"><span>Problem gap</span><span>Software module</span><span>How it covers the gap</span></div>
              {modules.map((item, index) => (
                <details className="module-entry" key={item.module}>
                  <summary>
                    <span className="module-number">{String(index + 1).padStart(2, '0')}</span>
                    <span className="module-gap"><strong>{item.gap}</strong><small>{item.label}</small></span>
                    <span className="module-name">{item.module}</span>
                    <span className="module-action" aria-hidden="true">+</span>
                  </summary>
                  <p className="module-description">{item.description}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="content-section spatial-section" id="spatial">
          <div className="section-shell">
            <SectionHeading index="06" title="Spatial intelligence" description="Five named thermal power stations sit within a 15–85 km regional relationship to dense sugar-mill clusters." />
            <div className="spatial-layout">
              <SpatialMap />
              <aside className="distance-panel">
                <div className="distance-heading">
                  <p className="eyebrow">Regional corridor</p>
                  <strong>15–85 km</strong>
                  <span>Across the five-plant context described in the source</span>
                </div>
                <div className="distance-table" role="table" aria-label="Plant and sugar-mill cluster distances">
                  <div className="distance-row distance-head" role="row"><span role="columnheader">Thermal plant</span><span role="columnheader">Sugar-mill cluster distance</span></div>
                  {plants.map((plant) => (
                    <div className="distance-row" role="row" key={plant.id}>
                      <span role="cell">{plant.id}</span>
                      <span role="cell">Not specified individually</span>
                    </div>
                  ))}
                </div>
                <p className="source-note">The blueprint gives a 15–85 km regional range, not pairwise plant-to-mill road distances or named mill locations.</p>
              </aside>
            </div>
          </div>
        </section>

        <section className="content-section passport-section" id="passport">
          <div className="section-shell">
            <SectionHeading index="07" title="Batch passport" description="A local QR ledger built from the source-to-sink fields described in the blueprint." />
            <BatchPassport routerGrade={routerGrade} />
          </div>
        </section>

        <section className="content-section users-section" id="users">
          <div className="section-shell">
            <SectionHeading index="08" title="End users" description="Three value-chain tiers, from direct offtakers to institutional stakeholders." />
            <div className="user-bands">
              {endUsers.map((tier, index) => (
                <article className={`user-band user-tier-${index + 1}`} key={tier.tier}>
                  <div className="user-tier-label"><span>0{index + 1}</span><h3>{tier.tier}</h3><p>{tier.label}</p></div>
                  <ul>{tier.users.map((user) => <li key={user}>{user}</li>)}</ul>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="content-section workflow-section" id="workflow">
          <div className="section-shell">
            <SectionHeading index="09" title="Operational workflow" description="The physical hub, Bio-Cart fleet and digital platform work as one closed-loop system." />
            <div className="workflow-timeline">
              {workflow.map((step, index) => (
                <article className="workflow-step" key={step.title}>
                  <span className="workflow-number">0{index + 1}</span>
                  <div className="workflow-rule" />
                  <h3>{step.title}</h3>
                  <p>{step.description}</p>
                </article>
              ))}
            </div>
            <div className="workflow-close">
              <span>Source</span><span>→</span><span>Grade</span><span>→</span><span>Valorize</span><span>→</span><span>Verify</span>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <a className="wordmark" href="#home"><span>CAB</span><i />OS</a>
        <p>Co-Located Coal Ash &amp; Sugarcane Bagasse Circular Valorization Framework</p>
        <a className="footer-link" href="https://github.com/blipnandan/canehub" target="_blank" rel="noreferrer">GitHub repository <span aria-hidden="true">↗</span></a>
      </footer>
    </>
  )
}
