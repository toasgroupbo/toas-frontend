import type { Commission, CommissionsTotals } from '@/types/api/commissions'

interface ReportFilters {
  startDate?: string
  endDate?: string
  companyName?: string
  companyStatus?: string
  search?: string
}

const formatCurrency = (value: string | number) => {
  const num = typeof value === 'string' ? parseFloat(value) : value

  return `Bs. ${(Number.isFinite(num) ? num : 0).toFixed(2)}`
}

const formatDate = (dateString: string) => {
  const date = new Date(dateString)

  return date.toLocaleDateString('es-BO', {
    timeZone: 'America/La_Paz',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  })
}

const formatTime = (dateString: string) => {
  const date = new Date(dateString)

  return date.toLocaleTimeString('es-BO', {
    timeZone: 'America/La_Paz',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  })
}

const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const buildFiltersLine = (filters: ReportFilters) => {
  const parts: string[] = []

  if (filters.companyStatus) parts.push(`Estado empresa: ${filters.companyStatus}`)
  if (filters.companyName) parts.push(`Empresa: ${filters.companyName}`)
  if (filters.search) parts.push(`Búsqueda: ${filters.search}`)

  if (filters.startDate || filters.endDate) {
    parts.push(`Fechas: ${filters.startDate || 'inicio'} a ${filters.endDate || 'hoy'}`)
  }

  return parts.length > 0 ? parts.join(' · ') : 'Sin filtros aplicados'
}

/** Arma el HTML del reporte con las mismas columnas y totales que la pantalla. */
export const buildCommissionsReportHtml = ({
  commissions,
  totals,
  filters,
  isCompanyMode
}: {
  commissions: Commission[]
  totals?: CommissionsTotals
  filters: ReportFilters
  isCompanyMode: boolean
}): string => {
  const totalCommissionApp = parseFloat(totals?.total_commission_app || '0')
  const totalPlatform = parseFloat(totals?.total_platform ?? totals?.total_commission_company ?? '0')

  const totalBalance =
    totals?.total_balance !== undefined ? parseFloat(totals.total_balance) : totalCommissionApp - totalPlatform

  const generatedAt = new Date().toLocaleString('es-BO', {
    timeZone: 'America/La_Paz',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })

  const rows = commissions
    .map((commission, index) => {
      const companyName = commission.company_name || commission.travel.company?.name || '-'
      const origin = commission.travel.route?.officeOrigin?.place?.name || 'N/A'
      const destination = commission.travel.route?.officeDestination?.place?.name || 'N/A'
      const plaque = commission.travel.bus?.plaque || 'N/A'

      return `
        <tr>
          <td class="center">${index + 1}</td>
          <td>${formatDate(commission.departure_time)}<span class="muted"> ${formatTime(
            commission.departure_time
          )}</span></td>
          ${isCompanyMode ? '' : `<td>${escapeHtml(companyName)}</td>`}
          <td>${escapeHtml(origin)} → ${escapeHtml(destination)}<span class="muted"> Placa: ${escapeHtml(
            plaque
          )}</span></td>
          ${isCompanyMode ? '' : `<td class="right">${formatCurrency(commission.commission_app_total)}</td>`}
          <td class="right">${formatCurrency(commission.commission_company)}</td>
          <td class="center">${commission.tickets_app_count}</td>
          <td class="right">${formatCurrency(commission.commission_company_total)}</td>
        </tr>`
    })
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
        .report .muted { color: #8b8798; display: block; font-size: 9px; }
        .report .totals { margin-top: 16px; width: 260px; margin-left: auto; }
        .report .totals div { display: flex; justify-content: space-between; padding: 4px 0; }
        .report .totals .balance { border-top: 1px solid #d8d6de; font-weight: bold; }
        .report .empty { text-align: center; padding: 24px; color: #8b8798; }
      </style>

      <h1>Reporte de Comisiones por Salidas</h1>
      <p class="subtitle">${escapeHtml(buildFiltersLine(filters))}</p>
      <p class="subtitle">Generado el ${generatedAt} · ${commissions.length} registro${
        commissions.length === 1 ? '' : 's'
      }</p>

      <table>
        <thead>
          <tr>
            <th class="center">NRO</th>
            <th>FECHA SALIDA</th>
            ${isCompanyMode ? '' : '<th>EMPRESA</th>'}
            <th>RUTA / PLACA</th>
            ${isCompanyMode ? '' : '<th class="right">TOTAL COMISION APP</th>'}
            <th class="right">COMISION PLATAFORMA</th>
            <th class="center">CANT. VENTAS APP</th>
            <th class="right">TOTAL PLATAFORMA</th>
          </tr>
        </thead>
        <tbody>
          ${rows || `<tr><td class="empty" colspan="8">No hay comisiones para los filtros seleccionados</td></tr>`}
        </tbody>
      </table>

      <div class="totals">
        ${
          isCompanyMode
            ? ''
            : `<div><span>TOTAL COMISION APP</span><span>${formatCurrency(totalCommissionApp)}</span></div>`
        }
        <div><span>TOTAL PLATAFORMA</span><span>${formatCurrency(totalPlatform)}</span></div>
        ${
          isCompanyMode
            ? ''
            : `<div class="balance"><span>TOTAL SALDO</span><span>${formatCurrency(totalBalance)}</span></div>`
        }
      </div>
    </div>`
}

/** Genera y descarga el PDF del reporte. html2pdf solo corre en el navegador. */
export const downloadCommissionsReportPdf = async (params: {
  commissions: Commission[]
  totals?: CommissionsTotals
  filters: ReportFilters
  isCompanyMode: boolean
}): Promise<void> => {
  const html2pdf = (await import('html2pdf.js')).default

  const container = document.createElement('div')

  container.innerHTML = buildCommissionsReportHtml(params)

  const fileName = `reporte-comisiones-salidas-${new Date().toISOString().slice(0, 10)}.pdf`

  await html2pdf()
    .set({
      margin: 10,
      filename: fileName,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' }
    })
    .from(container)
    .save()
}
