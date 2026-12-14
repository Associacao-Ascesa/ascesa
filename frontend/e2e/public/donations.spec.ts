import { test, expect } from '@playwright/test'

test.describe('Doações', () => {
  test('carrega a página de doações', async ({ page }) => {
    await page.goto('/doacoes')
    await expect(page).toHaveTitle(/Ascesa/)
  })

  test('exibe seção de doação', async ({ page }) => {
    await page.goto('/doacoes')
    await expect(page.getByText(/doação/i).first()).toBeVisible()
  })

  test('gera BR Code estático no QR Code', async ({ page }) => {
    await page.goto('/doacoes')
    await page.getByRole('button', { name: /qr code/i }).first().click()

    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()

    // BR Code: formato EMV + GUI do PIX + CRC16 no final. Sem valor (54).
    await expect(dialog.getByTestId('pix-payload')).toHaveText(
      /^000201.*br\.gov\.bcb\.pix.*6304[0-9A-F]{4}$/
    )
  })

  test('copia a chave PIX sem máscara', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.goto('/doacoes')
    await page.getByRole('button', { name: /copiar chave/i }).first().click()

    const copied = await page.evaluate(() => navigator.clipboard.readText())
    expect(copied).toBe('12345678000199')
  })
})
