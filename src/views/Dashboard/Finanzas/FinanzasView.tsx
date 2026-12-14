'use client'

import { useState } from 'react'

import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Divider from '@mui/material/Divider'
import Alert from '@mui/material/Alert'
import CircularProgress from '@mui/material/CircularProgress'

import CustomTextField from '@core/components/mui/TextField'
import { useFinanceReport } from '@/hooks/useFinanceReport'

const formatCurrency = (value?: string) => {
  const num = parseFloat(value || '0')

  return `Bs. ${(Number.isFinite(num) ? num : 0).toFixed(2)}`
}

const formatGeneratedAt = (iso?: string) => {
  if (!iso) return null

  return new Date(iso).toLocaleString('es-BO', {
    timeZone: 'America/La_Paz',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

const FinanzasView = () => {
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  // Por defecto las fechas vienen vacías y el reporte se pide con "Generar"
  const { data, isFetching, error, refetch } = useFinanceReport(
    { startDate: startDate || undefined, endDate: endDate || undefined },
    { enabled: false }
  )

  const rows = [
    { label: 'Depósitos Pendientes', value: data?.pending_deposits, hint: 'Lo que falta depositar a las empresas' },
    { label: 'Ventas Pendientes', value: data?.pending_sales, hint: 'Ventas de viajes activos, sin el efectivo' },
    {
      label: 'Saldo Total de Usuarios de App',
      value: data?.customers_balance,
      hint: 'Saldo de hoy: no cambia con las fechas'
    },
    { label: 'Total Comisión App', value: data?.total_commission_app, hint: 'Comisión de las salidas cerradas' }
  ]

  return (
    <Card>
      <CardContent>
        <Typography variant='h5' sx={{ mb: 1 }}>
          Reporte de estados financieros
        </Typography>
        <Typography variant='body2' color='text.secondary' sx={{ mb: 4 }}>
          Totales para corroborar contra los datos bancarios. Sin fechas, toma todo el histórico.
        </Typography>

        <Box display='flex' flexWrap='wrap' gap={4} alignItems='center' sx={{ mb: 4 }}>
          <CustomTextField
            type='date'
            label='Fecha Inicio'
            value={startDate}
            onChange={e => setStartDate(e.target.value)}
            InputLabelProps={{ shrink: true }}
            sx={{ width: 170 }}
          />
          <CustomTextField
            type='date'
            label='Fecha Fin'
            value={endDate}
            onChange={e => setEndDate(e.target.value)}
            InputLabelProps={{ shrink: true }}
            sx={{ width: 170 }}
          />
          <Button
            variant='contained'
            onClick={() => refetch()}
            disabled={isFetching}
            startIcon={isFetching ? <CircularProgress size={16} color='inherit' /> : <i className='tabler-refresh' />}
          >
            {isFetching ? 'Generando...' : 'Generar'}
          </Button>
        </Box>

        {error && (
          <Alert severity='error' sx={{ mb: 4 }}>
            No se pudo generar el reporte. Intenta nuevamente.
          </Alert>
        )}

        {!data && !isFetching && !error && (
          <Alert severity='info'>Elige las fechas (o déjalas vacías) y presiona Generar.</Alert>
        )}

        {data && (
          <Box sx={{ maxWidth: 560 }}>
            {rows.map(row => (
              <Box
                key={row.label}
                display='flex'
                justifyContent='space-between'
                alignItems='flex-start'
                gap={4}
                sx={{ py: 2 }}
              >
                <Box>
                  <Typography variant='body1' fontWeight={500}>
                    {row.label}
                  </Typography>
                  <Typography variant='caption' color='text.secondary'>
                    {row.hint}
                  </Typography>
                </Box>
                <Typography variant='body1' fontWeight={600}>
                  {formatCurrency(row.value)}
                </Typography>
              </Box>
            ))}

            <Divider sx={{ my: 2 }} />

            <Box display='flex' justifyContent='space-between' alignItems='center' gap={4}>
              <Typography variant='h6'>TOTAL DISPONIBLE</Typography>
              <Typography variant='h6' color='primary.main'>
                {formatCurrency(data.total_available)}
              </Typography>
            </Box>

            <Typography variant='caption' color='text.secondary' sx={{ display: 'block', mt: 3 }}>
              Actualizado {formatGeneratedAt(data.generatedAt)}
            </Typography>
          </Box>
        )}
      </CardContent>
    </Card>
  )
}

export default FinanzasView
