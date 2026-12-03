/**
 * Smoke de navegador do modo demonstração (correção da rejeição 5.6).
 *
 * Sobe o build de produção (vite build + vite preview) numa porta livre e
 * verifica o fluxo que o revisor da App Store percorre: login -> demonstração
 * -> todas as telas profissionais -> guia -> área do aluno -> recarregar -> sair.
 *
 * Uso: pnpm test:demo-mode
 * Requer um Chromium local. Defina CHROMIUM_PATH se ele não estiver num
 * caminho padrão (ou rode `pnpm exec playwright install chromium`).
 */
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import net from 'node:net'
import process from 'node:process'

const CHROMIUM_CANDIDATES = [
  process.env.CHROMIUM_PATH,
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].filter(Boolean)

const executablePath = CHROMIUM_CANDIDATES.find((path) => existsSync(path))
if (!executablePath) {
  console.error('Chromium não encontrado; defina CHROMIUM_PATH para executar o teste.')
  process.exit(1)
}

const { chromium } = await import('playwright-core')

const freePort = () =>
  new Promise((resolve, reject) => {
    const server = net.createServer()
    server.unref()
    server.on('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address()
      server.close(() => resolve(port))
    })
  })

const port = await freePort()
const base = `http://127.0.0.1:${port}`

const run = (command) =>
  new Promise((resolve, reject) => {
    const child = spawn(command, { shell: true, stdio: 'inherit' })
    child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`${command} falhou (${code})`))))
  })

const iosBuild = process.env.COACHFIT_BUILD_TARGET === 'ios'
await run(iosBuild ? 'node scripts/build-ios.mjs' : 'pnpm build')

const preview = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--outDir', iosBuild ? 'dist-ios' : 'dist', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { stdio: 'inherit' })
const stopPreview = () => {
  preview.kill('SIGTERM')
}
process.on('exit', stopPreview)

const waitForServer = async () => {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(base)
      if (response.ok) return
    } catch {
      // servidor ainda subindo
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  throw new Error('vite preview não respondeu')
}

await waitForServer()

const browser = await chromium.launch({ headless: true, executablePath, args: ['--no-sandbox'] })
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: 'pt-BR' })
const failures = []
const errors = []
const remoteRequests = []
await page.route('**/*', async (route) => {
  if (new URL(route.request().url()).origin === base) return route.continue()
  remoteRequests.push(route.request().url())
  return route.abort()
})
page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
page.on('console', (message) => {
  if (message.type() === 'error' && !/net::ERR|Failed to load resource/i.test(message.text())) {
    errors.push(`console: ${message.text()}`)
  }
})

const check = (condition, label) => {
  console.log(`${condition ? 'ok  ' : 'FALHA'} ${label}`)
  if (!condition) failures.push(label)
}

