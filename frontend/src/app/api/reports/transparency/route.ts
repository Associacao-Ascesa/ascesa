// ==============================================================================
// src/app/api/reports/transparency/route.ts — RF_S5: Relatório de Transparência
// ==============================================================================
// Inventário dos documentos institucionais publicados (prestação de contas).
// A MESMA query alimenta tela (json), CSV e PDF — o total é o mesmo nos três.
// A URL completa do arquivo só vai para o CSV: URLs do R2 são longas demais
// para o layout impresso, que mostra apenas o nome do arquivo.

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { protectedApiHandler, validationError } from '@/lib/api-handler'
import { transparencyReportSchema, type TransparencyReportInput } from '@/schemas/report.schema'
import { paginationSchema } from '@/schemas/pagination.schema'
import { ReportService } from '@/services/report.service'
import { toCsv } from '@/lib/csv'
import { reportFilename } from '@/lib/report-filename'
import { formatSpDate, formatSpDateTime } from '@/lib/report-format'
import { renderReportPdf } from '@/lib/pdf/report-pdf'

export const runtime = 'nodejs'

const formatSchema = z.enum(['json', 'csv', 'pdf']).default('json')

/** Nome do arquivo a partir da URL (R2) — o PDF/tela não exibem a URL inteira. */
function fileNameFromUrl(url: string): string {
  try {
    const path = new URL(url).pathname
    const name = decodeURIComponent(path.split('/').filter(Boolean).pop() ?? '')
    return name || url
  } catch {
    return url
  }
}

function filterPairs(
  filters: TransparencyReportInput,
  byCategory: { id: string; name: string }[],
): { label: string; value: string }[] {
  const pairs: { label: string; value: string }[] = []
  if (filters.search) pairs.push({ label: 'Busca', value: filters.search })
  if (filters.categoryId) {
    const name = byCategory.find((category) => category.id === filters.categoryId)?.name
    pairs.push({ label: 'Categoria', value: name ?? filters.categoryId })
  }
  if (filters.year) pairs.push({ label: 'Ano de referência', value: String(filters.year) })
  return pairs
}

export async function GET(req: NextRequest) {
  return protectedApiHandler(async (session) => {
    const { searchParams } = new URL(req.url)
    const query = Object.fromEntries(searchParams.entries())

    const format = formatSchema.safeParse(query.format)
    if (!format.success) return validationError(format.error)

    const parsed = transparencyReportSchema.safeParse(query)
    if (!parsed.success) return validationError(parsed.error)

    let page: number | undefined
    let limit: number | undefined
    if (format.data === 'json') {
      const paging = paginationSchema.safeParse(query)
      if (!paging.success) return validationError(paging.error)
      page = paging.data.page
      limit = paging.data.limit
    }

    const filters = { ...parsed.data, page, limit }
    if (format.data !== 'json') {
      console.info(
        `[reports] export format=${format.data} report=transparency user=${session.user.email} filters=${Object.keys(parsed.data).length === 0 ? 'none' : JSON.stringify(parsed.data)}`,
      )
    }

    const result = await ReportService.findTransparencyReport(filters)

    if (format.data === 'json') {
      const totalPages = Math.ceil(result.total / (limit ?? 1)) || 1
      return NextResponse.json({
        data: result.data,
        meta: {
          total: result.total,
          page: page ?? 1,
          limit: limit ?? result.data.length,
          totalPages,
        },
        byCategory: result.byCategory,
        categoriesWithoutDocuments: result.categoriesWithoutDocuments,
        totalWithoutYear: result.totalWithoutYear,
        years: result.years,
        truncated: result.truncated,
      })
    }

    if (format.data === 'csv') {
      const rows: (string | number | null | undefined)[][] = result.data.map((document) => [
        document.title,
        document.category.name,
        document.year ?? '',
        formatSpDate(document.createdAt),
        fileNameFromUrl(document.fileUrl),
        document.fileUrl,
      ])
      if (result.truncated) {
        rows.push(['ARQUIVO TRUNCADO: limite de linhas por exportação atingido', '', '', '', '', ''])
      }
      rows.push([`Total de documentos: ${result.total}`, '', '', '', '', ''])

      const csv = toCsv(
        ['Título', 'Categoria', 'Ano', 'Publicado em', 'Arquivo (nome)', 'URL do arquivo'],
        rows,
      )
      const filename = reportFilename('transparencia', 'csv')
      return new NextResponse(csv, {
        status: 200,
        headers: [
          ['Content-Type', 'text/csv; charset=utf-8'],
          ['Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`],
        ],
      })
    }

    // PDF — resumo do recorte + cobertura do acervo + gráfico por categoria
    const categoriesWithDocuments = result.byCategory.filter((item) => item.count > 0)
    const summaryLines: { label: string; value: string }[] = []
    if (result.truncated) {
      summaryLines.push({ label: 'ARQUIVO TRUNCADO: limite de linhas atingido', value: '—' })
    }
    summaryLines.push({ label: 'Total de documentos', value: String(result.total) })
    summaryLines.push({
      label: 'Categorias com documentos',
      value: `${categoriesWithDocuments.length} de ${result.byCategory.length}`,
    })
    summaryLines.push({ label: 'Documentos sem ano', value: String(result.totalWithoutYear) })
    summaryLines.push({
      label: 'Categorias sem nenhum documento',
      value: String(result.categoriesWithoutDocuments.length),
    })
    for (const category of categoriesWithDocuments) {
      summaryLines.push({ label: `Categoria: ${category.name}`, value: String(category.count) })
    }

    const chartItems = categoriesWithDocuments.map((category) => ({
      label: category.name,
      value: category.count,
    }))
    const chartMax = chartItems.reduce((max, item) => Math.max(max, item.value), 0)

    const doc = {
      title: 'Relatório de Transparência',
      generatedAt: formatSpDateTime(new Date()),
      generatedBy: `${session.user.name ?? ''} (${session.user.email})`.trim(),
      filters: filterPairs(parsed.data, result.byCategory),
      columns: [
        { label: 'Título', flex: 2.4 },
        { label: 'Categoria', flex: 1.6 },
        { label: 'Ano', flex: 0.6, align: 'center' as const },
        { label: 'Publicado em', flex: 1, align: 'center' as const },
        { label: 'Arquivo', flex: 2 },
      ],
      rows: result.data.map((document) => [
        document.title,
        document.category.name,
        document.year ?? '—',
        formatSpDate(document.createdAt),
        fileNameFromUrl(document.fileUrl),
      ]),
      summary: summaryLines,
      chart:
        chartItems.length > 0
          ? {
              title: 'Documentos por categoria',
              items: chartItems,
              caption: `Escala: barras proporcionais à categoria com mais documentos (${chartMax}).`,
            }
          : undefined,
    }

    const filename = reportFilename('transparencia', 'pdf')
    const bytes = await renderReportPdf(doc)
    return new NextResponse(bytes, {
      status: 200,
      headers: [
        ['Content-Type', 'application/pdf'],
        ['Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`],
      ],
    })
  })
}
