import { afterEach, expect, it, vi } from 'vitest'
import { backendHttp, BackendHttpError } from '../../lib/backend-http'
import { bindBackendSession } from '../auth/backend-runtime'
import { canResetStaff, issuePasswordResetCode } from './password-recovery-service'

vi.mock('../../lib/backend-http', async original => ({ ...await original<typeof import('../../lib/backend-http')>(), backendHttp: vi.fn() }))
let unbind: (() => void) | undefined
const bind = (id = 1, token = 'a'.repeat(43)) => {
  unbind?.()
  unbind = bindBackendSession(() => ({ session: { userId: id, accessToken: token, expiresAt: Date.now() + 60000 }, accessStatus: 'ready', context: { user: { id } } }) as never)
}
afterEach(() => { unbind?.(); vi.resetAllMocks() })
const response = { schema_version: 1, code: 'ABCDEFGHJKMN', expires_in: 300, expires_at: '2026-10-22T23:00:00.000000Z' }
it('keeps UI hierarchy consistent with the server', () => {
  const worker = { id: '2', isActive: true, role: { name: 'SALES' } }
  expect(canResetStaff('1', 'ADMIN', worker)).toBe(true)
  for (const target of [{ ...worker, id: '1' }, { ...worker, isActive: false }, { ...worker, role: { name: 'OWNER' } }, { ...worker, role: { name: 'ADMIN' } }]) expect(canResetStaff('1', 'ADMIN', target)).toBe(false)
  expect(canResetStaff('1', 'OWNER', { ...worker, role: { name: 'ADMIN' } })).toBe(true)
})
it('posts only current administrator password and attestation; never sets a worker password', async () => {
  bind(); vi.mocked(backendHttp).mockResolvedValue(response)
  const signal = new AbortController().signal
  expect(await issuePasswordResetCode('2', '  Synthetic admin phrase  ', signal)).toEqual({ code: response.code, expiresAt: response.expires_at })
  expect(backendHttp).toHaveBeenCalledExactlyOnceWith('admin/staff/2/password-reset-code', 'POST', { current_password: '  Synthetic admin phrase  ', identity_confirmed: true }, signal)
})
it('discards codes if identity or session changes while awaiting the request', async () => {
  bind(); vi.mocked(backendHttp).mockImplementation(async () => { bind(3); return response })
  await expect(issuePasswordResetCode('2', 'synthetic', new AbortController().signal)).rejects.toThrow('sesión cambió')
  expect(backendHttp).toHaveBeenCalledTimes(1)
})
it('rejects malformed secret responses and never exposes arbitrary server details or retries', async () => {
  bind()
  for (const data of [{ ...response, code: 'short' }, { ...response, expires_in: 3600 }, { ...response, extra: 'private' }]) {
    vi.mocked(backendHttp).mockResolvedValue(data)
    await expect(issuePasswordResetCode('2', 'synthetic', new AbortController().signal)).rejects.toThrow('incompatible')
  }
  vi.mocked(backendHttp).mockRejectedValue(new BackendHttpError(500, 'private-detail'))
  await expect(issuePasswordResetCode('2', 'synthetic', new AbortController().signal)).rejects.not.toThrow('private-detail')
  expect(backendHttp).toHaveBeenCalledTimes(4)
})
