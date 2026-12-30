import { describe, expect, it } from 'vitest'
import {
  parseCashierSaleDetailResponse,
  parseCashierSalesResponse,
  parseCashierClaimResponse,
  parseCashierReleaseClaimResponse,
  parseCashierConfirmResponse,
  parseCashierPaymentResultResponse,
} from './cashier-parser'

const SALE_ID = '52000000-0000-0000-0000-000000000001'
const ITEM_ID = '82000000-0000-0000-0000-000000000001'
const SECOND_ITEM_ID = '82000000-0000-0000-0000-000000000002'
const BRANCH_ID = '12000000-0000-0000-0000-000000000001'
const CASHIER_ID = '22000000-0000-0000-0000-000000000001'
const CLAIM_TOKEN = '83000000-0000-0000-0000-000000000001'
const IDEMPOTENCY_KEY = '73000000-0000-0000-0000-000000000001'
const PAYMENT_ID = '72000000-0000-0000-0000-000000000001'

function validSalesPayload(): Record<string, unknown> {
  return {
    schemaVersion: 1,
    items: [
      {
        id: SALE_ID,
        folio: 'V-001',
        createdAt: '2026-08-28T09:00:00Z',
        totalCents: 15000,
        itemCount: 2,
        status: 'SENT_TO_CASHIER',
        createdByLabel: 'Pedro Pérez',
        claimState: 'AVAILABLE',
        claimExpiresAt: null,
        serverTime: '2026-08-28T09:05:00Z',
      },
    ],
    page: {
      limit: 25,
      hasMore: true,
      nextCursor: {
        createdAt: '2026-08-28T09:00:00Z',
        id: SALE_ID,
      },
    },
  }
}

function validDetailPayload(): Record<string, unknown> {
  return {
    schemaVersion: 1,
    sale: {
      id: SALE_ID,
      folio: 'V-001',
      createdAt: '2026-08-28T09:00:00Z',
      totalCents: 15000,
      itemCount: 2,
      status: 'SENT_TO_CASHIER',
      createdByLabel: 'Pedro Pérez',
      claimState: 'AVAILABLE',
      claimExpiresAt: null,
      serverTime: '2026-08-28T09:05:00Z',
    },
    items: [
      {
        id: ITEM_ID,
        productName: 'Monstera Deliciosa',
        quantity: 1,
        unitPriceCents: 10000,
        lineTotalCents: 10000,
      },
      {
        id: SECOND_ITEM_ID,
        productName: 'Macetas de Barro',
        quantity: 2,
        unitPriceCents: 2500,
        lineTotalCents: 5000,
      },
    ],
  }
}

describe('parseCashierSalesResponse', () => {
  it('acepta un payload de ventas V1 completo y correcto', () => {
    const result = parseCashierSalesResponse(validSalesPayload())
    expect(result.schemaVersion).toBe(1)
    expect(result.items[0].folio).toBe('V-001')
    expect(result.page.limit).toBe(25)
    expect(result.page.hasMore).toBe(true)
    expect(result.page.nextCursor).toEqual({
      createdAt: '2026-08-28T09:00:00Z',
      id: SALE_ID,
    })
  })

  it('acepta campos nulos permitidos en la venta y paginación finalizada', () => {
    const payload = validSalesPayload()
    const sale = (payload.items as Record<string, unknown>[])[0]
    sale.createdByLabel = null
    sale.claimExpiresAt = '2026-08-28T09:10:00Z'
    ;(payload.page as Record<string, unknown>).hasMore = false
    ;(payload.page as Record<string, unknown>).nextCursor = null

    const result = parseCashierSalesResponse(payload)
    expect(result.items[0].createdByLabel).toBeNull()
    expect(result.items[0].claimExpiresAt).toBe('2026-08-28T09:10:00Z')
    expect(result.page.hasMore).toBe(false)
    expect(result.page.nextCursor).toBeNull()
  })

  it('rechaza una versión de esquema distinta a V1', () => {
    expect(() => parseCashierSalesResponse({ ...validSalesPayload(), schemaVersion: 2 })).toThrow()
  })

  it('rechaza claimState no permitido', () => {
    const payload = validSalesPayload()
    const sale = (payload.items as Record<string, unknown>[])[0]
    sale.claimState = 'CLAIMED_BY_EVERYONE'
    expect(() => parseCashierSalesResponse(payload)).toThrow()
  })

  it('rechaza límite de página inválido', () => {
    const payload = validSalesPayload()
    ;(payload.page as Record<string, unknown>).limit = 51
    expect(() => parseCashierSalesResponse(payload)).toThrow()
  })

  it('rechaza cursor inconsistente con hasMore', () => {
    const payload = validSalesPayload()
    ;(payload.page as Record<string, unknown>).nextCursor = null
    expect(() => parseCashierSalesResponse(payload)).toThrow()
  })

  it('rechaza venta con ID no UUID', () => {
    const payload = validSalesPayload()
    const sale = (payload.items as Record<string, unknown>[])[0]
    sale.id = 'no-es-uuid'
    expect(() => parseCashierSalesResponse(payload)).toThrow()
  })
})

