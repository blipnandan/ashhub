import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import seedData from './data/seed.json'
import { classifyGrade, gradeSpecs } from './content'
import { pondRiskFor } from './pondRisk'
import type {
  Batch,
  BatchStatus,
  CartLine,
  CustodyEvent,
  Earning,
  Facility,
  Listing,
  Order,
  OrderStatus,
  PickupRequest,
  PickupStatus,
  Pond,
  Role,
  RouteResult,
  VisionScanLog,
} from './types'

type SeedBatch = Omit<Batch, 'sourceName' | 'position' | 'custody' | 'demo'>
type SeedData = {
  indiaContext: { label: string; value: string }[]
  plants: Facility[]
  batches: SeedBatch[]
  listings: Listing[]
  demoOrders: Order[]
  pickupRequests: Omit<PickupRequest, 'sourceName' | 'position'>[]
  ponds: Pond[]
}
type NewBatch = Omit<Batch, 'id' | 'sourceName' | 'createdAt' | 'custody' | 'demo'>
type CheckoutDetails = { name: string; company: string; address: string }

const seed = seedData as SeedData
const statusSequence: BatchStatus[] = [
  'Generated',
  'Stored',
  'Collected',
  'At Hub',
  'Processed',
  'Listed',
  'Sold',
  'Delivered',
]
const eventActor: Record<BatchStatus, string> = {
  Generated: 'Feedstock Producer',
  Stored: 'Feedstock Producer',
  Collected: 'Logistics Partner',
  'At Hub': 'Co-located Hub',
  Processed: 'Co-located Hub',
  Listed: 'Feedstock Producer',
  Sold: 'Product Buyer',
  Delivered: 'Logistics Partner',
}
const legacyActorLabels: Record<string, string> = {
  Generator: 'Feedstock Producer',
  'Bio-Cart Operator': 'Logistics Partner',
  'Bio-Cart operator': 'Logistics Partner',
  Buyer: 'Product Buyer',
  'Demo operator': 'Shakti Fleet BC-04',
}
const now = () => new Date().toISOString()
const makeId = (prefix: string) =>
  `${prefix}-${globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36)}`

function eventFor(status: BatchStatus, at: string, location: string): CustodyEvent {
  return { status, at, actor: eventActor[status], location }
}

function statusLocation(batch: Pick<Batch, 'sourceName'>, status: BatchStatus) {
  if (status === 'Delivered') return 'Product Buyer destination'
  if (status === 'At Hub' || status === 'Processed') return 'Co-located hub'
  if (status === 'Listed') return 'Marketplace'
  if (status === 'Sold') return 'Product Buyer order'
  return batch.sourceName
}

function seedCustody(batch: SeedBatch, sourceName: string): CustodyEvent[] {
  const end = statusSequence.indexOf(batch.status)
  const baseTime = new Date(batch.createdAt).getTime()
  return statusSequence.slice(0, end + 1).map((status, index) =>
    eventFor(
      status,
      new Date(baseTime + index * 45 * 60 * 1000).toISOString(),
      statusLocation({ sourceName }, status),
    ),
  )
}

const seededBatches: Batch[] = seed.batches.map((batch) => {
  const source = seed.plants.find((plant) => plant.id === batch.sourceId)
  if (!source) throw new Error(`Unknown source facility in seed batch ${batch.id}.`)
  return {
    ...batch,
    sourceName: source.name,
    position: source.position,
    custody: seedCustody(batch, source.name),
    demo: true,
  }
})

const seededPickups: PickupRequest[] = seed.pickupRequests.map((pickup) => {
  const source = seed.plants.find((plant) => plant.id === pickup.sourceId)
  if (!source) throw new Error(`Unknown source facility in pickup ${pickup.id}.`)
  return { ...pickup, sourceName: source.name, position: source.position }
})
const seededOrders = seed.demoOrders

function batchStatusEvent(batch: Batch, status: BatchStatus, location = statusLocation(batch, status)): Batch {
  return {
    ...batch,
    status,
    custody: [...batch.custody, eventFor(status, now(), location)],
  }
}

