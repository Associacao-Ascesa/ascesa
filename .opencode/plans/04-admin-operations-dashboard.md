# 04 — Dashboard Admin como Painel de Operação

## Problema

O dashboard atual (`src/app/admin/page.tsx`) é um mural de totais, não um resumo da operação:

- **13 cards com o mesmo peso** (`section-cards.tsx`): "Galeria" e "Inscrições pendentes" têm o mesmo
  destaque. A função central do sistema (RF_F2 — avaliar inscrição) não aparece em lugar nenhum.
- **Números atemporais**: tudo é "desde sempre". Não há "neste mês", "últimos 30 dias" nem
  "precisa de atenção hoje".
- **Cards são becos sem saída**: mostram o número, não levam para onde agir.
- **Gráficos de baixo sinal** (`dashboard-charts.tsx`):
  - "Voluntários por mês" mede aquisição, não a demanda operacional (inscrições para avaliar).
  - O gráfico de pizza não tem total, legenda, números nem percentuais.
  - Os meses saem em inglês (`Dec/26`) porque `format(date, 'MMM/yy')` roda sem `locale` pt-BR.
  - `ChartContainer` já renderiza um `ResponsiveContainer` internamente; o `ResponsiveContainer`
    aninhado nas linhas 30 e 60 é redundante.
- **Nada responde "o que eu faço agora?"**.

## Decisões (aprovadas)

- Painel operacional completo substituindo os 13 cards grandes.
- Blocos: **KPIs acionáveis**, **fila de avaliação (RF_F2)**, **próximos eventos**,
  **inscrições por mês**, **inscrições por status**, **últimas inscrições**,
  **conteúdo do site compacto**.
- Avaliação continua na tela de Projetos. O botão "Avaliar" usa deep link
  `/admin/projects?project=<id>` — implementado no **plano 05**.
- Sem mudança de schema, API ou services existentes. As queries ficam no `page.tsx`,
  exceção de leitura já documentada em `frontend/AGENTS.md:342`.
- "Notas fiscais do mês" e "Animais por status" **não** entram (não escolhidos).
- "adoções no mês" é impossível sem um campo `adoptedAt` — fica como melhoria futura.
- Os 13 totais atuais **não se perdem**: viram o card compacto "Conteúdo do site".

## Layout alvo

```
┌ KPIs ─────────────────────────────────────────────────────────────────────┐
│ Inscrições pendentes │ Eventos em 30 dias │ Novos voluntários │ Animais    │
│ 12 · há 8 dias       │ 4 · próximo 18/12  │ 7 · +3 vs. 30d    │ 18 · 6 ado.│
│ [Avaliar →]          │ [Ver projetos]     │ [Ver voluntários] │ [Ver site] │
└───────────────────────────────────────────────────────────────────────────┘

┌ Fila de avaliação ───────────────┐ ┌ Próximos eventos ────────────────────┐
│ Feira de adoção · 3 de 12        │ │ 18/12 · Praça · ▓▓▓▓▓░░░ 12/20       │
│ há 8 dias            [Avaliar →] │ │ 2 pendentes                          │
│ Castração · 2 de 8               │ │ 22/12 · Sede · ▓▓░░░░░░░ 4/10        │
│ há 2 dias            [Avaliar →] │ │ [Ver todos os projetos →]            │
└──────────────────────────────────┘ └──────────────────────────────────────┘

┌ Inscrições por mês ──────────────┐ ┌ Inscrições por status ───────────────┐
│ ▂▄▆▃▅█  total 42 · pico 06/2026  │ │      ◕ 42 inscrições                 │
│                                  │ │ ● Pendente 12 · 29%                  │
│                                  │ │ ● Aprovado 24 · 57%                  │
│                                  │ │ ● Rejeitado 6 · 14%                  │
└──────────────────────────────────┘ └──────────────────────────────────────┘

┌ Últimas inscrições ──────────────┐ ┌ Conteúdo do site ────────────────────┐
│ Maria · Feira · Pendente · há 2h │ │ Conteúdo: 6 posts · 18 animais ...   │
│ João · Castração · Aprovado · 1d │ │ Pessoas: 7 voluntários ...           │
└──────────────────────────────────┘ └──────────────────────────────────────┘
```

## Implementação

### 1. Helpers de data/fuso em `src/lib/utils-date.ts`

O app exibe datas no fuso `America/Sao_Paulo`, mas o servidor pode rodar em UTC
(Vercel). Para "hoje" e "mês atual" não dependerem do TZ do processo:

