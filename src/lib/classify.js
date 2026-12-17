export const ONE_PIECE_GAME_ID = '4';

const EXTRA_GRAND_BATTLE = /Extra (?:Regulation )?Grand Battle/i;

const EXCLUDED = [
  /DO NOT USE/i,
  /Side Event/i,
  /Pre-Regional/i,
  /Store (?:Regional|Treasure|Championship|Extra (?:Regulation )?Grand Battle)/i,
  /\bfor Stores?\b/i,
  /Online/i
];

export function classifyText(seriesTitle, title) {
  const text = `${seriesTitle ?? ''} ${title ?? ''}`;
  if (EXCLUDED.some((pattern) => pattern.test(text))) return null;
  if (/\b(?:LCQ|Last[\s-]+Chance[\s-]+Qualifiers?)\b/i.test(text)) return 'lcq';
  if (/\bFlame[\s‐‑–-]+Flame\s+Fruit\s+Coliseum\b/i.test(text)) return 'flame_flame';
  if (EXTRA_GRAND_BATTLE.test(text)) return 'extra_grand_battle';
  if (/Championship/i.test(text) && /Finals/i.test(text)) return 'championship_finals';
  if (/Regional/i.test(text)) return 'regional';
  if (/Treasure Cup/i.test(text)) return 'treasure_cup';
  return null;
}

export function isCanceled(event) {
  return event.is_canceled === true || event.is_canceled === 1 || event.is_canceled === '1';
}

export function classifyEvent(event) {
  if (String(event.game_title_id) !== ONE_PIECE_GAME_ID) return null;
  if (isCanceled(event)) return null;
  return classifyText(event.event_series_title, event.title);
}

export function eventDate(event) {
  const start = typeof event.start_datetime === 'string' ? event.start_datetime : '';
  return /^\d{4}-\d{2}-\d{2}/.test(start) ? start.slice(0, 10) : null;
}

export function eventYear(event) {
  const date = eventDate(event);
  return date ? Number(date.slice(0, 4)) : null;
}

export function eventName(event) {
  const title = (event.title ?? '').trim();
  const series = (event.event_series_title ?? '').trim();
  if (!series || classifyText('', title)) return title || series;
  return title ? `${series} ${title}` : series;
}

const STREET_PREFIX = /^\d+[\w\s.'-]*?\b(?:Rd|Road|St|Street|Ave|Avenue|Blvd|Boulevard|Dr|Drive|Way|Pkwy|Parkway|Ln|Lane|Hwy|Highway|Ct|Court|Pl|Place)\.?,?\s+/i;

export function cityOf(cityCode) {
  if (typeof cityCode !== 'string') return null;
  const city = cityCode.replace(STREET_PREFIX, '').trim();
  return city || cityCode.trim() || null;
}

function regionOf(prefCode) {
  if (typeof prefCode !== 'string') return null;
  const dash = prefCode.indexOf('-');
  return (dash >= 0 ? prefCode.slice(dash + 1) : prefCode) || null;
}

export function recapCandidate(event, year, importedType = null) {
  if (String(event.game_title_id) !== ONE_PIECE_GAME_ID || isCanceled(event)) return null;
  const type = importedType || classifyEvent(event);
  const date = eventDate(event);
  if (!type || !date || Number(date.slice(0, 4)) !== year) return null;
  return {
    id: event.id,
    date,
    name: eventName(event),
    type,
    city: cityOf(event.city_code),
    region: regionOf(event.pref_code),
    country: event.country_code || null,
    organizer: event.organizer_name || null
  };
}
