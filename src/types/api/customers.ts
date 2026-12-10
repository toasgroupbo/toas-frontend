export interface Customer {
  id: string
  email: string
  name: string
  ci: string | null
  is_verified: boolean
  birthDate: string | null

  /** Fecha de registro del cliente. Es la que filtran startDate / endDate. */
  createdAt: string
  ticketsBought: number
  availableBalance: number
}

export interface CustomersResponse {
  data: Customer[]
  meta: {
    total: number
    page: number
    lastPage: number
    limit: number
    offset: number
    hasNextPage: boolean
    hasPreviousPage: boolean
  }
  totalBalance: number
}

export interface CustomersQueryParams {
  page?: number
  limit?: number
  search?: string
  is_verified?: boolean | 'all'
  startDate?: string
  endDate?: string
}
