'use client'

import { useState } from 'react'

import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'
import Box from '@mui/material/Box'
import Alert from '@mui/material/Alert'
import CircularProgress from '@mui/material/CircularProgress'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'

import CustomTextField from '@core/components/mui/TextField'

interface Reset2FADialogProps {
  open: boolean
  onClose: () => void
  onConfirm: (currentPassword: string) => void | Promise<void>
  isLoading?: boolean
  userName: string | null
  userEmail?: string | null
  error?: string | null
}

const Reset2FADialog = ({ open, onClose, onConfirm, isLoading, userName, userEmail, error }: Reset2FADialogProps) => {
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const handleClose = () => {
    setPassword('')
    setShowPassword(false)
    onClose()
  }

  const handleConfirm = async () => {
    if (!password.trim()) return
    await onConfirm(password)
    setPassword('')
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && password.trim()) {
      handleConfirm()
    }
  }

  return (
    <Dialog open={open} onClose={handleClose} maxWidth='sm' fullWidth>
      <DialogTitle>
        <Box display='flex' alignItems='center' gap={2}>
          <Box
            sx={{
              width: 48,
              height: 48,
              borderRadius: '50%',
              bgcolor: 'warning.main',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'white'
            }}
          >
            <i className='tabler-shield-off' style={{ fontSize: '24px' }} />
          </Box>
          <Box>
            <Typography variant='h5'>Restablecer verificación en dos pasos</Typography>
            <Typography variant='body2' color='text.secondary'>
              El usuario podrá entrar solo con su contraseña
            </Typography>
          </Box>
        </Box>
      </DialogTitle>

      <DialogContent>
        <Alert severity='warning' sx={{ mb: 2 }}>
          <Typography variant='body2'>
            ¿Está seguro que desea desactivar la verificación en dos pasos de <strong>{userName}</strong>?
          </Typography>
        </Alert>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mb: 3 }}>
          {userEmail && (
            <Typography variant='body2' color='text.secondary'>
              <strong>Email:</strong> {userEmail}
            </Typography>
          )}
          <Typography variant='body2' color='text.secondary'>
            El usuario podrá volver a activar la verificación en dos pasos desde su perfil cuando lo desee.
          </Typography>
        </Box>

        <CustomTextField
          fullWidth
          type={showPassword ? 'text' : 'password'}
          label='Tu contraseña'
          placeholder='••••••••'
          value={password}
          onChange={e => setPassword(e.target.value)}
          onKeyDown={handleKeyDown}
          error={!!error}
          helperText={error || 'Confirma con tu contraseña para restablecer la verificación en dos pasos.'}
          disabled={isLoading}
          autoFocus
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
      </DialogContent>

      <DialogActions sx={{ p: 3 }}>
        <Button onClick={handleClose} disabled={isLoading} color='secondary'>
          Cancelar
        </Button>
        <Button
          onClick={handleConfirm}
          variant='contained'
          color='warning'
          disabled={isLoading || !password.trim()}
          startIcon={isLoading ? <CircularProgress size={20} /> : <i className='tabler-shield-off' />}
        >
          {isLoading ? 'Restableciendo...' : 'Restablecer 2FA'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default Reset2FADialog
