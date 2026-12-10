'use client'

import { useEffect, useMemo, useState } from 'react'

import Card from '@mui/material/Card'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Checkbox from '@mui/material/Checkbox'
import TablePagination from '@mui/material/TablePagination'
import MenuItem from '@mui/material/MenuItem'
import Typography from '@mui/material/Typography'
import Box from '@mui/material/Box'
import CircularProgress from '@mui/material/CircularProgress'
import Alert from '@mui/material/Alert'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import type { TextFieldProps } from '@mui/material/TextField'
import classnames from 'classnames'
import { rankItem } from '@tanstack/match-sorter-utils'
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
  getFilteredRowModel,
  getFacetedRowModel,
  getFacetedUniqueValues,
  getFacetedMinMaxValues,
  getPaginationRowModel,
  getSortedRowModel
} from '@tanstack/react-table'
import type { ColumnDef, FilterFn } from '@tanstack/react-table'
import { Pagination } from '@mui/material'

import CustomTextField from '@core/components/mui/TextField'
import tableStyles from '@core/styles/table.module.css'
import {
  useCashiers,
  useCreateCashier,
  useUpdateCashier,
  useDeleteCashier,
  useChangePasswordCashier
} from '@/hooks/useCashiers'
import { useReset2FA } from '@/hooks/useTwoFactor'
import type { Cashier, CreateCashierDto, UpdateCashierDto } from '@/types/api/cashiers'
import CreateCashierDialog from '@/views/Dashboard/Cajeros/components/CreateCashierDialog'
import ChangePasswordDialog from '@/views/Dashboard/Cajeros/components/ChangePasswordDialog'
import DeleteCashierDialog from '@/views/Dashboard/Cajeros/components/DeleteCashierDialog'
import Reset2FADialog from '@/components/dialogs/Reset2FADialog'
import PasswordConfirmDialog from '@/components/dialogs/PasswordConfirmDialog'
import { useSnackbar } from '@/contexts/SnackbarContext'
import { usePermissions } from '@/hooks/usePermissions'

type CashierWithActionsType = Cashier & {
  actions?: string
}

const fuzzyFilter: FilterFn<any> = (row, columnId, value, addMeta) => {
  const itemRank = rankItem(row.getValue(columnId), value)

  addMeta({ itemRank })

  return itemRank.passed
}

const DebouncedInput = ({
  value: initialValue,
  onChange,
  debounce = 500,
  ...props
}: {
  value: string | number
  onChange: (value: string | number) => void
  debounce?: number
} & Omit<TextFieldProps, 'onChange'>) => {
  const [value, setValue] = useState(initialValue)

  useEffect(() => {
    setValue(initialValue)
  }, [initialValue])

  useEffect(() => {
    const timeout = setTimeout(() => {
      onChange(value)
    }, debounce)

    return () => clearTimeout(timeout)
  }, [value])

  return <CustomTextField {...props} value={value} onChange={e => setValue(e.target.value)} />
}

const columnHelper = createColumnHelper<CashierWithActionsType>()

// Mapeo de roles a etiquetas en español (igual que en CreateCashierDialog)
const roleLabels: Record<string, string> = {
  CASHIER: 'Cajero Completo',
  CASHIER_TRIPS: 'Cajero Creador',
  CASHIER_SELLER: 'Cajero Vendedor',
  COMPANY_ADMIN: 'Administrador de Empresa',
  SUPER_ADMIN: 'Super Administrador'
}

// Tipo para acción pendiente que requiere confirmación de contraseña
type PendingAction =
  | { type: 'updateCashier'; data: UpdateCashierDto; officeId: number }
  | { type: 'changePassword'; newPassword: string }

