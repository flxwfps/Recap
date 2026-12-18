import {ownMembership} from '../lib/tcgplus.js';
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
let membership='', generation=0;
const number=()=>membership;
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
function updateShareButton(){
  const consent=$('agree');
  $('send').disabled=busy || !data || consent.disabled || !consent.checked ||
    number()!==data.membership || !/^[A-Z0-9]{4,32}$/.test(number());
}
$('agree').onchange=updateShareButton;
function preview(){
  $('agree').checked=false;
  $('agree').disabled=!data || !membership;
  updateShareButton();
  $('player').hidden=false;
  $('player').textContent=data ? 'Saved 2026 results for '+data.displayName : reason;
  $('breakdown').hidden=!data;
  $('rows').replaceChildren();
  if(!data){
    $('preview').textContent='Your membership number, name and tournament results will appear here after sync.';
    return;
  }
  data.membership=number();
  const totals=['wins','losses','draws'].map(k=>data.events.reduce((sum,e)=>sum+e[k],0));
  $('preview').textContent=data.events.length+' events  ·  '+totals[0]+'W  '+totals[1]+'L  '+totals[2]+'D';
  for(const e of data.events){
    const tr=document.createElement('tr');
    const label=e.type.replaceAll('_',' ').replace(/\b[a-z]/g,c=>c.toUpperCase());
    const values=[e.date.slice(5).replace('-','/'),label,[e.wins,e.losses,e.draws].join('–'),
      e.rank==null?'—':'#'+e.rank];
    values.forEach((value,i)=>{
      const td=document.createElement('td');
      td.textContent=value;
      if(i===1){
        const note=document.createElement('small');
        note.textContent=['#'+e.id,e.adjusted?'Edited':'',e.manual?'Manual':''].filter(Boolean).join(' · ');
        td.append(note);
      }
      tr.append(td);
    });
    $('rows').append(tr);
  }
}
// A new tab also runs the current content script after an extension reload.
const lookups=new Map();
async function readProfile(player){
  const tabs=ext().tabs;
  if(!tabs?.create)return '';
  const tab=await tabs.create({url:'https://www.bandai-tcg-plus.com/others',active:false});
  for(let i=0;i<30;i++){
    const result=await tabs.sendMessage(tab.id,{type:'recapProfile',player},{frameId:0}).catch(()=>null);
    if(result?.membership){
      const state=await tabs.get(tab.id).catch(()=>null);
      if(state && !state.active)await tabs.remove(tab.id).catch(()=>{});
      return result.membership;
    }
    await new Promise(resolve=>setTimeout(resolve,500));
  }
  return '';
}
function lookup(player){
  if(!lookups.has(player))lookups.set(player,readProfile(player).catch(()=>''));
  return lookups.get(player);
}
async function refresh(){
  if(busy)return;
  const current=++generation;
  membership='';
  $('send').disabled=$('agree').disabled=true;
  $('agree').checked=false;
  $('connect').hidden=true;
  $('identity').textContent='Checking TCG+ account...';
  let next;
  try {next=await snapshot();}
  catch {next=null;reason='Could not read your results. Reload Recap and try again.';}
  if(current!==generation || busy)return;
  data=next;
  preview();
  if(!next){$('identity').textContent='';$('connect').hidden=false;return;}
  const session=await getSession();
  let id=session?.token && session.userName===next.displayName ? session.membership : '';
  if(!id)id=await lookup(next.displayName);
  if(current!==generation || busy)return;
  if(!id && session?.token && session.userName===next.displayName){
    id=await ownMembership(session.token,next.events[0].id,{signal:AbortSignal.timeout(5000)}).catch(()=>'');
  }
  if(current!==generation || busy)return;
  membership=/^[A-Z0-9]{4,32}$/.test(id)?id:'';
  $('identity').textContent=membership?'TCG+ #'+membership:'Sign in to TCG+ with the account shown here.';
  $('connect').hidden=!!membership;
  preview();
}
ext().storage.onChanged?.addListener((changes,area)=>{
  if(area==='session'||(area==='local' && Object.keys(changes).some(k=>!k.startsWith(prefix)))) refresh();
});
await refresh();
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
  $('send').disabled=$('agree').disabled=true;
  try {
    await permission();
    if(body!==JSON.stringify(await snapshot()))throw new Error('Results changed. Reload and review before sharing.');
    const existing=(await local.get(id))[id];
    const key=existing?.key ?? generate();
    if(!existing)await local.set({[id]:{key}});
    await request(key,body);
    await local.set({[id]:{key,confirmed:true,player:data.displayName}});
    $('status').textContent='Shared. Your results are saved.';
  } catch(error){$('status').textContent=error.message;}
  finally{busy=false;await refresh();await saved();}
};
