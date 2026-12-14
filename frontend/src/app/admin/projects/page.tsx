import { ProjectsContent } from './_sections'

type AdminProjectsPageProps = {
  searchParams: Promise<{ project?: string | string[] }>
}

export default async function AdminProjectsPage({ searchParams }: AdminProjectsPageProps) {
  const { project } = await searchParams
  const initialProjectId = typeof project === 'string' ? project : undefined

  return (
    <ProjectsContent
      key={initialProjectId ?? 'all'}
      initialProjectId={initialProjectId}
    />
  )
}
