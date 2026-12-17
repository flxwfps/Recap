import { tally, bestRecords, cityKey } from '../lib/stats.js';

export function season(events) {
  const ordered = events.slice().sort((a,b) => a.date.localeCompare(b.date));
  const stops = new Map();
  const rounds = [];
  let missing = 0;
  for (const event of ordered) {
    if (event.pin) {
      const key = cityKey(event);
      if (!stops.has(key)) stops.set(key, { ...event.pin, city: event.city, country: event.country, count: 0 });
      stops.get(key).count++;
    } else missing++;
    event.rounds.forEach((code, i) => {
      if (code === 'B' || (event.cut && i >= event.cut.swiss)) return;
      const r = rounds[i] ??= { number: i + 1, wins: 0, games: 0, losses: 0 };
      r.games++;
      if (code === 'L') r.losses++;
      if (code === 'W') r.wins++;
    });
  }
  const cities = [...stops.values()];
  const total = tally(events);
  const played = rounds.filter(Boolean);
  const strongest = played.filter(r => r.games >= 3 && r.wins)
    .sort((a,b) => b.wins/b.games - a.wins/a.games || b.games-a.games)[0];
  return { cities, missing, countries: new Set(cities.map(c=>c.country)).size,
    total, rounds: played, strongest, best: bestRecords(events,3),
    results: ordered.flatMap(e=>e.rounds.filter(code=>code!=='B')) };
}