describe('parseCashierSaleDetailResponse', () => {
  it('acepta un payload de detalle V1 completo y correcto', () => {
    const result = parseCashierSaleDetailResponse(validDetailPayload())
    expect(result.schemaVersion).toBe(1)
    expect(result.sale.id).toBe(SALE_ID)
    expect(result.items).toHaveLength(2)
    expect(result.items[0].productName).toBe('Monstera Deliciosa')
    expect(result.items[1].id).toBe(SECOND_ITEM_ID)
  })

  it('rechaza una versión de esquema distinta a 1', () => {
    expect(() => parseCashierSaleDetailResponse({ ...validDetailPayload(), schemaVersion: 2 })).toThrow()
  })

  it('rechaza si los ítems de venta no son un arreglo', () => {
    expect(() => parseCashierSaleDetailResponse({ ...validDetailPayload(), items: {} })).toThrow()
  })

  it('rechaza si un ítem de detalle no es un UUID', () => {
    const payload = validDetailPayload()
    const item = (payload.items as Record<string, unknown>[])[0]
    item.id = 'no-es-uuid-ni-entero'
    expect(() => parseCashierSaleDetailResponse(payload)).toThrow()
  })

  it('rechaza unit porque no forma parte del contrato histórico', () => {
    const payload = validDetailPayload()
    const item = (payload.items as Record<string, unknown>[])[0]
    item.unit = 'pieza'
    expect(() => parseCashierSaleDetailResponse(payload)).toThrow()
  })

  it('rechaza estado no cobrable y totales de línea incoherentes', () => {
    const statusPayload = validDetailPayload()
    ;(statusPayload.sale as Record<string, unknown>).status = 'PAID'
    expect(() => parseCashierSaleDetailResponse(statusPayload)).toThrow()

    const amountPayload = validDetailPayload()
    ;(amountPayload.items as Record<string, unknown>[])[0].lineTotalCents = 9999
    expect(() => parseCashierSaleDetailResponse(amountPayload)).toThrow()
  })

  it('rechaza si falta un campo obligatorio en el artículo de detalle', () => {
    const payload = validDetailPayload()
    const item = (payload.items as Record<string, unknown>[])[0]
    delete item.lineTotalCents
    expect(() => parseCashierSaleDetailResponse(payload)).toThrow()
  })
})

describe('parseCashierClaimResponse', () => {
  it('acepta una respuesta de reclamación correcta', () => {
    const payload = {
      sale_id: SALE_ID,
      branch_id: BRANCH_ID,
      cashier_id: CASHIER_ID,
      claim_token: CLAIM_TOKEN,
      created_at: '2026-08-28T09:00:00Z',
      expires_at: '2026-08-28T09:05:00Z',
      server_time: '2026-08-28T09:00:00Z',
      renewed: false,
    }
    const result = parseCashierClaimResponse(payload)
    expect(result.sale_id).toBe(SALE_ID)
    expect(result.renewed).toBe(false)
  })

  it('rechaza si falta algún campo obligatorio', () => {
    const payload = {
      sale_id: SALE_ID,
      claim_token: CLAIM_TOKEN,
    }
    expect(() => parseCashierClaimResponse(payload)).toThrow()
  })
})

describe('parseCashierReleaseClaimResponse', () => {
  it('acepta una respuesta de liberación correcta', () => {
    const payload = {
      sale_id: SALE_ID,
      claim_token: CLAIM_TOKEN,
      released_at: '2026-08-28T09:02:00Z',
      closed_reason: 'RELEASED',
    }
    const result = parseCashierReleaseClaimResponse(payload)
    expect(result.sale_id).toBe(SALE_ID)
    expect(result.closed_reason).toBe('RELEASED')
  })

  it('rechaza closed_reason inválido', () => {
    const payload = {
      sale_id: SALE_ID,
      claim_token: CLAIM_TOKEN,
      released_at: '2026-08-28T09:02:00Z',
      closed_reason: 'FORCED',
    }
    expect(() => parseCashierReleaseClaimResponse(payload)).toThrow()
  })
})

