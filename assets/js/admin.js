import { supabase } from './supabase.js';

const jobsList = document.querySelector('#admin-jobs-list');
const jobsMessage = document.querySelector('#admin-jobs-message');
const usersMessage = document.querySelector('#admin-users-message');
const userResult = document.querySelector('#admin-user-result');
const filter = document.querySelector('#job-filter');
const searchForm = document.querySelector('#user-search-form');

function node(tag, text) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  return element;
}

async function requireAdmin() {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) { location.replace('login.html'); return null; }
  const { data: profile, error } = await supabase.from('profiles').select('role').eq('id', user.id).single();
  if (error || profile?.role !== 'admin') {
    document.querySelector('main').replaceChildren(
      node('h1', 'Access denied'),
      node('p', 'This page is restricted to designated administrators.'),
      Object.assign(node('a', 'Return to dashboard'), { href: 'dashboard.html' })
    );
    return null;
  }
  return user;
}

async function loadJobs() {
  jobsList.replaceChildren();
  jobsMessage.textContent = 'Loading listings...';
  let query = supabase.from('jobs')
    .select('id,title,description,location,status,created_at,businesses(name,owner_id)')
    .order('created_at', { ascending: false }).limit(100);
  if (filter.value !== 'all') query = query.eq('status', filter.value);
  const { data, error } = await query;
  if (error) { jobsMessage.textContent = 'Could not load listings. Check admin RLS policies.'; return; }
  if (!data?.length) { jobsMessage.textContent = 'No listings found.'; return; }
  jobsMessage.textContent = `${data.length} listing(s) loaded.`;
  for (const job of data) {
    const card = node('article'); card.className = 'job-card';
    card.append(node('h3', job.title), node('p', job.businesses?.name || 'Business unavailable'));
    card.append(node('p', `${job.location || 'Location not specified'} · ${job.status}`));
    card.append(node('p', (job.description || '').slice(0, 220)));
    const statusButton = node('button', job.status === 'open' ? 'Close listing' : 'Reopen listing');
    statusButton.type = 'button';
    statusButton.addEventListener('click', async () => {
      statusButton.disabled = true;
      const nextStatus = job.status === 'open' ? 'closed' : 'open';
      const { error: updateError } = await supabase.from('jobs').update({ status: nextStatus }).eq('id', job.id);
      if (updateError) jobsMessage.textContent = 'Could not change listing status. Confirm admin policy setup.';
      else await loadJobs();
      statusButton.disabled = false;
    });
    card.append(statusButton);
    const deleteButton = node('button', 'Remove listing');
    deleteButton.type = 'button'; deleteButton.className = 'danger-button';
    deleteButton.addEventListener('click', async () => {
      if (!confirm(`Permanently remove "${job.title}" and its applications?`)) return;
      deleteButton.disabled = true;
      const { error: deleteError } = await supabase.from('jobs').delete().eq('id', job.id);
      if (deleteError) jobsMessage.textContent = 'Could not remove listing. Confirm admin policy setup.';
      else await loadJobs();
      deleteButton.disabled = false;
    });
    card.append(deleteButton);
    jobsList.append(card);
  }
}

searchForm.addEventListener('submit', async event => {
  event.preventDefault();
  userResult.replaceChildren();
  usersMessage.textContent = 'Searching securely...';
  const email = document.querySelector('#user-email').value.trim().toLowerCase();
  // Calls a server-side Supabase Edge Function. Never put a service-role key in this file.
  const { data, error } = await supabase.functions.invoke('admin-user-lookup', { body: { email } });
  if (error || !data?.user) {
    usersMessage.textContent = 'No account found, or the secure admin function is not deployed/configured.';
    return;
  }
  const account = data.user;
  const card = node('article'); card.className = 'job-card';
  card.append(node('h3', account.full_name || 'Unnamed user'));
  card.append(node('p', account.email));
  card.append(node('p', `Role: ${account.role} · Status: ${account.suspended ? 'Suspended' : 'Active'}`));
  if (account.role === 'admin') {
    card.append(node('p', 'Admin accounts cannot be suspended from this screen.'));
  } else {
    const button = node('button', account.suspended ? 'Reactivate account' : 'Suspend account');
    button.type = 'button'; button.className = account.suspended ? '' : 'danger-button';
    button.addEventListener('click', async () => {
      const suspend = !account.suspended;
      if (!confirm(`${suspend ? 'Suspend' : 'Reactivate'} ${account.email}?`)) return;
      button.disabled = true;
      const { data: result, error: actionError } = await supabase.functions.invoke('admin-set-suspension', {
        body: { user_id: account.id, suspended: suspend }
      });
      if (actionError || !result?.success) {
        usersMessage.textContent = 'Action failed. Verify the Edge Function and admin authorization.';
        button.disabled = false; return;
      }
      usersMessage.textContent = `Account ${suspend ? 'suspended' : 'reactivated'}.`;
      account.suspended = suspend;
      await searchForm.requestSubmit();
    });
    card.append(button);
  }
  userResult.append(card);
  usersMessage.textContent = 'Account found.';
});

filter.addEventListener('change', () => loadJobs());
(async () => {
  const admin = await requireAdmin();
  if (admin) await loadJobs();
})().catch(() => { jobsMessage.textContent = 'Could not initialize admin console.'; });
