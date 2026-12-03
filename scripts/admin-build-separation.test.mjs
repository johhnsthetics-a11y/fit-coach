import assert from 'node:assert/strict'
import test from 'node:test'
import { build } from 'vite'
import { assertAdminSeparation } from './admin-build-artifact-check.mjs'

test('artifact gate rejects admin API code in a secondary chunk', () => {
  assert.throws(() => assertAdminSeparation([
    { name: 'assets/main.js', code: 'console.log("client")' },
    { name: 'assets/lazy.js', code: 'rpc("coachfit_grant_student_free_access")' },
  ], 'ios'), /lazy\.js: coachfit_grant_student_free_access/)
})

test('artifact gate fails closed on empty output and wrong target', () => {
  assert.throws(() => assertAdminSeparation([], 'ios'), /No JavaScript/)
  assert.throws(() => assertAdminSeparation([], 'typo'), /Target must be/)
})

test('artifact gate rejects commercial code regardless of capitalization', () => {
  for (const marker of ['pagamento.coachfitpro.com.br', 'Cartpanda', 'lastlink', 'preview=vendas', 'ADMIN MASTER']) {
    assert.throws(() => assertAdminSeparation([{ name: 'assets/commercial.js', code: marker }], 'ios'), /commercial\.js/)
  }
})

// Production builds, not runtime platform mocks: restoring a static route or
// retaining an admin API dependency must fail even when native guards hide it.
for (const target of ['ios', 'web']) {
  test(`${target} production JavaScript has the correct admin boundary`, async () => {
    const previous = process.env.COACHFIT_BUILD_TARGET
    try {
      if (target === 'ios') process.env.COACHFIT_BUILD_TARGET = 'ios'
      else delete process.env.COACHFIT_BUILD_TARGET
      const result = await build({ logLevel: 'error', build: { write: false } })
      const chunks = (Array.isArray(result) ? result : [result])
        .flatMap(({ output }) => output)
        .filter((entry) => entry.type === 'chunk')
      for (const component of ['src/AdminStudentFreeAccess.jsx', 'src/chat/AdminChatReports.jsx', 'src/WebSubscriptionPanel.jsx']) {
        const renderedLength = chunks.flatMap((chunk) => Object.entries(chunk.modules))
          .filter(([id]) => id.replaceAll('\\', '/').endsWith(component))
          .reduce((total, [, module]) => total + module.renderedLength, 0)
        assert.equal(renderedLength > 0, target === 'web', `${component} must render only in the web build`)
      }
      const artifacts = chunks.map((entry) => ({ name: entry.fileName, code: entry.code }))
      assertAdminSeparation(artifacts, target)
    } finally {
      if (previous === undefined) delete process.env.COACHFIT_BUILD_TARGET
      else process.env.COACHFIT_BUILD_TARGET = previous
    }
  })
}
