# AXOS JOB APP — MVP starter

Frontend: HTML, CSS, JavaScript modules  
Managed backend: Supabase Auth, Postgres, Storage, Realtime

## Important
This ZIP consolidates the implementation drafted in the conversation into a starter project. It has not been connected to or tested against your Supabase project. Review `supabase/schema.sql` and `supabase/storage-policies.sql` in a fresh Supabase project before using them. If you already created tables or policies, reconcile them rather than blindly rerunning SQL.

## Setup
1. Create a Supabase project.
2. In `assets/js/supabase.js`, replace `YOUR_SUPABASE_URL` and `YOUR_SUPABASE_PUBLISHABLE_KEY`.
3. Run `supabase/schema.sql` in the Supabase SQL Editor on a fresh project.
4. Create a **private** Storage bucket named `resumes`, then run `supabase/storage-policies.sql`.
5. Enable the `notifications` table for Realtime in Supabase.
6. Serve this folder through a local development server (VS Code Live Server is fine). Do not open HTML pages via `file://`.
7. Open `register.html` and create an employer account and a job-seeker account.

## Pages
- `index.html`: landing page
- `register.html`, `login.html`: auth
- `dashboard.html`: role-specific dashboard
- `business.html`: employer business profile
- `post-job.html`: publish jobs
- `jobs.html`, `job-details.html`: public job board and details
- `apply.html`, `applications.html`: apply and track applications
- `applicants.html`: employer applicant review
- `notifications.html`: in-app notifications

## MVP caveats to fix before public launch
- Admin moderation and user suspension are not implemented yet.
- Email delivery beyond Supabase Auth's own emails is not configured.
- Resume MIME type checks in the browser are not sufficient security; use server-side file inspection/malware scanning before production.
- Use a trusted server-side process/Edge Function for robust application submission and file cleanup.
- Review all RLS policies against your actual schema, especially role assignment and profile privacy.

## Milestone 5: Testing and deployment
See `TESTING_AND_LAUNCH.md` for a manual acceptance checklist and deployment instructions for Netlify or Cloudflare Pages. Admin console setup details are in `supabase/functions/README.md` and `supabase/admin-hardening.sql`.


## Latest build
Milestone 6 fixes the applicant-profile schema mismatch, admin role constraint, notification-field update permissions, and one-business-per-employer assumption. See `TESTING_AND_LAUNCH.md` before applying SQL.
