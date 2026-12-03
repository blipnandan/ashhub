import { useEffect, useRef, useState } from 'react'
import { BrowserMultiFormatReader } from '@zxing/browser'
import { useSearchParams } from 'react-router-dom'
import type { IScannerControls } from '@zxing/browser'
import { useAshhub } from '../store'
import { useToast } from '../ToastContext'
import { PageTitle, Panel } from '../ui'
import PassportCard from '../PassportCard'

export default function PassportScreen() {
  const [searchParams, setSearchParams] = useSearchParams()
  const batches = useAshhub((state) => state.batches)
  const showToast = useToast()
  const [query, setQuery] = useState(searchParams.get('batch') ?? '')
  const [scanning, setScanning] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const scannerRef = useRef<IScannerControls | null>(null)
  const batch = batches.find((item) => item.id.toLowerCase() === query.trim().toLowerCase())

  useEffect(() => {
    setQuery(searchParams.get('batch') ?? '')
  }, [searchParams])

  useEffect(() => () => scannerRef.current?.stop(), [])

  const startScan = async () => {
    if (!videoRef.current) return
    setScanning(true)
    try {
      const reader = new BrowserMultiFormatReader()
      scannerRef.current = await reader.decodeFromVideoDevice(undefined, videoRef.current, (result, _error, controls) => {
        if (!result) return
        const text = result.getText()
        let batchId = text
        try {
          const scannedUrl = new URL(text, window.location.origin)
          const hashQuery = scannedUrl.hash.split('?')[1] ?? ''
          batchId = scannedUrl.searchParams.get('batch')
            ?? new URLSearchParams(hashQuery).get('batch')
            ?? text
        } catch {
          batchId = text
        }
        setQuery(batchId)
        setSearchParams({ batch: batchId })
        controls.stop()
        scannerRef.current = null
        setScanning(false)
      })
    } catch {
      setScanning(false)
      showToast('Camera scan unavailable.')
    }
  }

  const stopScan = () => {
    scannerRef.current?.stop()
    scannerRef.current = null
    setScanning(false)
  }

  return (
    <div className="screen-stack">
      <PageTitle eyebrow="Traceability" title="Passport lookup" detail="Batch ID or QR scan" />
      <div className="passport-workspace">
        <Panel title="Find batch" meta={<span>{batches.length} records</span>}>
          <form className="lookup-form" onSubmit={(event) => {
            event.preventDefault()
            setSearchParams(query.trim() ? { batch: query.trim() } : {})
          }}>
            <label>Batch ID<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="CAB-DEMO-001" /></label>
            <button type="submit" className="button button-dark">Look up</button>
          </form>
          <div className="scanner-panel">
            <div className="scanner-heading"><strong>QR scanner</strong><button className="text-button" type="button" onClick={scanning ? stopScan : () => void startScan()}>{scanning ? 'Stop scan' : 'Start camera'}</button></div>
            <video ref={videoRef} className={scanning ? 'scanner-video scanner-active' : 'scanner-video'} muted playsInline aria-label="QR camera preview" />
            <small>Camera permission required</small>
          </div>
          {!batch && query && <p className="inline-alert" role="status">No batch found for {query}.</p>}
        </Panel>
        <Panel title={batch ? 'Custody record' : 'Lookup result'} meta={batch ? <span className="grade-text">Grade {batch.grade}</span> : null}>
          {batch ? <PassportCard batch={batch} /> : <div className="empty-panel">Enter a batch ID or scan its QR code.</div>}
        </Panel>
      </div>
    </div>
  )
}
