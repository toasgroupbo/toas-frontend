'use client'

import { useState } from 'react'

import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Alert from '@mui/material/Alert'
import CircularProgress from '@mui/material/CircularProgress'

import CustomTextField from '@core/components/mui/TextField'
import tableStyles from '@core/styles/table.module.css'
import { useSettings, useUpdateSettings } from '@/hooks/useSettings'
import { useSnackbar } from '@/contexts/SnackbarContext'
import type { Settings, UpdateSettingsDto } from '@/types/api/settings'

type NumericField = 'purchase_attempts' | 'purchase_lock_minutes' | 'wallet_validity_days'
type SettingField = 'contact_phone' | NumericField

interface FieldConfig {
  field: SettingField
  label: string

  /** Texto de ayuda: qué provoca el cambio en la app de los pasajeros. */
  help: string
  unit?: string
  min?: number
  max?: number
  validate: (value: string) => string | null
}

const FIELDS: FieldConfig[] = [
  {
    field: 'contact_phone',
    label: 'Nro. de Celular para Contáctanos',
    help: 'Es el número que la app les muestra a los pasajeros en "Contáctanos".',
    validate: value =>
      /^[67]\d{7}$/.test(value) ? null : 'Debe tener 8 dígitos y empezar con 6 o 7, sin espacios ni +591'
  },
  {
    field: 'purchase_attempts',
    label: 'Cantidad de Intentos para la compra (Reserva)',
    help: 'Si un cliente deja vencer esta cantidad de reservas sin pagar dentro de una hora, se lo bloquea.',
    unit: 'Intentos',
    min: 1,
    max: 20,
    validate: value => validateInteger(value, 1, 20)
  },
  {
    field: 'purchase_lock_minutes',
    label: 'Tiempo de restricción por intentos permitidos',
    help: 'Cuántos minutos queda bloqueado el cliente. Un bloqueo que ya estaba puesto no cambia.',
    unit: 'Minutos',
    min: 1,
    max: 1440,
    validate: value => validateInteger(value, 1, 1440)
  },
  {
    field: 'wallet_validity_days',
    label: 'Tiempo de Vigencia sin movimientos de Billetera Móvil',
    help: 'Cada carga de saldo vence a los N días de hecha. Solo afecta a las cargas nuevas.',
    unit: 'Días calendario',
    min: 1,
    max: 3650,
    validate: value => validateInteger(value, 1, 3650)
  }
]

function validateInteger(value: string, min: number, max: number): string | null {
  if (!/^\d+$/.test(value)) return 'Debe ser un número entero'

  const num = Number(value)

  if (num < min || num > max) return `Debe estar entre ${min} y ${max}`

  return null
}

const formatUpdatedAt = (iso?: string) => {
  if (!iso) return 'Sin actualizar'

  return new Date(iso).toLocaleString('es-BO', {
    timeZone: 'America/La_Paz',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

const currentValue = (settings: Settings | undefined, config: FieldConfig) => {
  if (!settings) return '-'

  const value = settings[config.field]

  if (value === null || value === undefined || value === '') return 'Sin configurar'

  return config.unit ? `${value} ${config.unit}` : String(value)
}

const ConfiguracionAppView = () => {
  const { data: settings, isLoading, error } = useSettings()
  const updateMutation = useUpdateSettings()
  const { showSuccess, showError } = useSnackbar()

  const [values, setValues] = useState<Record<string, string>>({})
  const [errors, setErrors] = useState<Record<string, string | null>>({})
  const [savingField, setSavingField] = useState<SettingField | null>(null)

  const handleChange = (field: SettingField, value: string) => {
    setValues(prev => ({ ...prev, [field]: value }))
    setErrors(prev => ({ ...prev, [field]: null }))
  }

  const handleUpdate = async (config: FieldConfig) => {
    const raw = (values[config.field] || '').trim()

    if (!raw) {
      setErrors(prev => ({ ...prev, [config.field]: 'Ingresa el valor nuevo' }))

      return
    }

    const validationError = config.validate(raw)

    if (validationError) {
      setErrors(prev => ({ ...prev, [config.field]: validationError }))

      return
    }

    // Los numéricos viajan como número, no como texto
    const payload: UpdateSettingsDto =
      config.field === 'contact_phone' ? { contact_phone: raw } : { [config.field]: Number(raw) }

    setSavingField(config.field)

    try {
      await updateMutation.mutateAsync(payload)
      setValues(prev => ({ ...prev, [config.field]: '' }))
      showSuccess(`${config.label} actualizado correctamente`)
    } catch (err: any) {
      const message = err?.response?.data?.message

      setErrors(prev => ({
        ...prev,
        [config.field]: Array.isArray(message) ? message.join('. ') : message || 'No se pudo actualizar'
      }))
      showError('No se pudo actualizar el parámetro')
    } finally {
      setSavingField(null)
    }
  }

  if (isLoading) {
    return (
      <Box display='flex' justifyContent='center' alignItems='center' minHeight='300px'>
        <CircularProgress />
      </Box>
    )
  }

  if (error) {
    return <Alert severity='error'>No se pudo cargar la configuración. Intenta nuevamente.</Alert>
  }

  return (
    <Card>
      <CardContent>
        <Typography variant='h5' sx={{ mb: 1 }}>
          Configuración de parámetros de la app para usuarios
        </Typography>
        <Typography variant='body2' color='text.secondary' sx={{ mb: 4 }}>
          Estos valores cambian cómo funciona la aplicación para los pasajeros. Se actualizan de a uno.
        </Typography>

        <div className='overflow-x-auto'>
          <table className={tableStyles.table}>
            <thead>
              <tr>
                <th>DETALLE</th>
                <th>ACTUAL</th>
                <th>NUEVO</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {FIELDS.map(config => (
                <tr key={config.field}>
                  <td>
                    <Typography variant='body2' fontWeight={500}>
                      {config.label}
                    </Typography>
                    <Typography variant='caption' color='text.secondary'>
                      {config.help}
                    </Typography>
                  </td>
                  <td>
                    <Typography variant='body2' fontWeight={600}>
                      {currentValue(settings, config)}
                    </Typography>
                  </td>
                  <td style={{ minWidth: 190 }}>
                    <CustomTextField
                      fullWidth
                      size='small'
                      value={values[config.field] || ''}
                      onChange={e => handleChange(config.field, e.target.value)}
                      placeholder={config.unit ? `Entre ${config.min} y ${config.max}` : '75487129'}
                      error={!!errors[config.field]}
                      helperText={errors[config.field] || ' '}
                      disabled={savingField === config.field}
                    />
                  </td>
                  <td>
                    <Box display='flex' flexDirection='column' alignItems='flex-start' gap={0.5}>
                      <Button
                        variant='contained'
                        size='small'
                        onClick={() => handleUpdate(config)}
                        disabled={savingField !== null}
                        startIcon={
                          savingField === config.field ? <CircularProgress size={14} color='inherit' /> : undefined
                        }
                      >
                        Actualizar
                      </Button>
                      <Typography variant='caption' color='text.secondary'>
                        Actualizado {formatUpdatedAt(settings?.updatedFields?.[config.field])}
                      </Typography>
                    </Box>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  )
}

export default ConfiguracionAppView