type AshhubState = {
  indiaContext: SeedData['indiaContext']
  plants: Facility[]
  batches: Batch[]
  listings: Listing[]
  pickupRequests: PickupRequest[]
  ponds: Pond[]
  cart: CartLine[]
  orders: Order[]
  earnings: Earning[]
  distanceCache: Record<string, RouteResult>
  visionLogs: VisionScanLog[]
  role: Role | null
  setRole: (role: Role | null) => void
  addPlant: (plant: Omit<Facility, 'id' | 'demo'>) => Facility
  addBatch: (batch: NewBatch) => Batch
  setBatchStatus: (id: string, status: BatchStatus) => void
  setListingPrice: (id: string, priceDemo: number) => void
  addToCart: (listingId: string, quantity?: number) => void
  setCartQuantity: (listingId: string, quantity: number) => void
  removeFromCart: (listingId: string) => void
  checkout: (details: CheckoutDetails) => Order
  setPickupStatus: (id: string, status: PickupStatus) => void
  addEarning: (runId: string, amount: number) => void
  setPondReading: (id: string, fillPercent: number) => void
  cacheDistance: (key: string, result: RouteResult) => void
  addVisionLog: (entry: Omit<VisionScanLog, 'id'> & { id?: string }) => VisionScanLog
  removeVisionLog: (id: string) => void
}

