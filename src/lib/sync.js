import { listMyEvents, getHistory } from './tcgplus.js';
import { recapCandidate } from './classify.js';

export const RECAP_VERSION = 1;

function stopReason(signal) {
  return signal.reason instanceof Error ? signal.reason : new DOMException('Sync stopped', 'AbortError');
}

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(stopReason(signal));
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(stopReason(signal));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function pacer(delayMs, signal) {
  let last = -Infinity;
  return async () => {
    const wait = last + delayMs - Date.now();
    if (wait > 0) await sleep(wait, signal);
    if (signal?.aborted) throw stopReason(signal);
    last = Date.now();
  };
}

function byDate(a, b) {
  return a.date.localeCompare(b.date) || String(a.id).localeCompare(String(b.id), 'en', { numeric: true });
}

function isObject(value) {
  return value !== null && typeof value === 'object';
}

function uniqueById(items) {
  return [...new Map(items.map((item) => [item.id, item])).values()];
}

function newnessCheck(previous, year) {
  if (!previous?.sync?.lastSuccessAt || previous.year !== year) return () => false;
  const previousWasComplete = previous.syncedAt === previous.sync.lastSuccessAt;
  const known = new Set((previous.events ?? []).filter((e) => previousWasComplete || !e.isNew).map((e) => e.id));
  return (id) => !known.has(id);
}

export async function runSync({
  token,
  year,
  previous = null,
  fetchImpl = globalThis.fetch,
  delayMs = 700,
  onProgress,
  signal,
  playerName,
  now = () => new Date()
}) {
  const sameYear = previous?.year === year && (!playerName || !previous.playerName || previous.playerName === playerName);
  const previousEvents = sameYear ? previous.events ?? [] : [];
  const reusable = new Map(previousEvents.filter((e) => (e.manual || e.rank != null) && e.rounds?.length > 0).map((e) => [String(e.id), e]));
  const isNew = newnessCheck(sameYear ? previous : null, year);
  const pace = pacer(delayMs, signal);
  const played = [];
  const processed = new Set();
  let candidates = null;

  const report = () => onProgress?.({ done: processed.size, total: candidates?.length ?? 0 });

  const storedRecap = () => ({
    year: previous?.year ?? year,
    syncedAt: previous?.syncedAt ?? null,
    events: previous?.events ?? []
  });

  const mergedRecap = (at) => {
    const candidateIds = new Set(candidates.map((c) => c.id));
    const kept = previousEvents.filter((e) => candidateIds.has(e.id) && !processed.has(e.id));
    return {
      year,
      syncedAt: at,
      events: [...played, ...kept].map((e) => ({ ...e, isNew: isNew(e.id) })).sort(byDate)
    };
  };

  const build = (outcome, error) => {
    const at = now().toISOString();
    const base = { version: RECAP_VERSION, playerName: playerName ?? previous?.playerName ?? null };
    const counts = { done: processed.size, total: candidates?.length ?? 0 };
    if (outcome === 'complete') {
      const events = played.map((e) => ({ ...e, isNew: isNew(e.id) })).sort(byDate);
      return {
        ...base,
        year,
        syncedAt: at,
        events,
        sync: { state: 'idle', ...counts, error: null, lastSuccessAt: at, keptCount: events.length }
      };
    }
    const mayReplaceStored = sameYear || !(previous?.events?.length > 0);
    const merged = mayReplaceStored && processed.size > 0 ? mergedRecap(at) : null;
    const partial = merged?.events.length > 0 ? merged : storedRecap();
    const kind = error?.kind ?? 'unknown';
    const state = outcome === 'stopped' ? 'idle' : kind === 'signed_out' && processed.size === 0 ? 'signed_out' : 'failed';
    return {
      ...base,
      ...partial,
      sync: {
        state,
        ...counts,
        error: outcome === 'stopped' ? null : { kind, at },
        lastSuccessAt: previous?.sync?.lastSuccessAt ?? null,
        keptCount: partial.events.length
      }
    };
  };

  try {
    const listed = await listMyEvents(token, { fetchImpl, signal, beforeRequest: pace });
    const imports = new Map(previousEvents.filter(e => e.manual && (!playerName || playerName === previous.playerName))
      .map(e => [String(e.id), e]));
    const current = listed.filter(isObject).map(e => {
      const manual = imports.get(String(e.id));
      if (!manual) return recapCandidate(e, year);
      imports.delete(String(e.id));
      const candidate = recapCandidate(e, year, manual.type);
      return candidate && { ...candidate, manual: true };
    }).filter(Boolean);
    // A manually confirmed event may disappear from the regular listing.
    candidates = uniqueById([...current, ...imports.values()]).sort(byDate);
    report();
    for (const candidate of candidates) {
      if (signal?.aborted) throw stopReason(signal);
      let history = reusable.get(String(candidate.id));
      if (!history) {
        await pace();
        history = await getHistory(token, candidate.id, { fetchImpl, signal });
      }
      if (history.rounds.length > 0) {
        played.push({ ...candidate, rank: history.rank, rounds: [...history.rounds] });
      }
      processed.add(candidate.id);
      report();
    }
    return build('complete');
  } catch (error) {
    if (signal?.aborted) return build('stopped');
    return build('failed', error);
  }
}
