# Ascesa — Contexto do Projeto

Site institucional da ONG Ascesa, focada em cuidados, resgate e apoio a animais (pets). Atua com resgate e acolhimento, castração solidária, adoção responsável, apoio veterinário, educação e conscientização, entre outros.

## Stack

- **Framework**: Next.js 16 (App Router, `src/app`)
- **Linguagem**: TypeScript (strict)
- **Banco de dados**: PostgreSQL 17 + Prisma 7
- **Validação**: Zod 4
- **Estado servidor**: TanStack Query v5
- **UI**: shadcn/ui (new-york) + Tailwind CSS 4 + Radix UI
- **Animações**: Framer Motion + componentes custom (aurora-text, morphing-text, number-ticker, marquee)
- **Auth**: Better Auth — emailAndPassword, nextCookies plugin, scrypt (via `password.ts`)
- **Upload**: Cloudflare R2 (S3-compatible) com `DELETE /api/upload?url=` endpoint
- **Sanitização**: DOMPurify via `src/lib/sanitize.ts` (usado em post-detail para XSS prevention)
- **Testes E2E**: Playwright
- **Email**: Resend (API de email transacional) + React Email (Componentes) — templates em `src/emails/`
- **Cliente Resend**: `src/lib/resend.ts` — singleton inicializado com `RESEND_API_KEY`

## Estrutura de pastas

```
src/
├── app/
│   ├── (public)/          # Site público (layout com header + footer)
│   │   ├── _sections/     # Componentes exclusivos da home
│   │   ├── about/         # /sobre
│   │   ├── animals/       # /animais
│   │   ├── areas/         # /areas
│   │   ├── blog/          # /blog
│   │   ├── contact/       # /contato
│   │   ├── donations/     # /doacoes
│   │   ├── projects/      # /projetos
│   │   └── transparency/  # /transparencia
│   ├── admin/             # Painel admin (layout com sidebar)
│   │   ├── _sections/     # Componentes exclusivos do admin
│   │   ├── fiscal-notes/  # Notas fiscais (admin e submissões públicas)
│   │   ├── profile/       # Perfil do usuário logado
│   │   ├── projects/      # Projetos/eventos
│   │   ├── settings/      # Configurações do site
│   │   ├── users/         # Usuários admin
│   │   └── volunteers/    # Voluntários e inscrições
│   ├── login/             # Autenticação
│   └── api/               # 27+ rotas de API por entidade
├── components/
│   ├── ui/                # shadcn/ui — nunca editar diretamente
│   ├── admin/             # Componentes exclusivos do admin
│   │   ├── forms/         # Formulários de CRUD (1 por entidade)
│   │   │   └── fields/    # Campos reutilizáveis (TitleField, SlugField, etc.)
│   │   ├── admin-sheet.tsx
│   │   └── admin-actions.tsx
│   ├── layout/            # Header, Footer, UserMenu
│   ├── icons/             # Ícones SVG (social)
│   ├── rich-text-editor/  # Editor Tiptap
│   └── *                  # Componentes reutilizados em 2+ páginas
├── hooks/                 # Custom hooks — TanStack Query por entidade + utilitários
│   ├── animals/
│   ├── fiscal-notes/
│   ├── use-animals-filter.ts  # URL-based filter hook (searchParams, não useState)
│   └── use-profile-mutations.ts  # Profile form state + save via /api/me
├── lib/
│   ├── api/               # 19 clientes HTTP por entidade (fetch wrappers)
│   ├── animal-labels.ts   # Labels PT-BR para enums Animal (species, size, ageRange)
│   ├── api-handler.ts     # apiHandler (público), protectedApiHandler (autenticado), validationError
│   ├── sanitize.ts        # sanitizeHtml() — wrapper DOMPurify
│   ├── prisma.ts          # PrismaClient singleton (PrismaPg adapter)
│   ├── resend.ts          # Cliente Resend singleton + EMAIL_FROM
│   ├── r2.ts              # Upload Cloudflare R2
│   ├── routes.ts          # Mapa centralizado de rotas
│   ├── navigation.ts      # Links de navegação
│   ├── area-icon-map.ts   # Mapa de ícones Lucide para áreas (usar em vez de import * as icons)
│   ├── password.ts        # hashPassword(), verifyPassword() (scrypt)
│   ├── auth-client.ts     # Auth client (signIn, signOut, useSession)
│   ├── utils.ts           # cn(), getErrorMessage(), toSlug(), getPageNumbers()
│   └── utils-date.ts      # dateInputToISO(), nowISO(), toDateInput()
├── providers/             # QueryProvider (TanStack Query, staleTime 60s)
├── schemas/               # Schemas Zod por entidade
├── emails/                # Templates React Email (contact, volunteer-approved, volunteer-rejected)
├── services/              # 20 services Prisma (usados em Server Components e API routes)
├── types/                 # Tipos TypeScript globais (derivados de Prisma GetPayload)
├── generated/prisma/      # Gerado automaticamente — nunca editar
├── auth.ts                # Configuração Better Auth
```