export const useAshhub = create<AshhubState>()(
  persist(
    (set, get) => ({
      indiaContext: seed.indiaContext,
      plants: seed.plants,
      batches: seededBatches,
      listings: seed.listings,
      pickupRequests: seededPickups,
      ponds: seed.ponds,
      cart: [],
      orders: seededOrders,
      earnings: [],
      distanceCache: {},
      visionLogs: [],
      role: null,
      setRole: (role) => set({ role }),
      addPlant: (input) => {
        if (!input.name.trim()) throw new Error('Enter a site name.')
        if (!Number.isFinite(input.position.lat) || !Number.isFinite(input.position.lng)) {
          throw new Error('Select a valid site location.')
        }
        const plant: Facility = { ...input, name: input.name.trim(), id: makeId('SITE'), demo: false }
        set((state) => ({ plants: [...state.plants, plant] }))
        return plant
      },
      addBatch: (input) => {
        const source = get().plants.find((plant) => plant.id === input.sourceId)
        if (!source) throw new Error('Select a valid source site.')
        if (source.kind !== (input.material === 'ash' ? 'plant' : 'mill')) {
          throw new Error('Select a source site for this material.')
        }
        if (!Number.isFinite(input.weightTonnes) || input.weightTonnes <= 0) throw new Error('Weight must be greater than zero.')
        if (Object.values(input.metrics).some((value) => value === null || !Number.isFinite(value) || value < 0)) {
          throw new Error('Enter valid non-negative batch metrics.')
        }
        if (classifyGrade(input.material, input.profile) !== input.grade) throw new Error('Grade does not match the selected source profile.')
        if (!gradeSpecs[input.grade].products.includes(input.product)) throw new Error('Select a product for this grade.')
        if (!Number.isFinite(input.position.lat) || !Number.isFinite(input.position.lng)) throw new Error('Select a valid batch location.')
        const createdAt = now()
        const batch: Batch = {
          ...input,
          id: makeId(input.material === 'ash' ? 'ASH' : 'BAG'),
          sourceName: source.name,
          position: input.position,
          createdAt,
          custody: [eventFor('Generated', createdAt, source.name)],
          demo: false,
        }
        set((state) => ({ batches: [batch, ...state.batches] }))
        return batch
      },
      setBatchStatus: (id, status) => {
        const batch = get().batches.find((item) => item.id === id)
        if (!batch) throw new Error('Batch no longer exists.')
        const updated = batchStatusEvent(batch, status)
        set((state) => {
          let listings = state.listings
          const index = listings.findIndex((listing) => listing.batchId === id)
          if (status === 'Listed' && index < 0) {
            listings = [{
              id: makeId('LIST'),
              batchId: id,
              product: batch.product,
              grade: batch.grade,
              quantity: batch.weightTonnes,
              unit: 'tonne',
              priceDemo: 0,
              available: true,
            }, ...listings]
          } else if (index >= 0) {
            listings = listings.map((listing, listingIndex) =>
              listingIndex === index
                ? { ...listing, available: status === 'Listed' && listing.quantity > 0 }
                : listing,
            )
          }
          return {
            batches: state.batches.map((item) => item.id === id ? updated : item),
            listings,
          }
        })
      },
      setListingPrice: (id, priceDemo) => {
        if (!Number.isFinite(priceDemo) || priceDemo < 0) throw new Error('Enter a non-negative demo price.')
        if (!get().listings.some((item) => item.id === id)) throw new Error('Listing no longer exists.')
        set((state) => ({
          listings: state.listings.map((item) => item.id === id ? { ...item, priceDemo } : item),
        }))
      },
      addToCart: (listingId, quantity = 1) => {
        const listing = get().listings.find((item) => item.id === listingId)
        if (!listing?.available || listing.priceDemo <= 0) throw new Error('This lot is not available at a listed demo price.')
        const current = get().cart.find((item) => item.listingId === listingId)?.quantity ?? 0
        if (!Number.isFinite(quantity) || quantity < 1 || current + quantity > listing.quantity || (listing.unit === 'unit' && !Number.isInteger(quantity))) {
          throw new Error('Quantity exceeds the listed lot or uses an invalid unit.')
        }
        set((state) => ({
          cart: state.cart.some((item) => item.listingId === listingId)
            ? state.cart.map((item) => item.listingId === listingId ? { ...item, quantity: item.quantity + quantity } : item)
            : [...state.cart, { listingId, quantity }],
        }))
      },
      setCartQuantity: (listingId, quantity) => {
        const listing = get().listings.find((item) => item.id === listingId)
        if (!listing || !Number.isFinite(quantity) || quantity < 1 || quantity > listing.quantity || (listing.unit === 'unit' && !Number.isInteger(quantity))) {
          throw new Error('Enter a quantity within the listed lot.')
        }
        set((state) => ({
          cart: state.cart.map((item) => item.listingId === listingId ? { ...item, quantity } : item),
        }))
      },
      removeFromCart: (listingId) =>
        set((state) => ({ cart: state.cart.filter((item) => item.listingId !== listingId) })),
      checkout: (details) => {
        const state = get()
        if (!state.cart.length) throw new Error('Your cart is empty.')
        if (![details.name, details.company, details.address].every((value) => value.trim())) {
          throw new Error('Enter name, company and address.')
        }
        const lines = state.cart.map((cartLine) => {
          const listing = state.listings.find((item) => item.id === cartLine.listingId)
          const batch = listing && state.batches.find((item) => item.id === listing.batchId)
          if (!listing?.available || !batch || listing.priceDemo <= 0 || cartLine.quantity > listing.quantity) {
            throw new Error('A cart lot changed. Review your cart before checkout.')
          }
          return {
            listingId: listing.id,
            batchId: batch.id,
            product: listing.product,
            grade: listing.grade,
            quantity: cartLine.quantity,
            unit: listing.unit,
            priceDemo: listing.priceDemo,
          }
        })
        const order: Order = {
          id: makeId('ORD'),
          name: details.name.trim(),
          company: details.company.trim(),
          address: details.address.trim(),
          lines,
          placedAt: now(),
          status: 'Placed',
          demo: false,
        }
        set((current) => ({
          orders: [order, ...current.orders],
          cart: [],
          listings: current.listings.map((listing) => {
            const purchased = lines.find((line) => line.listingId === listing.id)
            if (!purchased) return listing
            const quantity = listing.quantity - purchased.quantity
            return { ...listing, quantity, available: quantity > 0 }
          }),
          batches: current.batches.map((batch) => {
            const purchased = lines.find((line) => line.batchId === batch.id)
            if (!purchased) return batch
            const listing = current.listings.find((item) => item.id === purchased.listingId)
            return listing && purchased.quantity >= listing.quantity
              ? batchStatusEvent(batch, 'Sold')
              : batch
          }),
        }))
        return order
      },
      setPickupStatus: (id, status) => {
        const pickup = get().pickupRequests.find((item) => item.id === id)
        if (!pickup) throw new Error('Pickup request no longer exists.')
        const nextBatchStatus = status === 'Picked Up' ? 'Collected' : status === 'Delivered' ? 'At Hub' : null
        set((state) => ({
          pickupRequests: state.pickupRequests.map((item) =>
            item.id === id
              ? { ...item, status, acceptedBy: status === 'Open' ? null : 'Shakti Fleet BC-04' }
              : item,
          ),
          batches: nextBatchStatus && pickup.batchId
              ? state.batches.map((batch) => batch.id === pickup.batchId
                ? batchStatusEvent(batch, nextBatchStatus, status === 'Picked Up' ? pickup.village : undefined)
                : batch)
              : state.batches,
        }))
      },
      addEarning: (runId, amount) => {
        if (!Number.isFinite(amount) || amount < 0) throw new Error('Enter a non-negative demo payout.')
        set((state) => ({
          earnings: [{ id: makeId('PAY'), runId, amount, at: now() }, ...state.earnings],
        }))
      },
      setPondReading: (id, fillPercent) => {
        if (!Number.isFinite(fillPercent) || fillPercent < 0 || fillPercent > 100) {
          throw new Error('Fill level must be from 0 to 100%.')
        }
        set((state) => ({
          ponds: state.ponds.map((pond) =>
            pond.id === id ? { ...pond, fillPercent, risk: pondRiskFor(fillPercent), updatedAt: now() } : pond,
          ),
        }))
      },
      cacheDistance: (key, result) =>
        set((state) => ({ distanceCache: { ...state.distanceCache, [key]: result } })),
      addVisionLog: (input) => {
        const entry: VisionScanLog = {
          ...input,
          id: input.id && input.id.trim() ? input.id.trim() : makeId('SCAN'),
        }
        set((state) => {
          if (state.visionLogs.some((item) => item.id === entry.id)) {
            return state
          }
          return { visionLogs: [entry, ...state.visionLogs].slice(0, 60) }
        })
        return entry
      },
      removeVisionLog: (id) =>
        set((state) => ({
          visionLogs: state.visionLogs.filter((item) => item.id !== id),
        })),
    }),
    {
      name: 'ashhub-local-v1',
      version: 4,
      storage: createJSONStorage(() => localStorage),
      migrate: (persistedState) => {
        const persisted = persistedState && typeof persistedState === 'object' && !Array.isArray(persistedState)
          ? persistedState as Partial<AshhubState>
          : {}
        const existingOrders = persisted.orders ?? []
        const demoOrders = seededOrders.filter((demoOrder) =>
          !existingOrders.some((order) => order.id === demoOrder.id),
        )
        const batches = persisted.batches?.map((batch) => ({
          ...batch,
          custody: batch.custody.map((event) => ({
            ...event,
            actor: legacyActorLabels[event.actor] ?? event.actor,
            location: event.location === 'Buyer destination'
              ? 'Product Buyer destination'
              : event.location === 'Buyer order'
                ? 'Product Buyer order'
                : event.location,
          })),
        }))
        const pickupRequests = persisted.pickupRequests?.map((pickup) => ({
          ...pickup,
          acceptedBy: pickup.acceptedBy && legacyActorLabels[pickup.acceptedBy]
            ? legacyActorLabels[pickup.acceptedBy]
            : pickup.acceptedBy,
        }))
        const ponds = persisted.ponds?.map((pond) => {
          if (pond.fillPercent === null) {
            const sample = seed.ponds.find((item) => item.id === pond.id)
            return sample
              ? { ...pond, fillPercent: sample.fillPercent, risk: sample.risk }
              : pond
          }
          return { ...pond, risk: pondRiskFor(pond.fillPercent) }
        })
        return {
          ...persisted,
          ...(batches ? { batches } : {}),
          ...(pickupRequests ? { pickupRequests } : {}),
          ...(ponds ? { ponds } : {}),
          visionLogs: persisted.visionLogs ?? [],
          orders: [...demoOrders, ...existingOrders],
        }
      },
    },
  ),
)

export const orderStatusFor = (order: Order, batches: Batch[]): OrderStatus => {
  const current = order.lines.map((line) => batches.find((batch) => batch.id === line.batchId)?.status)
  if (current.length && current.every((status) => status === 'Delivered')) return 'Delivered'
  if (current.some((status) => status === 'Collected')) return 'In Transit'
  if (current.some((status) => status === 'At Hub' || status === 'Processed' || status === 'Sold')) return 'Packed'
  return order.status
}

export const batchStatuses: BatchStatus[] = statusSequence
