import type { Batch, Facility, PickupRequest } from './types'
import type { HeatZone, MapMarker } from './MapView'

export function makeMapMarkers(
  facilities: Facility[],
  batches: Batch[],
  pickups: PickupRequest[],
): MapMarker[] {
  return [
    ...facilities.map((site) => ({
      id: `facility:${site.id}`,
      name: site.name,
      kind: site.kind,
      position: site.position,
      detail: site.address,
    })),
    ...batches.map((batch) => ({
      id: `batch:${batch.id}`,
      name: batch.id,
      kind: 'batch' as const,
      position: batch.position,
      detail: `Grade ${batch.grade} / ${batch.status}`,
      tonnes: batch.weightTonnes,
    })),
    ...pickups
      .filter((pickup) => pickup.status !== 'Delivered')
      .map((pickup) => ({
        id: `pickup:${pickup.id}`,
        name: pickup.village,
        kind: 'pickup' as const,
        position: pickup.position,
        detail: `${pickup.weightTonnes} t / ${pickup.status}`,
        tonnes: pickup.weightTonnes,
      })),
  ]
}

export function makeHeatZones(batches: Batch[], pickups: PickupRequest[]): HeatZone[] {
  const grouped = new Map<string, HeatZone>()
  for (const batch of batches) {
    const key = `${batch.material}:${batch.sourceId}`
    const existing = grouped.get(key)
    if (existing) {
      existing.tonnes += batch.weightTonnes
    } else {
      grouped.set(key, {
        id: key,
        material: batch.material,
        position: batch.position,
        tonnes: batch.weightTonnes,
      })
    }
  }
  for (const pickup of pickups) {
    if (pickup.status === 'Delivered') continue
    const key = `bagasse:pickup:${pickup.id}`
    grouped.set(key, {
      id: key,
      material: 'bagasse',
      position: pickup.position,
      tonnes: pickup.weightTonnes,
    })
  }
  return [...grouped.values()]
}
