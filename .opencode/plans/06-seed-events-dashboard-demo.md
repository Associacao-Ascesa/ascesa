# 06 — Seeds com Eventos Futuros e Histórico de Inscrições (opcional)

> **Opcional.** O plano 04 funciona sem este: os blocos simplesmente caem nos empty states.
> Este plano só melhora a demonstração local e a cobertura E2E. Pode ser aplicado depois.

## Problema

Hoje (2026-12-14), **todos** os eventos dos seeds estão no passado e as inscrições
nascem com `createdAt = agora`:

- `prisma/seed-dev.ts` — 12 projetos, datas entre `2025-06-15` e `2026-01-10`.
- `prisma/seed-test.ts` — 1 projeto, `eventDate: 2025-08-01`, 1 inscrição PENDING.

Consequências no dashboard novo:

- "Eventos em 30 dias" = 0 e "Próximos eventos" sempre vazio.
- "Inscrições por mês" mostra um único mês com todos os dados.
- "há X dias" da fila de avaliação sempre `hoje`.
- A apresentação acadêmica fica com blocos vazios justamente nos pontos novos.

## Objetivo

Dados de demonstração realistas **sem tocar em schema, API ou services**:

1. Alguns eventos futuros (para "Próximos eventos" e o KPI de 30 dias).
2. Inscrições espalhadas nos últimos 6 meses (para o gráfico mensal).
3. Um evento futuro no seed de teste, com ocupação e pendências (para E2E).

## Implementação

### 1. `prisma/seed-dev.ts` — datas relativas e histórico

**Eventos futuros** — trocar as datas fixas de alguns itens de `projectsByArea`
por offsets relativos ao dia do seed. Helper no topo do arquivo:

```ts
/** Data de evento futura, N dias a partir do momento do seed. */
const eventInDays = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString()
```

Sugestão de troca (manter pelo menos 2 eventos no passado para dar histórico):

| Projeto | Hoje | Proposta |
|---|---|---|
| Campanha CastraVerão | `2026-01-10T08:00:00Z` | `eventInDays(9)` |
| Campanha Dezembro Verde | `2025-12-01T09:00:00Z` | `eventInDays(21)` |
| Feira de Adoção — Parque Ibirapuera | `2025-07-06T09:00:00Z` | `eventInDays(37)` |
| Mutirão de Consultas Populares | `2025-07-05T08:00:00Z` | `eventInDays(58)` |

`eventDate` é gravado com `new Date(data.eventDate)` (linha 888), então a string ISO
continua funcionando. O seed já faz `deleteMany` de projetos antes de recriar, portanto
rodar de novo atualiza as datas.

**Histórico de inscrições** — hoje (linhas ~952-962) as 6 inscrições são criadas com
`createdAt` implícito. Adicionar `createdAt` explícito espalhado nos últimos 6 meses:

```ts
const registrationsData = volunteers.slice(0, 6).map((volunteer, i) => {
  const project = projectsCreated[i % projectsCreated.length]
  return {
    volunteerId: volunteer.id,
    projectId: project.id,
    status: (i < 3 ? 'APPROVED' : 'PENDING') as 'APPROVED' | 'PENDING',
    message: i < 3 ? null : 'Gostaria muito de participar deste evento!',
    // Distribui nos últimos 6 meses para o gráfico mensal ter forma.
    createdAt: new Date(Date.now() - (i * 16 + 4) * 24 * 60 * 60 * 1000),
  }
})
```

Trocar o `slice(0, 6)` por `slice(0, volunteers.length)` (hoje são 10 voluntários e 12
projetos): cada voluntário fica em um projeto diferente, sem repetir o par
`(volunteerId, projectId)` — não há unique no banco, mas repetir o par polui os dados.

### 2. `prisma/seed-test.ts` — evento futuro para E2E

Manter "Operação Resgate" (`2025-08-01`, 1 PENDING da Ana Lima) intacto: os testes
existentes dependem do título e do fluxo de avaliação.

Adicionar **um segundo projeto** com data futura e inscrições em estados diferentes:

```ts
const futureProject = await prisma.project.create({
  data: {
    title: 'Feira de Adoção — Praça Central',
    slug: 'feira-adocao-praca-central',
    description: 'Feira de adoção com animais resgatados.',
    content: 'Evento de adoção aberto ao público.',
    coverMediaId: projectCoverMediaId,
    featured: false,
    areaId: area.id,
    eventDate: new Date(Date.now() + 20 * 24 * 60 * 60 * 1000),
    location: 'Praça Central, Guarujá — SP',
    vacancies: 20,
  },
})

const futureVolunteers = await Promise.all([
  prisma.volunteer.create({ data: { name: 'Bruno Souza', email: 'bruno.souza@email.com', phone: '11977776666' } }),
  prisma.volunteer.create({ data: { name: 'Carla Dias', email: 'carla.dias@email.com', phone: '11966665555' } }),
  prisma.volunteer.create({ data: { name: 'Diego Alves', email: 'diego.alves@email.com', phone: '11955554444' } }),
])

await prisma.registration.createMany({
  data: [
    { volunteerId: futureVolunteers[0]!.id, projectId: futureProject.id, status: 'APPROVED', createdAt: new Date(Date.now() - 5 * 86_400_000) },
    { volunteerId: futureVolunteers[1]!.id, projectId: futureProject.id, status: 'APPROVED', createdAt: new Date(Date.now() - 3 * 86_400_000) },
    { volunteerId: futureVolunteers[2]!.id, projectId: futureProject.id, status: 'PENDING', message: 'Posso ajudar no período da tarde.', createdAt: new Date(Date.now() - 2 * 86_400_000) },
  ],
})
```

- `createdAt` no passado mantém a Ana Lima (criada depois, no "agora" do seed) entre as
  5 mais recentes — o assert do plano 04 (`Últimas inscrições` → "Ana Lima") continua válido.
- O evento futuro aparece em "Próximos eventos" com `2/20` aprovados e badge "1 pendente".
- O KPI "Eventos em 30 dias" passa a valer 1.
- A fila de avaliação ganha uma segunda linha ("Feira de Adoção — Praça Central").
- Nada é ADMIN-only; não há efeito em permissões.

> Os 3 novos voluntários precisam de e-mail único. Se rodar o seed duas vezes sem
> limpar o banco, o `create` falha — o seed já assume banco limpo (faz `deleteMany`).

### 3. E2E adicional (depois deste plano)

Em `e2e/admin/dashboard.spec.ts`:

- KPI "Eventos em 30 dias" contém `1`.
- `[data-testid="upcoming-events"]` contém "Feira de Adoção — Praça Central" e `2/20`.
- `[data-testid="pending-evaluations"]` contém as duas linhas.
- "Últimas inscrições" continua contendo "Ana Lima".

## Impacto

| Área | Efeito |
|---|---|
| Banco/schema | nenhum (só dados de seed) |
| `/projetos` público | passa a listar um evento futuro a mais no seed de teste e datas futuras no dev |
| E2E público | nenhum assert depende de data ou contagem de projetos |
| E2E admin projetos | "Operação Resgate" continua visível; nenhuma mudança |
| Dashboard | blocos deixam de ficar vazios e o gráfico mensal ganha forma |
| Produção | **não roda seed** — efeito só em dev/test |

## Verificação

```bash
# Dev (recria os dados de demonstração)
npm run db:seed:dev

# Teste (o Playwright sobe o próprio servidor com .env.test)
npm run db:test:seed

npx dotenv-cli -e .env.test -- npx playwright test e2e/public/donations.spec.ts e2e/public/projects.spec.ts --project=public
npx dotenv-cli -e .env.test -- npx playwright test e2e/admin/dashboard.spec.ts e2e/admin/projects.spec.ts --project=admin
```

Checklist:

- [ ] Dashboard dev: "Próximos eventos" com 2+ linhas e barras de ocupação
- [ ] KPI "Eventos em 30 dias" > 0
- [ ] Gráfico de barras com vários meses preenchidos
- [ ] Fila de avaliação com "há X dias" variados
- [ ] Seed de teste: evento futuro com 2 aprovados + 1 pendente
- [ ] E2E `public/donations`, `public/projects`, `admin/dashboard` e `admin/projects` verdes
- [ ] Reexecutar o seed em banco limpo não gera erro de e-mail duplicado

## Rollback

Reverter `prisma/seed-dev.ts`/`prisma/seed-test.ts` e rodar os seeds novamente.
Nenhuma migração para desfazer.
