import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import MapView, { type MapMarker } from '../MapView'
import PassportCard from '../PassportCard'
import { distanceKm, formatDistance } from '../geo'
import { useAshhub, orderStatusFor } from '../store'
import { useToast } from '../ToastContext'
import type { Grade, Listing, LatLng } from '../types'
import { MapDrawer, PageTitle, Panel, StatusTag, formatTimestamp, money } from '../ui'
import { makeMapMarkers } from '../mapData'
import { gradeSpecs } from '../content'

function ProductTag({ grade }: { grade: Grade }) {
  return <b className={`grade-text grade-text-${grade.toLowerCase()}`}>Grade {grade}</b>
}

export default function BuyerScreen() {
  const listings = useAshhub((state) => state.listings)
  const batches = useAshhub((state) => state.batches)
  const plants = useAshhub((state) => state.plants)
  const cart = useAshhub((state) => state.cart)
  const orders = useAshhub((state) => state.orders)
  const pickups = useAshhub((state) => state.pickupRequests)
  const addToCart = useAshhub((state) => state.addToCart)
  const setCartQuantity = useAshhub((state) => state.setCartQuantity)
  const removeFromCart = useAshhub((state) => state.removeFromCart)
  const checkout = useAshhub((state) => state.checkout)
  const showToast = useToast()
  const [gradeFilter, setGradeFilter] = useState<Grade | 'all'>('all')
  const [productFilter, setProductFilter] = useState('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [selectedMarker, setSelectedMarker] = useState<MapMarker | null>(null)
  const [buyerPosition, setBuyerPosition] = useState<LatLng | null>(null)
  const [quantity, setQuantity] = useState('1')
  const [confirmedOrderId, setConfirmedOrderId] = useState<string | null>(null)
  const [details, setDetails] = useState({ name: '', company: '', address: '' })
  const availableListings = listings.filter((listing) => listing.available && listing.priceDemo > 0)
  const filtered = availableListings.filter((listing) =>
    (gradeFilter === 'all' || listing.grade === gradeFilter) &&
    (productFilter === 'all' || listing.product === productFilter),
  )
  const selectedListing = filtered.find((listing) => listing.id === selectedId)
    ?? availableListings.find((listing) => listing.id === selectedId)
  const selectedBatch = selectedListing && batches.find((batch) => batch.id === selectedListing.batchId)
  const mapMarkers = useMemo((): MapMarker[] => [
    ...makeMapMarkers(plants, batches, pickups).filter((marker) => marker.kind !== 'batch'),
    ...filtered.flatMap((listing) => {
    const batch = batches.find((item) => item.id === listing.batchId)
    if (!batch) return []
    return [{
      id: listing.id,
      name: `${listing.product} / Grade ${listing.grade}`,
      kind: 'batch' as const,
      position: batch.position,
      detail: `${listing.quantity} ${listing.unit} / demo listing`,
      tonnes: batch.weightTonnes,
    }]
    }),
  ], [batches, filtered, plants, pickups])
  const cartRows = cart.map((line) => {
    const listing = listings.find((item) => item.id === line.listingId)
    return listing ? { line, listing } : null
  }).filter((item): item is { line: typeof cart[number]; listing: Listing } => item !== null)
  const cartTotal = cartRows.reduce((sum, item) => sum + item.line.quantity * item.listing.priceDemo, 0)
  const products = [...new Set(availableListings.map((listing) => listing.product))]

  const getLocation = () => {
    if (!navigator.geolocation) {
      showToast('Location access unavailable.')
      return
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => setBuyerPosition({ lat: coords.latitude, lng: coords.longitude }),
      () => showToast('Location permission denied or unavailable.'),
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  const addSelected = () => {
    if (!selectedListing) return
    try {
      addToCart(selectedListing.id, Number(quantity))
      showToast('Lot added to cart.')
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Lot could not be added.')
    }
  }

  const reserveLot = (listing: Listing) => {
    const inCart = cart.find((line) => line.listingId === listing.id)?.quantity ?? 0
    const remaining = listing.quantity - inCart
    if (remaining <= 0) {
      showToast(`${listing.id} is already in your cart.`)
      return
    }
    try {
      addToCart(listing.id, remaining)
      setSelectedId(listing.id)
      setQuantity(String(listing.quantity))
      showToast(`Full lot ${listing.id} added to cart. Checkout confirms the order.`)
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Lot could not be reserved.')
    }
  }

  const placeOrder = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    try {
      const order = checkout(details)
      setConfirmedOrderId(order.id)
      setDetails({ name: '', company: '', address: '' })
      showToast(`Order ${order.id} placed.`)
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Checkout failed.')
    }
  }

  const selectFromMap = (marker: MapMarker) => {
    setSelectedMarker(marker)
    setSelectedId(marker.id)
    setQuantity('1')
  }

  return (
    <div className="screen-stack">
      <PageTitle eyebrow="Product Buyer workspace" title="Marketplace" detail={`${availableListings.length} demo-priced lots`} />
      {confirmedOrderId && (
        <div className="confirmation-banner" role="status">
          <strong>Order confirmed</strong><span>{confirmedOrderId}</span><Link to="/buyer/orders">Track order</Link>
          <button type="button" className="text-button" onClick={() => setConfirmedOrderId(null)}>Dismiss</button>
        </div>
      )}
      <div className="market-filter-row">
        <label>Grade<select value={gradeFilter} onChange={(event) => setGradeFilter(event.target.value as Grade | 'all')}><option value="all">All grades</option><option value="A">Grade A</option><option value="B">Grade B</option><option value="C">Grade C</option></select></label>
        <label>Product<select value={productFilter} onChange={(event) => setProductFilter(event.target.value)}><option value="all">All products</option>{products.map((product) => <option key={product} value={product}>{product}</option>)}</select></label>
        <span className="demo-label">Demo prices / SPCB and lab badges are sample records</span>
      </div>
      <div className="market-workspace">
        <Panel title="Available lots" meta={<span>{filtered.length} shown</span>}>
          <div className="table-scroll market-table-scroll">
            <table className="data-table compact-table">
              <thead><tr><th>Lot / grade</th><th>Product</th><th>Qty</th><th>Source</th><th>Straight-line</th><th>Demo price / unit</th><th>Reserve</th></tr></thead>
              <tbody>
                {filtered.map((listing) => {
                  const batch = batches.find((item) => item.id === listing.batchId)
                  const site = plants.find((item) => item.id === batch?.sourceId)
                  const distance = buyerPosition && batch ? distanceKm(buyerPosition, batch.position) : null
                  const reservedInCart = (cart.find((line) => line.listingId === listing.id)?.quantity ?? 0) >= listing.quantity
                  return (
                    <tr key={listing.id} className={listing.id === selectedListing?.id ? 'row-selected' : ''}>
                      <td>
                        <button className="row-button" type="button" onClick={() => { setSelectedId(listing.id); setQuantity('1') }}>{listing.id}</button>
                        <small><ProductTag grade={listing.grade} /></small>
                        <div className="market-badges market-badges-compact" aria-label="Sample compliance records">
                          <span>SPCB demo</span><span>Lab demo</span>
                        </div>
                      </td>
                      <td>{listing.product}</td>
                      <td>{listing.quantity} {listing.unit}</td>
                      <td>{site?.name ?? 'Unknown'}</td>
                      <td>{distance === null ? 'Set location' : formatDistance(distance)}</td>
                      <td>{money(listing.priceDemo, listing.unit)}<small>Demo price</small></td>
                      <td>
                        <button
                          className="button button-outline reserve-button"
                          type="button"
                          disabled={reservedInCart}
                          aria-label={`Reserve full lot ${listing.id}`}
                          onClick={() => reserveLot(listing)}
                        >{reservedInCart ? 'In cart' : 'Reserve'}</button>
                      </td>
                    </tr>
                  )
                })}
                {!filtered.length && <tr><td className="empty-row" colSpan={7}>No matching priced lots</td></tr>}
              </tbody>
            </table>
          </div>
        </Panel>
        <div className="market-side">
          <Panel title="Marketplace map" meta={<button type="button" className="text-button" onClick={getLocation}>Use my location</button>}>
            <MapView
              markers={mapMarkers}
              center={buyerPosition ?? undefined}
              selectedMarkerId={selectedMarker?.id}
              onMarkerSelect={selectFromMap}
              onPinSelect={setBuyerPosition}
              clusterMarkers
              className="market-map"
              onMapError={showToast}
            />
            <MapDrawer marker={selectedMarker} onClose={() => setSelectedMarker(null)} />
          </Panel>
          <Panel title={selectedListing ? 'Lot details' : 'Select a lot'} meta={selectedListing ? <ProductTag grade={selectedListing.grade} /> : null}>
            {selectedListing && selectedBatch ? (
              <div className="lot-detail">
                <div className="lot-title"><strong>{selectedListing.product}</strong><span>{selectedListing.quantity} {selectedListing.unit}</span></div>
                <div className="market-badges" aria-label="Sample compliance records">
                  <span>SPCB demo record</span><span>Lab demo report</span>
                </div>
                <div className="lot-spec"><span>Grade profile</span><strong>{selectedBatch.profile.carbon ?? selectedBatch.profile.bagasseRoute ?? 'Not recorded'}</strong></div>
                <div className="lot-spec"><span>Feedstock</span><strong>{selectedBatch.material} / {selectedBatch.sourceName}</strong></div>
                <div className="lot-spec"><span>Demo price</span><strong>{money(selectedListing.priceDemo, selectedListing.unit)}</strong></div>
                <label className="quantity-field">Quantity
                  <input type="number" min="1" max={selectedListing.quantity} step={selectedListing.unit === 'tonne' ? 'any' : '1'} value={quantity} onChange={(event) => setQuantity(event.target.value)} />
                </label>
                <button className="button button-dark" type="button" onClick={addSelected}>Add to cart</button>
                <details className="lot-passport">
                  <summary>Grade specs and QR passport</summary>
                  <p>{gradeSpecs[selectedBatch.grade].feedstock}</p>
                  <p>{gradeSpecs[selectedBatch.grade].performance}</p>
                  <p>{selectedBatch.metrics.moisturePercent === null ? 'Moisture not recorded' : `Moisture ${selectedBatch.metrics.moisturePercent}%`}</p>
                  <PassportCard batch={selectedBatch} />
                </details>
              </div>
            ) : <div className="empty-panel">Choose a marketplace row or map marker.</div>}
          </Panel>
        </div>
      </div>
      <div className="buyer-bottom-grid">
        <Panel title="Cart / checkout" meta={<span>{cartRows.length} lots</span>}>
          {cartRows.length ? (
            <>
              <div className="table-scroll">
                <table className="data-table compact-table">
                  <thead><tr><th>Lot</th><th>Qty</th><th>Demo price</th><th>Line total</th><th /></tr></thead>
                  <tbody>{cartRows.map(({ line, listing }) => (
                    <tr key={line.listingId}>
                      <td>{listing.product}<small>{listing.id}</small></td>
                      <td><input aria-label={`Quantity for ${listing.product}`} type="number" min="1" max={listing.quantity} step={listing.unit === 'tonne' ? 'any' : '1'} value={line.quantity} onChange={(event) => {
                        try { setCartQuantity(listing.id, Number(event.target.value)) } catch (error) { showToast(error instanceof Error ? error.message : 'Quantity update failed.') }
                      }} /></td>
                      <td>{money(listing.priceDemo, listing.unit)}</td>
                      <td>₹{(line.quantity * listing.priceDemo).toLocaleString('en-IN')}</td>
                      <td><button className="text-button" type="button" onClick={() => removeFromCart(listing.id)}>Remove</button></td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
              <strong className="cart-total">Demo total: ₹{cartTotal.toLocaleString('en-IN')}</strong>
              <form className="form-grid checkout-form" onSubmit={placeOrder}>
                <label>Name<input value={details.name} onChange={(event) => setDetails({ ...details, name: event.target.value })} required /></label>
                <label>Company<input value={details.company} onChange={(event) => setDetails({ ...details, company: event.target.value })} required /></label>
                <label className="wide-field">Address<input value={details.address} onChange={(event) => setDetails({ ...details, address: event.target.value })} required /></label>
                <button className="button button-dark" type="submit">Place order</button>
              </form>
            </>
          ) : <div className="empty-panel">Cart is empty. Add a priced lot to continue.</div>}
        </Panel>
        <Panel title="My orders" meta={<Link className="text-link" to="/buyer/orders">All orders</Link>}>
          <div className="table-scroll">
            <table className="data-table compact-table">
              <thead><tr><th>Order</th><th>Product Buyer</th><th>Status</th><th>Certificate</th></tr></thead>
              <tbody>
                {orders.slice(0, 5).map((order) => <tr key={order.id}><td>{order.id}<small>{formatTimestamp(order.placedAt)}</small></td><td>{order.company}</td><td><StatusTag value={orderStatusFor(order, batches)} /></td><td><Link to={`/certificate/${order.id}`}>Open</Link></td></tr>)}
                {!orders.length && <tr><td className="empty-row" colSpan={4}>No orders yet</td></tr>}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </div>
  )
}

export function OrdersScreen() {
  const orders = useAshhub((state) => state.orders)
  const batches = useAshhub((state) => state.batches)
  return (
    <div className="screen-stack">
      <PageTitle eyebrow="Product Buyer workspace" title="My orders" detail="Shared live batch status" />
      <Panel title="Order tracking" meta={<span>{orders.length} orders</span>}>
        <div className="table-scroll">
          <table className="data-table compact-table">
            <thead><tr><th>Order</th><th>Company</th><th>Lots</th><th>Placed</th><th>Status</th><th>Compliance</th></tr></thead>
            <tbody>
              {orders.map((order) => <tr key={order.id}>
                <td>{order.id}</td><td>{order.company}<small>{order.name}</small></td>
                <td>{order.lines.map((line) => line.batchId).join(', ')}</td><td>{formatTimestamp(order.placedAt)}</td>
                <td><StatusTag value={orderStatusFor(order, batches)} /></td>
                <td><Link className="text-link" to={`/certificate/${order.id}`}>Certificate</Link></td>
              </tr>)}
              {!orders.length && <tr><td className="empty-row" colSpan={6}>No orders yet</td></tr>}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  )
}
