import { supabase } from './supabase.js';
const select=document.querySelector('#job-select'),list=document.querySelector('#applicants-list'),message=document.querySelector('#applicants-message');
function el(tag,text){const n=document.createElement(tag);n.textContent=text;return n;}
async function loadJobs(){
 const {data:{user}}=await supabase.auth.getUser();if(!user){location.replace('login.html');return;}
 const {data:profile,error:pe}=await supabase.from('profiles').select('role').eq('id',user.id).single();if(pe||profile?.role!=='employer')throw new Error('An employer account is required.');
 const {data,error}=await supabase.from('jobs').select('id,title,status').order('created_at',{ascending:false});if(error)throw error;
 select.replaceChildren();for(const job of data||[]){const o=document.createElement('option');o.value=job.id;o.textContent=`${job.title} (${job.status})`;select.append(o);}
 if(!data?.length){message.textContent='You have not posted any jobs yet.';return;}await loadApplicants(select.value);
}
async function loadApplicants(jobId){
 list.replaceChildren();message.textContent='Loading applicants...';
 const {data,error}=await supabase.from('applications').select('id,status,cover_letter,resume_path,created_at,profiles:applicant_id(full_name,location,bio,skills)').eq('job_id',jobId).order('created_at',{ascending:false});
 if(error)throw error;if(!data?.length){message.textContent='No applications for this job yet.';return;}message.textContent=`${data.length} applicant(s)`;
 for(const app of data){
  const card=el('article','');card.className='job-card';card.append(el('h2',app.profiles?.full_name||'Applicant'),el('p',`Status: ${app.status}`));
  if(app.profiles?.location)card.append(el('p',app.profiles.location));if(app.cover_letter)card.append(el('p',app.cover_letter));
  const s=document.createElement('select');for(const status of ['submitted','viewed','shortlisted','rejected']){const o=document.createElement('option');o.value=status;o.textContent=status;s.append(o);}s.value=app.status;card.append(s);
  const update=el('button','Update status');update.type='button';card.append(update);
  update.addEventListener('click',async()=>{update.disabled=true;try{const {error}=await supabase.from('applications').update({status:s.value}).eq('id',app.id);if(error)throw error;app.status=s.value;message.textContent='Application status updated.';}catch(e){message.textContent=e.message||'Could not update status.';}finally{update.disabled=false;}});
  if(app.resume_path){const resume=el('button','View resume');resume.type='button';card.append(resume);resume.addEventListener('click',async()=>{resume.disabled=true;try{const {data,error}=await supabase.storage.from('resumes').createSignedUrl(app.resume_path,60);if(error)throw error;const opened=window.open(data.signedUrl,'_blank','noopener,noreferrer');if(!opened)message.textContent='Pop-up blocked. Allow pop-ups to open the resume.';}catch{message.textContent='Unable to access this resume.';}finally{resume.disabled=false;}});}
  list.append(card);
 }
}
select.addEventListener('change',()=>loadApplicants(select.value).catch(()=>{message.textContent='Unable to load applicants.';}));
loadJobs().catch(e=>{message.textContent=e.message||'Unable to load your jobs.';});
