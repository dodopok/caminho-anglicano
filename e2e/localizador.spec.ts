import { test, expect } from '@playwright/test'

// O localizador virou o diretório de igrejas; os links antigos continuam valendo.
test.describe('Endereço antigo do localizador', () => {
  test('should lead to the directory', async ({ page }) => {
    await page.goto('/localizador')

    await expect(page).toHaveURL(/\/igrejas$/)
    await expect(page.locator('h1')).toBeVisible()
  })

  test('should keep the jurisdiction', async ({ page }) => {
    await page.goto('/localizador?jurisdicao=ieab')

    await expect(page).toHaveURL(/\/igrejas\/ieab$/)
  })
})
