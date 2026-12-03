import type { CSSProperties } from 'react'
import { useState } from 'react'
import MapView, { type MapMarker } from './MapView'
import AddressField from './AddressField'
import type { LatLng } from './types'
import { MapDrawer } from './ui'

type Props = {
  position: LatLng | null
  onChange: (position: LatLng) => void
  markers: MapMarker[]
  onError: (message: string) => void
  height?: string
}

export default function LocationPicker({ position, onChange, markers, onError, height }: Props) {
  const [status, setStatus] = useState('Click map to pin')
  const [selectedMarker, setSelectedMarker] = useState<MapMarker | null>(null)
  const locateMe = () => {
    if (!navigator.geolocation) {
      onError('Location access is unavailable.')
      return
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        onChange({ lat: coords.latitude, lng: coords.longitude })
        setStatus('Current location pinned')
      },
      () => onError('Location permission was denied or unavailable.'),
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  return (
    <div className="location-picker" style={height ? { '--map-picker-height': height } as CSSProperties : undefined}>
      <div className="location-tools">
        <AddressField onResult={(location) => { onChange(location); setStatus('Address pinned') }} onError={onError} />
        <button type="button" className="button button-outline" onClick={locateMe}>Use my location</button>
      </div>
      <span className="location-status" aria-live="polite">{status}</span>
      <MapView
        markers={markers}
        center={position ?? undefined}
        pin={position}
        onPinSelect={(next) => { onChange(next); setStatus('Map pin placed') }}
        selectedMarkerId={selectedMarker?.id}
        onMarkerSelect={setSelectedMarker}
        onMapError={onError}
      />
      <MapDrawer marker={selectedMarker} onClose={() => setSelectedMarker(null)} />
      {position && (
        <code className="coordinate-readout">{position.lat.toFixed(5)}, {position.lng.toFixed(5)}</code>
      )}
    </div>
  )
}
