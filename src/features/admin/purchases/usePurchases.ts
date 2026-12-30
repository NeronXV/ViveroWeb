import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  fetchSupplierPurchases, fetchSuppliers,
  PurchaseServiceError,
} from './purchases-service'
import type {
  PurchaseStatus,
  Supplier,
  SupplierPurchaseListItem,
} from './purchases-types'

export function usePurchases(active: boolean) {
  const [purchases, setPurchases] = useState<SupplierPurchaseListItem[]>([])
  const [statusFilter, setFilter] = useState<PurchaseStatus | 'ALL'>('ALL')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isBackendUnavailable, setIsBackendUnavailable] = useState(false)
  const [customSuppliers, setCustomSuppliers] = useState<Supplier[]>([])

  const [cursors, setCursors] = useState<string[]>([])
  const [nextId, setNextId] = useState<string | null>(null)
  const [revision, setRevision] = useState(0)
  const refresh = useCallback(() => setRevision(value => value + 1), [])
  const setStatusFilter = (filter: PurchaseStatus | 'ALL') => {
    setFilter(filter)
    setCursors([])
  }

  useEffect(() => {
    if (!active) return
    const controller = new AbortController()
    const { signal } = controller
    const afterId = cursors.at(-1)
    setNextId(null)

    setIsLoading(true)
    setError(null)
    setIsBackendUnavailable(false)

    const filter = statusFilter === 'ALL' ? null : statusFilter
    Promise.all([
      fetchSupplierPurchases({ status: filter, limit: 50, ...(afterId && { afterId }) }, signal),
      fetchSuppliers(signal),
    ]).then(([res, suppliers]) => {
      if (signal.aborted) return
      setCustomSuppliers(suppliers)
      setPurchases(res.items)
      setNextId(res.nextId)
    }).catch((err: unknown) => {
      if (signal.aborted) return
      if (err instanceof PurchaseServiceError) {
        setError(err.message)
        setIsBackendUnavailable(err.isBackendUnavailable)
      } else {
        setError('No se pudo cargar el historial de compras.')
      }
    }).finally(() => {
      if (!signal.aborted) setIsLoading(false)
    })
    return () => controller.abort()
  }, [active, statusFilter, cursors, revision])

  const addSupplier = useCallback((supplier: Supplier) => {
    setCustomSuppliers((prev) => {
      const exists = prev.some((s) => s.id === supplier.id || s.code === supplier.code)
      if (exists) {
        return prev.map((s) => (s.id === supplier.id || s.code === supplier.code ? supplier : s))
      }
      return [supplier, ...prev]
    })
  }, [])

  // Consolidate unique suppliers observed in purchases + dynamically added ones
  const knownSuppliers = useMemo(() => {
    const map = new Map<string, Supplier>()
    purchases.forEach((p) => {
      if (p.supplier?.id) map.set(p.supplier.id, p.supplier)
    })
    customSuppliers.forEach((s) => {
      map.set(s.id, s)
    })
    return Array.from(map.values())
  }, [purchases, customSuppliers])

  return {
    purchases,
    statusFilter,
    setStatusFilter,
    isLoading,
    error,
    isBackendUnavailable,
    knownSuppliers,
    addSupplier,
    page: cursors.length + 1,
    nextPage: nextId ? () => setCursors([...cursors, nextId]) : null,
    previousPage: cursors.length ? () => setCursors(cursors.slice(0, -1)) : null,
    refresh,
  }
}
