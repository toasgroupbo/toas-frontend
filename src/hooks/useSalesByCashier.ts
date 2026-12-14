'use client'

import { useQuery } from '@tanstack/react-query'

import { api } from '@/libs/axios'
import { useAuth } from '@/contexts/AuthContext'
import type { SalesByCashierFilters, SalesByCashierResponse } from '@/types/api/reports'

const fetchSalesByCashier = async (filters: SalesByCashierFilters): Promise<SalesByCashierResponse> => {
  const queryParams = new URLSearchParams()

  if (filters.companyId) queryParams.append('companyId', filters.companyId.toString())
  if (filters.cashierId) queryParams.append('cashierId', filters.cashierId.toString())
  if (filters.origin_placeId) queryParams.append('origin_placeId', filters.origin_placeId.toString())
  if (filters.destination_placeId) queryParams.append('destination_placeId', filters.destination_placeId.toString())
  if (filters.startDate) queryParams.append('startDate', filters.startDate)
  if (filters.endDate) queryParams.append('endDate', filters.endDate)
  if (filters.status) queryParams.append('status', filters.status)
  if (filters.page) queryParams.append('page', filters.page.toString())
  if (filters.limit) queryParams.append('limit', filters.limit.toString())

  const query = queryParams.toString()

  const response = await api.get<SalesByCashierResponse>(`/api/reports/sales/by-cashier${query ? `?${query}` : ''}`)

  return response.data
}

/**
 * Ventas de ventanilla agrupadas por cajero y ruta.
 *
 * El admin de empresa usa su empresa automáticamente; el super admin tiene que mandar companyId.
 */
export const useSalesByCashier = (filters: SalesByCashierFilters = {}) => {
  const { isImpersonating, actingAsCompany, isCompanyAdmin, user } = useAuth()
  const companyId = filters.companyId ?? actingAsCompany?.id ?? user?.company?.id ?? user?.companyId
  const isCompanyMode = isImpersonating || isCompanyAdmin

  return useQuery<SalesByCashierResponse>({
    queryKey: ['sales-by-cashier', companyId, filters],
    queryFn: () => fetchSalesByCashier({ ...filters, companyId: companyId ? Number(companyId) : undefined }),
    enabled: !isCompanyMode || !!companyId,
    placeholderData: previousData => previousData,
    staleTime: 30000,
    retry: 2
  })
}
