import { useCallback, useState } from 'react'
import { computeRoadRoute } from '../mapsApi'
import { distanceKm, optimizeStopsByProximity, straightLineRoute } from '../geo'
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
  ) => {
    const key = `${origin.id}:${stops.map((stop) => stop.id).join(',')}:${destination.id}`
    if (!stops.length && cache[key]?.source === 'google') {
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
      return result
    } catch (error) {
      const orderedStops = optimizeStopsByProximity(origin.position, stops.map((stop) => stop.position))
      const fallback = straightLineRoute(
        origin.id,
        origin.position,
        destination.id,
        destination.position,
        orderedStops,
      )
      setActiveRoute(fallback)
      const message = error instanceof Error && error.message.toLowerCase().includes('key')
        ? 'Google Maps key missing. Straight-line route shown.'
        : 'Road route unavailable. Straight-line route shown.'
      showToast(message)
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