try {
  await page.goto(base, { waitUntil: 'networkidle' })
  if (iosBuild) {
    check(await page.locator('.sales-hero, .sales-plan-side, .sales-journey-console').count() === 0, 'bundle iOS não monta a prévia comercial')
    await page.goto(`${base}/?preview=vendas`, { waitUntil: 'networkidle' })
    check(await page.locator('.sales-hero, .sales-plan-side').count() === 0, 'URL legada não abre a prévia comercial no iOS')
  }
  await page.getByRole('button', { name: 'Entrar', exact: true }).first().click()
  // A second tab's real-account storage must not be overwritten by a demo.
  const sentinel = JSON.stringify({ protected: 'real-account-sentinel' })
  await page.getByRole('button', { name: 'Explorar demonstração', exact: true }).click()
  await page.getByText('Modo demonstração.', { exact: false }).first().waitFor({ timeout: 15000 })
  check(true, 'CTA de demonstração abre o painel com aviso visível')
  await page.evaluate((value) => {
    localStorage.setItem('fitcoach-ai-pro-v2', value)
    localStorage.setItem('coachfitpro-custom-exercise-library', JSON.stringify([{ name: 'Real private exercise' }]))
  }, sentinel)
  remoteRequests.length = 0

  const menuPanel = page.locator('#coach-mobile-menu-panel')
  const menuToggle = page.getByRole('button', { name: 'Abrir menu', exact: true })
  const openMenu = async () => {
    if (!(await menuPanel.isVisible().catch(() => false))) await menuToggle.click()
    await menuPanel.waitFor({ state: 'visible' })
  }
  const closeMenu = async () => {
    if (await menuPanel.isVisible().catch(() => false)) await page.keyboard.press('Escape')
  }

  await openMenu()
  const navNames = await menuPanel.locator('nav button').evaluateAll((buttons) =>
    buttons.map((button) => button.innerText.trim().split('\n')[0]).filter(Boolean),
  )
  check(navNames.length >= 14, `menu profissional expõe ${navNames.length} telas`)
  await closeMenu()

  for (const name of navNames) {
    await openMenu()
    const item = menuPanel.locator('nav button', { hasText: name }).first()
    if (!(await item.isVisible().catch(() => false))) { await closeMenu(); continue }
    await item.click()
    await page.waitForTimeout(400)
    await closeMenu()
    check(!(await page.getByText('Algo saiu do lugar', { exact: false }).count()), `tela "${name}" abre sem erro`)
  }

  await openMenu()
  await menuPanel.locator('nav button', { hasText: 'Guia do app' }).first().click()
  await closeMenu()
  await page.getByText('Mapa de funcionalidades', { exact: true }).waitFor({ timeout: 10000 })
  const guideRows = await page.locator('.feature-guide article').count()
  check(guideRows >= 14, `guia lista ${guideRows} funções do app`)
  mkdirSync('__qa-output', { recursive: true })
  await page.screenshot({ path: '__qa-output/build55-demo-mobile.png', fullPage: false })
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'guia sem overflow horizontal em mobile')
  await page.getByRole('button', { name: 'Ocultar funções de parceiro' }).click()
  const partnerButton = page.getByRole('button', { name: 'Somente parceiros' })
  check((await partnerButton.count()) === 1 && (await partnerButton.isDisabled()), 'área de parceiro aparece declarada, sem atalho morto')
  await page.getByRole('button', { name: 'Ocultar funções de parceiro' }).click()

  await openMenu()
  await menuPanel.locator('nav button', { hasText: 'Área do aluno' }).first().click()
  await closeMenu()
  await page.waitForTimeout(500)
  check(!(await page.getByText('Algo saiu do lugar', { exact: false }).count()), 'prévia do portal do aluno abre sem erro')

  await page.reload({ waitUntil: 'networkidle' })
  await page.getByText('Modo demonstração.', { exact: false }).first().waitFor({ timeout: 15000 })
  check(true, 'modo demonstração persiste após recarregar')
  assert.equal(await page.evaluate(() => localStorage.getItem('fitcoach-ai-pro-v2')), sentinel)
  assert.equal(await page.evaluate(() => localStorage.getItem('coachfitpro-custom-exercise-library')), JSON.stringify([{ name: 'Real private exercise' }]))
  check(!remoteRequests.some((url) => url.includes('.supabase.co')), 'demonstracao nao envia requisicoes ao backend')
  check(true, 'dados da conta real preservados durante a demonstracao')

  // Remove test sentinel so normal startup has a valid empty workspace.
  await page.evaluate(() => localStorage.removeItem('fitcoach-ai-pro-v2'))

  await page.getByRole('button', { name: 'Sair', exact: true }).first().click()
  await page.getByRole('button', { name: 'Entrar', exact: true }).first().click()
  await page.getByRole('button', { name: 'Explorar demonstração', exact: true }).waitFor({ timeout: 10000 })
  check(true, 'sair da demonstração volta para o login')

  check(errors.length === 0, `nenhum erro de console (${errors.length})`)
  for (const error of errors) console.log(`  ${error}`)
} catch (error) {
  failures.push(error.message)
  console.error(error)
} finally {
  await browser.close()
  stopPreview()
}

if (failures.length) {
  console.error(`\n${failures.length} falha(s) no smoke do modo demonstração.`)
  process.exit(1)
}
console.log('\nSmoke do modo demonstração concluído.')
