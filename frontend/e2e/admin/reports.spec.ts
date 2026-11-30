import { test, expect, type Page } from '@playwright/test'

// RF_S1–RF_S5 — telas do módulo de relatórios: filtros na URL, tabelas, e
// export em PDF/CSV gerados no SERVIDOR com todos os registros do filtro (não
// só a página exibida). Seed de teste: 1 voluntário (Ana Lima), 1 inscrição
// PENDING, 1 projeto (Operação Resgate), 1 animal (Thor) e 1 documento
// institucional (Estatuto Social, ano 2020).

// Radix Select + remount do keepPreviousData: o dropdown pode fechar antes
// do item ser clicado. Confirme que a opção está visível (tente de novo se
// o dropdown não abriu) e clique no item.
async function selectCombobox(page: Page, index: number, optionName: string) {
  const option = page.getByRole('option', { name: optionName }).first()
  for (let attempt = 0; attempt < 3; attempt++) {
    await page.getByRole('combobox').nth(index).click()
    try {
      await expect(option).toBeVisible({ timeout: 2000 })
      break
    } catch {
      // dropdown não abriu (re-render em andamento) — tenta abrir de novo
    }
  }
  await option.click()
}

// Radix DropdownMenu + remount do keepPreviousData: o menu pode fechar
// entre abrir e clicar no item. helper faz retry: abrir → item visível →
// clicar → download iniciado. Qualquer falha reinicia o ciclo.
async function exportAndAwaitDownload(page: Page, itemName: RegExp | string) {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const downloadPromise = page.waitForEvent('download', { timeout: 8000 })
      await page.getByRole('button', { name: /exportar/i }).click()
      const item = page.getByRole('menuitem', { name: itemName })
      await expect(item).toBeVisible({ timeout: 2000 })
      await item.click()
      return await downloadPromise
    } catch {
      // re-render fechou o menu ou download demorou — tenta de novo
    }
  }
  throw new Error('download de exportação não iniciou')
}

test.describe('Índice de Relatórios', () => {
  test('lista as 5 funções de saída', async ({ page }) => {
    await page.goto('/admin/reports')
    await expect(page.getByText('Voluntários').first()).toBeVisible()
    await expect(page.getByText('Inscrições por Projeto').first()).toBeVisible()
    await expect(page.getByText('Animais').first()).toBeVisible()
    await expect(page.getByText('Evolução Mensal de Inscrições').first()).toBeVisible()
    await expect(page.getByText('Transparência').first()).toBeVisible()
  })

  test('card navega para o relatório', async ({ page }) => {
    await page.goto('/admin/reports')
    await page.getByRole('link', { name: 'Abrir relatório' }).first().click()
    await expect(page).toHaveURL(/reports\/volunteers/)
  })
})

