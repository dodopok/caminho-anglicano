import { expect, test } from '@playwright/test'

const source = '/episcopado/fonte/anglican-digest-1961-winter'
const index = '/api/episcopado/indice-busca'
const graph = '/api/episcopado/graph'

test('renders the source without the full graph and loads the search index on focus', async ({ page }) => {
  const requests: string[] = []
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname
    if (path === index || path === graph) requests.push(path)
  })

  const response = await page.goto(source)
  expect(response?.status()).toBe(200)
  expect(await response?.text()).not.toContain('episcopado-graph')
  await expect(page.getByRole('heading', { name: /The Anglican Digest, Winter 1961/ })).toBeVisible()

  const input = page.getByRole('combobox', { name: 'Buscar clérigo ou jurisdição' })
  await expect(input).toBeVisible()
  expect(requests).toEqual([])
  await input.fill('uchoa')
  await expect(page.getByRole('option', { name: /Miguel.*Uchôa/i }).first()).toBeVisible()
  expect(requests).toEqual([index])
  await input.press('Enter')
  await expect(page).toHaveURL(/\/episcopado\/pessoa\/miguel-uchoa$/)
})

test('keeps a 404 for a missing source without serializing the graph', async ({ request }) => {
  const response = await request.get('/episcopado/fonte/fonte-inexistente-teste-isr')
  expect(response.status()).toBe(404)
  expect(await response.text()).not.toContain('episcopado-graph')
})