o arquivo `proxy.ts` está no mesmo nível do /src.

## Email (Resend)

### Configuração

- **Env vars**: `RESEND_API_KEY` e `EMAIL_FROM=contato@ascesa.org` nos 3 `.env.*`
- **Cliente**: `src/lib/resend.ts` exporta `resend` (instância) e `EMAIL_FROM`
- **Domínio**: `ascesa.org` deve estar verificado no Resend para enviar em produção

### Templates

Arquivos em `src/emails/` usando React Email (`@react-email/components`):

| Template | Arquivo | Props | Quando dispara |
|---|---|---|---|
| Contato | `contact-email.tsx` | name, email, phone, subject, message | Visitante envia formulário em `/contato` |
| Aprovado | `volunteer-approved-email.tsx` | volunteerName, projectTitle | Admin aprova inscrição via `updateStatus()` |
| Rejeitado | `volunteer-rejected-email.tsx` | volunteerName, projectTitle | Admin rejeita inscrição via `updateStatus()` |

### Serviço

`src/services/email.service.ts` — 3 funções que usam `render()` do React Email + `resend.emails.send()`:

- `sendContactEmail(data)` — envia **para** o email da ONG (vem do `SiteSettings.email`), com `replyTo` do visitante
- `sendApprovedEmail(data)` — envia **para** o email do voluntário
- `sendRejectedEmail(data)` — envia **para** o email do voluntário

### API Route de contato

`POST /api/contact` (pública, sem autenticação):
- Body: `{ name, email, phone?, subject, message }` — validado por `contactSchema` (Zod)
- Busca o email da ONG em `SiteSettings` para definir o destinatário
- Chama `EmailService.sendContactEmail()`
- Retorna `{ status: 200 }` em caso de sucesso

Client fetch: `src/lib/api/contact.ts` — `ContactApi.send(data)`

## Voluntários em Projetos (admin)

### Fluxo anterior (removido)

Voluntários inline nos cards de projeto, com Select disparando mutação imediata no `onValueChange`.

### Fluxo atual

1. **Card de projeto** em `/admin/projects`: mostra título, data, local, badge "X inscritos" e botão "Ver voluntários"
   - Deep link do dashboard: `/admin/projects?project=<id>` abre o sheet daquele projeto automaticamente (fechar volta para a URL limpa)
2. **ProjectVolunteersSheet** (`src/app/admin/projects/_sections/project-volunteers-sheet.tsx`): Sheet lateral com DataTable
   - Colunas: Nome (com badge "alterado" se pendente), Email, Telefone, Mensagem, **Status** (Select)
   - Select de status **atualiza estado local** (`pendingChanges: Record<string, string>`), não salva no DB
   - Botão **"Salvar e notificar"** aparece no footer quando há mudanças pendentes
   - Ao clicar: **1 chamada** `updateManyStatus.mutateAsync({ projectId, updates })` → `PATCH /api/registrations/batch`
   - Toast sucesso; com `notifyFailures` → warning listando e-mails não notificados; erro 500 → mantém `pendingChanges`
3. **Email é disparado fora da transação**, não pelo frontend — a rota batch persiste via `RegistrationService.updateManyStatus()` (`$transaction`, tudo-ou-nada por projeto) e depois dispara `EmailService.sendApprovedEmail()`/`sendRejectedEmail()` coletando `notifyFailures`
4. `PUT /api/registrations/[id]` individual mantido; retorna `{ ...registration, emailFailed }`

### Dados

- `getProjectsWithVolunteers()` em `project.service.ts` retorna escalares da Registration por padrão (`id`, `status`, `message`, ...) + `include` de `volunteer` — `message` já está disponível sem select explícito
- `updateStatus()` em `registration.service.ts` faz `include` de `volunteer` e `project` para ter os dados do email
- Avaliação em lote (RF_F2): `PATCH /api/registrations/batch` → `RegistrationService.updateManyStatus()` com `$transaction` (tudo-ou-nada por projeto); emails disparados fora da transação com `notifyFailures`
- Inscrição pública (RF_F1): `POST /api/registrations` transacional (upsert voluntário + create); honeypot `website` (400 genérico se preenchido); rate limit 5 req/min por IP (ver `src/lib/rate-limit.ts`)

## Relatórios (funções de saída RF_S1–RF_S5)

