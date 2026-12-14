import Link from 'next/link'
import { ArrowRight, CalendarClock, MapPin } from 'lucide-react'
import { ptBR } from 'date-fns/locale'

import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { EmptyState } from '@/components/empty-state'
import { Progress } from '@/components/ui/progress'
import { formatUTC } from '@/lib/utils-date'

export type UpcomingEventItem = {
  id: string
  title: string
  areaTitle: string
  eventDate: string
  location: string | null
  vacancies: number | null
  approvedCount: number
  pendingCount: number
}

type UpcomingEventsProps = {
  events: UpcomingEventItem[]
}

export function UpcomingEvents({ events }: UpcomingEventsProps) {
  return (
    <Card className="h-full" data-testid="upcoming-events">
      <CardHeader>
        <CardTitle>Próximos eventos</CardTitle>
        <CardDescription>Ocupação das próximas ações com data marcada.</CardDescription>
      </CardHeader>
      <CardContent>
        {events.length === 0 ? (
          <EmptyState
            icon={CalendarClock}
            title="Nenhum evento agendado"
            description="Crie um projeto com data para vê-lo aqui."
          />
        ) : (
          <ul className="divide-y">
            {events.map((event) => {
              const vacancies = event.vacancies
              const hasVacancies = vacancies != null && vacancies > 0
              const occupancy =
                vacancies != null && vacancies > 0
                  ? Math.min(100, Math.round((event.approvedCount / vacancies) * 100))
                  : 0

              return (
                <li key={event.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="flex w-12 shrink-0 flex-col items-center rounded-md border bg-muted/40 py-1.5">
                    <span className="text-lg font-semibold leading-none">
                      {formatUTC(event.eventDate, 'dd')}
                    </span>
                    <span className="text-[10px] uppercase text-muted-foreground">
                      {formatUTC(event.eventDate, 'MMM', { locale: ptBR })}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="truncate text-sm font-medium">{event.title}</p>
                      {event.pendingCount > 0 && (
                        <Badge variant="secondary" className="shrink-0 text-[10px]">
                          {event.pendingCount} pendente{event.pendingCount !== 1 ? 's' : ''}
                        </Badge>
                      )}
                    </div>

                    <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                      <MapPin className="h-3 w-3 shrink-0" />
                      {event.location ?? event.areaTitle}
                    </p>

                    {hasVacancies ? (
                      <div className="space-y-1">
                        <Progress value={occupancy} />
                        <p className="text-xs text-muted-foreground">
                          {event.approvedCount}/{event.vacancies} vagas preenchidas
                        </p>
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        {event.approvedCount} aprovado{event.approvedCount !== 1 ? 's' : ''}
                      </p>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>
      <CardFooter>
        <Link
          href="/admin/projects"
          className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          Ver todos os projetos
          <ArrowRight className="h-4 w-4" />
        </Link>
      </CardFooter>
    </Card>
  )
}
