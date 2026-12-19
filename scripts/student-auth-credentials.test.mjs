import assert from 'node:assert/strict'
import { access, readFile } from 'node:fs/promises'
import test from 'node:test'
import vm from 'node:vm'
import { transformWithEsbuild } from 'vite'

const helperUrl = new URL('../supabase/functions/student-credentials/credentialPolicy.mjs', import.meta.url)
const functionUrl = new URL('../supabase/functions/student-credentials/index.ts', import.meta.url)

let helperExists = true
try {
  await access(helperUrl)
} catch {
  helperExists = false
}

test('credential policy module exists', () => {
  assert.equal(helperExists, true)
})

if (helperExists) {
  const {
    buildTemporaryPassword,
    canRegenerateTemporaryPassword,
    normalizeCredentialEmail,
  } = await import(helperUrl)

  test('normalizes a valid client email and rejects invalid input', () => {
    assert.equal(normalizeCredentialEmail('  Aluno@Example.COM '), 'aluno@example.com')
    assert.throws(() => normalizeCredentialEmail('sem-email'), /e-mail válido/i)
  })

  test('builds a readable strong temporary password from secure bytes', () => {
    const password = buildTemporaryPassword(Uint8Array.from({ length: 32 }, (_, index) => index))
    assert.ok(password.length >= 14)
    assert.match(password, /[A-Z]/)
    assert.match(password, /[a-z]/)
    assert.match(password, /[0-9]/)
    assert.match(password, /[^A-Za-z0-9]/)
    assert.doesNotMatch(password, /[0OIl1]/)
  })

  test('allows credential regeneration only before personal password setup', () => {
    assert.equal(canRegenerateTemporaryPassword({ auth_user_id: 'user-id', must_change_password: true }), true)
    assert.equal(canRegenerateTemporaryPassword({ auth_user_id: 'user-id', must_change_password: false }), false)
    assert.equal(canRegenerateTemporaryPassword({ auth_user_id: null, must_change_password: false }), false)
  })
}

