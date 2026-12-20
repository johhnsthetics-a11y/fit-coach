import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { adminArtifactMarkers, iosNeutralAccessMarkers } from './admin-build-artifact-check.mjs'
import { getWebSubscriptionSummary } from '../src/subscriptionPresentation.js'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const appSource = read('src/App.jsx')
const apiSource = read('src/supabaseApi.js')
const panelSource = read('src/NativeIosSubscriptionPanel.jsx')
const presentation = read('src/subscriptionPresentation.js')
const plist = read('ios/App/App/Info.plist')
const privacy = read('ios/App/App/PrivacyInfo.xcprivacy')

// Guideline 5.6 / 2.5.19: o app iOS não pode mostrar, nem carregar, sinais de
// acesso especial, liberação gratuita ou de programa de afiliados.

test('o painel de assinatura não fala em acesso "concedido" ou "sem compra"', () => {
  for (const source of [presentation, panelSource]) {
    assert.ok(!/concedido anteriormente/i.test(source), 'não pode citar acesso concedido anteriormente')
    assert.ok(!/Acesso concedido sem compra/i.test(source), 'não pode dizer que o acesso não é compra da App Store')
    assert.ok(!/Conta com acesso concedido/i.test(source), 'título neutro: Acesso ativo')
  }
})

test('contas de cortesia aparecem como acesso ativo, sem linguagem de conta especial', () => {
  for (const provider of ['apple_review', 'qa_fixture', 'manual_grant', 'courtesy', 'courtesy_grant']) {
    const summary = getWebSubscriptionSummary({ provider, status: 'active', currentPeriodEndsAt: '2036-10-28T00:00:00Z', currentPeriodStartedAt: '2026-10-28T00:00:00Z' }, { now: Date.parse('2026-12-15T12:00:00Z') })
    assert.equal(summary.title, 'Acesso ativo', provider)
    assert.equal(summary.accessGranted, true, provider)
    assert.ok(!/concedido/i.test(summary.note), provider)
  }
})

test('afiliados, configurações remotas e checkout de aluno ficam fora do bundle iOS', () => {
  for (const name of ['loadRemoteCurrentProfessionalAffiliate', 'loadRemoteAppAdminSettings', 'saveRemoteAppAdminSettings', 'claimRemoteProfessionalReferral', 'saveRemoteLeadEvent', 'createRemoteStudentCheckoutSessionByInvite']) {
    assert.ok(apiSource.includes(`export const ${name} = __WEB_ADMIN__`), `${name} precisa ser gate de compilação`)
  }
})

test('textos de acesso gratuito do aluno são neutros no iOS', () => {
  assert.ok(appSource.includes('const FREE_ACCESS_LABELS = __WEB_ADMIN__ ? {'), 'textos web ficam no ramo do build web')
  assert.ok(appSource.includes('freeAccessGranted ? FREE_ACCESS_LABELS.statusValue'), 'status do aluno não exibe "ISENTO PARA TESTES" no iOS')
  assert.ok(!appSource.includes("freeAccessGranted ? 'ISENTO PARA TESTES'"), 'nenhum literal de isenção fora do ramo web')
})

test('gate de artefatos cobre o vocabulário de acesso especial', () => {
  for (const marker of ['ISENTO PARA TESTES', 'Acesso de teste', 'Conta de validação', 'Conta com acesso concedido', 'coachfit_current_professional_is_affiliate', 'app_admin_settings?select=*&key=eq.global']) {
    assert.ok(adminArtifactMarkers.includes(marker) || iosNeutralAccessMarkers.includes(marker), `${marker} precisa estar no gate`)
  }
})

test('login tem link de privacidade e termos (5.1.1(i))', () => {
  assert.ok(appSource.split('href="/politica-de-privacidade"').length - 1 >= 2, 'link na tela de login além do rodapé')
  assert.ok(appSource.split('href="/termos-de-uso"').length - 1 >= 2, 'termos na tela de login além do rodapé')
})

test('Info.plist e privacy manifest', () => {
  assert.ok(!plist.includes('armv7'), 'UIRequiredDeviceCapabilities armv7 foi removida')
  assert.ok(privacy.includes('NSPrivacyAccessedAPITypes'), 'manifest declara APIs de motivo obrigatório')
  assert.ok(privacy.includes('NSPrivacyAccessedAPICategoryUserDefaults'))
})
