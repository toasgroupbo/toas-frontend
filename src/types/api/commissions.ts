export interface CommissionCompany {
  id: number
  name: string
  logo: string
  commission_app: number
  commission_company: string
  hours_before_closing: number
  createdAt: string
  enabled: boolean
}

export interface CommissionPlace {
  id: number
  name: string
  createdAt: string
  enabled: boolean
}

export interface CommissionOffice {
  id: number
  name: string
  address: string
  place?: CommissionPlace
}

export interface CommissionRoute {
  id: number
  officeOrigin?: CommissionOffice
  officeDestination?: CommissionOffice
}

export interface CommissionBus {
  id: number
  name: string
  plaque: string
}

export interface CommissionTravel {
  id: number
  departure_time: string
  arrival_time: string
  price_deck_1: string
  price_deck_2: string
  travel_status: string
  type: string
  lane: number
  closedAt: string | null
  isPaid: boolean
  paidAt: string | null
  total: string
  total_commission: string
  net_to_company: string
  cash_amount: string
  qr_amount: string
  app_amount: string
  tickets_app_count: number
  tickets_office_count: number
  tickets_count: number
  drivers: Array<{ ci: string; name: string; phone: string }>
  assistants: Array<{ ci: string; name: string; phone: string }>
  enabled: boolean
  company: CommissionCompany
  route?: CommissionRoute
  bus?: CommissionBus
}

export interface Commission {
  id: number

  /** Nombre que tenia la empresa cuando se genero la comision (no cambia si la empresa se renombra). */
  company_name: string
  commission_company: string
  tickets_app_count: number
  commission_app_total: string
  commission_company_total: string
  departure_time: string
  createdAt: string
  travel: CommissionTravel
}

export interface CommissionsFilters {
  startDate?: string
  endDate?: string
  search?: string
  companyId?: number

  /** Estado actual de la empresa: habilitada o deshabilitada. Sin el filtro, todas. */
  companyEnabled?: boolean
  page?: number
  limit?: number
}

export interface UpdateCommissionPayload {
  paid: string
  voucherUrl?: string
  paidAt?: string
}

/** Respuesta de POST /api/commissions. */
export interface GenerateCommissionsResponse {
  created: number
  skipped: number
}

export interface CommissionsTotals {
  total_commission_app?: string

  /** Mismo valor que total_platform; se mantiene por compatibilidad. */
  total_commission_company: string
  total_platform?: string

  /** total_commission_app − total_platform. Puede ser negativo. */
  total_balance?: string
}

export interface CommissionsMeta {
  total: number
  page: number
  lastPage: number
  limit: number
  offset: number
  hasNextPage: boolean
  hasPreviousPage: boolean
}

export interface CommissionsResponse {
  data: Commission[]
  meta: CommissionsMeta
  totals: CommissionsTotals
}

/** Fila del reporte de comisiones agrupado por empresa. */
export interface CommissionByCompany {
  companyId: number
  companyName: string
  companyLogo: string
  companyEnabled: boolean

  /** Tarifa actual de la empresa por ticket app. Es informativa. */
  commission_platform_rate: string
  tickets_app_count: number
  commission_app_total: string
  total_platform: string

  /** commission_app_total − total_platform. Puede ser negativo. */
  total_balance: string
}

export interface CommissionsByCompanyFilters {
  companyEnabled?: boolean
  companyId?: number

  /** Estado de las salidas: vigentes o cerradas. Sin el filtro, las dos. */
  travelStatus?: 'active' | 'closed'
  startDate?: string
  endDate?: string
  search?: string
  page?: number
  limit?: number
}

export interface CommissionsByCompanyResponse {
  data: CommissionByCompany[]
  meta: CommissionsMeta
  totals: {
    total_commission_app: string
    total_platform: string
    total_balance: string
  }

  /** Hora del servidor (UTC, ISO). */
  generatedAt: string
}
