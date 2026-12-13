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
    '/assets/abbreviations.js', '/assets/sizes.js', '/assets/clinical-calculators.js',
    '/assets/interpretation-content.js', '/assets/vitals-engine.js', '/assets/scale-rubrics.js'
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
// Field for field the same as the current app's detail views, with the same copy text.
const row = (label, value, cls = '') => value ? `<div class="${cls}"><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>` : '';
const join = (...parts) => parts.filter(Boolean).join(' ');
const SAFETY = { hypertension: 'Hypertension', diabetes: 'Diabetes', asthma: 'Asthma', copd: 'COPD', ckd: 'CKD', pregnancy: 'Pregnancy', liver_disease: 'Liver disease' };

function safetyHtml(map) {
  if (!map) return '';
  const cells = Object.entries(map).map(([k, v]) => {
    const t = String(v);
    const cls = /contra/i.test(t) ? 'bad' : /caution|avoid/i.test(t) ? 'warn' : 'ok';
    return `<li class="${cls}"><span>${esc(SAFETY[k] || k)}</span><b>${esc(t.replace(/^⚠️\s*/, ''))}</b></li>`;
  }).join('');
  return `<div class="safety"><p class="eyebrow">Condition safety</p><ul>${cells}</ul></div>`;
}

const more = (inner) => inner ? `<details class="more"><summary>Full details</summary><dl class="kv">${inner}</dl></details>` : '';

export function copyText(entry) {
  const it = entry.item;
  if (entry.type === 'iv') {
    return [`Drug study: ${it.name}`, `Classification: ${it.drugClass}`, `Brands: ${it.ph_brands.join(', ')}`, `Mechanism: ${it.mechanism}`,
      `Indications: ${it.indications}`, `Contraindications: ${it.contraindications}`, `Adverse effects: ${it.adverse}`, `Preparation: ${it.prep}`,
      `Rate: ${it.rate}`, `Compatibility: ${it.compatibility}`, `Before: ${it.before}`, `During: ${it.during}`, `After: ${it.after}`,
      `Monitoring: ${it.monitoring}`, `Interactions: ${it.interactions}`, `Antidote: ${it.antidote}`, `Evaluation: ${it.evaluation}`,
      `Teaching: ${it.teaching}`, 'Study reference only. The written order and ward protocol decide the dose, dilution, and rate.'].join('\n');
  }
  if (entry.type === 'otc') {
    const info = it.additionalInfo || {};
    return [`Medicine: ${it.name}`, `Brands: ${(it.ph_brands || []).join(', ')}`, `Uses: ${it.uses}`, `When to Give: ${it.whenToGive}`,
      `Contraindications: ${it.contraindications}`, info.drugClass ? `Drug Class: ${info.drugClass}` : ''].filter(Boolean).join('\n');
  }
  if (entry.type === 'lab') {
    const targets = (Array.isArray(it.targets) ? it.targets : []).map((t) => `${t.label}: ${t.range}${t.note ? ' — ' + t.note : ''}`);
    return [`${it.name} (${it.abbrev})`, `Usual range: ${it.adultRange}${it.rangeNote ? ' (' + it.rangeNote + ')' : ''}`, ...targets,
      `High: ${it.high}`, `Low: ${it.low}`, `Nursing: ${it.nursing}`, 'NursePath learning reference — confirm with CI and the lab slip.'].join('\n');
  }
  if (entry.type === 'abbr') return [`${it.abbrev}: ${it.meaning}`, it.where ? `Where: ${it.where}` : '', it.caution ? `${it.danger ? 'Write it out' : 'Watch'}: ${it.caution}` : ''].filter(Boolean).join('\n');
  return [`${it.name}: ${it.spec}`, it.use ? `Use: ${it.use}` : '', it.angle ? `Angle: ${it.angle}` : '', it.color ? `Hub: ${it.color}` : '', it.note ? `Watch: ${it.note}` : ''].filter(Boolean).join('\n');
}

