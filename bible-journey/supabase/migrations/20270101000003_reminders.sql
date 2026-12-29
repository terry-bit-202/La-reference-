-- Bible Journey: study reminders, checked every minute by the database itself (pg_cron), so they
-- arrive even when the app is closed. Delivery is done by the `send-reminders` Edge Function.
create extension if not exists pg_cron;
create extension if not exists pg_net;

create function private.due_reminders() returns table (user_id uuid, for_date date, kind text, study_time time)
language sql stable security definer set search_path = '' as $$
  with p as (
    select pr.id, pr.study_time, d::date as d, ((d::date + pr.study_time) at time zone pr.timezone) as starts
    from public.profiles pr,
      generate_series((now() at time zone pr.timezone)::date - 1, (now() at time zone pr.timezone)::date + 1, interval '1 day') d
    where pr.reminders_enabled and pr.onboarded and not pr.blocked
      and (pr.reminders_paused_until is null or pr.reminders_paused_until <= now())
      and extract(dow from d)::smallint = any (pr.study_days)
      and exists (select 1 from public.push_subscriptions s where s.user_id = pr.id)
      and not exists (select 1 from public.certificates c where c.user_id = pr.id)
  ), k as (
    -- A three-minute window means one late or skipped check never loses a reminder.
    select p.id, p.d, v.kind, p.study_time from p, (values ('30',30),('15',15),('5',5)) v(kind, m)
    where p.starts - now() <= make_interval(mins => v.m) and p.starts - now() > make_interval(mins => v.m - 3)
      and not exists (select 1 from public.lesson_progress l where l.user_id = p.id and l.completed_on = p.d)
    union all
    -- One gentle note two hours after a missed lesson, never more than once in three days.
    select p.id, p.d, 'missed', p.study_time from p join public.profiles pr on pr.id = p.id and pr.remind_missed
    where now() between p.starts + interval '2 hours' and p.starts + interval '4 hours' and pr.created_at < p.starts
      and not exists (select 1 from public.lesson_progress l where l.user_id = p.id and l.completed_on = p.d)
      and not exists (select 1 from public.study_time t where t.user_id = p.id and t.on_date = p.d)
      and not exists (select 1 from public.notification_log n where n.user_id = p.id and n.kind = 'missed' and n.sent_at > now() - interval '3 days')
  )
  select k.id, k.d, k.kind, k.study_time from k
  where not exists (select 1 from public.notification_log n where n.user_id = k.id and n.for_date = k.d and n.kind = k.kind and n.study_time = k.study_time)
$$;

-- Claims due reminders (each can be claimed once) and returns the wording in the learner's language.
create function public.claim_due_reminders() returns table (user_id uuid, kind text, title text, body text, lang text)
language sql security definer set search_path = '' as $$
  with c as (
    insert into public.notification_log (user_id, for_date, kind, study_time)
    select r.user_id, r.for_date, r.kind, r.study_time from private.due_reminders() r
    on conflict do nothing returning notification_log.user_id, notification_log.kind
  )
  select c.user_id, c.kind, t.title, t.body, t.lang from c join public.profiles p on p.id = c.user_id
  cross join lateral (select * from public.notification_templates n where n.kind = c.kind and n.lang in (p.language, 'en')
                      order by (n.lang = p.language) desc limit 1) t
$$;

create function private.kick_reminders() returns void language plpgsql security definer set search_path = '' as $$
declare u text; s text;
begin
  select value into u from private.settings where key = 'functions_url';
  select value into s from private.settings where key = 'cron_secret';
  if u is null or s is null or not exists (select 1 from private.due_reminders()) then return; end if;
  perform net.http_post(url := rtrim(u,'/') || '/send-reminders', body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type','application/json','x-cron-secret', s), timeout_milliseconds := 20000);
end $$;

-- Lets the Edge Function check the secret without storing it twice.
create function public.check_cron_secret(p text) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from private.settings where key = 'cron_secret' and value = p and length(p) >= 20) $$;

revoke execute on function private.due_reminders(), private.kick_reminders(), public.claim_due_reminders(), public.check_cron_secret(text) from public, anon, authenticated;
grant execute on function public.claim_due_reminders(), public.check_cron_secret(text) to service_role;

insert into private.settings (key, value) values ('cron_secret', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
on conflict do nothing;
select cron.schedule('bible-journey-reminders', '* * * * *', 'select private.kick_reminders()');
select cron.schedule('bible-journey-cleanup', '17 3 * * *', $$delete from public.notification_log where sent_at < now() - interval '60 days'$$);

-- Push identity: created by the Edge Function the first time someone turns reminders on, then kept.
create function public.push_config(p_public text default null, p_private text default null, p_url text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if p_public is not null and p_private is not null then
    perform pg_advisory_xact_lock(20270101);
    if not exists (select 1 from private.settings where key = 'vapid_public') then
      insert into private.settings values ('vapid_public', p_public), ('vapid_private', p_private);
    end if;
  end if;
  if p_url is not null then
    insert into private.settings values ('functions_url', p_url) on conflict (key) do update set value = excluded.value;
  end if;
  return (select coalesce(jsonb_object_agg(key, value), '{}') from private.settings where key in ('vapid_public','vapid_private','functions_url'));
end $$;
revoke execute on function public.push_config(text,text,text) from public, anon, authenticated;
grant execute on function public.push_config(text,text,text) to service_role;
