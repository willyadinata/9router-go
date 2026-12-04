import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import type { Page } from '@playwright/test'

import { startDashboard, type Dashboard } from './harness'

const PORT = 20483
const SLOW = 60_000
let app: Dashboard
let page: Page

async function readSettings(): Promise<Record<string, unknown>> {
  const response = await page.request.get(`${app.baseURL}/api/settings`)
  expect(response.ok()).toBe(true)
  return response.json() as Promise<Record<string, unknown>>
}

beforeAll(async () => {
  app = await startDashboard(PORT)
  page = app.page
}, SLOW)

afterAll(async () => {
  await app.stop()
})

describe('OIDC client secret', () => {
  test('saves the secret without returning it to the dashboard', async () => {
    await page.goto(`${app.baseURL}/dashboard/profile`)
    await page.locator('#auth-mode-select').selectOption('oidc')
    const secretInput = page.locator('#oidc-client-secret')
    const expectedSecret = 'e2e-oidc-secret '
    let submittedSecret: unknown
    page.on('request', request => {
      if (request.method() !== 'PUT' || !request.url().endsWith('/api/settings')) return
      const body = request.postDataJSON() as Record<string, unknown>
      submittedSecret = body.oidcClientSecret
    })
    const firstSave = page.waitForResponse(response =>
      response.request().method() === 'PUT' && response.url().endsWith('/api/settings') && response.ok(),
    )
    await secretInput.fill(expectedSecret)
    await page.getByRole('button', { name: /Save/ }).first().click()
    await firstSave
    await expect.poll(() => submittedSecret).toBe(expectedSecret)

    let settings = await readSettings()
    expect(settings.oidcClientSecret).toBeUndefined()
    expect(JSON.stringify(settings)).not.toContain('e2e-oidc-secret')
    expect(await secretInput.inputValue()).toBe('')
    await page.reload()
    await page.locator('#auth-mode-select').selectOption('oidc')
    await expect(page.locator('#oidc-client-secret')).toBeVisible()

    await page.locator('#oidc-issuer').fill('https://accounts.example.com')
    const secondSave = page.waitForResponse(response =>
      response.request().method() === 'PUT' && response.url().endsWith('/api/settings') && response.ok(),
    )
    await page.getByRole('button', { name: /Save/ }).first().click()
    await secondSave
    settings = await readSettings()
    expect(settings.oidcIssuerUrl).toBe('https://accounts.example.com')
    expect(settings.oidcClientSecret).toBeUndefined()
    expect(JSON.stringify(settings)).not.toContain('e2e-oidc-secret')
  }, SLOW)
})
