import { test, expect } from '@playwright/test'

// Relatórios (RF_S1–RF_S4) exigem sessão ADMIN/STAFF: sem login, 401.
// Este projeto roda SEM storageState (visitante).

const REPORT_ENDPOINTS = [
  '/api/reports/volunteers',
  '/api/reports/registrations',
  '/api/reports/animals',
  '/api/reports/monthly',
  '/api/reports/transparency',
]

test.describe('Relatórios — autenticação', () => {
  for (const endpoint of REPORT_ENDPOINTS) {
    test(`GET ${endpoint} sem sessão retorna 401`, async ({ request }) => {
      const resp = await request.get(endpoint)
      expect(resp.status()).toBe(401)
    })
  }
})
