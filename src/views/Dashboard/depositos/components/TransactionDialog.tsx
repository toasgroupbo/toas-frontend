'use client'

import { useEffect, useState } from 'react'

import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Box,
  Typography,
  CircularProgress,
  Alert,
  Card,
  CardContent,
  Divider
} from '@mui/material'

import CustomTextField from '@core/components/mui/TextField'
import {
  useAuthorizeTransaction,
  useDiscardTransaction,
  useProcessTransaction,
  useVerifyTransaction
} from '@/hooks/useDeposits'
import type { Travel } from '@/types/api/deposits'
import type { PaymentErrorData } from '@/types/api/transactions'

/** Saca el mensaje real del backend; sin esto se veía "Request failed with status code 400". */
const getErrorData = (err: any): PaymentErrorData => err?.response?.data || {}

const getErrorMessage = (err: any, fallback: string): string => {
  const data = getErrorData(err)
  const message = Array.isArray(data.message) ? data.message.join('. ') : data.message

  return message || fallback
}

interface TransactionDialogProps {
  open: boolean
  onClose: () => void
  travel: Travel
}

type DialogMode =
  | 'confirm-process'
  | 'confirm-verify'
  | 'loading'
  | 'error'
  | 'success'
  | 'inprogress'
  | 'failed'
  | 'authorize-pending'
  | 'unknown-result'
  | 'discard'
  | 'discarded'

const getBankName = (bankCode: string) => {
  const banks: { [key: string]: string } = {
    '1005': 'Banco de Crédito',
    '1016': 'Banco Económico',
    '1034': 'Banco Fortaleza',
    '1018': 'Banco Ganadero',
    '1033': 'Banco FIE',
    '1009': 'Banco BISA',
    '1003': 'Banco Mercantil Santa Cruz',
    '1007': 'Banco de la Nación Argentina',
    '1001': 'Banco Nacional de Bolivia',
    '1017': 'Banco Solidario',
    '1014': 'Banco Unión',
    MLD3022: 'Cooperativa Comarapa',
    MLD3030: 'Cooperativa Catedral',
    MLD3026: 'El Chorolque',
    '3003': 'Cooperativa Factima',
    MLD3012: 'Cooperativa Inca Huasi',
    '3001': 'Cooperativa Jesús Nazareno',
    MLD3048: 'Cooperativa Magisterio',
    MLD3028: 'Cooperativa Madre y Maestra',
    MLD3034: 'Cooperativa Abierta',
    MLD3011: 'Cooperativa Pío X',
    '3015': 'Cooperativa Quillacollo',
    '3002': 'Cooperativa San Martín de Porres',
    '3025': 'Cooperativa San Mateo',
    MLD3021: 'Cooperativa Trinidad',
    '27002': 'CIDRE',
    '27003': 'Creser',
    '27004': 'Diaconía',
    '27009': 'IDEPRO',
    '27012': 'Pro Mujer',
    MLD1016: 'Banco Económico MLD',
    MLD1034: 'Banco Fortaleza MLD',
    MLD1018: 'Banco Ganadero MLD',
    MLD1033: 'Banco FIE MLD',
    MLD1001: 'Banco Nacional de Bolivia MLD',
    MLD1017: 'Banco Solidario MLD',
    MLD1014: 'Banco Unión MLD',
    '53001': 'Tigo Money',
    '74003': 'Banco Pyme de la Comunidad',
    '74002': 'Banco Pyme Ecofuturo',
    UNI3025: 'Cooperativa San Mateo UNI',
    UNI27009: 'IDEPRO UNI',
    UNI27012: 'Pro Mujer UNI',
    MLD75001: 'La Primera EFV',
    '75003': 'La Promotora EFV'
  }

  return banks[bankCode] || bankCode || 'N/A'
}

