import type {
  CashierClaimResponse,
  CashierClaimState,
  CashierConfirmResponse,
  CashierCursor,
  CashierPageInfo,
  CashierPaymentMethod,
  CashierPaymentResultResponse,
  CashierReleaseClaimResponse,
  CashierSale,
  CashierSaleDetailItem,
  CashierSaleDetailResponse,
  CashierSalesResponse,
} from './cashier-types'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const CLAIM_STATES: CashierClaimState[] = ['AVAILABLE', 'CLAIMED_BY_ME', 'CLAIMED_BY_OTHER']
const PAYMENT_METHODS: CashierPaymentMethod[] = ['CASH', 'CARD', 'TRANSFER']
const TIMESTAMP_WITH_ZONE_PATTERN = /(?:Z|[+-][0-9]{2}:[0-9]{2})$/

export class CashierValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CashierValidationError'
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function hasExactKeys(value: Record<string, unknown>, expected: readonly string[]): boolean {
  const actual = Object.keys(value).sort()
  const sortedExpected = [...expected].sort()
  return actual.length === sortedExpected.length && actual.every((key, index) => key === sortedExpected[index])
}

function readString(value: unknown, field: string, allowEmpty = false): string {
  if (typeof value !== 'string' || (!allowEmpty && value.length === 0)) {
    throw new CashierValidationError(`El campo ${field} no es válido.`)
  }
  return value
}

function readNullableString(value: unknown, field: string): string | null {
  return value === null ? null : readString(value, field, true)
}

function readTimestamp(value: unknown, field: string): string {
  const timestamp = readString(value, field)
  if (!TIMESTAMP_WITH_ZONE_PATTERN.test(timestamp) || Number.isNaN(Date.parse(timestamp))) {
    throw new CashierValidationError(`El campo ${field} no es una fecha con zona horaria válida.`)
  }
  return timestamp
}

function readNullableTimestamp(value: unknown, field: string): string | null {
  return value === null ? null : readTimestamp(value, field)
}

function readUuid(value: unknown, field: string): string {
  const uuid = readString(value, field)
  const secret = /claim_token$|idempotency_key$/.test(field)
  const integerId = !secret && /^[1-9][0-9]*$/.test(uuid) && Number(uuid) <= 4294967295
  if (!UUID_PATTERN.test(uuid) && !integerId && !(secret && /^[a-f0-9]{64}$/.test(uuid))) {
    throw new CashierValidationError(`El campo ${field} no es un UUID válido.`)
  }
  return uuid
}

function readSafeInteger(value: unknown, field: string, min = 0): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min) {
    throw new CashierValidationError(`El campo ${field} debe ser un entero válido mayor o igual a ${min}.`)
  }
  return value
}

function readClaimState(value: unknown, field: string): CashierClaimState {
  if (typeof value !== 'string' || !CLAIM_STATES.includes(value as CashierClaimState)) {
    throw new CashierValidationError(`El campo ${field} tiene un estado de reclamación no válido.`)
  }
  return value as CashierClaimState
}

function readPaymentMethod(value: unknown, field: string): CashierPaymentMethod {
  if (typeof value !== 'string' || !PAYMENT_METHODS.includes(value as CashierPaymentMethod)) {
    throw new CashierValidationError(`El campo ${field} tiene un método de pago no válido.`)
  }
  return value as CashierPaymentMethod
}

