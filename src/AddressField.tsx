import { useEffect, useRef, useState } from 'react'
import { geocodeAddress, googleMapsKeyPresent } from './mapsApi'
import type { LatLng } from './types'

export default function AddressField({
  onResult,
  onError,
}: {
  onResult: (position: LatLng, address: string) => void
  onError: (message: string) => void
}) {
  const [address, setAddress] = useState('')
  const [status, setStatus] = useState('')
  const handlersRef = useRef({ onResult, onError })
  handlersRef.current = { onResult, onError }

  useEffect(() => {
    if (address.trim().length < 4) return
    if (!googleMapsKeyPresent) {
      setStatus('Google Maps key missing')
      return
    }
    let active = true
    const timer = window.setTimeout(() => {
      setStatus('Searching')
      void geocodeAddress(address.trim())
        .then((position) => {
          if (!active) return
          handlersRef.current.onResult(position, address.trim())
          setStatus('Pin placed')
        })
        .catch(() => {
          if (!active) return
          setStatus('Address lookup failed.')
          handlersRef.current.onError('Address lookup failed.')
        })
    }, 450)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [address])

  return (
    <label className="address-field">
      Address search
      <input
        type="search"
        value={address}
        onChange={(event) => setAddress(event.target.value)}
        autoComplete="street-address"
      />
      <small aria-live="polite">{status}</small>
    </label>
  )
}
