-- Bible Journey: tables, privacy rules (row-level security) and grants.
create extension if not exists unaccent with schema extensions;
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- ───────────── People ─────────────
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 80),
  bio text not null default '' check (char_length(bio) <= 500),
  language text not null default 'en' check (language in ('en','fr','rn','rw','sw','de','ar')),
  translation text not null default 'web' check (char_length(translation) <= 40),
  timezone text not null default 'UTC',
  study_time time not null default '06:00',
  study_days smallint[] not null default '{0,1,2,3,4,5,6}'
    check (cardinality(study_days) between 1 and 7 and study_days <@ '{0,1,2,3,4,5,6}'::smallint[]),
  reminders_enabled boolean not null default false,
  reminders_paused_until timestamptz,
  remind_missed boolean not null default true,
  theme text not null default 'system' check (theme in ('system','light','dark')),
  font_scale numeric(3,2) not null default 1 check (font_scale between 0.85 and 1.6),
  onboarded boolean not null default false,
  -- The learner's plan: lesson `plan_day` is due on `plan_date`; later lessons follow on study days.
  plan_day smallint not null default 1 check (plan_day between 1 and 180),
  plan_date date not null default current_date,
  blocked boolean not null default false,
  last_seen timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create table public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- ───────────── Curriculum ─────────────
create table public.books (
  id text primary key, ord smallint not null unique,
  testament text not null check (testament in ('OT','NT')), chapters smallint not null
);
create table public.book_content (
  book_id text not null references public.books(id), lang text not null,
  author text not null default '', summary text not null default '', history text not null default '',
  message text not null default '', characters jsonb not null default '[]',
  status text not null default 'published' check (status in ('draft','published')),
  source text not null default 'editor' check (source in ('editor','ai')),
  updated_at timestamptz not null default now(), primary key (book_id, lang)
);
create table public.lessons (
  day smallint primary key check (day between 1 and 180),
  book_ids text[] not null, readings text[] not null, passage text not null, key_verses text[] not null
);
create table public.lesson_content (
  day smallint not null references public.lessons(day), lang text not null,
  title text not null, intro text not null, explanation text not null,
  principles jsonb not null, applications jsonb not null, reflections jsonb not null,
  prayer text not null, quiz jsonb not null,
  status text not null default 'published' check (status in ('draft','published')),
  source text not null default 'editor' check (source in ('editor','ai')),
  updated_at timestamptz not null default now(), primary key (day, lang)
);
-- Holds the answer keys: learners can never read this table, only the functions below.
create table public.exam_content (
  book_id text not null references public.books(id), lang text not null, questions jsonb not null,
  status text not null default 'published' check (status in ('draft','published')),
  source text not null default 'editor' check (source in ('editor','ai')),
  updated_at timestamptz not null default now(), primary key (book_id, lang)
);
create table public.daily_verses (
  id bigint generated always as identity primary key, ref text not null unique, active boolean not null default true
);
create table public.notification_templates (
  kind text not null check (kind in ('30','15','5','missed')), lang text not null,
  title text not null, body text not null, primary key (kind, lang)
);
create table public.ui_strings (
  lang text not null, key text not null, value text not null check (char_length(value) <= 2000),
  updated_at timestamptz not null default now(), primary key (lang, key)
);

-- ───────────── Each learner's private records ─────────────
create table public.lesson_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  day smallint not null references public.lessons(day),
  step smallint not null default 0, seconds_spent integer not null default 0,
  quiz_score smallint check (quiz_score between 0 and 100),
  started_at timestamptz not null default now(), completed_at timestamptz, completed_on date,
  primary key (user_id, day)
);
create table public.study_time (
  user_id uuid not null references auth.users(id) on delete cascade,
  on_date date not null, seconds integer not null default 0, primary key (user_id, on_date)
);
create table public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  book_id text not null references public.books(id), lang text not null,
  score smallint not null check (score between 0 and 100), passed boolean not null,
  results jsonb not null, created_at timestamptz not null default now()
);
create index on public.exam_attempts (user_id, book_id);
create table public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null default 'note' check (kind in ('note','learned','verse','question','reflection','prayer')),
  day smallint references public.lessons(day), book_id text references public.books(id),
  title text not null default '' check (char_length(title) <= 200),
  body text not null default '' check (char_length(body) <= 20000),
  answered_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on public.notes (user_id, updated_at desc);
