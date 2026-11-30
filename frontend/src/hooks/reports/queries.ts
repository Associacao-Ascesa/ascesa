// =============================================================================
// src/hooks/reports/queries.ts — TanStack Query das funções de saída
// =============================================================================
// Relatórios são leitura (sem mutations de invalidação): cada hook recebe os
// filtros que vêm da URL, e a key muda com eles (cache por combinação).
// Downloads não passam por useQuery — são ações disparadas no clique
// (ReportsApi.downloadX) com toast em chamador.

import { useQuery, keepPreviousData, queryOptions } from '@tanstack/react-query'
import { ReportsApi } from '@/lib/api/reports'
import type {
  AnimalsReportInput,
  MonthlyReportInput,
  RegistrationsReportInput,
  TransparencyReportInput,
  VolunteersReportInput,
} from '@/schemas/report.schema'

export const reportKeys = {
  all: ['reports'] as const,
  volunteers: (filters: VolunteersReportFilters) => [...reportKeys.all, 'volunteers', filters] as const,
  registrations: (filters: RegistrationsReportFilters) =>
    [...reportKeys.all, 'registrations', filters] as const,
  animals: (filters: AnimalsReportFilters) => [...reportKeys.all, 'animals', filters] as const,
  monthly: (filters: MonthlyReportInput) => [...reportKeys.all, 'monthly', filters] as const,
  transparency: (filters: TransparencyReportFilters) =>
    [...reportKeys.all, 'transparency', filters] as const,
}

// Paginação atual: page/limit completam os filtros da URL (source única = URL)
type VolunteersReportFilters = VolunteersReportInput & { page?: number; limit?: number }
type RegistrationsReportFilters = RegistrationsReportInput & { page?: number; limit?: number }
type AnimalsReportFilters = AnimalsReportInput & { page?: number; limit?: number }
type TransparencyReportFilters = TransparencyReportInput & { page?: number; limit?: number }

export const volunteersReportQueryOptions = (filters: VolunteersReportFilters) =>
  queryOptions({
    queryKey: reportKeys.volunteers(filters),
    queryFn: () => ReportsApi.findVolunteersReport(filters),
    placeholderData: keepPreviousData,
  })

export const registrationsReportQueryOptions = (filters: RegistrationsReportFilters) =>
  queryOptions({
    queryKey: reportKeys.registrations(filters),
    queryFn: () => ReportsApi.findRegistrationsReport(filters),
    placeholderData: keepPreviousData,
  })

export const animalsReportQueryOptions = (filters: AnimalsReportFilters) =>
  queryOptions({
    queryKey: reportKeys.animals(filters),
    queryFn: () => ReportsApi.findAnimalsReport(filters),
    placeholderData: keepPreviousData,
  })

export const monthlyReportQueryOptions = (filters: MonthlyReportInput) =>
  queryOptions({
    queryKey: reportKeys.monthly(filters),
    queryFn: () => ReportsApi.findMonthlyReport(filters),
    placeholderData: keepPreviousData,
  })

export const transparencyReportQueryOptions = (filters: TransparencyReportFilters) =>
  queryOptions({
    queryKey: reportKeys.transparency(filters),
    queryFn: () => ReportsApi.findTransparencyReport(filters),
    placeholderData: keepPreviousData,
  })

export function useVolunteersReport(filters: VolunteersReportFilters) {
  return useQuery(volunteersReportQueryOptions(filters))
}

export function useRegistrationsReport(filters: RegistrationsReportFilters) {
  return useQuery(registrationsReportQueryOptions(filters))
}

export function useAnimalsReport(filters: AnimalsReportFilters) {
  return useQuery(animalsReportQueryOptions(filters))
}

export function useMonthlyReport(filters: MonthlyReportInput) {
  return useQuery(monthlyReportQueryOptions(filters))
}

export function useTransparencyReport(filters: TransparencyReportFilters) {
  return useQuery(transparencyReportQueryOptions(filters))
}
