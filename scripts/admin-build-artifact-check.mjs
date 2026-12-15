import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

// Check capabilities and component markup as well as navigation labels. Renaming
// a menu must not hide an accidentally shipped administrative implementation.
export const adminArtifactMarkers = [
  'pagamento.coachfitpro.com.br',
  'cartpanda',
  'lastlink',
  'preview=vendas',
  'sales-plan-side',
  'sales-journey-console',
  'sales-hero-phone-wrap',
  'Admin Master',
  'admin-master',
  'admin-affiliate-finance',
  'affiliate-admin-page',
  'affiliate-panel-registration',
  'Eventos locais carregados',
  'Limpar aviso',
  'Teste um pagamento real sempre que trocar checkout, produto ou postback.',
  'coachfit_list_student_free_access_grants',
  'coachfit_grant_student_free_access',
  'coachfit_revoke_student_free_access',
  'chat_safety_admin_list_reports',
  'chat_safety_admin_update_report',
  'get_affiliate_finance_report',
  'affiliate_professionals?on_conflict=email',
  'affiliate_professionals?select=*&order=created_at.desc',
  'app_admin_settings?on_conflict=key',
  'lead_events?select=*&order=created_at.desc&limit=',
  // Build 61: vocabulário de acesso especial, liberação gratuita e programa de
  // afiliados não pode aparecer no app iOS (diretriz 2.5.19 e 5.6).
  'ISENTO PARA TESTES',
  'Acesso de teste',
  'Conta de validação',
  'Acesso gratuito para testes',
  'ACESSO GRATUITO',
  'Liberado para validação',
  'Começar por R$ 9,90',
  'coachfit_current_professional_is_affiliate',
  'app_admin_settings?select=*&key=eq.global',
  'claim_affiliate_professional_referral',
  'create_student_checkout_session_by_invite',
  'lead_events',
]

// Vocabulário antigo de concessão/cortesia. Pode existir no web, mas nunca no iOS.
export const iosNeutralAccessMarkers = [
  'Acesso concedido sem compra',
  'Conta com acesso concedido',
  'concedido anteriormente',
  'Acesso gratuito autorizado',
]

export function assertAdminSeparation(artifacts, target) {
  assert.ok(target === 'ios' || target === 'web', 'Target must be ios or web')
  assert.ok(artifacts.some(({ name }) => /\.(?:m?js)$/.test(name)), 'No JavaScript artifacts found')
  const found = new Set()
  const leaks = []
  for (const { name, code } of artifacts) {
    for (const marker of adminArtifactMarkers) {
      if (!code.toLowerCase().includes(marker.toLowerCase())) continue
      found.add(marker)
      leaks.push(`${name}: ${marker}`)
    }
  }
  const iosNeutralFound = new Set()
  if (target === 'ios') {
    for (const { name, code } of artifacts) {
      for (const marker of iosNeutralAccessMarkers) {
        if (!code.toLowerCase().includes(marker.toLowerCase())) continue
        iosNeutralFound.add(marker)
        leaks.push(`${name}: ${marker}`)
      }
    }
  }
  if (target === 'ios') {
    assert.equal(leaks.length, 0, `Web admin leaked into iOS artifacts:\n${leaks.join('\n')}`)
  } else {
    const missing = adminArtifactMarkers.filter((marker) => !found.has(marker))
    assert.equal(missing.length, 0, `Web admin missing from web artifacts:\n${missing.join('\n')}`)
  }
  return { target, files: artifacts.length, adminMarkers: found.size }
}

export async function checkAdminBuildDirectory(directory, target = 'ios') {
  const artifacts = []
  async function visit(path) {
    for (const entry of await readdir(path, { withFileTypes: true })) {
      const child = resolve(path, entry.name)
      if (entry.isDirectory()) await visit(child)
      else if (/\.(?:m?js|html|map)$/.test(entry.name)) {
        artifacts.push({ name: child, code: await readFile(child, 'utf8') })
      }
    }
  }
  await visit(resolve(directory))
  return assertAdminSeparation(artifacts, target)
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [directory, target = 'ios'] = process.argv.slice(2)
  assert.ok(directory, 'Usage: node scripts/admin-build-artifact-check.mjs <directory> [ios|web]')
  console.log(await checkAdminBuildDirectory(directory, target))
}