```ts
const SP_OFFSET = '-03:00' // Brasil não tem horário de verão desde 2019

/** Início do dia (00:00) em São Paulo, como instante UTC. */
export function startOfSpDay(date = new Date()): Date {
  const iso = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(date)
  return new Date(`${iso}T00:00:00${SP_OFFSET}`)
}

/** Mês corrente em São Paulo no formato 'YYYY-MM'. */
export function spIsoMonth(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' })
    .format(date)
    .slice(0, 7)
}

/** Soma (ou subtrai) meses de um 'YYYY-MM'. */
export function shiftIsoMonth(isoMonth: string, delta: number): string {
  const [year, month] = isoMonth.split('-').map(Number)
  const d = new Date(Date.UTC(year, month - 1 + delta, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}
```

Não alterar `formatUTC`/`toDateInput` existentes.

### 2. `src/app/admin/page.tsx` — busca de dados

Manter os 13 counts atuais (para o card compacto) e adicionar as consultas abaixo.
Tudo em um único `Promise.all` (exceto o detalhamento da fila, que depende dos IDs):

```ts
import { differenceInCalendarDays, addDays } from 'date-fns'
import { ReportService } from '@/services/report.service'
import { shiftIsoMonth, spIsoMonth, startOfSpDay } from '@/lib/utils-date'

const now = new Date()
const todayStart = startOfSpDay(now)
const toMonth = spIsoMonth(now)
const fromMonth = shiftIsoMonth(toMonth, -5)

const [counts, statusGroups, pendingGroups, upcomingEvents, eventsIn30Days,
  newVolunteers, previousVolunteers, animalGroups, recentRegistrations, monthly] =
  await Promise.all([
    Promise.all([ /* os 13 counts atuais */ ]),
    prisma.registration.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.registration.groupBy({
      by: ['projectId'],
      where: { status: 'PENDING' },
      _count: { _all: true },
      _min: { createdAt: true },
    }),
    prisma.project.findMany({
      where: { eventDate: { gte: todayStart } },
      orderBy: { eventDate: 'asc' },
      take: 4,
      select: {
        id: true, title: true, eventDate: true, location: true, vacancies: true,
        area: { select: { title: true } },
        registrations: { select: { status: true } },
      },
    }),
    prisma.project.count({
      where: { eventDate: { gte: todayStart, lt: addDays(todayStart, 30) } },
    }),
    prisma.volunteer.count({ where: { createdAt: { gte: addDays(now, -30) } } }),
    prisma.volunteer.count({
      where: { createdAt: { gte: addDays(now, -60), lt: addDays(now, -30) } },
    }),
    prisma.animal.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.registration.findMany({
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: {
        id: true, status: true, createdAt: true,
        volunteer: { select: { name: true } },
        project: { select: { id: true, title: true } },
      },
    }),
    ReportService.findMonthlyRegistrations({ fromMonth, toMonth }),
  ])
```

Detalhamento da fila (2ª etapa, sequencial):

```ts
const pendingTop = pendingGroups
  .sort((a, b) => a._min.createdAt!.getTime() - b._min.createdAt!.getTime())
  .slice(0, 5)

const pendingProjects = await prisma.project.findMany({
  where: { id: { in: pendingTop.map((g) => g.projectId) } },
  select: {
    id: true, title: true, eventDate: true,
    area: { select: { title: true } },
    _count: { select: { registrations: true } },
  },
})

const pendingQueue = pendingTop.map((group) => {
  const project = pendingProjects.find((p) => p.id === group.projectId)!
  return {
    id: project.id,
    title: project.title,
    areaTitle: project.area.title,
    eventDate: project.eventDate?.toISOString() ?? null,
    pendingCount: group._count._all,
    totalRegistrations: project._count.registrations,
    waitingDays: differenceInCalendarDays(todayStart, startOfSpDay(group._min.createdAt!)),
  }
})
```

Derivados:

```ts
const statusCounts = Object.fromEntries(
  statusGroups.map((g) => [g.status, g._count._all]),
) as Record<'PENDING' | 'APPROVED' | 'REJECTED', number>

const registrationsByStatus = (['PENDING', 'APPROVED', 'REJECTED'] as const)
  .map((status) => ({ status, count: statusCounts[status] ?? 0 }))

const animalCounts = Object.fromEntries(
  animalGroups.map((g) => [g.status, g._count._all]),
) as Record<'AVAILABLE' | 'ADOPTED' | 'FOSTERED', number>
```

