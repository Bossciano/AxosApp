import { supabase } from './supabase.js';
const form = document.querySelector('#business-form');
const message = document.querySelector('#business-message');
async function init() {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) { location.replace('login.html'); return; }
  const { data: profile, error: pe } = await supabase.from('profiles').select('role').eq('id', user.id).single();
  if (pe || profile?.role !== 'employer') { form.hidden = true; message.textContent = 'An employer account is required.'; return; }
  const { data, error } = await supabase.from('businesses').select('*').eq('owner_id', user.id).limit(1).maybeSingle();
  if (error) { message.textContent = 'Could not load business profile.'; return; }
  if (data) {
    form.elements.name.value = data.name || ''; form.elements.description.value = data.description || '';
    form.elements.website.value = data.website || ''; form.elements.location.value = data.location || '';
    form.dataset.businessId = data.id;
  }
}
form.addEventListener('submit', async event => {
  event.preventDefault(); const button = form.querySelector('button'); button.disabled = true; message.textContent = 'Saving...';
  try {
    const { data: { user } } = await supabase.auth.getUser(); if (!user) throw new Error('Please log in again.');
    const values = { owner_id: user.id, name: form.elements.name.value.trim(), description: form.elements.description.value.trim() || null, website: form.elements.website.value.trim() || null, location: form.elements.location.value.trim() || null };
    const businessId = form.dataset.businessId;
    const result = businessId
      ? await supabase.from('businesses').update(values).eq('id', businessId).eq('owner_id', user.id).select('id').single()
      : await supabase.from('businesses').insert(values).select('id').single();
    if (result.error) throw result.error;
    form.dataset.businessId = result.data.id; message.textContent = 'Business profile saved successfully.';
  } catch (error) { message.textContent = error.message || 'Could not save profile.'; }
  finally { button.disabled = false; }
});
init().catch(() => { message.textContent = 'Unable to load your account.'; });
