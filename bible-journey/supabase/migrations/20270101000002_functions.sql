-- Bible Journey: the rules of the journey, enforced on the server.

create function private.today(uid uuid) returns date language sql stable security definer set search_path = '' as
$$ select (now() at time zone coalesce((select timezone from public.profiles where id = uid), 'UTC'))::date $$;

-- A lesson opens when every earlier lesson is done and every book finished before it has a passed examination.
create function private.lesson_open(uid uuid, d int) returns boolean language sql stable security definer set search_path = '' as $$
  select (select count(*) from public.lesson_progress where user_id = uid and day < d and completed_at is not null)
         = (select count(*) from public.lessons where day < d)
     and not exists (
       select 1 from public.books b
       where (select max(l.day) from public.lessons l where b.id = any (l.book_ids)) < d
         and not exists (select 1 from public.exam_attempts e where e.user_id = uid and e.book_id = b.id and e.passed))
$$;

create function private.exam_open(uid uuid, b text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.lessons l where b = any (l.book_ids))
     and not exists (select 1 from public.lessons l where b = any (l.book_ids)
       and not exists (select 1 from public.lesson_progress p where p.user_id = uid and p.day = l.day and p.completed_at is not null))
$$;

-- Consecutive study days. Days the learner chose not to study never break a streak; today does not break it either.
create function private.streak(uid uuid) returns int language plpgsql stable security definer set search_path = '' as $$
declare d date := private.today(uid); n int := 0; days smallint[]; first boolean := true;
begin
  select study_days into days from public.profiles where id = uid;
  for i in 0..400 loop
    if exists (select 1 from public.lesson_progress where user_id = uid and completed_on = d) then n := n + 1;
    elsif not first and extract(dow from d)::smallint = any (days) then exit;
    end if;
    first := false; d := d - 1;
  end loop;
  return n;
end $$;

create function private.award(uid uuid) returns text[] language plpgsql security definer set search_path = '' as $$
declare done int; ex int; total int; books int; earned text[] := '{}'; fresh text[];
begin
  select count(*) into done from public.lesson_progress where user_id = uid and completed_at is not null;
  select count(distinct book_id) into ex from public.exam_attempts where user_id = uid and passed;
  select count(*) into total from public.lessons; select count(*) into books from public.books;
  if done >= 1 then earned := earned || 'first_lesson'::text; end if;
  if private.streak(uid) >= 7 then earned := earned || 'seven_days'::text; end if;
  if done >= 30 then earned := earned || 'thirty'::text; end if;
  if done >= 90 then earned := earned || 'ninety'::text; end if;
  if ex >= 1 then earned := earned || 'first_exam'::text; end if;
  if not exists (select 1 from public.books b where testament = 'OT' and not (private.exam_open(uid, b.id)
      and exists (select 1 from public.exam_attempts e where e.user_id = uid and e.book_id = b.id and e.passed)))
    then earned := earned || 'old_testament'::text; end if;
  if not exists (select 1 from public.books b where testament = 'NT' and not (private.exam_open(uid, b.id)
      and exists (select 1 from public.exam_attempts e where e.user_id = uid and e.book_id = b.id and e.passed)))
    then earned := earned || 'new_testament'::text; end if;
  if total = 180 and done >= total and ex >= books then
    earned := earned || 'journey'::text;
    insert into public.certificates (user_id, completed_on, average_score)
    select uid, private.today(uid), round(avg(best)) from
      (select max(score) best from public.exam_attempts where user_id = uid group by book_id) s
    on conflict do nothing;
  end if;
  with ins as (insert into public.achievements (user_id, key) select uid, unnest(earned) on conflict do nothing returning key)
  select coalesce(array_agg(key), '{}') into fresh from ins;
  return fresh;
end $$;

create function private.require_user() returns uuid language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if not private.is_active() then raise exception 'account_blocked' using errcode = '42501'; end if;
  return auth.uid();
end $$;
create function private.require_admin() returns void language plpgsql stable security definer set search_path = '' as $$
begin if not private.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if; end $$;

