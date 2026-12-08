-- AXOS JOB APP — Milestone 6 upgrade for an EXISTING Supabase database.
-- Back up first. Run once in the Supabase SQL Editor.
-- If the unique index fails, inspect and resolve duplicate businesses.owner_id rows first.

alter table public.profiles
  add column if not exists location text,
  add column if not exists bio text,
  add column if not exists skills text[] not null default '{}',
  add column if not exists suspended_at timestamptz;

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check check (role in ('employer','job_seeker','admin'));

create unique index if not exists businesses_one_profile_per_owner
  on public.businesses(owner_id);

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

-- Review the existing policies before rerunning any other SQL files.