export function detailHtml(entry) {
  const it = entry.item;
  const t = TYPES[entry.type];
  let head = `<p class="eyebrow">${esc(t.one)}</p><h2 id="sheet-title">${esc(entry.type === 'lab' ? it.name : entry.title)}</h2>`;
  let body = '';
  let extra = '';
  let actions = `<button class="btn ghost" data-copy-ref="${esc(entry.key)}">Copy quick reference</button>`;

  if (entry.type === 'iv') {
    const alertLine = it.highAlert ? 'High-alert medication. Read the label, dose, and rate aloud before you give it.' : 'Confirm the five rights before you give it.';
    head += `<p class="meta">${esc(it.drugClass)}${it.highAlert ? '<span class="badge">High alert</span>' : ''}</p>`;
    body = row('PH brands', it.ph_brands.join(', ')) + row('Why', it.uses) + row('Give', it.rate) + row('Before', it.before) + row('Check', alertLine, it.highAlert ? 'warn' : '')
      + row('Why it is given', join(it.uses, it.indications, it.mechanism)) + row('How you give it', join(it.prep, it.rate, it.compatibility))
      + row('Before you give it', join(it.before, it.contraindications), 'warn') + row('While it is running', join(it.during, it.adverse, it.monitoring))
      + row('After the dose', join(it.after, it.evaluation, it.teaching)) + row('If something goes wrong', join(it.antidote, it.interactions));
    extra = more(row('Classification', it.drugClass) + row('Mechanism', it.mechanism) + row('Indications', it.indications) + row('Contraindications', it.contraindications, 'warn')
      + row('Adverse effects', it.adverse, 'warn') + row('Preparation', it.prep) + row('Rate', it.rate) + row('Compatibility', it.compatibility)
      + row('Before', it.before) + row('During', it.during) + row('After', it.after) + row('Monitoring', it.monitoring) + row('Interactions', it.interactions, 'warn')
      + row('Antidote', it.antidote) + row('Evaluation', it.evaluation) + row('Patient teaching', it.teaching));
    actions = `<button class="btn" data-drugstudy="${esc(entry.key)}">Make drug study</button>` + actions;
  } else if (entry.type === 'otc') {
    const a = it.additionalInfo || {};
    const nursing = a.nursingConsiderations ? String(a.nursingConsiderations).split('.')[0] : 'Check duplicates, allergies, pregnancy, and organ impairment before you cite this as reference.';
    head += `<p class="meta">${esc(a.drugClass || 'OTC medicine')}</p>`;
    body = row('PH brands', (it.ph_brands || []).join(', ')) + row('Use', it.uses) + row('Caution', it.contraindications, 'warn')
      + row('Nursing check', nursing.trim().slice(0, 180) + (nursing.length > 180 ? '…' : '')) + row('Origin', it.origin) + row('When to give', it.whenToGive);
    extra = safetyHtml(a.conditionSafetyExpanded || it.conditionSafety) + more(row('Generics', (a.genericNames || []).join(', ')) + row('Drug class', a.drugClass)
      + row('Uses', a.usesExpanded) + row('Mechanism', a.mechanismOfAction) + row('Origin', a.originExpanded) + row('PK', a.pharmacokinetics)
      + row('Dosing', a.dosing) + row('When to give', a.whenToGiveExpanded) + row('Side effects', a.sideEffects)
      + row('Cautions', a.contraindicationsExpanded, 'warn') + row('Interactions', a.drugInteractions, 'warn')
      + row('Nursing', a.nursingConsiderations) + row('Teach', a.patientEducation));
    actions = `<button class="btn" data-drugstudy="${esc(entry.key)}">Make drug study</button>` + actions;
  } else if (entry.type === 'lab') {
    const fx = (window.NursePathLabBody || {})[it.id] || [];
    const targets = Array.isArray(it.targets) ? it.targets : [];
    head += `<p class="meta">${esc(it.abbrev)} · ${esc(it.panel)} · ${esc([it.specimen, it.units].filter(Boolean).join(' · '))}</p>`;
    body = `<div class="hero-range"><span>${targets.length ? 'Usual range' : 'Normal range'}</span><b>${esc(it.adultRange)}</b>${targets.length && it.rangeNote ? `<em>${esc(it.rangeNote)}</em>` : ''}</div>`
      + targets.map((x) => row(x.label, `${x.range}${x.note ? '\n' + x.note : ''}`)).join('')
      + row('Too high: why', it.high) + row('Too high: in the body', fx[0]) + row('Too low: why', it.low) + row('Too low: in the body', fx[1])
      + row('How to test', [it.specimen ? 'Specimen: ' + it.specimen : '', it.notes].filter(Boolean).join('. ')) + row('Nursing watch', it.nursing);
  } else if (entry.type === 'abbr') {
    head += `<p class="meta">${esc(it.meaning)}${it.danger ? '<span class="badge">Do not use</span>' : ''}</p>`;
    body = row('Where you see it', it.where) + row(it.danger ? 'Write it out' : 'Watch', it.caution, it.danger ? 'warn' : '');
  } else if (entry.type === 'size') {
    head += `<p class="meta">${esc(it.spec)}${it.swatch ? `<span class="swatch" style="background:${esc(it.swatch)}"></span>Hub: ${esc(it.color)}` : ''}</p>`;
    body = row('Use', it.use) + row('Insertion angle', it.angle) + row('Watch', it.note, 'warn');
  }

  const foot = entry.type === 'lab' ? 'Teaching ranges. Confirm with the printed slip and your CI.'
    : entry.type === 'size' ? 'Package print, the order, and the CI always win. Hub colors are memory aids.'
      : entry.type === 'abbr' ? 'Hospital policy and the written-out order always win.'
        : entry.type === 'otc' ? 'Learning reference. Apply your own judgment and confirm with your CI or ward protocol.'
          : 'Study reference only. The written order and ward protocol decide the dose, dilution, and rate.';

  return `${head}<dl class="kv">${body}</dl>${extra}<p class="note">${esc(foot)}</p><div class="sheet-actions">${actions}</div>`;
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
