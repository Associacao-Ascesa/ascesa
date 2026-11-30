// =============================================================================
// src/lib/api/reports.ts — Clientes HTTP das funções de saída (RF_S1 a RF_S4)
// =============================================================================
// A MESMA query alimenta tela (format=json) e exportação (csv/pdf) — por isso
// os parâmetros de filtro são montados por um único helper (`reportQuery`).
// Downloads recebem o arquivo como Blob e disparam o salvamento no navegador;
// o servidor indica o nome pelo header Content-Disposition (relatorio-*-AAAA-MM-DD).

import type {
  AnimalsReportInput,
  MonthlyReportInput,
  RegistrationsReportInput,
  TransparencyReportInput,
  VolunteersReportInput,
} from '@/schemas/report.schema'
import type {
  AnimalsReportResponse,
  MonthlyReportResponse,
  RegistrationsReportResponse,
  TransparencyReportResponse,
  VolunteersReportResponse,
} from '@/types'

export type ExportFormat = 'csv' | 'pdf'

type ReportQueryString = Record<string, string | number | undefined>

function reportQuery(filters: ReportQueryString, format: 'json' | ExportFormat): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    // Ignora valores em branco ("all", '', undefined) — mesmos critérios dos
    // hooks de filtro por URL (nada de filtro "vazio" na query).
    if (value === undefined || value === '' || value === 'all') continue
    params.set(key, String(value))
  }
  if (format === 'json') params.delete('format')
  else params.set('format', format)
  const query = params.toString()
  return query ? `?${query}` : ''
}

async function readJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string }
    throw new Error(body.error || 'Falha ao carregar relatório')
  }
  return res.json() as Promise<T>
}

/** Extrai o filename do header `filename*=UTF-8''...` (gerado no servidor). */
function filenameFromDisposition(res: Response, fallback: string): string {
  const header = res.headers.get('Content-Disposition') ?? ''
  const match = header.match(/filename\*=UTF-8''([^;]+)/)
  if (!match) return fallback
  try {
    return decodeURIComponent(match[1])
  } catch {
    return fallback
  }
}

/**
 * Baixa um export do servidor e entrega ao navegador.
 * revokeObjectURL roda em todo caminho (evita memory leak, ver AGENTS.md).
 */
async function downloadExport(input: {
  endpoint: string
  filters: ReportQueryString
  format: ExportFormat
  fallbackFilename: string
}): Promise<void> {
  const res = await fetch(`${input.endpoint}${reportQuery(input.filters, input.format)}`)
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string }
    throw new Error(body.error || 'Falha ao exportar relatório')
  }
  const blob = await res.blob()
  const filename = filenameFromDisposition(res, `${input.fallbackFilename}.${input.format}`)
  const url = URL.createObjectURL(blob)
  try {
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  } finally {
    URL.revokeObjectURL(url)
  }
}

export const ReportsApi = {
  // ------------------------------------------------------------------
  // RF_S1 — Voluntários
  // ------------------------------------------------------------------
  findVolunteersReport(filters: VolunteersReportInput & { page?: number; limit?: number }) {
    const endpoint = '/api/reports/volunteers'
    return fetch(`${endpoint}${reportQuery(filters as ReportQueryString, 'json')}`).then((res) =>
      readJson<VolunteersReportResponse>(res),
    )
  },

  downloadVolunteersReport(filters: VolunteersReportInput, format: ExportFormat): Promise<void> {
    return downloadExport({
      endpoint: '/api/reports/volunteers',
      filters: filters as ReportQueryString,
      format,
      fallbackFilename: 'relatorio-voluntarios',
    })
  },

  // ------------------------------------------------------------------
  // RF_S2 — Inscrições por projeto
  // ------------------------------------------------------------------
  findRegistrationsReport(filters: RegistrationsReportInput & { page?: number; limit?: number }) {
    const endpoint = '/api/reports/registrations'
    return fetch(`${endpoint}${reportQuery(filters as ReportQueryString, 'json')}`).then((res) =>
      readJson<RegistrationsReportResponse>(res),
    )
  },

  downloadRegistrationsReport(
    filters: RegistrationsReportInput,
    format: ExportFormat,
  ): Promise<void> {
    return downloadExport({
      endpoint: '/api/reports/registrations',
      filters: filters as ReportQueryString,
      format,
      fallbackFilename: 'relatorio-inscricoes',
    })
  },

  // ------------------------------------------------------------------
  // RF_S3 — Animais (resumos por status/espécie alimentam gráfico da tela)
  // ------------------------------------------------------------------
  findAnimalsReport(filters: AnimalsReportInput & { page?: number; limit?: number }) {
    const endpoint = '/api/reports/animals'
    return fetch(`${endpoint}${reportQuery(filters as ReportQueryString, 'json')}`).then((res) =>
      readJson<AnimalsReportResponse>(res),
    )
  },

  downloadAnimalsReport(filters: AnimalsReportInput, format: ExportFormat): Promise<void> {
    return downloadExport({
      endpoint: '/api/reports/animals',
      filters: filters as ReportQueryString,
      format,
      fallbackFilename: 'relatorio-animais',
    })
  },

  // ------------------------------------------------------------------
  // RF_S4 — Evolução mensal (tela recebe os meses; export baixa CSV/PDF)
  // ------------------------------------------------------------------
  findMonthlyReport(filters: MonthlyReportInput) {
    const endpoint = '/api/reports/monthly'
    return fetch(`${endpoint}${reportQuery(filters as ReportQueryString, 'json')}`).then((res) =>
      readJson<MonthlyReportResponse>(res),
    )
  },

  downloadMonthlyReport(filters: MonthlyReportInput, format: ExportFormat): Promise<void> {
    return downloadExport({
      endpoint: '/api/reports/monthly',
      filters: filters as ReportQueryString,
      format,
      fallbackFilename: 'relatorio-inscricoes-mensais',
    })
  },

  // ------------------------------------------------------------------
  // RF_S5 — Transparência (documentos por categoria/ano)
  // ------------------------------------------------------------------
  findTransparencyReport(
    filters: TransparencyReportInput & { page?: number; limit?: number },
  ) {
    const endpoint = '/api/reports/transparency'
    return fetch(`${endpoint}${reportQuery(filters as ReportQueryString, 'json')}`).then((res) =>
      readJson<TransparencyReportResponse>(res),
    )
  },

  downloadTransparencyReport(
    filters: TransparencyReportInput,
    format: ExportFormat,
  ): Promise<void> {
    return downloadExport({
      endpoint: '/api/reports/transparency',
      filters: filters as ReportQueryString,
      format,
      fallbackFilename: 'relatorio-transparencia',
    })
  },
}
