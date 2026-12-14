import type { CommissionByCompany, CommissionsByCompanyResponse } from '@/types/api/commissions'

interface ReportFilters {
  startDate?: string
  endDate?: string
  companyName?: string
  companyStatus?: string
  travelStatus?: string
}

const formatCurrency = (value: string | number) => {
  const num = typeof value === 'string' ? parseFloat(value) : value

  return `Bs. ${(Number.isFinite(num) ? num : 0).toFixed(2)}`
}

const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const buildFiltersLine = (filters: ReportFilters) => {
  const parts: string[] = []

  if (filters.companyStatus) parts.push(`Estado empresa: ${filters.companyStatus}`)
  if (filters.companyName) parts.push(`Empresa: ${filters.companyName}`)
  if (filters.travelStatus) parts.push(`Estado: ${filters.travelStatus}`)

  if (filters.startDate || filters.endDate) {
    parts.push(`Fechas: ${filters.startDate || 'inicio'} a ${filters.endDate || 'hoy'}`)
  }

  return parts.length > 0 ? parts.join(' · ') : 'Sin filtros aplicados'
}

/** Arma el HTML con las mismas columnas y totales que la pantalla. */
export const buildCommissionsByCompanyHtml = ({
  rows,
  totals,
  generatedAt,
  filters
}: {
  rows: CommissionByCompany[]
  totals?: CommissionsByCompanyResponse['totals']
  generatedAt?: string
  filters: ReportFilters
}): string => {
  const generated = new Date(generatedAt || Date.now()).toLocaleString('es-BO', {
    timeZone: 'America/La_Paz',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })

  const body = rows
    .map(
      (row, index) => `
        <tr>
          <td class="center">${index + 1}</td>
          <td>${escapeHtml(row.companyName)}${row.companyEnabled ? '' : '<span class="muted">Deshabilitada</span>'}</td>
          <td class="right">${formatCurrency(row.commission_app_total)}</td>
          <td class="right">${formatCurrency(row.commission_platform_rate)}</td>
          <td class="center">${row.tickets_app_count}</td>
          <td class="right">${formatCurrency(row.total_platform)}</td>
          <td class="right ${parseFloat(row.total_balance) < 0 ? 'negative' : ''}">${formatCurrency(
            row.total_balance
          )}</td>
        </tr>`
    )
    .join('')

  return `
    <div class="report">
      <style>
        .report { font-family: Arial, Helvetica, sans-serif; color: #2f2b3d; font-size: 11px; }
        .report h1 { font-size: 18px; margin: 0 0 4px; }
        .report .subtitle { color: #6b6879; margin: 0 0 2px; font-size: 11px; }
        .report table { width: 100%; border-collapse: collapse; margin-top: 14px; }
        .report th { background: #f4f3f7; text-align: left; font-size: 10px; letter-spacing: .4px; padding: 7px 6px; }
        .report td { padding: 7px 6px; border-bottom: 1px solid #ececf0; vertical-align: top; }
        .report .right { text-align: right; }
        .report .center { text-align: center; }
        .report .negative { color: #c0392b; }
        .report .muted { color: #8b8798; display: block; font-size: 9px; }
        .report .totals { margin-top: 16px; width: 280px; margin-left: auto; }
        .report .totals div { display: flex; justify-content: space-between; padding: 4px 0; }
        .report .totals .balance { border-top: 1px solid #d8d6de; font-weight: bold; }
        .report .empty { text-align: center; padding: 24px; color: #8b8798; }
      </style>

      <h1>Reporte de Comisiones por Empresa</h1>
      <p class="subtitle">${escapeHtml(buildFiltersLine(filters))}</p>
      <p class="subtitle">Actualizado ${generated} · ${rows.length} empresa${rows.length === 1 ? '' : 's'}</p>

      <table>
        <thead>
          <tr>
            <th class="center">NRO</th>
            <th>EMPRESA</th>
            <th class="right">TOTAL COMISION APP</th>
            <th class="right">COMISION PLATAFORMA</th>
            <th class="center">CANT. VENTAS APP</th>
            <th class="right">TOTAL PLATAFORMA</th>
            <th class="right">TOTAL SALDO</th>
          </tr>
        </thead>
        <tbody>
          ${body || '<tr><td class="empty" colspan="7">No hay empresas para los filtros seleccionados</td></tr>'}
        </tbody>
      </table>

      <div class="totals">
        <div><span>TOTAL COMISION APP</span><span>${formatCurrency(totals?.total_commission_app || '0')}</span></div>
        <div><span>TOTAL PLATAFORMA</span><span>${formatCurrency(totals?.total_platform || '0')}</span></div>
        <div class="balance"><span>TOTAL SALDO</span><span>${formatCurrency(totals?.total_balance || '0')}</span></div>
      </div>
    </div>`
}

/** Genera y descarga el PDF. html2pdf solo corre en el navegador. */
export const downloadCommissionsByCompanyPdf = async (params: {
  rows: CommissionByCompany[]
  totals?: CommissionsByCompanyResponse['totals']
  generatedAt?: string
  filters: ReportFilters
}): Promise<void> => {
  const html2pdf = (await import('html2pdf.js')).default

  const container = document.createElement('div')

  container.innerHTML = buildCommissionsByCompanyHtml(params)

  await html2pdf()
    .set({
      margin: 10,
      filename: `reporte-comisiones-empresa-${new Date().toISOString().slice(0, 10)}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' }
    })
    .from(container)
    .save()
}
