import assert from 'node:assert/strict'
import { createServer } from 'vite'

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright')
const server = await createServer({
  mode: 'test', envFile: false,
  define: {
    __WEB_ADMIN__: 'true',
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify('https://community.example.test'),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify('test-key'),
  },
  plugins: [{
    name: 'community-test-harness',
    configureServer(vite) {
      vite.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith('/community-test')) return next()
        res.setHeader('Content-Type', 'text/html')
        res.end('<script>window.__WEB_ADMIN__ = true</script><div id="root"></div><script type="module" src="/scripts/community-harness.jsx"></script>')
      })
    },
  }],
  server: { host: '127.0.0.1', port: 0, hmr: false },
})
await server.listen()
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_EXECUTABLE_PATH })
try {
  for (const [width, height] of [[390, 844], [1024, 768], [1440, 900]]) {
    let community = [], members = [], posts = []
    const context = await browser.newContext({ viewport: { width, height } })
    await context.route('https://community.example.test/**', async route => {
      const req = route.request(), url = new URL(req.url())
      const table = url.pathname.split('/').pop(), method = req.method()
      const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,DELETE,OPTIONS' }
      let result = []
      if (method === 'OPTIONS') return route.fulfill({ status: 204, headers })
      if (url.pathname.startsWith('/storage/v1/object/sign/')) {
        if (method === 'POST') return route.fulfill({ status: 200, headers, json: { signedURL: '/object/sign/community-photos/test.jpg?token=test' } })
        return route.fulfill({ status: 200, headers, contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64') })
      }
      if (url.pathname.startsWith('/storage/v1/object/community-photos/')) return route.fulfill({ status: 200, headers, json: {} })
      const body = method === 'POST' ? req.postDataJSON() : null
      if (table === 'professional_communities') {
        if (method === 'POST') community = [{ id: 'community-1', owner_id: 'coach', name: body.name }]
        result = community
      } else if (table === 'update_community_branding') {
        community = community.map(row => ({ ...row, brand_color: body.p_color, brand_accent: body.p_accent, brand_logo_path: body.p_logo_path }))
        result = null
      } else if (table === 'community_members') {
        if (method === 'POST') members = body
        result = members
      } else if (table === 'community_posts') {
        if (method === 'POST') posts = [{ ...body, id: 'post-1', author_id: 'coach', author_label: 'Profissional', created_at: new Date().toISOString(), community_likes: [], community_comments: [{ count: 0 }] }]
        result = posts
      } else if (table === 'community_social_ranking') {
        result = [{ id: 'student-1', name: 'Ana Lima', xp: 160, weekXp: 80, monthXp: 160 }]
      } else if (table === 'student-avatar') {
        result = { avatars: [] }
      }
      await route.fulfill({ status: 200, headers, json: result })
    })
    const page = await context.newPage(), errors = []
    page.on('pageerror', error => errors.push(error.stack || error.message))
    await page.goto(server.resolvedUrls.local[0] + 'community-test?role=coach')
    try { await page.getByLabel('Nome da comunidade').fill('Equipe privada', { timeout: 10000 }) }
    catch (error) { console.error(page.url(), (await page.content()).slice(0, 1600), errors); throw error }
    await page.getByRole('button', { name: 'Criar comunidade' }).click()
    await page.getByRole('button', { name: 'Personalizar' }).click()
    await page.getByRole('button', { name: 'Salvar identidade' }).click()
    await page.getByRole('dialog').waitFor({ state: 'hidden' })
    await page.getByRole('button', { name: 'Membros', exact: true }).click()
    await page.getByRole('button', { name: 'Adicionar todos' }).click()
    await page.getByRole('button', { name: 'Publicações', exact: true }).click()
    await page.getByRole('button', { name: /Como foi o treino hoje/ }).click()
    await page.getByLabel('Mensagem').fill('Treino atualizado')
    await page.getByLabel('Adicionar foto').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64') })
    await page.getByRole('button', { name: 'Publicar', exact: true }).click()
    await page.getByText('Treino atualizado', { exact: true }).waitFor()
    await page.locator('.social-post-photo').waitFor()
    await page.waitForFunction(() => document.querySelector('.social-post-photo')?.naturalWidth > 0)
    await page.getByRole('button', { name: 'Ranking', exact: true }).click()
    await page.getByText('Ana Lima').waitFor()
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false)
    await page.goto(server.resolvedUrls.local[0] + 'community-test?role=student')
    await page.getByText('Treino atualizado', { exact: true }).waitFor()
    await page.getByRole('button', { name: 'Ranking', exact: true }).click()
    await page.getByText('Ranking da turma').waitFor()
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false)
    assert.deepEqual(errors, [])
    await context.close()
    console.log(`PASS comunidade ${width}x${height}`)
  }
} finally { await browser.close(); await server.close() }
