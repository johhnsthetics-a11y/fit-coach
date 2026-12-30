import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

const db = new PGlite()
const owner = '00000000-0000-0000-0000-000000000001'
const other = '00000000-0000-0000-0000-000000000002'
const tables = ['students', 'workouts', 'workout_logs', 'workout_sessions', 'nutrition_plans', 'assessments']
try {
  await db.exec(`
    create role authenticated;
    create schema auth;
    grant usage on schema auth to authenticated;
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create table public.community_posts(author_id uuid);
    create table public.community_comments(author_id uuid);
  `)
  for (const table of tables) {
    await db.exec(`
      create table public.${table}(id integer primary key, coach_id uuid, workout_id integer);
      alter table public.${table} enable row level security;
      grant select, insert, update, delete on public.${table} to authenticated;
      create policy own on public.${table} for all to authenticated
        using (coach_id = auth.uid()) with check (coach_id = auth.uid());
      insert into public.${table} values (1, '${owner}', 1), (2, '${other}', 2);
    `)
  }
  await db.exec(`create policy complex on public.students for select to authenticated
    using (id = 99 and coach_id = auth.uid());`)
  for (const [command, clause] of [['select', 'using (coach_id = auth.uid())'],
    ['insert', 'with check (coach_id = auth.uid())'], ['update', 'using (coach_id = auth.uid()) with check (coach_id = auth.uid())'],
    ['delete', 'using (coach_id = auth.uid())']]) {
    for (const suffix of ['', '_guard']) {
      const mode = suffix && command !== 'select' ? 'as restrictive' : 'as permissive'
      await db.exec(`create policy coach_students_${command}${suffix}
        on public.students ${mode} for ${command} to authenticated ${clause}`)
    }
  }
  async function behavior(user) {
    const results = []
    for (const table of tables) {
      for (const statement of [
        `select id from public.${table} order by id`,
        `insert into public.${table} values (3, '${user}', 3) returning id`,
        `insert into public.${table} values (3, '${user === owner ? other : owner}', 3) returning id`,
        `update public.${table} set workout_id=9 where id in (1,2) returning id`,
        `delete from public.${table} where id in (1,2) returning id`,
      ]) {
        await db.exec('begin; set local role authenticated')
        await db.query("select set_config('request.jwt.claim.sub', $1, true)", [user])
        try { results.push((await db.query(statement)).rows) }
        catch (error) { results.push({ code: error.code }) }
        await db.exec('rollback')
      }
    }
    return results
  }
  const before = [await behavior(owner), await behavior(other)]
  const migration = await readFile(new URL('../SUPABASE/migrations/20270106140000_scoped_rls_performance.sql', import.meta.url), 'utf8')
  await db.exec(migration)
  assert.deepEqual(await behavior(owner), before[0])
  assert.deepEqual(await behavior(other), before[1])
  await db.exec(await readFile(new URL('../SUPABASE/migrations/20270106150000_deduplicate_identical_student_policies.sql', import.meta.url), 'utf8'))
  assert.deepEqual(await behavior(owner), before[0])
  assert.deepEqual(await behavior(other), before[1])
  const policies = (await db.query("select policyname, qual from pg_policies where tablename='students' order by policyname")).rows
  assert.match(policies.find(p => p.policyname === 'own').qual, /SELECT auth.uid/)
  assert.doesNotMatch(policies.find(p => p.policyname === 'complex').qual, /SELECT auth.uid/)
  assert.equal(policies.some(p => p.policyname === 'coach_students_select_guard'), false)
  assert.equal(policies.some(p => p.policyname === 'coach_students_update_guard'), true)
  console.log('PASS scoped RLS: owner isolation and writes unchanged')
} finally { await db.close() }