create table public.favourites (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ref text not null check (ref ~ '^[1-3A-Z]{3} [0-9]{1,3}:[0-9]{1,3}(-[0-9]{1,3})?$'),
  created_at timestamptz not null default now(), primary key (user_id, ref)
);
create table public.achievements (
  user_id uuid not null references auth.users(id) on delete cascade,
  key text not null, earned_at timestamptz not null default now(), primary key (user_id, key)
);
create table public.certificates (
  user_id uuid primary key references auth.users(id) on delete cascade,
  code text not null unique default upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)),
  completed_on date not null, average_score smallint not null
);
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null default '' check (char_length(title) <= 120),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.chat_messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null check (char_length(content) <= 40000),
  created_at timestamptz not null default now()
);
create index on public.chat_messages (conversation_id, id);
create table public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  on_date date not null default current_date, uses integer not null default 0, primary key (user_id, on_date)
);
create table public.push_subscriptions (
  endpoint text primary key check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  p256dh text not null check (char_length(p256dh) <= 200), auth text not null check (char_length(auth) <= 100),
  created_at timestamptz not null default now()
);
create index on public.push_subscriptions (user_id);
create table public.notification_log (
  user_id uuid not null references auth.users(id) on delete cascade,
  for_date date not null, kind text not null, study_time time not null,
  sent_at timestamptz not null default now(), primary key (user_id, for_date, kind, study_time)
);
create table public.issues (
  id bigint generated always as identity primary key,
  user_id uuid default auth.uid() references auth.users(id) on delete set null,
  kind text not null default 'report' check (kind in ('report','error','system')),
  message text not null check (char_length(message) between 1 and 4000),
  page text check (char_length(page) <= 300), detail text check (char_length(detail) <= 8000),
  resolved boolean not null default false, created_at timestamptz not null default now()
);
create table private.settings (key text primary key, value text not null);

-- ───────────── Who is asking? ─────────────
create function private.is_admin() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.admins a join public.profiles p on p.id = a.user_id
                  where a.user_id = auth.uid() and not p.blocked) $$;
create function private.is_active() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.profiles where id = auth.uid() and not blocked) $$;

-- ───────────── Row-level security ─────────────
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

-- Own profile. `blocked` is deliberately not updatable by the user.
create policy own_read on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy own_update on public.profiles for update to authenticated
  using (id = (select auth.uid()) and (select private.is_active())) with check (id = (select auth.uid()));
grant select on public.profiles to authenticated;
grant update (display_name, bio, language, translation, timezone, study_time, study_days, reminders_enabled,
  reminders_paused_until, remind_missed, theme, font_scale, onboarded, plan_day, plan_date, last_seen)
  on public.profiles to authenticated;
create policy self_read on public.admins for select to authenticated using (user_id = (select auth.uid()));
grant select on public.admins to authenticated;

-- Curriculum: published rows are readable by signed-in learners; only administrators write.
do $$ declare t text; begin
  foreach t in array array['books','lessons','daily_verses','notification_templates'] loop
    execute format('create policy read_all on public.%I for select to authenticated using (true)', t);
  end loop;
  foreach t in array array['book_content','lesson_content'] loop
    execute format('create policy read_published on public.%I for select to authenticated using (status = ''published'' or (select private.is_admin()))', t);
  end loop;
  foreach t in array array['lessons','daily_verses','notification_templates','book_content','lesson_content','exam_content','ui_strings'] loop
    execute format('create policy admin_all on public.%I for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()))', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
grant select on public.books to authenticated;
-- Interface wording must load before sign-in.
create policy read_all on public.ui_strings for select to anon, authenticated using (true);
grant select on public.ui_strings to anon;

-- Private records written directly by their owner.
do $$ declare t text; begin
  foreach t in array array['notes','favourites','conversations','push_subscriptions'] loop
    execute format('create policy own_all on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and (select private.is_active()))', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
  -- Records written only by server functions, so results cannot be forged.
  foreach t in array array['lesson_progress','study_time','exam_attempts','achievements','certificates','chat_messages'] loop
    execute format('create policy own_read on public.%I for select to authenticated using (user_id = (select auth.uid()))', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;

create policy send_issue on public.issues for insert to authenticated
  with check (user_id = (select auth.uid()) and kind in ('report','error'));
create policy admin_read on public.issues for select to authenticated using ((select private.is_admin()));
create policy admin_update on public.issues for update to authenticated using ((select private.is_admin()));
grant select, insert on public.issues to authenticated;
grant update (resolved) on public.issues to authenticated;

-- ───────────── Housekeeping triggers ─────────────
create function private.touch() returns trigger language plpgsql set search_path = '' as
$$ begin new.updated_at := now(); return new; end $$;
do $$ declare t text; begin
  foreach t in array array['notes','lesson_content','book_content','exam_content','ui_strings'] loop
    execute format('create trigger touch before update on public.%I for each row execute function private.touch()', t);
  end loop;
end $$;

create function private.check_timezone() returns trigger language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    raise exception 'unknown_timezone' using errcode = '22023';
  end if;
  return new;
end $$;
create trigger check_timezone before insert or update of timezone on public.profiles
  for each row execute function private.check_timezone();

create function private.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'); l text := m->>'language'; tz text := m->>'timezone';
begin
  if l is null or l not in ('en','fr','rn','rw','sw','de','ar') then l := 'en'; end if;
  if tz is null or not exists (select 1 from pg_catalog.pg_timezone_names where name = tz) then tz := 'UTC'; end if;
  insert into public.profiles (id, display_name, language, timezone, plan_date)
  values (new.id, left(coalesce(m->>'display_name',''), 80), l, tz, (now() at time zone tz)::date);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function private.handle_new_user();
