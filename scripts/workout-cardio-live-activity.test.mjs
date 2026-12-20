import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { getCardioModeByName, isCardioExercise, normalizeCardioExercise } from '../src/workoutCardio.js'

const root = new URL('../', import.meta.url)
const readSource = (path) => readFile(new URL(path, root), 'utf8')

test('cardio e reconhecido pelo nome quando o treino nao traz a marca de cardio', () => {
  assert.equal(isCardioExercise({ name: 'Caminhada' }), true)
  assert.equal(isCardioExercise({ name: 'Caminhada na esteira' }), true)
  assert.equal(isCardioExercise({ name: 'Caminhada na esteira', exerciseType: 'strength', sets: '3' }), true)
  assert.equal(isCardioExercise({ name: 'Esteira' }), true)
  assert.equal(isCardioExercise({ name: 'Bicicleta ergométrica' }), true)
  assert.equal(isCardioExercise({ name: 'Elíptico' }), true)
  assert.equal(isCardioExercise({ name: 'Caminhada', group: 'Cardiovascular' }), true)
})

test('musculacao comum continua sendo musculacao', () => {
  assert.equal(isCardioExercise({ name: 'Agachamento livre', exerciseType: 'strength', sets: '3' }), false)
  assert.equal(isCardioExercise({ name: 'Supino reto' }), false)
  assert.equal(isCardioExercise({ name: 'Rosca direta' }), false)
  assert.equal(isCardioExercise({ name: 'Caminhada do fazendeiro' }), false)
  assert.equal(isCardioExercise({ name: 'Caminhada lateral com miniband' }), false)
  assert.equal(isCardioExercise({ name: 'Remo' }), false)
})

test('modo de cardio e deduzido pelo nome', () => {
  assert.equal(getCardioModeByName('Caminhada'), 'walking')
  assert.equal(getCardioModeByName('Caminhada na esteira'), 'walking')
  assert.equal(getCardioModeByName('Esteira'), 'treadmill')
  assert.equal(getCardioModeByName('Bicicleta ergométrica'), 'bike')
  assert.equal(getCardioModeByName('  ELÍPTICO   intervalado'), 'elliptical')
  assert.equal(getCardioModeByName('Caminhada na esteira (20 min)'), 'walking')
  assert.equal(normalizeCardioExercise({ name: 'Bicicleta ergométrica' }).cardioMode, 'bike')
  assert.equal(getCardioModeByName('Supino reto'), '')
})

test('ao salvar o treino, cardio ganha exerciseType e cardioMode no meta', async () => {
  const app = await readSource('src/App.jsx')
  assert.match(app, /getCardioModeByName\(safeExercise\.name\)/)
  assert.match(app, /normalizeCardioExercise\(\{ \.\.\.safeExercise, exerciseType: 'cardio', cardioMode: detectedCardioMode \}\)/)
})

test('app sincroniza a Live Activity do cardio ao iniciar, pausar e finalizar', async () => {
  const app = await readSource('src/App.jsx')
  assert.match(app, /syncNativeCardioActivity\('start'/)
  assert.match(app, /syncNativeCardioActivity\('pause'/)
  assert.match(app, /syncNativeCardioActivity\('end'/)
  const bridge = await readSource('src/nativeWorkoutRest.js')
  assert.match(bridge, /syncNativeWorkoutCardio\(options\) \{\s*return NativeWorkoutRest\.syncCardio\(options\)/)
})

test('iOS expoe syncCardio e a Live Activity mostra o tempo decorrido', async () => {
  const plugin = await readSource('ios/App/App/WorkoutRestActivityPlugin.swift')
  assert.match(plugin, /name: "syncCardio"/)
  assert.match(plugin, /public func syncCardio\(/)
  const attributes = await readSource('ios/App/App/WorkoutRestActivityAttributes.swift')
  assert.match(attributes, /public let isCardio: Bool/)
  assert.match(attributes, /decodeIfPresent\(Bool\.self, forKey: \.isCardio\)/)
  const widget = await readSource('ios/App/CoachFitRestActivityExtension/WorkoutRestLiveActivity.swift')
  assert.match(widget, /countsDown: false/)
  assert.match(widget, /if context\.state\.isCardio/)
})

test('servidor valida cardio pelo nome em treinos antigos', async () => {
  const sql = await readSource('supabase/migrations/20261217134809_fix_workout_cardio_name_detection.sql')
  assert.match(sql, /create or replace function public\.validate_workout_execution/)
  assert.match(sql, /'caminhada na esteira'/)
  assert.match(sql, /v_name ~ '\^\(esteira\|corrida na esteira\|caminhada na esteira\|/)
  assert.match(sql, /Finalize a atividade cardiovascular antes de concluir\./)
  assert.match(sql, /revoke all on function public\.validate_workout_execution/)
})

test('build 69 nos marcadores', async () => {
  const app = await readSource('src/App.jsx')
  assert.match(app, /coach-fit-pro-workout-experience-build69-20261219/)
  const project = await readSource('ios/App/App.xcodeproj/project.pbxproj')
  assert.equal([...project.matchAll(/CURRENT_PROJECT_VERSION = (\d+);/g)].every((m) => m[1] === '69'), true)
  const workflow = await readSource('.github/workflows/coachfit-ios-testflight.yml')
  assert.match(workflow, /IOS_BUILD >= 69/)
})
