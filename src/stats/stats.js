import { ext } from '../shared/extension.js';
import { animateRing } from '../shared/ring.js';
import { tournamentId } from '../lib/import.js';
import { reviewReasons } from '../lib/review.js';
import { editSample, resetSample, sampleMode, sampleSeason, stagePanel } from '../shared/stages.js';
import { stageStats } from '../lib/stats.js';
import { finishSummary } from '../shared/finishes.js';
import {
  TYPE_LABEL,
  tally,
  winRate,
  formatPct,
  formatRecord,
  byType,
  bestRecords,
  ordinal,
  shortName
} from '../lib/stats.js';
import { cutFromScores, canCut, applyCut, saveCut, getResults, onResultsChange, applyDrop, saveDrop, setAbsent } from '../lib/drops.js';

const TCGPLUS_URL = 'https://www.bandai-tcg-plus.com/';
const CARD_URL = '../card/card.html';
const SYNC_COOLDOWN_MS = 10 * 60 * 1000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ARROW_STEP = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
const CSV_HEADER = ['Date', 'Event', 'Type', 'City', 'Region', 'Rank', 'Record', 'Rounds', 'Dropped after round', 'Original rank', 'Original record', 'Original rounds'];

const FAILURE_CAUSE = {
  needs_tcgplus: 'Open TCG+ to sync.',
  signed_out: 'Your TCG+ sign-in expired.',
  offline: "Recap couldn't reach TCG+. Check your internet connection.",
  changed: "TCG+ changed how it shares results, so Recap couldn't read them.",
  unknown: "Something went wrong and the sync didn't finish."
};

const SORTS = {
  date: { first: 'asc', key: (row) => row.order },
  rank: { first: 'asc', key: (row) => row.event.rank ?? Number.MAX_SAFE_INTEGER },
  record: { first: 'desc', key: (row) => (row.rate ?? 0) + row.t.w / 1000 }
};

const ui = { recap: null, type: 'all', sort: 'date', dir: 'asc', shown: [], bannerKey: '', cooldownTimer: 0 };

const $ = (id) => document.getElementById(id);

const view = {
  syncNow: $('sync-now'),
  exportCsv: $('export-csv'),
  makeCard: $('make-card'),
  bannerSlot: $('banner-slot'),
  main: $('main'),
  title: $('page-title'),
  chips: $('type-chips'),
  progress: $('progress'),
  progressText: $('progress-text'),
  progressBar: $('progress-bar'),
  progressFill: $('progress-fill'),
  skeleton: $('skeleton'),
  empty: $('empty'),
  emptyText: $('empty-text'),
  content: $('content'),
  rate: $('stat-rate'),
  record: $('stat-record'),
  events: $('stat-events'),
  best: $('stat-best'),
  bestDetail: $('stat-best-detail'),
  bars: $('type-bars'),
  rowsWide: $('rows-wide'),
  rowsNarrow: $('rows-narrow'),
  sortHeaders: document.querySelectorAll('[data-sort-col]'),
  sortButtons: document.querySelectorAll('[data-sort]')
};

function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (name === 'className') node.className = value;
    else if (name === 'text') node.textContent = value;
    else if (name === 'dataset') Object.assign(node.dataset, value);
    else if (name.startsWith('on')) node.addEventListener(name.slice(2), value);
    else node.setAttribute(name, value);
  }
  node.append(...children.filter((child) => child != null && child !== false && child !== ''));
  return node;
}

function setText(node, text) {
  if (node.textContent !== text) node.textContent = text;
}

function formatEventDate(iso) {
  const [, month, day] = iso.split('-').map(Number);
  return `${MONTHS[month - 1]} ${day}`;
}

function formatDay(iso) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function place(event) {
  return [event.city, event.region].filter(Boolean).join(', ');
}

function rankText(rank) {
  return rank == null ? '—' : ordinal(rank);
}

function winsText(rate) {
  return rate == null ? '—' : `${Math.round(rate * 100)}% wins`;
}

