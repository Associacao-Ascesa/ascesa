import Link from 'next/link'
import { Inbox } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { ptBR } from 'date-fns/locale'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState } from '@/components/empty-state'
import { registrationStatusLabels } from '@/lib/report-format'
import type { RegistrationStatus } from '@/types'

export type RecentRegistrationItem = {
  id: string
  projectId: string
  volunteerName: string
  projectTitle: string
  status: RegistrationStatus
  createdAt: string
}

type RecentRegistrationsProps = {
  registrations: RecentRegistrationItem[]
}

const statusVariant: Record<
  RegistrationStatus,
  'secondary' | 'default' | 'destructive'
> = {
  PENDING: 'secondary',
  APPROVED: 'default',
  REJECTED: 'destructive',
}

export function RecentRegistrations({ registrations }: RecentRegistrationsProps) {
  return (
    <Card className="h-full" data-testid="recent-registrations">
      <CardHeader>
        <CardTitle>Últimas inscrições</CardTitle>
        <CardDescription>Atividade mais recente da fila de voluntários.</CardDescription>
      </CardHeader>
      <CardContent>
        {registrations.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title="Nenhuma inscrição ainda"
            description="As inscrições aparecem aqui conforme chegam."
          />
        ) : (
          <ul className="divide-y">
            {registrations.map((registration) => (
              <li key={registration.id}>
                <Link
                  href={`/admin/projects?project=${registration.projectId}`}
                  className="-mx-2 flex items-center justify-between gap-3 rounded-md px-2 py-2.5 transition-colors hover:bg-muted/50"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="truncate text-sm font-medium">{registration.volunteerName}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {registration.projectTitle} ·{' '}
                      {formatDistanceToNow(new Date(registration.createdAt), {
                        locale: ptBR,
                        addSuffix: true,
                      })}
                    </p>
                  </div>
                  <Badge variant={statusVariant[registration.status]} className="shrink-0">
                    {registrationStatusLabels[registration.status] ?? registration.status}
                  </Badge>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
