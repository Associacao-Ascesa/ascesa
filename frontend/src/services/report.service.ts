// =============================================================================
// src/services/report.service.ts — Camada de dados das funções de saída
// =============================================================================
// Regras da spec que vivem aqui:
//   - Exportação completa (sem paginação no export) com teto de linhas
//     (MAX_EXPORT_ROWS) e flag `truncated` para avisar o usuário.
//   - O MESMO `where` alimenta lista (tela) e count (total), por isso o
//     total é garantidamente o mesmo na tela, no PDF e no CSV.
//   - Somente leitura (sem prisma.* de escrita neste arquivo).
//   - RF_S1: "período de cadastro" filtra Volunteer.createdAt; projeto/status
//     filtram as inscrições (registrations.some).
//   - RF_S2: "período da inscrição" filtra Registration.createdAt.
//   - RF_S4: agregação mensal no fuso America/Sao_Paulo (spec), via SQL bruto;
//     meses sem inscrições aparecem com valor zero.
//   - RF_S5: inventário dos documentos publicados. `year` é o ano de
//     referência do documento (não a data de upload); a cobertura do acervo
//     (categorias sem documentos) é GLOBAL, independente dos filtros.

import { prisma } from '@/lib/prisma'
import { Prisma } from '@/generated/prisma/client'
import type { AnimalSpecies, AnimalStatus } from '@/generated/prisma/enums'
import type {
  AnimalsReportInput,
  MonthlyReportInput,
  RegistrationsReportInput,
  TransparencyReportInput,
  VolunteersReportInput,
} from '@/schemas/report.schema'
import type {
  AnimalListItem,
  DocumentReportItem,
  MonthlyRegistrationPoint,
  RegistrationReportItem,
  RegistrationStatus,
  VolunteerReportItem,
} from '@/types'

/** Teto de linhas por exportação (spec: avisar o usuário quando atingido). */
export const MAX_EXPORT_ROWS = 10_000

/** Teto de meses por exportação (defesa extra contra consultas pesadas). */
const MAX_EXPORT_MONTHS = 36

// Brasil não adota horário de verão desde 2019: offset fixo todo o ano.
const SP_OFFSET = '-03:00'

function spDayStart(date: string): Date {
  return new Date(`${date}T00:00:00${SP_OFFSET}`)
}

function spDayEnd(date: string): Date {
  return new Date(`${date}T23:59:59.999${SP_OFFSET}`)
}

function timespan(
  from: string | undefined,
  to: string | undefined,
): { gte?: Date; lte?: Date } | undefined {
  if (!from && !to) return undefined
  return {
    ...(from ? { gte: spDayStart(from) } : {}),
    ...(to ? { lte: spDayEnd(to) } : {}),
  }
}

