# AXOS JOB APP — Testing and launch guide

## 1. Configure Supabase
- Create a Supabase project.
- Set `SUPABASE_URL` and the publishable/anon key in `assets/js/supabase.js`.
- On a fresh database, run `supabase/schema.sql`.
- Create a private Storage bucket named `resumes` and set the maximum file size to 5 MB. Allow PDF only as an additional dashboard restriction.
- Run `supabase/storage-policies.sql`.
- Enable Realtime for the `notifications` table.
- Deploy the two Edge Functions under `supabase/functions/` and confirm JWT verification is enabled.
- Run `supabase/admin-hardening.sql` after reviewing it. Promote the first admin by editing the commented SQL and running that one statement separately.

## 2. Local run
Use VS Code Live Server or another static web server. Do not open pages as `file://`.
Before testing, replace the two Supabase placeholders in `assets/js/supabase.js`.

## 3. Manual acceptance checklist
### Authentication
- [ ] Register a job seeker.
- [ ] Confirm email if email confirmation is enabled.
- [ ] Log in, refresh dashboard, log out, and confirm protected pages redirect to login.
- [ ] Register an employer and confirm role-specific dashboard links.
- [ ] Confirm a normal user cannot access `admin.html`.

### Employer workflow
- [ ] Create a business profile.
- [ ] Edit the profile and reload to confirm it persists.
- [ ] Publish a job with no salary range.
- [ ] Publish a job with a valid salary range.
- [ ] Confirm invalid ranges are rejected.
- [ ] Close a job and confirm it no longer appears on the public board.

### Job seeker workflow
- [ ] Search and open a job.
- [ ] Apply without a resume.
- [ ] Apply with a PDF under 5 MB.
- [ ] Confirm duplicate applications are blocked.
- [ ] Confirm an invalid/non-PDF/oversized file is rejected.
- [ ] Confirm the applicant sees their application and status.

### Employer application review
- [ ] Confirm the employer sees applicants only for their own jobs.
- [ ] Open a resume using a signed URL.
- [ ] Change an application to viewed, shortlisted, and rejected.
- [ ] Confirm applicants cannot change their own application status.

### Notifications
- [ ] Confirm an employer receives a new-application notification.
- [ ] Confirm an applicant receives a notification after status change.
- [ ] Mark a notification read.
- [ ] Confirm a new notification appears while the page is open with Realtime enabled.

### Admin
- [ ] Confirm a non-admin Edge Function call receives 403.
- [ ] Confirm an admin can look up a test account.
- [ ] Suspend a disposable test account and confirm sign-in/use is blocked.
- [ ] Reactivate it and confirm access is restored.
- [ ] Close and remove a disposable test listing.
- [ ] Never test suspension on your only admin account.

## 4. Deploy to Netlify
1. Push the extracted project folder to a private/public GitHub repo as appropriate.
2. In Netlify, import the repository.
3. Build command: leave blank.
4. Publish directory: `.` (repository root).
5. Deploy.
6. In Supabase Authentication → URL Configuration, add your deployed site URL to Site URL and add your login/dashboard URLs to allowed redirect URLs as needed.

## 5. Deploy to Cloudflare Pages
1. Connect the repository to Cloudflare Pages.
2. Framework preset: None.
3. Build command: leave blank.
4. Build output directory: `/` or `.` depending on the dashboard's accepted value; use the repository root.
5. Deploy.
6. Add your deployed URL to Supabase Auth URL Configuration.

## 6. Production blockers / limitations
- Admin Edge Functions use the Supabase service-role key only on the server. Never copy it into `assets/js/supabase.js`.
- Public business select currently exposes all columns in the businesses table. Before a public launch, split public business fields from private ownership metadata or replace broad reads with a safer view/policy.
- The frontend resume checks are not security validation. Inspect actual file contents and add malware scanning/server-side validation for production.
- Notification update RLS currently lets a user update any column on their own notification row. Restrict updates to `read_at` using column privileges or a trigger before production.
- Profile role is currently set at sign-up from user metadata; this MVP only offers employer/job seeker in the UI. For stronger role integrity, create a trusted server-side profile bootstrap or validate metadata server-side.
- No admin audit log, rate limiting, automated integration tests, password reset flow, profile editor, or email provider integration is included.
- Static hosting is not a backend; Supabase provides the managed backend services.


## Milestone 6 fixes and upgrade notes

This milestone fixes several implementation mismatches:
- `profiles` now includes `location`, `bio`, and `skills`, which the employer applicant screen queries.
- The role constraint now permits `admin`, required by the trusted admin-promotion SQL. Signup still maps only the explicit `employer` choice to employer; other metadata values become `job_seeker`.
- Notifications have a database trigger that prevents users from editing notification content or ownership; only `read_at` can be changed.
- Each employer is limited to one business profile, matching the current frontend.

**Fresh Supabase project:** use the updated `supabase/schema.sql`, then apply `supabase/admin-hardening.sql`.

**Existing Supabase project:** back up first, then review and run `supabase/milestone-6-upgrade.sql`. If unique-index creation fails, find and resolve duplicate business rows for the same owner before retrying. Then review/apply any missing hardening policies from `admin-hardening.sql`; do not blindly rerun duplicate policies.

These changes are not a substitute for a full security review. Public business fields still require a deliberate privacy decision, and this project has not been connected to a live Supabase instance or tested end-to-end.