describe('parseCashierConfirmResponse', () => {
  it('acepta una respuesta de confirmación de pago correcta', () => {
    const payload = {
      idempotent_replay: false,
      sale: {
        id: SALE_ID,
        folio: 'V-001',
        branch_id: BRANCH_ID,
        status: 'PAID',
        total_cents: 15000,
      },
      payment: {
        id: PAYMENT_ID,
        sale_id: SALE_ID,
        cashier_id: CASHIER_ID,
        idempotency_key: IDEMPOTENCY_KEY,
        method: 'CASH',
        amount_due_cents: 15000,
        amount_received_cents: 20000,
        change_cents: 5000,
        reference: null,
        created_at: '2026-08-28T09:03:00Z',
      },
    }
    const result = parseCashierConfirmResponse(payload)
    expect(result.idempotent_replay).toBe(false)
    expect(result.payment.method).toBe('CASH')
    expect(result.payment.change_cents).toBe(5000)
  })
})

describe('parseCashierPaymentResultResponse', () => {
  it('acepta una respuesta SUCCEEDED de recuperación correcta', () => {
    const payload = {
      schemaVersion: 1,
      status: 'SUCCEEDED',
      sale: {
        id: SALE_ID,
        folio: 'V-001',
        createdAt: '2026-08-28T09:00:00Z',
        totalCents: 15000,
        createdByLabel: 'Ana Ventas',
      },
      items: [
        {
          id: ITEM_ID,
          productName: 'Aloe vera',
          quantity: 1,
          unitPriceCents: 15000,
          lineTotalCents: 15000,
        },
      ],
      branch: {
        name: 'Web Centro',
      },
      payment: {
        method: 'CASH',
        amountReceivedCents: 20000,
        changeCents: 5000,
        reference: null,
        createdAt: '2026-08-28T09:03:00Z',
      },
      serverTime: '2026-08-28T09:05:00Z',
    }
    const result = parseCashierPaymentResultResponse(payload)
    expect(result.status).toBe('SUCCEEDED')
    expect(result.sale?.createdByLabel).toBe('Ana Ventas')
    expect(result.items?.[0].productName).toBe('Aloe vera')
    expect(result.refunded).toBeUndefined()
    expect(parseCashierPaymentResultResponse({ ...payload, refunded: true }).refunded).toBe(true)
    expect(() => parseCashierPaymentResultResponse({ ...payload, refunded: 'false' })).toThrow()
  })

  it('acepta una respuesta NOT_FOUND de recuperación correcta', () => {
    const payload = {
      schemaVersion: 1,
      status: 'NOT_FOUND',
      serverTime: '2026-08-28T09:05:00Z',
    }
    const result = parseCashierPaymentResultResponse(payload)
    expect(result.status).toBe('NOT_FOUND')
    expect(result.sale).toBeUndefined()
    expect(() => parseCashierPaymentResultResponse({ ...payload, refunded: true })).toThrow()
  })

  it('rechaza una respuesta NOT_FOUND que contenga propiedades opcionales', () => {
    const payload = {
      schemaVersion: 1,
      status: 'NOT_FOUND',
      sale: {
        id: SALE_ID,
        folio: 'V-001',
        createdAt: '2026-08-28T09:00:00Z',
        totalCents: 15000,
        createdByLabel: 'Ana Ventas',
      },
      serverTime: '2026-08-28T09:05:00Z',
    }
    expect(() => parseCashierPaymentResultResponse(payload)).toThrow()
  })

  it('rechaza unit y reglas monetarias incoherentes en recuperación', () => {
    const payloadWithUnit: Record<string, unknown> = {
      ...validDetailPayload(),
      status: 'SUCCEEDED',
      branch: { name: 'Web Centro' },
      payment: {
        method: 'CASH', amountReceivedCents: 20000, changeCents: 5000,
        reference: null, createdAt: '2026-08-28T09:03:00Z',
      },
      serverTime: '2026-08-28T09:05:00Z',
    }
    payloadWithUnit.sale = {
      id: SALE_ID, folio: 'V-001', createdAt: '2026-08-28T09:00:00Z',
      totalCents: 15000, createdByLabel: 'Ana Ventas',
    }
    ;(payloadWithUnit.items as Record<string, unknown>[])[0].unit = 'pieza'
    expect(() => parseCashierPaymentResultResponse(payloadWithUnit)).toThrow()

    ;(payloadWithUnit.items as Record<string, unknown>[])[0].unit = undefined
    delete (payloadWithUnit.items as Record<string, unknown>[])[0].unit
    ;(payloadWithUnit.payment as Record<string, unknown>).changeCents = 4000
    expect(() => parseCashierPaymentResultResponse(payloadWithUnit)).toThrow()
  })
})
