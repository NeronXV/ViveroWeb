import { backendHttp, BackendHttpError, object } from '../../lib/backend-http'
import { backendId, requireBackendAccess } from '../auth/backend-runtime'

export function canResetStaff(actorId: string | null, actorRole: string | null, target: { id: string; isActive: boolean; role: { name: string } | null }) {
  return target.isActive && actorId !== target.id && ['ADMIN', 'OWNER'].includes(actorRole ?? '') &&
    target.role?.name !== 'OWNER' && (target.role?.name !== 'ADMIN' || actorRole === 'OWNER')
}
export async function issuePasswordResetCode(userId: string, password: string, signal: AbortSignal) {
  const identity = requireBackendAccess()
  let result: Record<string, unknown>
  try {
    result = object(await backendHttp(`admin/staff/${backendId(userId)}/password-reset-code`, 'POST', {
      current_password: password, identity_confirmed: true,
    }, signal))
  } catch (error) {
    if (signal.aborted) throw error
    if (error instanceof BackendHttpError) {
      if (error.status === 429) throw new Error('Se alcanzó el límite de solicitudes. Espera 15 minutos antes de generar otro código.')
      if (error.code === 'CURRENT_PASSWORD_INCORRECT') throw new Error('Tu contraseña no es correcta.')
      if (error.status === 401 || error.status === 403) throw new Error('La sesión o los permisos no permiten restablecer esta cuenta.')
      if (error.code === 'RECOVERY_UNAVAILABLE') throw new Error('La recuperación presencial aún no está configurada en este entorno.')
    }
    throw new Error('No se confirmó la generación. Un código anterior podría haber sido reemplazado. Genera otro para continuar; no se reintenta automáticamente.')
  }
  const current = requireBackendAccess()
  if (signal.aborted || current.token !== identity.token || current.context.user.id !== identity.context.user.id) throw new Error('La sesión cambió. Vuelve a abrir la recuperación.')
  if (Object.keys(result).sort().join(',') !== 'code,expires_at,expires_in,schema_version' || result.schema_version !== 1 ||
    typeof result.code !== 'string' || !/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{12}$/.test(result.code) ||
    result.expires_in !== 300 || typeof result.expires_at !== 'string' || !Number.isFinite(Date.parse(result.expires_at))) throw new Error('El servicio devolvió una respuesta incompatible. Genera otro código para continuar.')
  return { code: result.code, expiresAt: result.expires_at }
}
