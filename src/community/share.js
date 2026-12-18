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
let reason='', data=null, busy=false;
async function snapshot(){
  const recap=await getResults(), session=await getSession();
  reason='';
  if(session?.userName && recap.playerName!==session.userName)
    reason='Account changed. Sync the current player in My Stats.';
  else if(recap.sync.state==='syncing') reason='Sync in progress.';
  else if(!recap.playerName?.trim() || !['idle','signed_out'].includes(recap.sync.state) ||
          !recap.sync.lastSuccessAt || recap.syncedAt!==recap.sync.lastSuccessAt)
    reason=session?.token ? 'Open My Stats and click Sync now.' :
      'No complete sync available. Sign in to TCG+, refresh its tab, then sync in My Stats.';
  if(reason) return null;
  const result=contribution(recap,number());
  if(!result.events.length) reason='No eligible 2026 events found.';
  return reason ? null : result;
}
function preview(){
  $('agree').checked=false;
  $('agree').disabled=!data;
  $('send').disabled=!data || !/^[A-Z0-9]{4,32}$/.test(number());
  $('player').hidden=false;
  $('player').textContent=data ? 'Saved 2026 results for '+data.displayName : reason;
  const fields='Display name, membership number and 2026 tournament records, including dates, event IDs, placements, Top Cut and edits.';
  if(!data){
    $('preview').textContent=fields+' Nothing will be sent until your results are ready.';
    return;
  }
  data.membership=number();
  const rows=data.events.map(e=>[
    e.date+' · '+e.type.replaceAll('_',' ')+' #'+e.id,
    e.wins+'W '+e.losses+'L '+e.draws+'D',
    e.rank==null?'Unranked':'Place '+e.rank,
    e.cutWins==null?'No cut recorded':'Top Cut '+e.cutWins+'–'+e.cutLosses,
    e.adjusted?'Edited':'Unedited',e.manual?'Manual':'Synced'
  ].join(' · '));
  $('preview').textContent=[data.displayName+' · '+(data.membership||'Enter your player number')+' · '+rows.length+' events',...rows].join('\n');
}
async function refresh(){
  if(busy)return;
  try {data=await snapshot();}
  catch {data=null;reason='Could not read your results. Reload Recap and try again.';}
  preview();
}
$('number').oninput=preview;
await refresh();
ext().storage.onChanged?.addListener((changes,area)=>{
  if(area==='session'||(area==='local' && Object.keys(changes).some(k=>!k.startsWith(prefix)))) refresh();
});
async function saved(){
  $('saved').replaceChildren();
  for(const [id,value] of Object.entries(await local.get(null))){
    if(!id.startsWith(prefix)) continue;
    const button=document.createElement('button');
    button.className='remove';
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
  busy=true;
  $('send').disabled=$('number').disabled=true;
  try {
    await permission();
    if(body!==JSON.stringify(await snapshot()))throw new Error('Results changed. Reload and review before sharing.');
    const existing=(await local.get(id))[id];
    const key=existing?.key ?? generate();
    if(!existing)await local.set({[id]:{key}});
    await request(key,body);
    await local.set({[id]:{key,confirmed:true}});
    $('status').textContent='Shared. Your results are saved.';
  } catch(error){$('status').textContent=error.message;}
  finally{busy=false;$('number').disabled=false;await refresh();await saved();}
};
