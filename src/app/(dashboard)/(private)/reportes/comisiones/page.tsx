import Grid from '@mui/material/Grid2'
import { Typography } from '@mui/material'

import VentasTable from '@/views/Dashboard/comisiones/list/VentasTable'

const PageVentas = () => {
  return (
    <Grid container spacing={6}>
      <Grid size={{ xs: 12 }}>
        <Typography variant='h4' sx={{ paddingLeft: '20px' }}>
          Reporte de Comisiones por Salidas
        </Typography>
        <Typography sx={{ paddingLeft: '20px' }}>
          Visualiza y analiza el <code>reporte de comisiones</code> y ventas.
        </Typography>
      </Grid>
      <Grid size={{ xs: 12 }}>
        <VentasTable />
      </Grid>
    </Grid>
  )
}

export default PageVentas