- Páginas: `/admin/reports` (índice) + `/admin/reports/{volunteers,registrations,animals,monthly,transparency}`; entrada única "Relatórios" no sidebar.
- O MESMO par de rota atende tela (`format=json`, paginada) e export (`format=csv|pdf`, completa — teto `MAX_EXPORT_ROWS` com aviso `truncated`). Total garantido igual em tela/PDF/CSV porque o service centraliza o `where`.
- Filtros por URL (hooks `hooks/use-*-report-filter.ts`) são a fonte única: tela, PDF e CSV recebem a mesma query. Schemas Zod compartilhados em `src/schemas/report.schema.ts`.
- RF_S5 (transparência): `year` é o ano de REFERÊNCIA do documento (não `createdAt`); as opções de ano ignoram o próprio filtro de ano para o select não encolher; `categoriesWithoutDocuments` é global (lacuna de acervo, não resultado da busca). A URL completa do arquivo só vai para o CSV — tela/PDF mostram o nome do arquivo.
- `DataTable` ganhou a prop **opcional** `serverExport` (dropdown PDF/CSV no servidor). O botão "Exportar" client-side (legado: só a página atual, vírgula, sem BOM) ficou **oculto por padrão** — reativar apenas com `clientExport`.
- Busca embutida do DataTable: escondida com `hideSearch` nos relatórios S1–S3 e S5 (S1/S5 têm o filtro na barra acima; S2/S3 não têm busca server-side). Telas CRUD mantêm o campo original — testes E2E dependem dele.
- Date pickers: `src/components/ui/date-picker.tsx` (`DatePicker`, `DateRangePicker`, `MonthRangePicker` — Popover+Calendar, Radix `asChild`). **Não usar `<input type="date|month">`** (o `type="month"` degrada em texto no Firefox). Saída string: `YYYY-MM-DD` / `YYYY-MM`; conversão com date-fns local (não os getters UTC de `utils-date`). Intervalos atualizam a URL em UMA navegação (`handleRangeChange`/`handleMonthRangeChange` — duas chamadas seguidas perdem o 1º valor por `searchParams` stale).
- CSV pt-BR: BOM UTF-8, separador `;`, escape de aspas e guard de CSV injection (`'` prefixo em `= + - @`) via `src/lib/csv.ts`; nome de arquivo `relatorio-<key>-AAAA-MM-DD.ext` via `src/lib/report-filename.ts`.
- PDF via `@react-pdf/renderer` (`serverExternalPackages` em `next.config.ts`, `runtime = 'nodejs'` nas rotas de relatório); layout compartilhado em `src/lib/pdf/report-pdf.tsx` (constante `ORG_NAME`).
- Dates/fuso: agregação do RF_S4 e formatações em `America/Sao_Paulo`; `COUNT(*)::int` no `$queryRaw` (pg entregaria bigint como string).
- LGPD: `Registration.message` não vai para telas/exports dos relatórios; exports logam usuário/relatório/filtros no server log.

## Máscara de telefone

- Padrão: `MaskInput` (`src/components/ui/mask-input.tsx`) + `Controller` do RHF + máscara de `src/lib/mask-patterns.ts` (`brPhoneMask`, `cnpjMask`, `accessKeyMask`)
- Salvar **dígitos sem máscara**: `onValueChange={(_masked, unmasked) => field.onChange(unmasked || undefined)}`
- Schemas normalizam via `.transform()` (strip não-dígitos; `''` → `undefined`) + `refine` 10–11 dígitos (`registration.schema.ts`, `volunteer.schema.ts`); `site-settings.googleMapsEmbedUrl` e `updateUserSchema.password` usam o mesmo truque `''`→`undefined`
- Máscaras em uso: telefone no `volunteer-form` (admin) e `volunteer-modal` (público); CNPJ/chave no `fiscal-note-dialog`

## Rate limit (rotas públicas)

- `src/lib/rate-limit.ts` — sliding window in-memory por IP (`x-forwarded-for` → `x-real-ip`), sem deps; `429` via `BusinessError`
- Limites em `PUBLIC_LIMITS`: registrations 5/min, fiscal-notes 10/min, contact 10/min
- Login não precisa de nada extra: Better Auth já limita em produção (`/sign-in/email`: 3 tent./10s)

## DataTable — labels de coluna

- `getColumnLabel()` em `src/components/data-table.tsx` casa por `id` **e** `accessorKey`; dropdown "Colunas" e CSV usam labels PT (nunca o nome da variável)

## Convenções adicionais (aplicadas nas correções)

> Convenções de componentes vivem em `CONVENTIONS.md` — aqui só o que é específico de comportamento/dados. Não duplicar.

### Nomenclatura de arquivos de seção

| Padrão | Exemplos |
|--------|----------|
| `*-section.tsx` | `home-hero.tsx`, `partners-section.tsx`, `projects-section.tsx` |
| `*-content.tsx` | `home-content.tsx`, `about-content.tsx`, `team-content.tsx` |

Todos os arquivos em `_sections/` devem seguir estes padrões. Barrel `index.ts` re-exports são mantidos para padronização mesmo quando não importados externamente.

### Edit forms — Loading gate + wrapper/inner pattern

Forms de edição que dependem de dados do servidor usam o padrão wrapper/inner para evitar `useEffect` + `form.reset()`:

1. **Wrapper** (exported component): faz a query com TanStack Query, mostra `<Skeleton>` enquanto carrega, retorna `null` se não encontrar dados. Só renderiza o inner quando o dado está pronto.
2. **Inner** (private component): recebe dados via props, inicializa `useForm` com `defaultValues` populados diretamente dos props. **Sem `useEffect` + `form.reset()`**.

