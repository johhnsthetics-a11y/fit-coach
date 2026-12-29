import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { createServer } from 'vite'

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright')
const server = await createServer({
  mode: 'test', envFile: false,
  define: {
    __WEB_ADMIN__: 'true',
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify('https://community.example.test'),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify('test-key'),
  },
  plugins: [{ name: 'social-harness', configureServer(vite) {
    vite.middlewares.use((req, res, next) => {
      if (!req.url?.startsWith('/community-test')) return next()
      res.setHeader('Content-Type', 'text/html')
      res.end('<meta name="viewport" content="width=device-width,initial-scale=1"><script>window.__WEB_ADMIN__=true</script><div id="root"></div><script type="module" src="/scripts/community-harness.jsx"></script>')
    })
  } }],
  server: { host: '127.0.0.1', port: 0, hmr: false },
})
await server.listen()
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_EXECUTABLE_PATH })
const out = resolve('__qa-output/community-redesign')
await mkdir(out, { recursive: true })
const photo = '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="420" viewBox="0 0 800 420"><rect width="800" height="420" fill="#183e36"/><path d="M0 350L800 90V420H0" fill="#225347"/><g stroke="#91bcb0" stroke-width="22" stroke-linecap="round"><path d="M240 210h320"/><path d="M240 150v120M285 125v170M515 125v170M560 150v120"/></g></svg>'
try {
  for (const theme of ['dark', 'light']) for (const role of ['student', 'coach', 'nutritionist']) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const now = new Date().toISOString()
    const ranking = [
      { id: 's1', name: 'Marina Lima', xp: 980, weekXp: 280, monthXp: 680 },
      { id: 's2', name: 'Lucas Alves', xp: 870, weekXp: 240, monthXp: 550 },
      { id: 's3', name: 'Bia Costa', xp: 640, weekXp: 160, monthXp: 400 },
      { id: 's4', name: 'Ana Lima', xp: 320, weekXp: 80, monthXp: 240, is_self: role === 'student' },
    ]
    const posts = [{ id: 'p1', community_id: 'c1', author_id: role === 'student' ? 'coach' : 'student', author_label: role === 'student' ? 'Profissional' : 'Marina Lima', body: 'Treino de força concluído pela turma. Bora!', image_path: 'c1/coach/photo.png', created_at: now, community_likes: [{ user_id: 'student' }], community_comments: [{ count: 2 }] }]
    const comments = [{ id: 'a', post_id: 'p1', author_id: 'coach', author_label: 'Profissional', body: 'Mandaram muito bem hoje.', created_at: now }, { id: 'b', post_id: 'p1', author_id: 'student', author_label: 'Ana Lima', body: 'Obrigada pelo treino!', created_at: now }]
    await context.route('https://community.example.test/**', async route => {
      const req = route.request(), url = new URL(req.url()), table = url.pathname.split('/').pop()
      const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,DELETE,OPTIONS' }
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
      if (url.pathname.startsWith('/storage/v1/object/sign/')) {
        if (req.method() === 'POST') return route.fulfill({ status: 200, headers, json: { signedURL: '/object/sign/community-photos/test.png?token=test' } })
        return route.fulfill({ status: 200, headers, contentType: 'image/svg+xml', body: photo })
      }
      let result = []
      if (table === 'professional_communities') result = [{ id: 'c1', owner_id: 'coach', name: 'Equipe Coach Fit' }]
      if (table === 'community_members') result = ranking.map(r => ({ student_id: r.id }))
      if (table === 'community_posts') result = posts
      if (table === 'community_comments') result = comments
      if (table === 'community_social_ranking') result = ranking
      if (table === 'student-avatar') result = { avatars: [] }
      await route.fulfill({ status: 200, headers, json: result })
    })
    const page = await context.newPage(), errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(server.resolvedUrls.local[0] + `community-test?role=${role}&theme=${theme}`)
    await page.getByText('Treino de força concluído pela turma. Bora!').waitFor()
    await page.locator('.social-post-photo').waitFor()
    await page.evaluate(() => document.fonts.ready)
    const composerWidth = await page.getByRole('button', { name: 'Como foi o treino hoje?' }).evaluate(el => el.getBoundingClientRect().width)
    assert.ok(composerWidth > 150, `Composer muito estreito: ${composerWidth}`)
    const prefix = role === 'student' ? 'aluno' : role === 'coach' ? 'treinador' : 'nutricionista'
    await page.screenshot({ path: resolve(out, `${prefix}-feed-${theme}.png`) })
    await page.getByRole('button', { name: 'Ranking', exact: true }).click()
    await page.getByText('Ranking da turma').waitFor()
    await page.getByRole('button', { name: 'Semana', exact: true }).click()
    await page.screenshot({ path: resolve(out, `${prefix}-ranking-${theme}.png`) })
    await page.getByRole('button', { name: 'Mês', exact: true }).click()
    await page.getByRole('button', { name: 'Voltar ao feed' }).click()
    await page.evaluate(() => {
      const viewport = new EventTarget()
      Object.assign(viewport, { height: innerHeight, offsetTop: 0, scale: 1 })
      Object.defineProperty(window, 'visualViewport', { configurable: true, value: viewport })
    })
    await page.getByRole('button', { name: 'Abrir comentários' }).click()
    await page.getByRole('dialog').getByText('Mandaram muito bem hoje.').waitFor()
    const commentInput = page.getByLabel('Adicionar comentário')
    assert.ok(await commentInput.evaluate(el => parseFloat(getComputedStyle(el).fontSize) >= 16))
    await commentInput.focus()
    await page.evaluate(() => { window.visualViewport.height = innerHeight - 300; window.visualViewport.dispatchEvent(new Event('resize')) })
    await page.locator('.social-sheet[data-keyboard-open="true"]').waitFor()
    assert.equal(await page.locator('.social-sheet').evaluate(el => el.style.getPropertyValue('--social-keyboard-inset')), '300px')
    await page.screenshot({ path: resolve(out, `${prefix}-comentarios-${theme}.png`) })
    await page.getByRole('button', { name: 'Responder' }).first().click()
    await page.getByLabel('Adicionar comentário').fill('Valeu!')
    await page.getByRole('button', { name: 'Publicar', exact: true }).click()
    await commentInput.blur()
    await page.locator('.social-sheet[data-keyboard-open="false"]').waitFor()
    await page.getByRole('button', { name: 'Fechar', exact: true }).click()
    await page.locator('.social-menu summary').click()
    assert.equal(await page.getByRole('button', { name: 'Ocultar publicação' }).count(), role === 'student' ? 0 : 1)
    if (role === 'coach') await page.screenshot({ path: resolve(out, `treinador-moderacao-${theme}.png`) })
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false)
    assert.deepEqual(errors, [])
    await context.close()
    console.log(`PASS ${role} ${theme}`)
  }
} finally { await browser.close(); await server.close() }
