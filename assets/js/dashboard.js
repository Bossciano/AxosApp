import { supabase } from './supabase.js';
const welcome = document.querySelector('#welcome');
const accountInfo = document.querySelector('#account-info');
const links = document.querySelector('#dashboard-links');
const message = document.querySelector('#dashboard-message');
const logoutButton = document.querySelector('#logout-button');

function addLink(href, label) {
  const p = document.createElement('p'); const a = document.createElement('a');
  a.href = href; a.textContent = label; p.append(a); links.append(p);
}
async function loadDashboard() {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) { location.replace('login.html'); return; }
  const { data: profile, error } = await supabase.from('profiles')
    .select('full_name, role').eq('id', user.id).single();
  if (error || !profile) { welcome.textContent = 'Profile unavailable'; accountInfo.textContent = 'Check your profile setup and database policies.'; return; }
  welcome.textContent = `Welcome, ${profile.full_name || 'there'}!`;
  accountInfo.textContent = `Account type: ${profile.role.replace('_', ' ')}`;
  links.replaceChildren();
  if (profile.role === 'admin') {
    addLink('admin.html', 'Admin console');
  } else if (profile.role === 'employer') {
    addLink('business.html', 'Business profile'); addLink('post-job.html', 'Post a job');
    addLink('applicants.html', 'View applicants'); addLink('jobs.html', 'Browse jobs');
  } else {
    addLink('jobs.html', 'Browse jobs'); addLink('applications.html', 'My applications');
  }
  addLink('notifications.html', 'Notifications');
}
logoutButton.addEventListener('click', async () => {
  logoutButton.disabled = true;
  const { error } = await supabase.auth.signOut();
  if (error) { message.textContent = 'Unable to log out. Please try again.'; logoutButton.disabled = false; return; }
  location.replace('login.html');
});
loadDashboard().catch(() => { welcome.textContent = 'Unable to load dashboard'; accountInfo.textContent = 'Check your connection and database setup.'; });
