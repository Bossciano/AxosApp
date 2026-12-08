-- Create a PRIVATE Storage bucket named `resumes` in the Supabase dashboard first.
-- These policies restrict resume reads to the owner/applicant and the employer
-- who owns the job attached to the application.

create policy "Applicants upload own resumes"
on storage.objects for insert to authenticated
with check (
  bucket_id='resumes'
  and (storage.foldername(name))[1]=(select auth.uid())::text
  and lower(storage.extension(name))='pdf'
);

create policy "Applicants read own resumes"
on storage.objects for select to authenticated
using (
  bucket_id='resumes'
  and (storage.foldername(name))[1]=(select auth.uid())::text
);

create policy "Employers read resumes for their applicants"
on storage.objects for select to authenticated
using (
  bucket_id='resumes'
  and exists (
    select 1 from public.applications a
    join public.jobs j on j.id=a.job_id
    join public.businesses b on b.id=j.business_id
    where a.resume_path=name and b.owner_id=(select auth.uid())
  )
);

-- Optional cleanup policy for a failed application insert. Keep only if you want
-- the browser to attempt deleting its own uploaded file after a failed insert.
create policy "Applicants delete own resumes"
on storage.objects for delete to authenticated
using (
  bucket_id='resumes'
  and (storage.foldername(name))[1]=(select auth.uid())::text
);
