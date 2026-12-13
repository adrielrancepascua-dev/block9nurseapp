// Duty calculators for v3. Each one matches the current app (js/script-4.js,
// assets/ui-helpers.js): the same formulas, options, wording and copy text.
// Shared pieces come from /assets: clinical-calculators.js (math),
// scale-rubrics.js (APGAR/GCS/Braden options), vitals-engine.js and
// interpretation-content.js (vital-signs interpretation).
import { esc } from './load.js';

/* Small builders --------------------------------------------------------- */
const num = (root, id) => {
  const el = root.querySelector('#' + id);
  const raw = el ? String(el.value).trim() : '';
  const n = raw === '' ? NaN : Number(raw);
  return Number.isFinite(n) ? n : NaN;
};
const field = (id, label, attrs = '') =>
  `<div class="field"><label for="${id}">${label}</label><input id="${id}" inputmode="decimal" autocomplete="off" ${attrs}></div>`;
const select = (id, label, options) =>
  `<div class="field"><label for="${id}">${label}</label><select id="${id}">${options.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('')}</select></div>`;
const waiting = (text) => `<p class="note">${esc(text)}</p>`;
const tools = (copy) => `<div class="calc-tools">
  <button type="button" class="btn small ghost" data-copy="${esc(copy || '')}" ${copy ? '' : 'disabled'}>Copy result</button>
  <button type="button" class="btn small ghost" data-reset>Reset</button></div>`;
const answer = (big, small, { copy = '', band = '' } = {}) =>
  `<div class="answer ${band ? 'band-' + band : ''}"><div class="big num">${big}</div>${small ? `<div class="small">${small}</div>` : ''}</div>${tools(copy)}`;
const seg = (id, label, options, value) => `
  <div class="field"><label>${label}</label>
    <div class="seg" role="group" aria-label="${esc(label)}" data-seg="${id}">
      ${options.map(([v, t]) => `<button type="button" data-v="${v}" aria-pressed="${String(v) === String(value)}">${esc(t)}</button>`).join('')}
    </div></div>`;
