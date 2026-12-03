import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import type { Batch } from './types'
import { formatTimestamp, StatusTag } from './ui'

export default function PassportCard({ batch }: { batch: Batch }) {
  const [qr, setQr] = useState('')
  const [qrError, setQrError] = useState('')

  useEffect(() => {
    let active = true
    void QRCode.toDataURL(`${window.location.origin}${window.location.pathname}#/passport?batch=${encodeURIComponent(batch.id)}`, {
      width: 164,
      margin: 1,
      color: { dark: '#1B1E1C', light: '#EDE6D3' },
    }).then((dataUrl) => {
      if (active) {
        setQr(dataUrl)
        setQrError('')
      }
    }).catch(() => {
      if (active) setQrError('QR generation unavailable.')
    })
    return () => { active = false }
  }, [batch.id])

  return (
    <div className="passport-card">
      <div className="passport-heading">
        <div>
          <span className="eyebrow">Batch passport</span>
          <h3>{batch.id}</h3>
          <StatusTag value={batch.status} />
        </div>
        {qr ? <img src={qr} alt={`QR code for batch ${batch.id}`} width="112" height="112" /> : <span>{qrError || 'Creating QR'}</span>}
      </div>
      <div className="passport-facts">
        <div><small>Feedstock Producer</small><strong>{batch.sourceName}</strong></div>
        <div><small>Material / grade</small><strong>{batch.material} / {batch.grade}</strong></div>
        <div><small>LOI / carbon metric</small><strong>{batch.metrics.loiPercent === null ? 'Not recorded' : `${batch.metrics.loiPercent}%`}</strong></div>
        <div><small>Moisture</small><strong>{batch.metrics.moisturePercent === null ? 'Not recorded' : `${batch.metrics.moisturePercent}%`}</strong></div>
        <div><small>Carbon profile</small><strong>{batch.profile.carbon ?? 'Not recorded'}</strong></div>
        <div><small>Silica / alumina ratio</small><strong>{batch.metrics.silicaAluminaRatio ?? 'Not recorded'}</strong></div>
        <div><small>Salinity</small><strong>{batch.metrics.salinity ?? 'Not recorded'}</strong></div>
        <div><small>Weight</small><strong>{batch.weightTonnes} t</strong></div>
        <div><small>Hub</small><strong>{batch.custody.some((event) => event.status === 'At Hub' || event.status === 'Processed') ? 'Co-located hub' : 'Pending'}</strong></div>
        <div><small>Destination</small><strong>{batch.status === 'Delivered' ? 'Product Buyer destination' : 'Pending'}</strong></div>
      </div>
      <div className="custody-list">
        <h4>Chain of custody</h4>
        {batch.custody.map((event, index) => (
          <div className="custody-event" key={`${event.at}-${index}`}>
            <span className="custody-marker" aria-hidden="true" />
            <div><strong>{event.status}</strong><small>{event.actor} / {event.location}</small></div>
            <time dateTime={event.at}>{formatTimestamp(event.at)}</time>
          </div>
        ))}
      </div>
    </div>
  )
}
