// Duty reference: one search over OTC drugs, IV drugs, labs, abbreviations and sizes.
import { loadScript, esc } from './load.js';

export const TYPES = {
  iv: { label: 'IV drugs', one: 'IV drug', ico: 'IV' },
  otc: { label: 'OTC drugs', one: 'OTC drug', ico: 'Rx' },
  lab: { label: 'Labs', one: 'Lab', ico: 'Lab' },
  abbr: { label: 'Abbreviations', one: 'Abbreviation', ico: 'Aa' },
  size: { label: 'Sizes', one: 'Size', ico: 'G' }
};

let index = null;

const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9.+/ ]+/g, ' ').replace(/\s+/g, ' ').trim();

export async function loadReference() {
  if (index) return index;
  await Promise.all([
    '/assets/otc-data.js', '/assets/iv-drug-study.js', '/assets/lab-values.js',
    '/assets/abbreviations.js', '/assets/sizes.js', '/assets/clinical-calculators.js'
  ].map(loadScript));

  const entries = [];
  const add = (type, item, title, subtitle, extra) => {
    entries.push({ type, item, key: type + ':' + item.id, title, subtitle, t: norm(title), h: norm([title, subtitle, extra].join(' ')) });
  };
  (window.NursePathIV ? window.NursePathIV.drugs : []).forEach((d) =>
    add('iv', d, d.name, d.drugClass, [d.aliases.join(' '), d.ph_brands.join(' '), d.tags.join(' '), d.uses].join(' ')));
  (window.NursePathOTCData || []).forEach((d) =>
    add('otc', d, d.name, (d.additionalInfo && d.additionalInfo.drugClass) || d.uses, [(d.ph_brands || []).join(' '), (d.tags || []).join(' '), d.additionalInfo ? (d.additionalInfo.genericNames || []).join(' ') : '', d.uses].join(' ')));
  (window.labDatabase || []).forEach((l) =>
    add('lab', l, l.abbrev ? `${l.abbrev} · ${l.name}` : l.name, l.adultRange, [l.name, l.panel, (l.aliases || []).join(' ')].join(' ')));
  (window.abbrevDatabase || []).forEach((a) =>
    add('abbr', a, a.abbrev, a.meaning, [a.where, (a.aliases || []).join(' '), a.danger ? 'do not use' : ''].join(' ')));
  (window.sizeDatabase || []).forEach((s) =>
    add('size', s, s.name, s.spec, [s.family, s.use, s.color].join(' ')));

  index = { entries, byKey: new Map(entries.map((e) => [e.key, e])) };
  return index;
}

export function search(q, type) {
  const query = norm(q);
  const pool = type ? index.entries.filter((e) => e.type === type) : index.entries;
  if (!query) return pool.slice().sort((a, b) => a.title.localeCompare(b.title));

  const words = query.split(' ');
  const scored = [];
  pool.forEach((e) => {
    let s = 0;
    if (e.t === query) s += 100;
    else if (e.t.startsWith(query)) s += 60;
    else if (e.t.split(' ').some((w) => w.startsWith(query))) s += 40;
    else if (e.t.includes(query)) s += 25;
    if (words.every((w) => e.h.includes(w))) s += 10;
    if (s) scored.push({ e, s });
  });

  // Nothing found: allow small spelling slips ("vancomicin", "paracetamal").
  if (!scored.length && query.length >= 4 && window.NursePathCalculators) {
    const lev = window.NursePathCalculators.levenshtein;
    pool.forEach((e) => {
      const best = Math.min(...e.h.split(' ').filter((w) => w.length >= 3).map((w) => lev(query, w)));
      const limit = query.length >= 8 ? 2 : 1;
      if (best <= limit) scored.push({ e, s: 5 - best });
    });
  }
  return scored.sort((a, b) => b.s - a.s || a.e.title.localeCompare(b.e.title)).slice(0, 40).map((x) => x.e);
}

export function getEntry(key) {
  return index && index.byKey.get(key);
}

/* Detail sheets ------------------------------------------------------------ */
const row = (label, value, cls = '') => value ? `<div class="${cls}"><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>` : '';

