import {ext} from '../shared/extension.js';
import {getResults} from '../lib/drops.js';
import {getSession} from '../lib/store.js';
import {contribution} from './payload.js';
const api='https://recap.laughtale.ca/v1/season/2026';
const local=ext().storage.local, $=id=>document.getElementById(id);
const prefix='community:2026:';
const generate=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
async function permission(){
  if(!await ext().permissions.request({origins:['https://recap.laughtale.ca/*']}))
    throw new Error('Allow access to recap.laughtale.ca to share or delete results.');
}
async function request(key,body) {
  const response=await fetch(api,{method:body?'PUT':'DELETE',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',
    headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body,signal:AbortSignal.timeout(20000)});
  if(response.status===429) throw new Error('Too many requests. Wait a minute and retry.');
  if(response.status===400) throw new Error('Check your number and event records. The server rejected this submission.');
  if(response.status===409) throw new Error('This number cannot be updated here. Use the browser that first shared it.');
  if(response.status!==204) throw new Error('Could not confirm the change. Check your connection and try again.');
}
const number=()=>$('number').value.toUpperCase().replace(/[ -]/g,'');
async function snapshot(){
  const recap=await getResults(), session=await getSession();
  if(!session?.token || !session.userName || recap.playerName!==session.userName ||
    recap.sync.state!=='idle' || !recap.sync.lastSuccessAt || recap.syncedAt!==recap.sync.lastSuccessAt) return null;
  const data=contribution(recap,number());
  return data.events.length ? data : null;
}
let data=await snapshot().catch(()=>null);
function preview(){
  $('agree').checked=false;
  if(!data){$('player').textContent='Sign in and complete a 2026 sync, then reopen this page.';return;}
  data.membership=number();
  $('player').textContent=data.displayName+' / '+data.events.length+' events';
  $('preview').textContent=JSON.stringify(data,null,2);
  $('send').disabled=!/^[A-Z0-9]{4,32}$/.test(number());
}
$('number').oninput=preview;
preview();
async function saved(){
  $('saved').replaceChildren();
  for(const [id,value] of Object.entries(await local.get(null))){
    if(!id.startsWith(prefix)) continue;
    const button=document.createElement('button');
    button.className='btn-secondary';
    button.textContent=(value.confirmed?'Delete shared results ending in ':'Clear unconfirmed submission ending in ')+id.slice(-4);
    button.onclick=async()=>{
      if(!confirm('Delete this contribution from the community database?'))return;
      button.disabled=true;
      try{
        await permission();
        await request(value.key);
        await local.remove(id);
        $('status').textContent='Deletion complete. Your local results are unchanged.';
        await saved();
      }catch{button.disabled=false;$('status').textContent='Deletion could not be confirmed. Please retry.';}
    };
    $('saved').append(button);
  }
}
await saved();
$('form').onsubmit=async e=>{
  e.preventDefault();
  if(!data || !$('agree').checked || number()!==data.membership || $('send').disabled)return;
  const body=JSON.stringify(data),id=prefix+data.membership;
  $('send').disabled=$('number').disabled=true;
  try {
    await permission();
    if(body!==JSON.stringify(await snapshot()))throw new Error('Results changed. Reload and review before sharing.');
    const existing=(await local.get(id))[id];
    const key=existing?.key ?? generate();
    if(!existing)await local.set({[id]:{key}});
    await request(key,body);
    await local.set({[id]:{key,confirmed:true}});
    $('status').textContent='Shared. Revisit this page to update or delete your contribution.';
  } catch(error){$('status').textContent=error.message;}
  finally{$('number').disabled=false;preview();await saved();}
};
