'use client'

// Hook de filtro do relatório de transparência (RF_S5) — mesmo padrão dos
// relatórios anteriores: a URL é a única fonte de verdade (tela e export
// compartilham a mesma query). Valor "all" = filtro removido da URL.

import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import type { TransparencyReportInput } from '@/schemas/report.schema'

export function useTransparencyReportFilter() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const search = searchParams.get('search') ?? ''
  const categoryId = searchParams.get('categoryId') ?? 'all'
  const year = searchParams.get('year') ?? 'all'
  const currentPage = Number(searchParams.get('page') ?? '1')

  function setFilter(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString())
    Object.entries(updates).forEach(([key, value]) => {
      if (value === null || value === '' || value === 'all') {
        params.delete(key)
      } else {
        params.set(key, value)
      }
    })
    if (!('page' in updates)) params.delete('page')
    router.replace(`${pathname}?${params.toString()}`, { scroll: false })
  }

  /** Filtros no formato enviado à rota (tela json e export usam o mesmo). */
  function queryFilters(
    page: number,
    limit: number,
  ): TransparencyReportInput & { page: number; limit: number } {
    return {
      ...(search && { search }),
      ...(categoryId !== 'all' && { categoryId }),
      ...(year !== 'all' && { year: Number(year) }),
      page,
      limit,
    }
  }

  /** Filtros puros (sem paginação) — usados pelo export (server traz tudo). */
  function exportFilters(): TransparencyReportInput {
    return {
      ...(search && { search }),
      ...(categoryId !== 'all' && { categoryId }),
      ...(year !== 'all' && { year: Number(year) }),
    }
  }

  return {
    search,
    categoryId,
    year,
    currentPage,
    setFilter,
    queryFilters,
    exportFilters,
    handleSearchChange: (value: string) => setFilter({ search: value || null }),
    handleCategoryChange: (value: string) => setFilter({ categoryId: value }),
    handleYearChange: (value: string) => setFilter({ year: value }),
    handlePageChange: (page: number) => setFilter({ page: page === 1 ? null : String(page) }),
  }
}
