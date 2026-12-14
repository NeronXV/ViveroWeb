import { useEffect, useRef } from 'react'
import { useCustomerAccountLink } from './useCustomerAccountLink'
import './password-recovery.css'

export function CustomerAccountLinkDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { link, loading, busy, error, approve, reload } = useCustomerAccountLink(id)

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => { element?.close() }
  }, [])

  return (
    <dialog ref={dialog} className="recovery-dialog" aria-labelledby="customer-account-link-title"
      onCancel={event => { event.preventDefault(); if (!busy) onClose() }}>
      <h2 id="customer-account-link-title">Cuenta de la app</h2>
      <div aria-busy={loading || busy}>
        {loading && <p role="status">Consultando la ficha…</p>}
        {link && <p><strong>{link.fullName} · Cliente #{id}</strong>{link.email && <><br />{link.email}</>}</p>}
        {error && <p role="alert" className="auth-error">{error}</p>}
        {link?.status === 'NONE' && <p role="status">
          {link.email
            ? 'El cliente debe verificar este correo en la app antes de que puedas aprobar la vinculación.'
            : 'Agrega el correo a la ficha antes de que el cliente se registre en la app.'}
        </p>}
        {link?.status === 'UNAVAILABLE' && <p role="status">Hay una vinculación previa que requiere revisión.</p>}
        {link?.status === 'LINKED' && <p role="status">Cuenta vinculada. El cliente puede consultar sus puntos y abrir su tarjeta.</p>}
        {link?.status === 'PENDING' && !error && (
          <form className="auth-form" onSubmit={event => {
            event.preventDefault()
            if (new FormData(event.currentTarget).get('confirmed') === 'on') void approve()
          }}>
            <p>El correo ya fue verificado. Al aprobar, la cuenta tendrá acceso al saldo y al historial de esta ficha.</p>
            <label className="recovery-confirm">
              <input name="confirmed" type="checkbox" required disabled={busy} />
              Confirmé con el cliente que esta ficha le pertenece.
            </label>
            <button className="submit-db-btn" disabled={busy}>{busy ? 'Vinculando…' : 'Aprobar vinculación'}</button>
          </form>
        )}
        {(error || link?.status === 'NONE') && (
          <button type="button" className="retry-btn-secondary" onClick={reload}>Actualizar estado</button>
        )}
      </div>
      <button type="button" className="secondary-auth-btn" onClick={onClose} disabled={busy}>Cerrar</button>
    </dialog>
  )
}