function monthAdd(isoMonth: string, delta: number): string {
  const [year, month] = isoMonth.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1 + delta, 1))
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`
}

function monthBetween(from: string, to: string): string[] {
  const months: string[] = []
  let current = from
  while (current <= to) {
    months.push(current)
    current = monthAdd(current, 1)
  }
  return months
}

function monthsBetweenCount(from: string, to: string): number {
  const [fromYear, fromMonth] = from.split('-').map(Number)
  const [toYear, toMonth] = to.split('-').map(Number)
  return (toYear - fromYear) * 12 + (toMonth - fromMonth)
}

export type ReportResult<T> = {
  data: T[]
  /** Total de registros que atendem aos filtros — idêntico em tela/PDF/CSV. */
  total: number
  /** `true` quando a exportação atingiu o teto de linhas e cortou registros. */
  truncated: boolean
}

export const ReportService = {
  // ---------------------------------------------------------------------------
  // RF_S1 — Relatório de Voluntários
  // ---------------------------------------------------------------------------
  async findVolunteersReport(
    filters: VolunteersReportInput & { page?: number; limit?: number },
  ): Promise<ReportResult<VolunteerReportItem>> {
    const where: Prisma.VolunteerWhereInput = {}

    if (filters.search) {
      where.OR = [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { email: { contains: filters.search, mode: 'insensitive' } },
      ]
    }

    // Período de CADASTRO (Volunteer.createdAt), conforme a spec do RF_S1.
    const createdAt = timespan(filters.from, filters.to)
    if (createdAt) where.createdAt = createdAt

    // Projeto/status filtram as inscrições do voluntário (some ⇒ ter pelo
    // menos uma inscrição que atenda).
    const registrationWhere: Prisma.RegistrationWhereInput = {}
    if (filters.projectId) registrationWhere.projectId = filters.projectId
    if (filters.status) registrationWhere.status = filters.status
    if (Object.keys(registrationWhere).length > 0) {
      where.registrations = { some: registrationWhere }
    }

    const total = await prisma.volunteer.count({ where })
    const isPaged = filters.page != null && filters.limit != null
    const take = isPaged ? filters.limit! : MAX_EXPORT_ROWS
    const skip = isPaged ? (filters.page! - 1) * filters.limit! : 0

    const data = await prisma.volunteer.findMany({
      where,
      include: { _count: { select: { registrations: true } } },
      orderBy: { createdAt: 'desc' },
      skip,
      take,
    })

    return {
      data,
      total,
      // Somente export (sem paginação) pode cortar pelo teto.
      truncated: !isPaged && total > data.length,
    }
  },

  // ---------------------------------------------------------------------------
  // RF_S2 — Relatório de Inscrições por Projeto
  // ---------------------------------------------------------------------------
  /**
   * Resumos por status (sempre) e por projeto (quando nenhum projeto é
   * filtrado — spec) cobrem TODOS os registros filtrados, não a página.
   */
  async findRegistrationsReport(
    filters: RegistrationsReportInput & { page?: number; limit?: number },
  ): Promise<
    ReportResult<RegistrationReportItem> & {
      byStatus: { status: RegistrationStatus; count: number }[]
      byProject: { title: string; count: number }[]
    }
  > {
    const where: Prisma.RegistrationWhereInput = {}
    if (filters.projectId) where.projectId = filters.projectId
    if (filters.status) where.status = filters.status
    const createdAt = timespan(filters.from, filters.to)
    if (createdAt) where.createdAt = createdAt

    const include = {
      volunteer: { select: { name: true, email: true } },
      project: { select: { title: true, eventDate: true } },
    } satisfies Prisma.RegistrationInclude

    const [total, byStatusRows, byProjectRows, isPagedRows] = await Promise.all([
      prisma.registration.count({ where }),
      prisma.registration.groupBy({ by: ['status'], where, _count: { _all: true } }),
      prisma.registration.groupBy({ by: ['projectId'], where, _count: { _all: true } }),
      prisma.registration.findMany({
        where,
        include,
        orderBy: { createdAt: 'desc' },
      }),
    ] as const)

    // Título de cada projeto agrupado (groupBy não atravessa relações).
    const projectIds = byProjectRows.map((row) => row.projectId)
    const projects = projectIds.length
      ? await prisma.project.findMany({
          where: { id: { in: projectIds } },
          select: { id: true, title: true },
        })
      : []
    const projectTitle = new Map(projects.map((p) => [p.id, p.title]))

    const isPaged = filters.page != null && filters.limit != null
    const take = isPaged ? filters.limit! : MAX_EXPORT_ROWS
    const skip = isPaged ? (filters.page! - 1) * filters.limit! : 0
    const data: RegistrationReportItem[] = isPaged
      ? isPagedRows.slice(skip, skip + take)
      : isPagedRows.slice(0, MAX_EXPORT_ROWS)

    return {
      data,
      total,
      truncated: !isPaged && total > data.length,
      byStatus: byStatusRows.map((row) => ({ status: row.status, count: row._count._all })),
      byProject: byProjectRows
        .map((row) => ({ title: projectTitle.get(row.projectId) ?? row.projectId, count: row._count._all }))
        .sort((a, b) => b.count - a.count),
    }
  },

  // ---------------------------------------------------------------------------
  // RF_S3 — Relatório de Animais
  // ---------------------------------------------------------------------------
  /**
   * O sistema não registra adoções: o relatório mostra apenas o status atual
   * (AVAILABLE / ADOPTED / FOSTERED). Resumos cobrem todos os registros
   * filtrados (groupBy), não a página exibida.
   */
  async findAnimalsReport(
    filters: AnimalsReportInput & { page?: number; limit?: number },
  ): Promise<
    ReportResult<AnimalListItem> & {
      byStatus: { status: AnimalStatus; count: number }[]
      bySpecies: { species: AnimalSpecies; count: number }[]
    }
  > {
    const where: Prisma.AnimalWhereInput = {
      ...(filters.species ? { species: filters.species } : {}),
      ...(filters.size ? { size: filters.size } : {}),
      ...(filters.ageRange ? { ageRange: filters.ageRange } : {}),
      ...(filters.gender ? { gender: filters.gender } : {}),
      ...(filters.status ? { status: filters.status } : {}),
    }

    const select = {
      id: true,
      name: true,
      slug: true,
      coverMedia: { select: { id: true, url: true } },
      description: true,
      status: true,
      featured: true,
      gender: true,
      breed: true,
      shelterSince: true,
      species: true,
      size: true,
      ageRange: true,
    } satisfies Prisma.AnimalSelect

    const [total, byStatusRows, bySpeciesRows, isPagedRows] = await Promise.all([
      prisma.animal.count({ where }),
      prisma.animal.groupBy({ by: ['status'], where, _count: { _all: true } }),
      prisma.animal.groupBy({ by: ['species'], where, _count: { _all: true } }),
      prisma.animal.findMany({
        where,
        select,
        orderBy: { name: 'asc' },
      }),
    ] as const)

    const isPaged = filters.page != null && filters.limit != null
    const take = isPaged ? filters.limit! : MAX_EXPORT_ROWS
    const skip = isPaged ? (filters.page! - 1) * filters.limit! : 0
    const data: AnimalListItem[] = isPaged
      ? isPagedRows.slice(skip, skip + take)
      : isPagedRows.slice(0, MAX_EXPORT_ROWS)

    return {
      data,
      total,
      truncated: !isPaged && total > data.length,
      byStatus: byStatusRows.map((row) => ({ status: row.status, count: row._count._all })),
      bySpecies: bySpeciesRows
        .map((row) => ({ species: row.species, count: row._count._all }))
        .sort((a, b) => b.count - a.count),
    }
  },

  // ---------------------------------------------------------------------------
  // RF_S4 — Evolução Mensal de Inscrições
  // ---------------------------------------------------------------------------
  /**
   * Quantidade de inscrições por mês, no fuso America/Sao_Paulo, com meses
   * sem inscrições em zero (linha do tempo contínua). Sem período informado,
   * usa os últimos 12 meses.
   */
  async findMonthlyRegistrations(filters: MonthlyReportInput): Promise<{
    months: MonthlyRegistrationPoint[]
    total: number
    /** Mês com mais inscrições (empate ⇒ mês mais antigo). */
    peak: MonthlyRegistrationPoint | null
  }> {
    const currentMonth = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo',
    }).format(new Date()).slice(0, 7)

    let from = filters.fromMonth ?? monthAdd(filters.toMonth ?? currentMonth, -11)
    const to = filters.toMonth ?? currentMonth

    // Sem from e com to muito antigo: limita a 36 meses atrás.
    if (monthsBetweenCount(from, to) > MAX_EXPORT_MONTHS) {
      from = monthAdd(to, -MAX_EXPORT_MONTHS)
    }

    const rangeStart = new Date(`${from}-01T00:00:00${SP_OFFSET}`)
    const rangeEnd = new Date(`${monthAdd(to, 1)}-01T00:00:00${SP_OFFSET}`)

    const conditions: Prisma.Sql[] = [
      Prisma.sql`"createdAt" >= ${rangeStart}`,
      Prisma.sql`"createdAt" < ${rangeEnd}`,
    ]
    if (filters.projectId) {
      conditions.push(Prisma.sql`"projectId" = ${filters.projectId}`)
    }

    // COUNT(*)::int evita bigint (que o driver pg entrega como string).
    const rawRows = await prisma.$queryRaw<{ month: string; count: number }[]>(
      Prisma.sql`
        SELECT
          to_char("createdAt" AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM') AS month,
          COUNT(*)::int AS count
        FROM "Registration"
        WHERE ${Prisma.join(conditions, ' AND ')}
        GROUP BY 1
        ORDER BY 1 ASC
      `,
    )

    const countByMonth = new Map(rawRows.map((row) => [row.month, row.count]))
    const months: MonthlyRegistrationPoint[] = monthBetween(from, to).map((month) => ({
      month,
      count: countByMonth.get(month) ?? 0,
    }))

    const total = months.reduce((sum, point) => sum + point.count, 0)
    const peak = months.reduce<MonthlyRegistrationPoint | null>(
      (best, point) => (best == null || point.count > best.count ? point : best),
      null,
    )

    return {
      months,
      total,
      peak: peak && peak.count > 0 ? peak : null,
    }
  },

  // ---------------------------------------------------------------------------
  // RF_S5 — Relatório de Transparência (documentos institucionais)
  // ---------------------------------------------------------------------------
  /**
   * Inventário dos documentos publicados, com contagens por categoria.
   *
   * - `year` é o ano de REFERÊNCIA do documento (não a data de upload): um
   *   "Relatório Anual 2025" enviado em 2026 interessa a 2025.
   * - `years` (opções do filtro) é calculado SEM o filtro de ano, para o
   *   select não "encolher" ao escolher um ano.
   * - `categoriesWithoutDocuments` é GLOBAL (sem filtros): é lacuna de
   *   acervo, não ausência de resultado da busca.
   * - `byCategory` inclui TODAS as categorias (count 0 quando vazia), para a
   *   tela mostrar a cobertura completa.
   */
  async findTransparencyReport(
    filters: TransparencyReportInput & { page?: number; limit?: number },
  ): Promise<
    ReportResult<DocumentReportItem> & {
      byCategory: { id: string; name: string; count: number }[]
      categoriesWithoutDocuments: string[]
      totalWithoutYear: number
      years: number[]
    }
  > {
    const search: Prisma.DocumentWhereInput = filters.search
      ? {
          OR: [
            { title: { contains: filters.search, mode: 'insensitive' } },
            { description: { contains: filters.search, mode: 'insensitive' } },
          ],
        }
      : {}

    const where: Prisma.DocumentWhereInput = {
      ...search,
      ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
      ...(filters.year ? { year: filters.year } : {}),
    }

    // Sem o filtro de ano: mantém as opções do select completas.
    const whereWithoutYear: Prisma.DocumentWhereInput = {
      ...search,
      ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
    }

    const select = {
      id: true,
      title: true,
      description: true,
      fileUrl: true,
      year: true,
      createdAt: true,
      category: { select: { id: true, name: true } },
    } satisfies Prisma.DocumentSelect

    const [total, totalWithoutYear, byCategoryRows, categories, yearRows, isPagedRows] =
      await Promise.all([
        prisma.document.count({ where }),
        prisma.document.count({ where: { ...where, year: null } }),
        prisma.document.groupBy({ by: ['categoryId'], where, _count: { _all: true } }),
        // Sem filtros: com _count para separar "cobertura do acervo" das
        // contagens do recorte atual.
        prisma.documentCategory.findMany({
          select: { id: true, name: true, _count: { select: { documents: true } } },
          orderBy: { name: 'asc' },
        }),
        prisma.document.groupBy({ by: ['year'], where: whereWithoutYear, _count: { _all: true } }),
        prisma.document.findMany({
          where,
          select,
          // Ano de referência desc; documentos sem ano ao final.
          orderBy: [{ year: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }],
        }),
      ] as const)

    const countByCategory = new Map(byCategoryRows.map((row) => [row.categoryId, row._count._all]))

    const byCategory = categories.map((category) => ({
      id: category.id,
      name: category.name,
      count: countByCategory.get(category.id) ?? 0,
    }))

    const years = yearRows
      .map((row) => row.year)
      .filter((year): year is number => year != null)
      .sort((a, b) => b - a)

    const isPaged = filters.page != null && filters.limit != null
    const take = isPaged ? filters.limit! : MAX_EXPORT_ROWS
    const skip = isPaged ? (filters.page! - 1) * filters.limit! : 0
    const data: DocumentReportItem[] = isPaged
      ? isPagedRows.slice(skip, skip + take)
      : isPagedRows.slice(0, MAX_EXPORT_ROWS)

    return {
      data,
      total,
      truncated: !isPaged && total > data.length,
      byCategory,
      categoriesWithoutDocuments: categories
        .filter((category) => category._count.documents === 0)
        .map((category) => category.name),
      totalWithoutYear,
      years,
    }
  },
}
