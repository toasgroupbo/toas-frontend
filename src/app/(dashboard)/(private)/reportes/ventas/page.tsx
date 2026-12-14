import Grid from '@mui/material/Grid2'
import { Typography } from '@mui/material'

import VentasPorCajeroTable from '@/views/Dashboard/Ventas/VentasPorCajeroTable'

const VentasPage = () => {
  return (
    <Grid container spacing={6}>
      <Grid size={{ xs: 12 }}>
        <Typography variant='h4' sx={{ paddingLeft: '20px' }}>
          Gestión de Ventas
        </Typography>
        <Typography sx={{ paddingLeft: '20px' }}>
          Ventas de <code>ventanilla</code> por cajero y ruta.
        </Typography>
      </Grid>
      <Grid size={{ xs: 12 }}>
        <VentasPorCajeroTable />
      </Grid>
    </Grid>
  )
}

export default VentasPage