```tsx
// Wrapper
export function MyForm({ id, ... }: MyFormProps) {
  const isEditing = !!id
  const { data, isLoading } = useQuery(myQueryOptions(id))
  if (isEditing && isLoading) return <Skeleton className="h-96 w-full" />
  if (isEditing && !data) return null
  return <MyFormInner id={id} data={data} ... />
}

// Inner
function MyFormInner({ id, data, ... }: { data: MyData; ... }) {
  const form = useForm({
    defaultValues: { title: data?.title ?? '', ... },
  })
  // ...render form, NO useEffect + form.reset()
}
```

Isso elimina bugs de Select dessincronizado ao reabrir sheets (o Radix Select recebe `undefined` quando o form monta antes dos dados). **Exemplos**: `animal-form.tsx`, `project-form.tsx`.

### publishedAt — Toggle Switch

Todas as entidades com campo `publishedAt` usam o mesmo padrão:
```tsx
<Switch id="published" checked={!!form.watch('publishedAt')} onCheckedChange={(v) => form.setValue('publishedAt', v ? nowISO() : '')} />
```
- Switch ON = `nowISO()` (current timestamp, publicado agora)
- Switch OFF = `''` (convertido para `null` no submit, rascunho)
- NUNCA setar `nowISO()` automaticamente em create/update — o usuário decide

### Datas — `<input type="date">` para Zod

Usar `z.preprocess` com `dateInputToISO()` nos schemas:
```ts
birthDate: z.preprocess(
  (v) => (typeof v === 'string' && v.trim() !== '' ? dateInputToISO(v) : null),
  z.string().datetime({ offset: true }).nullable().optional(),
)
```
Utilitários: `dateInputToISO()` e `toDateInput()` em `src/lib/utils-date.ts`.

### `createSchema` vs `updateSchema`

Forms de criação usam `createSchema`, forms de edição usam `updateSchema` (`.partial()`):
```tsx
const form = useForm({
  resolver: zodResolver(isEditing ? updateSchema : createSchema),
  ...
})
```

### PaymentMethod — Discriminated Union

```ts
export const createPaymentMethodSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('PIX'), ...pixConfigSchema.shape }),
  z.object({ type: z.literal('BANK_TRANSFER'), ...bankConfigSchema.shape }),
  z.object({ type: z.literal('CASH') }),
])
```

### Reorder mutations

Mutations de reorder ficam nos hooks TanStack Query. Componentes NUNCA chamam `Api.reorder()` diretamente nem `queryClient.invalidateQueries()` inline.

Ao usar `useReorder(items)`, NUNCA passar `data ?? []` inline (array novo a cada render causa loop infinito "Maximum update depth exceeded") — usar constante estável no módulo (`const EMPTY_X: never[] = []` + `data ?? EMPTY_X`).
O componente passa `onError` callback para resetar optimistic items:
```tsx
reorderMutation.mutate(items, { onError: () => setOptimisticItems(originalItems) })
```

### DeleteDialog — guardar com isAuthenticated

Todo `DeleteDialog` em seções públicas deve ser envolvido em `{isAuthenticated && (...)}`.

### `areaIconMap` em vez de `import * as icons`

Usar `src/lib/area-icon-map.ts` que mapeia `string` → `LucideIcon`, em vez de `import * as icons from 'lucide-react'` com cast dinâmico.

### URL-based filter hooks

Filtros usam URL searchParams (não useState). O hook retorna os filtros como parâmetros de consulta e mantém a URL sincronizada. Valores `'all'` são removidos da URL (ex: `useAnimalsFilter`).

### Imagens (`next/image`)

Todo `<Image>` / `<SafeImage>` com `fill` DEVE ter `sizes` — sem ele o browser assume 100vw e baixa uma imagem de largura total mesmo para um card de ~350px (o Next avisa no console: `has "fill" but is missing "sizes"`). `sizes` não afeta layout, só a escolha do `srcset`.

- Grids de 1/2/3 colunas (dentro do `PageSection`, max-w-6xl): `(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw`
- Grids que chegam a 4 colunas em `xl` (card ~254px em ≥1280): `(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 254px`
- Hero full-bleed: `100vw`
- Detalhe com `lg:grid-cols-2` (metade da coluna em ≥1024): `(max-width: 1024px) 100vw, 50vw`

Na dúvida, arredondar para cima: uma imagem um degrau maior pesa mais, mas nunca fica borrada.

---

## Convenções de código

### Nomenclatura

- **Arquivos e pastas**: `kebab-case` (ex: `area-form.tsx`)
- **Componentes React**: `PascalCase` (ex: `AreaCard`, `AreasGrid`)
- **Funções e variáveis**: `camelCase`
- **Types e interfaces**: `PascalCase`
- **Constantes globais**: `UPPER_SNAKE_CASE`

### Componentes

- Preferir **shadcn/ui** sempre que houver um componente adequado
- Componentes compartilhados ficam em `src/components/` (diretamente, sem subpasta)
- Componentes usados em apenas uma página ficam em `src/app/[rota]/_sections/`
- Componentes admin (forms, sheets, actions) ficam em `src/components/admin/`
- Evitar duplicação: antes de criar um componente novo, verificar se já existe algo reutilizável

