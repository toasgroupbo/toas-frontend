'use client'

import { useEffect, useMemo, useState } from 'react'

import Card from '@mui/material/Card'
import Typography from '@mui/material/Typography'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import Alert from '@mui/material/Alert'
import MenuItem from '@mui/material/MenuItem'
import Avatar from '@mui/material/Avatar'
import Tooltip from '@mui/material/Tooltip'
import { Pagination } from '@mui/material'
import classnames from 'classnames'
import { flexRender, getCoreRowModel, useReactTable } from '@tanstack/react-table'
import type { ColumnDef } from '@tanstack/react-table'

import { useCommissionsByCompany, useGenerateCommissions } from '@/hooks/useCommissions'
import { useCompanies } from '@/hooks/useCompanies'
import type { CommissionByCompany } from '@/types/api/commissions'
import CustomTextField from '@core/components/mui/TextField'
import tableStyles from '@core/styles/table.module.css'
import DebouncedInput from '@/views/Dashboard/Tickets/sold/components/DebouncedInput'
import { downloadCommissionsByCompanyPdf } from '@/views/Dashboard/comisiones/utils/commissionsByCompanyPdf'
import CommissionsByCompanyChartModal from '@/views/Dashboard/comisiones/components/CommissionsByCompanyChartModal'

const formatCurrency = (value: string | number) => {
  const num = typeof value === 'string' ? parseFloat(value) : value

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

const travelStatusLabels: Record<string, string> = {
  active: 'Vigentes',
  closed: 'Cerradas'
}

const ComisionesEmpresaTable = () => {
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [searchQuery, setSearchQuery] = useState('')
  const [companyStatusFilter, setCompanyStatusFilter] = useState<string>('all')
  const [companyFilter, setCompanyFilter] = useState<string>('all')
  const [travelStatusFilter, setTravelStatusFilter] = useState<string>('all')
  const [startDateInput, setStartDateInput] = useState('')
  const [endDateInput, setEndDateInput] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [isDownloading, setIsDownloading] = useState(false)
  const [chartOpen, setChartOpen] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const companyEnabledParam = companyStatusFilter === 'all' ? undefined : companyStatusFilter === 'true'

  // Las fechas se aplican con un respiro, para no pedir el reporte en cada tecla
  useEffect(() => {
    if (startDateInput !== '' && startDateInput.length < 10) return

    const timeout = setTimeout(() => {
      setStartDate(startDateInput)
      setCurrentPage(1)
    }, 800)

    return () => clearTimeout(timeout)
  }, [startDateInput])

  useEffect(() => {
    if (endDateInput !== '' && endDateInput.length < 10) return

    const timeout = setTimeout(() => {
      setEndDate(endDateInput)
      setCurrentPage(1)
    }, 800)

    return () => clearTimeout(timeout)
  }, [endDateInput])

  useEffect(() => {
    if (!message) return

    const timeout = setTimeout(() => setMessage(null), 4000)

    return () => clearTimeout(timeout)
  }, [message])

  const { data: companiesForFilter } = useCompanies(
    companyStatusFilter === 'all' ? 'all' : companyStatusFilter === 'true'
  )

  const filters = useMemo(
    () => ({
      page: currentPage,
      limit: pageSize,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      search: searchQuery || undefined,
      companyId: companyFilter !== 'all' ? Number(companyFilter) : undefined,
      companyEnabled: companyEnabledParam,
      travelStatus: travelStatusFilter !== 'all' ? (travelStatusFilter as 'active' | 'closed') : undefined
    }),
    [currentPage, pageSize, startDate, endDate, searchQuery, companyFilter, companyEnabledParam, travelStatusFilter]
  )

  const { data: response, isLoading, error } = useCommissionsByCompany(filters)

  // Mismo filtro sin paginar, solo para el PDF
  const { refetch: refetchAll } = useCommissionsByCompany({ ...filters, page: 1, limit: 500 }, { enabled: false })

  const generateMutation = useGenerateCommissions()

  const rows = response?.data || []
  const meta = response?.meta
  const totals = response?.totals

  const selectedCompany = (companiesForFilter || []).find(company => String(company.id) === companyFilter)

  const companyStatusLabel =
    companyStatusFilter === 'all' ? '' : companyStatusFilter === 'true' ? 'Habilitadas' : 'Deshabilitadas'

  const handleDownloadPdf = async () => {
    setIsDownloading(true)

    try {
      const full = await refetchAll()

      await downloadCommissionsByCompanyPdf({
        rows: full.data?.data || rows,
        totals: full.data?.totals || totals,
        generatedAt: full.data?.generatedAt || response?.generatedAt,
        filters: {
          startDate,
          endDate,
          companyName: selectedCompany?.name,
          companyStatus: companyStatusLabel,
          travelStatus: travelStatusLabels[travelStatusFilter]
        }
      })
    } catch (err) {
      console.error('Error al generar el PDF:', err)
      setMessage('No se pudo generar el PDF')
    } finally {
      setIsDownloading(false)
    }
  }

  const columns = useMemo<ColumnDef<CommissionByCompany, any>[]>(
    () => [
      {
        id: 'nro',
        header: 'NRO',
        cell: ({ row }) => (
          <Typography variant='body2' fontWeight={500}>
            {(currentPage - 1) * pageSize + row.index + 1}
          </Typography>
        ),
        meta: { align: 'center' }
      },
      {
        id: 'logo',
        header: 'LOGO',
        cell: ({ row }) => {
          const logo = row.original.companyLogo || ''
          const logoUrl = logo.startsWith('http') ? logo : `${process.env.NEXT_PUBLIC_API_URL}${logo}`

          return (
            <Avatar src={logoUrl} alt={row.original.companyName} sx={{ width: 38, height: 38 }}>
              {row.original.companyName.charAt(0)}
            </Avatar>
          )
        },
        meta: { align: 'center' }
      },
      {
        id: 'empresa',
        header: 'EMPRESA',
        cell: ({ row }) => (
          <Box>
            <Typography fontWeight={500} color='text.primary'>
              {row.original.companyName}
            </Typography>
            {!row.original.companyEnabled && (
              <Typography variant='caption' color='text.secondary'>
                Deshabilitada
              </Typography>
            )}
          </Box>
        ),
        meta: { align: 'left' }
      },
      {
        id: 'comision_app',
        header: 'TOTAL COMISION APP',
        cell: ({ row }) => <Typography variant='body2'>{formatCurrency(row.original.commission_app_total)}</Typography>,
        meta: { align: 'right' }
      },
      {
        id: 'comision_plataforma',
        header: 'COMISION PLATAFORMA',
        cell: ({ row }) => (
          <Tooltip title='Tarifa actual de la empresa por ticket vendido en la app'>
            <Typography variant='body2'>{formatCurrency(row.original.commission_platform_rate)}</Typography>
          </Tooltip>
        ),
        meta: { align: 'right' }
      },
      {
        id: 'ventas_app',
        header: 'CANT. VENTAS APP',
        cell: ({ row }) => <Typography variant='body2'>{row.original.tickets_app_count}</Typography>,
        meta: { align: 'center' }
      },
      {
        id: 'total_plataforma',
        header: 'TOTAL PLATAFORMA',
        cell: ({ row }) => (
          <Typography variant='body2' fontWeight={600} color='primary'>
            {formatCurrency(row.original.total_platform)}
          </Typography>
        ),
        meta: { align: 'right' }
      },
      {
        id: 'total_saldo',
        header: 'TOTAL SALDO',
        cell: ({ row }) => {
          const balance = parseFloat(row.original.total_balance)

          return (
            <Typography variant='body2' fontWeight={600} color={balance < 0 ? 'error.main' : 'success.main'}>
              {formatCurrency(row.original.total_balance)}
            </Typography>
          )
        },
        meta: { align: 'right' }
      }
    ],
    [currentPage, pageSize]
  )

  const table = useReactTable<CommissionByCompany>({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true
  })

  if (isLoading && !response) {
    return (
      <Box display='flex' justifyContent='center' alignItems='center' minHeight='400px'>
        <CircularProgress />
      </Box>
    )
  }

  if (error) {
    return <Alert severity='error'>Error al cargar el reporte por empresa. Por favor, intenta nuevamente.</Alert>
  }

  return (
    <Card>
      <div className='flex flex-wrap justify-between gap-4 p-6'>
        <div className='flex flex-col gap-2'>
          <Typography variant='h5'>Reporte de Comisiones por Empresa</Typography>
          <Typography variant='body2' color='text.secondary'>
            Una fila por empresa, para ver cuáles son más rentables.
          </Typography>
        </div>
      </div>

      {message && (
        <Alert severity='info' className='mx-6 mb-4' onClose={() => setMessage(null)}>
          {message}
        </Alert>
      )}

      <div className='flex flex-wrap gap-4 px-6 pb-4 items-center justify-between'>
        <div className='flex flex-wrap gap-4 items-center'>
          <CustomTextField
            select
            label='Estado empresa'
            value={companyStatusFilter}
            onChange={e => {
              setCompanyStatusFilter(e.target.value)
              setCompanyFilter('all')
              setCurrentPage(1)
            }}
            sx={{ minWidth: 150 }}
          >
            <MenuItem value='all'>Todas</MenuItem>
            <MenuItem value='true'>Habilitadas</MenuItem>
            <MenuItem value='false'>Deshabilitadas</MenuItem>
          </CustomTextField>

          <CustomTextField
            select
            label='Empresa'
            value={companyFilter}
            onChange={e => {
              setCompanyFilter(e.target.value)
              setCurrentPage(1)
            }}
            sx={{ minWidth: 170 }}
          >
            <MenuItem value='all'>Todas</MenuItem>
            {(companiesForFilter || []).map(company => (
              <MenuItem key={company.id} value={String(company.id)}>
                {company.name}
              </MenuItem>
            ))}
          </CustomTextField>

          <CustomTextField
            type='date'
            label='Fecha inicio'
            value={startDateInput}
            onChange={e => setStartDateInput(e.target.value)}
            InputLabelProps={{ shrink: true }}
            sx={{ width: 150 }}
          />

          <CustomTextField
            type='date'
            label='Fecha Final'
            value={endDateInput}
            onChange={e => setEndDateInput(e.target.value)}
            InputLabelProps={{ shrink: true }}
            sx={{ width: 150 }}
          />

          <CustomTextField
            select
            label='Estado'
            value={travelStatusFilter}
            onChange={e => {
              setTravelStatusFilter(e.target.value)
              setCurrentPage(1)
            }}
            sx={{ minWidth: 140 }}
            helperText='Estado de las salidas'
          >
            <MenuItem value='all'>Todas</MenuItem>
            <MenuItem value='active'>Vigentes</MenuItem>
            <MenuItem value='closed'>Cerradas</MenuItem>
          </CustomTextField>

          <DebouncedInput
            placeholder='Buscar empresa...'
            value={searchQuery}
            onChange={value => {
              const newValue = String(value)

              if (newValue !== searchQuery) {
                setSearchQuery(newValue)
                setCurrentPage(1)
              }
            }}
            debounce={500}
            size='small'
            sx={{ minWidth: 180 }}
          />

          <Button
            variant='contained'
            color='success'
            startIcon={
              generateMutation.isPending ? (
                <CircularProgress size={16} color='inherit' />
              ) : (
                <i className='tabler-refresh' />
              )
            }
            onClick={() =>
              generateMutation.mutate(undefined, {
                onSuccess: result =>
                  setMessage(
                    result.created > 0
                      ? `Se ${result.created === 1 ? 'generó' : 'generaron'} ${result.created} ${
                          result.created === 1 ? 'comisión' : 'comisiones'
                        }`
                      : 'No hay viajes nuevos para generar'
                  ),
                onError: () => setMessage('No se pudieron generar las comisiones')
              })
            }
            disabled={generateMutation.isPending}
          >
            Generar comisiones
          </Button>

          <Button
            variant='outlined'
            startIcon={
              isDownloading ? <CircularProgress size={16} color='inherit' /> : <i className='tabler-download' />
            }
            onClick={handleDownloadPdf}
            disabled={isDownloading}
          >
            {isDownloading ? 'Generando...' : 'Descargar PDF'}
          </Button>

          <Button
            variant='outlined'
            color='info'
            startIcon={<i className='tabler-chart-bar' />}
            onClick={() => setChartOpen(true)}
            disabled={rows.length === 0}
          >
            Gráfico
          </Button>
        </div>

        <Box display='flex' flexDirection='column' gap={0.5} alignItems='flex-end'>
          <Typography variant='body2' fontWeight={600}>
            TOTAL COMISION APP{' '}
            <Typography component='span' color='primary.main' fontWeight={600}>
              {formatCurrency(totals?.total_commission_app || '0')}
            </Typography>
          </Typography>
          <Typography variant='body2' fontWeight={600}>
            TOTAL PLATAFORMA{' '}
            <Typography component='span' color='warning.main' fontWeight={600}>
              {formatCurrency(totals?.total_platform || '0')}
            </Typography>
          </Typography>
          <Typography variant='body2' fontWeight={600}>
            TOTAL SALDO{' '}
            <Typography
              component='span'
              color={parseFloat(totals?.total_balance || '0') < 0 ? 'error.main' : 'success.main'}
              fontWeight={600}
            >
              {formatCurrency(totals?.total_balance || '0')}
            </Typography>
          </Typography>
        </Box>
      </div>

      <div className='overflow-x-auto'>
        <table className={tableStyles.table}>
          <thead>
            {table.getHeaderGroups().map(headerGroup => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map(header => (
                  <th
                    key={header.id}
                    className={classnames({
                      'text-center': (header.column.columnDef.meta as any)?.align === 'center',
                      'text-right': (header.column.columnDef.meta as any)?.align === 'right'
                    })}
                  >
                    {flexRender(header.column.columnDef.header, header.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className='text-center py-10'>
                  <Typography color='text.secondary'>No hay empresas para los filtros seleccionados</Typography>
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map(row => (
                <tr key={row.id}>
                  {row.getVisibleCells().map(cell => (
                    <td
                      key={cell.id}
                      className={classnames({
                        'text-center': (cell.column.columnDef.meta as any)?.align === 'center',
                        'text-right': (cell.column.columnDef.meta as any)?.align === 'right'
                      })}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className='flex flex-wrap justify-between items-center gap-4 p-6'>
        <Box display='flex' alignItems='center' gap={3}>
          <Typography variant='body2' color='text.secondary'>
            {meta ? `Mostrando ${rows.length} de ${meta.total} empresas` : ''}
          </Typography>
          <CustomTextField
            select
            value={pageSize}
            onChange={e => {
              setPageSize(Number(e.target.value))
              setCurrentPage(1)
            }}
            sx={{ width: 90 }}
            size='small'
          >
            <MenuItem value={10}>10</MenuItem>
            <MenuItem value={25}>25</MenuItem>
            <MenuItem value={50}>50</MenuItem>
          </CustomTextField>
        </Box>

        <Box display='flex' flexDirection='column' alignItems='flex-end' gap={1}>
          <Pagination
            count={meta?.lastPage || 1}
            page={currentPage}
            onChange={(_, page) => setCurrentPage(page)}
            color='primary'
            shape='rounded'
            showFirstButton
            showLastButton
          />
          {response?.generatedAt && (
            <Typography variant='caption' color='text.secondary'>
              Actualizado {formatGeneratedAt(response.generatedAt)}
            </Typography>
          )}
        </Box>
      </div>

      <CommissionsByCompanyChartModal
        open={chartOpen}
        onClose={() => setChartOpen(false)}
        data={rows}
        totals={totals}
      />
    </Card>
  )
}

export default ComisionesEmpresaTable