function readSale(value: unknown, indexOrLabel: number | string): CashierSale {
  const label = typeof indexOrLabel === 'number' ? `items[${indexOrLabel}]` : indexOrLabel
  const expectedKeys = [
    'id',
    'folio',
    'createdAt',
    'totalCents',
    'itemCount',
    'status',
    'createdByLabel',
    'claimState',
    'claimExpiresAt',
    'serverTime',
  ]

  if (isRecord(value) && Object.hasOwn(value, 'origin')) expectedKeys.push('origin')
  if (!isRecord(value) || !hasExactKeys(value, expectedKeys)) {
    throw new CashierValidationError(`La venta ${label} no tiene la estructura esperada.`)
  }

  return {
    ...(value.origin === undefined ? {} : value.origin === 'WEB_ORDER' || value.origin === 'DIRECT_SALE'
      ? { origin: value.origin } : (() => { throw new CashierValidationError('El origen de la venta no es válido.') })()),
    id: readUuid(value.id, `${label}.id`),
    folio: readString(value.folio, `${label}.folio`),
    createdAt: readTimestamp(value.createdAt, `${label}.createdAt`),
    totalCents: readSafeInteger(value.totalCents, `${label}.totalCents`),
    itemCount: readSafeInteger(value.itemCount, `${label}.itemCount`),
    status: value.status === 'SENT_TO_CASHIER'
      ? value.status
      : (() => { throw new CashierValidationError(`El campo ${label}.status no es cobrable.`) })(),
    createdByLabel: readNullableString(value.createdByLabel, `${label}.createdByLabel`),
    claimState: readClaimState(value.claimState, `${label}.claimState`),
    claimExpiresAt: readNullableTimestamp(value.claimExpiresAt, `${label}.claimExpiresAt`),
    serverTime: readTimestamp(value.serverTime, `${label}.serverTime`),
  }
}

function readCursor(value: unknown, field: string): CashierCursor | null {
  if (value === null) return null
  if (!isRecord(value) || !hasExactKeys(value, ['createdAt', 'id'])) {
    throw new CashierValidationError(`El cursor ${field} no tiene la estructura esperada.`)
  }
  return {
    createdAt: readTimestamp(value.createdAt, `${field}.createdAt`),
    id: readUuid(value.id, `${field}.id`),
  }
}

function readPageInfo(value: unknown, field: string): CashierPageInfo {
  if (!isRecord(value) || !hasExactKeys(value, ['limit', 'hasMore', 'nextCursor'])) {
    throw new CashierValidationError(`La página ${field} no tiene la estructura esperada.`)
  }

  const limit = readSafeInteger(value.limit, `${field}.limit`, 1)
  if (limit > 50) {
    throw new CashierValidationError(`El límite de página ${field}.limit excede el máximo permitido (50).`)
  }

  const hasMore = value.hasMore
  if (typeof hasMore !== 'boolean') {
    throw new CashierValidationError(`El indicador ${field}.hasMore debe ser booleano.`)
  }

  const nextCursor = readCursor(value.nextCursor, `${field}.nextCursor`)

  if (hasMore !== (nextCursor !== null)) {
    throw new CashierValidationError(`El cursor y el indicador de paginación de ${field} son inconsistentes.`)
  }

  return {
    limit,
    hasMore,
    nextCursor,
  }
}

export function parseCashierSalesResponse(value: unknown): CashierSalesResponse {
  if (!isRecord(value) || !hasExactKeys(value, ['schemaVersion', 'items', 'page'])) {
    throw new CashierValidationError('La respuesta de ventas de caja no tiene la estructura esperada.')
  }

  if (value.schemaVersion !== 1) {
    throw new CashierValidationError('La versión del esquema de la respuesta no es compatible.')
  }

  if (!Array.isArray(value.items)) {
    throw new CashierValidationError('La colección de ventas no es válida.')
  }

  const items = value.items.map((item, index) => readSale(item, index))
  const page = readPageInfo(value.page, 'page')

  return {
    schemaVersion: 1,
    items,
    page,
  }
}

function readDetailItem(value: unknown, index: number): CashierSaleDetailItem {
  const label = `items[${index}]`
  const expectedKeys = ['id', 'productName', 'quantity', 'unitPriceCents', 'lineTotalCents']

  if (!isRecord(value) || !hasExactKeys(value, expectedKeys)) {
    throw new CashierValidationError(`El artículo ${label} no tiene la estructura esperada.`)
  }

  const quantity = readSafeInteger(value.quantity, `${label}.quantity`, 1)
  const unitPriceCents = readSafeInteger(value.unitPriceCents, `${label}.unitPriceCents`)
  const lineTotalCents = readSafeInteger(value.lineTotalCents, `${label}.lineTotalCents`)
  if (!Number.isSafeInteger(quantity * unitPriceCents) || lineTotalCents !== quantity * unitPriceCents) {
    throw new CashierValidationError(`El total del artículo ${label} no coincide con cantidad por precio.`)
  }

  return {
    id: readUuid(value.id, `${label}.id`),
    productName: readString(value.productName, `${label}.productName`),
    quantity,
    unitPriceCents,
    lineTotalCents,
  }
}

