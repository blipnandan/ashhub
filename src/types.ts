export type Role = 'generator' | 'operator' | 'buyer'
export type Grade = 'A' | 'B' | 'C'
export type Material = 'ash' | 'bagasse'
export type FacilityKind = 'plant' | 'mill'
export type BatchStatus =
  | 'Generated'
  | 'Stored'
  | 'Collected'
  | 'At Hub'
  | 'Processed'
  | 'Listed'
  | 'Sold'
  | 'Delivered'
export type OrderStatus = 'Placed' | 'Packed' | 'In Transit' | 'Delivered'
export type LatLng = { lat: number; lng: number }
export type Facility = {
  id: string
  name: string
  kind: FacilityKind
  address: string
  position: LatLng
  demo: boolean
}
export type GradeProfile = {
  carbon?: 'low' | 'moderate' | 'high'
  silica?: 'high' | 'other'
  salinity?: 'low' | 'other'
  ashCharacter?: 'oxidized' | 'partially-combusted' | 'other'
  bagasseRoute?: Grade | null
}
export type BatchMetrics = {
  loiPercent: number | null
  moisturePercent: number | null
  silicaAluminaRatio: number | null
  salinity: number | null
}
export type CustodyEvent = {
  status: BatchStatus
  at: string
  actor: string
  location: string
}
export type Batch = {
  id: string
  material: Material
  sourceId: string
  sourceName: string
  weightTonnes: number
  metrics: BatchMetrics
  profile: GradeProfile
  grade: Grade
  product: string
  status: BatchStatus
  position: LatLng
  createdAt: string
  custody: CustodyEvent[]
  demo: boolean
}
export type Listing = {
  id: string
  batchId: string
  product: string
  grade: Grade
  quantity: number
  unit: 'tonne' | 'unit'
  priceDemo: number
  available: boolean
}
export type PickupStatus = 'Open' | 'Accepted' | 'Picked Up' | 'Delivered'
export type PickupRequest = {
  id: string
  village: string
  sourceId: string
  sourceName: string
  weightTonnes: number
  position: LatLng
  status: PickupStatus
  batchId: string | null
  acceptedBy: string | null
  demo: boolean
}
export type Pond = {
  id: string
  plantId: string
  name: string
  fillPercent: number | null
  risk: 'unrated' | 'normal' | 'moderate' | 'high'
  updatedAt: string | null
}
export type CartLine = { listingId: string; quantity: number }
export type OrderLine = {
  listingId: string
  batchId: string
  product: string
  grade: Grade
  quantity: number
  unit: Listing['unit']
  priceDemo: number
}
export type Order = {
  id: string
  name: string
  company: string
  address: string
  lines: OrderLine[]
  placedAt: string
  status: OrderStatus
  demo: boolean
}
export type Earning = {
  id: string
  runId: string
  amount: number
  at: string
}
export type RouteResult = {
  originId: string
  destinationId: string
  distanceKm: number
  durationSeconds: number | null
  path: LatLng[]
  waypointOrder?: number[]
  cachedAt: string
  source: 'google' | 'osrm' | 'estimated' | 'straight-line'
}
export type VisionScanLog = {
  id: string
  material: Material
  grade: Grade
  gradeLabel: string
  matchPercent: number
  lightnessL: number
  edgeTexture: number
  glossPercent: number
  photoDataUrl: string
  capturedAt: string
  source: string
}