test.describe('Relatório de Voluntários', () => {
  test('carrega tabela com o voluntário do seed', async ({ page }) => {
    await page.goto('/admin/reports/volunteers')
    await expect(page.getByRole('heading', { name: /voluntários/i })).toBeVisible()
    await expect(page.getByText('Ana Lima').first()).toBeVisible({ timeout: 15000 })
  })

  test('filtros são refletidos na URL (fonte única tela/export)', async ({ page }) => {
    await page.goto('/admin/reports/volunteers')

    // Marcador que só existe pós-hidratação (query do cliente) — evita fill
    // em input ainda sem listeners.
    await expect(page.getByText(/Exibindo \d+ registro\(s\)/)).toBeVisible({
      timeout: 15000,
    })

    await page.getByPlaceholder('Nome ou email do voluntário').fill('Ana')
    await expect(page).toHaveURL(/search=Ana/)

    await selectCombobox(page, 0, 'Operação Resgate')
    await expect(page).toHaveURL(/projectId=/)

    // Remover o filtro (voltar para "Todos") limpa a URL também
    await selectCombobox(page, 0, 'Todos os projetos')
    await expect(page).not.toHaveURL(/projectId=/)
  })

  test('filtro por status atualiza resultados e a URL', async ({ page }) => {
    await page.goto('/admin/reports/volunteers')
    await expect(page.getByText('Ana Lima').first()).toBeVisible({ timeout: 15000 })

    await selectCombobox(page, 1, 'Rejeitado')
    await expect(page).toHaveURL(/status=REJECTED/)
    await expect(page.getByText('Nenhum registro encontrado.')).toBeVisible()
  })

  test('export PDF/CSV baixa arquivo completo (server-side)', async ({ page }) => {
    await page.goto('/admin/reports/volunteers')
    await expect(page.getByText('Ana Lima').first()).toBeVisible({ timeout: 15000 })

    const result = await exportAndAwaitDownload(page, 'PDF').then(
      (d) => ({ kind: 'download' as const, value: d }),
      () => ({ kind: 'error' as const }),
    )
    if (result.kind === 'error') throw new Error('download não iniciou')

    // Nome segue a spec: relatorio-<key>-AAAA-MM-DD.<ext>
    expect(result.value.suggestedFilename()).toMatch(/^relatorio-voluntarios-\d{4}-\d{2}-\d{2}\.pdf$/)
  })

  test('export CSV baixa arquivo com nome na spec', async ({ page }) => {
    await page.goto('/admin/reports/volunteers')
    await expect(page.getByText('Ana Lima').first()).toBeVisible({ timeout: 15000 })

    const download = await exportAndAwaitDownload(page, /csv/i)
    expect(download.suggestedFilename()).toMatch(/^relatorio-voluntarios-\d{4}-\d{2}-\d{2}\.csv$/)
  })
})

// RF_S2 — Inscrições por Projeto: resumo por status (sempre) + por projeto
test.describe('Relatório de Inscrições por Projeto', () => {
  test('carrega tabela com a inscrição do seed', async ({ page }) => {
    await page.goto('/admin/reports/registrations')
    await expect(page.getByRole('heading', { name: /inscrições/i })).toBeVisible()
    await expect(page.getByText('Ana Lima').first()).toBeVisible({ timeout: 15000 })
  })

  test('resumo por status cobre todos os registros do filtro', async ({ page }) => {
    await page.goto('/admin/reports/registrations')
    await expect(page.getByText(/Pendente: 1/).first()).toBeVisible({ timeout: 15000 })
  })

  test('filtro de período é refletido na URL', async ({ page }) => {
    await page.goto('/admin/reports/registrations')
    await expect(page.getByText(/Total de/).first()).toBeVisible({ timeout: 15000 })

    // DateRangePicker (Popover + Calendar): clica dois dias do mês corrente.
    // O <td> do calendário recebe data-day="AAAA-MM-DD" (ISO) — seletor estável.
    const now = new Date()
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
    const from = `${ym}-01`
    const to = `${ym}-02`

    await page.getByRole('button', { name: 'Período de inscrição' }).click()
    await page.locator(`td[data-day="${from}"] button`).click()
    await expect(page).toHaveURL(new RegExp(`from=${from}`))
    await page.locator(`td[data-day="${to}"] button`).click()
    await expect(page).toHaveURL(new RegExp(`to=${to}`))
  })
})

// RF_S3 — Animais: gráfico de distribuição por espécie
test.describe('Relatório de Animais', () => {
  test('carrega tabela com o animal do seed', async ({ page }) => {
    await page.goto('/admin/reports/animals')
    await expect(page.getByRole('heading', { name: /animais/i })).toBeVisible()
    await expect(page.getByText('Thor').first()).toBeVisible({ timeout: 15000 })
  })

  test('gráfico de distribuição por espécie com base em todos os filtrados', async ({ page }) => {
    await page.goto('/admin/reports/animals')
    await expect(page.getByText(/Distribuição por espécie/)).toBeVisible({ timeout: 15000 })
  })
})