export function parseCashierSaleDetailResponse(value: unknown): CashierSaleDetailResponse {
  if (!isRecord(value) || !hasExactKeys(value, ['schemaVersion', 'sale', 'items'])) {
    throw new CashierValidationError('El detalle de la venta no tiene la estructura esperada.')
  }

  if (value.schemaVersion !== 1) {
    throw new CashierValidationError('La versión del esquema de detalle no es compatible.')
  }

  const sale = readSale(value.sale, 'sale')

  if (!Array.isArray(value.items)) {
    throw new CashierValidationError('Los artículos de la venta no tienen un formato válido.')
  }

  const items = value.items.map((item, index) => readDetailItem(item, index))

  if (sale.itemCount !== items.length) {
    throw new CashierValidationError('La cantidad de artículos no coincide con el detalle recibido.')
  }

  return {
    schemaVersion: 1,
    sale,
    items,
  }
}

// Nuevos parsers para la fase de cobro real e idempotencia
export function parseCashierClaimResponse(value: unknown): CashierClaimResponse {
  const expectedKeys = [
    'sale_id',
    'branch_id',
    'cashier_id',
    'claim_token',
    'created_at',
    'expires_at',
    'server_time',
    'renewed',
  ]

  if (!isRecord(value) || !hasExactKeys(value, expectedKeys)) {
    throw new CashierValidationError('La respuesta de reclamación de venta no tiene el formato esperado.')
  }

  if (typeof value.renewed !== 'boolean') {
    throw new CashierValidationError('El campo renewed de la reclamación debe ser booleano.')
  }

  return {
    sale_id: readUuid(value.sale_id, 'sale_id'),
    branch_id: readUuid(value.branch_id, 'branch_id'),
    cashier_id: readUuid(value.cashier_id, 'cashier_id'),
    claim_token: readUuid(value.claim_token, 'claim_token'),
    created_at: readTimestamp(value.created_at, 'created_at'),
    expires_at: readTimestamp(value.expires_at, 'expires_at'),
    server_time: readTimestamp(value.server_time, 'server_time'),
    renewed: value.renewed,
  }
}

export function parseCashierReleaseClaimResponse(value: unknown): CashierReleaseClaimResponse {
  const expectedKeys = ['sale_id', 'claim_token', 'released_at', 'closed_reason']

  if (!isRecord(value) || !hasExactKeys(value, expectedKeys)) {
    throw new CashierValidationError('La respuesta de liberación de reclamación no tiene el formato esperado.')
  }

  const closedReason = value.closed_reason
  if (closedReason !== 'EXPIRED' && closedReason !== 'RELEASED') {
    throw new CashierValidationError('El motivo de cierre (closed_reason) no es válido.')
  }

  return {
    sale_id: readUuid(value.sale_id, 'sale_id'),
    claim_token: readUuid(value.claim_token, 'claim_token'),
    released_at: readTimestamp(value.released_at, 'released_at'),
    closed_reason: closedReason,
  }
}

