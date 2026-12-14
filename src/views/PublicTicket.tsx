'use client'

import Box from '@mui/material/Box'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'
import Divider from '@mui/material/Divider'
import Chip from '@mui/material/Chip'
import CircularProgress from '@mui/material/CircularProgress'

import { usePublicTicket } from '@/hooks/usePublicTicket'
import type { PublicTicketOffice } from '@/types/api/publicTicket'

const formatDateTime = (iso?: string | null) => {
  if (!iso) return '—'

  return new Date(iso).toLocaleString('es-BO', {
    timeZone: 'America/La_Paz',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  })
}

const travelStatusLabels: Record<string, string> = {
  active: 'Viaje vigente',
  closed: 'Viaje cerrado',
  cancelled: 'Viaje cancelado'
}

const OfficeBlock = ({ label, office }: { label: string; office: PublicTicketOffice }) => (
  <Box>
    <Typography variant='caption' color='text.secondary'>
      {label}
    </Typography>
    <Typography variant='h6' lineHeight={1.3}>
      {office.placeName || office.officeName || '—'}
    </Typography>
    {office.officeName && office.placeName && (
      <Typography variant='body2' color='text.secondary'>
        {office.officeName}
      </Typography>
    )}
    {office.address && (
      <Typography variant='caption' color='text.secondary'>
        {office.address}
      </Typography>
    )}
  </Box>
)

/** Página que se abre al escanear el QR del pasaje. No pide sesión. */
const PublicTicket = ({ token }: { token: string }) => {
  const { data: ticket, isLoading, error } = usePublicTicket(token)

  const status = (error as any)?.response?.status

  if (isLoading) {
    return (
      <Box display='flex' flexDirection='column' alignItems='center' justifyContent='center' minHeight='60vh' gap={2}>
        <CircularProgress />
        <Typography color='text.secondary'>Consultando el ticket...</Typography>
      </Box>
    )
  }

  if (error || !ticket) {
    const tooManyRequests = status === 429

    return (
      <Box display='flex' alignItems='center' justifyContent='center' minHeight='80vh' p={4}>
        <Card sx={{ maxWidth: 420, width: '100%' }}>
          <CardContent sx={{ textAlign: 'center', py: 6 }}>
            <Box
              sx={{
                width: 64,
                height: 64,
                borderRadius: '50%',
                bgcolor: 'error.lighter',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                mx: 'auto',
                mb: 3
              }}
            >
              <i className='tabler-ticket-off' style={{ fontSize: '32px', color: 'var(--mui-palette-error-main)' }} />
            </Box>
            <Typography variant='h5' gutterBottom>
              {tooManyRequests ? 'Demasiadas consultas' : 'Ticket no disponible'}
            </Typography>
            <Typography variant='body2' color='text.secondary'>
              {tooManyRequests
                ? 'Espera un minuto y vuelve a escanear el código.'
                : 'Este ticket no existe o ya no está disponible para consulta.'}
            </Typography>
          </CardContent>
        </Card>
      </Box>
    )
  }

  const isValid = ticket.status === 'valid'

  return (
    <Box display='flex' justifyContent='center' p={{ xs: 3, sm: 6 }}>
      <Box sx={{ maxWidth: 480, width: '100%' }}>
        <Card sx={{ mb: 4 }}>
          <Box
            sx={{
              bgcolor: isValid ? 'success.main' : 'error.main',
              color: 'common.white',
              px: 4,
              py: 5,
              textAlign: 'center'
            }}
          >
            <i className={isValid ? 'tabler-circle-check' : 'tabler-ban'} style={{ fontSize: '44px' }} />
            <Typography variant='h4' sx={{ color: 'inherit', mt: 2 }}>
              {isValid ? 'Ticket válido' : 'Ticket anulado'}
            </Typography>
            {!isValid && ticket.cancelledAt && (
              <Typography variant='body2' sx={{ color: 'inherit', opacity: 0.9, mt: 1 }}>
                Anulado el {formatDateTime(ticket.cancelledAt)}
              </Typography>
            )}
          </Box>

          <CardContent>
            <Box display='flex' justifyContent='space-between' alignItems='center' gap={2} sx={{ mb: 3 }}>
              <Box>
                <Typography variant='caption' color='text.secondary'>
                  Nro. de Ticket
                </Typography>
                <Typography variant='h6'>{ticket.ticketNumber}</Typography>
              </Box>
              <Chip
                label={travelStatusLabels[ticket.travel.status] || ticket.travel.status}
                color={ticket.travel.status === 'active' ? 'success' : 'default'}
                size='small'
                variant='tonal'
              />
            </Box>

            <Typography variant='caption' color='text.secondary'>
              Empresa
            </Typography>
            <Typography variant='h6' sx={{ mb: 3 }}>
              {ticket.travel.companyName}
            </Typography>

            <Divider sx={{ mb: 3 }} />

            <Box display='flex' flexDirection='column' gap={3}>
              <OfficeBlock label='Origen' office={ticket.travel.origin} />
              <OfficeBlock label='Destino' office={ticket.travel.destination} />
            </Box>

            <Divider sx={{ my: 3 }} />

            <Box display='grid' gridTemplateColumns={{ xs: '1fr', sm: '1fr 1fr' }} gap={3}>
              <Box>
                <Typography variant='caption' color='text.secondary'>
                  Salida
                </Typography>
                <Typography variant='body1' fontWeight={600}>
                  {formatDateTime(ticket.travel.departureTime)}
                </Typography>
              </Box>
              <Box>
                <Typography variant='caption' color='text.secondary'>
                  Llegada
                </Typography>
                <Typography variant='body1' fontWeight={600}>
                  {formatDateTime(ticket.travel.arrivalTime)}
                </Typography>
              </Box>
              {ticket.travel.lane !== null && (
                <Box>
                  <Typography variant='caption' color='text.secondary'>
                    Carril
                  </Typography>
                  <Typography variant='body1' fontWeight={600}>
                    {ticket.travel.lane}
                  </Typography>
                </Box>
              )}
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <Typography variant='h6' sx={{ mb: 3 }}>
              {ticket.seats.length === 1 ? 'Asiento' : `Asientos (${ticket.seats.length})`}
            </Typography>

            <Box display='flex' flexDirection='column' gap={2}>
              {ticket.seats.map(seat => (
                <Box
                  key={seat.seatNumber}
                  display='flex'
                  alignItems='center'
                  gap={3}
                  sx={{ p: 2, borderRadius: 1, bgcolor: 'action.hover' }}
                >
                  <Box
                    sx={{
                      minWidth: 44,
                      height: 44,
                      borderRadius: 1,
                      bgcolor: 'primary.main',
                      color: 'common.white',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 700
                    }}
                  >
                    {seat.seatNumber}
                  </Box>
                  <Box sx={{ minWidth: 0 }}>
                    {seat.passenger ? (
                      <>
                        <Typography variant='body1' fontWeight={600} noWrap>
                          {seat.passenger.name}
                        </Typography>
                        <Typography variant='body2' color='text.secondary'>
                          CI: {seat.passenger.ci}
                        </Typography>
                      </>
                    ) : (
                      <Typography variant='body2' color='text.secondary'>
                        Sin pasajero asignado
                      </Typography>
                    )}
                  </Box>
                </Box>
              ))}
            </Box>
          </CardContent>
        </Card>
      </Box>
    </Box>
  )
}

export default PublicTicket
