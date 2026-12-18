import { tally } from '../lib/stats.js';
export function contribution(recap,membership) {
  return {membership,displayName:recap.playerName,season:2026,consent:'2026-v1',
    events:recap.events.filter(e=>recap.year===2026 && e.date.startsWith('2026-')).map(e=>{
      const {w,l,d}=tally([e]);
      return {id:String(e.id),date:e.date,type:e.type,wins:w,losses:l,draws:d,
        rank:e.cut ? e.cut.place ?? null : e.rank ?? null,
        cutWins:e.cut?.wins ?? null,cutLosses:e.cut ? Number(e.finish!=='1st') : null,
        adjusted:Boolean(e.original||e.cut),manual:Boolean(e.manual)};
    })};
}
