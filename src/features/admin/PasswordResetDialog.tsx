import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useAuth } from '../auth/useAuth'
import type { AdminStaffMember } from './admin-types'
import { issuePasswordResetCode } from './password-recovery-service'
import './password-recovery.css'

export function PasswordResetDialog({ staff, onClose }: { staff: AdminStaffMember; onClose: () => void }) {
  const { accessContext, accessStatus } = useAuth()
  const actor = useRef(accessContext?.userId)
  const dialog = useRef<HTMLDialogElement>(null), pending = useRef<AbortController | null>(null)
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  const [issued, setIssued] = useState<{ code: string; deadline: number } | null>(null)
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    const hide = () => { if (document.visibilityState === 'hidden') onClose() }
    document.addEventListener('visibilitychange', hide)
    return () => { pending.current?.abort(); element?.close(); document.removeEventListener('visibilitychange', hide) }
  }, [onClose])
  useEffect(() => {
    if (accessContext?.userId !== actor.current || accessStatus !== 'ready') onClose()
  }, [accessContext?.userId, accessStatus, onClose])
  useEffect(() => {
    if (!issued) return
    const tick = () => {
      const left = Math.max(0, Math.ceil((issued.deadline - Date.now()) / 1000))
      setSeconds(left)
      if (!left) { setIssued(null); setError('El código venció. Si el trabajador no terminó, genera otro.') }
    }
    tick()
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [issued])
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (pending.current || busy || issued) return
    const form = event.currentTarget, values = new FormData(form)
    if (values.get('confirmed') !== 'on') return
    const password = String(values.get('password') ?? '')
    const controller = new AbortController(), started = Date.now()
    pending.current = controller; setBusy(true); setError(''); form.reset()
    try {
      const result = await issuePasswordResetCode(staff.id, password, controller.signal)
      if (!controller.signal.aborted) setIssued({ code: result.code, deadline: started + 300000 })
    } catch (reason) {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'No se confirmó la generación.')
    } finally { if (!controller.signal.aborted) { pending.current = null; setBusy(false) } }
  }
  return <dialog ref={dialog} className="recovery-dialog" aria-labelledby="reset-title" onCancel={event => { event.preventDefault(); if (!busy) onClose() }}>
    <p className="eyebrow">Recuperación presencial</p>
    <h2 id="reset-title">Restablecer contraseña</h2>
    <p><strong>{staff.fullName}</strong><br />{staff.role?.displayName ?? 'Sin rol'} · {staff.branch?.name ?? 'Sin sucursal'}</p>
    {issued ? <div>
      <p role="status" aria-live="polite">Entrega este código personalmente al trabajador. Se muestra una sola vez.</p>
      <output className="recovery-code" aria-label="Código temporal">{issued.code.match(/.{4}/g)?.join(' – ')}</output>
      <p aria-live="off">Vence en <time>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</time>. No cierres este diálogo hasta entregarlo.</p>
      <p>En ViveroApp: ¿Olvidaste tu contraseña? → correo, código y nueva contraseña.</p>
    </div> : <form className="auth-form" onSubmit={submit} aria-busy={busy}>
      <p>La contraseña actual seguirá funcionando hasta que el trabajador complete el cambio. Un código nuevo reemplaza al anterior.</p>
      <label className="recovery-confirm"><input name="confirmed" type="checkbox" required disabled={busy} />Confirmé presencialmente la identidad de {staff.fullName}.</label>
      <label>Tu contraseña de administrador<input name="password" type="password" autoComplete="current-password" maxLength={256} required disabled={busy} /></label>
      <button className="submit-db-btn" disabled={busy}>{busy ? 'Generando…' : 'Generar código temporal'}</button>
    </form>}
    {error && <p role="alert" className="auth-error">{error}</p>}
    <button type="button" className="secondary-auth-btn" disabled={busy} onClick={onClose}>{issued ? 'Código entregado · Cerrar' : 'Cancelar'}</button>
  </dialog>
}
