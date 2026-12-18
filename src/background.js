import { ext } from './shared/extension.js';
import { lookupTournament } from './lib/import.js';
import { TYPE_LABEL } from './lib/stats.js';
import { runSync } from './lib/sync.js';
import { getRecap, setRecap, getSession, setSession, archiveRecap, hasRecapData } from './lib/store.js';

const SYNC_COOLDOWN_MS = 10 * 60 * 1000;
const TCGPLUS_ORIGIN = 'https://www.bandai-tcg-plus.com';
const PAGES = { openStats: 'src/stats/stats.html', openCard: 'src/card/card.html' };

let running = null;

function isRecent(iso) {
  const at = Date.parse(iso ?? '');
  return Number.isFinite(at) && Date.now() - at < SYNC_COOLDOWN_MS;
}

function fromExtensionPage(sender) {
  return sender.id === ext().runtime.id && typeof sender.url === 'string' && sender.url.startsWith(ext().runtime.getURL(''));
}

function fromTcgplus(sender) {
  if (sender.id !== ext().runtime.id || !sender.tab) return false;
  try {
    return (sender.origin ?? new URL(sender.url).origin) === TCGPLUS_ORIGIN;
  } catch {
    return false;
  }
}

function textOrNull(value) {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function markNeedsTcgplus() {
  return setRecap({ sync: { state: 'signed_out', error: null } });
}

async function startSync() {
  if (running) return { ok: false, reason: 'running' };
  const controller = new AbortController();
  running = controller;
  try {
    const session = await getSession();
    if (!session?.token) {
      await markNeedsTcgplus();
      return { ok: false, reason: 'signed_out' };
    }
    const year = new Date().getFullYear();
    const previous = await getRecap();
    if (previous.year !== year && hasRecapData(previous)) await archiveRecap(previous);
    await setRecap({ sync: { state: 'syncing', done: 0, total: 0, error: null } });
    const result = await runSync({
      token: session.token,
      year,
      previous,
      playerName: session.userName ?? previous.playerName,
      signal: controller.signal,
      onProgress: ({ done, total }) => {
        setRecap({ sync: { state: 'syncing', done, total } }).catch(() => {});
      }
    });
    if (result.sync.error?.kind === 'signed_out') {
      await setSession({ ...session, token: null, seenAt: new Date().toISOString() });
    }
    await setRecap(result);
    return { ok: true, state: result.sync.state };
  } catch {
    await setRecap({ sync: { state: 'failed', error: { kind: 'unknown', at: new Date().toISOString() } } }).catch(() => {});
    return { ok: false, reason: 'unknown' };
  } finally {
    running = null;
  }
}

async function onSession(message) {
  const session = { token: textOrNull(message.token), userName: textOrNull(message.userName), seenAt: new Date().toISOString() };
  if (session.token && session.userName && typeof message.membership === 'string') {
    const id = message.membership.toUpperCase().replace(/[ -]/g, '');
    if (/^[A-Z0-9]{4,32}$/.test(id)) session.membership = id;
  }
  if (session.token && session.userName && !session.membership) {
    const previous = await getSession();
    if (previous?.token === session.token && previous.userName === session.userName && previous.membership)
      session.membership = previous.membership;
  }
  await setSession(session);
  if (!session.token) return { ok: true };
  const recap = await getRecap();
  if (session.userName && session.userName !== recap.playerName && !running) {
    if (recap.playerName && hasRecapData(recap)) {
      await ext().storage.local.set({ ['account:' + JSON.stringify([recap.playerName, recap.year])]: recap });
      const key = 'account:' + JSON.stringify([session.userName, new Date().getFullYear()]);
      const saved = (await ext().storage.local.get(key))[key];
      await setRecap({ playerName: session.userName, events: saved?.events ?? [], year: new Date().getFullYear(), syncedAt: null,
        sync: { state: 'idle', lastSuccessAt: null, keptCount: 0, error: null } });
      startSync();
      return { ok: true, syncing: true };
    }
    await setRecap({ playerName: session.userName });
  }
  if (running) return { ok: true };
  if (!isRecent(recap.sync.lastSuccessAt)) {
    startSync();
    return { ok: true, syncing: true };
  }
  if (recap.sync.state === 'signed_out') await setRecap({ sync: { state: 'idle', error: null } });
  return { ok: true };
}

async function onManualSync() {
  if (running) return { ok: false, reason: 'running' };
  const recap = await getRecap();
  if (isRecent(recap.sync.lastSuccessAt)) return { ok: false, reason: 'cooldown' };
  const session = await getSession();
  if (!session?.token) {
    await markNeedsTcgplus();
    return { ok: false, reason: 'signed_out' };
  }
  startSync();
  return { ok: true };
}

async function importTournament(message) {
  if (running) return { ok: false, reason: 'running' };
  const controller = new AbortController();
  running = controller;
  try {
    const session = await getSession();
    if (!session?.token) return { ok: false, reason: 'signed_out' };
    const recap = await getRecap();
    if (session.userName && recap.playerName && session.userName !== recap.playerName)
      return { ok: false, reason: 'account' };
    if (recap.year !== new Date().getFullYear()) return { ok: false, reason: 'year' };
    if (recap.events.some(e => String(e.id) === message.id)) return { ok: false, reason: 'duplicate' };
    if (message.type === 'previewTournament') {
      const result = await lookupTournament(session.token, message.id, recap.year, controller.signal);
      if (!result.ok) return result;
      await ext().storage.session.set({ tournamentPreview: {
        event: result.event, player: session.userName, seen: session.seenAt
      } });
      return result;
    }
    const { tournamentPreview: preview } = await ext().storage.session.get('tournamentPreview');
    if (!preview || String(preview.event.id) !== message.id || preview.player !== session.userName ||
        preview.seen !== session.seenAt || !Object.hasOwn(TYPE_LABEL, message.format))
      return { ok: false, reason: 'expired' };
    const event = { ...preview.event, type: message.format, manual: true, isNew: true };
    const events = [...recap.events, event].sort((a,b) => a.date.localeCompare(b.date));
    const name = session.userName ?? recap.playerName;
    await setRecap({ events, playerName: name, sync: { keptCount: events.length } });
    await ext().storage.session.set({ tournamentPreview: null });
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: error.kind ?? 'error' };
  } finally {
    running = null;
  }
}

async function handle(message, sender) {
  if (message?.type === 'tcgplusSession' && fromTcgplus(sender)) return onSession(message);
  if (!fromExtensionPage(sender)) return { ok: false, reason: 'ignored' };
  switch (message?.type) {
    case 'previewTournament':
    case 'importTournament':
      return importTournament(message);
    case 'sync':
      return onManualSync();
    case 'stop':
      running?.abort();
      return { ok: true, stopping: Boolean(running) };
    case 'openStats':
    case 'openCard':
      await ext().tabs.create({ url: ext().runtime.getURL(PAGES[message.type]) });
      return { ok: true };
    default:
      return { ok: false, reason: 'unknown_message' };
  }
}

ext().runtime.onMessage.addListener((message, sender, sendResponse) => {
  handle(message, sender).then(sendResponse, () => sendResponse({ ok: false, reason: 'error' }));
  return true;
});

getRecap()
  .then((recap) => {
    if (recap.sync.state === 'syncing' && !running) {
      return setRecap({ sync: { state: 'failed', error: { kind: 'unknown', at: new Date().toISOString() } } });
    }
  })
  .catch(() => {});
