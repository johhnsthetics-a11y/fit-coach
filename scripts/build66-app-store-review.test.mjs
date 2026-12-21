import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n')

test('plugin StoreKit expõe requestReview nativo', () => {
  const swift = read('plugins/coachfit-storekit/ios/Sources/CoachFitStoreKit/CoachFitStoreKitPlugin.swift')
  assert.match(swift, /CAPPluginMethod\(name: "requestReview", returnType: CAPPluginReturnPromise\)/)
  assert.match(swift, /@objc func requestReview\(_ call: CAPPluginCall\)/)
  assert.match(swift, /StoreKit\.AppStore\.requestReview\(in: scene\)/)
  assert.match(swift, /SKStoreReviewController\.requestReview\(in: scene\)/)
  assert.match(swift, /private func currentWindowScene\(\) -> UIWindowScene\?/)
  const types = read('plugins/coachfit-storekit/index.d.ts')
  assert.match(types, /requestReview\(\): Promise<\{ shown: boolean \}>/)
})

test('wrapper JS só chama no iPhone e nunca quebra o app', () => {
  const review = read('src/appReview.js')
  assert.match(review, /registerPlugin\('CoachFitStoreKit'\)/)
  assert.match(review, /Capacitor\.isNativePlatform\(\) && Capacitor\.getPlatform\(\) === 'ios'/)
  assert.match(review, /await CoachFitStoreKit\.requestReview\(\)/)
  assert.match(review, /\} catch \{\n {4}return \{ ok: false, reason: 'error' \}/)
  assert.match(review, /export const APP_STORE_APP_ID = ('\d{6,}'|'')/)
  assert.match(review, /itms-apps:\/\/apps\.apple\.com\/app\/id\$\{APP_STORE_APP_ID\}\?action=write-review/)
  assert.match(review, /window\.location\.href = url/)
})

test('menu do profissional tem atalho Avaliar o app', () => {
  const app = read('src/App.jsx')
  assert.match(app, /\{ id: 'avaliar', label: 'Avaliar o app', icon: 'star', tone: 'yellow' \}/)
  assert.match(app, /'configuracoes', 'assinatura', 'guia', 'avaliar'\]/)
  assert.match(app, /!\[\\?'assinatura', 'configuracoes', 'guia', 'avaliar'\]\.includes\(view\)/)
  assert.match(app, /\{activeView === 'avaliar' && \(\n\s+<AppStoreReviewPanel onBack=\{\(\) => setActiveViewSafely\('visao'\)\} \/>/)
  assert.match(app, /function AppStoreReviewPanel\(\{ onBack \}\)/)
  assert.match(app, /Avaliar na App Store/)
})

test('menu do aluno/paciente tem botão Avaliar o app na App Store', () => {
  const app = read('src/App.jsx')
  assert.match(app, /const \[appReviewState, setAppReviewState\] = useState\('idle'\)/)
  assert.match(app, /async function openAppStoreReview\(\) \{/)
  assert.match(app, /Avaliar o app na App Store/)
  assert.match(app, /Abra o Coach Fit Pro no iPhone para avaliar na App Store\./)
})

test('app nativo nunca mostra o aviso de adicionar à tela inicial (web/PWA)', () => {
  const app = read('src/App.jsx')
  assert.match(app, /const \[appInstalled, setAppInstalled\] = useState\(\(\) => isNativeIosPushAvailable\(\) \|\|/)
  assert.doesNotMatch(app, /navigator\.standalone !== true/)
  assert.match(app, /\{!appInstalled \? \(/)
  assert.match(app, /Adicionar à Tela de Início/)
})
