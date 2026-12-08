import { supabase } from './supabase.js';
const form=document.querySelector('#apply-form'),message=document.querySelector('#apply-message'),title=document.querySelector('#job-title');
const jobId=new URLSearchParams(location.search).get('job');let jobAvailable=false;
async function init(){
 const {data:{user}}=await supabase.auth.getUser();if(!user){location.replace('login.html');return;}
 if(!jobId)throw new Error('No job was selected.');
 const {data:profile,error:pe}=await supabase.from('profiles').select('role').eq('id',user.id).single();
 if(pe||profile?.role!=='job_seeker')throw new Error('A job-seeker account is required.');
 const {data:job,error}=await supabase.from('jobs').select('id,title').eq('id',jobId).eq('status','open').maybeSingle();
 if(error||!job)throw new Error('This job is unavailable.');title.textContent=job.title;jobAvailable=true;
}
form.addEventListener('submit',async event=>{
 event.preventDefault();const button=form.querySelector('button');button.disabled=true;message.textContent='Submitting application...';let uploadedPath=null;
 try{
  if(!jobAvailable)throw new Error('The job is not available.');
  const {data:{user}}=await supabase.auth.getUser();if(!user)throw new Error('Please log in again.');
  const file=form.elements.resume.files[0];const applicationId=crypto.randomUUID();let resumePath=null;
  if(file){
   if(file.type!=='application/pdf'||!file.name.toLowerCase().endsWith('.pdf')||file.size>5*1024*1024||file.size===0)throw new Error('Choose a valid PDF under 5 MB.');
   resumePath=`${user.id}/${applicationId}.pdf`;
   const {error}=await supabase.storage.from('resumes').upload(resumePath,file,{contentType:'application/pdf',upsert:false});if(error)throw error;uploadedPath=resumePath;
  }
  const payload={job_id:jobId,applicant_id:user.id,cover_letter:form.elements.coverLetter.value.trim()||null};
  if(resumePath) {payload.id=applicationId;payload.resume_path=resumePath;}
  const {error}=await supabase.from('applications').insert(payload);if(error)throw error;
  uploadedPath=null;form.reset();message.textContent='Application submitted successfully! ';
  const a=document.createElement('a');a.href='applications.html';a.textContent='Track your application';message.append(a);
 }catch(error){
  if(uploadedPath)await supabase.storage.from('resumes').remove([uploadedPath]).catch(()=>{});
  message.textContent=error.code==='23505'?'You have already applied for this job.':(error.message||'Could not submit application.');
 }finally{button.disabled=false;}
});
init().catch(error=>{form.hidden=true;message.textContent=error.message||'Unable to load this job.';});
