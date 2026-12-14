import { test, expect } from '@playwright/test'

test.describe('Admin Dashboard', () => {
  test('carrega dashboard com o resumo do conteúdo', async ({ page }) => {
    await page.goto('/admin')
    await expect(page.getByText('Voluntários', { exact: true }).first()).toBeVisible({ timeout: 10000 })
  })

  test('exibe card compacto de Projetos no dashboard', async ({ page }) => {
    await page.goto('/admin')
    await expect(page.getByText('Projetos', { exact: true }).first()).toBeVisible({ timeout: 10000 })
  })

  test('exibe card compacto de Blog no dashboard', async ({ page }) => {
    await page.goto('/admin')
    await expect(page.getByText('Blog', { exact: true }).first()).toBeVisible({ timeout: 10000 })
  })

  test('exibe KPIs de operação', async ({ page }) => {
    await page.goto('/admin')
    const stats = page.getByTestId('operation-stats')
    await expect(stats).toBeVisible({ timeout: 10000 })
    await expect(stats.getByText('Inscrições pendentes')).toBeVisible()
    await expect(stats.getByText('Eventos em 30 dias')).toBeVisible()
    await expect(stats.getByText('Novos voluntários (30 dias)')).toBeVisible()
    await expect(stats.getByText('Animais disponíveis')).toBeVisible()
  })

  test('exibe fila de avaliação com pendências do seed', async ({ page }) => {
    await page.goto('/admin')
    const queue = page.getByTestId('pending-evaluations')
    await expect(queue).toBeVisible({ timeout: 10000 })
    await expect(queue.getByText('Operação Resgate')).toBeVisible()
  })

  test('exibe próximos eventos, gráficos e últimas inscrições', async ({ page }) => {
    await page.goto('/admin')
    await expect(page.getByTestId('upcoming-events')).toBeVisible({ timeout: 10000 })
    await expect(page.getByTestId('dashboard-charts')).toBeVisible()
    await expect(page.getByText('Inscrições por mês')).toBeVisible()
    await expect(page.getByText('Inscrições por status')).toBeVisible()
    await expect(page.getByTestId('recent-registrations').getByText('Ana Lima')).toBeVisible()
  })

  test('fila de avaliação abre o sheet do projeto via deep link', async ({ page }) => {
    await page.goto('/admin')
    const queue = page.getByTestId('pending-evaluations')
    await queue.getByRole('link', { name: /avaliar/i }).first().click()

    await expect(page).toHaveURL(/\/admin\/projects\?project=/, { timeout: 15000 })
    const sheet = page.getByRole('dialog')
    await expect(sheet).toBeVisible({ timeout: 10000 })
    await expect(sheet).toContainText('Voluntários —')

    await page.keyboard.press('Escape')
    await expect(page).toHaveURL(/\/admin\/projects$/, { timeout: 15000 })
  })

  test('sidebar navega para projetos', async ({ page }) => {
    await page.goto('/admin')
    await page.getByRole('link', { name: 'Projetos', exact: true }).click()
    await expect(page).toHaveURL(/\/admin\/projects/, { timeout: 15000 })
  })

  test('sidebar navega para voluntários', async ({ page }) => {
    await page.goto('/admin')
    await page.getByRole('link', { name: 'Voluntários', exact: true }).click()
    await expect(page).toHaveURL(/\/admin\/volunteers/, { timeout: 15000 })
  })
})
