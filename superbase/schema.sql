-- AXOS MVP schema for a FRESH Supabase project.
-- Review before running if you already created tables or policies.
create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  role text not null check (role in ('employer','job_seeker','admin')),
  location text,
  bio text,
  skills text[] not null default '{}',
  suspended_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

-- Role is sourced from auth user metadata at signup. For production, do not
-- let users change their role via a client-side profile update.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles(id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name',''),
    case when new.raw_user_meta_data->>'role' = 'employer' then 'employer' else 'job_seeker' end
  );
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

create policy "Users read own profile" on public.profiles
for select to authenticated using (id = (select auth.uid()));
-- No client-side profile update policy is provided in this MVP. Add a narrowly scoped profile editor later.\n
create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id),
  name text not null,
  description text,
  website text,
  location text,
  created_at timestamptz not null default now(),
  unique(owner_id)
);
alter table public.businesses enable row level security;
create policy "Public reads business profiles" on public.businesses
for select to anon, authenticated using (true);
create policy "Employer creates own business" on public.businesses
for insert to authenticated with check (
  owner_id = (select auth.uid()) and exists (
    select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='employer'
  )
);
create policy "Business owner updates own business" on public.businesses
for update to authenticated using (owner_id=(select auth.uid()))
with check (owner_id=(select auth.uid()));
create policy "Business owner deletes own business" on public.businesses
for delete to authenticated using (owner_id=(select auth.uid()));

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  title text not null,
  description text not null,
  location text,
  employment_type text,
  salary_min numeric check (salary_min is null or salary_min >= 0),
  salary_max numeric check (salary_max is null or salary_max >= 0),
  status text not null default 'open' check (status in ('open','closed')),
  created_at timestamptz not null default now(),
  check (salary_min is null or salary_max is null or salary_max >= salary_min)
);
alter table public.jobs enable row level security;
create index jobs_status_created_idx on public.jobs(status,created_at desc);
create index jobs_business_id_idx on public.jobs(business_id);
create policy "Public reads open jobs and owners read own jobs" on public.jobs
for select to anon, authenticated using (
  status='open' or exists(select 1 from public.businesses b where b.id=business_id and b.owner_id=(select auth.uid()))
);
create policy "Employer creates jobs for own business" on public.jobs
for insert to authenticated with check (exists(
  select 1 from public.businesses b join public.profiles p on p.id=b.owner_id
  where b.id=business_id and b.owner_id=(select auth.uid()) and p.role='employer'
));
create policy "Employer updates own jobs" on public.jobs
for update to authenticated using (exists(select 1 from public.businesses b where b.id=business_id and b.owner_id=(select auth.uid())))
with check (exists(select 1 from public.businesses b where b.id=business_id and b.owner_id=(select auth.uid())));
create policy "Employer deletes own jobs" on public.jobs
for delete to authenticated using (exists(select 1 from public.businesses b where b.id=business_id and b.owner_id=(select auth.uid())));

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  applicant_id uuid not null references public.profiles(id) on delete cascade,
  resume_path text,
  cover_letter text,
  status text not null default 'submitted' check(status in ('submitted','viewed','shortlisted','rejected')),
  created_at timestamptz not null default now(),
  unique(job_id,applicant_id)
);
alter table public.applications enable row level security;
create index applications_job_idx on public.applications(job_id);
create index applications_applicant_idx on public.applications(applicant_id);
create policy "Seekers submit own applications" on public.applications
for insert to authenticated with check (
  applicant_id=(select auth.uid()) and status='submitted' and exists(
    select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='job_seeker'
  ) and exists(select 1 from public.jobs j where j.id=job_id and j.status='open')
);
create policy "Seekers read own applications" on public.applications
for select to authenticated using(applicant_id=(select auth.uid()));
create policy "Employers read own job applications" on public.applications
for select to authenticated using(exists(
  select 1 from public.jobs j join public.businesses b on b.id=j.business_id
  where j.id=job_id and b.owner_id=(select auth.uid())
));
create policy "Employers update own job applications" on public.applications
for update to authenticated using(exists(
  select 1 from public.jobs j join public.businesses b on b.id=j.business_id
  where j.id=job_id and b.owner_id=(select auth.uid())
)) with check(exists(
  select 1 from public.jobs j join public.businesses b on b.id=j.business_id
  where j.id=job_id and b.owner_id=(select auth.uid())
));

create or replace function public.protect_application_fields()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.job_id is distinct from old.job_id
    or new.applicant_id is distinct from old.applicant_id
    or new.resume_path is distinct from old.resume_path
    or new.cover_letter is distinct from old.cover_letter
    or new.created_at is distinct from old.created_at then
    raise exception 'Application details cannot be changed here.';
  end if;
  if new.status not in ('viewed','shortlisted','rejected')
    or old.status not in ('submitted','viewed','shortlisted') then
    raise exception 'Invalid application status change.';
  end if;
  return new;
end;
$$;
create trigger protect_application_fields_trigger before update on public.applications
for each row execute function public.protect_application_fields();

-- Allow employers to read only applicant profile rows linked to their jobs.
create policy "Employers read profiles of their applicants" on public.profiles
for select to authenticated using (
  id=(select auth.uid()) or exists(
    select 1 from public.applications a join public.jobs j on j.id=a.job_id
    join public.businesses b on b.id=j.business_id
    where a.applicant_id=profiles.id and b.owner_id=(select auth.uid())
  )
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  message text not null,
  application_id uuid references public.applications(id) on delete set null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.notifications enable row level security;
create index notifications_user_created_idx on public.notifications(user_id,created_at desc);
create policy "Users read own notifications" on public.notifications
for select to authenticated using(user_id=(select auth.uid()));
create policy "Users mark own notifications read" on public.notifications
for update to authenticated using(user_id=(select auth.uid()))
with check(user_id=(select auth.uid()));

-- A user may only change read_at on their own notification row.
-- This trigger prevents changing notification ownership/content via direct API calls.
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
create trigger protect_notification_fields_trigger
before update on public.notifications
for each row execute function public.protect_notification_fields();

create or replace function public.notify_new_application()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare employer_id uuid; job_title text;
begin
  select b.owner_id,j.title into employer_id,job_title
  from public.jobs j join public.businesses b on b.id=j.business_id where j.id=new.job_id;
  if employer_id is not null then
    insert into public.notifications(user_id,type,message,application_id)
    values(employer_id,'new_application','New application received for '||job_title,new.id);
  end if;
  return new;
end;
$$;
create trigger after_application_insert after insert on public.applications
for each row execute function public.notify_new_application();

create or replace function public.notify_application_status()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare notification_type text; notification_message text;
begin
  if new.status is distinct from old.status then
    notification_type := case new.status when 'viewed' then 'application_viewed' when 'shortlisted' then 'application_shortlisted' when 'rejected' then 'application_rejected' else 'application_updated' end;
    notification_message := case new.status when 'viewed' then 'Your application has been viewed.' when 'shortlisted' then 'You have been shortlisted!' when 'rejected' then 'Your application was not selected.' else 'Your application status has changed.' end;
    insert into public.notifications(user_id,type,message,application_id)
    values(new.applicant_id,notification_type,notification_message,new.id);
  end if;
  return new;
end;
$$;
create trigger after_application_status_update after update of status on public.applications
for each row execute function public.notify_application_status();
