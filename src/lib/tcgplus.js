import { isHistoryShape, parseHistory } from './rounds.js';

export const API_BASE = 'https://api.bandai-tcg-plus.com';
export const PAGE_SIZE = 100;

export class TcgplusError extends Error {
  constructor(kind, message) {
    super(message);
    this.name = new.target.name;
    this.kind = kind;
  }
}

export class SignedOutError extends TcgplusError {
  constructor(message = 'TCG+ sign-in expired') {
    super('signed_out', message);
  }
}

export class OfflineError extends TcgplusError {
  constructor(message = 'Could not reach TCG+') {
    super('offline', message);
  }
}

export class ChangedError extends TcgplusError {
  constructor(message = 'TCG+ answered in an unexpected shape') {
    super('changed', message);
  }
}

export class ServerError extends TcgplusError {
  constructor(status) {
    super('unknown', `TCG+ answered with status ${status}`);
    this.status = status;
  }
}

function abortError(signal) {
  return signal.reason instanceof Error ? signal.reason : new DOMException('Sync stopped', 'AbortError');
}

async function getJson(path, token, { fetchImpl = globalThis.fetch, signal } = {}) {
  if (signal?.aborted) throw abortError(signal);
  let response;
  try {
    response = await fetchImpl(API_BASE + path, {
      method: 'GET',
      headers: { 'X-Authentication': token ?? '', Accept: 'application/json' },
      signal
    });
  } catch {
    if (signal?.aborted) throw abortError(signal);
    throw new OfflineError();
  }
  if (response.status === 401 || response.status === 403) throw new SignedOutError();
  if (response.status === 404 || response.status === 410)
    throw new ChangedError(`TCG+ answered with status ${response.status}`);
  if (!response.ok) throw new ServerError(response.status);
  try {
    return await response.json();
  } catch {
    if (signal?.aborted) throw abortError(signal);
    throw new ChangedError('TCG+ answered with something that is not JSON');
  }
}

export function eventListPath(offset) {
  const query = `favorite=0&game_title_id=&limit=${PAGE_SIZE}&offset=${offset}&past_event_display_flg=1&selected_tab=3`;
  return `/api/user/my/event?${query}`;
}

export async function listMyEvents(token, { fetchImpl, signal, beforeRequest } = {}) {
  const events = [];
  let offset = 0;
  let total = Infinity;
  while (offset < total) {
    if (beforeRequest) await beforeRequest();
    const json = await getJson(eventListPath(offset), token, { fetchImpl, signal });
    const page = json?.success;
    if (!page || !Array.isArray(page.events) || !Number.isFinite(Number(page.total))) {
      throw new ChangedError('Event list has an unexpected shape');
    }
    total = Number(page.total);
    events.push(...page.events);
    if (page.events.length === 0) break;
    offset += page.events.length;
  }
  return events;
}

export async function getHistory(token, eventId, { fetchImpl, signal } = {}) {
  const json = await getJson(`/api/user/event/${encodeURIComponent(eventId)}/history`, token, {
    fetchImpl,
    signal
  });
  if (!isHistoryShape(json?.success)) throw new ChangedError('Match history has an unexpected shape');
  return parseHistory(json.success);
}

// Read only the signed-in player's field. Never search the round or opponent lists.
export async function ownMembership(token, eventId, options = {}) {
  const json = await getJson('/api/user/event/' + encodeURIComponent(eventId) + '/history', token, options);
  const value = json?.success?.user?.membership_number;
  if (typeof value !== 'string') return '';
  const number = value.toUpperCase().replace(/[ -]/g, '');
  return /^[A-Z0-9]{4,32}$/.test(number) ? number : '';
}
