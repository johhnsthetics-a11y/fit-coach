import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

const db = new PGlite()
const coach = '00000000-0000-0000-0000-000000000001'
const student = '00000000-0000-0000-0000-000000000002'
const other = '00000000-0000-0000-0000-000000000003'
const studentId = '00000000-0000-0000-0000-000000000004'
const otherId = '00000000-0000-0000-0000-000000000005'
try {
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to authenticated, anon;
    create table public.students(id uuid primary key, coach_id uuid, auth_user_id uuid, name text);
    alter table public.students enable row level security;
    create policy students_owner on public.students for select to authenticated using (coach_id = auth.uid());
    grant select on public.students to authenticated;
    create schema storage;
    create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text, name text);
    alter table storage.objects enable row level security;
    grant usage on schema storage to authenticated;
    grant select, insert, delete on storage.objects to authenticated;
    create function storage.foldername(name text) returns text[] language sql immutable as
      $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1)-1] $$;
    create publication supabase_realtime;
    insert into auth.users values ('${coach}'), ('${student}'), ('${other}');
    insert into public.students values ('${studentId}', '${coach}', '${student}', 'Ana'), ('${otherId}', '${other}', null, 'Outro');
  `)
  const migration = await readFile(new URL('../SUPABASE/migrations/20261223183000_private_professional_community.sql', import.meta.url), 'utf8')
  await db.exec(migration)
  async function actor(id) {
    await db.exec('reset role')
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id])
    await db.exec('set role authenticated')
  }
  await actor(coach)
  const community = (await db.query("insert into public.professional_communities(name) values ('Equipe') returning id")).rows[0].id
  await db.query('insert into public.community_members(community_id,student_id) values ($1,$2)', [community, studentId])
  await assert.rejects(db.query('insert into public.community_members(community_id,student_id) values ($1,$2)', [community, otherId]))
  const post = (await db.query("insert into public.community_posts(community_id,body) values ($1,'Olá') returning id,author_label", [community])).rows[0]
  assert.equal(post.author_label, 'Profissional')
  await actor(student)
  assert.equal((await db.query('select id from public.community_posts')).rows.length, 1)
  await db.query('insert into public.community_likes(post_id) values ($1)', [post.id])
  const comment = (await db.query("insert into public.community_comments(post_id,body) values ($1,'Obrigado') returning author_label", [post.id])).rows[0]
  assert.equal(comment.author_label, 'Ana')
  const photo = `${community}/${student}/photo.jpg`
  await db.query('insert into storage.objects(bucket_id,name) values ($1,$2)', ['community-photos', photo])
  await db.query("insert into public.community_reports(post_id,reason) values ($1,'Revisar')", [post.id])
  assert.equal((await db.query('delete from public.community_members where community_id=$1 returning student_id', [community])).rows.length, 0)
  assert.equal((await db.query('select id from public.community_posts')).rows.length, 1)
  await actor(other)
  assert.equal((await db.query('select id from public.community_posts')).rows.length, 0)
  assert.equal((await db.query('select id from storage.objects')).rows.length, 0)
  await assert.rejects(db.query('insert into storage.objects(bucket_id,name) values ($1,$2)', ['community-photos', photo]))
  await assert.rejects(db.query("insert into public.community_posts(community_id,body) values ($1,'Inválido')", [community]))
  await assert.rejects(db.query('insert into public.community_likes(post_id) values ($1)', [post.id]))
  await actor(coach)
  assert.equal((await db.query('select reason from public.community_reports')).rows.length, 1)
  assert.equal((await db.query('select id from storage.objects')).rows.length, 1)
  await db.query('delete from public.community_members where community_id=$1 and student_id=$2', [community, studentId])
  await actor(student)
  assert.equal((await db.query('select id from public.community_posts')).rows.length, 0)
  console.log('PASS migration, membership, posting, comments, likes, isolation and revocation')
} finally { await db.close() }