const segValue = (root, id) => {
  const on = root.querySelector(`[data-seg="${id}"] [aria-pressed="true"]`);
  return on ? on.dataset.v : null;
};
const localDate = (value) => {
  if (!value) { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/* Form calculators: re-render the result on every input --------------------- */
function formCalc(def) {
  return {
    ...def,
    mount(body) {
      const draw = () => { body.querySelector('[data-out]').innerHTML = def.out(body); };
      const reset = () => { body.innerHTML = `<form class="form" onsubmit="return false">${def.form()}</form><div data-out></div>`; draw(); };
      body.addEventListener('input', draw);
      body.addEventListener('change', draw);
      body.addEventListener('click', (e) => {
        const b = e.target.closest('[data-seg] button');
        if (b) { b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); draw(); }
        if (e.target.closest('[data-reset]')) reset();
      });
      reset();
    }
  };
}

/* IV flow rate -------------------------------------------------------------- */
const DROP_SETS = [['10', 'Macro 10 · Blood/colloids'], ['15', 'Macro 15 · Standard'], ['20', 'Macro 20 · Fast flow'], ['60', 'Micro 60 · Peds/meds']];
const iv = formCalc({
  id: 'iv', title: 'IV flow rate', blurb: 'mL/hr and gtt/min', tag: 'Most used', group: 'duty',
  form: () => field('iv-vol', 'Volume (mL)', 'placeholder="1000"') + field('iv-hrs', 'Time (hours)', 'placeholder="8"')
    + `<div class="field"><label for="iv-df">Drop factor (gtt/mL)</label><select id="iv-df">${DROP_SETS.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></div>`,
  out(root) {
    const v = num(root, 'iv-vol'); const h = num(root, 'iv-hrs'); const df = Number(root.querySelector('#iv-df').value);
    if (!(v && h)) return waiting('Enter volume, time, and drop factor to compute.') + tools('');
    const mlhr = v / h; const gtt = Math.round((mlhr / 60) * df);
    const dfLabel = df === 60 ? 'micro drip (peds/meds)' : 'macro drip';
    const copy = `${mlhr.toFixed(1)} mL/hr → ${gtt} gtt/min using ${df} gtt/mL (${dfLabel}).`;
    return answer(`${gtt} gtt/min`, `${mlhr.toFixed(1)} mL/hr · ${df} gtt/mL ${dfLabel}<br>${v}÷${h} = ${mlhr.toFixed(1)} mL/hr; (${mlhr.toFixed(1)}÷60)×${df} ≈ ${gtt} gtt/min`, { copy });
  }
});

/* BMI ------------------------------------------------------------------------ */
const bmi = formCalc({
  id: 'bmi', title: 'BMI', blurb: 'WHO adult category', group: 'duty',
  form: () => field('bmi-kg', 'Weight (kg)', 'placeholder="60"') + field('bmi-cm', 'Height (cm)', 'placeholder="160"'),
  out(root) {
    const kg = num(root, 'bmi-kg'); const cm = num(root, 'bmi-cm');
    const checks = [];
    if (Number.isFinite(kg) && (kg < 1 || kg > 350)) checks.push(`Weight ${kg} kg is ${kg <= 0 ? 'not above 0 kg' : 'outside 1–350 kg'}. Check for a typo or unit mix-up.`);
    if (Number.isFinite(cm) && (cm < 30 || cm > 250)) checks.push(`Height ${cm} cm is ${cm <= 0 ? 'not above 0 cm' : 'outside 30–250 cm'}. Check for a typo or unit mix-up.`);
    const checkHtml = checks.length ? `<div class="entry-check">${checks.map((c) => `<p>${esc(c)}</p>`).join('')}</div>` : '';
    if (!(kg > 0 && cm > 0)) return checkHtml + waiting(`${Number.isFinite(cm) ? '' : 'Height not entered. '}${Number.isFinite(kg) ? '' : 'Weight not entered.'}`) + tools('');
    const value = (kg / Math.pow(cm / 100, 2)).toFixed(1);
    const n = Number(value);
    const cat = n < 18.5 ? 'Underweight' : n < 25 ? 'Normal Weight' : n < 30 ? 'Overweight' : 'Obese';
    const band = n < 18.5 ? 'moderate' : n < 25 ? 'mild' : n < 30 ? 'moderate' : 'severe';
    return checkHtml + answer(value, `Category: ${cat} (WHO adult)<br>${kg} ÷ (${cm}/100)² = ${value}`, { copy: `BMI ${value}, ${cat}. Weight ${kg} kg, height ${cm} cm.`, band });
  }
});

/* AOG & EDD ------------------------------------------------------------------ */
// Key pregnancy milestones, as listed in the current app (assets/ui-helpers.js).
const MILESTONES = [
  [6, 'Heartbeat detectable on ultrasound'], [8, 'All major organs forming'], [10, 'End of embryonic period (now fetus)'],
  [12, 'First trimester screening (NT scan)'], [13, 'Second trimester begins'], [16, 'Quickening (may feel movement)'],
  [18, 'Anomaly scan (18–22 weeks)'], [24, 'Viability threshold'], [27, 'Third trimester begins'],
  [28, 'GDM screening / Anti-D if Rh negative'], [32, 'Growth scan recommended'], [34, 'Group B Strep screening (35–37 wks)'],
  [37, 'Early term (safe for delivery)'], [39, 'Full term'], [40, 'Estimated due date'],
  [41, 'Late term: monitoring recommended'], [42, 'Post-term: induction usually recommended']
];

function milestonesHtml(lmp, weeks) {
  // Passed milestones, plus anything coming up in the next four weeks.
  const rows = MILESTONES.filter(([wk]) => weeks >= wk - 4).map(([wk, name]) => {
    const date = new Date(lmp.getFullYear(), lmp.getMonth(), lmp.getDate() + wk * 7)
      .toLocaleDateString('en-PH', { month: 'short', day: 'numeric' });
    const done = weeks >= wk;
    return `<li class="${done ? 'done' : 'soon'}"><span class="mark" aria-hidden="true">${done ? '✓' : '○'}</span>
      <span class="what">${esc(name)}<span class="sr">${done ? ' (passed)' : ' (coming up)'}</span></span><span class="when num">wk ${wk} · ${date}</span></li>`;
  }).join('');
  return rows ? `<div class="milestones"><p class="eyebrow">Key milestones</p><ul>${rows}</ul></div>` : '';
}

const aog = formCalc({
  id: 'aog', title: 'AOG & EDD', blurb: "Naegele's rule + milestones", tag: 'OB', group: 'duty',
  form: () => `<div class="field"><label for="aog-lmp">First day of LMP</label><input id="aog-lmp" type="date"></div>
    <div class="field"><label for="aog-on">Calculate for (leave blank for today)</label><input id="aog-on" type="date"></div>`,
  out(root) {
    const v = root.querySelector('#aog-lmp').value;
    if (!v) return waiting('Pick the first day of the last menstrual period.') + tools('');
    const lmp = localDate(v);
    const onVal = root.querySelector('#aog-on').value;
    const on = onVal ? localDate(onVal) : localDate();
    const days = Math.round((on - lmp) / 86400000);
    if (days < 0) return waiting('The LMP is after the calculation date.') + tools('');
    const w = Math.floor(days / 7); const r = days % 7;
    const edd = new Date(lmp.getFullYear(), lmp.getMonth(), lmp.getDate() + 280);
    const left = Math.round((edd - on) / 86400000);
    // Same bands as the current app (assets/ui-helpers.js).
    const tri = w < 13 ? ['1st trimester', 'Weeks 1–12: embryonic development, organ formation']
      : w < 27 ? ['2nd trimester', 'Weeks 13–26: fetal growth, movement felt, viability threshold']
        : w <= 42 ? ['3rd trimester', 'Weeks 27–40: rapid growth, lung maturation, preparation for birth']
          : ['Post-term', 'Beyond 42 weeks: needs prompt medical evaluation'];
    const fmt = edd.toLocaleDateString('en-PH', { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric' });
    const due = left > 0 ? `${left} days to go` : left === 0 ? 'Due today' : `${-left} days past the EDD`;
    const copy = `AOG ${w}w ${r}d · ${tri[0]}. EDD ${fmt}. LMP + 280 days = EDD.`;
    return answer(`${w}w ${r}d`, `${tri[0]} · ${days} days from LMP<br>EDD ${fmt} · ${due}<br>${tri[1]}`, { copy })
      + milestonesHtml(lmp, w);
  }
});

/* Pediatric dose ------------------------------------------------------------- */
const peds = formCalc({
  id: 'peds', title: 'Pediatric dose', blurb: "mg/kg, Clark's, Young's", tag: 'Peds', group: 'duty',
  form: () => field('pd-kg', 'Weight (kg)') + field('pd-age', 'Age (years)', 'placeholder="for Young\'s"')
    + field('pd-mgkg', 'Dose (mg/kg)') + field('pd-adult', 'Adult dose (mg)', 'placeholder="for Clark\'s / Young\'s"')
    + field('pd-max', 'Max single dose (mg, optional)'),
  out(root) {
    const r = window.NursePathCalculators.pediatricDose({
      weightKg: num(root, 'pd-kg'), ageYears: num(root, 'pd-age'), mgPerKg: num(root, 'pd-mgkg'),
      adultDoseMg: num(root, 'pd-adult'), maxDoseMg: Number.isFinite(num(root, 'pd-max')) ? num(root, 'pd-max') : null
    });
    const show = (v) => (v != null ? `${v} mg` : '--');
    if (r.weightBasedMg == null && r.clarksMg == null && r.youngsMg == null) return waiting('Enter weight + mg/kg (and adult dose for Clark/Young).') + tools('');
    const lines = `<dl class="mini"><div><dt>Weight-based</dt><dd>${show(r.weightBasedMg)}</dd></div><div><dt>Clark's rule</dt><dd>${show(r.clarksMg)}</dd></div><div><dt>Young's rule</dt><dd>${show(r.youngsMg)}</dd></div></dl>`;
    const meaning = r.weightBasedMg != null ? `Prefer mg/kg for practice (${r.weightBasedMg} mg). Clark/Young are exam-style cross-checks.` : 'Enter weight + mg/kg (and adult dose for Clark/Young).';
    const copy = `Peds dose: weight-based ${show(r.weightBasedMg)}; Clark's ${show(r.clarksMg)}; Young's ${show(r.youngsMg)}. ${(r.notes || []).join(' ')}`;
    return answer(r.weightBasedMg != null ? `${r.weightBasedMg} mg` : show(r.clarksMg != null ? r.clarksMg : r.youngsMg), `${lines}${esc(meaning)}<br>${esc((r.notes || []).join(' '))}<br>The written order decides the dose.`, { copy });
  }
});

/* Scales: one open section at a time, auto-advance, like the current app ---- */
function scaleHtml(rubric, state, open) {
  return rubric.map((item) => {
    const chosen = item.options.find((o) => String(o.value) === String(state[item.id]));
    const isOpen = open === item.id;
    const badge = (v) => (v === 'NT' ? 'VT' : v);
    const summary = chosen ? `${badge(chosen.value)} · ${chosen.label}` : 'Not scored';
    return `<section class="scale-sec ${isOpen ? 'open' : ''} ${chosen ? 'done' : ''}">
      <button type="button" class="scale-head" data-open="${item.id}" aria-expanded="${isOpen}">
        <span class="nm">${esc(item.name)}</span><span class="sm">${esc(summary)}</span></button>
      ${isOpen ? `<div class="scale-body">${item.hint ? `<p class="note" style="margin:0 0 6px">${esc(item.hint)}</p>` : ''}${item.options.map((o) => {
        const sel = String(o.value) === String(state[item.id]);
        return `<button type="button" class="scale-opt" data-pick="${item.id}" data-v="${esc(o.value)}" aria-pressed="${sel}">
          <span class="v">${esc(badge(o.value))}</span><span><b>${esc(o.label)}</b><br><span class="d">${esc(o.desc)}</span></span></button>`;
      }).join('')}</div>` : ''}
    </section>`;
  }).join('');
}

function scaleCalc(def) {
  return {
    ...def,
    mount(body) {
      let ctx = def.init();
      const draw = () => {
        const rubric = def.rubric();
        const state = def.state(ctx);
        body.innerHTML = `${def.top ? def.top(ctx) : ''}<div data-out>${def.out(ctx)}</div><div class="scale">${scaleHtml(rubric, state, ctx.open)}</div>`;
      };
      body.addEventListener('click', (e) => {
        const head = e.target.closest('[data-open]');
        const pick = e.target.closest('[data-pick]');
        const other = e.target.closest('[data-ctx]');
        if (pick) {
          const raw = pick.dataset.v;
          def.state(ctx)[pick.dataset.pick] = raw === 'NT' ? 'NT' : Number(raw);
          const next = def.rubric().find((r) => def.state(ctx)[r.id] == null);
          ctx.open = next ? next.id : null;
          draw();
        } else if (head) {
          ctx.open = ctx.open === head.dataset.open ? null : head.dataset.open;
          draw();
        } else if (other && def.onCtx) {
          def.onCtx(ctx, other.dataset.ctx); draw();
        } else if (e.target.closest('[data-reset]')) {
          ctx = def.reset(ctx); draw();
        }
      });
      draw();
    }
  };
}

const blank = (rubric) => Object.fromEntries(rubric.map((r) => [r.id, null]));

const gcs = scaleCalc({
  id: 'gcs', title: 'GCS', blurb: 'Eye, verbal, motor', tag: 'Neuro', group: 'scores',
  rubric: () => window.NursePathScales.gcs.map((r) => ({ ...r, id: r.key })),
  init: () => ({ s: { eye: null, verbal: null, motor: null }, open: 'eye' }),
  reset: () => ({ s: { eye: null, verbal: null, motor: null }, open: 'eye' }),
  state: (c) => c.s,
  out(c) {
    const s = c.s;
    const parts = `${s.eye != null ? 'E' + s.eye : 'E—'} ${s.verbal == null ? 'V—' : s.verbal === 'NT' ? 'VT' : 'V' + s.verbal} ${s.motor != null ? 'M' + s.motor : 'M—'}`;
    if (s.eye == null || s.verbal == null || s.motor == null) {
      const started = s.eye != null || s.verbal != null || s.motor != null;
      return answer(started ? `GCS ${parts}` : parts, `${started ? 'Select Eye, Verbal, and Motor.<br>' : ''}Mild 13–15 · Moderate 9–12 · Severe ≤8`);
    }
    if (s.verbal === 'NT') {
      const line = `GCS E${s.eye} VT M${s.motor}`;
      return answer(line, 'Verbal not assessed. Not a 3–15 total.<br>Chart VT when the person cannot speak. Confirm how your unit totals an intubated GCS with your Clinical Instructor.', { copy: `${line}, verbal not assessed` });
    }
    const r = window.NursePathCalculators.gcsScore(s.eye, s.verbal, s.motor);
    const band = r.total <= 8 ? 'severe' : r.total <= 12 ? 'moderate' : 'mild';
    return answer(`GCS ${r.total}`, `(E${r.eye} V${r.verbal} M${r.motor}) · ${esc(r.severity)}<br>${esc(r.attention)}`,
      { copy: `GCS ${r.total} (E${r.eye} V${r.verbal} M${r.motor}), ${band}`, band });
  }
});

const apgar = scaleCalc({
  id: 'apgar', title: 'APGAR', blurb: 'At 1, 5 and 10 minutes', tag: 'OB', group: 'scores',
  rubric: () => window.NursePathScales.apgar,
  init: () => ({ min: '1', by: { 1: blank(window.NursePathScales.apgar), 5: blank(window.NursePathScales.apgar), 10: blank(window.NursePathScales.apgar) }, open: 'appearance' }),
  reset: (c) => ({ ...c, by: { ...c.by, [c.min]: blank(window.NursePathScales.apgar) }, open: 'appearance' }),
  state: (c) => c.by[c.min],
  onCtx: (c, min) => { c.min = min; const next = window.NursePathScales.apgar.find((r) => c.by[min][r.id] == null); c.open = next ? next.id : null; },
  top: (c) => `<div class="seg" role="group" aria-label="Minute" style="margin-bottom:12px">${['1', '5', '10'].map((m) => {
    const done = window.NursePathScales.apgar.every((r) => c.by[m][r.id] != null);
    return `<button type="button" data-ctx="${m}" aria-pressed="${c.min === m}">${m} min${done ? ' ✓' : ''}</button>`;
  }).join('')}</div>`,
  out(c) {
    const rubric = window.NursePathScales.apgar;
    const s = c.by[c.min];
    const answered = rubric.filter((r) => s[r.id] != null);
    if (answered.length < rubric.length) {
      return answer(answered.length ? `APGAR ${answered.reduce((t, r) => t + s[r.id], 0)} so far` : 'APGAR —', `${answered.length} of 5 at ${c.min} min. Select every sign.`);
    }
    const r = window.NursePathCalculators.apgarScore(s);
    const band = r.total <= 3 ? 'severe' : r.total <= 6 ? 'moderate' : 'mild';
    const parts = rubric.map((x) => `${x.short} ${s[x.id]}`).join(', ');
    return answer(`APGAR ${r.total}`, `at ${c.min} min · ${esc(parts)}<br>${esc(r.interpretation)}`,
      { copy: `APGAR ${r.total} at ${c.min} min. ${parts}. ${r.interpretation}`, band });
  }
});

const braden = scaleCalc({
  id: 'braden', title: 'Braden', blurb: 'Pressure injury risk', tag: 'Skin', group: 'scores',
  rubric: () => window.NursePathScales.braden,
  init: () => ({ s: blank(window.NursePathScales.braden), open: 'sensory' }),
  reset: () => ({ s: blank(window.NursePathScales.braden), open: 'sensory' }),
  state: (c) => c.s,
  out(c) {
    const rubric = window.NursePathScales.braden;
    const answered = rubric.filter((r) => c.s[r.id] != null);
    if (answered.length < rubric.length) {
      const soFar = answered.reduce((t, r) => t + c.s[r.id], 0);
      return answer(answered.length ? `Braden ${soFar} so far` : 'Braden —', `${answered.length} of 6 scored.`);
    }
    const r = window.NursePathCalculators.bradenScore(c.s);
    const band = r.total <= 12 ? 'severe' : r.total <= 14 ? 'moderate' : r.total <= 18 ? 'mild' : 'low';
    const parts = rubric.map((x) => `${x.short} ${c.s[x.id]}`).join(', ');
    return answer(`Braden ${r.total}`, `of 23 · ${esc(r.risk)}<br>${esc(r.attention)}`,
      { copy: `Braden ${r.total} of 23, ${r.risk}. ${parts}`, band });
  }
});

/* Rule of Nines --------------------------------------------------------------- */
const RON_LABELS = { head: 'Head & neck', chest: 'Front of trunk', back: 'Back of trunk', arm_r: 'Right arm', arm_l: 'Left arm', leg_r: 'Right leg', leg_l: 'Left leg', perineum: 'Perineum / genitalia' };
const ron = {
  id: 'ron', title: 'Rule of Nines', blurb: 'Adult burn TBSA', tag: 'Burns', group: 'scores',
  mount(body) {
    const C = window.NursePathCalculators;
    const order = ['head', 'chest', 'back', 'arm_r', 'arm_l', 'leg_r', 'leg_l', 'perineum'];
    let fr = Object.fromEntries(order.map((k) => [k, 0]));
    const draw = () => {
      const r = C.ruleOfNines(fr);
      const breakdown = r.breakdown.length ? r.breakdown.map((b) => `${b.label}: ${b.percent}%`).join(' · ') : 'No regions selected';
      const out = r.tbsa > 0
        ? answer(`${r.tbsa}% TBSA`, `${esc(breakdown)}<br>${esc(r.note)}`, { copy: `TBSA ${r.tbsa}% (adult Rule of Nines). ${breakdown}. ${r.note}`, band: r.tbsa > 15 ? 'severe' : 'mild' })
        : answer('0% TBSA', 'Mark each burned region as half or full. Adult proportions only.');
      body.innerHTML = `<div data-out>${out}</div><div class="ron-list">${order.map((id) => {
        const full = C.RULE_OF_NINES_REGIONS.find((x) => x.id === id).full;
        return `<div class="ron-row"><span><b>${RON_LABELS[id]}</b><br><span class="d">${full}%</span></span>
          <div class="seg" role="group" aria-label="${RON_LABELS[id]}">${[[0, 'None'], [0.5, 'Half'], [1, 'Full']].map(([v, t]) =>
            `<button type="button" data-ron="${id}" data-v="${v}" aria-pressed="${fr[id] === v}">${t}</button>`).join('')}</div></div>`;
      }).join('')}</div><p class="note">Adult Rule of Nines for teaching. Children need a Lund–Browder chart.</p>`;
    };
    body.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ron]');
      if (b) { fr[b.dataset.ron] = Number(b.dataset.v); draw(); }
      if (e.target.closest('[data-reset]')) { fr = Object.fromEntries(order.map((k) => [k, 0])); draw(); }
    });
    draw();
  }
};

