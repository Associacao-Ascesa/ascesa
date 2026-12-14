# 05 — Deep Link "Avaliar": `/admin/projects?project=<id>`

## Contexto

O plano 04 adiciona uma "Fila de avaliação" no dashboard com botões **Avaliar**.
Em vez de o dashboard duplicar o Sheet de avaliação (mais queries, mais código,
dois pontos de entrada para o mesmo fluxo), o botão leva para a página de Projetos
com o projeto-alvo na URL e o Sheet **já aberto**:

```
Dashboard → "Avaliar" → /admin/projects?project=abc123
                        → página de Projetos carrega
                        → ProjectVolunteersSheet do projeto abc123 abre sozinho
                        → avaliar/aprovar/rejeitar como hoje
                        → fechar o sheet → URL volta para /admin/projects
```

Vantagens: reutiliza `ProjectVolunteersSheet`, `useQuery` e mutações existentes;
a URL vira compartilhável ("manda o link do projeto X para alguém avaliar");
o dashboard continua sendo só resumo.

## Comportamento

1. **Abrir por URL**: qualquer `/admin/projects?project=<id>` abre o sheet daquele
   projeto assim que os dados chegam da query.
2. **Abrir pelo card**: clicar em "Ver voluntários" continua abrindo o sheet
   (sem alterar a URL — comportamento atual preservado).
3. **Fechar**: limpa o estado e faz `router.replace('/admin/projects')`, devolvendo a
   URL limpa (sem entrada extra no histórico).
4. **ID inexistente** (link antigo/projeto excluído): nada abre, um `toast.error`
   "Projeto não encontrado." e a URL é limpa. Guard com `useRef` para não repetir o toast.
5. **Já estar em `/admin/projects`** e clicar num link do dashboard para outro projeto:
   o efeito de sincronização do prop reabre o sheet com o novo ID.

## Implementação

### 1. `src/app/admin/projects/page.tsx` — ler `searchParams` (Next 16: Promise)

```tsx
import { ProjectsContent } from './_sections'

type PageProps = {
  searchParams: Promise<{ project?: string | string[] }>
}

export default async function AdminProjectsPage({ searchParams }: PageProps) {
  const { project } = await searchParams
  const initialProjectId = typeof project === 'string' ? project : undefined

  return <ProjectsContent initialProjectId={initialProjectId} />
}
```

Sem `generateStaticParams`/cache: a página já depende de sessão (layout) e de query
client-side.

### 2. `src/app/admin/projects/_sections/projects-content.tsx`

Mudanças pontuais:

```tsx
'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

type ProjectsContentProps = { initialProjectId?: string }

export function ProjectsContent({ initialProjectId }: ProjectsContentProps) {
  const router = useRouter()
  const { data: projects = [], isLoading } = useQuery(projectsWithVolunteersQueryOptions())
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    initialProjectId ?? null,
  )
  const notFoundHandled = useRef(false)

  // Navegação client-side para o MESMO route com outro ?project= (o componente
  // não remonta, então o useState não bastaria).
  useEffect(() => {
    if (initialProjectId) {
      setSelectedProjectId(initialProjectId)
      notFoundHandled.current = false
    }
  }, [initialProjectId])

  // ID inválido: avisa uma vez e limpa a URL.
  useEffect(() => {
    if (!initialProjectId || isLoading || notFoundHandled.current) return
    if (projects.some((p) => p.id === initialProjectId)) return
    notFoundHandled.current = true
    toast.error('Projeto não encontrado.')
    router.replace('/admin/projects', { scroll: false })
  }, [initialProjectId, isLoading, projects, router])

  const selectedProject =
    projects.find((p) => p.id === selectedProjectId) ?? null

  const closeSheet = () => {
    setSelectedProjectId(null)
    router.replace('/admin/projects', { scroll: false })
  }
  // ...
}
```

- `selectedProject` passa a ser **derivado** da query (não guardamos o objeto, que fica
  obsoleto após refetch/invalidação).
- O Sheet só aparece quando o projeto existe nos dados:

```tsx
{selectedProject && (
  <ProjectVolunteersSheet
    open={!!selectedProject}
    onOpenChange={(open) => {
      if (!open) closeSheet()
    }}
    projectId={selectedProject.id}
    projectTitle={selectedProject.title}
    registrations={selectedProject.registrations.map(/* igual a hoje */)}
  />
)}
```

- Botão do card: `onClick={() => setSelectedProjectId(project.id)}`
  (sem mexer na URL — o comportamento atual da página fica igual).
- Enquanto `isLoading`, o skeleton atual continua; o sheet abre automaticamente
  quando a query resolve.
- Projeto com 0 inscrições via URL direta: o sheet abre com a tabela vazia
  (o botão do card continua desabilitado, como hoje).

### 3. Links do dashboard (plano 04)

- KPI de pendentes e cada linha da fila → `/admin/projects?project=<id>`.
- Cada linha de "Últimas inscrições" → `/admin/projects?project=<id>`.
- Sem o plano 05, esses links caem em `/admin/projects` e o parâmetro é ignorado;
  nada quebra (a página atual simplesmente não lê `searchParams`).

### 4. E2E

Em `e2e/admin/dashboard.spec.ts` (ou novo caso no mesmo arquivo):

```ts
test('fila de avaliação abre o sheet do projeto', async ({ page }) => {
  await page.goto('/admin')
  await page.getByTestId('pending-evaluations').getByRole('link', { name: /avaliar/i }).first().click()

  await expect(page).toHaveURL(/\/admin\/projects\?project=/)
  await expect(page.getByRole('dialog')).toContainText('Voluntários —')
  await expect(page.getByRole('dialog')).toContainText('Ana Lima')

  // Fechar devolve a URL limpa.
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/\/admin\/projects$/)
})
```

Caso adicional (opcional): copiar a URL do passo anterior, recarregar com
`page.goto(url)` e confirmar que o sheet abre direto (garante o deep link puro).

Dependência: os `data-testid` e a fila vêm do plano 04. O seed de teste já tem
1 inscrição PENDING para "Operação Resgate" (Ana Lima) — suficiente para o teste.

## Arquivos

| Ação | Arquivo |
|---|---|
| alterar | `src/app/admin/projects/page.tsx` |
| alterar | `src/app/admin/projects/_sections/projects-content.tsx` |
| alterar | `e2e/admin/dashboard.spec.ts` (teste do deep link) |

Nenhuma mudança em `ProjectVolunteersSheet`, API, service ou schema.

## Verificação

```bash
npx tsc --noEmit
npm run lint
npm run build
npx dotenv-cli -e .env.test -- npx playwright test e2e/admin/dashboard.spec.ts --project=admin
```

Checklist:

- [ ] `/admin/projects?project=<id-válido>` abre o sheet do projeto certo
- [ ] Fechar (X, Escape ou overlay) volta para `/admin/projects` (URL limpa)
- [ ] "Ver voluntários" no card continua funcionando sem mudar a URL
- [ ] `/admin/projects?project=<id-inexistente>` mostra toast e limpa a URL (sem loop)
- [ ] Já em `/admin/projects`, clicar num link do dashboard para outro projeto reabre o sheet
- [ ] Aprovar/rejeitar e "Salvar e notificar" continuam funcionando (RF_F2 intacto)
- [ ] E2E de `e2e/admin/projects.spec.ts` segue verde