const CashiersTable = () => {
  const [rowSelection, setRowSelection] = useState({})
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [searchQuery, setSearchQuery] = useState('')
  const [enabledFilter, setEnabledFilter] = useState<string>('true')
  const [officeFilter, setOfficeFilter] = useState<string>('all')
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [reset2FADialogOpen, setReset2FADialogOpen] = useState(false)
  const [selectedCashier, setSelectedCashier] = useState<Cashier | null>(null)
  const [passwordConfirmDialogOpen, setPasswordConfirmDialogOpen] = useState(false)
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [isConfirming, setIsConfirming] = useState(false)

  const enabledParam: boolean | 'all' = enabledFilter === 'all' ? 'all' : enabledFilter === 'true'

  const queryParams = useMemo(() => ({ enabledStatus: enabledParam }), [enabledParam])

  const { data: cashiers, isLoading, error } = useCashiers(queryParams)
  const createMutation = useCreateCashier()
  const updateMutation = useUpdateCashier()
  const deleteMutation = useDeleteCashier()
  const changePasswordMutation = useChangePasswordCashier()
  const reset2FAMutation = useReset2FA()
  const { showSuccess, showError } = useSnackbar()
  const { canCreate, canUpdate, canDelete } = usePermissions().getCRUDPermissions('CASHIER')

  const data = cashiers || []

  // Oficinas de la lista actual, para el desplegable
  const officeOptions = useMemo(() => {
    const byId = new Map<string, string>()

    data.forEach(cashier => {
      if (cashier.office?.id) {
        byId.set(String(cashier.office.id), cashier.office.name)
      }
    })

    return Array.from(byId, ([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name))
  }, [data])

  const filteredData = useMemo(
    () => (officeFilter === 'all' ? data : data.filter(cashier => String(cashier.office?.id) === officeFilter)),
    [data, officeFilter]
  )

  const handleCreateCashier = async (data: CreateCashierDto | UpdateCashierDto, officeId: number) => {
    try {
      await createMutation.mutateAsync(data as CreateCashierDto)
      setCreateDialogOpen(false)
      showSuccess('Cajero creado correctamente')
    } catch (error: any) {
      console.error('Error al crear cajero:', error)
      showError(error?.response?.data?.message || 'Error al crear cajero')
    }
  }

  const handleEditCashier = (cashier: Cashier) => {
    setSelectedCashier(cashier)
    setEditDialogOpen(true)
  }

  const handleUpdateCashier = (data: CreateCashierDto | UpdateCashierDto, officeId: number) => {
    // Guardar la acción pendiente y pedir contraseña
    setPendingAction({ type: 'updateCashier', data: data as UpdateCashierDto, officeId })
    setEditDialogOpen(false)
    setPasswordConfirmDialogOpen(true)
  }

  const handleChangePassword = (cashier: Cashier) => {
    setSelectedCashier(cashier)
    setPasswordDialogOpen(true)
  }

  const handlePasswordSubmit = (password: string) => {
    // Guardar la acción pendiente y pedir contraseña del admin
    setPendingAction({ type: 'changePassword', newPassword: password })
    setPasswordDialogOpen(false)
    setPasswordConfirmDialogOpen(true)
  }

  const handlePasswordConfirm = async (currentPassword: string) => {
    if (!selectedCashier || !pendingAction) return

    setIsConfirming(true)
    setPasswordError(null)

    try {
      if (pendingAction.type === 'updateCashier') {
        await updateMutation.mutateAsync({
          cashierId: selectedCashier.id,
          cashierData: { ...pendingAction.data, currentPassword },
          officeData: pendingAction.officeId,
          originalOffice: selectedCashier.office?.id
        })
        showSuccess('Cajero actualizado correctamente')
      } else if (pendingAction.type === 'changePassword') {
        await changePasswordMutation.mutateAsync({
          id: selectedCashier.id,
          password: pendingAction.newPassword,
          currentPassword
        })
        showSuccess('Contraseña cambiada correctamente')
      }

      setPasswordConfirmDialogOpen(false)
      setPendingAction(null)
      setSelectedCashier(null)
    } catch (error: any) {
      console.error('Error en acción:', error)

      if (error?.response?.status === 403 && error?.response?.data?.error === 'TWO_FACTOR_REQUIRED') {
        setPasswordConfirmDialogOpen(false)
        setPendingAction(null)
        showError('Para esta acción, primero activa la verificación en dos pasos desde tu perfil')

        return
      }

      if (error?.response?.status === 400 && error?.response?.data?.error === 'INVALID_PASSWORD') {
        setPasswordError('La contraseña no es correcta')

        return
      }

      showError(error?.response?.data?.message || 'Error al ejecutar la acción')
    } finally {
      setIsConfirming(false)
    }
  }

  const handlePasswordConfirmClose = () => {
    setPasswordConfirmDialogOpen(false)
    setPendingAction(null)
    setPasswordError(null)
    setSelectedCashier(null)
  }

  const handleDeleteCashier = (cashier: Cashier) => {
    setSelectedCashier(cashier)
    setDeleteDialogOpen(true)
  }

  const handleDeleteConfirm = async () => {
    if (!selectedCashier) return

    try {
      await deleteMutation.mutateAsync(selectedCashier.id)
      setDeleteDialogOpen(false)
      setSelectedCashier(null)
      showSuccess('Cajero deshabilitado correctamente')
    } catch (error: any) {
      console.error('Error al deshabilitar cajero:', error)
      showError(error?.response?.data?.message || 'Error al deshabilitar cajero')
    }
  }

  const handleReset2FA = (cashier: Cashier) => {
    setSelectedCashier(cashier)
    setReset2FADialogOpen(true)
  }

  const handleReset2FAConfirm = async (currentPassword: string) => {
    if (!selectedCashier) return

    setPasswordError(null)

    try {
      await reset2FAMutation.mutateAsync({ userId: String(selectedCashier.id), currentPassword })
      setReset2FADialogOpen(false)
      setSelectedCashier(null)
      showSuccess(`Verificación en dos pasos restablecida para ${selectedCashier.fullName}`)
    } catch (error: any) {
      console.error('Error al restablecer 2FA:', error)

      if (error?.response?.status === 403 && error?.response?.data?.error === 'TWO_FACTOR_REQUIRED') {
        setReset2FADialogOpen(false)
        setSelectedCashier(null)
        showError('Para esta acción, primero activa la verificación en dos pasos desde tu perfil')

        return
      }

      if (error?.response?.status === 400 && error?.response?.data?.error === 'INVALID_PASSWORD') {
        setPasswordError('La contraseña no es correcta')

        return
      }

      showError(error?.response?.data?.message || 'Error al restablecer verificación en dos pasos')
    }
  }

  const columns = useMemo<ColumnDef<CashierWithActionsType, any>[]>(
    () => [
      columnHelper.accessor('actions', {
        header: 'Acciones',
        cell: ({ row }) => {
          const isDisabled = !row.original.enabled

          if (isDisabled) {
            return (
              <Typography variant='caption' color='text.disabled' fontStyle='italic'>
                Sin acciones
              </Typography>
            )
          }

          return (
            <div className='flex items-center gap-1'>
              {canUpdate && (
                <Tooltip title='Editar'>
                  <IconButton size='small' onClick={() => handleEditCashier(row.original)} color='primary'>
                    <i className='tabler-edit' />
                  </IconButton>
                </Tooltip>
              )}
              {canUpdate && (
                <Tooltip title='Cambiar Contraseña'>
                  <IconButton size='small' onClick={() => handleChangePassword(row.original)} color='warning'>
                    <i className='tabler-key' />
                  </IconButton>
                </Tooltip>
              )}
              {canUpdate && row.original.isTwoFactorEnabled && (
                <Tooltip title='Restablecer 2FA'>
                  <IconButton
                    size='small'
                    onClick={() => handleReset2FA(row.original)}
                    color='secondary'
                    disabled={reset2FAMutation.isPending}
                  >
                    <i className='tabler-shield-off' />
                  </IconButton>
                </Tooltip>
              )}
              {canDelete && (
                <Tooltip title='Deshabilitar'>
                  <IconButton size='small' onClick={() => handleDeleteCashier(row.original)} color='warning'>
                    <i className='tabler-ban' />
                  </IconButton>
                </Tooltip>
              )}
            </div>
          )
        },
        enableSorting: false
      }),
      columnHelper.accessor('fullName', {
        header: 'Cajero',
        cell: ({ row }) => (
          <div className='flex items-center gap-2'>
            <Box
              sx={{
                width: 40,
                height: 40,
                borderRadius: '50%',
                bgcolor: 'success.main',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                fontWeight: 'bold'
              }}
            >
              {row.original.fullName?.charAt(0).toUpperCase() || '?'}
            </Box>
            <div className='flex flex-col'>
              <Typography className='font-medium' color='text.primary'>
                {row.original.fullName || '-'}
              </Typography>
              <Typography variant='caption' color='text.secondary'>
                {row.original.email || '-'}
              </Typography>
            </div>
          </div>
        )
      }),
      columnHelper.accessor('ci', {
        header: 'CI',
        cell: ({ row }) => (
          <div className='flex items-center gap-1'>
            <i className='tabler-id' style={{ fontSize: '16px', color: 'var(--mui-palette-text-secondary)' }} />
            <Typography variant='body2'>{row.original.ci || '-'}</Typography>
          </div>
        )
      }),
      columnHelper.accessor('phone', {
        header: 'Teléfono',
        cell: ({ row }) => (
          <div className='flex items-center gap-1'>
            <i className='tabler-phone' style={{ fontSize: '16px', color: 'var(--mui-palette-success-main)' }} />
            <Typography variant='body2'>{row.original.phone || '-'}</Typography>
          </div>
        )
      }),
      columnHelper.accessor('rol', {
        header: 'Rol',
        cell: ({ row }) =>
          row.original.rol ? (
            <Chip
              label={roleLabels[row.original.rol.name] || row.original.rol.name}
              color={row.original.rol.isStatic ? 'primary' : 'secondary'}
              variant='tonal'
              size='small'
            />
          ) : (
            <Chip label='Sin Rol' color='default' variant='outlined' size='small' />
          )
      }),
      columnHelper.accessor('office', {
        header: 'Oficina',
        cell: ({ row }) =>
          row.original.office ? (
            <div className='flex flex-col gap-1'>
              <div className='flex items-center gap-1'>
                <i className='tabler-building' style={{ fontSize: '16px', color: 'var(--mui-palette-primary-main)' }} />
                <Typography variant='body2' fontWeight='medium'>
                  {row.original.office.name}
                </Typography>
              </div>
              {row.original.office.place && (
                <div className='flex items-center gap-1 ml-5'>
                  <i
                    className='tabler-map-pin'
                    style={{ fontSize: '14px', color: 'var(--mui-palette-text-secondary)' }}
                  />
                  <Typography variant='caption' color='text.secondary'>
                    {row.original.office.place.name}
                  </Typography>
                </div>
              )}
            </div>
          ) : (
            <Chip label='Sin Oficina' color='default' variant='outlined' size='small' />
          )
      })
    ],
    [canUpdate, canDelete]
  )

  const table = useReactTable({
    data: filteredData,
    columns,
    filterFns: {
      fuzzy: fuzzyFilter
    },
    state: {
      rowSelection,
      globalFilter: searchQuery
    },
    enableRowSelection: true,
    globalFilterFn: fuzzyFilter,
    onRowSelectionChange: setRowSelection,
    onGlobalFilterChange: setSearchQuery,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getFacetedRowModel: getFacetedRowModel(),
    getFacetedUniqueValues: getFacetedUniqueValues(),
    getFacetedMinMaxValues: getFacetedMinMaxValues()
  })

  const totalRecords = table.getFilteredRowModel().rows.length

  if (isLoading) {
    return (
      <Box display='flex' justifyContent='center' alignItems='center' minHeight='400px'>
        <CircularProgress />
      </Box>
    )
  }

  if (error) {
    return <Alert severity='error'>Error al cargar los cajeros. Por favor, intenta nuevamente.</Alert>
  }

  return (
    <Box>
      <Card>
        <div className='flex flex-wrap justify-between gap-4 p-6'>
          <div className='flex flex-col gap-2'>
            <Typography variant='h4'>Lista de Cajeros</Typography>
          </div>

          {canCreate && (
            <div className='flex max-sm:flex-col items-start sm:items-center gap-4 max-sm:is-full'>
              <Button
                variant='contained'
                color='primary'
                onClick={() => setCreateDialogOpen(true)}
                startIcon={<i className='tabler-plus' />}
              >
                Nuevo Cajero
              </Button>
            </div>
          )}
        </div>

        <div className='flex flex-wrap justify-between gap-4 px-6 pb-6'>
          <div className='flex flex-wrap gap-4 items-center'>
            <DebouncedInput
              value={searchQuery}
              onChange={value => {
                setSearchQuery(String(value))
                setCurrentPage(1)
              }}
              placeholder='Buscar cajeros...'
              className='max-sm:is-full min-w-[300px] flex-1 max-w-md'
            />
            <CustomTextField
              select
              value={enabledFilter}
              onChange={e => {
                setEnabledFilter(e.target.value)
                setCurrentPage(1)
              }}
              className='min-w-[150px]'
              size='small'
            >
              <MenuItem value='true'>Habilitados</MenuItem>
              <MenuItem value='false'>Deshabilitados</MenuItem>
            </CustomTextField>
            <CustomTextField
              select
              label='Oficina'
              value={officeFilter}
              onChange={e => {
                setOfficeFilter(e.target.value)
                setCurrentPage(1)
              }}
              className='min-w-[180px]'
              size='small'
            >
              <MenuItem value='all'>Todas</MenuItem>
              {officeOptions.map(option => (
                <MenuItem key={option.id} value={option.id}>
                  {option.name}
                </MenuItem>
              ))}
            </CustomTextField>
          </div>

          <div className='flex max-sm:flex-col items-start sm:items-center gap-4 max-sm:is-full'>
            <CustomTextField
              select
              value={pageSize}
              onChange={e => {
                setPageSize(Number(e.target.value))
                setCurrentPage(1)
              }}
              className='flex-auto max-sm:is-full sm:is-[70px]'
            >
              <MenuItem value='10'>10</MenuItem>
              <MenuItem value='15'>15</MenuItem>
              <MenuItem value='25'>25</MenuItem>
            </CustomTextField>
          </div>
        </div>

        <div className='overflow-x-auto'>
          <table className={tableStyles.table}>
            <thead>
              {table.getHeaderGroups().map(headerGroup => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map(header => (
                    <th key={header.id}>
                      {header.isPlaceholder ? null : (
                        <div
                          className={classnames({
                            'flex items-center': header.column.getIsSorted(),
                            'cursor-pointer select-none': header.column.getCanSort()
                          })}
                          onClick={header.column.getToggleSortingHandler()}
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {{
                            asc: <i className='tabler-chevron-up text-xl' />,
                            desc: <i className='tabler-chevron-down text-xl' />
                          }[header.column.getIsSorted() as 'asc' | 'desc'] ?? null}
                        </div>
                      )}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>

            {table.getFilteredRowModel().rows.length === 0 ? (
              <tbody>
                <tr>
                  <td colSpan={table.getVisibleFlatColumns().length} className='text-center py-8'>
                    <Typography>No hay cajeros disponibles</Typography>
                  </td>
                </tr>
              </tbody>
            ) : (
              <tbody>
                {table
                  .getRowModel()
                  .rows.slice((currentPage - 1) * pageSize, currentPage * pageSize)
                  .map(row => (
                    <tr key={row.id} className={classnames({ selected: row.getIsSelected() })}>
                      {row.getVisibleCells().map(cell => (
                        <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>
                      ))}
                    </tr>
                  ))}
              </tbody>
            )}
          </table>
        </div>

        <TablePagination
          component={() => (
            <div className='flex justify-between items-center flex-wrap pli-6 border-bs bs-auto plb-[12.5px] gap-2'>
              <Typography color='text.disabled'>
                {`Mostrando ${(currentPage - 1) * pageSize + 1} a ${Math.min(currentPage * pageSize, totalRecords)} de ${totalRecords} cajeros`}
              </Typography>
              <Pagination
                shape='rounded'
                color='primary'
                variant='tonal'
                count={Math.ceil(totalRecords / pageSize)}
                page={currentPage}
                onChange={(_, page) => setCurrentPage(page)}
                showFirstButton
                showLastButton
              />
            </div>
          )}
          count={totalRecords}
          rowsPerPage={pageSize}
          page={currentPage - 1}
          onPageChange={() => {}}
        />
      </Card>

      <CreateCashierDialog
        open={createDialogOpen}
        onClose={() => setCreateDialogOpen(false)}
        onSubmit={handleCreateCashier}
        isLoading={createMutation.isPending}
        mode='create'
      />

      <CreateCashierDialog
        open={editDialogOpen}
        onClose={() => {
          setEditDialogOpen(false)
          setSelectedCashier(null)
        }}
        onSubmit={handleUpdateCashier}
        isLoading={updateMutation.isPending}
        cashier={selectedCashier}
        mode='edit'
      />

      <ChangePasswordDialog
        open={passwordDialogOpen}
        onClose={() => {
          setPasswordDialogOpen(false)
          setSelectedCashier(null)
        }}
        onSubmit={handlePasswordSubmit}
        isLoading={changePasswordMutation.isPending}
        userName={selectedCashier?.fullName}
      />

      <DeleteCashierDialog
        open={deleteDialogOpen}
        onClose={() => {
          setDeleteDialogOpen(false)
          setSelectedCashier(null)
        }}
        onConfirm={handleDeleteConfirm}
        isLoading={deleteMutation.isPending}
        cashier={selectedCashier}
      />

      <Reset2FADialog
        open={reset2FADialogOpen}
        onClose={() => {
          setReset2FADialogOpen(false)
          setSelectedCashier(null)
          setPasswordError(null)
        }}
        onConfirm={handleReset2FAConfirm}
        isLoading={reset2FAMutation.isPending}
        userName={selectedCashier?.fullName || null}
        userEmail={selectedCashier?.email}
        error={passwordError}
      />

      <PasswordConfirmDialog
        open={passwordConfirmDialogOpen}
        onClose={handlePasswordConfirmClose}
        onConfirm={handlePasswordConfirm}
        title='Confirmar cambios'
        description='Ingresa tu contraseña para confirmar los cambios.'
        isLoading={isConfirming}
        error={passwordError}
      />
    </Box>
  )
}

export default CashiersTable
