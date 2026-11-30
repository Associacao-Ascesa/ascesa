// =============================================================================
// src/schemas/report.schema.ts — Filtros dos relatórios (RF_S1 a RF_S5)
// =============================================================================
// Estes schemas são a fonte única de verdade dos filtros: a mesma validação é
// aplicada na tela e nas rotas de exportação, garantindo que "o que se vê é o
// que se baixa" e que o total é o mesmo em tela/PDF/CSV.
// Datas chegam como <input type="date"> (AAAA-MM-DD); meses como AAAA-MM.
// A conversão para o fuso America/Sao_Paulo fica no service (report.service).

import { z } from 'zod'
import { RegistrationStatus } from '@/generated/prisma/enums'
import { animalFiltersSchema } from './animal.filters.schema'

const dateInput = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data deve estar no formato AAAA-MM-DD')

const monthInput = z
  .string()
  .regex(/^\d{4}-\d{2}$/, 'Mês deve estar no formato AAAA-MM')

// Diferente de filtro comum — remove valores em branco vindos de searchParams.
const optionalText = z
  .string()
  .trim()
  .transform((value) => (value === '' ? undefined : value))
  .optional()

// RF_S1 — Relatório de Voluntários
export const volunteersReportSchema = z
  .object({
    search: optionalText,
    projectId: optionalText,
    status: z.nativeEnum(RegistrationStatus).optional(),
    from: dateInput.optional(),
    to: dateInput.optional(),
  })
  .refine((filters) => !filters.from || !filters.to || filters.from <= filters.to, {
    message: 'A data inicial deve ser menor ou igual à final',
    path: ['from'],
  })

// RF_S2 — Relatório de Inscrições por Projeto
export const registrationsReportSchema = z
  .object({
    projectId: optionalText,
    status: z.nativeEnum(RegistrationStatus).optional(),
    from: dateInput.optional(),
    to: dateInput.optional(),
  })
  .refine((filters) => !filters.from || !filters.to || filters.from <= filters.to, {
    message: 'A data inicial deve ser menor ou igual à final',
    path: ['from'],
  })

// RF_S3 — Relatório de Animais (reutiliza o schema de filtros de Animal, e o
// projeto não registra adoções: status é apenas o estado atual do animal)
export const animalsReportSchema = animalFiltersSchema.pick({
  species: true,
  size: true,
  ageRange: true,
  gender: true,
  status: true,
})

// RF_S4 — Evolução Mensal de Inscrições
export const monthlyReportSchema = z
  .object({
    fromMonth: monthInput.optional(),
    toMonth: monthInput.optional(),
    projectId: optionalText,
  })
  .refine(
    (filters) => !filters.fromMonth || !filters.toMonth || filters.fromMonth <= filters.toMonth,
    { message: 'O mês inicial deve ser menor ou igual ao final', path: ['fromMonth'] },
  )
  .refine(
    (filters) => {
      if (!filters.fromMonth || !filters.toMonth) return true
      const [fromYear, fromMonth] = filters.fromMonth.split('-').map(Number)
      const [toYear, toMonth] = filters.toMonth.split('-').map(Number)
      return (toYear - fromYear) * 12 + (toMonth - fromMonth) <= 36
    },
    { message: 'O período mensal não pode exceder 36 meses', path: ['toMonth'] },
  )

// RF_S5 — Relatório de Transparência (documentos institucionais)
// `year` é o ano de referência do documento (não a data de upload): é o
// recorte que interessa à prestação de contas. Documentos sem ano ficam
// visíveis quando nenhum ano é filtrado.
export const transparencyReportSchema = z.object({
  search: optionalText,
  categoryId: optionalText,
  year: z.coerce.number().int().min(1900).max(2100).optional(),
})

export type VolunteersReportInput = z.infer<typeof volunteersReportSchema>
export type RegistrationsReportInput = z.infer<typeof registrationsReportSchema>
export type AnimalsReportInput = z.infer<typeof animalsReportSchema>
export type MonthlyReportInput = z.infer<typeof monthlyReportSchema>
export type TransparencyReportInput = z.infer<typeof transparencyReportSchema>
