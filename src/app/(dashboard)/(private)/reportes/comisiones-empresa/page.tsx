import Grid from '@mui/material/Grid2'
import { Typography } from '@mui/material'

import ComisionesEmpresaTable from '@/views/Dashboard/comisiones/list/ComisionesEmpresaTable'

const ComisionesEmpresaPage = () => {
  return (
    <Grid container spacing={6}>
      <Grid size={{ xs: 12 }}>
        <Typography variant='h4' sx={{ paddingLeft: '20px' }}>
          Reporte de Comisiones por Empresa
        </Typography>
        <Typography sx={{ paddingLeft: '20px' }}>
          Visualiza el <code>reporte de comisiones</code> agrupado por empresa.
        </Typography>
      </Grid>
      <Grid size={{ xs: 12 }}>
        <ComisionesEmpresaTable />
      </Grid>
    </Grid>
  )
}

export default ComisionesEmpresaPage