### Server vs Client Components

- Padrão: Server Component — não adicionar `'use client'` sem necessidade
- Usar `'use client'` quando: hooks TanStack Query, `useState`, `useEffect`, event handlers
- Nunca converter a `page.tsx` inteira para Client Component — extrair a parte interativa num filho

### API Routes

- Usar sempre `apiHandler` (público) ou `protectedApiHandler` (autenticado) de `src/lib/api-handler.ts`
- Validação Zod com `safeParse` + `validationError(error)` para retornar erros estruturados (`{ error, fields }` status 400)
- DELETE usa `protectedApiHandler` sem role — qualquer usuário autenticado pode deletar
- Exceção: entidade User — todo o CRUD requer `{ role: 'ADMIN' }`
- Sempre validar o body com Zod antes de chamar o service
- Params de rota dinâmica são assíncronos no Next.js 16: `{ params }: { params: Promise<{ id: string }> }` — sempre fazer `const { id } = await params`
- DELETE retorna `new NextResponse(null, { status: 204 })`
- POST retorna `{ status: 201 }`

### Contrato das camadas

| Camada | Pode | Não pode |
|---|---|---|
| `src/app/api/**/route.ts` | auth, Zod, status code, delegar ao service | `prisma.*`, regra de negócio, `$transaction` |
| `src/services/*.service.ts` | `prisma.*`, `BusinessError`, `$transaction` | `NextResponse`, `fetch`, toast |
| `src/lib/api/*.ts` | `fetch` wrappers | `prisma.*`, `useQuery` |
| `src/hooks/**/queries.ts` | query key factory, `queryOptions`, invalidate, toast | `fetch` direto sem `lib/api`, `prisma.*` |

- `prisma.*` de **escrita** só existe em `src/services/` (exceto o singleton `src/lib/prisma.ts` e `auth.ts`, que o adapter exige).
- Exceções de **leitura** aceitas e idiomáticas no App Router (Server Components): `src/app/layout.tsx` e `src/app/admin/page.tsx` (dashboard agregações via `Promise.all`), `contact-map.tsx` (singleton SiteSettings). Prefira services quando a query for reutilizada por rota API.
- Infra compartilhada: `src/lib/media.ts` (`cleanupOrphanedMedia`) é helper server usado pelos services — não é vazamento.
- Verificação: `rg "prisma\." src/app/api` deve retornar vazio (rotas nunca tocam o banco direto).
- Exceção aparente que NÃO vaza: `teamMember.update({ areas: { deleteMany: {}, create } })` é nested-write atômico em 1 statement.
- `src/lib/` mistura client+server por natureza do Next.js: client+server (`utils.ts`, `password.ts`, `utils-date.ts`), client (`sanitize.ts`, `area-icon-map.ts`, `animal-labels.ts`), server (`prisma.ts`, `resend.ts`, `r2.ts`, `api-handler.ts`, `pagination.ts`) — não mover, só respeitar o contexto de importação.

### TanStack Query v5

- Sempre usar object signature: `useQuery({ queryKey, queryFn })`
- Query key factories obrigatórias por entidade
- `queryOptions()` para configurações reutilizáveis
- Invalidar com `entityKeys.all` após mutações
- Create/update/delete agrupados em `useEntityMutations()`
- Provider: staleTime 60s, retry 1
- Hydration SSR: `prefetchQuery` + `HydrationBoundary` + `dehydrate`

### Zod

- Schemas em `src/schemas/[entity].schema.ts`
- Sempre validar input nas rotas antes de chamar o Prisma
- Usar `safeParse` + `validationError()` (nunca `parse` direto nas rotas)

### Utils

- `src/lib/utils.ts` — client + server: `cn()`, `getErrorMessage()`, `toSlug()`, `getPageNumbers()`
- `src/lib/password.ts` — client + server: `hashPassword()`, `verifyPassword()` (scrypt via Node crypto)
- `src/lib/utils-date.ts` — client + server: `dateInputToISO()`, `nowISO()`, `toDateInput()`
- `src/lib/sanitize.ts` — client: `sanitizeHtml()` usando DOMPurify (usar antes de `dangerouslySetInnerHTML`)
- `src/lib/area-icon-map.ts` — client: mapa `Record<string, LucideIcon>` para ícones de área
- `src/lib/animal-labels.ts` — client: maps e option arrays para enums Animal (speciesLabels, sizeLabels, ageRangeLabels, *Options)
- Antes de criar lógica nova, verificar se já existe uma util adequada

### Tipos

- Tipos de entidades/API em `src/types/index.ts` — derivados de `GetPayload` do Prisma
- Tipos de props ficam no próprio componente, local
- `Document` do Prisma é exportado como `OngDocument` (evita conflito com DOM `Document`)
- Tipos compostos: `EntityWithRelation` (ex: `ProjectWithDetails`, `TeamMemberWithAreas`)
- Tipos de listagem: `EntityListItem` (com select específico)
- Filtros: `EntityFilters` (ex: `ProjectFilters`, `AreaFilters`)
- Tipos genéricos: `ApiResponse<T>`, `PaginatedResponse<T>`

