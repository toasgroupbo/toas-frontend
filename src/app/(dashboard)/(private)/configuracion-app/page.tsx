import Grid from '@mui/material/Grid2'
import { Typography } from '@mui/material'

import ConfiguracionAppView from '@/views/Dashboard/ConfiguracionApp/ConfiguracionAppView'

const ConfiguracionAppPage = () => {
  return (
    <Grid container spacing={6}>
      <Grid size={{ xs: 12 }}>
        <Typography variant='h4' sx={{ paddingLeft: '20px' }}>
          Configuración App
        </Typography>
        <Typography sx={{ paddingLeft: '20px' }}>
          Parámetros de la aplicación para los <code>usuarios</code>.
        </Typography>
      </Grid>
      <Grid size={{ xs: 12 }}>
        <ConfiguracionAppView />
      </Grid>
    </Grid>
  )
}

export default ConfiguracionAppPage
