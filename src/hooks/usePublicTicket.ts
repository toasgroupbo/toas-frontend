'use client'

import { useQuery } from '@tanstack/react-query'

import { api } from '@/libs/axios'
import type { PublicTicket } from '@/types/api/publicTicket'

const fetchPublicTicket = async (token: string): Promise<PublicTicket> => {
  const response = await api.get<PublicTicket>(`/api/public/tickets/${token}`)

  return response.data
}

/** Consulta pública del QR del ticket. No necesita sesión. */
export const usePublicTicket = (token: string) => {
  return useQuery<PublicTicket>({
    queryKey: ['public-ticket', token],
    queryFn: () => fetchPublicTicket(token),
    enabled: !!token,
    retry: false,
    staleTime: 60000
  })
}
