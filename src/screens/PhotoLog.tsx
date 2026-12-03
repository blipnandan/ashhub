import { useEffect, useRef, useState } from 'react'
import { analyzeAndStampSample } from '../ashVision'
import { useAshhub } from '../store'
import { useToast } from '../ToastContext'
import type { Grade, Material, VisionScanLog } from '../types'
import { EmptyRow, PageTitle, Panel } from '../ui'

const DEFAULT_BRIDGE_URL = 'https://vision-relay-production.up.railway.app/api/vision'

function formatFullTimestamp(iso: string) {
  return new Date(iso).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

function normalizeIncomingGrade(rawGrade: unknown): Grade {
  const text = String(rawGrade ?? '').toUpperCase()
  if (text.startsWith('GRADE A') || text === 'A' || text.includes('PRIME DRY')) return 'A'
  if (text.startsWith('GRADE B') || text === 'B') return 'B'
  return 'C'
}

export default function PhotoLogScreen() {
  const visionLogs = useAshhub((state) => state.visionLogs)
  const addVisionLog = useAshhub((state) => state.addVisionLog)
  const removeVisionLog = useAshhub((state) => state.removeVisionLog)
  const showToast = useToast()

  const [material, setMaterial] = useState<Material>('ash')
  const [cameraActive, setCameraActive] = useState(false)
  const [syncUrl, setSyncUrl] = useState(DEFAULT_BRIDGE_URL)
  const [autoSync, setAutoSync] = useState(true)
  const [syncState, setSyncState] = useState<'idle' | 'connected' | 'offline'>('idle')
  const [zoomLog, setZoomLog] = useState<VisionScanLog | null>(null)

  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    setCameraActive(false)
  }

  useEffect(() => () => stopCamera(), [])

  // Poll phone sync bridge when running alongside BagAsh Vision Grader mobile app
  useEffect(() => {
    if (!autoSync || !syncUrl.trim()) {
      setSyncState('idle')
      return
    }
    let cancelled = false

    const pullLogs = async () => {
      try {
        const res = await fetch(syncUrl.trim(), { method: 'GET' })
        if (!res.ok) {
          if (!cancelled) setSyncState('offline')
          return
        }
        const data = (await res.json()) as { logs?: Array<Record<string, unknown>> }
        if (cancelled) return
        setSyncState('connected')
        const incoming = Array.isArray(data.logs) ? data.logs : []
        for (const item of incoming) {
          const id = String(item.id ?? item.timestamp ?? '')
          if (!id) continue
          addVisionLog({
            id,
            material: item.stream === 'bagasse' ? 'bagasse' : 'ash',
            grade: normalizeIncomingGrade(item.grade_letter ?? item.grade),
            gradeLabel: String(item.grade ?? 'Grade C'),
            matchPercent: Number(item.match_pct ?? 0),
            lightnessL: Number(item.lightness ?? 0),
            edgeTexture: Number(item.edge_texture ?? 0),
            glossPercent: Number(item.gloss_pct ?? 0),
            photoDataUrl: String(item.photo_data_url ?? ''),
            capturedAt: String(item.timestamp ?? new Date().toISOString()),
            source: String(item.source ?? 'bagash-vision-grader'),
          })
        }
      } catch {
        if (!cancelled) setSyncState('offline')
      }
    }

    void pullLogs()
    const timer = window.setInterval(() => void pullLogs(), 2500)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [autoSync, syncUrl, addVisionLog])

  const startCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      showToast('Camera API unavailable here. Use Upload Sample Photo instead.')
      return
    }
    try {
      stopCamera()
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }
      setCameraActive(true)
    } catch {
      showToast('Camera access denied or unavailable.')
    }
  }

  const captureFromCamera = () => {
    const video = videoRef.current
    if (!video || !video.videoWidth || !video.videoHeight) {
      showToast('Start the camera before capturing a sample.')
      return
    }
    const result = analyzeAndStampSample(video, video.videoWidth, video.videoHeight, material)
    const entry = addVisionLog({
      material: result.material,
      grade: result.grade,
      gradeLabel: result.recognized ? result.gradeLabel : `Unmatched (${result.gradeLabel})`,
      matchPercent: result.matchPercent,
      lightnessL: result.lightnessL,
      edgeTexture: result.edgeTexture,
      glossPercent: result.glossPercent,
      photoDataUrl: result.photoDataUrl,
      capturedAt: result.capturedAt,
      source: 'ashhub-camera',
    })
    showToast(`Stamped & logged Grade ${entry.grade} (${entry.matchPercent}% match).`)
  }

  const handleFileUpload = (file: File | undefined) => {
    if (!file) return
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      try {
        const result = analyzeAndStampSample(img, img.naturalWidth, img.naturalHeight, material)
        const entry = addVisionLog({
          material: result.material,
          grade: result.grade,
          gradeLabel: result.recognized ? result.gradeLabel : `Unmatched (${result.gradeLabel})`,
          matchPercent: result.matchPercent,
          lightnessL: result.lightnessL,
          edgeTexture: result.edgeTexture,
          glossPercent: result.glossPercent,
          photoDataUrl: result.photoDataUrl,
          capturedAt: result.capturedAt,
          source: 'ashhub-upload',
        })
        showToast(`Stamped & logged Grade ${entry.grade} (${entry.matchPercent}% match).`)
      } finally {
        URL.revokeObjectURL(url)
      }
    }
    img.src = url
  }

  return (
    <div className="screen-stack">
      <PageTitle
        eyebrow="BagAsh Vision Grader integration"
        title="Sample photo log"
        detail="Captures and stamps sample photos with Grade, Match %, and Date/Time."
      />

      <div className="photo-log-grid">
        <Panel
          title="Capture & stamp sample"
          meta={<span className="demo-label">CIELAB ash color CV</span>}
        >
          <div className="photo-log-controls">
            <label>
              Material stream
              <select value={material} onChange={(event) => setMaterial(event.target.value as Material)}>
                <option value="ash">Coal ash</option>
                <option value="bagasse">Sugarcane bagasse</option>
              </select>
            </label>
            <div className="photo-log-buttons">
              <button
                type="button"
                className="button button-outline"
                onClick={cameraActive ? stopCamera : () => void startCamera()}
              >
                {cameraActive ? 'Stop camera' : 'Start camera'}
              </button>
              {cameraActive && (
                <button type="button" className="button button-dark" onClick={captureFromCamera}>
                  Capture &amp; log photo
                </button>
              )}
              <button
                type="button"
                className="button button-outline"
                onClick={() => fileInputRef.current?.click()}
              >
                Upload &amp; stamp photo
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="visually-hidden"
                onChange={(event) => {
                  handleFileUpload(event.target.files?.[0])
                  event.target.value = ''
                }}
              />
            </div>
          </div>
          <video
            ref={videoRef}
            className={cameraActive ? 'photo-log-video active' : 'photo-log-video'}
            muted
            playsInline
            aria-label="Sample capture preview"
          />
        </Panel>

        <Panel
          title="Phone vision sync"
          meta={
            <span className="demo-label">
              {syncState === 'connected' ? 'Bridge connected' : syncState === 'offline' ? 'Bridge offline' : 'Paused'}
            </span>
          }
        >
          <div className="photo-log-sync">
            <label>
              Phone sync endpoint (GET / POST)
              <input
                type="url"
                value={syncUrl}
                onChange={(event) => setSyncUrl(event.target.value)}
                placeholder="http://localhost:8000/api/vision"
              />
            </label>
            <label className="photo-log-check">
              <input
                type="checkbox"
                checked={autoSync}
                onChange={(event) => setAutoSync(event.target.checked)}
              />
              Auto-sync photos sent from BagAsh Vision Grader phone app
            </label>
          </div>
        </Panel>
      </div>

      <Panel title="Logged sample ledger" meta={<span>{visionLogs.length} stamped records</span>}>
        <div className="table-scroll">
          <table className="data-table photo-log-table">
            <thead>
              <tr>
                <th>Sample photo</th>
                <th>Grade</th>
                <th>Match %</th>
                <th>Lightness (L*)</th>
                <th>Date &amp; time stamp</th>
                <th>Source</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {visionLogs.length === 0 ? (
                <EmptyRow colSpan={7}>
                  No stamped samples logged yet. Capture a photo above or send one from your phone.
                </EmptyRow>
              ) : (
                visionLogs.map((log) => (
                  <tr key={log.id}>
                    <td>
                      {log.photoDataUrl ? (
                        <button
                          type="button"
                          className="photo-log-thumb-btn"
                          onClick={() => setZoomLog(log)}
                          title="View stamped sample photo"
                        >
                          <img
                            src={log.photoDataUrl}
                            alt={`Grade ${log.grade} ${log.material} sample`}
                            className="photo-log-thumb"
                          />
                        </button>
                      ) : (
                        <span className="table-dash">No image</span>
                      )}
                    </td>
                    <td>
                      <b className={`grade-text grade-text-${log.grade.toLowerCase()}`}>
                        Grade {log.grade}
                      </b>
                      <small>{log.gradeLabel}</small>
                    </td>
                    <td>
                      <strong>{log.matchPercent.toFixed(1)}%</strong>
                      <small>{log.material}</small>
                    </td>
                    <td>
                      <code>L* {log.lightnessL.toFixed(1)}</code>
                      <small>Edge {log.edgeTexture.toFixed(1)}</small>
                    </td>
                    <td>
                      <time dateTime={log.capturedAt}>{formatFullTimestamp(log.capturedAt)}</time>
                      <small>{log.id}</small>
                    </td>
                    <td>{log.source}</td>
                    <td>
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => removeVisionLog(log.id)}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Panel>

      {zoomLog && (
        <div className="login-backdrop" role="dialog" aria-modal="true" aria-label="Stamped sample photo">
          <div className="login-card photo-log-modal">
            <div className="login-card-heading">
              <div>
                <span className="login-kicker">Stamped Sample Record</span>
                <h2>Grade {zoomLog.grade} ({zoomLog.matchPercent.toFixed(1)}%)</h2>
                <p>{formatFullTimestamp(zoomLog.capturedAt)} | {zoomLog.gradeLabel}</p>
              </div>
              <button type="button" className="login-close" onClick={() => setZoomLog(null)}>
                Close
              </button>
            </div>
            <img src={zoomLog.photoDataUrl} alt={`Grade ${zoomLog.grade} sample`} className="photo-log-zoom-img" />
          </div>
        </div>
      )}
    </div>
  )
}
