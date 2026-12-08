import { supabase } from './supabase.js';
const container=document.querySelector('#job-details'),message=document.querySelector('#job-message');
function addText(parent,tag,text){const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;}
async function loadJob(){
 const id=new URLSearchParams(location.search).get('id');if(!id){container.replaceChildren();message.textContent='No job was specified.';return;}
 const {data:job,error}=await supabase.from('jobs').select('id,title,description,location,employment_type,salary_min,salary_max,created_at,businesses(name,description,location,website)').eq('id',id).eq('status','open').maybeSingle();
 if(error||!job){container.replaceChildren();message.textContent='This job is unavailable or has closed.';return;}
 container.replaceChildren();addText(container,'h1',job.title);addText(container,'h2',job.businesses?.name||'Employer');
 addText(container,'p',[job.location,job.employment_type].filter(Boolean).join(' · '));
 if(job.salary_min!=null||job.salary_max!=null)addText(container,'p',`Salary range: ${[job.salary_min,job.salary_max].filter(v=>v!=null).join(' – ')}`);
 addText(container,'h2','Job description');addText(container,'p',job.description);
 if(job.businesses?.description){addText(container,'h2','About the company');addText(container,'p',job.businesses.description);}
 if(job.businesses?.website){try{const url=new URL(job.businesses.website);if(['https:','http:'].includes(url.protocol)){const a=document.createElement('a');a.href=url.href;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Visit company website';container.append(a);}}catch{}}
 const button=addText(container,'button','Apply for this job');button.type='button';
 button.addEventListener('click',async()=>{const {data:{user}}=await supabase.auth.getUser();if(!user){location.href='login.html';return;}
 const {data:profile,error}=await supabase.from('profiles').select('role').eq('id',user.id).single();
 if(error||profile?.role!=='job_seeker'){message.textContent='Log in with a job-seeker account to apply.';return;}
 location.href=`apply.html?job=${encodeURIComponent(job.id)}`;});
}
loadJob().catch(()=>{message.textContent='Unable to load this job.';});
