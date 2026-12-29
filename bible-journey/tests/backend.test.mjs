// Tests the real database rules and server functions. Runs only against a throw-away Supabase:
//   BJ_URL=http://localhost:54321 BJ_ANON=… BJ_PSQL="docker exec -i <db> psql -U postgres -d postgres -tA" npm test
import test from 'node:test'; import assert from 'node:assert/strict'; import { execSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';
const { BJ_URL, BJ_ANON, BJ_PSQL } = process.env, skip = !BJ_URL && 'no test server given';
const sql = (q) => execSync(BJ_PSQL + ' -v ON_ERROR_STOP=1', { input: q, encoding: 'utf8' }).trim();
const make = () => createClient(BJ_URL, BJ_ANON, { auth: { persistSession: false, autoRefreshToken: false } });
let n = 0;
const join = async () => { const c = make(), email = `t${Date.now()}${n++}@example.com`; const { data, error } = await c.auth.signUp({ email, password: 'Lamp-to-my-feet-119', options: { data: { display_name: 'Test' } } }); assert.ifError(error); return Object.assign(c, { id: data.user.id, email, token: data.session.access_token }); };
const no = async (p, m) => { const { data, error } = await p; assert.ok(error || !data?.length, m ?? JSON.stringify(data)); };
const yes = async (p) => { const { data, error } = await p; assert.ifError(error); return data; };
const fn = (c, name, body, h = {}) => fetch(`${BJ_URL}/functions/v1/${name}`, { method: 'POST', headers: { 'content-type': 'application/json', apikey: BJ_ANON, ...(c ? { authorization: `Bearer ${c.token}` } : {}), ...h }, body: JSON.stringify(body ?? {}) });
const model = (book) => JSON.parse(sql(`select jsonb_object_agg(q->>'id', case when q->>'type'='short' then q->'model' else q->'answer' end) from public.exam_content, jsonb_array_elements(questions) q where book_id='${book}' and lang='en'`));

test('strangers see nothing private', { skip }, async () => {
  const c = make();
  for (const t of ['profiles', 'notes', 'favourites', 'lesson_progress', 'exam_attempts', 'lesson_content', 'exam_content', 'push_subscriptions', 'chat_messages', 'conversations', 'issues', 'admins', 'certificates', 'achievements', 'study_time', 'notification_log', 'ai_usage'])
    await no(c.from(t).select('*').limit(1), t);
  await no(c.rpc('admin_overview')); await no(c.rpc('claim_due_reminders')); await no(c.rpc('push_config'));
});
test('one learner cannot read, change or forge another learner’s data', { skip }, async () => {
  const [a, b] = await Promise.all([join(), join()]);
  const note = (await yes(a.from('notes').insert({ kind: 'prayer', body: 'secret prayer' }).select()))[0];
  await yes(a.from('favourites').insert({ ref: 'JHN 3:16' }).select());
  await yes(a.from('push_subscriptions').insert({ endpoint: `https://push.test/${a.id}`, p256dh: 'x', auth: 'y' }).select());
  for (const t of ['notes', 'favourites', 'push_subscriptions']) assert.equal((await yes(b.from(t).select('*'))).length, 0, t);
  assert.equal((await yes(b.from('profiles').select('id'))).length, 1);
  await no(b.from('notes').update({ body: 'hacked' }).eq('id', note.id).select());
  await no(b.from('notes').delete().eq('id', note.id).select());
  await no(b.from('notes').insert({ user_id: a.id, body: 'forged' }).select());
  await no(a.from('notes').update({ user_id: b.id }).eq('id', note.id).select());
  await no(b.from('profiles').update({ display_name: 'x' }).eq('id', a.id).select());
  // Progress, results and roles can only be written by the server's own rules.
  await no(b.from('lesson_progress').insert({ user_id: b.id, day: 180, completed_at: new Date() }).select());
  await no(b.from('exam_attempts').insert({ user_id: b.id, book_id: 'GEN', lang: 'en', score: 100, passed: true, results: [] }).select());
  await no(b.from('certificates').insert({ user_id: b.id, completed_on: '2027-01-01', average_score: 100 }).select());
  await no(b.from('achievements').insert({ user_id: b.id, key: 'journey' }).select());
  await no(b.from('admins').insert({ user_id: b.id }).select());
  await no(b.from('profiles').update({ blocked: false }).eq('id', b.id).select());
  await no(b.from('exam_content').select('questions'), 'answers must stay hidden');
  assert.equal((await yes(a.from('notes').select('body')))[0].body, 'secret prayer');
});
test('ordinary learners cannot use administration', { skip }, async () => {
  const a = await join();
  await no(a.rpc('admin_overview')); await no(a.rpc('admin_users')); await no(a.rpc('admin_set_user', { p_user: a.id, p_admin: true }));
  await no(a.from('lesson_content').update({ title: 'x' }).eq('day', 1).select()); await no(a.from('issues').select('*')); await no(a.from('ui_strings').insert({ lang: 'fr', key: 'app', value: 'x' }).select());
  assert.equal((await fn(a, 'translate', { kind: 'lesson', id: 1, lang: 'fr' })).status, 403);
  await yes(a.from('issues').insert({ message: 'help' }));
  await no(a.rpc('claim_ai_use', { p_user: a.id, p_limit: 1000 })); await no(a.rpc('check_cron_secret', { p: 'x' }));
});
test('an administrator can manage lessons and people but has no way to read notes', { skip }, async () => {
  const [a, b] = await Promise.all([join(), join()]); sql(`insert into public.admins values ('${a.id}')`);
  await yes(b.from('notes').insert({ body: 'private' }));
  assert.ok((await yes(a.rpc('admin_overview'))).users >= 2);
  assert.equal((await yes(a.rpc('admin_users', { p_search: b.email })))[0].id, b.id);
  assert.equal((await yes(a.from('notes').select('*'))).length, 0);
  await yes(a.rpc('admin_set_user', { p_user: b.id, p_blocked: true }));
  await no(b.from('notes').insert({ body: 'x' }).select()); await no(b.rpc('save_lesson', { p_day: 1, p_step: 1 }));
  assert.equal((await fn(b, 'companion', { message: 'hi' })).status, 403);
});
test('lessons and stages open in order; examinations are marked on the server', { skip }, async () => {
  const a = await join();
  await no(a.rpc('complete_lesson', { p_day: 2, p_score: 100 }), 'lesson 2 before 1'); await no(a.rpc('get_exam', { p_book: 'GEN', p_lang: 'en' }));
  const days = JSON.parse(sql(`select jsonb_agg(day order by day) from lessons where 'GEN'=any(book_ids)`));
  for (const d of days) { await yes(a.rpc('save_lesson', { p_day: d, p_step: 2, p_seconds: 60 })); const r = await yes(a.rpc('complete_lesson', { p_day: d, p_score: 67 })); assert.deepEqual(r.exams, d === days.at(-1) ? ['GEN'] : []); if (d === 1) assert.deepEqual(r.achievements, ['first_lesson']); }
  const next = days.at(-1) + 1;
  await no(a.rpc('save_lesson', { p_day: next, p_step: 0 }), 'stage must stay closed');
  const ex = await yes(a.rpc('get_exam', { p_book: 'GEN', p_lang: 'rn' }));
  assert.equal(ex.lang, 'en'); assert.ok(ex.questions.length >= 8); assert.ok(!/"(answer|model|keywords|why)"/.test(JSON.stringify(ex)), 'answers leaked');
  const bad = await yes(a.rpc('submit_exam', { p_book: 'GEN', p_lang: 'en', p_answers: {} })); assert.equal(bad.score, 0); assert.equal(bad.passed, false); assert.ok(bad.results[0].why);
  await no(a.rpc('save_lesson', { p_day: next, p_step: 0 }));
  const good = await yes(a.rpc('submit_exam', { p_book: 'GEN', p_lang: 'en', p_answers: model('GEN') })); assert.equal(good.score, 100); assert.ok(good.achievements.includes('first_exam'));
  await yes(a.rpc('save_lesson', { p_day: next, p_step: 0 }));
  assert.equal((await yes(a.from('exam_attempts').select('*'))).length, 2);
});
test('the whole journey: 180 lessons, 66 examinations, certificate', { skip, timeout: 90000 }, async () => {
  const a = await join(); let last;
  for (let d = 1; d <= 180; d++) {
    last = await yes(a.rpc('complete_lesson', { p_day: d, p_score: 100 }));
    for (const b of last.exams) { last = await yes(a.rpc('submit_exam', { p_book: b, p_lang: 'en', p_answers: model(b) })); assert.equal(last.score, 100, `${b}: ${JSON.stringify(last.results.filter((r) => !r.correct))}`); }
  }
  assert.deepEqual([...last.achievements].sort(), ['journey', 'new_testament']);
  const c = await yes(a.from('certificates').select('*')); assert.equal(c.length, 1); assert.equal(c[0].average_score, 100);
  assert.equal((await yes(a.from('achievements').select('key'))).length, 7, 'all but the seven-day week');
});
test('nonsense answers do not pass written questions', { skip }, () => {
  const exams = JSON.parse(sql(`select jsonb_agg(questions) from exam_content where lang='en'`)).flat().filter((q) => q.type === 'short');
  const say = ' ' + 'i do not know the answer to this question because there were other things then and it was their own idea' + ' ';
  const hit = exams.filter((q) => q.keywords.filter((g) => g.some((k) => say.includes(' ' + k.toLowerCase()))).length >= q.need);
  assert.deepEqual(hit.map((q) => q.q), []);
});
test('reminders: right minute, right time zone, once only, paused, blocked, done', { skip }, async () => {
  const a = await join(); await yes(a.from('push_subscriptions').insert({ endpoint: `https://push.test/${a.id}`, p256dh: 'x', auth: 'y' }));
  const due = () => sql(`select string_agg(kind, ',' order by kind) from private.due_reminders() where user_id='${a.id}'`);
  const at = (min, tz = 'Africa/Bujumbura', days = '{0,1,2,3,4,5,6}') => sql(`delete from notification_log where user_id='${a.id}'; update profiles set onboarded=true, reminders_enabled=true, reminders_paused_until=null, timezone='${tz}', study_days='${days}', created_at=now()-interval '9 days', study_time=((now()+interval '${min} minutes') at time zone '${tz}')::time where id='${a.id}'`);
  for (const tz of ['Africa/Bujumbura', 'America/New_York', 'Asia/Kolkata', 'Pacific/Auckland']) for (const [m, k] of [[29.9, '30'], [14.9, '15'], [4.9, '5'], [40, ''], [25, ''], [10, ''], [1, ''], [-60, ''], [-130, 'missed'], [-300, '']]) { at(m, tz); assert.equal(due(), k, `${m} minutes, ${tz}`); }
  at(29.9); sql(`update profiles set reminders_paused_until=now()+interval '1 day' where id='${a.id}'`); assert.equal(due(), '', 'paused');
  at(29.9); sql(`update profiles set reminders_enabled=false where id='${a.id}'`); assert.equal(due(), '', 'switched off');
  const dow = sql(`select extract(dow from (now()+interval '30 minutes') at time zone 'Africa/Bujumbura')`); at(29.9, 'Africa/Bujumbura', `{${(+dow + 3) % 7}}`); assert.equal(due(), '', 'not a study day');
  at(29.9); sql(`update profiles set language='fr' where id='${a.id}'`);
  assert.match(sql(`begin; select body from claim_due_reminders() where user_id='${a.id}'; commit`), /30 minutes/); assert.equal(due(), '', 'claimed twice');
  at(-130); sql(`insert into notification_log(user_id,for_date,kind,study_time,sent_at) values ('${a.id}',current_date-2,'missed','05:00',now()-interval '2 days')`); assert.equal(due(), '', 'missed note at most every three days');
  at(29.9); await yes(a.rpc('complete_lesson', { p_day: 1, p_score: 100 })); assert.equal(due(), '', 'lesson already done');
  sql(`delete from push_subscriptions where user_id='${a.id}'`);
});
test('Bible Companion: private conversations, daily limit, refusals and overload handled', { skip: skip || (!process.env.BJ_AI_STUB && 'no AI stand-in') }, async () => {
  const [a, b] = await Promise.all([join(), join()]);
  assert.equal((await fn(null, 'companion', { message: 'hi' })).status, 401);
  const r = await (await fn(a, 'companion', { message: 'What is love?', lang: 'fr', day: 1 })).text();
  assert.match(r, /JHN 3:16/); assert.match(r, /"done":true/); const cid = /"conversation_id":"([^"]+)/.exec(r)[1];
  await new Promise((x) => setTimeout(x, 300)); assert.equal((await yes(a.from('chat_messages').select('*'))).length, 2);
  assert.equal((await yes(b.from('chat_messages').select('*'))).length, 0); assert.equal((await fn(b, 'companion', { message: 'x', conversation_id: cid })).status, 404);
  assert.match(await (await fn(a, 'companion', { message: 'REFUSE', conversation_id: cid })).text(), /ai_declined/);
  assert.match(await (await fn(b, 'companion', { message: 'OVERLOAD' })).text(), /ai_busy/);
  sql(`update ai_usage set uses=30 where user_id='${a.id}'`); assert.equal((await fn(a, 'companion', { message: 'again' })).status, 429);
  assert.equal((await fn(a, 'companion', { message: 'x'.repeat(2001) })).status, 400);
});
test('translation drafts are never published by themselves', { skip: skip || (!process.env.BJ_AI_STUB && 'no AI stand-in') }, async () => {
  const a = await join(); sql(`insert into public.admins values ('${a.id}')`);
  assert.equal((await fn(a, 'translate', { kind: 'lesson', id: 1, lang: 'xx' })).status, 400);
  const r = await fn(a, 'translate', { kind: 'lesson', id: 1, lang: 'fr' }); assert.ok([200, 502, 422, 500].includes(r.status));
  assert.equal(sql(`select count(*) from lesson_content where lang='fr' and status='published'`), '0');
});
test('deleting an account removes everything', { skip }, async () => {
  const a = await join(); await yes(a.from('notes').insert({ body: 'x' })); await yes(a.rpc('complete_lesson', { p_day: 1, p_score: 50 })); await yes(a.rpc('delete_my_account'));
  assert.equal(sql(`select (select count(*) from auth.users where id='${a.id}')+(select count(*) from notes where user_id='${a.id}')+(select count(*) from lesson_progress where user_id='${a.id}')+(select count(*) from profiles where id='${a.id}')`), '0');
});
