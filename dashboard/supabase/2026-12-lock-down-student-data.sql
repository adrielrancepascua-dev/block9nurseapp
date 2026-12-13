-- Lock down student usage data.
--
-- Before this file: the anon key that ships inside the student app could
-- SELECT every row of usage_events (student emails + activity) and call the
-- dashboard functions. Students also sign in with Google on this same
-- project, so "authenticated" alone is not enough either.
--
-- After this file:
--   * The student app can still INSERT usage events (anon + authenticated).
--   * Only emails listed in public.faculty_admins can read usage data,
--     the deduped view, or the dashboard functions.
--
-- Run order:
--   1. Deploy the dashboard build that signs in with Supabase Auth.
--   2. Run this file in the Supabase SQL editor (postgres role).
--   3. Add each faculty email:  insert into public.faculty_admins(email) values ('ci@example.edu.ph');

-- 1) Who counts as faculty --------------------------------------------------
create table if not exists public.faculty_admins (
  email text primary key check (email = lower(btrim(email))),
  added_at timestamptz not null default now()
);
alter table public.faculty_admins enable row level security;
-- No policies on purpose: nobody reads or edits this table through the API.
revoke all on public.faculty_admins from anon, authenticated;

create or replace function public.is_faculty()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.faculty_admins
    where email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
revoke all on function public.is_faculty() from public, anon;
grant execute on function public.is_faculty() to authenticated;

-- 2) usage_events: insert stays open, read is faculty-only ------------------
drop policy if exists "allow anon usage select" on public.usage_events;
drop policy if exists "faculty read usage" on public.usage_events;
create policy "faculty read usage"
on public.usage_events for select to authenticated
using (public.is_faculty());

revoke select, update, delete on public.usage_events from anon;
revoke update, delete on public.usage_events from authenticated;

-- 3) auth_email_log: insert only, faculty may read ---------------------------
revoke select, update, delete on public.auth_email_log from anon;
drop policy if exists "faculty read auth log" on public.auth_email_log;
create policy "faculty read auth log"
on public.auth_email_log for select to authenticated
using (public.is_faculty());

-- 4) Deduped view and dashboard functions -----------------------------------
-- The view is security_invoker, so the policy above applies through it.
revoke select on public.usage_events_deduped from anon;
grant select on public.usage_events_deduped to authenticated;

revoke execute on function public.dashboard_overview(timestamptz, text) from public, anon;
revoke execute on function public.dashboard_users(timestamptz) from public, anon;
revoke execute on function public.dashboard_feature_counts(timestamptz, timestamptz) from public, anon;
grant execute on function public.dashboard_overview(timestamptz, text) to authenticated;
grant execute on function public.dashboard_users(timestamptz) to authenticated;
grant execute on function public.dashboard_feature_counts(timestamptz, timestamptz) to authenticated;

-- 5) Check ------------------------------------------------------------------
-- Expect: only "allow anon usage insert" (insert) and "faculty read usage" (select).
select policyname, roles, cmd from pg_policies
where schemaname = 'public' and tablename in ('usage_events', 'auth_email_log');