test('edge function enforces owner lookup, authenticated user and compensation cleanup', async () => {
  const source = await readFile(functionUrl, 'utf8').catch(() => '')

  assert.match(source, /admin\.auth\.getUser\(token\)/)
  assert.match(source, /\.eq\('coach_id',\s*caller\.id\)/)
  assert.match(source, /\.eq\('id',\s*studentId\)/)
  assert.match(source, /admin\.auth\.admin\.createUser/)
  assert.match(source, /admin\.auth\.admin\.updateUserById/)
  assert.match(source, /admin\.auth\.admin\.deleteUser/)
  assert.match(source, /account_type:\s*'student'/)
  assert.match(source, /temporaryPassword/)
  assert.match(source, /if \(password && password\.length < 8\)/)
  assert.match(source, /if \(password\) \{[\s\S]*admin\.auth\.admin\.updateUserById/)
  assert.match(source, /\.update\(\{ must_change_password: false \}\)/)
  assert.doesNotMatch(source, /console\.log\([^\n]*(password|token)/i)
})

test('frontend adapters use authenticated contracts without persisting credentials', async () => {
  const source = await readFile(new URL('../src/supabaseApi.js', import.meta.url), 'utf8')
  const firstPasswordFlow = await readFile(new URL('../src/studentFirstPassword.js', import.meta.url), 'utf8')

  assert.match(source, /export async function generateRemoteStudentCredentials\(studentId\)/)
  assert.match(source, /if \(!isUuid\(studentId\)\)/)
  assert.match(source, /functionRequest\('student-credentials',\s*\{\s*action:\s*'generate',\s*studentId\s*\}\)/s)
  assert.match(source, /export async function loadRemoteCurrentStudentAccess\(\)/)
  assert.match(source, /rpcRequest\('get_current_student_access',\s*\{\}\)/)
  assert.match(source, /inviteCode:\s*row\.invite_code/)
  assert.match(source, /professionalType:\s*row\.professional_type/)
  assert.match(source, /export async function completeRemoteStudentFirstPassword\(password,\s*currentEmail\s*=\s*''\)/)
  assert.match(source, /establishStudentPersonalPassword/)
  assert.match(source, /updatePasswordWithAccessToken\(sessionToken,\s*nextPassword\)/)
  assert.match(firstPasswordFlow, /getNewPasswordError\(nextPassword\)/)
  assert.match(source, /action:\s*'complete-first-password'/)
  assert.doesNotMatch(source, /localStorage[^\n]*(temporaryPassword|password)/i)
})

test('student row maps authentication state without password fields', async () => {
  const source = await readFile(new URL('../src/supabaseApi.js', import.meta.url), 'utf8')
  assert.match(source, /authUserId:\s*row\.auth_user_id/)
  assert.match(source, /mustChangePassword:\s*row\.must_change_password/)
  assert.match(source, /credentialsGeneratedAt:\s*row\.credentials_generated_at/)
  assert.doesNotMatch(source, /temporaryPassword:\s*row\./)
})

test('professional can generate and share one-time login credentials', async () => {
  const source = await readFile(new URL('../src/App.jsx', import.meta.url), 'utf8')
  assert.match(source, /generateRemoteStudentCredentials/)
  assert.match(source, /Gerar acesso/)
  assert.match(source, /Copiar acesso/)
  assert.match(source, /wa\.me\/\?text=/)
  assert.match(source, /Enviar pelo WhatsApp/)
  assert.match(source, /Enviar por e-mail/)
  assert.match(source, /await sendRemoteStudentAccessEmail\(studentId\)/)
  assert.match(source, /setGeneratedCredentials\(null\)/)
  assert.match(source, /selectedStudent\?\.email/)
  assert.match(source, /mustChangePassword/)
  assert.doesNotMatch(source, /localStorage\.setItem\([^\n]*(temporaryPassword|generatedCredentials)/i)
})

test('first access sends through Auth to the linked recipient only, without sharing the temporary password', async () => {
  const source = await readFile(functionUrl, 'utf8')
  const { code } = await transformWithEsbuild(source, 'student-credentials.ts', { format: 'cjs' })
  const studentId = '11111111-1111-4111-8111-111111111111'
  const recoveryCalls = []
  const student = { email: 'aluna@example.com', auth_user_id: 'student-auth', must_change_password: true }
  const linkedAccount = { email: student.email, app_metadata: { account_type: 'student' } }
  let callerId = 'coach-owner'
  let mailError
  let handler
  const env = { SUPABASE_URL: 'https://example.test', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'service' }
  const admin = {
    auth: {
      getUser: async () => ({ data: { user: { id: callerId } } }),
      admin: { getUserById: async () => ({ data: { user: linkedAccount } }) },
    },
    from: (table) => {
      assert.equal(table, 'students')
      const filters = {}
      const query = {
        select: () => query,
        eq: (key, value) => { filters[key] = value; return query },
        maybeSingle: async () => ({
          data: filters.coach_id === 'coach-owner' && filters.id === studentId ? student : null,
        }),
      }
      return query
    },
  }
  vm.runInNewContext(code, {
    Deno: { env: { get: (name) => env[name] }, serve: (fn) => { handler = fn } },
    URL, Response,
    require: (name) => name === './credentialPolicy.mjs' ? {} : {
      createClient: (url, key) => {
        assert.equal(url, env.SUPABASE_URL)
        if (key === 'service') return admin
        assert.equal(key, 'anon')
        return { auth: { resetPasswordForEmail: async (email, { redirectTo }) => {
          recoveryCalls.push({ email, redirectTo })
          return { error: mailError }
        } } }
      },
    },
  })
  const invoke = (authorization = 'Bearer test') => handler(new Request('https://example.test', {
    method: 'POST',
    headers: { authorization, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'send-access-email', studentId, email: 'outra@example.com', password: 'ignored' }),
  }))
  assert.equal((await invoke('')).status, 401)
  callerId = 'coach-other'
  assert.equal((await invoke()).status, 404)
  callerId = 'coach-owner'
  student.must_change_password = false
  assert.equal((await invoke()).status, 409)
  student.must_change_password = true
  linkedAccount.email = 'desatualizado@example.com'
  assert.equal((await invoke()).status, 409)
  assert.equal(recoveryCalls.length, 0)
  linkedAccount.email = student.email

  const accepted = await invoke()
  assert.equal(accepted.status, 200)
  assert.deepEqual(await accepted.json(), { sent: true })
  assert.deepEqual(recoveryCalls, [{
    email: student.email,
    redirectTo: 'https://app.coachfitpro.com.br/login?mode=recovery',
  }])

  mailError = { status: 429 }
  assert.equal((await invoke()).status, 429)
  mailError = { status: 500 }
  assert.equal((await invoke()).status, 502)
})

test('email follows the existing setup link and includes the iPhone download', async () => {
  const template = await readFile(new URL('../supabase/templates/password-recovery.html', import.meta.url), 'utf8')
  const config = await readFile(new URL('../supabase/config.toml', import.meta.url), 'utf8')
  const icon = await readFile(new URL('../public/assets/coach-fit-app-icon.png', import.meta.url))
  assert.match(template, /<img src="https:\/\/app\.coachfitpro\.com\.br\/assets\/coach-fit-app-icon\.png" width="52" height="52"/)
  assert.equal(icon.toString('ascii', 1, 4), 'PNG')
  assert.match(template, /href="\{\{ \.ConfirmationURL \}\}"/)
  assert.match(template, /\{\{ \.Email \}\}/)
  assert.match(template, /https:\/\/apps\.apple\.com\/br\/app\/coach-fit-pro\/id6827708756/)
  assert.doesNotMatch(template, /temporaryPassword|\{\{ \.Token \}\}/)
  assert.match(config, /\[auth\.email\.template\.recovery\][^\[]+password-recovery\.html/)
})

test('credential sharing copy adapts to student and patient', async () => {
  const source = await readFile(new URL('../src/App.jsx', import.meta.url), 'utf8')
  assert.match(source, /nutritionist \? 'paciente' : 'aluno'/)
  assert.match(source, /Senha temporária/)
  assert.match(source, /'```' \+ generatedCredentials\.temporaryPassword \+ '```'/)
  assert.match(source, /troque sua senha/i)
  assert.match(source, /professionalAffiliate/)
  assert.match(source, /R\$ 25 por mês/)
  assert.doesNotMatch(source, /não participa do programa de afiliados/i)
})

test('generated access always points to the official application domain', async () => {
  const source = await readFile(new URL('../src/App.jsx', import.meta.url), 'utf8')
  assert.match(source, /https:\/\/app\.coachfitpro\.com\.br\/login\?mode=signin/)
  assert.doesNotMatch(source, /window\.location\.origin\}\/login\?mode=signin/)
})

test('credential modal keeps readable values and offers direct password copy', async () => {
  const source = await readFile(new URL('../src/App.jsx', import.meta.url), 'utf8')
  const styles = await readFile(new URL('../src/index.css', import.meta.url), 'utf8')
  assert.match(source, /credential-access-modal/)
  assert.match(source, /copyTemporaryPassword/)
  assert.match(source, />Copiar senha</)
  assert.match(styles, /\.credential-access-modal \.credential-access-value[\s\S]*color:\s*#fafafa\s*!important/)
})

test('professional screen exposes one access generator and never creates checkout links', async () => {
  const app = await readFile(new URL('../src/App.jsx', import.meta.url), 'utf8')
  const studentsStart = app.indexOf('function Students(')
  const studentsEnd = app.indexOf('\nfunction StudentRankingPanel', studentsStart)
  const studentsScreen = app.slice(studentsStart, studentsEnd)

  assert.match(studentsScreen, /Gerar acesso/)
  assert.match(studentsScreen, /Link do aplicativo/)
  assert.doesNotMatch(studentsScreen, /Pagamento automático pela Cartpanda/)
  assert.doesNotMatch(studentsScreen, /Gerar link de pagamento/)
  assert.doesNotMatch(studentsScreen, /Copiar link de acesso/)
  assert.doesNotMatch(studentsScreen, /onCreateStudentCheckout/)
  assert.doesNotMatch(studentsScreen, /onGenerateInvite/)
})

test('student registration normalizes and validates the required email', async () => {
  const app = await readFile(new URL('../src/App.jsx', import.meta.url), 'utf8')
  const formStart = app.indexOf('function StudentForm(')
  const formEnd = app.indexOf('\nfunction StudentSnapshot', formStart)
  const formScreen = app.slice(formStart, formEnd)

  assert.match(formScreen, /form\.get\('email'\).*trim\(\).*toLowerCase\(\)/)
  assert.match(formScreen, /Informe um e-mail válido/)
  assert.match(formScreen, /email,/)
})

test('linked authentication email cannot drift from the student profile', async () => {
  const app = await readFile(new URL('../src/App.jsx', import.meta.url), 'utf8')
  const formStart = app.indexOf('function StudentForm(')
  const formEnd = app.indexOf('\nfunction StudentSnapshot', formStart)
  const formScreen = app.slice(formStart, formEnd)

  assert.match(formScreen, /E-mail vinculado ao acesso/)
  assert.match(formScreen, /readOnly=\{Boolean\(student\.authUserId\)\}/)
  assert.match(formScreen, /este e-mail não pode ser alterado pelo cadastro/i)
})

test('credential modal stays in the professional students screen', async () => {
  const app = await readFile(new URL('../src/App.jsx', import.meta.url), 'utf8')
  const studentsStart = app.indexOf('function Students(')
  const studentsEnd = app.indexOf('\nfunction StudentRankingPanel', studentsStart)
  const workoutStart = app.indexOf('export function StudentWorkoutExecution')
  const workoutEnd = app.indexOf('\nfunction WorkoutTimerPanel', workoutStart)
  const studentsScreen = app.slice(studentsStart, studentsEnd)
  const workoutScreen = app.slice(workoutStart, workoutEnd > workoutStart ? workoutEnd : undefined)

  assert.match(studentsScreen, /generatedCredentials \? createPortal\(/)
  assert.doesNotMatch(studentsScreen, /if \(studentAuthSession\)/)
  assert.doesNotMatch(workoutScreen, /generatedCredentials/)
})

test('authenticated student login routes before professional workspace hydration', async () => {
  const app = await readFile(new URL('../src/App.jsx', import.meta.url), 'utf8')
  const api = await readFile(new URL('../src/supabaseApi.js', import.meta.url), 'utf8')
  assert.match(api, /accountType:\s*appMetadata\.account_type/)
  assert.match(app, /loadRemoteCurrentStudentAccess/)
  assert.match(app, /data\.session\?\.user\?\.accountType === 'student'/)
  assert.match(app, /if \(studentBootstrap\)/)
  assert.match(app, /studentBootstrap\.mustChangePassword/)
  assert.match(app, /loadRemoteStudentByInvite\(studentBootstrap\.inviteCode\)/)
  assert.match(app, /if \(data\.session\?\.user\?\.accountType === 'student'\) return/)
})

test('first student login requires matching personal password before portal', async () => {
  const app = await readFile(new URL('../src/App.jsx', import.meta.url), 'utf8')
  assert.match(app, /function StudentFirstPasswordScreen/)
  assert.match(app, /completeRemoteStudentFirstPassword/)
  assert.match(app, /validateNewPasswordConfirmation\(password, confirmation\)/)
  assert.match(app, /Criar minha senha/)
  assert.match(app, /setStudentFirstAccess\(null\)/)
  assert.match(app, /if \(studentAuthSession && !studentAccess\)/)
})

test('authenticated student keeps existing server-side payment lock and clears session on exit', async () => {
  const app = await readFile(new URL('../src/App.jsx', import.meta.url), 'utf8')
  assert.match(app, /resolveStudentPaymentLockState/)
  assert.match(app, /financialAccessOpen/)
  assert.match(app, /if \(studentAuthSession\) \{\s*logout\(\)/s)
  assert.match(app, /setStudentFirstAccess\(null\)/)
})
