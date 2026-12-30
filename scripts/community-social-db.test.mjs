import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

const db = new PGlite()
const ids = [1, 2, 3, 4, 5, 6].map(n => `00000000-0000-0000-0000-00000000000${n}`)
const [coach, student, outsider, studentId, otherId, workout] = ids
try {
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to authenticated, anon;
    create table public.students(id uuid primary key, coach_id uuid, auth_user_id uuid, name text, avatar_path text, water_goal_ml integer default 500);
    grant select on public.students to authenticated;
    create table public.coach_settings(coach_id uuid primary key, profile_avatar_path text);
    create table public.users(id uuid primary key, name text);
    create table public.workout_logs(id uuid primary key default gen_random_uuid(), student_id uuid, workout_id uuid, title text, notes text, completed_at timestamptz);
    create table public.nutrition_questionnaire_assignments(student_id uuid, status text, completed_at timestamptz, question_snapshot jsonb);
    create schema storage;
    create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text, name text);
    alter table storage.objects enable row level security;
    grant usage on schema storage to authenticated;
    grant select, insert, delete on storage.objects to authenticated;
    create function storage.foldername(name text) returns text[] language sql immutable as
      $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1)-1] $$;
    create publication supabase_realtime;
    insert into auth.users values ('${coach}'), ('${student}'), ('${outsider}');
    insert into public.students(id,coach_id,auth_user_id,name,avatar_path) values ('${studentId}', '${coach}', '${student}', 'Ana', null),
      ('${otherId}', '${outsider}', null, 'Outro', null);
  `)
  for (const file of ['20261223183000_private_professional_community.sql', '20261229120000_community_branding.sql', '20261229150000_community_social_redesign.sql', '20261229160000_community_comment_deletion_safety.sql', '20261229170000_student_activity_gamification.sql', '20261229180000_scope_activity_ranking_queries.sql', '20261230120000_community_collaborations.sql', '20270106120000_community_reply_inbox.sql', '20270106130000_community_inbox_hardening.sql']) {
    await db.exec(await readFile(new URL('../SUPABASE/migrations/' + file, import.meta.url), 'utf8'))
  }
  assert.equal((await db.query("select has_function_privilege('anon', 'public.community_reply_notifications(uuid)', 'execute') as allowed")).rows[0].allowed, false)
  assert.equal((await db.query("select has_function_privilege('anon', 'public.community_reply_preference(boolean)', 'execute') as allowed")).rows[0].allowed, false)
  async function actor(id) {
    await db.exec('reset role')
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id])
    await db.exec('set role authenticated')
  }
  await actor(coach)
  const community = (await db.query("insert into public.professional_communities(name) values ('Equipe') returning id")).rows[0].id
  await db.query('insert into public.community_members(community_id,student_id) values ($1,$2)', [community, studentId])
  await assert.rejects(db.query('insert into public.community_posts(community_id,body,mentioned_user_ids) values ($1,$2,$3)',
    [community, 'Menção inválida', [outsider]]))
  const tagged = (await db.query('insert into public.community_posts(community_id,body,mentioned_user_ids) values ($1,$2,$3) returning id',
    [community, '@Ana', [student]])).rows[0].id
  await assert.rejects(db.query('insert into public.community_comments(post_id,body,mentioned_user_ids) values ($1,$2,$3)',
    [tagged, 'Menção inválida', [outsider]]))
  const collab = (await db.query('select public.community_publish_collab($1,$2,$3,$4) as id',
    [community, 'Foto da turma', community + '/' + coach + '/photo.jpg', [student]])).rows[0].id
  await assert.rejects(db.query('select public.community_collab_respond($1,true)', [collab]))
  await actor(student)
  assert.equal((await db.query('select * from public.community_collab_inbox($1)', [community])).rows.length, 1)
  await db.query('select public.community_collab_respond($1,true)', [collab])
  assert.equal((await db.query('select status from public.community_collaborators where post_id=$1', [collab])).rows[0].status, 'accepted')
  await assert.rejects(db.query('select public.community_collab_respond($1,true)', [collab]))
  await actor(outsider)
  await assert.rejects(db.query('select public.community_publish_collab($1,$2,$3,$4)',
    [community, 'Inválido', community + '/' + outsider + '/photo.jpg', [student]]))
  await actor(coach)
  await db.exec('reset role')
  await db.query("insert into public.workout_logs(student_id,workout_id,title,completed_at) select $1,null,'Treino ' || n,now() - n * interval '1 minute' from generate_series(1,3) n", [studentId])
  await db.query("insert into public.nutrition_questionnaire_assignments values ($1,'Respondido',now(),'{\"questionnaireType\":\"nutrition\"}')", [studentId])
  await actor(coach)
  const initialRank = (await db.query('select public.community_social_ranking($1) as r', [community])).rows[0].r
  assert.equal(initialRank[0].xp, 420)
  assert.equal(initialRank[0].weekXp, 420)
  await actor(student)
  const water = async (action, amount = null, request = null) => (await db.query('select public.student_water_state($1,$2,$3,$4) as r', [studentId, action, amount, request])).rows[0].r
  assert.equal((await water('get')).totalMl, 0)
  await water('add', 250, '10000000-0000-0000-0000-000000000001')
  assert.equal((await water('add', 250, '10000000-0000-0000-0000-000000000001')).totalMl, 250)
  assert.equal((await water('add', 250, '10000000-0000-0000-0000-000000000002')).awarded, true)
  assert.equal((await water('undo')).awarded, false)
  assert.equal((await water('add', 250, '10000000-0000-0000-0000-000000000003')).awarded, true)
  assert.equal((await db.query('select public.student_activity_summary($1) as r', [studentId])).rows[0].r.filter(e => e.kind === 'water').length, 1)
  await assert.rejects(db.query('select public.student_water_state($1)', [otherId]))
  await db.query("insert into public.community_posts(community_id,body) values ($1,'Treino concluído hoje com sucesso')", [community])
  await db.query("insert into public.community_posts(community_id,body) values ($1,'Outra publicação de teste diferente')", [community])
  const awards = (await db.query('select public.student_activity_summary($1) as r', [studentId])).rows[0].r
  assert.equal(awards.filter(e => e.kind === 'community_post').length, 1)
  assert.equal((await db.query('select public.community_social_ranking($1) as r', [community])).rows[0].r[0].xp, 445)
  await assert.rejects(db.query('select public.student_activity_summary($1)', [otherId]))
  await actor(coach)
  const coachPost = (await db.query("insert into public.community_posts(community_id,body) values ($1,'Como foi o treino da turma?') returning id", [community])).rows[0].id
  await actor(student)
  for (const body of ['Gostei bastante do treino', 'Gostei bastante do treino', 'Consegui terminar as series', 'Mais um comentario longo']) {
    await db.query('insert into public.community_comments(post_id,body) values ($1,$2)', [coachPost, body])
  }
  const afterComments = (await db.query('select public.student_activity_summary($1) as r', [studentId])).rows[0].r
  assert.equal(afterComments.filter(e => e.kind === 'community_comment').length, 2)
  assert.equal((await db.query('select * from public.community_reply_notifications($1)', [community])).rows.length, 0)
  await actor(coach)
  assert.equal((await db.query('select * from public.community_reply_notifications($1)', [community])).rows.length, 4)
  await db.query('select public.community_read_reply_notifications($1)', [community])
  assert.ok((await db.query('select * from public.community_reply_notifications($1)', [community])).rows.every(r => r.read_at))
  assert.equal((await db.query('select public.community_reply_preference(false) as enabled')).rows[0].enabled, false)
  await actor(student)
  await db.query("insert into public.community_comments(post_id,body) values ($1,'Resposta sem aviso')", [coachPost])
  await actor(coach)
  assert.equal((await db.query('select * from public.community_reply_notifications($1)', [community])).rows.length, 4)
  await actor(outsider)
  await assert.rejects(db.query('select * from public.community_reply_notifications($1)', [community]))
  await actor(student)
  assert.equal((await water('reset')).awarded, false)
  assert.equal((await water('import', 500)).totalMl, 0)
  await actor(coach)
  assert.ok((await db.query('select public.professional_activity_summaries() as r')).rows[0].r[studentId])
  await actor(student)
  const post = (await db.query("insert into public.community_posts(community_id,body) values ($1,'Olá') returning id", [community])).rows[0].id
  const comment = (await db.query("insert into public.community_comments(post_id,body) values ($1,'Oi') returning id", [post])).rows[0].id
  await db.query("insert into public.community_comments(post_id,parent_id,body) values ($1,$2,'Resposta')", [post, comment])
  await db.query('insert into public.community_comment_likes(comment_id) values ($1)', [comment])
  await assert.rejects(db.query("select public.community_moderate_post($1,'hide')", [post]))
  await actor(coach)
  const reply = (await db.query("insert into public.community_comments(post_id,parent_id,body) values ($1,$2,'Resposta do treinador') returning id", [post, comment])).rows[0].id
  assert.equal((await db.query('delete from public.community_comments where id=$1 returning id', [comment])).rows.length, 0)
  await actor(student)
  await db.query('delete from public.community_comments where id=$1', [comment])
  const retained = (await db.query('select parent_id from public.community_comments where id=$1', [reply])).rows
  assert.equal(retained.length, 1)
  assert.equal(retained[0].parent_id, null)
  await db.query('select public.community_set_ranking_visibility($1,false)', [community])
  assert.equal((await db.query('select public.community_social_ranking($1) as r', [community])).rows[0].r[0].is_hidden, true)
  await actor(coach)
  assert.deepEqual((await db.query('select public.community_social_ranking($1) as r', [community])).rows[0].r, [])
  await db.query("select public.community_moderate_post($1,'hide')", [post])
  await actor(student)
  assert.equal((await db.query('select id from public.community_posts where id=$1', [post])).rows.length, 0)
  await actor(coach)
  await db.query("select public.community_moderate_post($1,'show')", [post])
  await db.query("select public.community_moderate_post($1,'block')", [post])
  await actor(student)
  await assert.rejects(db.query('select public.community_social_ranking($1)', [community]))
  await actor(coach)
  await db.query('select public.community_restore_member($1,$2)', [community, studentId])
  await actor(outsider)
  await assert.rejects(db.query('select public.community_avatar_paths($1)', [community]))
  console.log('PASS community social: comments, moderation, privacy, isolation')
} finally { await db.close() }
