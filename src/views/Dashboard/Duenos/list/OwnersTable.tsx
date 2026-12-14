'use client'

import { useEffect, useMemo, useState } from 'react'

import Card from '@mui/material/Card'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Checkbox from '@mui/material/Checkbox'
import IconButton from '@mui/material/IconButton'
import TablePagination from '@mui/material/TablePagination'
import MenuItem from '@mui/material/MenuItem'
import Typography from '@mui/material/Typography'
import Box from '@mui/material/Box'
import CircularProgress from '@mui/material/CircularProgress'
import Alert from '@mui/material/Alert'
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
import { useOwners, useCreateOwner, useUpdateOwner, useDeleteOwner } from '@/hooks/useOwners'
import { useReset2FA } from '@/hooks/useTwoFactor'
import type { Owner, CreateOwnerDto, UpdateOwnerDto } from '@/types/api/owners'
import { BANCOS_OPTIONS } from '@/types/api/company'
import OwnerDialog from '@/views/Dashboard/Duenos/components/OwnerDialog'
import DeleteOwnerDialog from '@/views/Dashboard/Duenos/components/DeleteOwnerDialog'
import Reset2FADialog from '@/components/dialogs/Reset2FADialog'
import PasswordConfirmDialog from '@/components/dialogs/PasswordConfirmDialog'
import { useSnackbar } from '@/contexts/SnackbarContext'
import { usePermissions } from '@/hooks/usePermissions'

type OwnerWithActionsType = Owner & {
  actions?: string
}

