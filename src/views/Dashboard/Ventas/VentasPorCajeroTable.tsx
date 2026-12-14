'use client'

import { useEffect, useMemo, useState } from 'react'

import Card from '@mui/material/Card'
import Typography from '@mui/material/Typography'
import Box from '@mui/material/Box'
import CircularProgress from '@mui/material/CircularProgress'
import Alert from '@mui/material/Alert'
import MenuItem from '@mui/material/MenuItem'
import { Pagination } from '@mui/material'
import classnames from 'classnames'
import { flexRender, getCoreRowModel, useReactTable } from '@tanstack/react-table'
import type { ColumnDef } from '@tanstack/react-table'

import { useSalesByCashier } from '@/hooks/useSalesByCashier'
import { useCashiers } from '@/hooks/useCashiers'
import { usePlaces } from '@/hooks/useOffices'
import type { SalesByCashierRow } from '@/types/api/reports'
import CustomTextField from '@core/components/mui/TextField'
import tableStyles from '@core/styles/table.module.css'

const formatCurrency = (value: string | number) => {
  const num = typeof value === 'string' ? parseFloat(value) : value

  return `Bs. ${(Number.isFinite(num) ? num : 0).toFixed(2)}`
}

/** Celda con la cantidad de asientos arriba y el monto abajo, como la maqueta. */
const SeatsAndAmount = ({ seats, amount, color }: { seats: number; amount: string; color: string }) => (
  <Box>
    <Typography variant='body2' color='text.secondary'>
      {seats} asiento{seats === 1 ? '' : 's'}
    </Typography>
    <Typography variant='body2' fontWeight={600} color={color}>
      {formatCurrency(amount)}
    </Typography>
  </Box>
)

