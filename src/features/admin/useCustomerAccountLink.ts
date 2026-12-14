import { useEffect, useRef, useState } from 'react'
import { approveCustomerAccountLink, readCustomerAccountLink } from './admin-customers-service'
import type { CustomerAccountLink } from './admin-customers-types'

export function useCustomerAccountLink(id: string) {
  const [link, setLink] = useState<CustomerAccountLink | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [refresh, setRefresh] = useState(0)
  const mutation = useRef<AbortController | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    void readCustomerAccountLink(id, controller.signal)
      .then(result => { if (!controller.signal.aborted) setLink(result) })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'No se pudo consultar la cuenta.')
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => { controller.abort(); mutation.current?.abort() }
  }, [id, refresh])

  async function approve() {
    if (link?.status !== 'PENDING' || !link.email || mutation.current || error) return
    const controller = new AbortController()
    mutation.current = controller
    setBusy(true)
    try {
      await approveCustomerAccountLink(id, link.email, controller.signal)
      if (!controller.signal.aborted) setLink({ ...link, status: 'LINKED' })
    } catch (reason) {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'No se confirmó la vinculación.')
    } finally {
      mutation.current = null
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  function reload() {
    if (busy || loading) return
    setLoading(true)
    setLink(null)
    setError(null)
    setRefresh(value => value + 1)
  }

  return { link, loading, busy, error, approve, reload }
}
