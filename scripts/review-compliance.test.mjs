import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import {
  DEMO_COACH_USER,
  DEMO_SUBSCRIPTION,
  createDemoWorkspace,
  isDemoModeEnabled,
  setDemoModeEnabled,
} from '../src/demoWorkspace.js'

const appSource = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
const guideSource = readFileSync(new URL('../src/FeatureGuide.jsx', import.meta.url), 'utf8')
const supabaseSource = readFileSync(new URL('../src/supabaseApi.js', import.meta.url), 'utf8')

test('workspace de demonstração cobre todas as áreas do profissional', () => {
  const workspace = createDemoWorkspace()
  assert.ok(workspace.students.length >= 5, 'deve haver alunos suficientes para testar listas e filtros')
  assert.ok(workspace.workouts.length >= workspace.students.length, 'cada aluno deve ter treino prescrito')
  assert.ok(workspace.nutritionPlans.length >= 4, 'o módulo de nutrição precisa de planos reais de exemplo')
  assert.ok(workspace.checkins.filter((item) => item.state !== 'Recebido').length >= 3, 'a fila de check-ins precisa estar preenchida')
  assert.ok(workspace.messages.length >= 5, 'o chat precisa de conversas com mensagens')
  assert.ok(workspace.appointments.length >= 3, 'a agenda precisa de compromissos')
  assert.ok(workspace.invoices.some((item) => item.status === 'Pago'), 'o financeiro precisa de pagamentos')
  assert.ok(workspace.invoices.some((item) => item.status !== 'Pago'), 'o financeiro precisa de pendências')
  assert.ok(workspace.assessments.length >= 6, 'avaliações devem formar uma curva de evolução')
  assert.ok(workspace.anamneses.length >= 2, 'a anamnese precisa de exemplos')

  for (const student of workspace.students) {
    assert.ok(String(student.email).endsWith('@example.com'), 'todo contato de demonstração precisa ser fictício')
    assert.ok(workspace.workouts.some((workout) => workout.studentId === student.id), `${student.name} sem treino`)
  }

  for (const workout of workspace.workouts) {
    assert.ok(workout.days.length >= 1, 'todo treino precisa de pelo menos um dia')
    assert.ok(workout.days.every((day) => day.exercises.length >= 3), 'todo dia precisa de exercícios')
  }

  for (const plan of workspace.nutritionPlans) {
    assert.ok(plan.meals.length >= 4, 'todo plano precisa de refeições')
    assert.ok(plan.meals.every((meal) => meal.items.length >= 1), 'toda refeição precisa de alimentos')
  }
})

test('a demonstração é pública, fictícia e não depende de assinatura paga', () => {
  const workspace = createDemoWorkspace()
  assert.equal(DEMO_COACH_USER.email.endsWith('@example.com'), true)
  assert.equal(DEMO_SUBSCRIPTION.status, 'active')
  assert.equal(workspace.professionalAffiliate, false)
  assert.ok(appSource.includes('Explorar demonstração'), 'a entrada da demonstração precisa estar visível na tela de login')
  assert.ok(appSource.includes('onDemo={startDemoMode}'), 'a tela de login precisa entregar a ação da demonstração')
  assert.ok(appSource.includes('Modo demonstração'), 'a demonstração precisa ser identificada na interface')
  assert.ok(appSource.includes('startDemoMode'), 'deve existir um único fluxo público para abrir a demonstração')
  assert.ok(appSource.includes('setSupabaseRuntimeEnabled(false)'), 'a demonstração não pode enviar dados ao backend')
})

test('a assinatura continua sendo tratada dentro do app', () => {
  assert.ok(appSource.includes("if (nativeIosApp) {"), 'o iOS deve continuar usando o painel nativo da App Store')
  assert.ok(appSource.includes('Restaurar compras'), 'a restauração de compras precisa continuar disponível')
  assert.ok(appSource.includes('Termos de uso') && guideSource.includes('Termos de uso'), 'termos e privacidade precisam estar acessíveis')
  assert.ok(!appSource.includes('reviewer') && !appSource.includes('appReview'), 'o app não pode detectar o revisor')
})

