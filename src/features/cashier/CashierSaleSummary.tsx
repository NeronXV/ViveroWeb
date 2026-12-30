import type { CashierSaleDetailResponse } from './cashier-types'
import { formatCents } from './cashier-money'
import { cashierOriginLabel } from './cashier-desk-state'
export function CashierSaleSummary({ detail, identification }: {
  detail: CashierSaleDetailResponse
  identification?: { orderNumber?: string; customerId?: number } | null
}) {
  return <section className="desk-card desk-sale-summary" aria-labelledby="desk-products-title">
    <p className="desk-eyebrow">{cashierOriginLabel(detail.sale.origin)} {identification?.orderNumber}</p>
    <h2 id="desk-products-title">{detail.sale.folio}</h2>
    {identification?.customerId && <p className="desk-muted">Cliente #{identification.customerId} · Club Dulcinea</p>}
    <ul className="desk-items">{detail.items.map(item => <li key={item.id}>
      <div><strong>{item.productName}</strong><p>{item.quantity} × ${formatCents(item.unitPriceCents)}</p></div>
      <b>${formatCents(item.lineTotalCents)}</b>
    </li>)}</ul>
    <div className="desk-total"><span>Total</span><strong>${formatCents(detail.sale.totalCents)} <small>MXN</small></strong></div>
  </section>
}
