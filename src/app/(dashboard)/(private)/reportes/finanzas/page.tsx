import Grid from '@mui/material/Grid2'
import { Typography } from '@mui/material'

import FinanzasView from '@/views/Dashboard/Finanzas/FinanzasView'

const FinanzasPage = () => {
  return (
    <Grid container spacing={6}>
      <Grid size={{ xs: 12 }}>
        <Typography variant='h4' sx={{ paddingLeft: '20px' }}>
          Finanzas
        </Typography>
        <Typography sx={{ paddingLeft: '20px' }}>
          Totales para <code>corroborar datos bancarios</code>.
        </Typography>
      </Grid>
      <Grid size={{ xs: 12 }}>
        <FinanzasView />
      </Grid>
    </Grid>
  )
}

export default FinanzasPage
