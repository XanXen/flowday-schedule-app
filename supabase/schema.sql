-- Schedule App database schema
-- Run this entire file once in the Supabase SQL Editor.
-- The script creates the tables, constraints, indexes, update triggers,
-- grants, and Row Level Security policies required by the browser app.

begin;

-- ---------------------------------------------------------------------------
-- 1. UUID support
-- ---------------------------------------------------------------------------

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 2. Tables
-- Projects are created first because tasks can optionally reference them.
-- ---------------------------------------------------------------------------

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users(id) on delete cascade,
  name text not null,
  color text not null default '#5B5BD6',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint projects_name_not_blank
    check (btrim(name) <> ''),
  constraint projects_color_hex
    check (color ~ '^#[0-9A-Fa-f]{6}$')
);

comment on table public.projects is
  'Optional lightweight project categories owned by one authenticated user.';

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users(id) on delete cascade,
  project_id uuid null
    references public.projects(id) on delete set null,
  title text not null,
  notes text not null default '',
  priority smallint not null default 2,
  estimated_minutes integer not null default 30,
  deadline_at timestamptz null,
  scheduled_start timestamptz null,
  scheduled_end timestamptz null,
  status text not null default 'todo',
  completed_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint tasks_title_not_blank
    check (btrim(title) <> ''),
  constraint tasks_priority_allowed
    check (priority in (1, 2, 3)),
  constraint tasks_estimated_minutes_range
    check (estimated_minutes between 5 and 480),
  constraint tasks_status_allowed
    check (status in ('todo', 'done')),
  constraint tasks_schedule_pair_valid
    check (
      (scheduled_start is null and scheduled_end is null)
      or
      (
        scheduled_start is not null
        and scheduled_end is not null
        and scheduled_end > scheduled_start
      )
    ),
  constraint tasks_completed_at_matches_status
    check (status = 'done' or completed_at is null)
);

comment on table public.tasks is
  'Flexible personal tasks. scheduled_start/end are null until a recommendation is confirmed.';
comment on column public.tasks.deadline_at is
  'Latest acceptable completion time; a deadline does not occupy calendar time.';

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users(id) on delete cascade,
  title text not null,
  notes text not null default '',
  start_at timestamptz not null,
  end_at timestamptz not null,
  is_all_day boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint events_title_not_blank
    check (btrim(title) <> ''),
  constraint events_time_range_valid
    check (end_at > start_at)
);

comment on table public.events is
  'Fixed calendar events such as meetings; these intervals are treated as occupied time.';

-- ---------------------------------------------------------------------------
-- 3. Suggested indexes from the approved technical plan
-- ---------------------------------------------------------------------------

-- Projects: load one user's categories and prevent case-insensitive duplicates.
create index if not exists projects_user_id_idx
  on public.projects (user_id);

create unique index if not exists projects_user_name_unique_idx
  on public.projects (user_id, lower(name));

-- Tasks: task box, today's schedule, deadline risk, priority sorting, and project filter.
create index if not exists tasks_user_status_idx
  on public.tasks (user_id, status);

create index if not exists tasks_user_scheduled_start_idx
  on public.tasks (user_id, scheduled_start);

create index if not exists tasks_user_deadline_open_idx
  on public.tasks (user_id, deadline_at)
  where status = 'todo';

create index if not exists tasks_user_priority_open_idx
  on public.tasks (user_id, priority desc)
  where status = 'todo';

create index if not exists tasks_project_id_idx
  on public.tasks (project_id);

-- Events: load time windows and find intervals that overlap a requested day.
create index if not exists events_user_start_at_idx
  on public.events (user_id, start_at);

create index if not exists events_user_end_at_idx
  on public.events (user_id, end_at);

-- ---------------------------------------------------------------------------
-- 4. Automatic timestamps and task completion timestamps
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

comment on function public.set_updated_at() is
  'Keeps updated_at current whenever a row is updated.';

create or replace function public.sync_task_completed_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.status = 'done' and new.completed_at is null then
    new.completed_at = now();
  elsif new.status = 'todo' then
    new.completed_at = null;
  end if;

  return new;
end;
$$;

comment on function public.sync_task_completed_at() is
  'Sets completed_at when a task is completed and clears it when reopened.';

drop trigger if exists projects_set_updated_at on public.projects;
create trigger projects_set_updated_at
before update on public.projects
for each row
execute function public.set_updated_at();

drop trigger if exists tasks_set_updated_at on public.tasks;
create trigger tasks_set_updated_at
before update on public.tasks
for each row
execute function public.set_updated_at();

drop trigger if exists tasks_sync_completed_at on public.tasks;
create trigger tasks_sync_completed_at
before insert or update of status, completed_at on public.tasks
for each row
execute function public.sync_task_completed_at();

drop trigger if exists events_set_updated_at on public.events;
create trigger events_set_updated_at
before update on public.events
for each row
execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 5. Data API privileges
-- Anonymous Sign-in produces an authenticated session, so the app uses the
-- authenticated role. The bare anon role receives no table access.
-- ---------------------------------------------------------------------------

grant usage on schema public to authenticated;

grant select, insert, update, delete
  on table public.projects, public.tasks, public.events
  to authenticated;

revoke all
  on table public.projects, public.tasks, public.events
  from anon;

-- ---------------------------------------------------------------------------
-- 6. Row Level Security
-- Every operation is restricted to rows whose user_id matches auth.uid().
-- Anonymous users created through Supabase Auth use the authenticated role.
-- ---------------------------------------------------------------------------

alter table public.projects enable row level security;
alter table public.tasks enable row level security;
alter table public.events enable row level security;

-- Projects policies
drop policy if exists projects_select_own on public.projects;
create policy projects_select_own
on public.projects
for select
to authenticated
using (user_id = (select auth.uid()));

drop policy if exists projects_insert_own on public.projects;
create policy projects_insert_own
on public.projects
for insert
to authenticated
with check (user_id = (select auth.uid()));

drop policy if exists projects_update_own on public.projects;
create policy projects_update_own
on public.projects
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists projects_delete_own on public.projects;
create policy projects_delete_own
on public.projects
for delete
to authenticated
using (user_id = (select auth.uid()));

-- Tasks policies
drop policy if exists tasks_select_own on public.tasks;
create policy tasks_select_own
on public.tasks
for select
to authenticated
using (user_id = (select auth.uid()));

drop policy if exists tasks_insert_own on public.tasks;
create policy tasks_insert_own
on public.tasks
for insert
to authenticated
with check (user_id = (select auth.uid()));

drop policy if exists tasks_update_own on public.tasks;
create policy tasks_update_own
on public.tasks
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists tasks_delete_own on public.tasks;
create policy tasks_delete_own
on public.tasks
for delete
to authenticated
using (user_id = (select auth.uid()));

-- Events policies
drop policy if exists events_select_own on public.events;
create policy events_select_own
on public.events
for select
to authenticated
using (user_id = (select auth.uid()));

drop policy if exists events_insert_own on public.events;
create policy events_insert_own
on public.events
for insert
to authenticated
with check (user_id = (select auth.uid()));

drop policy if exists events_update_own on public.events;
create policy events_update_own
on public.events
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists events_delete_own on public.events;
create policy events_delete_own
on public.events
for delete
to authenticated
using (user_id = (select auth.uid()));

commit;

-- Dashboard setup required outside SQL:
-- Authentication > Providers > Anonymous Sign-Ins must be enabled.
-- The browser may use a public publishable key or the legacy anon key.
-- Never expose service_role, sb_secret, database passwords, or JWT secrets.