Regras:

- **Pendentes**: `statusCounts.PENDING`. Projeto alvo do KPI = `pendingQueue[0]?.id`
  (ordenado pela pendência mais antiga). Sem pendências → link `/admin/projects`.
- **Eventos em 30 dias**: `eventsIn30Days`; "próximo em" usa `upcomingEvents[0]?.eventDate`
  (se não houver nenhum, "Nenhum evento agendado").
- **Novos voluntários**: janela móvel de 30 dias vs. os 30 dias anteriores (mesmo cálculo
  em qualquer TZ, pois `createdAt` é timestamp).
- **Animais**: `animalCounts.AVAILABLE` e `animalCounts.ADOPTED`.

`ReportService.findMonthlyRegistrations` já devolve os 6 meses em ordem cronológica
(inclusive meses zerados), com `total` e `peak` — não duplicar o SQL mensal.

### 3. `OperationStats` (novo)

Props:

```ts
type OperationStatsProps = {
  pending: number
  oldestPending: { projectId: string | null; waitingDays: number } | null
  eventsIn30Days: number
  nextEventDate: string | null   // ISO
  newVolunteers30d: number
  previousVolunteers30d: number
  availableAnimals: number
  adoptedAnimals: number
}
```

- 4 `Stat` (`@/components/ui/stat`) em `grid gap-4 @xl/main:grid-cols-2 @5xl/main:grid-cols-4`.
- Cada card inteiro é um `Link className="group block"`; o `Stat` recebe
  `className="h-full transition-colors group-hover:border-primary/40"` (a borda é do `Stat`,
  então o hover precisa vir do `group`).
- Ícones/cores: `ClipboardCheck`/`warning` (pendentes), `CalendarClock`/`info` (eventos),
  `UserPlus`/`success` (voluntários), `PawPrint`/`default` (animais).
- Descrições:
  - pendentes: `há X dias` da mais antiga (`hoje` quando 0) — texto auxiliar;
  - eventos: `próximo em dd/MM/yyyy` (via `formatUTC`) ou "Nenhum evento agendado";
  - voluntários: `StatTrend` com `↑/↓/→` + `+3 vs. 30 dias anteriores`
    (`up` quando `new > previous`, `down` quando `<`, `neutral` quando igual);
  - animais: `X adotados no total`.
- Links: pendentes → deep link do projeto mais antigo; eventos → `/admin/projects`;
  voluntários → `/admin/volunteers`; animais → `/animais` (não existe CRUD admin de animais).
- `data-testid="operation-stats"`.

### 4. `PendingEvaluations` (novo — o RF_F2 visível na entrada)

Props: a `pendingQueue` acima.

- Card com título "Fila de avaliação" e descrição "Projetos com inscrições esperando resposta".
- Lista (`ul`) com no máximo 5 linhas; cada linha:
  - título do projeto + área (`text-xs text-muted-foreground`);
  - `N pendentes de M inscritos` (singular/plural);
  - `há X dias` (0 → "hoje", 1 → "há 1 dia");
  - `Button asChild variant="outline" size="sm"` → `/admin/projects?project=<id>` com ícone `Eye`.
- Sem pendências: `EmptyState` (`CheckCircle2`, "Nenhuma inscrição pendente",
  "Tudo em dia por aqui.").
- `data-testid="pending-evaluations"`.

### 5. `UpcomingEvents` (novo)

Props:

```ts
events: {
  id: string
  title: string
  areaTitle: string
  eventDate: string        // ISO
  location: string | null
  vacancies: number | null
  approvedCount: number
  pendingCount: number
}[]
```

- Título "Próximos eventos"; link "Ver todos" → `/admin/projects`.
- Cada linha: data em destaque (`formatUTC(eventDate, 'dd')` + mês curto)
  e detalhes: título, local, área.
- Ocupação:
  - `vacancies` preenchido → `<Progress value={Math.min(100, approvedCount / vacancies * 100)} />`
    + `approvedCount/vacancies vagas`;
  - sem `vacancies` → `approvedCount aprovados`.
  - `pendingCount > 0` → `Badge variant="secondary"` "N pendentes".
- A ocupação considera **aprovados** (rejeitados/pendentes não ocupam vaga).
- Lista vazia: `EmptyState` (`CalendarClock`, "Nenhum evento agendado").
- `data-testid="upcoming-events"`.

