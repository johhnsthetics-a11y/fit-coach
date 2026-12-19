import { parseArgs } from 'node:util'
import { build } from 'vite'
import { checkAdminBuildDirectory } from './admin-build-artifact-check.mjs'

const { values } = parseArgs({
  options: { outDir: { type: 'string', default: 'dist-ios' } },
})

// Keep production mode so the existing .env.production configuration is used.
// Capacitor callers explicitly select dist; local builds default to dist-ios.
process.env.COACHFIT_BUILD_TARGET = 'ios'
await build({ mode: 'production', build: { outDir: values.outDir } })
console.log(await checkAdminBuildDirectory(values.outDir, 'ios'))