/** Edición de dueño en espera de que el admin confirme con su contraseña. */
type PendingOwnerUpdate = {
  ownerId: string
  userId?: number
  data: UpdateOwnerDto
  newPassword?: string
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

const columnHelper = createColumnHelper<OwnerWithActionsType>()

const OwnersTable = () => {
  const [rowSelection, setRowSelection] = useState({})
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [searchQuery, setSearchQuery] = useState('')
  const [enabledFilter, setEnabledFilter] = useState<string>('true')
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [updateDialogOpen, setUpdateDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [reset2FADialogOpen, setReset2FADialogOpen] = useState(false)
  const [selectedOwner, setSelectedOwner] = useState<Owner | null>(null)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [passwordConfirmOpen, setPasswordConfirmOpen] = useState(false)
  const [pendingUpdate, setPendingUpdate] = useState<PendingOwnerUpdate | null>(null)
  const [isConfirming, setIsConfirming] = useState(false)

  const enabledParam: boolean | 'all' = enabledFilter === 'all' ? 'all' : enabledFilter === 'true'

  const queryParams = useMemo(() => ({ enabledStatus: enabledParam }), [enabledParam])

  const { data: owners, isLoading, error } = useOwners(queryParams)
  const createMutation = useCreateOwner()
  const updateMutation = useUpdateOwner()
  const deleteMutation = useDeleteOwner()
  const reset2FAMutation = useReset2FA()
  const { showSuccess, showError } = useSnackbar()
  const { canCreate, canUpdate, canDelete } = usePermissions().getCRUDPermissions('OWNER')

  const data = owners || []

  const handleCreateOwner = async (data: {
    name: string
    ci: string
    phone: string
    email?: string
    password?: string
    bankAccount: any
  }) => {
    if (!data.email || !data.password) {
      showError('El email y la contraseña son requeridos')

      return
    }

    try {
      await createMutation.mutateAsync({
        name: data.name,
        ci: data.ci,
        phone: data.phone,
        email: data.email,
        password: data.password,
        bankAccount: data.bankAccount
      })
      setCreateDialogOpen(false)
      showSuccess('Dueño creado correctamente')
    } catch (error: any) {
      console.error('Error al crear dueño:', error)
      console.error('📊 Error response data:', error?.response?.data)
      showError(error?.response?.data?.message || 'Error al crear dueño')
    }
  }

  const handleEditOwner = (owner: Owner) => {
    setSelectedOwner(owner)
    setUpdateDialogOpen(true)
  }

  const handleUpdateOwner = async (data: {
    name: string
    ci: string
    phone: string
    newPassword?: string
    bankAccount: any
  }) => {
    if (!selectedOwner) return

    const original = selectedOwner.bankAccount
    const bank = data.bankAccount

    const bankChanged =
      !original ||
      (Object.keys(bank) as Array<keyof typeof bank>).some(key => String(bank[key]) !== String((original as any)[key]))

    const needsPassword = bankChanged || !!data.newPassword?.trim()

    const update: PendingOwnerUpdate = {
      ownerId: selectedOwner.id,
      userId: selectedOwner.users[0]?.id,
      data: {
        name: data.name,
        ci: data.ci,
        phone: data.phone,

        // La cuenta solo viaja si cambió: así editar el teléfono no pide contraseña
        ...(bankChanged ? { bankAccount: bank } : {})
      },
      newPassword: data.newPassword
    }

    // Cambiar la cuenta bancaria o la contraseña del dueño pide confirmar con la tuya
    if (needsPassword) {
      setPendingUpdate(update)
      setUpdateDialogOpen(false)
      setPasswordConfirmOpen(true)

      return
    }

    await runOwnerUpdate(update)
  }

  const runOwnerUpdate = async (update: PendingOwnerUpdate, currentPassword?: string) => {
    try {
      await updateMutation.mutateAsync({
        id: update.ownerId,
        data: update.data,
        userId: update.userId,
        newPassword: update.newPassword,
        currentPassword
      })

      setUpdateDialogOpen(false)
      setPasswordConfirmOpen(false)
      setPendingUpdate(null)
      setSelectedOwner(null)
      showSuccess(
        update.newPassword ? 'Dueño y contraseña actualizados correctamente' : 'Dueño actualizado correctamente'
      )
    } catch (error: any) {
      console.error('Error al actualizar dueño:', error)

      if (error?.response?.status === 403 && error?.response?.data?.error === 'TWO_FACTOR_REQUIRED') {
        setPasswordConfirmOpen(false)
        setPendingUpdate(null)
        showError('Para esta acción, primero activa la verificación en dos pasos desde tu perfil')

        return
      }

      if (error?.response?.status === 400 && error?.response?.data?.error === 'INVALID_PASSWORD') {
        setPasswordError('La contraseña no es correcta')

        return
      }

      showError(error?.response?.data?.message || 'Error al actualizar dueño')
    }
  }

  const handleOwnerPasswordConfirm = async (currentPassword: string) => {
    if (!pendingUpdate) return

    setIsConfirming(true)
    setPasswordError(null)

    try {
      await runOwnerUpdate(pendingUpdate, currentPassword)
    } finally {
      setIsConfirming(false)
    }
  }

  const handleDeleteOwner = (owner: Owner) => {
    setSelectedOwner(owner)
    setDeleteDialogOpen(true)
  }

  const handleConfirmDelete = async () => {
    if (!selectedOwner) return

    try {
      await deleteMutation.mutateAsync(selectedOwner.id)
      setDeleteDialogOpen(false)
      setSelectedOwner(null)
      showSuccess('Dueño deshabilitado correctamente')
    } catch (error: any) {
      console.error('Error al deshabilitar dueño:', error)
      showError(error?.response?.data?.message || 'Error al deshabilitar dueño')
    }
  }

  const handleReset2FA = (owner: Owner) => {
    const user = owner.users?.[0]

    if (!user) {
      showError('Este dueño no tiene usuario asociado')

      return
    }

    setSelectedOwner(owner)
    setReset2FADialogOpen(true)
  }

  const handleReset2FAConfirm = async (currentPassword: string) => {
    if (!selectedOwner) return

    const user = selectedOwner.users?.[0]

    if (!user) return

    setPasswordError(null)

    try {
      await reset2FAMutation.mutateAsync({ userId: String(user.id), currentPassword })
      setReset2FADialogOpen(false)
      setSelectedOwner(null)
      showSuccess(`Verificación en dos pasos restablecida para ${selectedOwner.name}`)
    } catch (error: any) {
      console.error('Error al restablecer 2FA:', error)

      if (error?.response?.status === 403 && error?.response?.data?.error === 'TWO_FACTOR_REQUIRED') {
        setReset2FADialogOpen(false)
        setSelectedOwner(null)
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

  const columns = useMemo<ColumnDef<OwnerWithActionsType, any>[]>(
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
            <div className='flex items-center gap-2'>
              {canUpdate && (
                <Tooltip title='Editar'>
                  <IconButton
                    size='small'
                    onClick={() => handleEditOwner(row.original)}
                    sx={{
                      color: 'primary.main',
                      '&:hover': { backgroundColor: 'primary.light', color: 'white' }
                    }}
                  >
                    <i className='tabler-edit' style={{ fontSize: '18px' }} />
                  </IconButton>
                </Tooltip>
              )}
              {canUpdate && row.original.users?.[0]?.isTwoFactorEnabled && (
                <Tooltip title='Restablecer 2FA'>
                  <IconButton
                    size='small'
                    onClick={() => handleReset2FA(row.original)}
                    disabled={reset2FAMutation.isPending}
                    sx={{
                      color: 'secondary.main',
                      '&:hover': { backgroundColor: 'secondary.light', color: 'white' }
                    }}
                  >
                    <i className='tabler-shield-off' style={{ fontSize: '18px' }} />
                  </IconButton>
                </Tooltip>
              )}
              {canDelete && (
                <Tooltip title='Deshabilitar'>
                  <IconButton
                    size='small'
                    onClick={() => handleDeleteOwner(row.original)}
                    sx={{
                      color: 'warning.main',
                      '&:hover': { backgroundColor: 'warning.light', color: 'white' }
                    }}
                  >
                    <i className='tabler-ban' style={{ fontSize: '18px' }} />
                  </IconButton>
                </Tooltip>
              )}
            </div>
          )
        },
        enableSorting: false
      }),
      columnHelper.accessor('name', {
        header: 'Nombre',
        cell: ({ row }) => (
          <div className='flex flex-col gap-1'>
            <div className='flex items-center gap-1'>
              <i className='tabler-user' style={{ fontSize: '16px', color: 'var(--mui-palette-text-secondary)' }} />
              <Typography className='font-medium' color='text.primary' variant='body2'>
                {row.original.name || '-'}
              </Typography>
            </div>
            <Typography variant='caption' color='text.secondary'>
              CI: {row.original.ci || '-'}
            </Typography>
          </div>
        )
      }),
      {
        id: 'phone',
        header: 'Teléfono',
        cell: ({ row }) => (
          <div className='flex items-center gap-1'>
            <i className='tabler-phone' style={{ fontSize: '16px', color: 'var(--mui-palette-success-main)' }} />
            <Typography variant='body2'>{row.original.phone || '-'}</Typography>
          </div>
        )
      },
      {
        id: 'email',
        header: 'Email',
        cell: ({ row }) => (
          <div className='flex items-center gap-1'>
            <i className='tabler-mail' style={{ fontSize: '16px', color: 'var(--mui-palette-info-main)' }} />
            <Typography variant='body2'>{row.original.users[0]?.email || '-'}</Typography>
          </div>
        )
      },
      columnHelper.accessor('bankAccount', {
        header: 'Banco',
        cell: ({ row }) => {
          const bankAccount = row.original.bankAccount

          if (!bankAccount) {
            return <Typography variant='body2'>Sin cuenta bancaria</Typography>
          }

          const banco = BANCOS_OPTIONS.find(b => b.value === bankAccount.bankCode)

          return (
            <div className='flex flex-col gap-1'>
              <div className='flex items-center gap-1'>
                <i
                  className='tabler-building-bank'
                  style={{ fontSize: '16px', color: 'var(--mui-palette-primary-main)' }}
                />
                <Typography variant='body2' color='text.primary'>
                  {banco?.label || bankAccount.bankCode || '-'}
                </Typography>
              </div>
              <Typography variant='caption' color='text.secondary'>
                {bankAccount.titularName || '-'}
              </Typography>
              <Typography variant='caption' color='text.secondary'>
                Cta: {bankAccount.account || '-'}
              </Typography>
            </div>
          )
        }
      })
    ],
    [canUpdate, canDelete]
  )

  const table = useReactTable({
    data: data,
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
    return <Alert severity='error'>Error al cargar los dueños. Por favor, intenta nuevamente.</Alert>
  }

  return (
    <Box>
      <Card>
        <div className='flex flex-wrap justify-between gap-4 p-6'>
          <div className='flex flex-col gap-2'>
            <Typography variant='h4'>Lista de Dueños</Typography>
          </div>
          {canCreate && (
            <div className='flex max-sm:flex-col items-start sm:items-center gap-4 max-sm:is-full'>
              <Button
                variant='contained'
                color='primary'
                onClick={() => setCreateDialogOpen(true)}
                startIcon={<i className='tabler-plus' />}
              >
                Nuevo Dueño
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
              placeholder='Buscar dueños...'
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
                    <Typography>No hay dueños disponibles</Typography>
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
                {`Mostrando ${(currentPage - 1) * pageSize + 1} a ${Math.min(currentPage * pageSize, totalRecords)} de ${totalRecords} dueños`}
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

      <OwnerDialog
        open={createDialogOpen}
        onClose={() => setCreateDialogOpen(false)}
        onSubmit={handleCreateOwner}
        isLoading={createMutation.isPending}
      />

      <OwnerDialog
        open={updateDialogOpen}
        onClose={() => {
          setUpdateDialogOpen(false)
          setSelectedOwner(null)
        }}
        onSubmit={handleUpdateOwner}
        owner={selectedOwner}
        isLoading={updateMutation.isPending}
        isEdit
      />

      <DeleteOwnerDialog
        open={deleteDialogOpen}
        onClose={() => {
          setDeleteDialogOpen(false)
          setSelectedOwner(null)
        }}
        onConfirm={handleConfirmDelete}
        owner={selectedOwner}
        isLoading={deleteMutation.isPending}
      />

      <PasswordConfirmDialog
        open={passwordConfirmOpen}
        onClose={() => {
          setPasswordConfirmOpen(false)
          setPendingUpdate(null)
          setPasswordError(null)
        }}
        onConfirm={handleOwnerPasswordConfirm}
        title='Confirmar cambios'
        description='Estás cambiando la cuenta bancaria o la contraseña del dueño. Ingresa tu contraseña para confirmar.'
        isLoading={isConfirming}
        error={passwordError}
      />

      <Reset2FADialog
        open={reset2FADialogOpen}
        onClose={() => {
          setReset2FADialogOpen(false)
          setSelectedOwner(null)
          setPasswordError(null)
        }}
        onConfirm={handleReset2FAConfirm}
        isLoading={reset2FAMutation.isPending}
        userName={selectedOwner?.name || null}
        userEmail={selectedOwner?.users?.[0]?.email}
        error={passwordError}
      />
    </Box>
  )
}

export default OwnersTable
