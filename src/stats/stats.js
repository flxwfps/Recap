import { ext } from '../shared/extension.js';
import { animateRing } from '../shared/ring.js';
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
import { getResults, onResultsChange, applyDrop, saveDrop, setAbsent } from '../lib/drops.js';

const TCGPLUS_URL = 'https://www.bandai-tcg-plus.com/';
const CARD_URL = '../card/card.html';
const SYNC_COOLDOWN_MS = 10 * 60 * 1000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ARROW_STEP = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
const CSV_HEADER = [
  'Date',
  'Event',
  'Type',
  'City',
  'Region',
  'Rank',
  'Record',
  'Rounds',
  'Dropped after round',
  'Original rank',
  'Original record',
  'Original rounds'
];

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

const ui = {
  recap: null,
  type: 'all',
  sort: 'date',
  dir: 'asc',
  shown: [],
  bannerKey: '',
  cooldownTimer: 0
};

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
  const query = new URLSearchParams({
    applicationOpenFlg: 'false',
    'countryCode[]': event.country ?? '',
    distance: '',
    eventFormatId: '',
    eventSeriesId: '',
    favorite: '0',
    gameFormatId: '',
    gameTitleId: '',
    infinite: 'false',
    keyword: '',
    limit: '20',
    offset: '0',
    organizerId: '',
    organizerName: '',
    pastEventDisplayFlg: '1',
    postcode: '',
    'prefCode[]': '',
    selectedTab: '3',
    streetAddress: ''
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
    event.original ? 'DNF' : (event.rank ?? ''),
    formatRecord(tally([event])),
    event.rounds.join(''),
    event.original ? event.rounds.length : '',
    (event.original ?? event).rank ?? '',
    formatRecord(tally([event.original ?? event])),
    (event.original ?? event).rounds.join('')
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
  const kind = sync.state === 'signed_out' ? 'needs_tcgplus' : (sync.error?.kind ?? 'unknown');
  const cause = FAILURE_CAUSE[kind] ?? FAILURE_CAUSE.unknown;
  if (!hasEvents) return { kind, text: cause };
  const kept = sync.lastSuccessAt
    ? `Showing data from ${formatDay(sync.lastSuccessAt)}.`
    : 'Showing the events synced so far.';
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
  for (const [name, value] of Object.entries({
    class: 'banner-icon',
    width: '22',
    height: '22',
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'aria-hidden': 'true'
  })) {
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
  const signIn =
    (needsTcgplus || failure.kind === 'signed_out') &&
    el('a', { className: 'btn-primary', href: TCGPLUS_URL, target: '_blank', rel: 'noopener' }, [
      needsTcgplus ? 'Open TCG+' : 'Sign in to TCG+',
      el('span', { className: 'visually-hidden', text: ' (opens in a new tab)' })
    ]);
  const retry = el('button', { type: 'button', className: 'btn-secondary', onclick: requestSync }, [
    'Try again'
  ]);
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
  setText(
    view.progressText,
    total > 0 ? `Syncing your ${year} events… ${done} of ${total}` : `Syncing your ${year} events…`
  );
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
      return el(
        'button',
        {
          type: 'button',
          className: 'chip',
          role: 'radio',
          'aria-checked': String(checked),
          tabindex: checked ? '0' : '-1',
          dataset: { format: key, focusKey: `chip-${key}` },
          onclick: () => pickType(key)
        },
        [key === 'all' ? 'All events' : TYPE_LABEL[key]]
      );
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
  $('finishes').replaceChildren(finishSummary(list));
  const total = tally(list);
  renderOrbit(list.flatMap((e) => e.rounds.filter((code) => code !== 'B')));
  setText(view.rate, formatPct(winRate(total)));
  setText(view.record, formatRecord(total));
  setText(view.events, String(list.length));
  const results = bestRecords(list, 3);
  view.best.replaceChildren(
    ...results.map(({ event, record }) => {
      const place = event.original ? 'DNF' : rankText(event.rank);
      return el(
        'a',
        {
          className: 'highlight',
          href: eventUrl(event),
          target: '_blank',
          rel: 'noopener',
          title: event.name + ' · View on TCG+',
          dataset: { format: event.type, focusKey: 'highlight-' + event.id }
        },
        [
          el('span', { className: event.original ? 'placement dnf' : 'placement', text: place }),
          el('span', { className: 'result-name', text: shortName(event.name, event.city) }),
          el('strong', { text: record }),
          el('span', { className: 'visually-hidden', text: ' (opens TCG+ in a new tab)' })
        ]
      );
    })
  );
  if (!results.length) view.best.textContent = 'No games played yet';
}

function barRow(row) {
  const highlight = ui.type !== 'all';
  const selected = highlight && row.type === ui.type;
  const count = 50;
  const filled = Math.round((row.rate ?? 0) * count);
  const half = (offset) =>
    el(
      'span',
      { className: 'bar-half' },
      Array.from({ length: count / 2 }, (_, i) =>
        el('span', { className: i + offset < filled ? 'bar-fill' : 'bar-empty' })
      )
    );
  return el('div', { className: highlight && !selected ? 'bar-row is-dim' : 'bar-row' }, [
    el('span', { className: 'bar-label' }, [
      row.label,
      selected && el('span', { className: 'visually-hidden', text: ' (selected)' })
    ]),
    el('span', { className: 'bar-track', dataset: { format: row.type }, 'aria-hidden': 'true' }, [
      half(0),
      el('span', { className: 'bar-tick' }),
      half(count / 2)
    ]),
    el('span', { className: 'bar-value num' }, [
      `${formatRecord(row)} · `,
      el('strong', { text: formatPct(row.rate) })
    ])
  ]);
}

function dropInfo(event) {
  if (!event.original) return '';
  const original = event.original;
  return `Did not finish · Dropped after round ${event.rounds.length} · Original ${formatRecord(tally([original]))} · Rank ${rankText(original.rank)}`;
}

function squares(event) {
  const rounds = (event.original ?? event).rounds.map((code, i) =>
    i < event.rounds.length ? code : 'excluded'
  );
  return el(
    'span',
    { className: 'squares', 'aria-hidden': 'true' },
    rounds.map((code) => el('span', { className: `sq sq-${code}` }))
  );
}

function eventLink(event, layout) {
  return el(
    'a',
    {
      href: eventUrl(event),
      target: '_blank',
      rel: 'noopener',
      dataset: { focusKey: `event-${event.id}-${layout}` }
    },
    [event.name, el('span', { className: 'visually-hidden', text: ' (opens TCG+ in a new tab)' })]
  );
}

function newTag(event) {
  return event.isNew && el('span', { className: 'tag-new', text: 'New' });
}

const menu = $('event-actions');
const dialog = $('drop');
const outcomes = { W: 'Win', L: 'Loss', D: 'Draw', B: 'Bye' };

function actions(event, layout) {
  const trigger = el('button', {
    type: 'button',
    className: 'more',
    text: '•••',
    'aria-label': 'Actions for ' + event.name,
    'aria-controls': menu.id,
    'aria-expanded': 'false',
    dataset: { focusKey: `actions-${event.id}-${layout}` }
  });
  trigger.onclick = () => {
    if (menu.matches(':popover-open')) {
      menu.hidePopover();
      return;
    }
    const choice = (text, remove = false) =>
      el('button', {
        type: 'button',
        text,
        onclick: () => {
          menu.hidePopover();
          trigger.focus();
          editDrop(event, remove);
        }
      });
    menu.replaceChildren(
      choice(event.original ? 'Edit drop' : 'Mark as dropped'),
      ...(event.original ? [choice('Remove drop', true)] : []),
      el('a', { href: eventUrl(event), target: '_blank', rel: 'noopener', text: 'View on TCG+' })
    );
    menu.onbeforetoggle = (e) => trigger.setAttribute('aria-expanded', String(e.newState === 'open'));
    menu.showPopover();
    const rect = trigger.getBoundingClientRect();
    menu.style.left = Math.max(8, rect.right - menu.offsetWidth) + 'px';
    menu.style.top =
      (rect.bottom + menu.offsetHeight + 8 > innerHeight
        ? rect.top - menu.offsetHeight - 4
        : rect.bottom + 4) + 'px';
    menu.firstElementChild.focus({ preventScroll: true });
  };
  return trigger;
}

function previewRow(label, before, after) {
  return el('tr', {}, [
    el('th', { scope: 'row', text: label }),
    el('td', { text: before }),
    el('td', { text: after })
  ]);
}

function editDrop(event, remove) {
  const recap = ui.recap;
  const original = event.original ?? event;
  const before = tally([original]);
  const save = $('drop-save');
  const rounds = $('drop-rounds');
  let last = event.original ? event.rounds.length : null;
  $('drop-title').textContent = remove
    ? 'Remove drop?'
    : event.original
      ? 'Edit drop'
      : 'Mark as dropped';
  $('drop-event').textContent = original.name + ' · ' + formatEventDate(original.date);
  $('drop-error').textContent = '';
  rounds.parentElement.hidden = remove;
  const absent = $('absent-toggle');
  absent.parentElement.hidden = remove;
  absent.checked = false;
  const preview = () => {
    save.textContent = absent.checked ? 'Exclude event' : remove ? 'Remove drop' : 'Save drop';
    $('drop-preview').closest('table').hidden = absent.checked;
    for (const [i, label] of [...rounds.children].entries()) {
      const code = absent.checked || (last && i >= last) ? 'excluded' : original.rounds[i];
      label.querySelector('.sq').className = 'sq sq-' + code;
    }
    if (absent.checked) {
      save.disabled = false;
      $('drop-summary').textContent =
        'Exclude this event from your stats, recap card and CSV. Restore it under “Did not attend” at the bottom of My stats.';
      return;
    }
    const after = last ? tally([applyDrop(original, last)]) : null;
    const excluded = original.rounds.length - last;
    save.disabled = !last;
    $('drop-summary').textContent = remove
      ? 'Restore the original record and placement?'
      : last
        ? `Dropped after round ${last} · ${plural(excluded, 'round')} excluded`
        : 'Select a round to preview your record.';
    $('drop-preview').replaceChildren(
      previewRow('Record', formatRecord(before), after ? formatRecord(after) : '—'),
      previewRow('Win rate', formatPct(winRate(before)), after ? formatPct(winRate(after)) : '—'),
      previewRow('Placement', rankText(original.rank), last ? 'DNF' : '—')
    );
  };
  rounds.replaceChildren(
    ...original.rounds.map((code, i) => {
      const input = el('input', {
        type: 'radio',
        name: 'last-round',
        checked: last === i + 1,
        'aria-label': `Round ${i + 1}, ${outcomes[code]}`,
        onchange: () => {
          last = i + 1;
          preview();
        }
      });
      return el('label', { title: outcomes[code] }, [
        input,
        'R' + (i + 1),
        el('span', { className: 'sq' })
      ]);
    })
  );
  absent.onchange = preview;
  preview();
  $('drop-cancel').onclick = () => dialog.close();
  save.onclick = async () => {
    save.disabled = true;
    try {
      if (absent.checked) await setAbsent(recap, event, true);
      else await saveDrop(recap, event, remove ? null : last);
      dialog.close();
    } catch {
      $('drop-error').textContent = 'Could not save this change. Try again.';
      save.disabled = false;
    }
  };
  dialog.showModal();
}

function wideRow(row) {
  const { event, t } = row;
  return el('tr', {}, [
    el('td', { className: 'c-date num', text: formatEventDate(event.date) }),
    el('th', { scope: 'row', className: 'c-event' }, [eventLink(event, 'wide'), newTag(event)]),
    el('td', {}, [
      el('span', {
        dataset: { format: event.type },
        className: `pill pill-${event.type}`,
        text: TYPE_LABEL[event.type] ?? event.type
      })
    ]),
    el('td', {
      className: 'c-loc',
      text: place(event),
      title: event.venue || (event.pin ? 'Confirmed city' : 'Location reported by TCG+')
    }),
    el('td', {
      className: 'c-rank num align-end' + (event.original ? ' dnf' : ''),
      text: event.original ? 'DNF' : rankText(event.rank),
      title: dropInfo(event)
    }),
    el('td', { className: 'num align-end' }, [
      el('div', { className: 'rec', text: formatRecord(t) }),
      el('div', { className: 'rec-pct', text: winsText(row.rate) })
    ]),
    el('td', {}, [
      el('span', {
        className: 'visually-hidden',
        text: [roundsSummary(t), dropInfo(event)].filter(Boolean).join('. ')
      }),
      squares(event)
    ]),
    el('td', { className: 'actions' }, [actions(event, 'wide')])
  ]);
}

function narrowRow(row) {
  const { event, t } = row;
  return el('li', {}, [
    el('div', { className: 'item-name' }, [eventLink(event, 'narrow'), newTag(event)]),
    el('div', {
      className: 'item-meta',
      text: [formatEventDate(event.date), TYPE_LABEL[event.type] ?? event.type, place(event)]
        .filter(Boolean)
        .join(' · ')
    }),
    el('div', { className: 'item-stats num' }, [
      event.original
        ? el('span', { className: 'dnf', text: 'DNF', title: dropInfo(event) })
        : event.rank != null && el('span', { text: `${ordinal(event.rank)} place` }),
      el('span', { text: formatRecord(t) }),
      el('span', {
        className: 'visually-hidden',
        text: [roundsSummary(t), dropInfo(event)].filter(Boolean).join('. ')
      }),
      squares(event),
      actions(event, 'narrow')
    ])
  ]);
}

function renderTable(rows) {
  menu.hidePopover();
  for (const header of view.sortHeaders) {
    const key = header.dataset.sortCol;
    header.setAttribute(
      'aria-sort',
      key === ui.sort ? (ui.dir === 'asc' ? 'ascending' : 'descending') : 'none'
    );
  }
  view.rowsWide.replaceChildren(...rows.map(wideRow));
  view.rowsNarrow.replaceChildren(...rows.map(narrowRow));
}

function renderAbsent(recap) {
  const items = recap?.absent ?? [];
  $('absent-list').hidden = !items.length;
  $('absent-title').textContent = 'Did not attend (' + items.length + ')';
  const rows = items.map((event) => {
    const row = el('div', { className: 'absent-row' }, [
      el('span', { text: formatEventDate(event.date) + ' · ' + event.name })
    ]);
    const restore = el('button', {
      type: 'button',
      className: 'btn-secondary',
      text: 'Restore',
      'aria-label': 'Restore ' + event.name,
      onclick: async () => {
        restore.disabled = true;
        try {
          await setAbsent(recap, event, false);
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
  setText(view.title, `Your ${year} recap`);
  renderHeader(sync, events);
  renderBanner(sync, events.length > 0);
  renderChips(keys);
  renderProgress(sync, year);

  view.skeleton.hidden = !(syncing && events.length === 0);
  view.empty.hidden = syncing || events.length > 0;
  setText(view.emptyText, `No eligible tournament results in ${year} yet.`);
  renderAbsent(recap);
  if (!events.length && recap?.absent?.length)
    setText(view.emptyText, 'All events are marked “Did not attend”. Restore them below.');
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

onResultsChange((recap) => {
  ui.recap = recap;
  render();
});

ui.recap = await getResults();
render();
