import { supabase } from './supabase.js';
const list=document.querySelector('#notification-list'),message=document.querySelector('#notification-message');
async function loadNotifications(userId){
 const {data,error}=await supabase.from('notifications').select('id,type,message,read_at,created_at').eq('user_id',userId).order('created_at',{ascending:false}).limit(50);if(error)throw error;
 list.replaceChildren();message.textContent=data.length?`${data.filter(n=>!n.read_at).length} unread notification(s)`:'You have no notifications yet.';
 for(const n of data){const card=document.createElement('article');card.className='job-card';
 for(const [tag,text] of [['h2',n.type.replaceAll('_',' ')],['p',n.message],['p',new Date(n.created_at).toLocaleString()]]){const e=document.createElement(tag);e.textContent=text;card.append(e);}
 if(!n.read_at){const button=document.createElement('button');button.type='button';button.textContent='Mark as read';card.append(button);button.addEventListener('click',async()=>{button.disabled=true;const {error}=await supabase.from('notifications').update({read_at:new Date().toISOString()}).eq('id',n.id).is('read_at',null);if(error){message.textContent='Could not mark notification as read.';button.disabled=false;return;}await loadNotifications(userId);});}
 list.append(card);}
}
async function init(){const {data:{user}}=await supabase.auth.getUser();if(!user){location.replace('login.html');return;}await loadNotifications(user.id);
 const channel=supabase.channel('my-notifications').on('postgres_changes',{event:'INSERT',schema:'public',table:'notifications',filter:`user_id=eq.${user.id}`},()=>loadNotifications(user.id).catch(()=>{message.textContent='Unable to refresh notifications.';})).subscribe();
 window.addEventListener('pagehide',()=>{supabase.removeChannel(channel);},{once:true});
}
init().catch(()=>{message.textContent='Unable to load notifications.';});