### Rotas e URLs

- Pastas e hrefs internos sempre em inglês (`/about`, `/projects`, `/contact`)
- URLs públicas em português definidas pelos rewrites em `next.config.ts`
- Ao criar uma nova rota, adicionar o par correspondente no `next.config.ts`
- `pathname` retornado pelo Next.js é sempre o caminho interno (EN) — usar EN em qualquer comparação de rota

## Entidades do projeto

| Entidade | Descrição |
|---|---|
| SiteSettings | Configurações globais do site (singleton, id fixo "main") |
| Media | Biblioteca centralizada de imagens (key, hash, url, mimeType, size, dimensions, alt) |
| Area | Áreas de atuação da ONG (resgate, castração, adoção, etc.) |
| Project | Eventos vinculados a uma área. Campos: eventDate, location, vacancies, metrics |
| GalleryImage | Imagens com contexto HOME, PROJECT ou ANIMAL. Cada imagem referencia um Media (mediaId) |
| TeamMember | Membros da equipe, vinculados a áreas via TeamMemberArea |
| TeamMemberArea | Tabela intermediária TeamMember ↔ Area (composite PK) |
| Partner | Parceiros e apoiadores da ONG |
| DocumentCategory | Categorias de documentos institucionais |
| Document | Documentos vinculados a uma categoria (tipo TS: `OngDocument`) |
| User | Usuários admin (ADMIN ou STAFF) — sem registro público |
| Testimonial | Depoimentos standalone (nome, cargo, mensagem) |
| Volunteer | Voluntário cadastrado via formulário público de inscrição em eventos |
| Registration | Inscrição de voluntário em um evento (status: PENDING / APPROVED / REJECTED) |
| Post | Posts do blog (título, slug, excerpt, conteúdo, coverMediaId, autor) |
| Animal | Animais para adoção (species/size/ageRange como enums, gender, breed, status, shelterSince, gallery) |
| PaymentMethod | Métodos de doação (PIX, BANK_TRANSFER, CASH) com config 1:1 |
| PixConfig | Configuração PIX 1:1 com PaymentMethod (key, receiverName, receiverCity) |
| BankConfig | Configuração bancária 1:1 com PaymentMethod (bankName, agency, account) |
| FiscalNote | Notas fiscais (DETAILED ou ACCESS_KEY) — admin gerencia + público submete via mesmo modelo |

### Enums

| Enum | Valores |
|---|---|
| GalleryContext | HOME, PROJECT, ANIMAL |
| Role | ADMIN, STAFF |
| RegistrationStatus | PENDING, APPROVED, REJECTED |
| AnimalGender | MALE, FEMALE |
| AnimalStatus | AVAILABLE, ADOPTED, FOSTERED |
| AnimalSpecies | DOG, CAT, BIRD, RABBIT, HAMSTER, FISH, OTHER |
| AnimalSize | SMALL, MEDIUM, LARGE |
| AnimalAgeRange | PUPPY, ADULT, SENIOR |
| PaymentMethodType | PIX, BANK_TRANSFER, CASH |
| FiscalNoteType | DETAILED, ACCESS_KEY |

### Observações importantes por entidade

**SiteSettings**
- Singleton: `id` sempre `"main"`
- Apenas `GET` e `PUT` com upsert — sem POST nem DELETE

**Media**
- Biblioteca centralizada de imagens (antigas URLs diretas foram substituídas por mediaId)
- Relacionado a: Area (coverMedia), Project (coverMedia), Post (coverMedia), Animal (coverMedia), TeamMember (photoMedia), Partner (logoMedia), GalleryImage (media)

**GalleryImage**
- `mediaId` obrigatório — cada imagem referencia um registro `Media`
- `context: HOME` — imagem da home, `projectId` e `animalId` nulos
- `context: PROJECT` — imagem de projeto, `projectId` obrigatório
- `context: ANIMAL` — imagem de animal, `animalId` obrigatório
- Componente unificado: `src/components/gallery-section.tsx` (`GallerySection`) — usado nas 3 páginas (home, projeto, animal)
- `onDelete: Cascade` em `projectId` e `animalId` — deletar projeto/animal remove suas imagens

**Project**
- Modelo unificado para eventos. Campos eventDate, location, vacancies opcionais (nullable)
- `metrics`: array JSON de `{ label, value }` validado por Zod
- `areaId` obrigatório (vinculado a uma área de atuação)
- `featured`: destaque na home

**TeamMember**
- Vinculado a áreas via `TeamMemberArea` (many-to-many)
- No POST/PUT, receber `areaIds: string[]` e gerenciar as relações com `deleteMany` + `create`

**Testimonial**
- Standalone — sem vínculo com Project ou outras entidades
- Campos: name, role, message (sem foto)