### 6. `DashboardCharts` — reescrita

Props novas (datas como string, nunca `Date`):

```ts
type DashboardChartsProps = {
  registrationsByMonth: { month: string; count: number }[]   // 'YYYY-MM'
  registrationsByStatus: { status: 'PENDING' | 'APPROVED' | 'REJECTED'; count: number }[]
}
```

**Inscrições por mês** (substitui "Voluntários por mês"):

- `BarChart` com `XAxis dataKey="month"` (`tickFormatter` → `MM/AA`, ex. `06/26`),
  `Bar dataKey="count" radius={[4, 4, 0, 0]}`, `ChartTooltip` com
  `labelFormatter={(v) => monthLabel(String(v))}` e `formatter` para "N inscrições".
- `CardDescription`: `total` e pico — `42 inscrições · pico em 06/2026` (ou
  "Nenhuma inscrição nos últimos 6 meses").
- Total 0 → `EmptyState` (`CalendarRange`, "Nenhuma inscrição nos últimos 6 meses").
- Remover o `ResponsiveContainer` aninhado (o `ChartContainer` já tem um).
- Cores: `var(--chart-1)` no `ChartConfig` (o `ChartStyle` resolve `--color-count`).

**Inscrições por status** (donut com números):

- `PieChart` + `Pie innerRadius={55} outerRadius={80} paddingAngle={2} strokeWidth={0}`,
  uma `Cell` por status.
- Cores fixas via `var(--chart-2/3/4)` (variáveis globais do tema) para a legenda HTML
  fora do `ChartContainer` poder usar as mesmas cores.
- Centro do donut: total + "inscrições" em `div` absoluto sobre um wrapper `relative h-64`
  (`pointer-events-none`).
- Legenda HTML abaixo: bolinha colorida + `registrationStatusLabels[status]` +
  `count` + `percentage` (`Math.round(count / total * 100)`).
- Total 0 → `EmptyState` (`PieChart` icon, "Nenhuma inscrição registrada").
- `ChartTooltip` com `nameKey="status"` e config com os 3 labels.
- `data-testid="dashboard-charts"`.

Sem "Voluntários por mês": a aquisição de voluntários é coberta pelo KPI de 30 dias
(com variação), e o gráfico passa a medir a demanda que a equipe precisa avaliar.

### 7. `RecentRegistrations` (novo)

Props: últimas 5 inscrições (`id`, `status`, `createdAt`, `volunteer.name`, `project.id/title`).

- Card "Últimas inscrições" com `ul` de linhas clicáveis (`Link` → deep link do projeto).
- Linha: nome do voluntário, projeto, `Badge` de status
  (`PENDING` → `secondary`, `APPROVED` → `default`, `REJECTED` → `destructive`) e
  tempo relativo com `formatDistanceToNow(new Date(createdAt), { locale: ptBR, addSuffix: true })`
  ("há 2 horas"). Componente é Server Component: sem risco de hydration mismatch.
- Sem registros: `EmptyState` (`Inbox`, "Nenhuma inscrição ainda").
- `data-testid="recent-registrations"`.

### 8. `ContentOverview` — substitui `SectionCards`

- Recebe os mesmos 13 números de hoje (nenhum dado se perde).
- Um único `Card` "Conteúdo do site" com 3 grupos em `grid gap-6 @xl/main:grid-cols-3`:
  - **Conteúdo**: Projetos, Blog, Animais, Documentos, Galeria, Depoimentos, Áreas, Parceiros
  - **Pessoas**: Voluntários, Equipe, Usuários
  - **Doações**: Pagamentos, Notas Fiscais
- Cada item é `label` + valor (`tabular-nums`), sem ícones e **sem links**: `Usuários` e
  `Notas Fiscais` são rotas ADMIN-only e um link quebrado para STAFF seria pior que nenhum.
- Deletar `src/app/admin/_sections/section-cards.tsx` e trocar o export em `_sections/index.ts`.
- `data-testid="content-overview"`.

### 9. Composição em `src/app/admin/page.tsx`

```tsx
return (
  <div className="space-y-4 px-4 lg:px-6">
    <OperationStats ... />

    <div className="grid items-start gap-4 lg:grid-cols-2">
      <PendingEvaluations projects={pendingQueue} />
      <UpcomingEvents events={upcomingEvents.map(/* ... */)} />
    </div>

    <DashboardCharts
      registrationsByMonth={monthly.months}
      registrationsByStatus={registrationsByStatus}
    />

    <div className="grid items-start gap-4 lg:grid-cols-2">
      <RecentRegistrations registrations={recentRegistrations.map(/* ... */)} />
      <ContentOverview /* os 13 counts */ />
    </div>
  </div>
)
```

