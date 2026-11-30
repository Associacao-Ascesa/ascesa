'use client'

// ==============================================================================
// transparency-report-content.tsx — Tela do Relatório de Transparência (RF_S5)
// ==============================================================================
// Inventário dos documentos institucionais publicados. Filtros por URL
// (useTransparencyReportFilter): tela, PDF e CSV compartilham a mesma query,
// por isso o total é o mesmo nos três. O gráfico usa `byCategory`, que cobre
// TODAS as categorias do recorte (não só a página exibida).
// A URL completa do arquivo só vai para o CSV — aqui/PDF mostram "Abrir"/nome.

import { useMemo, useState } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart'
import { DataTable } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useDocumentCategories } from '@/hooks/document-categories/queries'
import { useTransparencyReport } from '@/hooks/reports/queries'
import { useTransparencyReportFilter } from '@/hooks/use-transparency-report-filter'
import { ReportsApi, type ExportFormat } from '@/lib/api/reports'
import { formatSpDate } from '@/lib/report-format'
import { getErrorMessage } from '@/lib/utils'
import type { DocumentReportItem } from '@/types'

export function TransparencyReportContent() {
  const filter = useTransparencyReportFilter()
  const [pageSize, setPageSize] = useState(10)
  const [exporting, setExporting] = useState(false)

  const { data, isLoading, isPlaceholderData } = useTransparencyReport(
    filter.queryFilters(filter.currentPage, pageSize),
  )

  // Categorias para o filtro: lista completa (inclusive vazias) — é o que
  // permite enxergar as lacunas de cobertura.
  const { data: categories = [] } = useDocumentCategories()

  const rows = data?.data ?? []
  const total = data?.meta.total ?? 0
  const byCategory = data?.byCategory ?? []
  const categoriesWithoutDocuments = data?.categoriesWithoutDocuments ?? []
  const totalWithoutYear = data?.totalWithoutYear ?? 0
  const truncated = data?.truncated ?? false

  const categoriesWithDocuments = byCategory.filter((item) => item.count > 0)

  // O select não pode "encolher": `years` ignora o filtro de ano. Se a URL
  // trouxer um ano sem documentos, ele ainda aparece selecionado.
  const yearOptions = useMemo(() => {
    const years = data?.years ?? []
    if (filter.year === 'all') return years
    const selected = Number(filter.year)
    return years.includes(selected) ? years : [...years, selected].sort((a, b) => b - a)
  }, [data?.years, filter.year])

  async function handleExport(format: ExportFormat) {
    try {
      setExporting(true)
      await ReportsApi.downloadTransparencyReport(filter.exportFilters(), format)
      toast.success('Relatório exportado com sucesso!')
    } catch (error) {
      toast.error('Falha ao exportar relatório', { description: getErrorMessage(error) })
    } finally {
      setExporting(false)
    }
  }

  const columns: ColumnDef<DocumentReportItem>[] = [
    {
      accessorKey: 'title',
      header: 'Título',
      cell: ({ getValue }) => <span className="font-medium">{getValue() as string}</span>,
    },
    {
      id: 'category',
      header: 'Categoria',
      cell: ({ row }) => row.original.category.name,
    },
    {
      accessorKey: 'year',
      header: 'Ano',
      cell: ({ getValue }) => {
        const year = getValue() as number | null
        return <span className="tabular-nums">{year ?? '—'}</span>
      },
    },
    {
      accessorKey: 'createdAt',
      header: 'Publicado em',
      cell: ({ getValue }) => (
        <span className="text-muted-foreground">
          {formatSpDate(getValue() as string | Date)}
        </span>
      ),
    },
    {
      id: 'file',
      header: 'Arquivo',
      cell: ({ row }) => (
        <a
          href={row.original.fileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary underline-offset-4 hover:underline"
        >
          Abrir
        </a>
      ),
    },
    {
      id: 'description',
      header: 'Descrição',
      // A busca cobre título E descrição: o texto precisa ser visível para o
      // resultado não parecer "aleatório". Truncado para não estourar a tabela.
      cell: ({ row }) => {
        const description = row.original.description
        if (!description) return <span className="text-muted-foreground">—</span>
        return (
          <span
            className="block max-w-[280px] truncate text-muted-foreground"
            title={description}
          >
            {description}
          </span>
        )
      },
    },
  ]

  return (
    <div className="px-4 lg:px-6 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Relatório de Transparência</h1>
        <p className="text-sm text-muted-foreground">
          Inventário dos documentos institucionais publicados, com cobertura por categoria
          e ano de referência.
        </p>
      </div>

      {/* Filtros compartilhados — a MESMA query alimenta tela + PDF + CSV */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <Input
          type="search"
          placeholder="Título ou descrição"
          className="md:max-w-xs"
          value={filter.search}
          onChange={(e) => filter.handleSearchChange(e.target.value)}
        />
        <Select value={filter.categoryId} onValueChange={filter.handleCategoryChange}>
          <SelectTrigger className="md:w-56">
            <SelectValue placeholder="Categoria" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as categorias</SelectItem>
            {categories.map((category) => (
              <SelectItem key={category.id} value={category.id}>
                {category.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filter.year} onValueChange={filter.handleYearChange}>
          <SelectTrigger className="md:w-44">
            <SelectValue placeholder="Ano de referência" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os anos</SelectItem>
            {yearOptions.map((year) => (
              <SelectItem key={year} value={String(year)}>
                {year}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Documentos por categoria</CardTitle>
          <CardDescription>
            {total} documento(s) com os filtros atuais (o export contém todos).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLoading ? (
            <Skeleton className="h-40 w-full rounded-lg" />
          ) : categoriesWithDocuments.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum registro encontrado.</p>
          ) : (
            <ChartContainer
              config={{ count: { label: 'Documentos', color: 'var(--chart-1)' } }}
              className="h-56"
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={categoriesWithDocuments.map((item) => ({
                    label: item.name.length > 14 ? `${item.name.slice(0, 13)}…` : item.name,
                    name: item.name,
                    count: item.count,
                  }))}
                  margin={{ left: -16, right: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    interval={0}
                    tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
                  />
                  <YAxis
                    allowDecimals={false}
                    width={40}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
                  />
                  <ChartTooltip content={<ChartTooltipContent nameKey="name" labelKey="name" />} />
                  <Bar
                    dataKey="count"
                    stroke="var(--color-count)"
                    fill="var(--color-count)"
                    radius={4}
                  />
                </BarChart>
              </ResponsiveContainer>
            </ChartContainer>
          )}

          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Badge variant="outline">
              Categorias com documentos nos filtros: {categoriesWithDocuments.length} de{' '}
              {byCategory.length}
            </Badge>
            <Badge variant="outline">Sem ano nos filtros: {totalWithoutYear}</Badge>
            <Badge variant="outline">
              Categorias sem documentos no acervo: {categoriesWithoutDocuments.length}
            </Badge>
          </div>
          {categoriesWithoutDocuments.length > 0 && (
            <p className="text-xs text-muted-foreground">
              Cobertura do acervo (independe dos filtros) — categorias sem nenhum
              documento: {categoriesWithoutDocuments.join(', ')}.
            </p>
          )}
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-full rounded-lg" />
          <Skeleton className="h-10 w-full rounded-lg" />
          <Skeleton className="h-10 w-full rounded-lg" />
        </div>
      ) : rows.length === 0 ? (
        <EmptyState title="Nenhum registro encontrado." />
      ) : (
        <>
          {/* Resumo: total idêntico em tela/PDF/CSV (mesma query no servidor) */}
          <p className="text-sm text-muted-foreground">
            {isPlaceholderData && <span className="mr-1">Atualizando… ·</span>}
            Exibindo {rows.length} registro(s) nesta página —{` `}
            total de <span className="font-medium text-foreground">{total}</span> com os filtros
            atuais (o export contém todos).
          </p>
          {truncated && (
            <p className="rounded border border-border bg-secondary px-3 py-2 text-sm">
              ⚠ A exportação deste relatório foi truncada: o limite de 10.000 linhas por
              arquivo foi atingido. Ajuste os filtros para ver o restante.
            </p>
          )}
          <DataTable
            columns={columns}
            data={rows}
            enableRowSelection
            // A busca vive na barra de filtros (fonte única: URL) — o campo
            // embutido do DataTable duplicaria o mesmo parâmetro.
            hideSearch
            serverPagination={{
              totalRows: total,
              pageIndex: filter.currentPage - 1,
              pageSize,
              onPaginationChange: ({ pageIndex: nextPage, pageSize: nextSize }) => {
                if (nextSize !== pageSize) {
                  setPageSize(nextSize)
                  filter.handlePageChange(1)
                  return
                }
                filter.handlePageChange(nextPage + 1)
              },
            }}
            serverExport={{
              onExport: handleExport,
              exporting,
              disabled: total === 0,
            }}
          />
        </>
      )}
    </div>
  )
}
