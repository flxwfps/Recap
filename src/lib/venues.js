import { catalog } from './catalog.js';

const aliases = new Map([
  ['topcutevents', 'topcut'],
  ['cartamagicatoaccount', 'cartamagica']
]);
function hostKey(name) {
  const key = String(name ?? '')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
  return aliases.get(key) ?? key;
}

const byHost = new Map();
for (const entry of catalog) {
  const key = hostKey(entry.host);
  if (!byHost.has(key)) byHost.set(key, []);
  byHost.get(key).push(entry);
}

export function resolveVenue(event, candidates = byHost.get(hostKey(event.organizer)) ?? []) {
  const { type, date, organizer } = event;
  if (!date || !hostKey(organizer)) return event;
  const matches = candidates.filter(
    (e) => e.type === type && e.start <= date && date <= e.end && hostKey(e.host) === hostKey(organizer)
  );
  if (matches.length !== 1) return event;
  const { city, region, country, lat, lon, venue, source, id: listing } = matches[0];
  return {
    ...event,
    city,
    region,
    country,
    pin: { lat, lon },
    venue,
    source,
    listing,
    locationSource: 'schedule'
  };
}
