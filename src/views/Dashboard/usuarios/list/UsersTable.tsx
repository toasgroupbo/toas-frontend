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
import { useUsers, useCreateUser, useUpdateUser, useDeleteUser, useChangePassword } from '@/hooks/useUsers'
import { useReset2FA } from '@/hooks/useTwoFactor'
import type { User, CreateUserDto, UpdateUserDto } from '@/types/api/users'
import CreateUserDialog from '@/views/Dashboard/usuarios/components/CreateUserDialog'
import EditCompanyAdminDialog from '@/views/Dashboard/usuarios/components/EditCompanyAdminDialog'
import ChangePasswordDialog from '@/views/Dashboard/usuarios/components/ChangePasswordDialog'
import DeleteUserDialog from '@/views/Dashboard/usuarios/components/DeleteUserDialog'
import Reset2FADialog from '@/components/dialogs/Reset2FADialog'
import PasswordConfirmDialog from '@/components/dialogs/PasswordConfirmDialog'
import { useSnackbar } from '@/contexts/SnackbarContext'
import { usePermissions } from '@/hooks/usePermissions'
import { useAuth } from '@/contexts/AuthContext'

const getRoleDisplayName = (roleName: string): string => {
  const roleNames: Record<string, string> = {
    SUPER_ADMIN: 'Super Administrador',
    COMPANY_ADMIN: 'Administrador de Empresa',
    OFFICE_ADMIN: 'Administrador de Oficina',
    CASHIER: 'Cajero',
    CUSTOMER: 'Cliente'
  }

  return roleNames[roleName] || roleName
}