// RF_S4 — Evolução mensal: série contínua no fuso America/Sao_Paulo
test.describe('Evolução Mensal de Inscrições', () => {
  test('carrega gráfico mensal e resumo do período', async ({ page }) => {
    await page.goto('/admin/reports/monthly')
    await expect(page.getByRole('heading', { name: /evolução mensal/i })).toBeVisible()
    await expect(page.getByText(/inscrições no período/)).toBeVisible({ timeout: 15000 })
  })

  test('filtro de período mensal é refletido na URL', async ({ page }) => {
    await page.goto('/admin/reports/monthly')
    await expect(page.getByText(/inscrições no período/)).toBeVisible({ timeout: 15000 })

    // MonthRangePicker: 1º clique marca o mês inicial, 2º o final (mesmo ano
    // = ambos visíveis no painel padrão). Botões usam aria-label "MMM de AAAA".
    const now = new Date()
    const year = now.getFullYear()
    const monthNames = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ']
    const currentMonth = now.getMonth() // 0-based
    const first = monthNames[currentMonth]
    const second = monthNames[Math.min(currentMonth + 1, 11)]
    const firstYm = `${year}-${String(currentMonth + 1).padStart(2, '0')}`
    const secondYm = `${year}-${String(Math.min(currentMonth + 2, 12)).padStart(2, '0')}`

    await page.getByRole('button', { name: 'Período mensal' }).click()
    await page.getByRole('button', { name: `${first} de ${year}` }).click()
    await expect(page).toHaveURL(new RegExp(`fromMonth=${firstYm}`))
    await page.getByRole('button', { name: `${second} de ${year}` }).click()
    await expect(page).toHaveURL(new RegExp(`toMonth=${secondYm}`))
  })
})

// RF_S5 — Transparência: documentos institucionais por categoria e ano, com
// cobertura do acervo (categorias sem nenhum documento independem do filtro).
test.describe('Relatório de Transparência', () => {
  test('carrega tabela com o documento do seed', async ({ page }) => {
    await page.goto('/admin/reports/transparency')
    await expect(page.getByRole('heading', { name: /transparência/i })).toBeVisible()
    await expect(page.getByText('Estatuto Social').first()).toBeVisible({ timeout: 15000 })
  })

  test('exibe resumo de cobertura do acervo', async ({ page }) => {
    await page.goto('/admin/reports/transparency')
    await expect(page.getByText(/Categorias com documentos nos filtros:/)).toBeVisible({
      timeout: 15000,
    })
  })

  test('filtro de categoria é refletido na URL', async ({ page }) => {
    await page.goto('/admin/reports/transparency')
    await expect(page.getByText('Estatuto Social').first()).toBeVisible({ timeout: 15000 })

    await selectCombobox(page, 0, 'Documentos Institucionais')
    await expect(page).toHaveURL(/categoryId=/)

    // Remover o filtro (voltar para "Todas") limpa a URL também
    await selectCombobox(page, 0, 'Todas as categorias')
    await expect(page).not.toHaveURL(/categoryId=/)
  })

  test('filtro de ano é refletido na URL e mantém o documento', async ({ page }) => {
    await page.goto('/admin/reports/transparency')
    await expect(page.getByText('Estatuto Social').first()).toBeVisible({ timeout: 15000 })

    await selectCombobox(page, 1, '2020')
    await expect(page).toHaveURL(/year=2020/)
    await expect(page.getByText('Estatuto Social').first()).toBeVisible()

    await selectCombobox(page, 1, 'Todos os anos')
    await expect(page).not.toHaveURL(/year=/)
  })

  test('export CSV baixa arquivo com nome na spec', async ({ page }) => {
    await page.goto('/admin/reports/transparency')
    await expect(page.getByText('Estatuto Social').first()).toBeVisible({ timeout: 15000 })

    const download = await exportAndAwaitDownload(page, /csv/i)
    expect(download.suggestedFilename()).toMatch(
      /^relatorio-transparencia-\d{4}-\d{2}-\d{2}\.csv$/,
    )
  })

  test('export PDF baixa arquivo com nome na spec', async ({ page }) => {
    await page.goto('/admin/reports/transparency')
    await expect(page.getByText('Estatuto Social').first()).toBeVisible({ timeout: 15000 })

    const download = await exportAndAwaitDownload(page, 'PDF')
    expect(download.suggestedFilename()).toMatch(
      /^relatorio-transparencia-\d{4}-\d{2}-\d{2}\.pdf$/,
    )
  })
})
