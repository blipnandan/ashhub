import { importLibrary, setOptions } from '@googlemaps/js-api-loader'
import type { LatLng, RouteResult } from './types'

const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim() ?? ''
export const googleMapId = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID?.trim() ?? ''

let libraryPromise: Promise<{
  maps: google.maps.MapsLibrary
  marker: google.maps.MarkerLibrary
  routes: google.maps.RoutesLibrary
  geocoding: google.maps.GeocodingLibrary
}> | null = null

export const googleMapsKeyPresent = Boolean(apiKey)

export function loadGoogleLibraries() {
  if (!apiKey) return Promise.reject(new Error('Google Maps key missing.'))
  if (!libraryPromise) {
    setOptions({ key: apiKey, v: 'weekly' })
    libraryPromise = Promise.all([
      importLibrary('maps'),
      importLibrary('marker'),
      importLibrary('routes'),
      importLibrary('geocoding'),
    ]).then(([maps, marker, routes, geocoding]) => ({ maps, marker, routes, geocoding }))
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
  const { routes } = await loadGoogleLibraries()
  const response = await routes.Route.computeRoutes({
    origin,
    destination,
    intermediates: waypoints.map((location) => ({ location })),
    travelMode: 'DRIVING',
    routingPreference: 'TRAFFIC_UNAWARE',
    optimizeWaypointOrder: waypoints.length > 1,
    fields: ['path', 'distanceMeters', 'durationMillis', 'optimizedIntermediateWaypointIndices'],
  })
  const route = response.routes?.[0]
  if (!route?.distanceMeters || !route.durationMillis || !route.path?.length) {
    throw new Error('No driving route was returned.')
  }
  return {
    originId,
    destinationId,
    distanceKm: route.distanceMeters / 1000,
    durationSeconds: route.durationMillis / 1000,
    path: route.path.map((point) => ({ lat: point.lat, lng: point.lng })),
    waypointOrder: route.optimizedIntermediateWaypointIndices ?? [],
    cachedAt: new Date().toISOString(),
    source: 'google',
  }
}
