import type { Metadata } from 'next'

import PublicTicket from '@views/PublicTicket'

export const metadata: Metadata = {
  title: 'Consulta de Ticket',
  description: 'Verifica la validez de tu pasaje'
}

const PublicTicketPage = async ({ params }: { params: Promise<{ token: string }> }) => {
  const { token } = await params

  return <PublicTicket token={token} />
}

export default PublicTicketPage
