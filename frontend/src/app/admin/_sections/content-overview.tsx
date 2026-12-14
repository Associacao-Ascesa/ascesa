import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

type ContentOverviewProps = {
  areas: number
  projects: number
  volunteers: number
  posts: number
  animals: number
  paymentMethods: number
  testimonials: number
  fiscalNotes: number
  users: number
  teamMembers: number
  partners: number
  documents: number
  galleryImages: number
}

export function ContentOverview({
  areas,
  projects,
  volunteers,
  posts,
  animals,
  paymentMethods,
  testimonials,
  fiscalNotes,
  users,
  teamMembers,
  partners,
  documents,
  galleryImages,
}: ContentOverviewProps) {
  const groups = [
    {
      title: 'Conteúdo',
      items: [
        { label: 'Projetos', value: projects },
        { label: 'Blog', value: posts },
        { label: 'Animais', value: animals },
        { label: 'Documentos', value: documents },
        { label: 'Galeria', value: galleryImages },
        { label: 'Depoimentos', value: testimonials },
        { label: 'Áreas', value: areas },
        { label: 'Parceiros', value: partners },
      ],
    },
    {
      title: 'Pessoas',
      items: [
        { label: 'Voluntários', value: volunteers },
        { label: 'Equipe', value: teamMembers },
        { label: 'Usuários', value: users },
      ],
    },
    {
      title: 'Doações',
      items: [
        { label: 'Pagamentos', value: paymentMethods },
        { label: 'Notas Fiscais', value: fiscalNotes },
      ],
    },
  ]

  return (
    <Card className="h-full" data-testid="content-overview">
      <CardHeader>
        <CardTitle>Conteúdo do site</CardTitle>
        <CardDescription>Total de registros por área do sistema.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6 @xl/main:grid-cols-3">
        {groups.map((group) => (
          <div key={group.title} className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {group.title}
            </h3>
            <dl className="space-y-1.5">
              {group.items.map((item) => (
                <div key={item.label} className="flex items-center justify-between gap-2 text-sm">
                  <dt className="text-muted-foreground">{item.label}</dt>
                  <dd className="font-medium tabular-nums">{item.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
