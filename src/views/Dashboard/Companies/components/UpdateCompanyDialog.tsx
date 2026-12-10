'use client'

import { useState, useEffect } from 'react'

import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'
import IconButton from '@mui/material/IconButton'
import Box from '@mui/material/Box'
import Grid from '@mui/material/Grid2'

import InputAdornment from '@mui/material/InputAdornment'

import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import MenuItem from '@mui/material/MenuItem'
import { useQueryClient } from '@tanstack/react-query'

import CustomTextField from '@core/components/mui/TextField'
import { useUploadImage } from '@/hooks/useUploadImage'
import { useReset2FA } from '@/hooks/useTwoFactor'
import {
  updateCompanySchema,
  type UpdateCompanyFormData,
  type UpdateCompanyFormInput
} from '@/schemas/companySchemas'
import { api } from '@/libs/axios'
import { useSnackbar } from '@/contexts/SnackbarContext'
import Reset2FADialog from '@/components/dialogs/Reset2FADialog'

import {
  BANCOS_OPTIONS,
  BRANCH_OFFICE_OPTIONS,
  DOCUMENT_TYPE_OPTIONS,
  DOCUMENT_EXTENSION_OPTIONS,
  type Company
} from '@/types/api/company'

interface UpdateCompanyDialogProps {
  open: boolean
  onClose: () => void
  onSubmit: (companyId: string, bankAccountId: string, companyData: any, bankAccountData: any) => void
  isLoading?: boolean
  company: Company | null
}

