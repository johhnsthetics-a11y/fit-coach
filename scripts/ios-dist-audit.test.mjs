import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { auditIosDistribution, forbiddenIosTerms } from './ios-dist-audit.mjs'

test('full distribution scan checks nested non-JavaScript files and mixed case', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'coachfit-ios-audit-'))
  try {
    await mkdir(join(directory, 'nested'))
    await assert.rejects(auditIosDistribution(directory), /No JavaScript/)
    await writeFile(join(directory, 'app.js'), 'console.log("app")')
    assert.equal((await auditIosDistribution(directory)).javascriptFiles, 1)
    for (const term of forbiddenIosTerms) {
      await writeFile(join(directory, 'nested', 'metadata.json'), JSON.stringify({ value: term.toUpperCase() }))
      await assert.rejects(auditIosDistribution(directory), /AssertionError/)
    }
    await writeFile(join(directory, 'nested', 'metadata.json'), '{}')
    assert.ok(Object.values((await auditIosDistribution(directory)).counts).every(count => count === 0))
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})