const TransactionDialog = ({ open, onClose, travel }: TransactionDialogProps) => {
  const [mode, setMode] = useState<DialogMode>('confirm-process')
  const [error, setError] = useState<string | null>(null)
  const [isVerifyMode, setIsVerifyMode] = useState(false)

  // Transacción trabada sobre la que se puede reintentar la autorización o descartar
  const [stuckTransactionId, setStuckTransactionId] = useState<number | string | null>(null)
  const [discardReason, setDiscardReason] = useState('')
  const [discardPassword, setDiscardPassword] = useState('')
  const [discardError, setDiscardError] = useState<string | null>(null)
  const [discardResult, setDiscardResult] = useState<{ travelReleased: boolean } | null>(null)

  const processTransaction = useProcessTransaction()
  const verifyTransaction = useVerifyTransaction()
  const authorizeTransaction = useAuthorizeTransaction()
  const discardTransaction = useDiscardTransaction()

  useEffect(() => {
    if (open && travel) {
      setError(null)
      setDiscardReason('')
      setDiscardPassword('')
      setDiscardError(null)
      setDiscardResult(null)
      setStuckTransactionId(travel.transaction?.id ?? null)

      // Determine mode based on transaction status
      if (travel.transaction) {
        const status = travel.transaction.status
        const bankDidNotAnswer = /^Unknown bank result:/i.test(travel.transaction.errorMessage || '')

        if (status === 'PROCESSED') {
          // El lote se creó en el banco pero no se autorizó: se puede reintentar
          setIsVerifyMode(false)
          setMode('authorize-pending')
        } else if (status === 'PENDING' && bankDidNotAnswer) {
          setIsVerifyMode(false)
          setMode('unknown-result')
        } else if (status === 'AUTHORIZED' || status === 'IN_PROGRESS') {
          setIsVerifyMode(true)
          setMode('confirm-verify')
        } else if (status === 'FAILED') {
          // Allow retry for failed transactions
          setIsVerifyMode(false)
          setMode('confirm-process')
        } else {
          setIsVerifyMode(false)
          setMode('confirm-process')
        }
      } else {
        setIsVerifyMode(false)
        setMode('confirm-process')
      }
    }
  }, [open, travel])

  const handleProcessTransaction = async () => {
    try {
      setMode('loading')
      setError(null)

      const response = await processTransaction.mutateAsync(travel.id)

      // Show success message based on response
      if (response.status === 'AUTHORIZED') {
        setMode('success')
      } else if (response.status === 'IN_PROGRESS') {
        setMode('inprogress')
      } else if (response.status === 'FAILED') {
        setMode('failed')
      } else {
        setMode('success')
      }
    } catch (err: any) {
      const data = getErrorData(err)

      if (data.transactionId) {
        setStuckTransactionId(data.transactionId)
      }

      // El lote se creó pero el banco rechazó la autorización: se puede reintentar
      if (data.error === 'PAYMENT_AUTHORIZATION_FAILED') {
        setError(getErrorMessage(err, 'El banco rechazó la autorización del pago.'))
        setMode('authorize-pending')

        return
      }

      // El banco no contestó: el pago pudo haberse creado igual
      if (data.error === 'PAYMENT_RESULT_UNKNOWN') {
        setError(getErrorMessage(err, 'El banco no respondió.'))
        setMode('unknown-result')

        return
      }

      // Ya hay un pago en curso o hecho para este viaje
      if (data.error === 'PAYMENT_IN_PROGRESS') {
        setError(getErrorMessage(err, 'Este viaje ya tiene un pago en curso.'))
        setMode(data.transactionStatus === 'PROCESSED' ? 'authorize-pending' : 'unknown-result')

        return
      }

      setError(getErrorMessage(err, 'Error al procesar la transacción'))
      setMode('error')
    }
  }

  const handleAuthorizeTransaction = async () => {
    if (!stuckTransactionId) return

    try {
      setMode('loading')
      setError(null)

      const response = await authorizeTransaction.mutateAsync(String(stuckTransactionId))

      if (response.status === 'IN_PROGRESS') {
        setMode('inprogress')
      } else {
        setMode('success')
      }
    } catch (err: any) {
      const data = getErrorData(err)

      // 404: la transacción ya no está pendiente de autorizar
      if (err?.response?.status === 404) {
        setError('Este pago ya no está pendiente de autorización. Cierra y vuelve a abrir el listado.')
        setMode('error')

        return
      }

      setError(getErrorMessage(err, 'El banco volvió a rechazar la autorización.'))
      setMode(data.error === 'PAYMENT_AUTHORIZATION_FAILED' ? 'authorize-pending' : 'error')
    }
  }

  const handleDiscardTransaction = async () => {
    if (!stuckTransactionId) return

    if (!discardReason.trim()) {
      setDiscardError('Escribe el motivo del descarte')

      return
    }

    if (!discardPassword.trim()) {
      setDiscardError('Ingresa tu contraseña')

      return
    }

    setDiscardError(null)

    try {
      const response = await discardTransaction.mutateAsync({
        transactionId: stuckTransactionId,
        currentPassword: discardPassword,
        reason: discardReason.trim()
      })

      setDiscardResult({ travelReleased: response.travelReleased })
      setDiscardPassword('')
      setMode('discarded')
    } catch (err: any) {
      const data = getErrorData(err)

      if (err?.response?.status === 403 && data.error === 'TWO_FACTOR_REQUIRED') {
        setDiscardError('Para descartar un pago necesitas activar la verificación en dos pasos desde tu perfil')

        return
      }

      if (err?.response?.status === 400 && data.error === 'INVALID_PASSWORD') {
        setDiscardError('La contraseña no es correcta')

        return
      }

      setDiscardError(getErrorMessage(err, 'No se pudo descartar el pago'))
    }
  }

  const handleVerifyTransaction = async () => {
    try {
      setMode('loading')
      setError(null)

      if (!travel.transaction?.id) {
        throw new Error('No se encontró el ID de la transacción')
      }

      const response = await verifyTransaction.mutateAsync(travel.transaction.id.toString())

      // Show result based on verification response
      if (response.status === 'COMPLETED') {
        setMode('success')
      } else if (response.status === 'IN_PROGRESS') {
        setMode('inprogress')
      } else if (response.status === 'FAILED') {
        setMode('failed')
      } else {
        setMode('success')
      }
    } catch (err: any) {
      setError(getErrorMessage(err, 'Error al verificar la transacción'))
      setMode('error')
    }
  }

  const handleRetry = () => {
    if (isVerifyMode) {
      handleVerifyTransaction()
    } else {
      handleProcessTransaction()
    }
  }

  const canClose = mode !== 'loading'
  const isDiscarding = discardTransaction.isPending

  const stuckModes: DialogMode[] = ['authorize-pending', 'unknown-result', 'discard', 'discarded']

  const dialogTitle = stuckModes.includes(mode)
    ? 'Pago trabado'
    : isVerifyMode
      ? 'Verificar Transacción'
      : 'Procesar Transacción'

  const formatCurrency = (value: string | number) => {
    const num = typeof value === 'string' ? parseFloat(value) : value

    return `Bs. ${num.toFixed(2)}`
  }

  return (
    <Dialog
      open={open}
      onClose={canClose ? onClose : undefined}
      maxWidth='md'
      fullWidth
      disableEscapeKeyDown={!canClose}
    >
      <DialogTitle>
        <Box display='flex' alignItems='center' gap={2}>
          <i className='tabler-cash' style={{ fontSize: '24px' }} />
          <Box>
            <Typography variant='h6'>{dialogTitle}</Typography>
            <Typography variant='body2' color='text.secondary'>
              Bus: {travel.bus.plaque} - {travel.bus.name}
            </Typography>
            <Typography variant='caption' color='text.secondary'>
              Propietario: {travel.owner?.name || '—'}
            </Typography>
          </Box>
        </Box>
      </DialogTitle>

      <DialogContent>
        {/* Confirm Process Mode */}
        {mode === 'confirm-process' && (
          <Box py={3}>
            <Alert severity='warning' icon={<i className='tabler-alert-triangle' />} sx={{ mb: 3 }}>
              <Typography variant='subtitle2'>¿Estás seguro?</Typography>
              <Typography variant='body2'>Esta acción procesará la transacción bancaria para este viaje.</Typography>
            </Alert>

            <Card variant='outlined'>
              <CardContent>
                <Typography variant='h6' gutterBottom>
                  Detalles del Viaje
                </Typography>
                <Divider sx={{ my: 2 }} />
                <Box display='grid' gridTemplateColumns='1fr 1fr' gap={3}>
                  <Box>
                    <Typography variant='caption' color='text.secondary'>
                      Bus
                    </Typography>
                    <Typography variant='body2' fontWeight={600}>
                      {travel.bus.plaque} - {travel.bus.name}
                    </Typography>
                  </Box>
                  <Box>
                    <Typography variant='caption' color='text.secondary'>
                      Propietario
                    </Typography>
                    <Typography variant='body2' fontWeight={600}>
                      {travel.owner?.name || '—'}
                    </Typography>
                  </Box>

                  <Box>
                    <Typography variant='caption' color='text.secondary'>
                      Banco
                    </Typography>
                    <Typography variant='body2' fontWeight={600}>
                      {travel.owner?.bankAccount?.bankCode ? getBankName(travel.owner.bankAccount.bankCode) : '—'}
                    </Typography>
                  </Box>
                  <Box>
                    <Typography variant='caption' color='text.secondary'>
                      Nro. Cuenta
                    </Typography>
                    <Typography variant='body2' fontFamily='monospace'>
                      {travel.owner?.bankAccount?.account || '—'}
                    </Typography>
                  </Box>
                  <Box>
                    <Typography variant='caption' color='text.secondary'>
                      Titular
                    </Typography>
                    <Typography variant='body2'>{travel.owner?.bankAccount?.titularName || '—'}</Typography>
                  </Box>
                </Box>
              </CardContent>
            </Card>
          </Box>
        )}

        {/* Confirm Verify Mode */}
        {mode === 'confirm-verify' && (
          <Box py={3}>
            <Alert severity='info' icon={<i className='tabler-info-circle' />} sx={{ mb: 3 }}>
              <Typography variant='subtitle2'>Verificar Transacción Autorizada</Typography>
              <Typography variant='body2'>
                Esta transacción ya fue autorizada. ¿Deseas verificar su estado con el banco?
              </Typography>
            </Alert>

            <Card variant='outlined'>
              <CardContent>
                <Typography variant='h6' gutterBottom>
                  Detalles de la Transacción
                </Typography>
                <Divider sx={{ my: 2 }} />
                <Box display='grid' gridTemplateColumns='1fr 1fr' gap={3}>
                  <Box>
                    <Typography variant='caption' color='text.secondary'>
                      ID de Transacción
                    </Typography>
                    <Typography variant='body2' fontFamily='monospace'>
                      {travel.transaction?.transactionId}
                    </Typography>
                  </Box>
                  <Box>
                    <Typography variant='caption' color='text.secondary'>
                      Estado
                    </Typography>
                    <Typography variant='body2' color='warning.main' fontWeight={600}>
                      {travel.transaction?.status === 'AUTHORIZED' ? 'Autorizado' : travel.transaction?.status}
                    </Typography>
                  </Box>
                  <Box>
                    <Typography variant='caption' color='text.secondary'>
                      Bus
                    </Typography>
                    <Typography variant='body2' fontWeight={600}>
                      {travel.bus.plaque} - {travel.bus.name}
                    </Typography>
                  </Box>
                  <Box>
                    <Typography variant='caption' color='text.secondary'>
                      Beneficiario
                    </Typography>
                    <Typography variant='body2' fontWeight={600}>
                      {travel.transaction?.beneficiarySnapshot?.ownerName || '—'}
                    </Typography>
                  </Box>
                  <Box>
                    <Typography variant='caption' color='text.secondary'>
                      Banco
                    </Typography>
                    <Typography variant='body2' fontWeight={600}>
                      {travel.transaction?.beneficiarySnapshot?.bankCode ? getBankName(travel.transaction.beneficiarySnapshot.bankCode) : '—'}
                    </Typography>
                  </Box>
                  <Box>
                    <Typography variant='caption' color='text.secondary'>
                      Nro. Cuenta
                    </Typography>
                    <Typography variant='body2' fontFamily='monospace'>
                      {travel.transaction?.beneficiarySnapshot?.account || '—'}
                    </Typography>
                  </Box>
                  <Box gridColumn='1 / -1'>
                    <Typography variant='caption' color='text.secondary'>
                      Titular
                    </Typography>
                    <Typography variant='body2' fontWeight={600}>
                      {travel.transaction?.beneficiarySnapshot?.titularName || '—'}
                    </Typography>
                  </Box>
                </Box>
              </CardContent>
            </Card>
          </Box>
        )}

        {/* Loading Mode */}
        {mode === 'loading' && (
          <Box display='flex' flexDirection='column' alignItems='center' gap={2} py={6}>
            <CircularProgress size={60} />
            <Typography variant='h6'>
              {isVerifyMode ? 'Verificando transacción...' : 'Procesando transacción...'}
            </Typography>
            <Typography variant='body2' color='text.secondary'>
              Por favor espera
            </Typography>
          </Box>
        )}

        {/* Error Mode */}
        {mode === 'error' && error && (
          <Box py={3}>
            <Alert severity='error' icon={<i className='tabler-alert-circle' />}>
              <Typography variant='subtitle2'>Error</Typography>
              <Typography variant='body2'>{error}</Typography>
            </Alert>
          </Box>
        )}

        {/* Success Mode */}
        {mode === 'success' && (
          <Box py={3}>
            <Alert severity='success' icon={<i className='tabler-circle-check' />}>
              <Typography variant='subtitle2'>
                {isVerifyMode ? 'Pago Verificado Exitosamente' : 'Pago Procesado Exitosamente'}
              </Typography>
              <Typography variant='body2'>
                {isVerifyMode
                  ? 'La transacción ha sido completada y el pago se realizó correctamente.'
                  : 'La transacción ha sido autorizada exitosamente.'}
              </Typography>
            </Alert>
          </Box>
        )}

        {/* In Progress Mode */}
        {mode === 'inprogress' && (
          <Box py={3}>
            <Alert severity='warning' icon={<i className='tabler-clock' />}>
              <Typography variant='subtitle2'>Pago En Proceso</Typography>
              <Typography variant='body2'>
                La transacción está siendo procesada por el banco. Por favor, vuelva a verificar más tarde.
              </Typography>
            </Alert>
          </Box>
        )}

        {/* Pago creado en el banco pero sin autorizar */}
        {mode === 'authorize-pending' && (
          <Box py={3}>
            <Alert severity='warning' icon={<i className='tabler-alert-triangle' />} sx={{ mb: 3 }}>
              <Typography variant='subtitle2'>El pago quedó pendiente de autorización en el banco</Typography>
              <Typography variant='body2'>
                El lote se creó pero no se autorizó, así que el dinero todavía no salió. Puedes reintentar la
                autorización. Si el banco lo sigue rechazando, revisa el lote en Cismart y descarta el pago.
              </Typography>
            </Alert>

            {error && (
              <Alert severity='error' sx={{ mb: 2 }}>
                <Typography variant='body2'>{error}</Typography>
              </Alert>
            )}

            <Typography variant='caption' color='text.secondary'>
              Transacción #{stuckTransactionId} · Bus {travel.bus.plaque} · {travel.owner?.name || '—'}
            </Typography>
          </Box>
        )}

        {/* El banco no respondió: el pago pudo haberse creado igual */}
        {mode === 'unknown-result' && (
          <Box py={3}>
            <Alert severity='error' icon={<i className='tabler-alert-triangle' />} sx={{ mb: 3 }}>
              <Typography variant='subtitle2'>El banco no respondió</Typography>
              <Typography variant='body2'>
                El pago <strong>pudo haberse creado igual</strong>. Revisa en Cismart antes de hacer nada: si el
                lote existe, recházalo allá y recién entonces descarta el pago acá. Descartar un pago que el banco
                termina pagando hace que el dueño cobre dos veces.
              </Typography>
            </Alert>

            {error && (
              <Alert severity='warning' sx={{ mb: 2 }}>
                <Typography variant='body2'>{error}</Typography>
              </Alert>
            )}

            <Typography variant='caption' color='text.secondary'>
              Transacción #{stuckTransactionId} · Bus {travel.bus.plaque} · {travel.owner?.name || '—'}
            </Typography>
          </Box>
        )}

        {/* Formulario para descartar */}
        {mode === 'discard' && (
          <Box py={3}>
            <Alert severity='warning' icon={<i className='tabler-alert-triangle' />} sx={{ mb: 3 }}>
              <Typography variant='subtitle2'>¿Confirmaste en Cismart que el pago no se hizo?</Typography>
              <Typography variant='body2'>
                Al descartarlo, el viaje vuelve a figurar como no pagado y se puede volver a pagar. Si el banco igual
                termina pagando, el dueño cobra dos veces.
              </Typography>
            </Alert>

            <CustomTextField
              fullWidth
              label='Motivo del descarte'
              placeholder='Ej: Lote rechazado en Cismart, cuenta del owner cerrada'
              value={discardReason}
              onChange={e => setDiscardReason(e.target.value.slice(0, 500))}
              multiline
              rows={2}
              sx={{ mb: 3 }}
              helperText={`${discardReason.length}/500 · Queda guardado en el pago`}
              disabled={isDiscarding}
            />

            <CustomTextField
              fullWidth
              type='password'
              label='Tu contraseña'
              placeholder='••••••••'
              value={discardPassword}
              onChange={e => setDiscardPassword(e.target.value)}
              error={!!discardError}
              helperText={discardError || 'También necesitas tener activa la verificación en dos pasos'}
              disabled={isDiscarding}
            />
          </Box>
        )}

        {/* Pago descartado */}
        {mode === 'discarded' && (
          <Box py={3}>
            <Alert severity='success' icon={<i className='tabler-circle-check' />}>
              <Typography variant='subtitle2'>Pago descartado</Typography>
              <Typography variant='body2'>
                {discardResult?.travelReleased
                  ? 'El viaje volvió a figurar como no pagado y se puede volver a pagar.'
                  : 'El viaje ya figuraba como no pagado y ahora se puede volver a pagar.'}
              </Typography>
            </Alert>
          </Box>
        )}

        {/* Failed Mode */}
        {mode === 'failed' && (
          <Box py={3}>
            <Alert severity='error' icon={<i className='tabler-x' />}>
              <Typography variant='subtitle2'>Pago Fallido</Typography>
              <Typography variant='body2'>
                El pago ha fallado por completo. Puede volver a intentar realizar el pago nuevamente.
              </Typography>
            </Alert>
          </Box>
        )}
      </DialogContent>

      <DialogActions>
        {mode === 'confirm-process' && (
          <>
            <Button onClick={onClose} variant='outlined'>
              Cancelar
            </Button>
            <Button onClick={handleProcessTransaction} variant='contained' color='primary'>
              Confirmar y Procesar
            </Button>
          </>
        )}

        {mode === 'confirm-verify' && (
          <>
            <Button onClick={onClose} variant='outlined'>
              Cancelar
            </Button>
            <Button onClick={handleVerifyTransaction} variant='contained' color='primary'>
              Verificar Transacción
            </Button>
          </>
        )}

        {mode === 'error' && (
          <>
            <Button onClick={onClose} variant='outlined'>
              Cerrar
            </Button>
            <Button onClick={handleRetry} variant='contained' color='primary'>
              Reintentar
            </Button>
          </>
        )}

        {mode === 'success' && (
          <Button onClick={onClose} variant='contained' color='primary'>
            Aceptar
          </Button>
        )}

        {mode === 'inprogress' && (
          <Button onClick={onClose} variant='contained' color='primary'>
            Entendido
          </Button>
        )}

        {mode === 'failed' && (
          <Button onClick={onClose} variant='contained' color='primary'>
            Cerrar
          </Button>
        )}

        {mode === 'authorize-pending' && (
          <>
            <Button onClick={onClose} variant='outlined' color='secondary'>
              Cerrar
            </Button>
            <Button onClick={() => setMode('discard')} variant='outlined' color='error'>
              Descartar pago
            </Button>
            <Button onClick={handleAuthorizeTransaction} variant='contained' color='primary'>
              Reintentar autorización
            </Button>
          </>
        )}

        {mode === 'unknown-result' && (
          <>
            <Button onClick={onClose} variant='outlined' color='secondary'>
              Cerrar
            </Button>
            <Button onClick={() => setMode('discard')} variant='contained' color='error'>
              Descartar pago
            </Button>
          </>
        )}

        {mode === 'discard' && (
          <>
            <Button
              onClick={() => {
                setDiscardError(null)
                setMode(travel.transaction?.status === 'PROCESSED' ? 'authorize-pending' : 'unknown-result')
              }}
              variant='outlined'
              color='secondary'
              disabled={isDiscarding}
            >
              Volver
            </Button>
            <Button
              onClick={handleDiscardTransaction}
              variant='contained'
              color='error'
              disabled={isDiscarding || !discardReason.trim() || !discardPassword.trim()}
              startIcon={isDiscarding ? <CircularProgress size={16} color='inherit' /> : undefined}
            >
              {isDiscarding ? 'Descartando...' : 'Confirmar descarte'}
            </Button>
          </>
        )}

        {mode === 'discarded' && (
          <Button onClick={onClose} variant='contained' color='primary'>
            Entendido
          </Button>
        )}
      </DialogActions>
    </Dialog>
  )
}

export default TransactionDialog