function plural(count, word) {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

function roundsSummary(t) {
  const parts = [`Won ${t.w}`, `lost ${t.l}`];
  if (t.d) parts.push(plural(t.d, 'draw'));
  if (t.b) parts.push(plural(t.b, 'bye'));
  return parts.join(', ');
}

function eventUrl(event) {
  if (sampleMode) return null;
  const query = new URLSearchParams({
    applicationOpenFlg: 'false', 'countryCode[]': event.country ?? '', distance: '',
    eventFormatId: '', eventSeriesId: '', favorite: '0', gameFormatId: '', gameTitleId: '',
    infinite: 'false', keyword: '', limit: '20', offset: '0', organizerId: '', organizerName: '',
    pastEventDisplayFlg: '1', postcode: '', 'prefCode[]': '', selectedTab: '3', streetAddress: ''
  });
  return `${TCGPLUS_URL}my_event/${encodeURIComponent(event.id)}?${query}`;
}

function csvCell(value) {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function buildCsv(events) {
  const lines = events.map((event) => [
    event.date,
    event.name,
    TYPE_LABEL[event.type] ?? event.type,
    event.city,
    event.region,
    event.original ? 'DNF' : event.cut?.place ?? event.finish ?? event.rank ?? '',
    formatRecord(tally([event])),
    event.rounds.join(''),
    event.original ? event.rounds.length : '',
    (event.original ?? event.imported ?? event).rank ?? '',
    formatRecord(tally([event.original ?? event.imported ?? event])),
    (event.original ?? event.imported ?? event).rounds.join('')
  ]);
  return [CSV_HEADER, ...lines].map((cells) => cells.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

function downloadCsv() {
  if (!ui.shown.length) return;
  const blob = new Blob(['﻿', buildCsv(ui.shown)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = el('a', { href: url, download: `recap-${recapYear()}.csv` });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

function requestSync() {
  ext().runtime.sendMessage({ type: 'sync' });
}

function recapYear() {
  return ui.recap?.year ?? new Date().getFullYear();
}

function datedRows(events) {
  return events
    .map((event, index) => ({ event, index }))
    .sort((a, b) => String(a.event.date).localeCompare(String(b.event.date)) || a.index - b.index)
    .map(({ event }, order) => {
      const t = tally([event]);
      return { event, order, t, rate: winRate(t) };
    });
}

function sortRows(rows) {
  const { key } = SORTS[ui.sort];
  const sign = ui.dir === 'asc' ? 1 : -1;
  return rows.slice().sort((a, b) => (key(a) - key(b)) * sign || b.order - a.order);
}

function typeKeys(events) {
  return ['all', ...Object.keys(TYPE_LABEL).filter((type) => events.some((e) => e.type === type))];
}

function cooldownLeft(sync) {
  if (!sync.lastSuccessAt) return 0;
  return Math.max(0, Date.parse(sync.lastSuccessAt) + SYNC_COOLDOWN_MS - Date.now());
}

function failureOf(sync, hasEvents) {
  if (sync.state !== 'failed' && sync.state !== 'signed_out') return null;
  const kind = sync.state === 'signed_out' ? 'needs_tcgplus' : sync.error?.kind ?? 'unknown';
  const cause = FAILURE_CAUSE[kind] ?? FAILURE_CAUSE.unknown;
  if (!hasEvents) return { kind, text: cause };
  const kept = sync.lastSuccessAt ? `Showing data from ${formatDay(sync.lastSuccessAt)}.` : 'Showing the events synced so far.';
  return { kind, text: `${cause} ${kept}` };
}

function renderHeader(sync, events) {
  $('story').hidden = !events.length;
  const left = cooldownLeft(sync);
  view.syncNow.disabled = sync.state === 'syncing' || left > 0;
  clearTimeout(ui.cooldownTimer);
  if (left > 0) ui.cooldownTimer = setTimeout(render, left + 100);
  view.exportCsv.disabled = ui.shown.length === 0;
  if (events.length) {
    view.makeCard.setAttribute('href', CARD_URL);
    view.makeCard.removeAttribute('aria-disabled');
    view.makeCard.removeAttribute('role');
  } else {
    view.makeCard.removeAttribute('href');
    view.makeCard.setAttribute('aria-disabled', 'true');
    view.makeCard.setAttribute('role', 'link');
  }
}

function bannerIcon() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  for (const [name, value] of Object.entries({ class: 'banner-icon', width: '22', height: '22', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'aria-hidden': 'true' })) {
    svg.setAttribute(name, value);
  }
  const circle = document.createElementNS(ns, 'circle');
  circle.setAttribute('cx', '12');
  circle.setAttribute('cy', '12');
  circle.setAttribute('r', '9');
  const stem = document.createElementNS(ns, 'path');
  stem.setAttribute('d', 'M12 7.5v5.5');
  const dot = document.createElementNS(ns, 'path');
  dot.setAttribute('d', 'M12 16.5h.01');
  svg.append(circle, stem, dot);
  return svg;
}

function renderBanner(sync, hasEvents) {
  const failure = failureOf(sync, hasEvents);
  const key = failure ? `${failure.kind}|${failure.text}` : '';
  if (key === ui.bannerKey) return;
  ui.bannerKey = key;
  if (!failure) {
    view.bannerSlot.replaceChildren();
    return;
  }
  const needsTcgplus = failure.kind === 'needs_tcgplus';
  const signIn = (needsTcgplus || failure.kind === 'signed_out') && el('a', { className: 'btn-primary', href: TCGPLUS_URL, target: '_blank', rel: 'noopener' }, [
    needsTcgplus ? 'Open TCG+' : 'Sign in to TCG+',
    el('span', { className: 'visually-hidden', text: ' (opens in a new tab)' })
  ]);
  const retry = el('button', { type: 'button', className: 'btn-secondary', onclick: requestSync }, ['Try again']);
  view.bannerSlot.replaceChildren(
    el('div', { className: 'banner', role: 'alert' }, [
      el('div', { className: 'wrap banner-inner' }, [
        bannerIcon(),
        el('p', { className: 'banner-text', text: failure.text }),
        el('div', { className: 'banner-actions' }, [signIn, retry])
      ])
    ])
  );
}

function renderProgress(sync, year) {
  const syncing = sync.state === 'syncing';
  view.progress.hidden = !syncing;
  view.main.setAttribute('aria-busy', String(syncing));
  if (!syncing) return;
  const done = sync.done ?? 0;
  const total = sync.total ?? 0;
  setText(view.progressText, total > 0 ? `Syncing your ${year} events… ${done} of ${total}` : `Syncing your ${year} events…`);
  if (total > 0) {
    view.progressBar.setAttribute('aria-valuemax', String(total));
    view.progressBar.setAttribute('aria-valuenow', String(done));
  } else {
    view.progressBar.removeAttribute('aria-valuemax');
    view.progressBar.removeAttribute('aria-valuenow');
  }
  view.progressFill.style.width = total > 0 ? `${Math.min(100, (done / total) * 100)}%` : '0%';
}

function pickType(type) {
  ui.type = type;
  render();
}

function onChipKeys(event) {
  const step = ARROW_STEP[event.key];
  if (!step) return;
  event.preventDefault();
  const keys = typeKeys(ui.recap?.events ?? []);
  const at = Math.max(0, keys.indexOf(ui.type));
  pickType(keys[(at + step + keys.length) % keys.length]);
  view.chips.querySelector('[aria-checked="true"]')?.focus();
}

function renderChips(keys) {
  view.chips.hidden = keys.length <= 2;
  view.chips.replaceChildren(
    ...keys.map((key) => {
      const checked = key === ui.type;
      return el('button', {
        type: 'button',
        className: 'chip',
        role: 'radio',
        'aria-checked': String(checked),
        tabindex: checked ? '0' : '-1',
        dataset: { format: key, focusKey: `chip-${key}` },
        onclick: () => pickType(key)
      }, [key === 'all' ? 'All events' : TYPE_LABEL[key]]);
    })
  );
}

const orbitCanvas = $('orbit');
let stopRing;
function renderOrbit(games) {
  stopRing?.();
  stopRing = animateRing(orbitCanvas, orbitCanvas, games);
}

function renderTiles(list) {
  const split = stageStats(list);
  $('stages').hidden = !split;
  if (split) {
    $('stage-caption').textContent = 'Record and win rate across ' + plural(split.count, 'event') + ' with confirmed Top Cut results.';
    $('stage-values').replaceChildren(stagePanel(split));
  }
  $('finishes').replaceChildren(finishSummary(list));
  const total = tally(list);
  renderOrbit(list.flatMap(e => e.rounds.filter(code => code !== 'B')));
  setText(view.rate, formatPct(winRate(total)));
  setText(view.record, formatRecord(total));
  setText(view.events, String(list.length));
  const results = bestRecords(list, 3);
  view.best.replaceChildren(...results.map(({event, record}) => {
    const place = event.original ? 'DNF' : displayRank(event);
    return el('a', {
      className: 'highlight', href: eventUrl(event), target: '_blank', rel: 'noopener',
      title: event.name + ' · View on TCG+',
      dataset: { format: event.type, focusKey: 'highlight-' + event.id }
    }, [
      el('span', { className: event.original ? 'placement dnf' : 'placement', text: place }),
      el('span', { className: 'result-name', text: shortName(event.name, event.city) }),
      el('strong', { text: record }),
      el('span', { className: 'visually-hidden', text: ' (opens TCG+ in a new tab)' })
    ]);
  }));
  if (!results.length) view.best.textContent = 'No games played yet';
}

function barRow(row) {
  const highlight = ui.type !== 'all';
  const selected = highlight && row.type === ui.type;
  // Two equal groups leave a dedicated gutter at exactly 50%.
  const count = 50;
  const filled = Math.round((row.rate ?? 0) * count);
  const half = offset => el('span', { className: 'bar-half' },
    Array.from({ length: count / 2 }, (_, i) =>
      el('span', { className: i + offset < filled ? 'bar-fill' : 'bar-empty' })));
  return el('div', { className: highlight && !selected ? 'bar-row is-dim' : 'bar-row' }, [
    el('span', { className: 'bar-label' }, [row.label, selected && el('span', { className: 'visually-hidden', text: ' (selected)' })]),
    el('span', { className: 'bar-track', dataset: { format: row.type }, 'aria-hidden': 'true' }, [half(0), el('span', { className: 'bar-tick' }), half(count / 2)]),
    el('span', { className: 'bar-value num' }, [`${formatRecord(row)} · `, el('strong', { text: formatPct(row.rate) })])
  ]);
}

function dropInfo(event) {
  if (!event.original) return '';
  const original = event.original;
  return `Did not finish · Dropped after round ${event.rounds.length} · Original ${formatRecord(tally([original]))} · Rank ${rankText(original.rank)}`;
}

function squares(event) {
  const rounds = (event.original ?? event).rounds.map((code, i) => i < event.rounds.length ? code : 'excluded');
  return el('span', { className: 'squares', 'aria-hidden': 'true' }, rounds.map((code) => el('span', { className: `sq sq-${code}` })));
}

function eventLink(event, layout) {
  if (sampleMode) return event.name;
  return el('a', { href: eventUrl(event), target: '_blank', rel: 'noopener', dataset: { focusKey: `event-${event.id}-${layout}` } }, [
    event.name,
    el('span', { className: 'visually-hidden', text: ' (opens TCG+ in a new tab)' })
  ]);
}

function newTag(event) {
  return (event.manual || event.isNew) && el('span', { className: 'tag-new', text: event.manual ? 'Imported' : 'New' });
}

const menu = $('event-actions');
const dialog = $('drop');
const outcomes = { W: 'Win', L: 'Loss', D: 'Draw', B: 'Bye' };

function actions(event, layout) {
  const trigger = el('button', {
    type: 'button', className: 'more', text: '•••', 'aria-label': 'Actions for ' + event.name,
    'aria-controls': menu.id, 'aria-expanded': 'false', dataset: { focusKey: `actions-${event.id}-${layout}` }
  });
  trigger.onclick = () => {
    if (menu.matches(':popover-open')) {
      menu.hidePopover();
      return;
    }
    const choice = (text) => el('button', { type: 'button', text, onclick: () => {
      menu.hidePopover();
      trigger.focus();
      editAttendance(event);
    } });
    menu.replaceChildren(
      ...(canCut(event) && !event.original ? [el('button', { text: 'Edit Top Cut', onclick: () => {
        menu.hidePopover();
        trigger.focus();
        editCut(event);
      } })] : []),
      choice('Edit result'),
      ...(sampleMode ? [] : [el('a', { href: eventUrl(event), target: '_blank', rel: 'noopener', text: 'View on TCG+' })])
    );
    menu.onbeforetoggle = (e) => trigger.setAttribute('aria-expanded', String(e.newState === 'open'));
    menu.showPopover();
    const rect = trigger.getBoundingClientRect();
    menu.style.left = Math.max(8, rect.right - menu.offsetWidth) + 'px';
    menu.style.top = (rect.bottom + menu.offsetHeight + 8 > innerHeight
      ? rect.top - menu.offsetHeight - 4 : rect.bottom + 4) + 'px';
    menu.firstElementChild.focus({ preventScroll: true });
  };
  return trigger;
}

function previewRow(label, before, after) {
  return el('tr', {}, [
    el('th', { scope: 'row', text: label }),
    el('td', { text: before }), el('td', { text: after })
  ]);
}

function displayRank(event) {
  return event.cut && !event.cut.place ? event.finish : rankText(event.rank);
}

function eventTools(event) {
  const tools = [el('button', { type: 'button', text: event.original ? 'Dropped R' + event.rounds.length : 'Edit result',
    'aria-label': 'Edit result for ' + event.name, onclick: () => editAttendance(event) })];
  if (canCut(event) && !event.original) {
    tools.push(el('button', { type: 'button', text: event.cut ? 'Edit Top Cut' : 'Top Cut',
      'aria-label': 'Edit Top Cut for ' + event.name, onclick: () => editCut(event) }));
  }
  return el('div', { className: 'event-tools' }, tools);
}

function updateSample(event, patch) {
  editSample(event, patch);
  ui.recap = sampleSeason();
  render();
}

function editCut(event) {
  const recap = ui.recap;
  const raw = event.imported ?? event;
  const modal = $('cut');
  const swiss = $('cut-swiss'), rounds = $('cut-rounds');
  const place = $('cut-place'), save = $('cut-save'), reset = $('cut-reset');
  const summary = $('cut-summary');
  $('cut-event').textContent = raw.name + ' / TCG+ ' + formatRecord(tally([raw])) + ' / ' + rankText(raw.rank);
  swiss.replaceChildren(new Option('Choose round', ''), ...raw.rounds.map((code, i) =>
    new Option('R' + (i + 1) + ' - ' + outcomes[code] + ' (' + formatRecord(tally([{ rounds: raw.rounds.slice(0, i + 1) }])) + ')', i + 1)));
  swiss.value = event.cut?.swiss ?? '';
  const saved = event.cut;
  const scores = saved?.size === 32 ? [...(saved.scores ?? event.rounds.slice(saved.swiss))] : [];
  place.value = saved?.size === 32 ? saved.place ?? '' : '';
  const read = () => cutFromScores(+swiss.value, scores, place.value === '' ? null : place.valueAsNumber);
  function preview() {
    const cut = read();
    const bracket = cut ? 32 / 2 ** cut.wins : null;
    place.disabled = !cut || bracket <= 2;
    place.placeholder = !cut ? 'Automatic' : bracket <= 2 ? ordinal(bracket) : 'Top ' + bracket;
    const result = applyCut(raw, cut);
    save.disabled = !swiss.value || !cut || result === raw || !place.validity.valid;
    summary.textContent = !swiss.value ? 'Choose where Swiss ended.' : !cut ? 'Select the score for each round you played.' :
      save.disabled ? 'Enter a place from ' + (bracket / 2 + 1) + ' to ' + bracket + ' or leave it blank.' :
      'Swiss ' + formatRecord(tally([{ rounds: raw.rounds.slice(0, cut.swiss) }])) +
      ' / Top Cut ' + formatRecord(tally([{ rounds: result.rounds.slice(cut.swiss) }])) +
      ' / Overall ' + formatRecord(tally([result])) + ' / ' + result.finish +
      (cut.place && bracket > 2 ? ' (' + ordinal(cut.place) + ')' : '');
  }
  const names = ['Round of 32', 'Round of 16', 'Quarterfinals (Top 8)', 'Semifinals (Top 4)', 'Final'];
  function drawRounds() {
    rounds.replaceChildren();
    names.forEach((name, i) => {
      if (i > scores.length || (i && !['2-0', '2-1', 'W'].includes(scores[i - 1]))) return;
      const id = 'cut-round-' + i;
      const select = el('select', { id, 'aria-labelledby': id + '-name' });
      select.add(new Option('Choose score', ''));
      for (const score of ['2-0', '2-1', '1-2', '0-2']) {
        select.add(new Option(score.replace('-', '\u2013') + (score.startsWith('2') ? '  Win' : '  Loss'), score));
      }
      if (['W','L'].includes(scores[i])) select.add(new Option(scores[i] === 'W' ? 'Win (unscored)' : 'Loss (unscored)', scores[i]));
      select.value = scores[i] ?? '';
      select.onchange = () => {
        const previous = cutFromScores(1, scores)?.wins;
        const next = select.value;
        if (!next || !next.startsWith('2')) scores.length = i;
        if (next) scores[i] = next;
        if (previous !== cutFromScores(1, scores)?.wins) place.value = '';
        drawRounds();
        $(id).focus({ preventScroll: true });
      };
      rounds.append(el('div', { className: 'cut-field' }, [el('span', { id: id + '-name', text: name }), select]));
    });
    preview();
  }
  swiss.onchange = place.oninput = preview;
  drawRounds();
  reset.hidden = !event.cut;
  reset.disabled = false;
  $('cut-cancel').onclick = () => modal.close();
  async function commit(clear) {
    save.disabled = reset.disabled = true;
    try {
      if (sampleMode) updateSample(event, { adjustment: clear ? null : read() });
      else if (clear) await saveDrop(recap, event, null);
      else await saveCut(recap, event, read());
      modal.close();
    } catch {
      reset.disabled = false;
      preview();
      summary.textContent = 'Could not save. Try again.';
    }
  }
  save.onclick = () => commit(false);
  reset.onclick = () => commit(true);
  modal.showModal();
}

function editAttendance(event) {
  const recap = ui.recap;
  const original = event.original ?? event.imported ?? event;
  const before = tally([original]);
  const save = $('drop-save');
  const rounds = $('drop-rounds');
  let last = event.original ? event.rounds.length : null;
  $('drop-title').textContent = 'Edit result';
  $('drop-event').textContent = original.name + ' · ' + formatEventDate(original.date);
  $('drop-error').textContent = '';
  const absent = $('absent-toggle');
  const dropped = $('dropped-toggle');
  const full = $('full-toggle');
  dropped.parentElement.hidden = !!event.cut;
  $('cut-note').hidden = !event.cut;
  (event.original ? dropped : full).checked = true;
  const preview = () => {
    rounds.parentElement.hidden = !dropped.checked;
    save.textContent = absent.checked ? 'Exclude event' : full.checked ? (event.original ? 'Restore result' : 'Done') : 'Save drop';
    $('drop-preview').closest('table').hidden = !dropped.checked;
    if (full.checked) {
      save.disabled = false;
      $('drop-summary').textContent = event.original ? 'Restore the original record and placement?' : 'This event is included in your recap.';
      return;
    }
    for (const [i, label] of [...rounds.children].entries()) {
      const code = absent.checked || (last && i >= last) ? 'excluded' : original.rounds[i];
      label.querySelector('.sq').className = 'sq sq-' + code;
    }
    if (absent.checked) {
      save.disabled = false;
      $('drop-summary').textContent = 'Exclude this event from your stats, recap card and CSV. Restore it under “Did not attend” at the bottom of My stats.';
      return;
    }
    const after = last ? tally([applyDrop(original, last)]) : null;
    const excluded = original.rounds.length - last;
    save.disabled = !last;
    $('drop-summary').textContent =
      last ? `Dropped after round ${last} · ${plural(excluded, 'round')} excluded` : 'Select a round to preview your record.';
    $('drop-preview').replaceChildren(
      previewRow('Record', formatRecord(before), after ? formatRecord(after) : '—'),
      previewRow('Win rate', formatPct(winRate(before)), after ? formatPct(winRate(after)) : '—'),
      previewRow('Placement', rankText(original.rank), last ? 'DNF' : '—')
    );
  };
  rounds.replaceChildren(...original.rounds.map((code, i) => {
    const input = el('input', {
      type: 'radio', name: 'last-round', checked: last === i + 1,
      'aria-label': `Round ${i + 1}, ${outcomes[code]}`,
      onchange: () => { last = i + 1; preview(); }
    });
    return el('label', { title: outcomes[code] }, [input, 'R' + (i + 1), el('span', { className: 'sq' })]);
  }));
  full.onchange = dropped.onchange = absent.onchange = preview;
  preview();
  $('drop-cancel').onclick = () => dialog.close();
  save.onclick = async () => {
    save.disabled = true;
    try {
      if (sampleMode) {
        if (absent.checked) updateSample(event, { excluded: true });
        else if (!full.checked || event.original) updateSample(event, { adjustment: full.checked ? null : last });
      } else if (absent.checked) await setAbsent(recap, event, true);
      else if (!full.checked || event.original) await saveDrop(recap, event, full.checked ? null : last);
      dialog.close();
    } catch {
      $('drop-error').textContent = 'Could not save this change. Try again.';
      save.disabled = false;
    }
  };
  dialog.showModal();
}

function eventPill(type) {
  const label = TYPE_LABEL[type] ?? type;
  const props = { dataset: { format: type }, className: 'pill pill-' + type };
  if (type !== 'flame_flame') return el('span', { ...props, text: label });
  return el('span', { ...props, title: label }, [
    el('span', { 'aria-hidden': 'true', text: 'Flame-Flame Fruit' }),
    el('span', { className: 'visually-hidden', text: label })
  ]);
}

function wideRow(row) {
  const { event, t } = row;
  return el('tr', {}, [
    el('td', { className: 'c-date num', text: formatEventDate(event.date) }),
    el('th', { scope: 'row', className: 'c-event' }, [eventLink(event, 'wide'), newTag(event), eventTools(event)]),
    el('td', {}, [eventPill(event.type)]),
    el('td', { className: 'c-loc', text: place(event), title: event.venue || (event.pin ? 'Confirmed city' : 'Location reported by TCG+') }),
    el('td', { className: 'c-rank num align-end' + (event.original ? ' dnf' : ''), text: event.original ? 'DNF' : displayRank(event), title: dropInfo(event) }),
    el('td', { className: 'num align-end' }, [
      el('div', { className: 'rec', text: formatRecord(t) }),
      el('div', { className: 'rec-pct', text: winsText(row.rate) })
    ]),
    el('td', {}, [el('span', { className: 'visually-hidden', text: [roundsSummary(t), dropInfo(event)].filter(Boolean).join('. ') }), squares(event)]),
    el('td', { className: 'actions' }, [actions(event, 'wide')])
  ]);
}

function narrowRow(row) {
  const { event, t } = row;
  return el('li', {}, [
    el('div', { className: 'item-name' }, [eventLink(event, 'narrow'), newTag(event), eventTools(event)]),
    el('div', { className: 'item-meta', text: [formatEventDate(event.date), TYPE_LABEL[event.type] ?? event.type, place(event)].filter(Boolean).join(' · ') }),
    el('div', { className: 'item-stats num' }, [
      event.original ? el('span', { className: 'dnf', text: 'DNF', title: dropInfo(event) }) : event.rank != null && el('span', { text: event.cut ? displayRank(event) : ordinal(event.rank) + ' place' }),
      el('span', { text: formatRecord(t) }),
      el('span', { className: 'visually-hidden', text: [roundsSummary(t), dropInfo(event)].filter(Boolean).join('. ') }),
      squares(event), actions(event, 'narrow')
    ])
  ]);
}

function renderTable(rows) {
  menu.hidePopover();
  for (const header of view.sortHeaders) {
    const key = header.dataset.sortCol;
    header.setAttribute('aria-sort', key === ui.sort ? (ui.dir === 'asc' ? 'ascending' : 'descending') : 'none');
  }
  view.rowsWide.replaceChildren(...rows.map(wideRow));
  view.rowsNarrow.replaceChildren(...rows.map(narrowRow));
}

function renderAbsent(recap) {
  const items = recap?.absent ?? [];
  $('absent-list').hidden = !items.length;
  $('absent-title').textContent = 'Did not attend (' + items.length + ')';
  const rows = items.map(event => {
    const row = el('div', { className: 'absent-row' }, [
      el('span', { text: formatEventDate(event.date) + ' · ' + event.name })
    ]);
    const restore = el('button', {
      type: 'button', className: 'btn-secondary', text: 'Restore',
      'aria-label': 'Restore ' + event.name,
      onclick: async () => {
        restore.disabled = true;
        try {
          if (sampleMode) updateSample(event, { excluded: false });
          else await setAbsent(recap, event, false);
        } catch {
          restore.textContent = 'Restore failed. Retry';
          restore.disabled = false;
        }
      }
    });
    row.append(restore);
    return row;
  });
  $('absent-rows').replaceChildren(...rows);
}

if (!sampleMode && location.protocol === 'chrome-extension:') {
  $('sample-link').after(el('a', {href:'../community/share.html', text:'Share 2026 stats (optional)', className:'btn-secondary'}));
}
let reviewing = false;
let importNotice = '';
function renderReview(recap) {
  const sync = recap?.sync;
  const panel = $('review');
  panel.hidden = sampleMode || !sync || sync.state === 'syncing';
  if (sync?.state === 'syncing') importNotice = '';
  if (panel.hidden) return;
  const complete = sync.state === 'idle' && sync.lastSuccessAt && sync.lastSuccessAt === recap.syncedAt;
  const key = JSON.stringify(['review',recap.playerName,recap.year]);
  const pending = complete && localStorage.getItem(key) !== sync.lastSuccessAt;
  const events = recap.events.map(event => ({event, reasons: reviewReasons(event)}))
    .sort((a,b) => Number(!!b.reasons.length) - Number(!!a.reasons.length) || b.event.date.localeCompare(a.event.date));
  const flagged = events.filter(row => row.reasons.length).length;
  const toggle = $('review-toggle');
  toggle.hidden = !events.length;
  toggle.textContent = reviewing ? 'Done reviewing' : 'Review events';
  toggle.setAttribute('aria-expanded',String(reviewing));
  toggle.onclick = () => {
    if (reviewing && complete) localStorage.setItem(key, sync.lastSuccessAt);
    importNotice = '';
    reviewing = !reviewing;
    renderReview(ui.recap);
  };
  $('review-title').textContent = reviewing ? 'Review all events' : pending ? 'Sync complete' : 'Missing an event?';
  $('review-note').textContent = reviewing ? 'Check attendance, drops and Top Cut. Suggestions never change your results.' :
    pending ? plural(events.length,'event') + ' in your recap. ' + (flagged ? flagged + ' to check first.' : 'Check your results before sharing.') :
    'Add a tournament using its TCG+ link.';
  if (importNotice && !reviewing) {
    $('review-title').textContent = 'Import complete';
    $('review-note').textContent = importNotice;
  }
  const list = $('review-list');
  list.hidden = !reviewing;
  list.replaceChildren(...(reviewing ? events.map(({event,reasons}) =>
    el('div', { className:'review-item' }, [
      el('div', {}, [el('strong',{text:event.name}), el('p',{text:[formatEventDate(event.date),formatRecord(tally([event])),...reasons].join(' / ')})]),
      eventTools(event)
    ])) : []));
}

const importErrors = {
  link:'Paste a TCG+ event link ending in /my_event/12345 or /event/12345.',
  duplicate:'Already in your recap. Check Did not attend to restore an excluded event.',
  signed_out:'Sign in to TCG+ in this browser and try again.',
  account:'Switch to the TCG+ account for this recap.',
  missing:'Event not found in your TCG+ account. Check the link and sign-in.',
  empty:'TCG+ has no recorded rounds for this event.',
  year:'Only events for the current recap year can be added.',
  ineligible:'Choose a One Piece event that was not cancelled.',
  expired:'Your preview expired. Preview the link again.',
  running:'Wait for the current sync or import to finish.',
  offline:'Check your connection and try again.'
};

function openImport() {
  const dialog = $('import-dialog'), link = $('import-link'), type = $('import-type');
  const status = $('import-status'), submit = $('import-submit'), options = $('import-options');
  let preview = null;
  function reset() {
    preview = null;
    options.hidden = true;
    type.required = false;
    submit.textContent = 'Preview event';
    status.textContent = '';
  }
  reset();
  link.value = '';
  link.oninput = reset;
  type.replaceChildren(new Option('Choose tournament type',''), ...Object.entries(TYPE_LABEL).map(([id,name]) => new Option(name,id)));
  $('import-cancel').onclick = () => dialog.close();
  $('import-form').onsubmit = async e => {
    e.preventDefault();
    const id = tournamentId(link.value);
    if (!id) { status.textContent = importErrors.link; return; }
    if ([...ui.recap.events,...ui.recap.absent].some(event => String(event.id) === id)) {
      status.textContent = importErrors.duplicate;
      return;
    }
    const saving = !!preview;
    submit.disabled = link.disabled = type.disabled = true;
    $('import-cancel').disabled = saving;
    dialog.oncancel = ev => { if (saving) ev.preventDefault(); };
    status.textContent = saving ? 'Adding event...' : 'Checking your TCG+ results...';
    try {
      const result = await ext().runtime.sendMessage({ type:saving ? 'importTournament' : 'previewTournament', id, format:type.value });
      if (!dialog.open || dialog.dataset.request !== request) return;
      if (!result?.ok || (!saving && !result.event)) {
        reset();
        status.textContent = importErrors[result?.reason] ?? 'Could not read this event. Check TCG+ and try again.';
      } else if (saving) {
        ui.type = 'all';
        reviewing = false;
        importNotice = 'Added ' + preview.name + ' to your recap.';
        dialog.close();
        render();
      } else {
        preview = result.event;
        status.textContent = [preview.name,preview.date,formatRecord(tally([preview])),rankText(preview.rank)].join(' / ');
        type.value = preview.type ?? '';
        options.hidden = false;
        type.required = true;
        submit.textContent = 'Add event';
      }
    } catch {
      status.textContent = 'Import unavailable. Reopen My Stats and try again.';
    } finally {
      if (dialog.dataset.request === request) {
        submit.disabled = link.disabled = type.disabled = $('import-cancel').disabled = false;
        dialog.oncancel = null;
      }
    }
  };
  const request = dialog.dataset.request = String(performance.now());
  submit.disabled = link.disabled = type.disabled = $('import-cancel').disabled = false;
  dialog.showModal();
}
$('manual-import').onclick = openImport;

function render() {
  const focusKey = document.activeElement?.dataset?.focusKey;
  const recap = ui.recap;
  const year = recapYear();
  const events = recap?.events ?? [];
  const sync = recap?.sync ?? {};
  const syncing = sync.state === 'syncing';
  const keys = typeKeys(events);
  if (!keys.includes(ui.type)) ui.type = 'all';
  const list = events.filter((e) => ui.type === 'all' || e.type === ui.type);
  const rows = sortRows(datedRows(list));
  ui.shown = rows.map((row) => row.event);

  document.title = `Recap – your ${year} recap`;
  if (sampleMode) document.title = 'Recap - Sample season';
  setText(view.title, sampleMode ? 'Sample season' : `Your ${year} recap`);
  renderHeader(sync, events);
  renderReview(recap);
  renderBanner(sync, events.length > 0);
  renderChips(keys);
  renderProgress(sync, year);

  view.skeleton.hidden = !(syncing && events.length === 0);
  view.empty.hidden = syncing || events.length > 0;
  setText(view.emptyText, `No eligible tournament results in ${year} yet.`);
  renderAbsent(recap);
  if (!events.length && recap?.absent?.length) setText(view.emptyText, 'All events are marked “Did not attend”. Restore them below.');
  view.content.hidden = rows.length === 0;

  if (rows.length) {
    renderTiles(list);
    view.bars.replaceChildren(...byType(events).map(barRow));
    renderTable(rows);
  }

  if (focusKey) document.querySelector(`[data-focus-key="${CSS.escape(focusKey)}"]`)?.focus();
}

view.syncNow.addEventListener('click', requestSync);
view.exportCsv.addEventListener('click', downloadCsv);
view.chips.addEventListener('keydown', onChipKeys);
for (const button of view.sortButtons) {
  button.addEventListener('click', () => {
    const key = button.dataset.sort;
    if (ui.sort === key) ui.dir = ui.dir === 'asc' ? 'desc' : 'asc';
    else {
      ui.sort = key;
      ui.dir = SORTS[key].first;
    }
    render();
  });
}

if (sampleMode) {
  $('sample-link').href = 'stats.html';
  $('sample-link').textContent = 'Return to my stats';
  $('reset-sample').hidden = false;
  $('reset-sample').onclick = () => {
    resetSample();
    ui.type = 'all';
    ui.recap = sampleSeason();
    render();
  };
  $('story').href = '../story/story.html?sample=1';
  view.syncNow.hidden = view.makeCard.hidden = view.exportCsv.hidden = true;
} else onResultsChange((recap) => {
  ui.recap = recap;
  render();
});

ui.recap = sampleMode ? sampleSeason() : await getResults();
render();
