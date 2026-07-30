-- Schedule App demo data
--
-- Why this file defines a function instead of using fixed INSERT statements:
-- Anonymous Sign-in creates a different auth.users.id for every browser user.
-- A hard-coded UUID would either violate the foreign key or attach demo data to
-- the wrong account. The browser should therefore call seed_demo_data() once,
-- immediately after anonymous authentication, only when that user's data is empty.
--
-- This function is SECURITY INVOKER, so normal table grants and RLS policies
-- still apply. It cannot insert data for any user other than auth.uid().

begin;

create or replace function public.seed_demo_data()
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_project_id uuid;
  v_today date := (now() at time zone 'Asia/Shanghai')::date;
  v_project_inserted integer := 0;
  v_events_inserted integer := 0;
  v_tasks_inserted integer := 0;
  v_row_count integer := 0;
begin
  -- auth.uid() is available only inside an authenticated Supabase request.
  if v_user_id is null then
    raise exception
      'seed_demo_data requires an authenticated session. Sign in anonymously first, then call the RPC.';
  end if;

  -- -------------------------------------------------------------------------
  -- 1. One lightweight project
  -- ON CONFLICT makes repeated calls safe for the same user.
  -- -------------------------------------------------------------------------

  insert into public.projects (user_id, name, color)
  values (v_user_id, '日程工具演示', '#5B5BD6')
  on conflict do nothing
  returning id into v_project_id;

  if found then
    v_project_inserted := 1;
  else
    select p.id
      into v_project_id
      from public.projects p
     where p.user_id = v_user_id
       and lower(p.name) = lower('日程工具演示')
     limit 1;
  end if;

  -- -------------------------------------------------------------------------
  -- 2. Two fixed events for the current day in Asia/Shanghai.
  -- Existing rows with the same title and start time are not duplicated.
  -- -------------------------------------------------------------------------

  insert into public.events (
    user_id,
    title,
    notes,
    start_at,
    end_at
  )
  select
    v_user_id,
    '产品周会',
    '同步本周进展与待跟进事项',
    (v_today + time '09:30') at time zone 'Asia/Shanghai',
    (v_today + time '10:00') at time zone 'Asia/Shanghai'
  where not exists (
    select 1
      from public.events e
     where e.user_id = v_user_id
       and e.title = '产品周会'
       and e.start_at =
         (v_today + time '09:30') at time zone 'Asia/Shanghai'
  );

  get diagnostics v_row_count = row_count;
  v_events_inserted := v_events_inserted + v_row_count;

  insert into public.events (
    user_id,
    title,
    notes,
    start_at,
    end_at
  )
  select
    v_user_id,
    '客户方案评审',
    '确认方案范围、风险和下一步动作',
    (v_today + time '15:00') at time zone 'Asia/Shanghai',
    (v_today + time '16:00') at time zone 'Asia/Shanghai'
  where not exists (
    select 1
      from public.events e
     where e.user_id = v_user_id
       and e.title = '客户方案评审'
       and e.start_at =
         (v_today + time '15:00') at time zone 'Asia/Shanghai'
  );

  get diagnostics v_row_count = row_count;
  v_events_inserted := v_events_inserted + v_row_count;

  -- -------------------------------------------------------------------------
  -- 3. Four tasks covering high, medium, and low priorities.
  -- One task is already scheduled; three remain in the task box so the
  -- lightweight scheduling recommendation has visible input data.
  -- -------------------------------------------------------------------------

  insert into public.tasks (
    user_id,
    project_id,
    title,
    notes,
    priority,
    estimated_minutes,
    deadline_at,
    scheduled_start,
    scheduled_end,
    status
  )
  select
    v_user_id,
    v_project_id,
    demo.title,
    demo.notes,
    demo.priority,
    demo.estimated_minutes,
    demo.deadline_at,
    demo.scheduled_start,
    demo.scheduled_end,
    'todo'
  from (
    values
      (
        '完善项目方案',
        '根据评审意见补充范围与风险说明',
        3::smallint,
        60,
        ((v_today + 1) + time '17:00') at time zone 'Asia/Shanghai',
        (v_today + time '10:30') at time zone 'Asia/Shanghai',
        (v_today + time '11:30') at time zone 'Asia/Shanghai'
      ),
      (
        '整理客户会议纪要',
        '输出结论、负责人和跟进时间',
        3::smallint,
        45,
        (v_today + time '18:00') at time zone 'Asia/Shanghai',
        null::timestamptz,
        null::timestamptz
      ),
      (
        '回复合作方邮件',
        '确认素材交付时间',
        2::smallint,
        30,
        (v_today + time '17:30') at time zone 'Asia/Shanghai',
        null::timestamptz,
        null::timestamptz
      ),
      (
        '更新本周工作进度',
        '补充已完成事项和下周计划',
        1::smallint,
        30,
        ((v_today + 2) + time '18:00') at time zone 'Asia/Shanghai',
        null::timestamptz,
        null::timestamptz
      )
  ) as demo (
    title,
    notes,
    priority,
    estimated_minutes,
    deadline_at,
    scheduled_start,
    scheduled_end
  )
  where not exists (
    select 1
      from public.tasks t
     where t.user_id = v_user_id
       and t.title = demo.title
  );

  get diagnostics v_tasks_inserted = row_count;

  return jsonb_build_object(
    'project_inserted', v_project_inserted,
    'events_inserted', v_events_inserted,
    'tasks_inserted', v_tasks_inserted,
    'seed_date', v_today,
    'timezone', 'Asia/Shanghai'
  );
end;
$$;

comment on function public.seed_demo_data() is
  'Creates idempotent per-user demo data after Supabase Anonymous Sign-in.';

-- Functions are executable by PUBLIC unless revoked explicitly.
revoke all on function public.seed_demo_data() from public, anon;
grant execute on function public.seed_demo_data() to authenticated;

commit;

-- ---------------------------------------------------------------------------
-- Recommended browser flow for the later coding stage:
--
-- 1. Enable Anonymous Sign-ins in the Supabase Dashboard.
-- 2. Call supabase.auth.signInAnonymously().
-- 3. Check whether the current user has any tasks or events.
-- 4. If both are empty, call supabase.rpc('seed_demo_data').
--
-- Do not call the function directly in SQL Editor without a user context:
-- auth.uid() is normally null there.
--
-- Optional SQL Editor test after a real anonymous user already exists:
--
-- begin;
-- select set_config(
--   'request.jwt.claim.sub',
--   '<replace-with-a-real-id-from-auth.users>',
--   true
-- );
-- select public.seed_demo_data();
-- commit;
--
-- Never invent the UUID: it must already exist in auth.users so the foreign
-- keys on user_id remain valid.
