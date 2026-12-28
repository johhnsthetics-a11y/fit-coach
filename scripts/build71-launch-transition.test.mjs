import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8')
const MARK = 'coach-fit-pro-launch-transition-build71-20261221'
const APP_MARK = 'coach-fit-pro-workout-experience-build71-20261221'

test('build 71: transição de abertura montada no ponto de entrada', () => {
  const main = read('src/main.jsx')
  assert.match(main, /import LaunchTransition from '\.\/LaunchTransition'/)
  assert.match(main, /<LaunchTransition \/>/)
})

test('build 71: abertura Traço com logo, animações e fim automático', () => {
  const jsx = read('src/LaunchTransition.jsx')
  assert.match(jsx, new RegExp(MARK))
  assert.match(jsx, /cafp-launch__ring/)
  assert.match(jsx, /cafp-launch__arrow/)
  assert.match(jsx, /cafp-launch__f/)
  assert.match(jsx, /cafp-launch__pro/)
  assert.match(jsx, /setDone\(true\)/)
  assert.match(jsx, /prefers-reduced-motion: reduce/)
  assert.doesNotMatch(jsx, /fetch\(|supabase|localStorage/)
  const css = read('src/LaunchTransition.css')
  assert.match(css, /position: fixed/)
  assert.match(css, /z-index: 9999/)
  assert.match(css, /pointer-events: none/)
  assert.match(css, /Plus Jakarta Sans/)
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/)
})

test('build 71: tela de abertura do iOS escura, sem flash branco', () => {
  const storyboard = read('ios/App/App/Base.lproj/LaunchScreen.storyboard')
  assert.doesNotMatch(storyboard, /systemColor="systemBackgroundColor"\/>\s*<color key="backgroundColor"/)
  assert.match(storyboard, /<color key="backgroundColor" red="0\.0196/)
  const config = JSON.parse(read('capacitor.config.json'))
  assert.equal(config.ios.backgroundColor, '#05070d')
  assert.match(read('index.html'), /html,body\{background:#05070d;\}/)
})

test('marcador de origem preservado e versão iOS alinhada ao workflow', () => {
  const project = read('ios/App/App.xcodeproj/project.pbxproj')
  const workflow = read('.github/workflows/coachfit-ios-testflight.yml')
  const build = workflow.match(/build_number:[\s\S]*?default: "(\d+)"/)?.[1]
  const version = workflow.match(/version:[\s\S]*?default: "([\d.]+)"/)?.[1]
  const builds = [...project.matchAll(/CURRENT_PROJECT_VERSION = (\d+);/g)]
  const versions = [...project.matchAll(/MARKETING_VERSION = ([0-9.]+);/g)]
  assert.ok(build && builds.length && builds.every((m) => m[1] === build))
  assert.ok(version && versions.length && versions.every((m) => m[1] === version))
  assert.match(read('public/version.txt'), new RegExp(APP_MARK))
  assert.match(read('public/service-worker.js'), new RegExp(APP_MARK))
  assert.match(read('src/App.jsx'), new RegExp(APP_MARK))
})

test('build 71: recuperação tenta recarregar uma vez e preserva dados locais', () => {
  const app = read('src/App.jsx')
  const main = read('src/main.jsx')
  const innerBoundary = app.slice(app.indexOf('const ERROR_RECOVERY_KEY'), app.indexOf('function sameId('))
  const outerBoundary = main.slice(main.indexOf('const RECOVERY_KEY'), main.indexOf('function CoachFitRoot('))

  for (const boundary of [innerBoundary, outerBoundary]) {
    assert.match(boundary, /if \(stage === '0'\)/)
    assert.match(boundary, /sessionStorage\.setItem\([^,]+, '1'\)/)
    assert.doesNotMatch(boundary, /localStorage\.clear\(|sessionStorage\.removeItem\(/)
    assert.doesNotMatch(boundary, /stage === '1'|Limpar dados do app/)
    assert.match(boundary, /Atualizar aplicativo/)
  }
})
