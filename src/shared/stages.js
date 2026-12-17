import { applyCut, applyDrop } from '../lib/drops.js';
import { formatRecord, formatPct, winRate } from '../lib/stats.js';

export const sampleMode = typeof location !== 'undefined' && new URLSearchParams(location.search).get('sample') === '1';

const sampleKey = 'recap.sample.v2';

function sampleEdits() {
  return JSON.parse(sessionStorage.getItem(sampleKey) || '{}');
}

export function editSample(event, patch) {
  const edits = sampleEdits();
  edits[event.id] = { ...edits[event.id], ...patch };
  sessionStorage.setItem(sampleKey, JSON.stringify(edits));
}

export function resetSample() {
  sessionStorage.removeItem(sampleKey);
}

export function sampleSeason(edits = sampleMode ? sampleEdits() : {}) {
  const rows = [
    ['2026-02-14', 'Toronto', 'ON', 1, 'WWWWWWWWWW', 32, 0, 17, 43.65, -79.38],
    ['2026-05-16', 'Ottawa', 'ON', 6, 'WWWLWWWWWW', 32, 2, 7, 45.42, -75.7],
    ['2026-08-15', 'Calgary', 'AB', 52, 'WLWWLWWLW', 0, 0, null, 51.05, -114.07],
    ['2026-11-14', 'Vancouver', 'BC', 3, 'WWWWWWLWWW', 32, 5, 1, 49.28, -123.12]
  ];
  const events = [], absent = [];
  rows.forEach(([date, city, region, rank, record, size, wins, place, lat, lon], i) => {
    const finals = i === 3;
    const raw = { id: i + 1, date, city, region, country: 'CA', pin: { lat, lon },
      type: finals ? 'championship_finals' : 'regional',
      name: city + (finals ? ' Championship Finals' : ' Regional'), rank, rounds: [...record] };
    const scores = [['1-2'], ['2-0','2-1','0-2'], [], ['2-1','2-0','2-1','2-0','2-1']][i];
    const initial = size ? { swiss: record.length, size, wins, place, scores } : null;
    const { adjustment = initial, excluded } = edits[raw.id] ?? {};
    const result = typeof adjustment === 'number' ? applyDrop(raw, adjustment) : applyCut(raw, adjustment);
    (excluded ? absent : events).push(result);
  });
  return { playerName: 'Sample season', year: 2026, events, absent, sync: { state: 'idle' } };
}

export function stagePanel(split) {
  if (!split) return null;
  const panel = document.createElement('div');
  panel.className = 'stage-panel';
  for (const [name, total] of [['Swiss', split.swiss], ['Top Cut', split.cut]]) {
    const row = document.createElement('div');
    const label = document.createElement('strong');
    label.textContent = name;
    const record = document.createElement('span');
    record.textContent = formatRecord(total);
    const pct = document.createElement('b');
    pct.textContent = formatPct(winRate(total));
    const bar = document.createElement('meter');
    bar.value = winRate(total) ?? 0;
    bar.setAttribute('aria-label', name + ' win rate');
    row.append(label, record, pct, bar);
    panel.append(row);
  }
  return panel;
}