export function parseCashierConfirmResponse(value: unknown): CashierConfirmResponse {
  const expectedKeys = ['idempotent_replay', 'sale', 'payment']

  if (!isRecord(value) || !hasExactKeys(value, expectedKeys)) {
    throw new CashierValidationError('La respuesta de confirmación de pago no tiene el formato esperado.')
  }

  if (typeof value.idempotent_replay !== 'boolean') {
    throw new CashierValidationError('El campo idempotent_replay debe ser booleano.')
  }

  const sale = value.sale
  const expectedSaleKeys = ['id', 'folio', 'branch_id', 'status', 'total_cents']
  if (!isRecord(sale) || !hasExactKeys(sale, expectedSaleKeys)) {
    throw new CashierValidationError('La sección de venta en confirmación no es válida.')
  }

  const parsedSale = {
    id: readUuid(sale.id, 'sale.id'),
    folio: readString(sale.folio, 'sale.folio'),
    branch_id: readUuid(sale.branch_id, 'sale.branch_id'),
    status: sale.status === 'PAID'
      ? sale.status
      : (() => { throw new CashierValidationError('La venta confirmada no tiene estado PAID.') })(),
    total_cents: readSafeInteger(sale.total_cents, 'sale.total_cents'),
  }

  const payment = value.payment
  const expectedPaymentKeys = [
    'id',
    'sale_id',
    'cashier_id',
    'idempotency_key',
    'method',
    'amount_due_cents',
    'amount_received_cents',
    'change_cents',
    'reference',
    'created_at',
  ]
  if (!isRecord(payment) || !hasExactKeys(payment, expectedPaymentKeys)) {
    throw new CashierValidationError('La sección de pago en confirmación no es válida.')
  }

  const parsedPayment = {
    id: readUuid(payment.id, 'payment.id'),
    sale_id: readUuid(payment.sale_id, 'payment.sale_id'),
    cashier_id: readUuid(payment.cashier_id, 'payment.cashier_id'),
    idempotency_key: readUuid(payment.idempotency_key, 'payment.idempotency_key'),
    method: readPaymentMethod(payment.method, 'payment.method'),
    amount_due_cents: readSafeInteger(payment.amount_due_cents, 'payment.amount_due_cents'),
    amount_received_cents: readSafeInteger(payment.amount_received_cents, 'payment.amount_received_cents'),
    change_cents: readSafeInteger(payment.change_cents, 'payment.change_cents'),
    reference: readNullableString(payment.reference, 'payment.reference'),
    created_at: readTimestamp(payment.created_at, 'payment.created_at'),
  }

  if (parsedPayment.sale_id !== parsedSale.id || parsedPayment.amount_due_cents !== parsedSale.total_cents) {
    throw new CashierValidationError('La confirmación contiene una venta o importe incoherente.')
  }
  if (parsedPayment.change_cents !== parsedPayment.amount_received_cents - parsedPayment.amount_due_cents) {
    throw new CashierValidationError('El cambio de la confirmación no coincide con sus importes.')
  }
  if (parsedPayment.method === 'CASH' && parsedPayment.reference !== null) {
    throw new CashierValidationError('Una confirmación CASH no debe contener referencia.')
  }
  if (parsedPayment.method !== 'CASH' && (
    parsedPayment.amount_received_cents !== parsedPayment.amount_due_cents || parsedPayment.change_cents !== 0
  )) {
    throw new CashierValidationError('Una confirmación no efectiva debe usar el total autoritativo sin cambio.')
  }

  return {
    idempotent_replay: value.idempotent_replay,
    sale: parsedSale,
    payment: parsedPayment,
  }
}

