import assert from 'node:assert/strict'
import { createServer } from 'vite'

const { chromium } = await import('playwright-core')
const server = await createServer({
  mode: 'test', envFile: false,
  define: { 'import.meta.env.VITE_SUPABASE_URL': 'undefined', 'import.meta.env.VITE_SUPABASE_ANON_KEY': 'undefined' },
  server: { host: '127.0.0.1', port: 0, hmr: false },
})
await server.listen()
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_EXECUTABLE_PATH })
try {
  for (const width of [390, 1024, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.addInitScript(() => {
      localStorage.setItem('fitcoach-ai-pro-v2', JSON.stringify({
        user: { id: 'coach-qa', name: 'Marina Costa', email: 'coach@example.test', role: 'Coach principal' },
        students: [{ id: 'a', name: 'Ana Lima' }, { id: 'b', name: 'Lucas Reis' }],
        workouts: [], workoutLogs: [], nutritionPlans: [],
      }))
    })
    await page.goto(server.resolvedUrls.local[0] + '?area=alunos')
    await page.getByRole('tab', { name: 'Ranking' }).click()
    await page.getByText('Pódio de evolução').waitFor()
    await page.getByLabel('Buscar participante').fill('Lucas')
    assert.equal(await page.locator('.ranking-list-card').count(), 1)
    await page.getByRole('button', { name: 'Limpar filtros' }).click()
    assert.equal(await page.locator('.ranking-list-card').count(), 2)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false)
    assert.deepEqual(errors, [])
    await page.close()
    console.log('PASS ranking', width)
  }
} finally { await browser.close(); await server.close() }