type UserWithActionsType = User & {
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

const columnHelper = createColumnHelper<UserWithActionsType>()

// Tipo para acción pendiente que requiere confirmación de contraseña
type PendingAction =
  | { type: 'updateUser'; data: UpdateUserDto }
  | { type: 'updateCompanyAdmin'; data: UpdateUserDto }
  | { type: 'changePassword'; newPassword: string }

const UsersTable = () => {
  const [rowSelection, setRowSelection] = useState({})
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [searchQuery, setSearchQuery] = useState('')
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [editCompanyAdminDialogOpen, setEditCompanyAdminDialogOpen] = useState(false)
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [reset2FADialogOpen, setReset2FADialogOpen] = useState(false)
  const [selectedUser, setSelectedUser] = useState<User | null>(null)
  const [passwordConfirmDialogOpen, setPasswordConfirmDialogOpen] = useState(false)
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [isConfirming, setIsConfirming] = useState(false)

  const { data: users, isLoading, error } = useUsers()
  const createMutation = useCreateUser()
  const updateMutation = useUpdateUser()
  const deleteMutation = useDeleteUser()
  const changePasswordMutation = useChangePassword()
  const reset2FAMutation = useReset2FA()
  const { showSuccess, showError } = useSnackbar()
  const { canCreate, canUpdate, canDelete } = usePermissions().getCRUDPermissions('USER')

  const [data, setData] = useState<User[]>([])

  useEffect(() => {
    if (users) {
      setData(users)
    }
  }, [users])

  const handleCreateUser = async (data: CreateUserDto | UpdateUserDto) => {
    try {
      await createMutation.mutateAsync(data as CreateUserDto)
      setCreateDialogOpen(false)
      showSuccess('Usuario creado correctamente')
    } catch (error: any) {
      console.error('Error al crear usuario:', error)
      showError(error?.response?.data?.message || 'Error al crear usuario')
    }
  }

  const handleEditUser = (user: User) => {
    setSelectedUser(user)

    // If user is Company Admin, use dedicated dialog
    if (user.rol?.name === 'COMPANY_ADMIN') {
      setEditCompanyAdminDialogOpen(true)
    } else {
      setEditDialogOpen(true)
    }
  }

  const handleUpdateUser = (data: CreateUserDto | UpdateUserDto) => {
    // Guardar la acción pendiente y pedir contraseña
    setPendingAction({ type: 'updateUser', data: data as UpdateUserDto })
    setEditDialogOpen(false)
    setPasswordConfirmDialogOpen(true)
  }

  const handleUpdateCompanyAdmin = (data: UpdateUserDto) => {
    // Guardar la acción pendiente y pedir contraseña
    setPendingAction({ type: 'updateCompanyAdmin', data })
    setEditCompanyAdminDialogOpen(false)
    setPasswordConfirmDialogOpen(true)
  }

  const handleChangePassword = (user: User) => {
    setSelectedUser(user)
    setPasswordDialogOpen(true)
  }

  const handlePasswordSubmit = (password: string) => {
    // Guardar la acción pendiente y pedir contraseña del admin
    setPendingAction({ type: 'changePassword', newPassword: password })
    setPasswordDialogOpen(false)
    setPasswordConfirmDialogOpen(true)
  }

  const handlePasswordConfirm = async (currentPassword: string) => {
    if (!selectedUser || !pendingAction) return

    setIsConfirming(true)
    setPasswordError(null)

    try {
      if (pendingAction.type === 'updateUser') {
        await updateMutation.mutateAsync({
          id: selectedUser.id,
          data: { ...pendingAction.data, currentPassword }
        })
        showSuccess('Usuario actualizado correctamente')
      } else if (pendingAction.type === 'updateCompanyAdmin') {
        await updateMutation.mutateAsync({
          id: selectedUser.id,
          data: { ...pendingAction.data, currentPassword }
        })
        showSuccess('Admin de Empresa actualizado correctamente')
      } else if (pendingAction.type === 'changePassword') {
        await changePasswordMutation.mutateAsync({
          id: selectedUser.id,
          password: pendingAction.newPassword,
          currentPassword
        })
        showSuccess('Contraseña cambiada correctamente')
      }

      setPasswordConfirmDialogOpen(false)
      setPendingAction(null)
      setSelectedUser(null)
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
    setSelectedUser(null)
  }

  const handleDeleteUser = (user: User) => {
    setSelectedUser(user)
    setDeleteDialogOpen(true)
  }

  const handleDeleteConfirm = async () => {
    if (!selectedUser) return

    try {
      await deleteMutation.mutateAsync(selectedUser.id)
      setDeleteDialogOpen(false)
      setSelectedUser(null)
      showSuccess('Usuario eliminado correctamente')
    } catch (error: any) {
      console.error('Error al eliminar usuario:', error)
      showError(error?.response?.data?.message || 'Error al eliminar usuario')
    }
  }

  const handleReset2FA = (user: User) => {
    setSelectedUser(user)
    setReset2FADialogOpen(true)
  }

  const handleReset2FAConfirm = async (currentPassword: string) => {
    if (!selectedUser) return

    setPasswordError(null)

    try {
      await reset2FAMutation.mutateAsync({ userId: selectedUser.id, currentPassword })
      setReset2FADialogOpen(false)
      setSelectedUser(null)
      showSuccess(`Verificación en dos pasos restablecida para ${selectedUser.fullName}`)
    } catch (error: any) {
      console.error('Error al restablecer 2FA:', error)

      if (error?.response?.status === 403 && error?.response?.data?.error === 'TWO_FACTOR_REQUIRED') {
        setReset2FADialogOpen(false)
        setSelectedUser(null)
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

  const columns = useMemo<ColumnDef<UserWithActionsType, any>[]>(
    () => [
      columnHelper.accessor('actions', {
        header: 'Acciones',
        cell: ({ row }) => {
          const isSuperAdmin = row.original.rol?.name === 'SUPER_ADMIN'
          const isCompanyAdmin = row.original.rol?.name === 'COMPANY_ADMIN'
          const cannotDelete = isSuperAdmin || isCompanyAdmin
          const noActions = isSuperAdmin || isCompanyAdmin

          return (
            <div className='flex items-center gap-1'>
              {!noActions && canUpdate && (
                <Tooltip title='Editar'>
                  <IconButton size='small' onClick={() => handleEditUser(row.original)} color='primary'>
                    <i className='tabler-edit' />
                  </IconButton>
                </Tooltip>
              )}
              {!noActions && canUpdate && (
                <Tooltip title='Cambiar Contraseña'>
                  <IconButton size='small' onClick={() => handleChangePassword(row.original)} color='warning'>
                    <i className='tabler-key' />
                  </IconButton>
                </Tooltip>
              )}
              {!noActions && canUpdate && row.original.isTwoFactorEnabled && (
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
              {!cannotDelete && canDelete && (
                <Tooltip title='Eliminar'>
                  <IconButton size='small' onClick={() => handleDeleteUser(row.original)} color='error'>
                    <i className='tabler-trash' />
                  </IconButton>
                </Tooltip>
              )}
              {noActions && <Chip label='Sin acciones' size='small' variant='outlined' color='default' />}
            </div>
          )
        },
        enableSorting: false
      }),
      columnHelper.accessor('fullName', {
        header: 'Usuario',
        cell: ({ row }) => (
          <div className='flex items-center gap-2'>
            <Box
              sx={{
                width: 40,
                height: 40,
                borderRadius: '50%',
                bgcolor: 'primary.main',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                fontWeight: 'bold'
              }}
            >
              {row.original.fullName.charAt(0).toUpperCase()}
            </Box>
            <div className='flex flex-col'>
              <Typography className='font-medium' color='text.primary'>
                {row.original.fullName}
              </Typography>
              <Typography variant='caption' color='text.secondary'>
                {row.original.email}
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
            <Typography variant='body2'>{row.original.ci}</Typography>
          </div>
        )
      }),
      columnHelper.accessor('phone', {
        header: 'Teléfono',
        cell: ({ row }) => (
          <div className='flex items-center gap-1'>
            <i className='tabler-phone' style={{ fontSize: '16px', color: 'var(--mui-palette-success-main)' }} />
            <Typography variant='body2'>{row.original.phone}</Typography>
          </div>
        )
      }),
      columnHelper.accessor('rol', {
        header: 'Rol',
        cell: ({ row }) =>
          row.original.rol ? (
            <Chip
              label={getRoleDisplayName(row.original.rol.name)}
              color={row.original.rol.isStatic ? 'primary' : 'secondary'}
              variant='tonal'
              size='small'
              icon={<i className='tabler-shield' style={{ fontSize: '14px' }} />}
            />
          ) : (
            <Chip label='Sin Rol' color='default' variant='outlined' size='small' />
          )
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
    return <Alert severity='error'>Error al cargar los usuarios. Por favor, intenta nuevamente.</Alert>
  }

  return (
    <Box>
      <Card>
        <div className='flex flex-wrap justify-between gap-4 p-6'>
          <div className='flex flex-col gap-2'>
            <Typography variant='h4'>Gestión de Administradores</Typography>
            <Typography variant='body2' color='text.secondary'>
              Administra los usuarios administradores del sistema
            </Typography>
          </div>

          {canCreate && (
            <div className='flex max-sm:flex-col items-start sm:items-center gap-4 max-sm:is-full'>
              <Button
                variant='contained'
                color='primary'
                onClick={() => setCreateDialogOpen(true)}
                startIcon={<i className='tabler-plus' />}
              >
                Nuevo Usuario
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
              placeholder='Buscar usuarios...'
              className='max-sm:is-full min-w-[300px] flex-1 max-w-md'
            />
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
                    <Typography>No hay usuarios disponibles</Typography>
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
                {`Mostrando ${(currentPage - 1) * pageSize + 1} a ${Math.min(currentPage * pageSize, totalRecords)} de ${totalRecords} usuarios`}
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

      <CreateUserDialog
        open={createDialogOpen}
        onClose={() => setCreateDialogOpen(false)}
        onSubmit={handleCreateUser}
        isLoading={createMutation.isPending}
        mode='create'
      />

      <CreateUserDialog
        open={editDialogOpen}
        onClose={() => {
          setEditDialogOpen(false)
          setSelectedUser(null)
        }}
        onSubmit={handleUpdateUser}
        isLoading={updateMutation.isPending}
        user={selectedUser}
        mode='edit'
      />

      <EditCompanyAdminDialog
        open={editCompanyAdminDialogOpen}
        onClose={() => {
          setEditCompanyAdminDialogOpen(false)
          setSelectedUser(null)
        }}
        onSubmit={handleUpdateCompanyAdmin}
        isLoading={updateMutation.isPending}
        user={selectedUser}
      />

      <ChangePasswordDialog
        open={passwordDialogOpen}
        onClose={() => {
          setPasswordDialogOpen(false)
          setSelectedUser(null)
        }}
        onSubmit={handlePasswordSubmit}
        isLoading={changePasswordMutation.isPending}
        userName={selectedUser?.fullName}
      />

      <DeleteUserDialog
        open={deleteDialogOpen}
        onClose={() => {
          setDeleteDialogOpen(false)
          setSelectedUser(null)
        }}
        onConfirm={handleDeleteConfirm}
        isLoading={deleteMutation.isPending}
        user={selectedUser}
      />

      <Reset2FADialog
        open={reset2FADialogOpen}
        onClose={() => {
          setReset2FADialogOpen(false)
          setSelectedUser(null)
          setPasswordError(null)
        }}
        onConfirm={handleReset2FAConfirm}
        isLoading={reset2FAMutation.isPending}
        userName={selectedUser?.fullName || null}
        userEmail={selectedUser?.email}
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

export default UsersTable