-- ───────────── Lessons ─────────────
-- Saves the place in a lesson. p_seconds is the time studied since the last save.
create function public.save_lesson(p_day int, p_step int, p_seconds int default 0) returns public.lesson_progress
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_user(); r public.lesson_progress; s int := least(greatest(coalesce(p_seconds,0),0), 300);
begin
  select * into r from public.lesson_progress where user_id = uid and day = p_day;
  if not found and not private.lesson_open(uid, p_day) then raise exception 'lesson_locked' using errcode = 'P0001'; end if;
  insert into public.lesson_progress as lp (user_id, day, step, seconds_spent) values (uid, p_day, least(greatest(p_step,0),20), s)
  on conflict (user_id, day) do update set step = excluded.step, seconds_spent = lp.seconds_spent + s returning * into r;
  if s > 0 then
    insert into public.study_time as st (user_id, on_date, seconds) values (uid, private.today(uid), s)
    on conflict (user_id, on_date) do update set seconds = least(st.seconds + s, 86400);
  end if;
  return r;
end $$;

create function public.complete_lesson(p_day int, p_score int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_user(); already timestamptz;
begin
  if p_score is null or p_score not between 0 and 100 then raise exception 'bad_score' using errcode = '22023'; end if;
  select completed_at into already from public.lesson_progress where user_id = uid and day = p_day;
  if already is null and not private.lesson_open(uid, p_day) then raise exception 'lesson_locked' using errcode = 'P0001'; end if;
  insert into public.lesson_progress as lp (user_id, day, step, quiz_score, completed_at, completed_on)
  values (uid, p_day, 0, p_score, now(), private.today(uid))
  on conflict (user_id, day) do update set step = 0,
    quiz_score = greatest(coalesce(lp.quiz_score,0), excluded.quiz_score),
    completed_at = coalesce(lp.completed_at, excluded.completed_at),
    completed_on = coalesce(lp.completed_on, excluded.completed_on);
  return jsonb_build_object('achievements', private.award(uid), 'streak', private.streak(uid), 'review', already is not null,
    'exams', (select coalesce(jsonb_agg(b.id order by b.ord), '[]') from public.books b
       join public.lessons l on l.day = p_day and b.id = any (l.book_ids)
       where private.exam_open(uid, b.id)
         and not exists (select 1 from public.exam_attempts e where e.user_id = uid and e.book_id = b.id and e.passed)));
end $$;

-- ───────────── Examinations ─────────────
create function private.norm(t text) returns text language sql stable set search_path = '' as $$
  select regexp_replace(translate(lower(extensions.unaccent(regexp_replace(coalesce(t,''), '[\u0640\u064B-\u065F]', '', 'g'))),
    'أإآٱىة', 'اااايه'), '\s+', ' ', 'g') $$;

create function private.exam_row(b text, l text) returns public.exam_content language sql stable security definer set search_path = '' as $$
  select * from public.exam_content where book_id = b and lang in (l, 'en') and status = 'published'
  order by (lang = l) desc limit 1 $$;

create function public.get_exam(p_book text, p_lang text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := private.require_user(); e public.exam_content;
begin
  if not private.exam_open(uid, p_book) then raise exception 'exam_locked' using errcode = 'P0001'; end if;
  e := private.exam_row(p_book, p_lang);
  if e.book_id is null then raise exception 'exam_missing' using errcode = 'P0002'; end if;
  return jsonb_build_object('book', p_book, 'lang', e.lang, 'questions',
    (select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', q->'id', 'type', q->'type', 'cat', q->'cat', 'q', q->'q', 'options', q->'options')) order by n)
     from jsonb_array_elements(e.questions) with ordinality t(q, n)));
end $$;

-- Marks the paper on the server. p_answers: {"question id": option index | true/false | "text"}
create function public.submit_exam(p_book text, p_lang text, p_answers jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_user(); e public.exam_content; q jsonb; a jsonb; ok boolean; hits int; n int := 0; good int := 0;
  res jsonb := '[]'; sc int; said text; starts text; att uuid;
begin
  if not private.exam_open(uid, p_book) then raise exception 'exam_locked' using errcode = 'P0001'; end if;
  if jsonb_typeof(p_answers) is distinct from 'object' or length(p_answers::text) > 40000 then raise exception 'bad_answers' using errcode = '22023'; end if;
  e := private.exam_row(p_book, p_lang);
  if e.book_id is null then raise exception 'exam_missing' using errcode = 'P0002'; end if;
  for q in select value from jsonb_array_elements(e.questions) loop
    a := p_answers -> (q->>'id'); ok := false;
    if q->>'type' = 'short' then
      said := private.norm(a #>> '{}');
      -- In English and French a keyword must begin a word ("he" is not in "the"). The other languages
      -- put prefixes in front of words or join words together, so there it may stand anywhere.
      starts := case when e.lang in ('en','fr') then ' ' else '' end;
      if starts <> '' then said := ' ' || btrim(regexp_replace(said, '[^[:alnum:]]+', ' ', 'g')); end if;
      -- Each keyword group is a list of accepted word-beginnings; enough groups must appear.
      select count(*) into hits from jsonb_array_elements(q->'keywords') g
      where exists (select 1 from jsonb_array_elements_text(g) k where strpos(said, starts || private.norm(k)) > 0);
      ok := btrim(said) <> '' and hits >= coalesce((q->>'need')::int, 1);
    else ok := a is not null and a = q->'answer';
    end if;
    n := n + 1; if ok then good := good + 1; end if;
    res := res || jsonb_build_object('id', q->'id', 'type', q->'type', 'cat', q->'cat', 'q', q->'q', 'options', q->'options', 'given', a, 'correct', ok,
      'answer', case when q->>'type' = 'short' then q->'model' else q->'answer' end, 'why', q->'why');
  end loop;
  sc := round(100.0 * good / greatest(n, 1));
  insert into public.exam_attempts (user_id, book_id, lang, score, passed, results)
  values (uid, p_book, e.lang, sc, sc >= 70, res) returning id into att;
  return jsonb_build_object('id', att, 'score', sc, 'passed', sc >= 70, 'results', res, 'achievements', private.award(uid));
end $$;

-- ───────────── Account ─────────────
create function public.delete_my_account() returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- ───────────── Bible Companion (called only by the server function) ─────────────
create function public.claim_ai_use(p_user uuid, p_limit int) returns boolean language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  insert into public.ai_usage as u (user_id, uses) values (p_user, 1)
  on conflict (user_id, on_date) do update set uses = u.uses + 1 where u.uses < p_limit returning uses into n;
  return n is not null;
end $$;

-- ───────────── Administration ─────────────
create function public.admin_overview() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'active7', (select count(*) from public.profiles where last_seen > now() - interval '7 days'),
    'new7', (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'lessons_done', (select count(*) from public.lesson_progress where completed_at is not null),
    'exams_taken', (select count(*) from public.exam_attempts),
    'exams_passed', (select count(*) from public.exam_attempts where passed),
    'certificates', (select count(*) from public.certificates),
    'open_issues', (select count(*) from public.issues where not resolved),
    'reminders_on', (select count(*) from public.profiles where reminders_enabled),
    'devices', (select count(*) from public.push_subscriptions),
    'reminders_sent7', (select count(*) from public.notification_log where sent_at > now() - interval '7 days'),
    'ai_questions7', (select coalesce(sum(uses),0) from public.ai_usage where on_date > current_date - 7),
    'daily', (select jsonb_agg(jsonb_build_object('d', d::date, 'n', (select count(*) from public.lesson_progress where completed_on = d::date)) order by d)
              from generate_series(current_date - 13, current_date, interval '1 day') d),
    'languages', (select jsonb_object_agg(language, n) from (select language, count(*) n from public.profiles group by 1) s));
end $$;
create function public.admin_users(p_search text default '', p_offset int default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return (select coalesce(jsonb_agg(r), '[]') from (
    select p.id, p.display_name name, u.email, p.language, p.blocked, p.created_at, p.last_seen,
      exists (select 1 from public.admins a where a.user_id = p.id) admin,
      (select count(*) from public.lesson_progress l where l.user_id = p.id and completed_at is not null) lessons
    from public.profiles p join auth.users u on u.id = p.id
    where p_search = '' or strpos(lower(p.display_name || ' ' || coalesce(u.email,'')), lower(p_search)) > 0
    order by p.created_at desc limit 50 offset greatest(p_offset,0)) r);
end $$;
create function public.admin_set_user(p_user uuid, p_blocked boolean default null, p_admin boolean default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  if p_user = auth.uid() then raise exception 'cannot_change_self' using errcode = 'P0001'; end if;
  if p_blocked is not null then update public.profiles set blocked = p_blocked where id = p_user; end if;
  if p_admin then insert into public.admins (user_id) values (p_user) on conflict do nothing;
  elsif p_admin = false then delete from public.admins where user_id = p_user; end if;
end $$;

-- Only what is listed here can be called.
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_admin(), private.is_active() to authenticated;
grant execute on function public.save_lesson(int,int,int), public.complete_lesson(int,int), public.get_exam(text,text),
  public.submit_exam(text,text,jsonb), public.delete_my_account(), public.admin_overview(), public.admin_users(text,int),
  public.admin_set_user(uuid,boolean,boolean) to authenticated;
grant execute on function public.claim_ai_use(uuid,int) to service_role;
