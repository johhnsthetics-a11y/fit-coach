import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

const appSource = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
const guideSource = readFileSync(new URL('../src/FeatureGuide.jsx', import.meta.url), 'utf8')
const supabaseSource = readFileSync(new URL('../src/supabaseApi.js', import.meta.url), 'utf8')
const subscriptionSource = readFileSync(new URL('../src/NativeIosSubscriptionPanel.jsx', import.meta.url), 'utf8')

// Regra de conformidade com a guideline 5.6: o app não pode ter um modo
// paralelo, uma conta especial ou uma função que só algumas pessoas abrem.
// O binário enviado é o mesmo produto que o cliente pagante usa.

test('não existe modo demonstração no produto', () => {
  assert.equal(existsSync(new URL('../src/demoWorkspace.js', import.meta.url)), false, 'o módulo de demonstração foi removido do projeto')
  for (const source of [appSource, guideSource, subscriptionSource]) {
    assert.equal(/demoMode|startDemoMode|exitDemoMode|createDemoWorkspace|isDemoModeEnabled/i.test(source), false, 'nenhum componente pode ter caminho de demonstração')
  }
  assert.equal(appSource.includes('Explorar demonstração'), false, 'a tela de login não oferece uma versão paralela do produto')
  assert.equal(appSource.includes('Modo demonstração'), false, 'o cabeçalho não anuncia um modo alternativo')
})

test('o backend não pode ser desligado em tempo de execução', () => {
  assert.equal(supabaseSource.includes('setSupabaseRuntimeEnabled'), false, 'não existe controlador que desligue a conexão remota')
  assert.match(supabaseSource, /export const supabaseEnabled = configuredSupabaseEnabled/)
})

test('nenhuma função do guia depende de conta aprovada', () => {
  assert.equal(guideSource.includes('Somente parceiros'), false, 'o guia não pode exibir função bloqueada por tipo de conta')
  assert.equal(guideSource.includes('partnerAccess'), false, 'o guia não recebe mais um sinalizador de parceiro')
  assert.equal(guideSource.includes('disabled={'), false, 'todo botão do guia abre a tela correspondente')
  assert.equal(guideSource.includes('A área administrativa interna'), false, 'o guia não menciona ferramentas internas')
  assert.equal(appSource.includes('partnerAccess={professionalAffiliate}'), false, 'o guia não é montado com restrição de parceiro')
})

test('o guia lista apenas funções navegáveis na mesma conta', () => {
  const expectedAreas = [
    'visao', 'agenda', 'alunos', 'avaliacoes', 'treinos', 'nutricao',
    'checkins', 'pagamentos', 'notificacoes', 'mensagens', 'aluno-app',
    'equipe', 'configuracoes', 'assinatura',
  ]
  for (const area of expectedAreas) {
    assert.ok(guideSource.includes(`view: '${area}'`), `o guia precisa explicar a função ${area}`)
    assert.ok(appSource.includes(`id: '${area}'`), `a navegação precisa expor a função ${area}`)
  }
  assert.ok(appSource.includes("id: 'guia'"), 'o guia precisa ser um item de navegação, não uma rota secreta')
  assert.ok(appSource.includes("activeView === 'guia'"), 'o guia precisa ser renderizado como tela')
  const unlockedViews = appSource.match(/const isProfessionalViewLocked = useCallback\(\(view\) => \(\s*!\[([^\]]+)\]\.includes\(view\)/)?.[1] ?? ''
  assert.match(unlockedViews, /(?:^|,\s*)'guia'(?:,|$)/, 'o guia não pode ficar bloqueado por assinatura')
})

test('a assinatura continua sendo tratada dentro do app', () => {
  assert.ok(appSource.includes("if (nativeIosApp) {"), 'o iOS deve continuar usando o painel nativo da App Store')
  assert.ok(appSource.includes('Restaurar compras'), 'a restauração de compras precisa continuar disponível')
  assert.ok(appSource.includes('Termos de uso') && guideSource.includes('Termos de uso'), 'termos e privacidade precisam estar acessíveis')
  // The public App Store rating prompt is unrelated to App Review detection.
  const sourceWithoutRatingNames = appSource.replace("from './appReview.js'", '').replace(/\bappReviewState\b/g, '')
  assert.doesNotMatch(sourceWithoutRatingNames, /reviewer|appReview/, 'o app não pode detectar o revisor')
})

test('rotas internas continuam fora do binário iOS', () => {
  assert.ok(
    appSource.includes('const salesPreview = __WEB_ADMIN__ && !isNativeIosApp()'),
    'a página de vendas não pode ser uma rota oculta do app iOS',
  )
  assert.ok(
    appSource.includes('masterAdmin && !isNativeIosApp()'),
    'o painel administrativo interno não deve ser acessível no app iOS',
  )
  assert.ok(
    appSource.includes('(!masterAdmin || isNativeIosApp())'),
    'uma URL antiga não pode abrir o admin dentro do app iOS',
  )
  assert.ok(
    appSource.includes('masterAdmin && !isNativeIosApp() &&'),
    'as telas administrativas não podem sequer renderizar no app iOS',
  )
})

test('o painel de assinatura tem um único caminho', () => {
  assert.equal(subscriptionSource.includes('demo'), false, 'o painel nativo não tem variação de demonstração')
  assert.ok(subscriptionSource.includes('getVerifiedIosSubscription('), 'a verificação da Apple continua obrigatória')
  assert.ok(subscriptionSource.includes('restoreIosPurchases('), 'a restauração continua disponível')
})

test('a área de comissões não faz parte do app iOS', () => {
  assert.match(
    appSource,
    /isNativeIosApp\(\)\s+\? item\.id !== 'comissoes'/,
    'o menu do app iOS não pode oferecer a área de comissões de parceiros',
  )
  assert.ok(
    appSource.includes("(!professionalAffiliate || isNativeIosApp()) && activeView === 'comissoes'"),
    'uma rota antiga não pode abrir a área de comissões no app iOS',
  )
  assert.ok(
    appSource.includes("__WEB_ADMIN__ && activeView === 'comissoes' && professionalAffiliate &&"),
    'a tela de comissões não pode renderizar no app iOS',
  )
  assert.ok(
    appSource.includes('!professionalAffiliate || isNativeIosApp() ? ('),
    'a tela de assinatura continua acessível no app iOS, inclusive para contas de parceiro',
  )
})
