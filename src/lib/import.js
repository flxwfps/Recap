import { listMyEvents, getHistory } from './tcgplus.js';
import { classifyEvent, recapCandidate, eventYear } from './classify.js';

export function tournamentId(link) {
  try {
    const url = new URL(link);
    if (!['https://www.bandai-tcg-plus.com','https://bandai-tcg-plus.com'].includes(url.origin)
        || url.username || url.password) return null;
    return /^\/(?:my_event|event)\/([1-9]\d*)\/?$/.exec(url.pathname)?.[1] ?? null;
  } catch { return null; }
}

export async function lookupTournament(token, id, year, signal) {
  if (typeof id !== 'string' || !/^[1-9]\d*$/.test(id)) return { ok:false, reason:'link' };
  const wait = () => new Promise(resolve => setTimeout(resolve, 700));
  let first = true;
  const listed = await listMyEvents(token, { signal, beforeRequest: async () => {
    if (!first) await wait();
    first = false;
  } });
  const entry = listed.find(e => e && String(e.id) === id);
  if (!entry) return { ok:false, reason:'missing' };
  if (eventYear(entry) !== year) return { ok:false, reason:'year' };
  const type = classifyEvent(entry);
  const candidate = recapCandidate(entry, year, type || 'unclassified');
  if (!candidate) return { ok:false, reason:'ineligible' };
  await wait();
  const history = await getHistory(token, entry.id, { signal });
  if (!history.rounds.length) return { ok:false, reason:'empty' };
  return { ok:true, event:{ ...candidate, type, ...history } };
}
