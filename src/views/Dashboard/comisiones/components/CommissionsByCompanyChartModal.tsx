'use client'

import dynamic from 'next/dynamic'

import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'
import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import Card from '@mui/material/Card'
import { useTheme } from '@mui/material/styles'
import type { ApexOptions } from 'apexcharts'

import type { CommissionByCompany, CommissionsByCompanyResponse } from '@/types/api/commissions'

const AppReactApexCharts = dynamic(() => import('@/libs/styles/AppReactApexCharts'), { ssr: false })

interface CommissionsByCompanyChartModalProps {
  open: boolean
  onClose: () => void
  data: CommissionByCompany[]
  totals?: CommissionsByCompanyResponse['totals']
}

/** Una barra por empresa, con la comisión app, la de plataforma y el saldo. */
const CommissionsByCompanyChartModal = ({ open, onClose, data, totals }: CommissionsByCompanyChartModalProps) => {
  const theme = useTheme()

  const labels = data.map(item => item.companyName)

  const series = [
    {
      name: 'Comisión App',
      data: data.map(item => parseFloat(item.commission_app_total) || 0)
    },
    {
      name: 'Total Plataforma',
      data: data.map(item => parseFloat(item.total_platform) || 0)
    },
    {
      name: 'Saldo',
      data: data.map(item => parseFloat(item.total_balance) || 0)
    }
  ]

  const options: ApexOptions = {
    chart: {
      type: 'bar',
      parentHeightOffset: 0,
      toolbar: { show: true },
      zoom: { enabled: false }
    },
    plotOptions: {
      bar: {
        horizontal: false,
        columnWidth: '55%',
        borderRadius: 6,
        borderRadiusApplication: 'end'
      }
    },
    dataLabels: {
      enabled: false
    },
    stroke: {
      show: true,
      width: 2,
      colors: ['transparent']
    },
    legend: {
      position: 'top',
      horizontalAlign: 'left',
      fontSize: '13px',
      fontFamily: theme.typography.fontFamily,
      labels: { colors: 'var(--mui-palette-text-secondary)' },
      markers: {
        size: 10,
        strokeWidth: 0,
        offsetY: 1,
        offsetX: theme.direction === 'rtl' ? 7 : -4
      }
    },
    colors: ['var(--mui-palette-primary-main)', 'var(--mui-palette-warning-main)', 'var(--mui-palette-success-main)'],
    xaxis: {
      categories: labels,
      axisTicks: { show: false },
      axisBorder: { show: false },
      labels: {
        style: {
          colors: 'var(--mui-palette-text-disabled)',
          fontFamily: theme.typography.fontFamily,
          fontSize: theme.typography.body2.fontSize as string
        },
        rotate: -45,
        rotateAlways: labels.length > 4
      }
    },
    yaxis: {
      title: {
        text: 'Monto (Bs.)',
        style: {
          color: 'var(--mui-palette-text-secondary)',
          fontFamily: theme.typography.fontFamily
        }
      },
      labels: {
        style: {
          colors: 'var(--mui-palette-text-disabled)',
          fontFamily: theme.typography.fontFamily,
          fontSize: theme.typography.body2.fontSize as string
        }
      }
    },
    grid: {
      borderColor: 'var(--mui-palette-divider)',
      padding: {
        bottom: 10
      }
    },
    fill: {
      opacity: 1
    },
    tooltip: {
      y: {
        formatter: val => `Bs. ${val.toFixed(2)}`
      },
      theme: theme.palette.mode
    }
  }

  const totalCommissionApp = parseFloat(totals?.total_commission_app || '0')
  const totalPlatform = parseFloat(totals?.total_platform || '0')
  const totalBalance = parseFloat(totals?.total_balance || '0')

  return (
    <Dialog open={open} onClose={onClose} maxWidth='md' fullWidth>
      <DialogTitle>
        <Box display='flex' alignItems='center' justifyContent='space-between'>
          <Box display='flex' alignItems='center' gap={2}>
            <i className='tabler-chart-bar' style={{ fontSize: '24px' }} />
            <Typography variant='h5'>Comisiones por Empresa</Typography>
          </Box>
          <IconButton onClick={onClose} size='small'>
            <i className='tabler-x' />
          </IconButton>
        </Box>
      </DialogTitle>

      <DialogContent>
        {data.length === 0 ? (
          <Box display='flex' justifyContent='center' alignItems='center' minHeight='300px'>
            <Typography color='text.secondary'>No hay datos disponibles para mostrar</Typography>
          </Box>
        ) : (
          <>
            <Box sx={{ display: 'flex', justifyContent: 'center', gap: 3, mb: 4, flexWrap: 'wrap' }}>
              <Card
                sx={{
                  p: 2.5,
                  textAlign: 'center',
                  bgcolor: 'primary.lighter',
                  border: '1px solid',
                  borderColor: 'primary.main',
                  minWidth: '200px'
                }}
              >
                <Typography variant='h4' color='primary.main' fontWeight={700}>
                  Bs. {totalCommissionApp.toFixed(2)}
                </Typography>
                <Typography variant='body2' color='primary.dark' fontWeight={500}>
                  TOTAL COMISION APP
                </Typography>
              </Card>

              <Card
                sx={{
                  p: 2.5,
                  textAlign: 'center',
                  bgcolor: 'warning.lighter',
                  border: '1px solid',
                  borderColor: 'warning.main',
                  minWidth: '200px'
                }}
              >
                <Typography variant='h4' color='warning.main' fontWeight={700}>
                  Bs. {totalPlatform.toFixed(2)}
                </Typography>
                <Typography variant='body2' color='warning.dark' fontWeight={500}>
                  TOTAL PLATAFORMA
                </Typography>
              </Card>

              <Card
                sx={{
                  p: 2.5,
                  textAlign: 'center',
                  bgcolor: totalBalance < 0 ? 'error.lighter' : 'success.lighter',
                  border: '1px solid',
                  borderColor: totalBalance < 0 ? 'error.main' : 'success.main',
                  minWidth: '200px'
                }}
              >
                <Typography variant='h4' color={totalBalance < 0 ? 'error.main' : 'success.main'} fontWeight={700}>
                  Bs. {totalBalance.toFixed(2)}
                </Typography>
                <Typography variant='body2' color={totalBalance < 0 ? 'error.dark' : 'success.dark'} fontWeight={500}>
                  TOTAL SALDO
                </Typography>
              </Card>
            </Box>

            <AppReactApexCharts type='bar' height={350} width='100%' series={series} options={options} />

            <Typography variant='caption' color='text.secondary' sx={{ display: 'block', mt: 3 }}>
              Muestra las empresas de esta página, en el mismo orden de la tabla.
            </Typography>
          </>
        )}
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose} variant='outlined' color='secondary'>
          Cerrar
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default CommissionsByCompanyChartModal
