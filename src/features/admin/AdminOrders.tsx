import { useEffect, useMemo, useState } from 'react'
import { formatPriceCents } from '../public-catalog/CatalogProductCard'
import { loadAdminWebOrders, setAdminWebOrderStatus, sendWebOrderToCashier, WebOrderServiceError } from '../public-orders/web-order-service'
import type { AdminWebOrder, WebOrderStatus } from '../public-orders/web-order-types'

const STATUS_LABELS: Record<WebOrderStatus, string> = {
  PENDING: 'Pendiente',
  CONFIRMED: 'Confirmado',
  READY: 'Listo para recoger',
  COMPLETED: 'Completado',
  CANCELLED: 'Cancelado',
}

const ACTION_LABELS = {
  CONFIRMED: 'Confirmar pedido',
  READY: 'Marcar listo para recoger',
  COMPLETED: 'Marcar como entregado',
  CANCELLED: 'Cancelar pedido',
}

const NEXT_STATUSES: Record<WebOrderStatus, Exclude<WebOrderStatus, 'PENDING'>[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['READY', 'CANCELLED'],
  READY: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
}

export function AdminOrders({ active }: { active: boolean }) {
  const [orders, setOrders] = useState<AdminWebOrder[]>([])
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [selectedOrder, setSelectedOrder] = useState<AdminWebOrder | null>(null)
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [page, setPage] = useState<{ cursors: string[]; folio?: string }>({ cursors: [] })
  const [nextId, setNextId] = useState<string | undefined>()
  const term = search.trim().toUpperCase()
  const canFindFolio = /^VW-[0-9]{1,10}$/.test(term) && !updatingId
  const refresh = () => setPage(current => ({ ...current }))
  const editSearch = (value: string) => {
    setSearch(value)
    if (page.folio) setPage({ cursors: [] })
  }

  useEffect(() => {
    if (!active) return
    const controller = new AbortController()
    setStatus('loading')
    setError('')
    setNextId(undefined)
    setOrders([])
    setSelectedOrder(null)
    const beforeId = page.cursors.at(-1)
    const query = { ...(beforeId && { beforeId }), ...(page.folio && { folio: page.folio }) }
    loadAdminWebOrders(controller.signal, query).then((response) => {
      if (controller.signal.aborted) return
      setNextId(response.page.nextCursor?.id)
      setOrders(response.items)
      setStatus('ready')
    }).catch((reason: unknown) => {
      if (controller.signal.aborted || (reason instanceof DOMException && reason.name === 'AbortError')) return
      setError(reason instanceof Error ? reason.message : 'No fue posible cargar los pedidos.')
      setStatus('error')
    })
    return () => controller.abort()
  }, [active, page])

  const filteredOrders = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query || page.folio) return orders
    return orders.filter((order) => order.orderNumber.toLowerCase().includes(query)
      || order.customer.name.toLowerCase().includes(query)
      || order.items.some((item) => item.name.toLowerCase().includes(query)))
  }, [orders, search, page.folio])

  const pendingCount = orders.filter((order) => order.status === 'PENDING').length
  const activeTotalCents = orders.filter((order) =>
    order.status !== 'CANCELLED' && !order.checkout?.refunded && order.checkout?.status !== 'CANCELLED'
  ).reduce((sum, order) => sum + order.totalCents, 0)
  const itemCount = orders.reduce((sum, order) => sum + order.items.reduce((itemSum, item) => itemSum + item.quantity, 0), 0)

  const changeStatus = async (order: AdminWebOrder, nextStatus: WebOrderStatus) => {
    if (updatingId || status !== 'ready') return
    setUpdatingId(order.id)
    setError('')
    try {
      const result = await setAdminWebOrderStatus(order.id, nextStatus, order.revision!)
      setOrders((current) => current.map((candidate) => candidate.id === order.id
        ? { ...candidate, status: result.status, revision: result.revision, updatedAt: result.updatedAt, checkout: result.checkout }
        : candidate))
      setSelectedOrder((current) => current?.id === order.id
        ? { ...current, status: result.status, revision: result.revision, updatedAt: result.updatedAt, checkout: result.checkout }
        : current)
    } catch (reason) {
      setStatus('error')
      setError(reason instanceof WebOrderServiceError ? reason.message : 'No fue posible actualizar el pedido.')
    } finally {
      setUpdatingId(null)
    }
  }

  const sendToCashier = async (order: AdminWebOrder) => {
    if (updatingId || status !== 'ready') return
    setUpdatingId(order.id)
    setError('')
    try {
      const checkout = await sendWebOrderToCashier(order.id)
      setOrders((current) => current.map((item) => item.id === order.id ? { ...item, checkout } : item))
      setSelectedOrder((current) => current?.id === order.id ? { ...current, checkout } : current)
    } catch (reason) {
      setStatus('error')
      setError(reason instanceof WebOrderServiceError ? reason.message : 'No fue posible enviar a Caja.')
    } finally { setUpdatingId(null) }
  }

  if (!active) return null

  const checkout = selectedOrder?.checkout
  const paid = checkout?.status === 'PAID' || checkout?.status === 'DELIVERED'
  const nextStatuses = !selectedOrder || checkout?.refunded || checkout?.status === 'CANCELLED'
    ? []
    : NEXT_STATUSES[selectedOrder.status].filter(next => next !== 'CANCELLED' || !checkout)

  return <section className="db-tab-content active" aria-labelledby="orders-title" aria-busy={status === 'loading'}>
    <div className="section-header-row"><div><h3 id="orders-title" style={{ margin: 0 }}>Pedidos de clientes</h3><p style={{ margin: '0.25rem 0 0', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Confirma la preparación y envía los pedidos a Caja.</p></div><button type="button" className="retry-btn-secondary" onClick={refresh} disabled={status === 'loading' || !!updatingId}>Actualizar</button></div>

    <div className="stock-kpi-bar" style={{ marginTop: '1rem' }}>
      <div className="stock-kpi-card"><div className="stock-kpi-info"><span className="stock-kpi-value">{orders.length}</span><span className="stock-kpi-label">Pedidos en esta página</span></div></div>
      <div className="stock-kpi-card"><div className="stock-kpi-info"><span className="stock-kpi-value">{pendingCount}</span><span className="stock-kpi-label">Por confirmar</span></div></div>
      <div className="stock-kpi-card"><div className="stock-kpi-info"><span className="stock-kpi-value">{itemCount}</span><span className="stock-kpi-label">Artículos solicitados</span></div></div>
      <div className="stock-kpi-card"><div className="stock-kpi-info"><span className="stock-kpi-value">{formatPriceCents(activeTotalCents)}</span><span className="stock-kpi-label">Valor sin cancelaciones ni devoluciones</span></div></div>
    </div>

    <form className="stock-filter-toolbar" role="search" style={{ marginTop: '1rem' }}
      onSubmit={event => {
        event.preventDefault()
        if (canFindFolio) setPage({ cursors: [], folio: term })
      }}>
      <div className="stock-search-box" style={{ maxWidth: '420px' }}>
        <input type="search" aria-label="Buscar pedido" placeholder="Folio, cliente o producto"
          value={search} onChange={event => editSearch(event.target.value)} disabled={!!updatingId} />
        {search && <button type="button" className="stock-search-clear" disabled={!!updatingId}
          onClick={() => editSearch('')} aria-label="Limpiar búsqueda">✕</button>}
      </div>
      {canFindFolio && !page.folio
        ? <button type="submit" className="retry-btn-secondary">Buscar folio en todos los pedidos</button>
        : <small>{page.folio ? 'Búsqueda por folio en todos los pedidos' : 'Filtra esta página o escribe un folio completo, como VW-0042.'}</small>}
    </form>

    {error && <div className="admin-page-error" role="alert">{error}</div>}
    {status === 'loading' && <p role="status">Cargando pedidos…</p>}
    {status === 'error' && <button type="button" className="catalog-action" onClick={refresh}>Reintentar</button>}

    {status === 'ready' && filteredOrders.length === 0 && <div className="promo-empty-card" style={{ marginTop: '1.25rem' }}><div><h4>{search ? 'No hay coincidencias' : 'Aún no hay pedidos web'}</h4><p>{search ? 'Prueba con otro término.' : 'Los pedidos enviados desde el catálogo público aparecerán aquí.'}</p></div></div>}

    {filteredOrders.length > 0 && <div className="botanical-section-card" style={{ marginTop: '1.25rem' }}><div className="table-responsive"><table className="admin-table"><thead><tr><th>Pedido</th><th>Cliente</th><th>Sucursal</th><th>Fecha</th><th>Total</th><th>Estado</th><th>Acción</th></tr></thead><tbody>{filteredOrders.map((order) => <tr key={order.id}><td><strong>{order.orderNumber}</strong></td><td>{order.customer.name}</td><td>{order.branch.name}</td><td>{new Date(order.createdAt).toLocaleString('es-MX')}</td><td><strong>{formatPriceCents(order.totalCents)}</strong></td><td><span className={`web-order-status status-${order.checkout?.refunded ? 'cancelled' : order.status.toLowerCase()}`}>{order.checkout?.refunded ? 'Pago devuelto' : STATUS_LABELS[order.status]}</span></td><td><button type="button" className="mini-action-btn primary" onClick={() => setSelectedOrder(order)}>Ver detalle</button></td></tr>)}</tbody></table></div></div>}

    {!page.folio && (page.cursors.length > 0 || nextId) && (
      <nav aria-label="Páginas de pedidos" className="stock-filter-toolbar">
        <button type="button" className="retry-btn-secondary" disabled={!page.cursors.length || !!updatingId || status === 'loading'}
          onClick={() => setPage({ cursors: page.cursors.slice(0, -1) })}>Más recientes</button>
        <span>Página {page.cursors.length + 1}</span>
        <button type="button" className="retry-btn-secondary" disabled={!nextId || !!updatingId || status !== 'ready'}
          onClick={() => nextId && setPage({ cursors: [...page.cursors, nextId] })}>Anteriores</button>
      </nav>
    )}

    {selectedOrder && <div className="admin-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="order-detail-title"><div className="admin-modal-content" style={{ maxWidth: '620px' }}><div className="admin-modal-header"><h3 id="order-detail-title">{selectedOrder.orderNumber}</h3><button type="button" className="admin-modal-close" onClick={() => setSelectedOrder(null)} aria-label="Cerrar detalle">×</button></div>
      <div className="web-order-admin-detail">
        {error && <p role="alert">{error}</p>}
        {checkout && <p role="status">
          <strong>Folio en Caja: {checkout.folio}</strong> · {checkout.refunded ? 'Pago devuelto' : paid ? 'Cobrado'
            : checkout.status === 'CANCELLED' ? 'Cancelado' : 'Pendiente de cobro. Actualiza la lista después de cobrar.'}
        </p>}
        {!selectedOrder.checkout && ['CONFIRMED', 'READY'].includes(selectedOrder.status) && <button type="button" className="catalog-action" disabled={updatingId !== null || status !== 'ready'} onClick={() => sendToCashier(selectedOrder)}>Enviar a Caja para cobro presencial</button>}
        <p><strong>Cliente:</strong> {selectedOrder.customer.name}</p>
        <p><strong>Contacto:</strong> {[selectedOrder.customer.phone, selectedOrder.customer.email].filter(Boolean).join(' · ')}</p>
        <p><strong>Sucursal:</strong> {selectedOrder.branch.name} ({selectedOrder.branch.code})</p>
        {selectedOrder.notes && <p><strong>Notas:</strong> {selectedOrder.notes}</p>}
        <div className="botanical-section-card">{selectedOrder.items.map((item) => <div className="web-order-admin-item" key={item.productId}><div><strong>{item.name}</strong><small>{item.code} · {item.quantity} × {formatPriceCents(item.unitPriceCents)}</small>{item.promotionName && <small>Promoción: {item.promotionName}</small>}</div><strong>{formatPriceCents(item.lineTotalCents)}</strong></div>)}</div>
        {selectedOrder.discountCents > 0 && <p><strong>Descuento:</strong> −{formatPriceCents(selectedOrder.discountCents)}</p>}
        <div className="cart-total-row"><span>Total del pedido:</span><span>{formatPriceCents(selectedOrder.totalCents)}</span></div>
        {nextStatuses.length > 0 && <div className="admin-modal-footer">
          {nextStatuses.map(next => <button type="button" key={next}
            className={next === 'CANCELLED' ? 'retry-btn-secondary' : 'catalog-action'}
            disabled={updatingId !== null || status !== 'ready' || (next === 'COMPLETED' && checkout?.status !== 'PAID')}
            onClick={() => changeStatus(selectedOrder, next)}>
            {updatingId === selectedOrder.id ? 'Guardando…' : ACTION_LABELS[next]}
          </button>)}
        </div>}
      </div>
    </div></div>}
  </section>
}