**Volunteer + Registration**
- `Volunteer`: perfil do voluntário (nome, email `@unique`, telefone, birthDate)
- `Registration`: vínculo com evento/projeto (status PENDING/APPROVED/REJECTED, mensagem)
- Fluxo público: formulário de inscrição → upsert Volunteer por email → cria Registration
- Exclusão em cascata nos dois lados: apagar voluntário apaga as inscrições dele; apagar projeto apaga as inscrições do projeto
- Constraint única: `@@unique([volunteerId, projectId])` (uma inscrição por pessoa/projeto)
- Gerenciado pelo admin no dashboard

**Post**
- GET público. CRUD protegido no admin.
- `coverMediaId`: imagem de capa via Media (não coverUrl)

**Animal**
- `species`: enum `AnimalSpecies` (obrigatório — DOG, CAT, BIRD, RABBIT, HAMSTER, FISH, OTHER)
- `size`: enum `AnimalSize` (opcional — SMALL, MEDIUM, LARGE)
- `ageRange`: enum `AnimalAgeRange` (opcional — PUPPY, ADULT, SENIOR)
- `gender`: enum `AnimalGender` (MALE, FEMALE)
- `status`: enum `AnimalStatus` (AVAILABLE, ADOPTED, FOSTERED)
- `coverMediaId`: imagem de capa via Media
- `shelterSince`: data de acolhimento (default `now()`)
- `featured`: destaque na home
- `gallery`: imagens via `GalleryImage` com `context: ANIMAL` + `onDelete: Cascade`
- Labels para os enums em `src/lib/animal-labels.ts` (`speciesLabels`, `sizeLabels`, `ageRangeLabels` + `*Options`)
- Os selects do formulário importam os enums de `@/generated/prisma/enums` e as labels de `@/lib/animal-labels`
- Página pública: `/animais` — listagem e detalhes
- Gerenciado inline nas seções públicas via `AdminSheet` + `AdminActions`

**PaymentMethod + PixConfig + BankConfig**
- `PaymentMethod`: tipo (PIX, BANK_TRANSFER, CASH — imutável após criação), label, instruções, order
- `PixConfig`: `keyType` (CPF, CNPJ, PHONE, EMAIL, EVP — imutável após criação); chave salva normalizada (só dígitos / minúsculas), exibida formatada via `formatPixKey()`
- Validação de chave é só plausibilidade (formato + dígitos verificadores em `src/lib/pix-key.ts`) — não prova existência/titularidade (DICT é restrito, sem API pública)
- QR Code do PIX é o **BR Code estático** (EMV) gerado no client por `buildPixPayload()` (`src/lib/pix-payload.ts`) a partir do `PixConfig`: sem valor (campo 54) e `txid` `***`, então o doador define o valor no app do banco. Chave convertida por tipo (telefone vira `+55...`), nome/cidade sem acento e limitados a 25/15. `Copiar chave` usa `normalizePixKey()` — nunca a versão mascarada
- Ordem gerenciada exclusivamente via `PATCH /reorder` (drag-and-drop no `/doacoes`); `create` anexa no fim (`max+1`); sem campo `order` no formulário nem nos schemas de create/update
- Se tipo PIX: tem `PixConfig` 1:1 (key, receiverName, receiverCity) — PK compartilhada
- Se tipo BANK_TRANSFER: tem `BankConfig` 1:1 (bankName, agency, account, accountType) — PK compartilhada
- `onDelete: Cascade` de PaymentMethod remove PixConfig/BankConfig
- Schema Zod: `z.discriminatedUnion('type', [...])` — campos específicos validados por tipo (PIX: key/receiverName/receiverCity required; BANK_TRANSFER: bankName/agency/account required)

**FiscalNote**
- Modelo unificado para admin e submissão pública (não existe mais `FiscalNoteSubmission` separado)
- `type: DETAILED` — campos cnpj, emissionDate, coo, amount
- `type: ACCESS_KEY` — campo accessKey
- Admin: `/admin/fiscal-notes`
- Público: envia via diálogo em `/doacoes` → `POST /api/fiscal-notes` (público, sem auth)

**User**
- Criado apenas pelo admin — sem registro público
- Senha armazenada no modelo `Account` (providerId: 'credential'), não no User
- POST: criar User + Account com `hashPassword()` de `src/lib/password.ts`
- PUT: se `password` vier no body, atualizar Account com `hashPassword()`; se não vier, não alterar a senha
- Role: `ADMIN` ou `STAFF`
- Todo CRUD requer `{ role: 'ADMIN' }`
- `protectedApiHandler` recebe `session.user` com `id`, `name`, `email`, `role`

**Document**
- Tipo TypeScript: `OngDocument` (para evitar conflito com `Document` do DOM)

## Páginas públicas

- `/` — Home (animações custom: AuroraText, MorphingText, Number Ticker)
- `/sobre` — Sobre a ONG (dinâmico via SiteSettings)
- `/animais` — Animais para adoção (listagem + detalhes)
- `/projetos` — Projetos/Eventos
- `/areas` — Áreas de atuação com tabs
- `/blog` — Blog com filtros
- `/doacoes` — Doações (métodos de pagamento dinâmicos via PaymentMethod)
- `/transparencia` — Documentos por categoria
- `/contato` — Formulário via Resend

