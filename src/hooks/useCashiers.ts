'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'

import { api } from '@/libs/axios'
import type { Cashier, CashierRole, CreateCashierDto, UpdateCashierDto, UpdateCashierOfficeDto } from '@/types/api/cashiers'
import { useAuth } from '@/contexts/AuthContext'

const fetchCashierRoles = async (): Promise<CashierRole[]> => {
  const response = await api.get<CashierRole[]>('/api/roles/cashiers/all')

  return response.data
}

interface CashiersQueryParams {
  enabledStatus?: boolean | 'all'
}

const fetchCashiers = async (params?: CashiersQueryParams): Promise<Cashier[]> => {
  const actingAsCompany = localStorage.getItem('acting_as_company')
  const queryParams: Record<string, string> = {}

  if (actingAsCompany) {
    try {
      const company = JSON.parse(actingAsCompany)

      queryParams.companyId = company.id
    } catch (error) {
      console.error('Error parsing acting_as_company:', error)
    }
  }

  if (params?.enabledStatus !== undefined && params.enabledStatus !== 'all') {
    queryParams.enabled = String(params.enabledStatus)
  }

  const response = await api.get<Cashier[]>('/api/cashiers', { params: queryParams })

  return response.data
}

const fetchCashierById = async (id: number): Promise<Cashier> => {
  const actingAsCompany = localStorage.getItem('acting_as_company')
  let url = `/api/cashiers/${id}`

  if (actingAsCompany) {
    try {
      const company = JSON.parse(actingAsCompany)

      url = `/api/cashiers/${id}?companyId=${company.id}`
    } catch (error) {
      console.error('Error parsing acting_as_company:', error)
    }
  }

  const response = await api.get<Cashier>(url)

  return response.data
}

const createCashier = async (data: CreateCashierDto): Promise<Cashier> => {
  const actingAsCompany = localStorage.getItem('acting_as_company')
  let url = '/api/cashiers'

  if (actingAsCompany) {
    try {
      const company = JSON.parse(actingAsCompany)

      url = `/api/cashiers?companyId=${company.id}`
    } catch (error) {
      console.error('Error parsing acting_as_company:', error)
    }
  }

  const response = await api.post<Cashier>(url, data)

  return response.data
}

const updateCashier = async ({ id, data }: { id: number; data: UpdateCashierDto }): Promise<Cashier> => {
  const actingAsCompany = localStorage.getItem('acting_as_company')
  let url = `/api/users/cashiers/${id}`

  if (actingAsCompany) {
    try {
      const company = JSON.parse(actingAsCompany)

      url = `/api/users/cashiers/${id}?companyId=${company.id}`
    } catch (error) {
      console.error('Error parsing acting_as_company:', error)
    }
  }

  const response = await api.patch<Cashier>(url, data)

  return response.data
}

// Cambiar de oficina es PUT /api/cashiers/office/:id (no PATCH /api/cashiers/:id/office)
const updateCashierOffice = async ({ id, officeId }: { id: number; officeId: number }): Promise<void> => {
  const actingAsCompany = localStorage.getItem('acting_as_company')
  let url = `/api/cashiers/office/${id}`

  if (actingAsCompany) {
    try {
      const company = JSON.parse(actingAsCompany)

      url = `/api/cashiers/office/${id}?companyId=${company.id}`
    } catch (error) {
      console.error('Error parsing acting_as_company:', error)
    }
  }

  await api.put(url, { NewOfficeId: officeId })
}

const deleteCashier = async (id: number): Promise<void> => {
  const actingAsCompany = localStorage.getItem('acting_as_company')
  let url = `/api/users/${id}`

  if (actingAsCompany) {
    try {
      const company = JSON.parse(actingAsCompany)

      url = `/api/users/${id}?companyId=${company.id}`
    } catch (error) {
      console.error('Error parsing acting_as_company:', error)
    }
  }

  await api.delete(url)
}

const changePassword = async ({
  id,
  password,
  currentPassword
}: {
  id: number
  password: string
  currentPassword: string
}): Promise<void> => {
  const actingAsCompany = localStorage.getItem('acting_as_company')
  let url = `/api/users/${id}`

  if (actingAsCompany) {
    try {
      const company = JSON.parse(actingAsCompany)

      url = `/api/users/${id}?companyId=${company.id}`
    } catch (error) {
      console.error('Error parsing acting_as_company:', error)
    }
  }

  await api.put(url, { password, currentPassword })
}

// Hooks
export const useCashierRoles = () => {
  return useQuery({
    queryKey: ['cashierRoles'],
    queryFn: fetchCashierRoles
  })
}

export const useCashiers = (params?: CashiersQueryParams) => {
  const { companyId, hasCompany, isImpersonating } = useAuth()

  const shouldFetch = hasCompany || isImpersonating
  const statusKey = params?.enabledStatus === undefined ? 'all' : String(params.enabledStatus)

  return useQuery({
    queryKey: ['cashiers', companyId, statusKey],
    queryFn: () => fetchCashiers(params),
    enabled: shouldFetch,
    placeholderData: previousData => previousData,
    staleTime: 5 * 60 * 1000,
    retry: 2
  })
}

export const useCashierById = (id: number | undefined) => {
  return useQuery({
    queryKey: ['cashier', id],
    queryFn: () => fetchCashierById(id!),
    enabled: !!id
  })
}

export const useCreateCashier = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createCashier,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cashiers'] })
    }
  })
}

export const useUpdateCashier = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      cashierId,
      cashierData,
      officeData,
      originalOffice
    }: {
      cashierId: number
      cashierData: UpdateCashierDto
      officeData: number
      originalOffice?: number
    }) => {
      await updateCashier({ id: cashierId, data: cashierData })

      const officeChanged = !originalOffice || originalOffice !== officeData

      if (officeChanged && officeData) {
        await updateCashierOffice({ id: cashierId, officeId: officeData })
      }
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['cashiers'] })
      queryClient.invalidateQueries({ queryKey: ['cashier', variables.cashierId] })
    }
  })
}

export const useDeleteCashier = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: deleteCashier,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cashiers'] })
    }
  })
}

export const useChangePasswordCashier = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: changePassword,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cashiers'] })
    }
  })
}
