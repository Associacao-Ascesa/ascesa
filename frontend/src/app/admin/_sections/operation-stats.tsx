import Link from 'next/link'
import {
  ArrowRight,
  CalendarClock,
  ClipboardCheck,
  Minus,
  PawPrint,
  TrendingDown,
  TrendingUp,
  UserPlus,
} from 'lucide-react'

import {
  Stat,
  StatDescription,
  StatIndicator,
  StatLabel,
  StatTrend,
  StatValue,
} from '@/components/ui/stat'
import { formatUTC } from '@/lib/utils-date'

type OperationStatsProps = {
  pending: number
  oldestPending: { projectId: string | null; waitingDays: number } | null
  eventsIn30Days: number
  nextEventDate: string | null
  newVolunteers30d: number
  previousVolunteers30d: number
  availableAnimals: number
  adoptedAnimals: number
}

function waitingLabel(days: number): string {
  if (days <= 0) return 'hoje'
  if (days === 1) return 'há 1 dia'
  return `há ${days} dias`
}

export function OperationStats({
  pending,
  oldestPending,
  eventsIn30Days,
  nextEventDate,
  newVolunteers30d,
  previousVolunteers30d,
  availableAnimals,
  adoptedAnimals,
}: OperationStatsProps) {
  const pendingHref = oldestPending?.projectId
    ? `/admin/projects?project=${oldestPending.projectId}`
    : '/admin/projects'

  const variation = newVolunteers30d - previousVolunteers30d
  const trend = variation > 0 ? 'up' : variation < 0 ? 'down' : 'neutral'
  const TrendIcon = variation > 0 ? TrendingUp : variation < 0 ? TrendingDown : Minus
  const variationLabel =
    variation === 0
      ? 'mesmo volume dos 30 dias anteriores'
      : `${variation > 0 ? '+' : ''}${variation} vs. 30 dias anteriores`

  const pendingDescription =
    pending === 0
      ? 'Nenhuma pendência'
      : oldestPending
        ? `mais antiga ${waitingLabel(oldestPending.waitingDays)}`
        : 'aguardando avaliação'

  return (
    <div
      className="grid gap-4 @xl/main:grid-cols-2 @5xl/main:grid-cols-4"
      data-testid="operation-stats"
    >
      <Link href={pendingHref} className="group block">
        <Stat className="h-full transition-colors group-hover:border-primary/40">
          <StatIndicator variant="icon" color="warning">
            <ClipboardCheck className="h-5 w-5" />
          </StatIndicator>
          <StatLabel>Inscrições pendentes</StatLabel>
          <StatValue className="text-2xl font-semibold tabular-nums">{pending}</StatValue>
          <StatDescription>{pendingDescription}</StatDescription>
          <StatTrend trend="neutral" className="mt-1">
            Avaliar <ArrowRight />
          </StatTrend>
        </Stat>
      </Link>

      <Link href="/admin/projects" className="group block">
        <Stat className="h-full transition-colors group-hover:border-primary/40">
          <StatIndicator variant="icon" color="info">
            <CalendarClock className="h-5 w-5" />
          </StatIndicator>
          <StatLabel>Eventos em 30 dias</StatLabel>
          <StatValue className="text-2xl font-semibold tabular-nums">{eventsIn30Days}</StatValue>
          <StatDescription>
            {nextEventDate
              ? `próximo em ${formatUTC(nextEventDate, 'dd/MM/yyyy')}`
              : 'Nenhum evento agendado'}
          </StatDescription>
          <StatTrend trend="neutral" className="mt-1">
            Ver projetos <ArrowRight />
          </StatTrend>
        </Stat>
      </Link>

      <Link href="/admin/volunteers" className="group block">
        <Stat className="h-full transition-colors group-hover:border-primary/40">
          <StatIndicator variant="icon" color="success">
            <UserPlus className="h-5 w-5" />
          </StatIndicator>
          <StatLabel>Novos voluntários (30 dias)</StatLabel>
          <StatValue className="text-2xl font-semibold tabular-nums">
            {newVolunteers30d}
          </StatValue>
          <StatDescription>
            <StatTrend trend={trend} className="flex">
              <TrendIcon />
              {variationLabel}
            </StatTrend>
          </StatDescription>
          <StatTrend trend="neutral" className="mt-1">
            Ver voluntários <ArrowRight />
          </StatTrend>
        </Stat>
      </Link>

      <Link href="/animais" className="group block">
        <Stat className="h-full transition-colors group-hover:border-primary/40">
          <StatIndicator variant="icon" color="default">
            <PawPrint className="h-5 w-5" />
          </StatIndicator>
          <StatLabel>Animais disponíveis</StatLabel>
          <StatValue className="text-2xl font-semibold tabular-nums">{availableAnimals}</StatValue>
          <StatDescription>{adoptedAnimals} adotados no total</StatDescription>
          <StatTrend trend="neutral" className="mt-1">
            Ver site <ArrowRight />
          </StatTrend>
        </Stat>
      </Link>
    </div>
  )
}
