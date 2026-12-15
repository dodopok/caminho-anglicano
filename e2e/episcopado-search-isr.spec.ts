import { expect, test, type Page } from '@playwright/test'

const index = '/api/episcopado/indice-busca'
const graph = '/api/episcopado/graph'
const person = '/episcopado/pessoa/miguel-uchoa'

function dataRequests(page: Page) {
  const requests: string[] = []
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname
    if (path === index || path === graph) requests.push(path)
  })
  return requests
}

for (const path of [person, '/episcopado/jurisdicao/iab', '/episcopado/fontes', '/episcopado/pergunte']) {
  test(`${path}: SSR sem grafo e busca por índice sob demanda`, async ({ page }) => {
    const requests = dataRequests(page)
    await page.route('**/api/episcopado/pergunta/aquecer', route => route.fulfill({ json: { ok: true } }))
    const response = await page.goto(path)
    expect(response?.status()).toBe(200)
    expect(await response?.text()).not.toContain('"episcopado-graph"')
    const input = page.getByRole('combobox', { name: 'Buscar clérigo ou jurisdição' })
    await expect(input).toBeVisible()
    expect(requests).toEqual([])
    await input.fill('uchoa')
    await expect(page.getByRole('option', { name: /Miguel.*Uchôa/i }).first()).toBeVisible()
    expect(requests).toEqual([index])
  })
}

for (const [path, pattern] of [
  ['/episcopado/pessoa/miguel-uchoa-cavalcanti', /Miguel.*Uchôa/i],
  ['/episcopado/jurisdicao/igreja-anglicana-no-brasil', /^IAB$/]
] as const) {
  test(`${path}: preserva 404 e sugestões sem grafo`, async ({ page }) => {
    const requests = dataRequests(page)
    const response = await page.goto(path)
    expect(response?.status()).toBe(404)
    expect(await response?.text()).not.toContain('"episcopado-graph"')
    await expect(page.getByText('Talvez você procure:')).toBeVisible()
    await expect(page.locator('main').getByRole('link', { name: pattern }).first()).toBeVisible()
    expect(requests).toEqual([index])
  })
}

test('preserva redirecionamento de identificador antigo', async ({ request }) => {
  const response = await request.get('/episcopado/jurisdicao/christchurchrio', { maxRedirects: 0 })
  expect(response.status()).toBe(301)
  expect(response.headers().location).toBe('/episcopado/jurisdicao/ccr')
})

test('Pergunte preserva contexto e links de tabela sem refazer a busca nem carregar o grafo', async ({ page }) => {
  const requests = dataRequests(page)
  await page.route('**/api/episcopado/pergunta/aquecer', route => route.fulfill({ json: { ok: true } }))
  await page.route('**/api/episcopado/pergunta', route => route.fulfill({
    contentType: 'text/event-stream',
    body: 'event: resposta\ndata: ' + JSON.stringify({
      markdown: 'Resultado.',
      blocos: [{
        tipo: 'tabela', titulo: null, colunas: ['person'],
        linhas: [['miguel-uchoa']], total: 1, truncado: false, consulta: 'teste'
      }]
    }) + '\n\n'
  }))
  const response = await page.goto('/episcopado/pergunte?p=p%3Amiguel-uchoa')
  expect(await response?.text()).not.toContain('"episcopado-graph"')
  await expect(page.getByText('Perguntando sobre')).toBeVisible()
  await page.getByRole('textbox', { name: 'Sua pergunta' }).fill('Quem é Miguel Uchôa?')
  await page.getByRole('button', { name: 'Perguntar', exact: true }).click()
  const link = page.getByRole('table').getByRole('link', { name: /Miguel.*Uchôa/i })
  await expect(link).toHaveAttribute('href', person)
  expect(requests).toEqual([index])
})

test('o explorador continua recebendo o grafo', async ({ request }) => {
  const response = await request.get('/episcopado')
  expect(response.status()).toBe(200)
  expect(await response.text()).toContain('"episcopado-graph"')
})
