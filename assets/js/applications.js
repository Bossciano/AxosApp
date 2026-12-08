import { supabase } from './supabase.js';
const list=document.querySelector('#applications-list'),message=document.querySelector('#applications-message');
async function loadApplications(){
 const {data:{user}}=await supabase.auth.getUser();if(!user){location.replace('login.html');return;}
 const {data,error}=await supabase.from('applications').select('id,status,created_at,jobs(id,title,location,businesses(name))').eq('applicant_id',user.id).order('created_at',{ascending:false});
 if(error)throw error;list.replaceChildren();
 if(!data?.length){message.textContent='You have not applied for any jobs yet.';return;}
 message.textContent=`${data.length} application(s)`;
 for(const app of data){const card=document.createElement('article');card.className='job-card';
 const h=document.createElement('h2');h.textContent=app.jobs?.title||'Job unavailable';card.append(h);
 for(const text of [app.jobs?.businesses?.name||'Employer',`Status: ${app.status}`,`Applied: ${new Date(app.created_at).toLocaleDateString()}`]){const p=document.createElement('p');p.textContent=text;card.append(p);}
 list.append(card);}
}
loadApplications().catch(()=>{message.textContent='Unable to load applications. Please try again.';});