const VentasPorCajeroTable = () => {
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [cashierFilter, setCashierFilter] = useState<string>('all')
  const [originFilter, setOriginFilter] = useState<string>('all')
  const [destinationFilter, setDestinationFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [startDateInput, setStartDateInput] = useState('')
  const [endDateInput, setEndDateInput] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  const { data: cashiers } = useCashiers({ enabledStatus: 'all' })
  const { data: places } = usePlaces()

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

  const filters = useMemo(
    () => ({
      page: currentPage,
      limit: pageSize,
      cashierId: cashierFilter !== 'all' ? Number(cashierFilter) : undefined,
      origin_placeId: originFilter !== 'all' ? Number(originFilter) : undefined,
      destination_placeId: destinationFilter !== 'all' ? Number(destinationFilter) : undefined,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      status: statusFilter !== 'all' ? (statusFilter as 'active' | 'closed') : undefined
    }),
    [currentPage, pageSize, cashierFilter, originFilter, destinationFilter, startDate, endDate, statusFilter]
  )

  const { data: response, isLoading, error } = useSalesByCashier(filters)

  const rows = response?.data || []
  const meta = response?.meta
  const totals = response?.totals

  const columns = useMemo<ColumnDef<SalesByCashierRow, any>[]>(
    () => [
      {
        id: 'cajero',
        header: 'CAJERO',
        cell: ({ row }) => (
          <Typography fontWeight={500} color='text.primary'>
            {row.original.cashierName}
          </Typography>
        ),
        meta: { align: 'left' }
      },
      {
        id: 'origen',
        header: 'ORIGEN',
        cell: ({ row }) => <Typography variant='body2'>{row.original.originPlace || '—'}</Typography>,
        meta: { align: 'left' }
      },
      {
        id: 'destino',
        header: 'DESTINO',
        cell: ({ row }) => <Typography variant='body2'>{row.original.destinationPlace || '—'}</Typography>,
        meta: { align: 'left' }
      },
      {
        id: 'qr',
        header: 'MONTO QR',
        cell: ({ row }) => (
          <SeatsAndAmount seats={row.original.qr_seats} amount={row.original.qr_amount} color='info.main' />
        ),
        meta: { align: 'right' }
      },
      {
        id: 'efectivo',
        header: 'MONTO EFECTIVO',
        cell: ({ row }) => (
          <SeatsAndAmount seats={row.original.cash_seats} amount={row.original.cash_amount} color='warning.main' />
        ),
        meta: { align: 'right' }
      },
      {
        id: 'total',
        header: 'VENDIDO TOTAL',
        cell: ({ row }) => (
          <SeatsAndAmount seats={row.original.total_seats} amount={row.original.total_amount} color='success.main' />
        ),
        meta: { align: 'right' }
      }
    ],
    []
  )

  const table = useReactTable<SalesByCashierRow>({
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
    return <Alert severity='error'>Error al cargar las ventas. Por favor, intenta nuevamente.</Alert>
  }

  return (
    <Card>
      <div className='flex flex-wrap justify-between gap-4 p-6'>
        <div className='flex flex-col gap-2'>
          <Typography variant='h5'>Lista de Cajeros</Typography>
          <Typography variant='body2' color='text.secondary'>
            Ventas de ventanilla por cajero y ruta. Las ventas por la app no entran, porque no las hace un cajero.
          </Typography>
        </div>
      </div>

      <div className='flex flex-wrap gap-4 px-6 pb-4 items-center justify-between'>
        <div className='flex flex-wrap gap-4 items-center'>
          <CustomTextField
            select
            label='Cajero'
            value={cashierFilter}
            onChange={e => {
              setCashierFilter(e.target.value)
              setCurrentPage(1)
            }}
            sx={{ minWidth: 160 }}
          >
            <MenuItem value='all'>Todos</MenuItem>
            {(cashiers || []).map(cashier => (
              <MenuItem key={cashier.id} value={String(cashier.id)}>
                {cashier.fullName}
              </MenuItem>
            ))}
          </CustomTextField>

          <CustomTextField
            select
            label='Origen'
            value={originFilter}
            onChange={e => {
              setOriginFilter(e.target.value)
              setCurrentPage(1)
            }}
            sx={{ minWidth: 150 }}
          >
            <MenuItem value='all'>Todos</MenuItem>
            {(places || []).map(place => (
              <MenuItem key={place.id} value={String(place.id)}>
                {place.name}
              </MenuItem>
            ))}
          </CustomTextField>

          <CustomTextField
            select
            label='Destino'
            value={destinationFilter}
            onChange={e => {
              setDestinationFilter(e.target.value)
              setCurrentPage(1)
            }}
            sx={{ minWidth: 150 }}
          >
            <MenuItem value='all'>Todos</MenuItem>
            {(places || []).map(place => (
              <MenuItem key={place.id} value={String(place.id)}>
                {place.name}
              </MenuItem>
            ))}
          </CustomTextField>

          <CustomTextField
            type='date'
            label='Fecha Inicio'
            value={startDateInput}
            onChange={e => setStartDateInput(e.target.value)}
            InputLabelProps={{ shrink: true }}
            sx={{ width: 150 }}
          />

          <CustomTextField
            type='date'
            label='Fecha Fin'
            value={endDateInput}
            onChange={e => setEndDateInput(e.target.value)}
            InputLabelProps={{ shrink: true }}
            sx={{ width: 150 }}
          />

          <CustomTextField
            select
            label='Estado'
            value={statusFilter}
            onChange={e => {
              setStatusFilter(e.target.value)
              setCurrentPage(1)
            }}
            sx={{ minWidth: 140 }}
            helperText='Estado de la salida'
          >
            <MenuItem value='all'>Todos</MenuItem>
            <MenuItem value='active'>Vigente</MenuItem>
            <MenuItem value='closed'>Cerrado</MenuItem>
          </CustomTextField>
        </div>

        <Box display='flex' flexDirection='column' gap={0.5} alignItems='flex-end'>
          <Typography variant='body2' fontWeight={600}>
            TOTAL ASIENTOS{' '}
            <Typography component='span' color='success.main' fontWeight={600}>
              {totals?.total_seats ?? 0}
            </Typography>
          </Typography>
          <Typography variant='body2' fontWeight={600}>
            TOTAL QR{' '}
            <Typography component='span' color='info.main' fontWeight={600}>
              {formatCurrency(totals?.total_qr || '0')}
            </Typography>
          </Typography>
          <Typography variant='body2' fontWeight={600}>
            TOTAL EFECTIVO{' '}
            <Typography component='span' color='warning.main' fontWeight={600}>
              {formatCurrency(totals?.total_cash || '0')}
            </Typography>
          </Typography>
          <Typography variant='body2' fontWeight={600}>
            TOTAL GENERAL{' '}
            <Typography component='span' color='success.main' fontWeight={600}>
              {formatCurrency(totals?.total_general || '0')}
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
                  <Typography color='text.secondary'>No hay ventas para los filtros seleccionados</Typography>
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
            {meta ? `Mostrando ${rows.length} de ${meta.total} filas` : ''}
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

        <Pagination
          count={meta?.lastPage || 1}
          page={currentPage}
          onChange={(_, page) => setCurrentPage(page)}
          color='primary'
          shape='rounded'
          showFirstButton
          showLastButton
        />
      </div>
    </Card>
  )
}

export default VentasPorCajeroTable