export function detailHtml(entry) {
  const it = entry.item;
  const t = TYPES[entry.type];
  let head = `<p class="eyebrow">${esc(t.one)}</p><h2 id="sheet-title">${esc(entry.title)}</h2>`;
  let body = '';
  let actions = '';

  if (entry.type === 'iv') {
    head += `<p class="meta">${esc(it.drugClass)}${it.highAlert ? '<span class="badge">High alert</span>' : ''}</p>`;
    body = row('Brands (PH)', it.ph_brands.join(', ')) + row('Uses', it.uses) + row('Preparation', it.prep) + row('Rate', it.rate)
      + row('Compatibility', it.compatibility) + row('Before', it.before) + row('During', it.during) + row('After', it.after)
      + row('Monitor', it.monitoring) + row('Antidote', it.antidote && it.antidote !== 'None.' ? it.antidote : '');
    actions = `<button class="btn" data-drugstudy="${esc(entry.key)}">Make drug study</button>`;
  } else if (entry.type === 'otc') {
    const a = it.additionalInfo || {};
    head += `<p class="meta">${esc(a.drugClass || '')}</p>`;
    body = row('Brands (PH)', (it.ph_brands || []).join(', ')) + row('Uses', it.uses) + row('When to give', it.whenToGive)
      + row('Usual dose', a.dosing) + row('Watch out', it.contraindications, 'warn');
    actions = `<button class="btn" data-drugstudy="${esc(entry.key)}">Make drug study</button>`;
  } else if (entry.type === 'lab') {
    head += `<p class="meta">${esc(it.panel)} · ${esc(it.specimen)}</p>`;
    body = row('Adult range', it.adultRange) + row('High', it.high) + row('Low', it.low) + row('Nursing', it.nursing) + row('Note', it.notes);
  } else if (entry.type === 'abbr') {
    head += `<p class="meta">${esc(it.meaning)}${it.danger ? '<span class="badge">Do not use</span>' : ''}</p>`;
    body = row('Seen in', it.where) + row('Write instead', it.caution, 'warn');
  } else if (entry.type === 'size') {
    head += `<p class="meta">${esc(it.spec)}</p>`;
    body = row('Use', it.use) + row('Angle', it.angle) + row('Hub color', it.color) + row('Note', it.note);
  }

  const foot = entry.type === 'lab' ? 'Typical adult textbook range. The lab printout and your CI win.'
    : entry.type === 'size' ? 'The package label and your CI win.'
      : entry.type === 'abbr' ? 'Hospital policy and the written-out order win.'
        : 'Study reference. The written order and ward protocol decide the dose and rate.';

  return `${head}<dl class="kv">${body}</dl><p class="note">${esc(foot)}</p>${actions ? `<div class="sheet-actions">${actions}</div>` : ''}`;
}

/* Drug study --------------------------------------------------------------- */
// The fields Philippine CIs usually ask for, filled from the reference.
export function drugStudyRows(entry) {
  const it = entry.item;
  if (entry.type === 'iv') {
    return [
      ['Generic name', it.name],
      ['Brand name', it.ph_brands.join(', ')],
      ['Classification', it.drugClass],
      ['Mechanism of action', it.mechanism],
      ['Indications', it.indications || it.uses],
      ['Contraindications', it.contraindications],
      ['Side / adverse effects', it.adverse],
      ['Drug interactions', it.interactions],
      ['Preparation & rate', [it.prep, it.rate].filter(Boolean).join('\n')],
      ['Nursing responsibilities', [`Before: ${it.before}`, `During: ${it.during}`, `After: ${it.after}`, it.monitoring ? `Monitor: ${it.monitoring}` : ''].filter(Boolean).join('\n')],
      ['Health teaching', it.teaching],
      ['Evaluation', it.evaluation]
    ];
  }
  const a = it.additionalInfo || {};
  return [
    ['Generic name', (a.genericNames && a.genericNames.length ? a.genericNames.slice(0, 2).join(' / ') : it.name)],
    ['Brand name', (it.ph_brands || []).join(', ')],
    ['Classification', a.drugClass],
    ['Mechanism of action', a.mechanismOfAction],
    ['Indications', a.usesExpanded || it.uses],
    ['Contraindications', a.contraindicationsExpanded || it.contraindications],
    ['Side / adverse effects', a.sideEffects],
    ['Drug interactions', a.drugInteractions],
    ['Usual dose', a.dosing],
    ['Nursing responsibilities', a.nursingConsiderations],
    ['Health teaching', a.patientEducation]
  ];
}

export const ORDER_FIELDS = [['Ordered dose', 'dose'], ['Route', 'route'], ['Frequency', 'freq']];

export function drugStudyHtml(entry) {
  const rows = drugStudyRows(entry).filter(([, v]) => v);
  const orderRows = ORDER_FIELDS.map(([label, id]) =>
    `<div class="ds-row"><div>${label}</div><div><input id="ds-${id}" aria-label="${label}" placeholder="From the chart" autocomplete="off"></div></div>`).join('');
  return `
    <div class="print-area">
      <p class="eyebrow">Drug study</p>
      <h2 id="sheet-title">${esc(entry.item.name)}</h2>
      <div class="ds">${orderRows}${rows.map(([k, v]) => `<div class="ds-row"><div>${esc(k)}</div><div>${esc(v)}</div></div>`).join('')}</div>
      <p class="note">Draft from the NursePath reference. Check every line against your drug handbook and the written order before you submit it. Nothing you type in the first three rows is saved.</p>
    </div>
    <div class="sheet-actions no-print">
      <button class="btn" data-copy-ds="${esc(entry.key)}">Copy text</button>
      <button class="btn ghost" data-print>Print</button>
    </div>`;
}

export function drugStudyText(entry, orderValues) {
  const lines = [`DRUG STUDY: ${entry.item.name}`, ''];
  ORDER_FIELDS.forEach(([label, id]) => lines.push(`${label}: ${orderValues[id] || '________'}`));
  drugStudyRows(entry).filter(([, v]) => v).forEach(([k, v]) => { lines.push('', k.toUpperCase(), v); });
  lines.push('', 'Draft from NursePath. Verify with your drug handbook and the written order.');
  return lines.join('\n');
}