`px-4 lg:px-6` e o espaçamento vertical (`py-4 md:py-6`) já vêm do `admin/layout.tsx`;
o `space-y-4` cuida do ritmo entre os blocos. Nada de `mt-6` solto como hoje.

### 10. E2E — `e2e/admin/dashboard.spec.ts`

Manter os testes de sidebar e os três textos ("Voluntários", "Projetos", "Blog") — eles
continuam existindo no card compacto. Adicionar:

- KPIs: `page.locator('[data-slot="stat"]').filter({ hasText: 'Inscrições pendentes' })`
  visível; `Eventos em 30 dias` visível.
- `Fila de avaliação` + `Operação Resgate` (seed-test tem 1 inscrição PENDING).
- `Próximos eventos` visível (com o seed atual a lista fica no empty state — assert do header).
- `Inscrições por mês` e `Inscrições por status` visíveis.
- `Últimas inscrições` + `Ana Lima`.
- `Conteúdo do site` visível.

Com o plano 06 aplicado, acrescentar asserts de evento futuro e de ocupação.

## Arquivos

| Ação | Arquivo |
|---|---|
| criar | `src/app/admin/_sections/operation-stats.tsx` |
| criar | `src/app/admin/_sections/pending-evaluations.tsx` |
| criar | `src/app/admin/_sections/upcoming-events.tsx` |
| criar | `src/app/admin/_sections/recent-registrations.tsx` |
| criar | `src/app/admin/_sections/content-overview.tsx` |
| alterar | `src/app/admin/page.tsx` |
| alterar | `src/app/admin/_sections/dashboard-charts.tsx` |
| alterar | `src/app/admin/_sections/index.ts` |
| alterar | `src/lib/utils-date.ts` (helpers de fuso) |
| alterar | `e2e/admin/dashboard.spec.ts` |
| remover | `src/app/admin/_sections/section-cards.tsx` |

## Verificação

```bash
npx tsc --noEmit
npm run lint
npm run build
npm run db:test:seed
npx dotenv-cli -e .env.test -- npx playwright test e2e/admin/dashboard.spec.ts --project=admin
```

Checklist:

- [ ] KPIs mostram pendentes, eventos em 30 dias, novos voluntários (com variação) e animais
- [ ] KPI "Inscrições pendentes" leva ao projeto com a pendência mais antiga (`?project=`)
- [ ] Fila lista no máximo 5 projetos, do mais antigo para o mais recente, com "há X dias"
- [ ] Fechar o sheet volta para `/admin/projects` (sem `?project=`) — depende do plano 05
- [ ] Próximos eventos mostram ocupação `aprovados/vagas` e badge de pendentes
- [ ] Gráfico de barras tem 6 meses em pt-BR, total e pico na descrição
- [ ] Donut mostra total no centro e legenda com número + percentual
- [ ] Últimas inscrições têm badge de status, tempo relativo e link para o projeto
- [ ] Card compacto mantém os 13 números (nada sumiu em relação ao dashboard atual)
- [ ] Empty states aparecem quando não há dados (testar com banco limpo)
- [ ] Layout ok em 390, 768, 1024 e 1440 px; sem overflow horizontal
- [ ] Console do navegador sem warnings novos

## Observações

- **Seed atual**: todos os eventos do dev/test estão em 2025 (hoje é 2026-12), então
  "Próximos eventos" fica vazio e o gráfico mensal tem só um mês com dados. O plano 06
  (opcional) resolve isso com datas relativas e histórico de inscrições.
- **Custo**: ~10 queries novas além dos 13 counts que já existem; o dashboard é dinâmico
  e hoje já roda 22 queries (13 counts + 6 meses de voluntários + 3 de status).
- **Visibilidade**: `Usuários` e `Notas Fiscais` continuam aparecendo para STAFF como
  números (comportamento atual), mas sem links para rotas ADMIN-only.
- Não tocar em `admin/layout.tsx`, `app-sidebar.tsx` ou no fluxo de avaliação
  (`project-volunteers-sheet.tsx`) — o comportamento do RF_F2 permanece o mesmo.
