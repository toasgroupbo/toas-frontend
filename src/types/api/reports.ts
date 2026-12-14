/**
 * GET /api/reports/finance — totales para corroborar datos bancarios.
 *
 * `pending_deposits` es lo que falta depositar a las empresas (viajes cerrados sin pagar).
 */
export interface FinanceReport {
  pending_deposits: string

  /** Ventas de viajes activos que ya entraron a la cuenta (sin el efectivo). */
  pending_sales: string

  /** Saldo vigente de todos los clientes. No le afectan las fechas. */
  customers_balance: string

  /** Total comisión app de las salidas cerradas. */
  total_commission_app: string

  /** Suma de los cuatro anteriores. */
  total_available: string

  /** Hora del servidor (UTC, ISO). */
  generatedAt: string
}

export interface FinanceReportFilters {
  startDate?: string
  endDate?: string
}

/** Fila del reporte de ventas por cajero (una por cajero + ruta). */
export interface SalesByCashierRow {
  cashierId: number
  cashierName: string
  originPlaceId: number | null
  originPlace: string | null
  destinationPlaceId: number | null
  destinationPlace: string | null
  qr_seats: number
  qr_amount: string
  cash_seats: number
  cash_amount: string
  total_seats: number
  total_amount: string
}

/**
 * Filtros del reporte de ventas por cajero.
 *
 * `companyId` solo lo manda el super admin; el admin de empresa usa la suya.
 */
export interface SalesByCashierFilters {
  companyId?: number
  cashierId?: number
  origin_placeId?: number
  destination_placeId?: number

  /** Fecha de venta del ticket. */
  startDate?: string
  endDate?: string

  /** Estado de la salida. */
  status?: 'active' | 'closed'
  page?: number
  limit?: number
}

export interface SalesByCashierResponse {
  data: SalesByCashierRow[]
  meta: {
    total: number
    page: number
    lastPage: number
    limit: number
    offset: number
    hasNextPage: boolean
    hasPreviousPage: boolean
  }
  totals: {
    total_seats: number
    total_qr: string
    total_cash: string
    total_general: string
  }
}
