import Link from 'next/link'
import { CheckCircle2, Eye } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState } from '@/components/empty-state'
import { formatUTC } from '@/lib/utils-date'

export type PendingEvaluationProject = {
  id: string
  title: string
  areaTitle: string
  eventDate: string | null
  pendingCount: number
  totalRegistrations: number
  waitingDays: number
}

type PendingEvaluationsProps = {
  projects: PendingEvaluationProject[]
}

function waitingLabel(days: number): string {
  if (days <= 0) return 'hoje'
  if (days === 1) return 'há 1 dia'
  return `há ${days} dias`
}

export function PendingEvaluations({ projects }: PendingEvaluationsProps) {
  return (
    <Card className="h-full" data-testid="pending-evaluations">
      <CardHeader>
        <CardTitle>Fila de avaliação</CardTitle>
        <CardDescription>Projetos com inscrições esperando resposta.</CardDescription>
      </CardHeader>
      <CardContent>
        {projects.length === 0 ? (
          <EmptyState
            icon={CheckCircle2}
            title="Nenhuma inscrição pendente"
            description="Tudo em dia por aqui."
          />
        ) : (
          <ul className="divide-y">
            {projects.map((project) => (
              <li
                key={project.id}
                className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-medium">{project.title}</p>
                    <Badge variant="secondary" className="shrink-0 text-[10px]">
                      {project.pendingCount} de {project.totalRegistrations} inscrições
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {project.areaTitle}
                    {project.eventDate
                      ? ` · ${formatUTC(project.eventDate, 'dd/MM/yyyy')}`
                      : ''}{' '}
                    · {waitingLabel(project.waitingDays)}
                  </p>
                </div>
                <Button asChild variant="outline" size="sm" className="shrink-0">
                  <Link href={`/admin/projects?project=${project.id}`}>
                    <Eye className="mr-2 h-4 w-4" />
                    Avaliar
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