test('rotas internas não vazam para a experiência do cliente no iOS', () => {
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

test('o guia lista todas as funções visíveis do produto', () => {
  const expectedAreas = [
    'visao', 'agenda', 'alunos', 'avaliacoes', 'treinos', 'nutricao',
    'checkins', 'pagamentos', 'notificacoes', 'mensagens', 'aluno-app',
    'equipe', 'comissoes', 'configuracoes', 'assinatura',
  ]
  for (const area of expectedAreas) {
    assert.ok(guideSource.includes(`view: '${area}'`), `o guia precisa explicar a função ${area}`)
    assert.ok(appSource.includes(`id: '${area}'`), `a navegação precisa expor a função ${area}`)
  }
  assert.ok(appSource.includes("id: 'guia'"), 'o guia precisa ser um item de navegação, não uma rota secreta')
  assert.ok(appSource.includes("activeView === 'guia'"), 'o guia precisa ser renderizado como tela')
  assert.ok(appSource.includes("'guia'].includes(view)"), 'o guia não pode ficar bloqueado por assinatura')
  assert.ok(appSource.includes('partnerAccess={professionalAffiliate}'), 'o guia precisa saber quem é parceiro aprovado')
  assert.ok(guideSource.includes('Somente parceiros'), 'função exclusiva de parceiro precisa aparecer declarada, sem botão morto')
  assert.ok(guideSource.includes("useState(!partnerAccess)"), 'a demonstração não deve exibir atalho para área que ela não abre')
})

test('o modo demonstração pode ser restaurado e encerrado', () => {
  const previousWindow = globalThis.window
  const store = new Map()
  globalThis.window = {
    sessionStorage: {
      getItem: (key) => store.get(key) ?? null,
      setItem: (key, value) => store.set(key, String(value)),
      removeItem: (key) => store.delete(key),
    },
    localStorage: {
      getItem: (key) => store.get(key) ?? null,
      setItem: (key, value) => store.set(key, String(value)),
      removeItem: (key) => store.delete(key),
    },
  }
  try {
    store.set('fitcoach-ai-pro-v2', 'real-account')
    assert.equal(isDemoModeEnabled(), false)
    setDemoModeEnabled(true)
    assert.equal(isDemoModeEnabled(), true)
    setDemoModeEnabled(false)
    assert.equal(isDemoModeEnabled(), false)
    assert.equal(store.get('fitcoach-ai-pro-v2'), 'real-account')
  } finally {
    globalThis.window = previousWindow
  }
})

test('o backend pode ser desligado em tempo de execução para a demonstração', () => {
  assert.ok(supabaseSource.includes('export let supabaseEnabled'), 'o binding precisa ser atualizável em tempo de execução')
  assert.ok(supabaseSource.includes('export function setSupabaseRuntimeEnabled'), 'deve existir um controlador explícito')
  assert.ok(supabaseSource.includes('Boolean(enabled) && configuredSupabaseEnabled'), 'a configuração não pode ser ligada quando não existe backend')
})

test('demonstracao isola armazenamento, encerra listeners e bloqueia transporte remoto', () => {
  assert.match(appSource, /isDemoModeEnabled\(\) \? window\.sessionStorage : window\.localStorage/)
  assert.match(appSource, /const STORAGE_KEY = isDemoModeEnabled\(\) \? DEMO_STORAGE_KEY/)
  const transitions = appSource.slice(appSource.indexOf('  function startDemoMode()'), appSource.indexOf('  const selectedStudent = useMemo'))
  assert.doesNotMatch(transitions, /removeLocalStorage\(|setData\(/)
  assert.equal((transitions.match(/window\.location\.reload\(\)/g) || []).length, 2)
  assert.match(supabaseSource, /async function fetchWithTimeout\(url, options = \{\}\) \{\s+if \(!supabaseEnabled\) throw/)
  assert.match(appSource, /activeView === 'assinatura' && !demoMode/)
  assert.match(appSource, /<NativeIosSubscriptionPanel demoMode accountId=""/)
})
