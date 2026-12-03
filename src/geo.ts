import type { LatLng, RouteResult } from './types'

export function distanceKm(start: LatLng, end: LatLng): number {
  const radians = (value: number) => value * Math.PI / 180
  const latitude = radians(end.lat - start.lat)
  const longitude = radians(end.lng - start.lng)
  const arc =
    Math.sin(latitude / 2) ** 2 +
    Math.cos(radians(start.lat)) * Math.cos(radians(end.lat)) * Math.sin(longitude / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(arc), Math.sqrt(1 - arc))
}

export function straightLineRoute(
  originId: string,
  origin: LatLng,
  destinationId: string,
  destination: LatLng,
  stops: LatLng[] = [],
): RouteResult {
  const path = [origin, ...stops, destination]
  const distance = path.slice(1).reduce((sum, point, index) => sum + distanceKm(path[index], point), 0)
  return {
    originId,
    destinationId,
    distanceKm: distance,
    durationSeconds: null,
    path,
    cachedAt: new Date().toISOString(),
    source: 'straight-line',
  }
}

export function estimatedRoadRoute(
  originId: string,
  origin: LatLng,
  destinationId: string,
  destination: LatLng,
  stops: LatLng[] = [],
): RouteResult {
  const path = [origin, ...stops, destination]
  const straightDistance = path.slice(1).reduce(
    (sum, point, index) => sum + distanceKm(path[index], point),
    0,
  )
  const distance = straightDistance * 1.28
  const durationMinutes = Math.round((distance / 45) * 60)
  return {
    originId,
    destinationId,
    distanceKm: distance,
    durationSeconds: durationMinutes * 60,
    path,
    cachedAt: new Date().toISOString(),
    source: 'estimated',
  }
}

export function optimizeStopsByProximity(origin: LatLng, stops: LatLng[]): LatLng[] {
  const remaining = [...stops]
  const ordered: LatLng[] = []
  let current = origin
  while (remaining.length) {
    let nearestIndex = 0
    for (let index = 1; index < remaining.length; index += 1) {
      if (distanceKm(current, remaining[index]) < distanceKm(current, remaining[nearestIndex])) {
        nearestIndex = index
      }
    }
    current = remaining.splice(nearestIndex, 1)[0]
    ordered.push(current)
  }
  return ordered
}

export function formatDistance(kilometers: number): string {
  return `${kilometers.toFixed(1)} km`
}

export function formatDuration(seconds: number | null): string {
  if (seconds === null) return 'Road ETA unavailable'
  const minutes = Math.round(seconds / 60)
  const hours = Math.floor(minutes / 60)
  const remainder = minutes % 60
  return hours ? `${hours}h ${remainder}m` : `${remainder}m`
}
