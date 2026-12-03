import { importLibrary, setOptions } from '@googlemaps/js-api-loader'
import { estimatedRoadRoute } from './geo'
import type { LatLng, RouteResult } from './types'

const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim() ?? ''
export const googleMapId = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID?.trim() ?? ''

let libraryPromise: Promise<{
  maps: google.maps.MapsLibrary
  marker: google.maps.MarkerLibrary
  geocoding: google.maps.GeocodingLibrary
}> | null = null

export const googleMapsKeyPresent = Boolean(apiKey)
const osrmRouteUrl = 'https://router.project-osrm.org/route/v1/driving'

export function loadGoogleLibraries() {
  if (!apiKey) return Promise.reject(new Error('Google Maps key missing.'))
  if (!libraryPromise) {
    setOptions({ key: apiKey, v: 'weekly' })
    libraryPromise = Promise.all([
      importLibrary('maps'),
      importLibrary('marker'),
      importLibrary('geocoding'),
    ]).then(([maps, marker, geocoding]) => ({ maps, marker, geocoding }))
  }
  return libraryPromise
}

export async function geocodeAddress(address: string): Promise<LatLng> {
  const { geocoding } = await loadGoogleLibraries()
  const response = await new geocoding.Geocoder().geocode({ address })
  const position = response.results[0]?.geometry.location
  if (!position) throw new Error('No matching address found.')
  return { lat: position.lat(), lng: position.lng() }
}

export async function computeRoadRoute(
  originId: string,
  origin: LatLng,
  destinationId: string,
  destination: LatLng,
  waypoints: LatLng[] = [],
): Promise<RouteResult> {
  const path = [origin, ...waypoints, destination]
  const coordinates = path.map(({ lat, lng }) => `${lng},${lat}`).join(';')
  const query = new URLSearchParams({ overview: 'full', geometries: 'geojson' })
  const controller = new AbortController()
  const timeoutId = window.setTimeout(() => controller.abort(), 8000)

  try {
    const response = await fetch(`${osrmRouteUrl}/${coordinates}?${query}`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })
    if (!response.ok) throw new Error(`OSRM request failed with status ${response.status}.`)
    const data = await response.json() as {
      code?: string
      routes?: {
        distance?: number
        duration?: number
        geometry?: { coordinates?: [number, number][] }
      }[]
    }
    const route = data.routes?.[0]
    const distanceMeters = route?.distance
    const durationSeconds = route?.duration
    const routeCoordinates = route?.geometry?.coordinates
    if (
      data.code !== 'Ok' ||
      typeof distanceMeters !== 'number' ||
      !Number.isFinite(distanceMeters) ||
      typeof durationSeconds !== 'number' ||
      !Number.isFinite(durationSeconds) ||
      !routeCoordinates?.length
    ) {
      throw new Error('OSRM returned no driving route.')
    }
    return {
      originId,
      destinationId,
      distanceKm: distanceMeters / 1000,
      durationSeconds,
      path: routeCoordinates.map(([lng, lat]) => ({ lat, lng })),
      cachedAt: new Date().toISOString(),
      source: 'osrm',
    }
  } catch {
    return estimatedRoadRoute(originId, origin, destinationId, destination, waypoints)
  } finally {
    window.clearTimeout(timeoutId)
  }
}
