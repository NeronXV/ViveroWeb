import { useEffect, useState } from 'react'
import { backendHttp, apiId } from '../../lib/backend-http'
import { object } from '../cashier/cashier-operations-service'

function parseActivation(value: unknown) {
  const row = object(value)
  if (row.schema_version !== 1 || typeof row.enabled !== 'boolean') throw new Error('Respuesta incompatible.')
  return { branchId: apiId(row.branch_id), enabled: row.enabled }
}
export function InventoryActivation({ canActivate = false }: { canActivate?: boolean }) {
  const [state, setState] = useState<ReturnType<typeof parseActivation> | null>(null)
  const [confirmed, setConfirmed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    backendHttp('inventory/activation', 'GET', undefined, controller.signal).then(parseActivation).then(setState).catch(() => {
      if (!controller.signal.aborted) setError('No fue posible consultar la activación del inventario.')
    })
    return () => controller.abort()
  }, [revision])
  const activate = async () => {
    if (!canActivate || !confirmed || busy) return
    setBusy(true); setError('')
    try { setState(await backendHttp('inventory/activation', 'POST', { initial_count_confirmed: true }).then(parseActivation)) }
    catch { setError('No se confirmó la activación. Actualiza el estado antes de reintentar.') }
    finally { setBusy(false) }
  }
  if (state?.enabled && !error) return (
    <p role="status" className="inventory-active-note">Al cobrar se descuentan las existencias. Si no alcanzan, el cobro se bloquea.</p>
  )
  return <div className="botanical-section-card dashboard-operation-card">
    <h4>Descuento de existencias al cobrar</h4>
    {error && <p className="admin-page-error" role="alert">{error}</p>}
    {!state && <button className="retry-btn-secondary" onClick={() => { setError(''); setRevision((value) => value + 1) }}>Consultar estado</button>}
    {state && !state.enabled && <>
      <p>Tu sucursal está en carga inicial: los cobros todavía no descuentan existencias. Completa y revisa el conteo físico antes de activar. No se descontarán ventas anteriores.</p>
      {canActivate && <><label className="dashboard-confirmation"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /> Confirmo que el inventario inicial de esta sucursal está revisado.</label>
      <button type="button" className="submit-db-btn" style={{ marginTop: '0.75rem', width: 'fit-content' }} disabled={!confirmed || busy} onClick={activate}>Activar descuento al cobrar</button></>}
    </>}
  </div>
}
