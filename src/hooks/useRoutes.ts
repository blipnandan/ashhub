import { useCallback, useState } from 'react'
import { computeRoadRoute } from '../mapsApi'
import { distanceKm, estimatedRoadRoute } from '../geo'
import { useAshhub } from '../store'
import { useToast } from '../ToastContext'
import type { Facility, LatLng, RouteResult } from '../types'

export function useRoutes() {
  const cache = useAshhub((state) => state.distanceCache)
  const cacheDistance = useAshhub((state) => state.cacheDistance)
  const showToast = useToast()
  const [activeRoute, setActiveRoute] = useState<RouteResult | null>(null)

  const calculate = useCallback(async (
    origin: Facility | { id: string; position: LatLng },
    destination: Facility | { id: string; position: LatLng },
    stops: { id: string; position: LatLng }[] = [],
    notifyFallback = true,
  ) => {
    const key = stops.length
      ? `${origin.id}:${stops.map((stop) => stop.id).join(',')}:${destination.id}`
      : `${origin.id}::${destination.id}`
    if (cache[key]?.source === 'osrm') {
      setActiveRoute(cache[key])
      return cache[key]
    }
    try {
      const result = await computeRoadRoute(
        origin.id,
        origin.position,
        destination.id,
        destination.position,
        stops.map((stop) => stop.position),
      )
      cacheDistance(key, result)
      setActiveRoute(result)
      if (result.source === 'estimated' && notifyFallback) {
        showToast('OSRM unavailable. Offline estimate shown.')
      }
      return result
    } catch {
      const fallback = estimatedRoadRoute(
        origin.id,
        origin.position,
        destination.id,
        destination.position,
        stops.map((stop) => stop.position),
      )
      cacheDistance(key, fallback)
      setActiveRoute(fallback)
      if (notifyFallback) showToast('Road route error. Offline estimate shown.')
      return fallback
    }
  }, [cache, cacheDistance, showToast])

  const directions = useCallback((
    origin: Facility | { id: string; name?: string; position: LatLng },
    destination: Facility | { id: string; name?: string; position: LatLng },
  ) => {
    const query = new URLSearchParams({
      api: '1',
      origin: `${origin.position.lat},${origin.position.lng}`,
      destination: `${destination.position.lat},${destination.position.lng}`,
      travelmode: 'driving',
    })
    window.open(`https://www.google.com/maps/dir/?${query.toString()}`, '_blank', 'noopener,noreferrer')
    return calculate(origin, destination)
  }, [calculate])

  return { activeRoute, calculate, directions, setActiveRoute }
}

export function straightLineKm(origin: LatLng, destination: LatLng) {
  return distanceKm(origin, destination)
}