export function parseCashierPaymentResultResponse(value: unknown): CashierPaymentResultResponse {
  const expectedKeys = ['schemaVersion', 'status', 'serverTime']
  const optionalKeys = ['sale', 'items', 'branch', 'payment', 'refunded']

  if (!isRecord(value)) {
    throw new CashierValidationError('La respuesta de recuperación no es un objeto válido.')
  }

  // Verificar que contenga al menos las llaves obligatorias
  expectedKeys.forEach((key) => {
    if (!(key in value)) {
      throw new CashierValidationError(`La respuesta de recuperación no contiene el campo obligatorio ${key}.`)
    }
  })

  // Validar que no contenga llaves desconocidas
  const actualKeys = Object.keys(value)
  const allowedKeys = [...expectedKeys, ...optionalKeys]
  actualKeys.forEach((key) => {
    if (!allowedKeys.includes(key)) {
      throw new CashierValidationError(`La respuesta de recuperación contiene una llave desconocida: ${key}.`)
    }
  })

  if (value.schemaVersion !== 1) {
    throw new CashierValidationError('La versión del esquema de recuperación no es compatible.')
  }

  const status = value.status
  if (status !== 'SUCCEEDED' && status !== 'NOT_FOUND') {
    throw new CashierValidationError('El estado de la recuperación debe ser SUCCEEDED o NOT_FOUND.')
  }

  const serverTime = readTimestamp(value.serverTime, 'serverTime')

  if (status === 'NOT_FOUND') {
    // Si no se encuentra, no debe tener las propiedades opcionales pobladas
    optionalKeys.forEach((key) => {
      if (key in value && value[key] !== undefined) {
        throw new CashierValidationError(`Una respuesta NOT_FOUND no debe incluir la sección: ${key}.`)
      }
    })

    return {
      schemaVersion: 1,
      status: 'NOT_FOUND',
      serverTime,
    }
  }

  // Parsear campos para SUCCEEDED
  if (!('sale' in value) || !('items' in value) || !('branch' in value) || !('payment' in value)) {
    throw new CashierValidationError('Una respuesta SUCCEEDED debe contener sale, items, branch y payment.')
  }

  if ('refunded' in value && typeof value.refunded !== 'boolean') {
    throw new CashierValidationError('El estado de devolución del comprobante no es válido.')
  }
  const sale = value.sale
  const expectedSaleKeys = ['id', 'folio', 'createdAt', 'totalCents', 'createdByLabel']
  if (!isRecord(sale) || !hasExactKeys(sale, expectedSaleKeys)) {
    throw new CashierValidationError('La sección de venta (sale) en recuperación no es válida.')
  }
  const parsedSale = {
    id: readUuid(sale.id, 'sale.id'),
    folio: readString(sale.folio, 'sale.folio'),
    createdAt: readTimestamp(sale.createdAt, 'sale.createdAt'),
    totalCents: readSafeInteger(sale.totalCents, 'sale.totalCents'),
    createdByLabel: readNullableString(sale.createdByLabel, 'sale.createdByLabel'),
  }

  if (!Array.isArray(value.items)) {
    throw new CashierValidationError('Los artículos (items) en recuperación deben ser un arreglo.')
  }
  const items = value.items.map((item, index) => readDetailItem(item, index))

  const branch = value.branch
  if (!isRecord(branch) || !hasExactKeys(branch, ['name'])) {
    throw new CashierValidationError('La sección de sucursal (branch) en recuperación no es válida.')
  }
  const parsedBranch = {
    name: readString(branch.name, 'branch.name'),
  }

  const payment = value.payment
  const expectedPaymentKeys = ['method', 'amountReceivedCents', 'changeCents', 'reference', 'createdAt']
  if (!isRecord(payment) || !hasExactKeys(payment, expectedPaymentKeys)) {
    throw new CashierValidationError('La sección de pago (payment) en recuperación no es válida.')
  }

  const parsedPayment = {
    method: readPaymentMethod(payment.method, 'payment.method'),
    amountReceivedCents: payment.amountReceivedCents === null ? null : readSafeInteger(payment.amountReceivedCents, 'payment.amountReceivedCents'),
    changeCents: payment.changeCents === null ? null : readSafeInteger(payment.changeCents, 'payment.changeCents'),
    reference: readNullableString(payment.reference, 'payment.reference'),
    createdAt: readTimestamp(payment.createdAt, 'payment.createdAt'),
  }

  if (parsedPayment.method === 'CASH') {
    if (parsedPayment.amountReceivedCents === null || parsedPayment.changeCents === null || parsedPayment.reference !== null) {
      throw new CashierValidationError('El resultado CASH no contiene importes canónicos coherentes.')
    }
    if (parsedPayment.amountReceivedCents - parsedSale.totalCents !== parsedPayment.changeCents) {
      throw new CashierValidationError('El cambio recuperado no coincide con el total de la venta.')
    }
  } else if (parsedPayment.amountReceivedCents !== null || parsedPayment.changeCents !== null) {
    throw new CashierValidationError('Un resultado no efectivo no debe exponer importes de efectivo.')
  }
  if (parsedPayment.method === 'TRANSFER' && !parsedPayment.reference) {
    throw new CashierValidationError('Una transferencia recuperada debe contener referencia.')
  }

  return {
    schemaVersion: 1,
    status: 'SUCCEEDED',
    sale: parsedSale,
    items,
    branch: parsedBranch,
    payment: parsedPayment,
    ...(typeof value.refunded === 'boolean' && { refunded: value.refunded }),
    serverTime,
  }
}