/* Vital signs: the same engine and result layout as the current app ---------- */
const vitals = {
  id: 'vitals', title: 'Vital signs', blurb: 'Age-aware interpretation of a full set', tag: 'Most used', group: 'duty',
  mount(body) {
    body.innerHTML = `<form class="form" onsubmit="return false">
        <div class="grid2">${field('v-sys', 'Systolic (mmHg)', 'inputmode="numeric"')}${field('v-dia', 'Diastolic (mmHg)', 'inputmode="numeric"')}</div>
        <div class="grid2">${field('v-temp', 'Temperature (°C)')}${field('v-hr', 'Pulse (beats/min)', 'inputmode="numeric"')}</div>
        <div class="grid2">${field('v-rr', 'Resp. rate (/min)', 'inputmode="numeric"')}${field('v-age', 'Age (years)')}</div>
        <div class="grid2">${select('v-sex', 'Sex', [['', 'Select'], ['female', 'Female'], ['male', 'Male']])}
          ${select('v-cond', 'Known conditions', [['none', 'None'], ['hypertension', 'Hypertension'], ['diabetes', 'Diabetes'], ['asthma', 'Asthma'], ['copd', 'COPD'], ['ckd', 'Chronic Kidney Disease'], ['multiple', 'Multiple Conditions']])}</div>
        <div class="grid2" data-ob hidden>${field('v-preg-n', 'Pregnancies', 'inputmode="numeric"')}${select('v-preg', 'Currently pregnant', [['no', 'No'], ['yes', 'Yes']])}</div>
      </form>
      <div data-out></div>
      <p class="note">Numbers you type stay on this screen. Never enter patient names or initials.</p>`;
    const val = (id) => body.querySelector('#' + id).value;
    let timer = null;
    const draw = () => {
      // Pregnancy fields only for females 12–55, as in the current app.
      const age = parseInt(val('v-age'), 10);
      const showOb = val('v-sex') === 'female' && Number.isFinite(age) && age >= 12 && age <= 55;
      const ob = body.querySelector('[data-ob]');
      ob.hidden = !showOb;
      if (!showOb) { body.querySelector('#v-preg-n').value = ''; body.querySelector('#v-preg').value = 'no'; }
      const res = window.NursePathVitals.analyze({
        sys: val('v-sys'), dia: val('v-dia'), temp: val('v-temp'), hr: val('v-hr'), rr: val('v-rr'),
        age: val('v-age'), pregnancies: val('v-preg-n'), pregnant: val('v-preg'), conditions: val('v-cond'), sex: val('v-sex')
      });
      const out = body.querySelector('[data-out]');
      if (!res.ok) { out.innerHTML = waiting('Enter the vital signs to see the findings.'); return; }
      const host = document.createElement('div');
      host.className = 'vitals-result';
      window.renderInterpretation({ container: host, ...res.result });
      out.replaceChildren(host);
    };
    body.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(draw, 250); });
    body.addEventListener('change', draw);
    draw();
  }
};

export const CALCS = [vitals, iv, peds, bmi, aog, gcs, apgar, braden, ron];

export function calcHtml(calc) {
  return `<p class="eyebrow">${calc.group === 'scores' ? 'Score' : 'Calculator'}</p><h2 id="sheet-title">${esc(calc.title)}</h2>
    <div class="calc-body" data-calc="${calc.id}"></div>
    <p class="note">Check the result yourself and with your CI before you act on it.</p>`;
}

export function bindCalc(root, calc) {
  const body = root.querySelector('[data-calc]');
  body.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-copy]');
    if (!b || !b.dataset.copy) return;
    try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied'; } catch (err) { b.textContent = 'Copy blocked'; }
    setTimeout(() => { b.textContent = 'Copy result'; }, 1200);
  });
  calc.mount(body);
}
