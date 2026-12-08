-- Milestone 6 compatibility and security fixes.
-- Run on an existing project after checking for duplicate business owner rows.
alter table public.profiles
  add column if not exists location text,
  add column if not exists bio text,
  add column if not exists skills text[] not null default '{}',
  add column if not exists suspended_at timestamptz;

-- The admin console requires the role constraint to allow the trusted admin role.
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check check (role in ('employer','job_seeker','admin'));

-- The UI assumes each employer has a single business profile. Resolve duplicates first
-- if this index creation reports a conflict.
create unique index if not exists businesses_one_profile_per_owner
  on public.businesses(owner_id);

-- Notifications may only be marked read; all other fields remain immutable.
create or replace function public.protect_notification_fields()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.id is distinct from old.id
    or new.user_id is distinct from old.user_id
    or new.type is distinct from old.type
    or new.message is distinct from old.message
    or new.application_id is distinct from old.application_id
    or new.created_at is distinct from old.created_at then
    raise exception 'Notification content cannot be changed.';
  end if;
  return new;
end;
$$;
drop trigger if exists protect_notification_fields_trigger on public.notifications;
create trigger protect_notification_fields_trigger
before update on public.notifications
for each row execute function public.protect_notification_fields();


-- AXOS MILESTONE 4/5: admin role, suspension state and admin RLS.
-- Compare with your current schema/policies before running.
-- This file is designed to avoid querying public.profiles from a policy on
-- public.profiles (which can cause recursive RLS evaluation).

alter table public.profiles
  add column if not exists suspended_at timestamptz;

-- SECURITY DEFINER helper functions are owned by the migration/project owner.
-- Keep their search_path empty and schema-qualify objects.
create or replace function public.axos_is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin' and p.suspended_at is null
  );
$$;

revoke all on function public.axos_is_admin() from public;
grant execute on function public.axos_is_admin() to authenticated;

-- Do not allow profile role/suspension changes from client code.
drop policy if exists "Users update own basic profile" on public.profiles;

create policy "Admins read all profiles"
on public.profiles for select to authenticated
using (public.axos_is_admin() or id = (select auth.uid()));

create policy "Admins read all jobs"
on public.jobs for select to authenticated
using (public.axos_is_admin());

create policy "Admins update any job"
on public.jobs for update to authenticated
using (public.axos_is_admin())
with check (public.axos_is_admin());

create policy "Admins delete any job"
on public.jobs for delete to authenticated
using (public.axos_is_admin());

-- Assign your own user as admin only after registering normally.
-- Replace with the exact email used for your own account and run separately:
-- update public.profiles p
-- set role='admin'
-- from auth.users u
-- where p.id=u.id and lower(u.email)=lower('YOUR_ADMIN_EMAIL@example.com');

-- The admin Edge Functions also check role and suspension server-side.
