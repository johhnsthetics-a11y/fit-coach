import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export const forbiddenIosTerms = ['pagamento.coachfitpro', 'cartpanda', 'lastlink', 'preview=vendas', 'Admin Master']

export async function auditIosDistribution(directory) {
  const counts = Object.fromEntries(forbiddenIosTerms.map(term => [term, 0]))
  let files = 0
  let javascriptFiles = 0
  async function visit(path) {
    for (const entry of await readdir(path, { withFileTypes: true })) {
      const child = resolve(path, entry.name)
      if (entry.isDirectory()) await visit(child)
      else if (entry.isFile()) {
        files += 1
        if (entry.name.endsWith('.js')) javascriptFiles += 1
        const contents = (await readFile(child)).toString('utf8').toLowerCase()
        for (const term of forbiddenIosTerms) counts[term] += contents.split(term.toLowerCase()).length - 1
      } else throw new Error(`Unexpected distribution entry: ${child}`)
    }
  }
  await visit(resolve(directory))
  assert.ok(javascriptFiles > 0, 'No JavaScript files in distribution')
  assert.ok(Object.values(counts).every(count => count === 0), JSON.stringify(counts))
  return { directory, files, javascriptFiles, counts }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  console.log(JSON.stringify(await auditIosDistribution(process.argv[2] || 'dist-ios'), null, 2))
}
