import { supabase } from './supabase.js';
const form = document.querySelector('#job-form'); const message = document.querySelector('#job-message'); let businessId = null;
async function init() {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) { location.replace('login.html'); return; }
  const { data: profile, error: pe } = await supabase.from('profiles').select('role').eq('id', user.id).single();
  if (pe || profile?.role !== 'employer') { form.hidden = true; message.textContent = 'An employer account is required.'; return; }
  const { data: business, error } = await supabase.from('businesses').select('id').eq('owner_id', user.id).limit(1).maybeSingle();
  if (error) throw error;
  if (!business) { form.hidden = true; message.textContent = 'Create your business profile first. '; const a=document.createElement('a'); a.href='business.html'; a.textContent='Create business profile'; message.append(a); return; }
  businessId = business.id;
}
form.addEventListener('submit', async event => {
  event.preventDefault(); const button=form.querySelector('button'); button.disabled=true; message.textContent='Publishing job...';
  try {
    if (!businessId) throw new Error('A business profile is required.');
    const minText=form.elements.salaryMin.value, maxText=form.elements.salaryMax.value;
    const min=minText===''?null:Number(minText), max=maxText===''?null:Number(maxText);
    if ((min!==null&&(!Number.isFinite(min)||min<0))||(max!==null&&(!Number.isFinite(max)||max<0))||(min!==null&&max!==null&&max<min)) throw new Error('Check your salary range.');
    const { error }=await supabase.from('jobs').insert({business_id:businessId,title:form.elements.title.value.trim(),description:form.elements.description.value.trim(),location:form.elements.location.value.trim()||null,employment_type:form.elements.employmentType.value,salary_min:min,salary_max:max});
    if(error) throw error; form.reset(); message.textContent='Job published successfully! ';
    const a=document.createElement('a'); a.href='jobs.html'; a.textContent='View job board'; message.append(a);
  } catch(error) { message.textContent=error.message||'Could not publish job.'; }
  finally { button.disabled=false; }
});
init().catch(()=>{form.hidden=true;message.textContent='Unable to load your account.';});
