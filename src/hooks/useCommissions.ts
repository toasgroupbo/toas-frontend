import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'

import { api } from '@/libs/axios'
import { useAuth } from '@/contexts/AuthContext'
import type {
  CommissionsByCompanyFilters,
  CommissionsByCompanyResponse,
  CommissionsFilters,
  CommissionsResponse,
  GenerateCommissionsResponse
} from '@/types/api/commissions'

const fetchCommissions = async (
  filters: CommissionsFilters,
  isCompanyMode: boolean,
  companyId?: number
): Promise<CommissionsResponse> => {
  const queryParams = new URLSearchParams()

  if (filters.page) queryParams.append('page', filters.page.toString())
  if (filters.limit) queryParams.append('limit', filters.limit.toString())
  if (filters.startDate) queryParams.append('startDate', filters.startDate)
  if (filters.endDate) queryParams.append('endDate', filters.endDate)

  const endpoint = isCompanyMode ? '/api/commissions/company' : '/api/commissions'

  if (isCompanyMode && companyId) {
    queryParams.append('companyId', companyId.toString())
  } else if (!isCompanyMode) {
    if (filters.search) queryParams.append('search', filters.search)

    // Filtros del super admin: empresa puntual y estado de la empresa
    if (filters.companyId) queryParams.append('companyId', filters.companyId.toString())
    if (filters.companyEnabled !== undefined) queryParams.append('companyEnabled', String(filters.companyEnabled))
  }

  const response = await api.get<CommissionsResponse>(`${endpoint}?${queryParams.toString()}`)

  return response.data
}

export const useCommissions = (filters: CommissionsFilters = {}, options?: { enabled?: boolean }) => {
  const { isImpersonating, actingAsCompany, isCompanyAdmin, user } = useAuth()
  const isCompanyMode = isImpersonating || isCompanyAdmin
  const companyId = actingAsCompany?.id ?? user?.company?.id ?? user?.companyId

  return useQuery<CommissionsResponse>({
    queryKey: [
      'commissions',
      isCompanyMode ? 'company' : 'admin',
      companyId,
      filters.page,
      filters.limit,
      filters.startDate,
      filters.endDate,
      filters.search,
      filters.companyId,
      filters.companyEnabled
    ],
    queryFn: () => fetchCommissions(filters, isCompanyMode, companyId ? Number(companyId) : undefined),
    enabled: (options?.enabled ?? true) && (!isCompanyMode || !!companyId),
    placeholderData: previousData => previousData,
    staleTime: 30000,
    retry: 2
  })
}

const generateCommissions = async (): Promise<GenerateCommissionsResponse> => {
  const response = await api.post<GenerateCommissionsResponse>('/api/commissions')

  return response.data
}

export const useGenerateCommissions = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: generateCommissions,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['commissions'] })
    }
  })
}

const fetchCommissionsByCompany = async (
  filters: CommissionsByCompanyFilters
): Promise<CommissionsByCompanyResponse> => {
  const queryParams = new URLSearchParams()

  if (filters.page) queryParams.append('page', filters.page.toString())
  if (filters.limit) queryParams.append('limit', filters.limit.toString())
  if (filters.startDate) queryParams.append('startDate', filters.startDate)
  if (filters.endDate) queryParams.append('endDate', filters.endDate)
  if (filters.search) queryParams.append('search', filters.search)
  if (filters.companyId) queryParams.append('companyId', filters.companyId.toString())
  if (filters.companyEnabled !== undefined) queryParams.append('companyEnabled', String(filters.companyEnabled))
  if (filters.travelStatus) queryParams.append('travelStatus', filters.travelStatus)

  const response = await api.get<CommissionsByCompanyResponse>(`/api/commissions/by-company?${queryParams.toString()}`)

  return response.data
}

/** Reporte de comisiones agrupado por empresa (solo super admin). */
export const useCommissionsByCompany = (filters: CommissionsByCompanyFilters = {}, options?: { enabled?: boolean }) => {
  return useQuery<CommissionsByCompanyResponse>({
    queryKey: [
      'commissions-by-company',
      filters.page,
      filters.limit,
      filters.startDate,
      filters.endDate,
      filters.search,
      filters.companyId,
      filters.companyEnabled,
      filters.travelStatus
    ],
    queryFn: () => fetchCommissionsByCompany(filters),
    enabled: options?.enabled ?? true,
    placeholderData: previousData => previousData,
    staleTime: 30000,
    retry: 2
  })
}