const UpdateCompanyDialog = ({ open, onClose, onSubmit, isLoading, company }: UpdateCompanyDialogProps) => {
  const [logoPreview, setLogoPreview] = useState<string>('')
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [uploadError, setUploadError] = useState<string>('')
  const [isUploading, setIsUploading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [reset2FADialogOpen, setReset2FADialogOpen] = useState(false)
  const [isAdminTwoFactorEnabled, setIsAdminTwoFactorEnabled] = useState(false)
  const [reset2FAPasswordError, setReset2FAPasswordError] = useState<string | null>(null)

  const queryClient = useQueryClient()
  const uploadImageMutation = useUploadImage()
  const reset2FAMutation = useReset2FA()
  const { showSuccess, showError } = useSnackbar()

  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    formState: { errors }
  } = useForm<UpdateCompanyFormInput, any, UpdateCompanyFormData>({
    resolver: zodResolver(updateCompanySchema),
    defaultValues: {
      name: '',
      logo: '',
      commission_app: 10,
      commission_company: 10,
      hours_before_closing: 3,
      bankAccount: {
        bankCode: '',
        account: '',
        titularName: '',
        branchOfficeId: 0,
        documentNumber: '',
        documentType: '',
        documentExtension: ''
      },
      admin: {
        email: '',
        fullName: '',
        ci: '',
        phone: ''
      },
      newPassword: '',
      confirmPassword: ''
    }
  })

  useEffect(() => {
    if (open && company) {
      setIsAdminTwoFactorEnabled(!!company.users[0]?.isTwoFactorEnabled)
      reset({
        name: company.name,
        logo: company.logo,
        commission_app: company.commission_app,
        commission_company: company.commission_company,
        hours_before_closing: company.hours_before_closing,
        bankAccount: {
          bankCode: company.bankAccount.bankCode || '',
          account: company.bankAccount.account || '',
          titularName: company.bankAccount.titularName || '',
          branchOfficeId: company.bankAccount.branchOfficeId || 0,
          documentNumber: company.bankAccount.documentNumber || '',
          documentType: company.bankAccount.documentType || '',
          documentExtension: company.bankAccount.documentExtension || ''
        },
        admin: {
          email: company.users[0]?.email || '',
          fullName: company.users[0]?.fullName || '',
          ci: company.users[0]?.ci || '',
          phone: company.users[0]?.phone || ''
        },
        newPassword: '',
        confirmPassword: ''
      })

      const logoUrl = company.logo.startsWith('http')
        ? company.logo
        : `${process.env.NEXT_PUBLIC_API_URL}${company.logo}`

      setLogoPreview(logoUrl)
      setLogoFile(null)

      setUploadError('')
    }
  }, [open, company, reset])

  const handleReset2FA = async (currentPassword: string) => {
    const admin = company?.users[0]

    if (!admin?.id) {
      showError('No se encontró el administrador de esta empresa')

      return
    }

    setReset2FAPasswordError(null)

    try {
      await reset2FAMutation.mutateAsync({ userId: admin.id, currentPassword })
      setIsAdminTwoFactorEnabled(false)
      setReset2FADialogOpen(false)
      showSuccess(`Verificación en dos pasos restablecida para ${admin.fullName}`)
    } catch (error: any) {
      if (error?.response?.status === 403 && error?.response?.data?.error === 'TWO_FACTOR_REQUIRED') {
        setReset2FADialogOpen(false)
        showError('Para esta acción, primero activa la verificación en dos pasos desde tu perfil')

        return
      }

      if (error?.response?.status === 400 && error?.response?.data?.error === 'INVALID_PASSWORD') {
        setReset2FAPasswordError('La contraseña no es correcta')

        return
      }

      showError(error?.response?.data?.message || 'Error al restablecer verificación en dos pasos')
    }
  }

  const handleLogoChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]

    if (file) {
      if (!file.type.startsWith('image/')) {
        setUploadError('Por favor seleccione una imagen válida')

        return
      }

      if (file.size > 5 * 1024 * 1024) {
        setUploadError('La imagen no debe superar los 5MB')

        return
      }

      setLogoFile(file)
      setUploadError('')

      const reader = new FileReader()

      reader.onloadend = () => {
        setLogoPreview(reader.result as string)
      }

      reader.readAsDataURL(file)
    }
  }

  const handleRemoveLogo = () => {
    if (company) {
      const logoUrl = company.logo.startsWith('http')
        ? company.logo
        : `${process.env.NEXT_PUBLIC_API_URL}${company.logo}`

      setLogoPreview(logoUrl)
      setLogoFile(null)
      setValue('logo', company.logo)
    } else {
      setLogoPreview('')
      setLogoFile(null)
      setValue('logo', '')
    }

    setUploadError('')
  }

  const handleFormSubmit = async (data: UpdateCompanyFormData) => {
    if (!company) {
      setUploadError('Error: No se encontró la información de la empresa')
      console.error('❌ Company is null or undefined')

      return
    }

    if (!company.id) {
      setUploadError('Error: ID de empresa no disponible')
      console.error('❌ Company ID is missing:', company)

      return
    }

    if (!company.bankAccount?.id) {
      setUploadError('Error: ID de cuenta bancaria no disponible')
      console.error('❌ Bank account ID is missing:', company.bankAccount)

      return
    }

    if (!company.users?.[0]?.id) {
      setUploadError('Error: ID de administrador no disponible')
      console.error('❌ Admin ID is missing:', company.users)

      return
    }

    try {
      setIsUploading(true)
      setUploadError('')

      let logoUrl = data.logo || company.logo

      if (logoFile) {
        try {
          logoUrl = await uploadImageMutation.mutateAsync(logoFile)
        } catch (error) {
          console.error('❌ Error al subir imagen:', error)
          setUploadError('Error al subir la imagen. Por favor, intente nuevamente.')
          setIsUploading(false)

          return
        }
      }

      const companyData = {
        name: data.name,
        logo: logoUrl,
        commission_app: data.commission_app,
        commission_company: data.commission_company,
        hours_before_closing: data.hours_before_closing
      }

      const bankAccountData = {
        bankCode: data.bankAccount.bankCode,
        account: data.bankAccount.account,
        titularName: data.bankAccount.titularName,
        branchOfficeId: data.bankAccount.branchOfficeId,
        documentNumber: data.bankAccount.documentNumber,
        documentType: data.bankAccount.documentType,
        documentExtension: data.bankAccount.documentExtension
      }

      // Actualizar datos del administrador
      const adminData = {
        email: data.admin.email,
        fullName: data.admin.fullName,
        ci: data.admin.ci,
        phone: data.admin.phone
      }

      // Actualizar empresa y cuenta bancaria
      await onSubmit(company.id, company.bankAccount.id, companyData, bankAccountData)

      // Actualizar datos del administrador (PATCH /api/users/:id)
      await api.patch(`/api/users/${company.users[0].id}`, adminData)

      // Si hay nueva contraseña, actualizar contraseña (PUT /api/users/:id)
      if (data.newPassword && data.newPassword.trim() !== '') {
        await api.put(`/api/users/${company.users[0].id}`, { password: data.newPassword })
      }

      // Invalidar queries para refrescar datos
      queryClient.invalidateQueries({ queryKey: ['companies'] })
      queryClient.invalidateQueries({ queryKey: ['users'] })

      setIsUploading(false)
    } catch (error) {
      console.error('❌ Error en handleFormSubmit:', error)
      setUploadError('Error al actualizar la empresa. Por favor, intente nuevamente.')
      setIsUploading(false)
    }
  }

  const handleClose = () => {
    if (!isLoading && !isUploading) {
      reset()
      setLogoPreview('')
      setLogoFile(null)
      setUploadError('')
      onClose()
    }
  }

  const isProcessing = isLoading || isUploading

  return (
    <Dialog open={open} onClose={handleClose} maxWidth='md' fullWidth>
      <DialogTitle>
        <Box display='flex' justifyContent='space-between' alignItems='center'>
          <Box>
            <Typography variant='h5'>Editar Empresa</Typography>
            <Typography variant='body2' color='text.secondary'>
              Actualice la información de la empresa
            </Typography>
          </Box>
          <IconButton onClick={handleClose} disabled={isProcessing}>
            <i className='tabler-x' />
          </IconButton>
        </Box>
      </DialogTitle>

      <form onSubmit={handleSubmit(handleFormSubmit)}>
        <DialogContent dividers>
          <Grid container spacing={4}>
            {/* Logo */}
            <Grid size={12}>
              <Typography variant='subtitle2' sx={{ mb: 2 }}>
                Logo de la Empresa
              </Typography>
              <Box
                sx={{
                  border: '2px dashed',
                  borderColor: errors.logo || uploadError ? 'error.main' : 'divider',
                  borderRadius: 2,
                  p: 3,
                  textAlign: 'center',
                  position: 'relative',
                  minHeight: 180,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  bgcolor: logoPreview ? 'background.paper' : 'action.hover'
                }}
              >
                {logoPreview ? (
                  <>
                    <Box
                      component='img'
                      src={logoPreview}
                      alt='Logo preview'
                      sx={{
                        maxWidth: '100%',
                        maxHeight: 150,
                        objectFit: 'contain',
                        mb: 1
                      }}
                    />
                    <Typography variant='caption' color='text.secondary' sx={{ mb: 1 }}>
                      {logoFile ? 'Nueva imagen seleccionada' : 'Imagen actual'}
                    </Typography>
                    <IconButton
                      size='small'
                      onClick={handleRemoveLogo}
                      sx={{
                        bgcolor: logoFile ? 'warning.main' : 'action.selected',
                        color: 'white',
                        '&:hover': { bgcolor: logoFile ? 'warning.dark' : 'action.hover' }
                      }}
                      title={logoFile ? 'Cancelar cambio' : 'Restaurar original'}
                    >
                      <i className='tabler-x' style={{ fontSize: '16px' }} />
                    </IconButton>
                  </>
                ) : (
                  <>
                    <i
                      className='tabler-upload'
                      style={{ fontSize: '48px', color: 'var(--mui-palette-text-disabled)' }}
                    />
                    <Typography variant='body2' color='text.secondary' sx={{ mt: 1 }}>
                      Haga clic o arrastre una imagen aquí
                    </Typography>
                    <Typography variant='caption' color='text.disabled' sx={{ mt: 0.5 }}>
                      JPG, JPEG, PNG, WEBP hasta 5MB
                    </Typography>
                  </>
                )}
                <input
                  type='file'
                  accept='image/png,image/jpeg,image/jpg,image/webp'
                  onChange={handleLogoChange}
                  disabled={isProcessing}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    opacity: 0,
                    cursor: isProcessing ? 'not-allowed' : 'pointer'
                  }}
                />
              </Box>
              {uploadError && (
                <Typography variant='caption' color='error' sx={{ mt: 1, display: 'block' }}>
                  {uploadError}
                </Typography>
              )}
            </Grid>
            {/* Nombre */}
            <Grid size={12}>
              <CustomTextField
                fullWidth
                label='Nombre de la Empresa *'
                placeholder='Ej: TRANS SAIPINA'
                {...register('name')}
                error={!!errors.name}
                helperText={errors.name?.message}
                disabled={isProcessing}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position='start'>
                      <i className='tabler-building' />
                    </InputAdornment>
                  )
                }}
              />
            </Grid>
            {/* Comisiones y Horas */}
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name='commission_app'
                control={control}
                render={({ field }) => (
                  <CustomTextField
                    fullWidth
                    type='text'
                    label='Comisión App (%) *'
                    {...field}
                    onChange={e => {
                      const value = e.target.value.replace(/[^0-9.]/g, '')

                      field.onChange(value === '' ? '' : Number(value))
                    }}
                    error={!!errors.commission_app}
                    helperText={errors.commission_app?.message}
                    disabled={isProcessing}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position='start'>
                          <i className='tabler-percentage' />
                        </InputAdornment>
                      )
                    }}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name='commission_company'
                control={control}
                render={({ field }) => (
                  <CustomTextField
                    fullWidth
                    type='text'
                    label='Comisión Empresa (Bs.) *'
                    {...field}
                    value={field.value ?? ''}
                    onChange={e => {
                      const value = e.target.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1')

                      field.onChange(value === '' ? '' : value)
                    }}
                    onBlur={e => {
                      const value = e.target.value

                      field.onChange(value === '' ? 0 : Number(value))
                      field.onBlur()
                    }}
                    error={!!errors.commission_company}
                    helperText={errors.commission_company?.message}
                    disabled={isProcessing}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position='start'>
                          <i className='tabler-currency-dollar' />
                        </InputAdornment>
                      )
                    }}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name='hours_before_closing'
                control={control}
                render={({ field }) => (
                  <CustomTextField
                    fullWidth
                    type='number'
                    label='Horas antes de cancelar *'
                    {...field}
                    onChange={e => field.onChange(Number(e.target.value))}
                    error={!!errors.hours_before_closing}
                    helperText={errors.hours_before_closing?.message}
                    disabled={isProcessing}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position='start'>
                          <i className='tabler-clock' />
                        </InputAdornment>
                      )
                    }}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name='bankAccount.bankCode'
                control={control}
                render={({ field }) => (
                  <CustomTextField
                    select
                    fullWidth
                    label='Banco *'
                    {...field}
                    error={!!errors.bankAccount?.bankCode}
                    helperText={errors.bankAccount?.bankCode?.message}
                    disabled={isProcessing}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position='start'>
                          <i className='tabler-building-bank' />
                        </InputAdornment>
                      )
                    }}
                  >
                    {BANCOS_OPTIONS.map(banco => (
                      <MenuItem key={banco.value} value={banco.value}>
                        {banco.label}
                      </MenuItem>
                    ))}
                  </CustomTextField>
                )}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name='bankAccount.branchOfficeId'
                control={control}
                render={({ field }) => (
                  <CustomTextField
                    select
                    fullWidth
                    label='Sucursal *'
                    {...field}
                    onChange={e => field.onChange(Number(e.target.value))}
                    error={!!errors.bankAccount?.branchOfficeId}
                    helperText={errors.bankAccount?.branchOfficeId?.message}
                    disabled={isProcessing}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position='start'>
                          <i className='tabler-building' />
                        </InputAdornment>
                      )
                    }}
                  >
                    {BRANCH_OFFICE_OPTIONS.map(office => (
                      <MenuItem key={office.value} value={office.value}>
                        {office.label}
                      </MenuItem>
                    ))}
                  </CustomTextField>
                )}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <CustomTextField
                fullWidth
                label='Número de Cuenta *'
                placeholder='1234567890'
                {...register('bankAccount.account')}
                error={!!errors.bankAccount?.account}
                helperText={errors.bankAccount?.account?.message}
                disabled={isProcessing}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position='start'>
                      <i className='tabler-credit-card' />
                    </InputAdornment>
                  )
                }}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <CustomTextField
                fullWidth
                label='Nombre del Titular *'
                placeholder='Juan Pérez'
                {...register('bankAccount.titularName')}
                error={!!errors.bankAccount?.titularName}
                helperText={errors.bankAccount?.titularName?.message}
                disabled={isProcessing}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position='start'>
                      <i className='tabler-user' />
                    </InputAdornment>
                  )
                }}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name='bankAccount.documentType'
                control={control}
                render={({ field }) => (
                  <CustomTextField
                    select
                    fullWidth
                    label='Tipo de Documento *'
                    {...field}
                    error={!!errors.bankAccount?.documentType}
                    helperText={errors.bankAccount?.documentType?.message}
                    disabled={isProcessing}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position='start'>
                          <i className='tabler-file-text' />
                        </InputAdornment>
                      )
                    }}
                  >
                    {DOCUMENT_TYPE_OPTIONS.map(type => (
                      <MenuItem key={type.value} value={type.value}>
                        {type.label}
                      </MenuItem>
                    ))}
                  </CustomTextField>
                )}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <CustomTextField
                fullWidth
                label='Número de Documento *'
                placeholder='1234567890'
                {...register('bankAccount.documentNumber')}
                error={!!errors.bankAccount?.documentNumber}
                helperText={errors.bankAccount?.documentNumber?.message}
                disabled={isProcessing}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position='start'>
                      <i className='tabler-id' />
                    </InputAdornment>
                  )
                }}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name='bankAccount.documentExtension'
                control={control}
                render={({ field }) => (
                  <CustomTextField
                    select
                    fullWidth
                    label='Extensión de Documento *'
                    {...field}
                    error={!!errors.bankAccount?.documentExtension}
                    helperText={errors.bankAccount?.documentExtension?.message}
                    disabled={isProcessing}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position='start'>
                          <i className='tabler-map-pin' />
                        </InputAdornment>
                      )
                    }}
                  >
                    {DOCUMENT_EXTENSION_OPTIONS.map(ext => (
                      <MenuItem key={ext.value} value={ext.value}>
                        {ext.label}
                      </MenuItem>
                    ))}
                  </CustomTextField>
                )}
              />
            </Grid>

            {/* Datos del Administrador */}
            <Grid size={12}>
              <Box display='flex' alignItems='center' gap={1} sx={{ mt: 2, mb: 1 }}>
                <Typography variant='h6'>Datos del Administrador</Typography>
                {isAdminTwoFactorEnabled && (
                  <Button
                    size='small'
                    variant='outlined'
                    color='warning'
                    aria-label='Restablecer 2FA del administrador'
                    startIcon={<i className='tabler-shield-off' />}
                    onClick={() => setReset2FADialogOpen(true)}
                    disabled={isProcessing || reset2FAMutation.isPending}
                  >
                    Restablecer 2FA
                  </Button>
                )}
              </Box>
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <CustomTextField
                fullWidth
                label='Nombre Completo *'
                placeholder='Juan Pérez'
                {...register('admin.fullName')}
                error={!!errors.admin?.fullName}
                helperText={errors.admin?.fullName?.message}
                disabled={isProcessing}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position='start'>
                      <i className='tabler-user' />
                    </InputAdornment>
                  )
                }}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <CustomTextField
                fullWidth
                label='CI *'
                placeholder='1234567'
                {...register('admin.ci')}
                error={!!errors.admin?.ci}
                helperText={errors.admin?.ci?.message}
                disabled={isProcessing}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position='start'>
                      <i className='tabler-id' />
                    </InputAdornment>
                  )
                }}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <CustomTextField
                fullWidth
                label='Email *'
                type='email'
                placeholder='admin@empresa.com'
                {...register('admin.email')}
                error={!!errors.admin?.email}
                helperText={errors.admin?.email?.message}
                disabled={isProcessing}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position='start'>
                      <i className='tabler-mail' />
                    </InputAdornment>
                  )
                }}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <CustomTextField
                fullWidth
                label='Teléfono *'
                placeholder='76565243'
                {...register('admin.phone')}
                error={!!errors.admin?.phone}
                helperText={errors.admin?.phone?.message}
                disabled={isProcessing}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position='start'>
                      <i className='tabler-phone' />
                    </InputAdornment>
                  )
                }}
              />
            </Grid>

            {/* Cambiar Contraseña */}
            <Grid size={12}>
              <Typography variant='h6' sx={{ mt: 2, mb: 1 }}>
                Cambiar Contraseña (Opcional)
              </Typography>
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <CustomTextField
                fullWidth
                type={showPassword ? 'text' : 'password'}
                label='Nueva Contraseña'
                placeholder='••••••••'
                {...register('newPassword')}
                error={!!errors.newPassword}
                helperText={errors.newPassword?.message}
                disabled={isProcessing}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position='start'>
                      <i className='tabler-lock' />
                    </InputAdornment>
                  ),
                  endAdornment: (
                    <InputAdornment position='end'>
                      <IconButton onClick={() => setShowPassword(!showPassword)} edge='end'>
                        <i className={showPassword ? 'tabler-eye-off' : 'tabler-eye'} />
                      </IconButton>
                    </InputAdornment>
                  )
                }}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <CustomTextField
                fullWidth
                type={showConfirmPassword ? 'text' : 'password'}
                label='Repetir Contraseña'
                placeholder='••••••••'
                {...register('confirmPassword')}
                error={!!errors.confirmPassword}
                helperText={errors.confirmPassword?.message}
                disabled={isProcessing}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position='start'>
                      <i className='tabler-lock' />
                    </InputAdornment>
                  ),
                  endAdornment: (
                    <InputAdornment position='end'>
                      <IconButton onClick={() => setShowConfirmPassword(!showConfirmPassword)} edge='end'>
                        <i className={showConfirmPassword ? 'tabler-eye-off' : 'tabler-eye'} />
                      </IconButton>
                    </InputAdornment>
                  )
                }}
              />
            </Grid>
          </Grid>
        </DialogContent>

        <DialogActions sx={{ p: 3 }}>
          <Button onClick={handleClose} disabled={isLoading || uploadImageMutation.isPending} color='secondary'>
            Cancelar
          </Button>
          <Button
            onClick={handleSubmit(handleFormSubmit)}
            variant='contained'
            disabled={isProcessing}
            startIcon={
              isUploading ? (
                <i className='tabler-loader' />
              ) : isLoading ? (
                <i className='tabler-loader' />
              ) : (
                <i className='tabler-check' />
              )
            }
          >
            {isUploading ? 'Subiendo imagen...' : isLoading ? 'Actualizando...' : 'Actualizar Empresa'}
          </Button>
        </DialogActions>
      </form>
      <Reset2FADialog
        open={reset2FADialogOpen}
        onClose={() => {
          setReset2FADialogOpen(false)
          setReset2FAPasswordError(null)
        }}
        onConfirm={handleReset2FA}
        isLoading={reset2FAMutation.isPending}
        userName={company?.users[0]?.fullName || null}
        userEmail={company?.users[0]?.email}
        error={reset2FAPasswordError}
      />
    </Dialog>
  )
}

export default UpdateCompanyDialog
