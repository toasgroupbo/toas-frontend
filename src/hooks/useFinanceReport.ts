'use client'

import { useQuery } from '@tanstack/react-query'

import { api } from '@/libs/axios'
import type { FinanceReport, FinanceReportFilters } from '@/types/api/reports'

const fetchFinanceReport = async (filters: FinanceReportFilters): Promise<FinanceReport> => {
  const queryParams = new URLSearchParams()

  if (filters.startDate) queryParams.append('startDate', filters.startDate)
  if (filters.endDate) queryParams.append('endDate', filters.endDate)

  const query = queryParams.toString()

  const response = await api.get<FinanceReport>(`/api/reports/finance${query ? `?${query}` : ''}`)

  return response.data
}

/** El reporte se pide solo cuando se aprieta "Generar" (enabled: false + refetch). */
export const useFinanceReport = (filters: FinanceReportFilters = {}, options?: { enabled?: boolean }) => {
  return useQuery<FinanceReport>({
    queryKey: ['finance-report', filters.startDate, filters.endDate],
    queryFn: () => fetchFinanceReport(filters),
    enabled: options?.enabled ?? true,
    staleTime: 0,
    retry: 1
  })
}
