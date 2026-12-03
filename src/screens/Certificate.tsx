import { Link, useParams } from 'react-router-dom'
import { useAshhub, orderStatusFor } from '../store'
import { PageTitle, Panel, StatusTag, formatTimestamp } from '../ui'

export default function CertificateScreen() {
  const { orderId } = useParams()
  const order = useAshhub((state) => state.orders.find((item) => item.id === orderId))
  const batches = useAshhub((state) => state.batches)
  if (!order) {
    return (
      <div className="screen-stack">
        <PageTitle eyebrow="Compliance" title="Certificate unavailable" detail="Order record not found" />
        <Link className="text-link" to="/buyer/orders">Back to orders</Link>
      </div>
    )
  }
  const status = orderStatusFor(order, batches)
  const total = order.lines.reduce((sum, line) => sum + line.quantity * line.priceDemo, 0)
  return (
    <div className="screen-stack certificate-screen">
      <PageTitle
        eyebrow="Ashhub / compliance record"
        title="Circular materials certificate"
        detail={`Order ${order.id}`}
        action={<button className="button button-dark no-print" type="button" onClick={() => window.print()}>Print / save PDF</button>}
      />
      <Panel title="Order record" meta={<StatusTag value={status} />}>
        <div className="certificate-facts">
          <div><small>Product Buyer</small><strong>{order.name}</strong></div>
          <div><small>Company</small><strong>{order.company}</strong></div>
          <div><small>Destination</small><strong>{order.address}</strong></div>
          <div><small>Placed</small><strong>{formatTimestamp(order.placedAt)}</strong></div>
        </div>
        <div className="table-scroll">
          <table className="data-table compact-table">
            <thead><tr><th>Batch</th><th>Product / grade</th><th>Quantity</th><th>Demo price</th><th>Current status</th></tr></thead>
            <tbody>{order.lines.map((line) => {
              const batch = batches.find((item) => item.id === line.batchId)
              return (
                <tr key={line.batchId}>
                  <td>{line.batchId}<small>{batch?.sourceName ?? 'Source unavailable'}</small></td>
                  <td>{line.product} / Grade {line.grade}</td>
                  <td>{line.quantity} {line.unit}</td>
                  <td>₹{line.priceDemo.toLocaleString('en-IN')} / {line.unit}</td>
                  <td>{batch ? <StatusTag value={batch.status} /> : 'Not found'}</td>
                </tr>
              )
            })}</tbody>
          </table>
        </div>
        <strong className="certificate-total">Demo total: ₹{total.toLocaleString('en-IN')}</strong>
      </Panel>
      {order.lines.map((line) => {
        const batch = batches.find((item) => item.id === line.batchId)
        if (!batch) return null
        return (
          <Panel key={line.batchId} title={`Chain of custody / ${batch.id}`} meta={<span>Grade {batch.grade}</span>}>
            <div className="certificate-custody">
              {batch.custody.map((event, index) => (
                <div key={`${event.at}-${index}`}><strong>{event.status}</strong><span>{event.actor} / {event.location}</span><time dateTime={event.at}>{formatTimestamp(event.at)}</time></div>
              ))}
            </div>
          </Panel>
        )
      })}
      <Link className="text-link no-print" to="/buyer/orders">Back to orders</Link>
    </div>
  )
}
