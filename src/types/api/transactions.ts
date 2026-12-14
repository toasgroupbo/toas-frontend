export interface SpreadsheetItem {
  mail: string
  amount: string
  titularName: string
  accountNumber: string
}

export interface ProcessRequest {
  spreadsheet: SpreadsheetItem[]
}

/**
 * Estados de un pago a dueño.
 *
 * `PENDING`: se pidió al banco y no contestó. `PROCESSED`: el lote se creó pero no se autorizó.
 */
export type TransactionStatus = 'PENDING' | 'PROCESSED' | 'AUTHORIZED' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED'

/** Códigos de error que devuelve el pago a dueños. */
export type PaymentErrorCode = 'PAYMENT_IN_PROGRESS' | 'PAYMENT_AUTHORIZATION_FAILED' | 'PAYMENT_RESULT_UNKNOWN'

export interface PaymentErrorData {
  statusCode?: number
  error?: PaymentErrorCode | string
  message?: string | string[]
  transactionId?: number
  transactionStatus?: TransactionStatus
}

export interface DiscardTransactionRequest {
  transactionId: number | string

  /** Contraseña de quien descarta. Además necesita el 2FA activo. */
  currentPassword: string

  /** Motivo, obligatorio, hasta 500 caracteres. Queda guardado en la transacción. */
  reason: string
}

export interface DiscardTransactionResponse {
  message: string
  transactionId: number
  previousStatus: TransactionStatus

  /** true si el viaje figuraba pagado con esta transacción y vuelve a figurar no pagado. */
  travelReleased: boolean
  discardedAt: string
}

export interface ProcessTransactionResponse {
  id: number
  transactionId: string
  status: TransactionStatus
  processRequest: ProcessRequest
  createdAt: string
  updatedAt: string
}

export interface BatchDetailResponse {
  operationId: string
  status: string
  createdAt: string
  completedAt: string
  totalOperations: number
  successfulOperations: number
  failedOperations: number
  userActions?: Array<{
    userId: string
    action: string
    timestamp: string
  }>
}

export interface AuthorizeTransactionResponse {
  id: number
  transactionId: string
  status: TransactionStatus
  createdAt: string
  updatedAt: string
}

export interface VerifyTransactionResponse {
  id: number
  transactionId: string
  status: TransactionStatus
  batchDetailResponse: BatchDetailResponse
  createdAt: string
  updatedAt: string
}
