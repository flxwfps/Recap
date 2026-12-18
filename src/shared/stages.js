import { formatRecord, formatPct, winRate } from '../lib/stats.js';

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
