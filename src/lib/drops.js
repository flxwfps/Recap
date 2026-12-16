import { ext } from '../shared/extension.js';
import { resolveVenue } from './venues.js';
import { getRecap } from './store.js';

const PREFIX = 'drop:';
const ABSENT = 'absent:';

function dropKey(recap, event, prefix = PREFIX) {
  return prefix + JSON.stringify([recap.playerName, recap.year, event.id]);
}

export function applyDrop(original, last) {
  if (!Number.isInteger(last) || last < 1 || last > original.rounds.length) return original;
  return { ...original, original, rank: null, rounds: original.rounds.slice(0, last) };
}

export async function saveDrop(recap, event, last) {
  const key = dropKey(recap, event);
  if (last === null) return ext().storage.local.remove(key);
  const original = event.original ?? event;
  if (applyDrop(original, last) === original) throw new RangeError('Invalid round');
  await ext().storage.local.set({ [key]: last });
}

export async function setAbsent(recap, event, absent) {
  const key = dropKey(recap, event, ABSENT);
  if (!absent) return ext().storage.local.remove(key);
  await ext().storage.local.set({ [key]: true });
}

export async function getResults() {
  const recap = await getRecap();
  const keys = recap.events.map((event) => dropKey(recap, event));
  if (!keys.length) return { ...recap, absent: [] };
  const absentKeys = recap.events.map((event) => dropKey(recap, event, ABSENT));
  const drops = await ext().storage.local.get([...keys, ...absentKeys]);
  const events = [];
  const absent = [];
  recap.events.forEach((raw, i) => {
    const event = resolveVenue(raw);
    const group = drops[absentKeys[i]] === true ? absent : events;
    group.push(applyDrop(event, drops[keys[i]]));
  });
  return { ...recap, events, absent };
}

export function onResultsChange(callback) {
  let revision = 0;
  const listener = async (changes, area) => {
    if (
      area !== 'local' ||
      !Object.keys(changes).some(
        (key) => key === 'recap' || key.startsWith(PREFIX) || key.startsWith(ABSENT)
      )
    )
      return;
    const current = ++revision;
    const results = await getResults();
    if (current === revision) callback(results);
  };
  ext().storage.onChanged.addListener(listener);
  return () => ext().storage.onChanged.removeListener(listener);
}
