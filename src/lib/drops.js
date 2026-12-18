import { ext } from '../shared/extension.js';
import { resolveVenue } from './venues.js';
import { getRecap } from './store.js';

const PREFIX = 'drop:';
const ABSENT = 'absent:';

// Keep the original storage namespace across extension versions. Some
// responses use a numeric ID and others return the same ID as text.
function editKeys(recap, event, prefix = PREFIX) {
  const id = Number(event.id);
  const ids = Number.isSafeInteger(id) && String(id) === String(event.id) ? [id, String(id)] : [event.id];
  return ids.map(value => prefix + JSON.stringify([recap.playerName, recap.year, value]));
}

async function storeEdit(recap, event, prefix, value) {
  const keys = editKeys(recap, event, prefix);
  if (value === null) {
    for (const key of keys) await ext().storage.local.remove(key);
    return;
  }
  await ext().storage.local.set({ [keys[0]]: value });
}

export function applyDrop(original, last) {
  if (!Number.isInteger(last) || last < 1 || last > original.rounds.length) return original;
  return { ...original, original, rank: null, rounds: original.rounds.slice(0, last) };
}

export async function saveDrop(recap, event, last) {
  if (last === null) return storeEdit(recap, event, PREFIX, null);
  const original = event.original ?? event;
  if (applyDrop(original, last) === original) throw new RangeError('Invalid round');
  await storeEdit(recap, event, PREFIX, last);
}

// Attendance is independent of drop and result edits so restoring is lossless.
export async function setAbsent(recap, event, absent) {
  await storeEdit(recap, event, ABSENT, absent ? true : null);
}

// A qualifying placement only opens the editor; saved cut results establish playoffs.
export function canCut(event) {
  const { rank, type } = event.imported ?? event;
  return ['regional', 'championship_finals'].includes(type) &&
    Number.isInteger(rank) && rank >= 1 && rank <= 64;
}

// A saved match-only result can be reopened without inventing game scores.
export function cutFromScores(swiss, scores, place = null) {
  if (!Array.isArray(scores) || !scores.length || scores.length > 5) return null;
  let wins = 0;
  for (const score of scores) {
    if (['2-0', '2-1', 'W'].includes(score)) wins++;
    else if (!['0-2', '1-2', 'L'].includes(score) || wins !== scores.length - 1) return null;
  }
  if (wins === scores.length && wins < 5) return null;
  return { swiss, size: 32, wins, scores, place };
}

export function applyCut(raw, cut) {
  if (!canCut(raw) || !cut) return raw;
  const { swiss, size, wins, place } = cut;
  if (cut.scores !== undefined && (size !== 32 || cutFromScores(swiss, cut.scores)?.wins !== wins)) return raw;
  if (!Number.isInteger(swiss) || swiss < 1 || swiss > raw.rounds.length ||
      ![2,4,8,16,32,64,128,256].includes(size) ||
      !Number.isInteger(wins) || wins < 0 || wins > Math.log2(size)) return raw;
  const bracket = size / 2 ** wins;
  if (place != null && (!Number.isInteger(place) || place <= bracket / 2 || place > bracket)) return raw;
  const rounds = raw.rounds.slice(0, swiss);
  for (let i = 0; i < wins; i++) rounds.push('W');
  if (bracket > 1) rounds.push('L');
  const finish = bracket === 1 ? '1st' : bracket === 2 ? '2nd' : 'Top ' + bracket;
  return { ...raw, imported: raw, cut, rounds, finish, rank: place ?? bracket };
}

// A single adjustment slot prevents simultaneous DNF and Top Cut records.
export async function saveCut(recap, event, cut) {
  const raw = event.imported ?? event;
  if (raw.original || applyCut(raw, cut) === raw) throw new RangeError('Invalid Top Cut');
  await storeEdit(recap, raw, PREFIX, cut);
}

export async function getResults() {
  const recap = await getRecap();
  const keys = recap.events.map((event) => editKeys(recap, event));
  if (!keys.length) return { ...recap, absent: [] };
  const absentKeys = recap.events.map(event => editKeys(recap, event, ABSENT));
  const drops = await ext().storage.local.get([...keys, ...absentKeys].flat());
  const events = [];
  const absent = [];
  recap.events.forEach((raw, i) => {
    const event = resolveVenue(raw);
    const group = absentKeys[i].some(key => drops[key] === true) ? absent : events;
    const adjustment = keys[i].map(key => drops[key]).find(value => value != null);
    group.push(typeof adjustment === 'object' ? applyCut(event, adjustment) : applyDrop(event, adjustment));
  });
  return { ...recap, events, absent };
}

export function onResultsChange(callback) {
  let revision = 0;
  const listener = async (changes, area) => {
    if (area !== 'local' || !Object.keys(changes).some((key) => key === 'recap' || key.startsWith(PREFIX) || key.startsWith(ABSENT))) return;
    const current = ++revision;
    const results = await getResults();
    if (current === revision) callback(results);
  };
  ext().storage.onChanged.addListener(listener);
  return () => ext().storage.onChanged.removeListener(listener);
}