## Painel admin

- Gerencia todas as entidades acima
- Visitantes não têm conta — autenticação é exclusiva para equipe interna
- `ADMIN`: acesso total, incluindo gestão de usuários
- `STAFF`: acesso operacional — Projects, Animals, Volunteers, Registrations, Posts, FiscalNotes (exceto Users)
- Auth via Better Auth com credenciais (email + senha)

### Páginas admin

- `/admin` — Dashboard operacional: KPIs (pendentes, eventos em 30 dias, novos voluntários, animais), fila de avaliação (RF_F2), próximos eventos com ocupação, gráficos de inscrições por mês/status, últimas inscrições e resumo compacto do conteúdo
- `/admin/fiscal-notes` — Notas fiscais
- `/admin/profile` — Perfil do usuário logado (editar nome, email, senha via `/api/me`)
- `/admin/projects` — Projetos/eventos
- `/admin/settings` — Configurações do site (SiteSettings)
- `/admin/users` — Gestão de usuários (ADMIN only)
- `/admin/volunteers` — Voluntários e inscrições

### Entidades sem página admin dedicada

Gerenciadas inline nas seções públicas via `AdminSheet` + `AdminActions`:
- Areas, Animals, Partners, TeamMembers, Testimonials, GalleryImages, DocumentCategories, Documents, Posts, PaymentMethods

## Comandos úteis

```bash
npm run dev              # Servidor de desenvolvimento
npm run build            # Build de produção
npm run lint             # Verificar lint (ESLint)
npx tsc --noEmit         # Verificar erros de TypeScript
npm run db:migrate       # Aplicar migrations Prisma
npm run db:seed          # Popular banco com dados iniciais
npm run db:studio        # Interface visual do banco (Prisma Studio)
npm run test:e2e         # Testes E2E (Playwright)
```

## Docker (banco de dados)

O projeto usa dois compose files para o PostgreSQL, um por ambiente. As credenciais e porta são lidas dos respectivos `.env.*` via `${VAR}`, nunca hardcoded.

```bash
# Dev
docker compose -f compose.dev.yml --env-file .env.development up -d

# Test
docker compose -f compose.test.yml --env-file .env.test up -d
```

As variáveis usadas pelos compose (`POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DB_PORT`) estão nos próprios `.env.development` e `.env.test`. Um `.env.example` na raiz documenta todas as chaves esperadas sem valores reais.

**Produção:** nunca manter `.env.production` no disco do servidor. Injetar `POSTGRES_PASSWORD` e demais segredos via gerenciador de secrets da plataforma de deploy (Docker Secrets, GH Actions secrets, AWS Secrets Manager, etc.).

## Paleta de cores (modo claro)

| Token | Cor |
|-------|-----|
| `--background` | `oklch(0.98 0.04 105.2)` (amarelo suave) |
| `--foreground` | `#943f00` (marrom escuro) |
| `--primary` | `#f6b30d` (amarelo dourado) |
| `--primary-foreground` | `#941b00` (vermelho-marrom) |
| `--secondary` | `oklch(0.97 0.008 80)` (creme quente) |
| `--muted-foreground` | `#941b00` (vermelho-marrom) |
| `--accent` | `#f5d214` (amarelo vivo) |
| `--border` | `#fe7f16` (laranja) |
| `--ring` | `#f6b30d` (amarelo dourado) |
| `--destructive` | `#d60c0c` (vermelho vivo) |
| `--divider` | `oklch(0.94 0.008 80)` (creme médio) |
| --chart-1/2/3/4/5 | `#f6b30d`, `#fe7f16`, `#943f00`, `#f5d214`, `#941b00` |

Fonte principal: **Quicksand** (Google Fonts via `next/font/google`).
Modo escuro: padrão Shadcn (preto + branco).

## O que evitar

- Não editar `src/generated/prisma/` — gerado automaticamente
- Não editar `src/components/ui/` — componentes shadcn (exceto aurora-text, morphing-text, number-ticker e marquee que são custom)
- Não duplicar lógica de fetch — usar hooks TanStack Query existentes
- Não usar `any` em TypeScript
- Não criar Client Components desnecessários
- Não criar subpastas em `src/components/` para componentes compartilhados (ficam na raiz)
- Não usar `Document` como tipo — usar `OngDocument` para evitar conflito com DOM
- Não chamar `Api.reorder()` diretamente em componentes — usar `useEntityMutations().reorder`
- Não chamar `queryClient.invalidateQueries()` inline — colocar no `onSuccess` da mutation do hook
- Não usar `import * as icons from 'lucide-react'` com cast dinâmico — usar `areaIconMap`
- Não hardcoded route strings — usar `routes.*`
- Não `URL.createObjectURL()` sem `revokeObjectURL()` — memory leak
- Não `dangerouslySetInnerHTML` sem `sanitizeHtml()` — XSS risk
- Não usar `useEffect` + `form.reset()` para popular forms de edição — usar loading gate + wrapper/inner
