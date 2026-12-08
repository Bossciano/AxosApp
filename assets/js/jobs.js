import { supabase } from './supabase.js';
const list=document.querySelector('#jobs-list'), message=document.querySelector('#jobs-message'), searchForm=document.querySelector('#search-form');
function addText(parent,tag,text){const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;}
async function loadJobs(term='') {
  list.replaceChildren(); message.textContent='Loading jobs...';
  const {data,error}=await supabase.from('jobs').select('id,title,description,location,employment_type,salary_min,salary_max,created_at,businesses(name,location)').eq('status','open').order('created_at',{ascending:false}).limit(100);
  if(error){message.textContent='Unable to load jobs. Please try again.';return;}
  const needle=term.trim().toLowerCase();
  const jobs=(data||[]).filter(job=>!needle||[job.title,job.location,job.businesses?.name,job.businesses?.location].some(v=>v?.toLowerCase().includes(needle)));
  if(!jobs.length){message.textContent='No matching jobs found.';return;}
  message.textContent=`${jobs.length} job(s) found.`;
  for(const job of jobs){
    const card=document.createElement('article');card.className='job-card';addText(card,'h2',job.title);addText(card,'p',job.businesses?.name||'Employer');
    addText(card,'p',[job.location||'Location not specified',job.employment_type||'Employment type not specified'].join(' · '));
    if(job.salary_min!=null||job.salary_max!=null)addText(card,'p',`Salary range: ${[job.salary_min,job.salary_max].filter(v=>v!=null).join(' – ')}`);
    addText(card,'p',job.description.slice(0,180)+(job.description.length>180?'…':''));
    const a=document.createElement('a');a.href=`job-details.html?id=${encodeURIComponent(job.id)}`;a.textContent='View job';card.append(a);list.append(card);
  }
}
searchForm.addEventListener('submit',e=>{e.preventDefault();loadJobs(searchForm.elements.search.value);});
loadJobs();
