import { format, type Locale } from 'date-fns'

// Brasil não adota horário de verão desde 2019: offset fixo todo o ano.
const SP_OFFSET = '-03:00'
const SP_TIME_ZONE = 'America/Sao_Paulo'

/** 'YYYY-MM-DD' do dia corrente em São Paulo. */
function spIsoDate(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: SP_TIME_ZONE }).format(date)
}

/** Início do dia (00:00) em São Paulo, como instante UTC. */
export function startOfSpDay(date = new Date()): Date {
  return new Date(`${spIsoDate(date)}T00:00:00${SP_OFFSET}`)
}

/** Mês corrente em São Paulo no formato 'YYYY-MM'. */
export function spIsoMonth(date = new Date()): string {
  return spIsoDate(date).slice(0, 7)
}

/** Soma (ou subtrai) meses de um 'YYYY-MM'. */
export function shiftIsoMonth(isoMonth: string, delta: number): string {
  const [year, month] = isoMonth.split('-').map(Number)
  const d = new Date(Date.UTC(year, month - 1 + delta, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

export function dateInputToISO(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return `${value}T00:00:00.000Z`
  return new Date(value).toISOString()
}

export function nowISO(): string {
  return new Date().toISOString()
}

export function toDateInput(value: string | Date): string {
  const d = new Date(value)
  const year = d.getUTCFullYear()
  const month = String(d.getUTCMonth() + 1).padStart(2, '0')
  const day = String(d.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function formatUTC(value: string | Date, fmt: string, options?: { locale?: Locale }): string {
  const d = new Date(value)
  const utcDate = new Date(
    Date.UTC(
      d.getUTCFullYear(),
      d.getUTCMonth(),
      d.getUTCDate(),
      d.getUTCHours(),
      d.getUTCMinutes(),
      d.getUTCSeconds(),
      d.getUTCMilliseconds(),
    ),
  )
  return options?.locale ? format(utcDate, fmt, { locale: options.locale }) : format(utcDate, fmt)
}
