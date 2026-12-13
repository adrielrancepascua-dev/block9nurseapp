// Duty calculators. Formulas match the current app; GCS, APGAR and pediatric
// dosing reuse window.NursePathCalculators from /assets/clinical-calculators.js.
import { esc } from './load.js';

const num = (root, id) => {
  const el = root.querySelector('#' + id);
  const n = el ? parseFloat(el.value) : NaN;
  return Number.isFinite(n) ? n : NaN;
};
const field = (id, label, attrs = '') =>
  `<div class="field"><label for="${id}">${label}</label><input id="${id}" inputmode="decimal" autocomplete="off" ${attrs}></div>`;
const answer = (big, small) => `<div class="answer"><div class="big num">${big}</div>${small ? `<div class="small">${small}</div>` : ''}</div>`;
const waiting = (text) => `<p class="note">${esc(text)}</p>`;
const seg = (id, label, options, value) => `
  <div class="field"><label>${label}</label>
    <div class="seg" role="group" aria-label="${esc(label)}" data-seg="${id}">
      ${options.map(([v, t]) => `<button type="button" data-v="${v}" aria-pressed="${String(v) === String(value)}" title="${esc(t)}">${esc(String(v))}</button>`).join('')}
    </div></div>`;
const segValue = (root, id) => {
  const on = root.querySelector(`[data-seg="${id}"] [aria-pressed="true"]`);
  return on ? Number(on.dataset.v) : NaN;
};

const localDate = (value) => {
  if (!value) { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
};

// Key pregnancy milestones, as listed in the current app (assets/ui-helpers.js).
const MILESTONES = [
  [6, 'Heartbeat detectable on ultrasound'],
  [8, 'All major organs forming'],
  [10, 'End of embryonic period (now fetus)'],
  [12, 'First trimester screening (NT scan)'],
  [13, 'Second trimester begins'],
  [16, 'Quickening (may feel movement)'],
  [18, 'Anomaly scan (18–22 weeks)'],
  [24, 'Viability threshold'],
  [27, 'Third trimester begins'],
  [28, 'GDM screening / Anti-D if Rh negative'],
  [32, 'Growth scan recommended'],
  [34, 'Group B Strep screening (35–37 wks)'],
  [37, 'Early term (safe for delivery)'],
  [39, 'Full term'],
  [40, 'Estimated due date'],
  [41, 'Late term: monitoring recommended'],
  [42, 'Post-term: induction usually recommended']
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

export const CALCS = [
  {
    id: 'iv', title: 'IV flow rate', blurb: 'mL/hr and gtt/min', tag: 'Most used',
    form: () => field('iv-vol', 'Volume (mL)', 'placeholder="1000"') + field('iv-hrs', 'Time (hours)', 'placeholder="8"')
      + seg('iv-df', 'Drop factor (gtt/mL)', [[10, 'Macro'], [15, 'Macro'], [20, 'Macro'], [60, 'Micro']], 20),
    out(root) {
      const v = num(root, 'iv-vol'); const h = num(root, 'iv-hrs'); const df = segValue(root, 'iv-df');
      if (!(v > 0 && h > 0)) return waiting('Enter the volume and time.');
      const mlhr = v / h; const gtt = (mlhr / 60) * df;
      return answer(`${Math.round(gtt)} gtt/min`, `${(Math.round(mlhr * 10) / 10)} mL/hr · (${v} mL ÷ ${h} h ÷ 60) × ${df} gtt/mL`);
    }
  },
  {
    id: 'bmi', title: 'BMI', blurb: 'WHO category',
    form: () => field('bmi-kg', 'Weight (kg)', 'placeholder="60"') + field('bmi-cm', 'Height (cm)', 'placeholder="160"'),
    out(root) {
      const kg = num(root, 'bmi-kg'); const cm = num(root, 'bmi-cm');
      if (!(kg > 0 && cm >= 30 && cm <= 250)) return waiting('Enter weight and height (30–250 cm).');
      const bmi = kg / Math.pow(cm / 100, 2);
      const cat = bmi < 18.5 ? 'Underweight' : bmi < 25 ? 'Normal weight' : bmi < 30 ? 'Overweight' : 'Obese';
      return answer(bmi.toFixed(1), `${cat} (WHO adult categories)`);
    }
  },
  {
    id: 'aog', title: 'AOG & EDD', blurb: "Naegele's rule", tag: 'OB',
    form: () => `<div class="field"><label for="aog-lmp">First day of LMP</label><input id="aog-lmp" type="date"></div>
      <div class="field"><label for="aog-on">Calculate for (leave blank for today)</label><input id="aog-on" type="date"></div>`,
    out(root) {
      const v = root.querySelector('#aog-lmp').value;
      if (!v) return waiting('Pick the first day of the last menstrual period.');
      const lmp = localDate(v);
      const onVal = root.querySelector('#aog-on').value;
      const on = onVal ? localDate(onVal) : localDate();
      const days = Math.round((on - lmp) / 86400000);
      if (days < 0) return waiting('The LMP is after the calculation date.');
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
      return answer(`${w}w ${r}d`, `${tri[0]} · ${days} days from LMP<br>EDD ${fmt} · ${due}<br>${tri[1]}`)
        + milestonesHtml(lmp, w);
    }
  },
  {
    id: 'peds', title: 'Pediatric dose', blurb: "mg/kg, Clark's, Young's", tag: 'Peds',
    form: () => field('pd-kg', 'Weight (kg)') + field('pd-mgkg', 'Dose (mg/kg)', 'placeholder="optional"')
      + field('pd-adult', 'Adult dose (mg)', 'placeholder="for Clark\'s / Young\'s"') + field('pd-age', 'Age (years)', 'placeholder="for Young\'s"'),
    out(root) {
      const C = window.NursePathCalculators;
      const r = C.pediatricDose({ weightKg: num(root, 'pd-kg'), mgPerKg: num(root, 'pd-mgkg'), adultDoseMg: num(root, 'pd-adult'), ageYears: num(root, 'pd-age') });
      const parts = [];
      if (r.weightBasedMg != null) parts.push(['Weight-based', r.weightBasedMg]);
      if (r.clarksMg != null) parts.push(["Clark's rule", r.clarksMg]);
      if (r.youngsMg != null) parts.push(["Young's rule", r.youngsMg]);
      if (!parts.length) return waiting('Enter weight with mg/kg, or an adult dose with weight or age.');
      return answer(`${parts[0][1]} mg`, parts.map(([k, v]) => `${k}: ${v} mg`).join(' · ') + '<br>Board-exam formulas. The written order decides the dose.');
    }
  },
  {
    id: 'gcs', title: 'GCS', blurb: 'Eye, verbal, motor', tag: 'Neuro',
    form: () => seg('g-e', 'Eye (1–4)', [[4, 'Spontaneous'], [3, 'To sound'], [2, 'To pressure'], [1, 'None']], 4)
      + seg('g-v', 'Verbal (1–5)', [[5, 'Oriented'], [4, 'Confused'], [3, 'Words'], [2, 'Sounds'], [1, 'None']], 5)
      + seg('g-m', 'Motor (1–6)', [[6, 'Obeys'], [5, 'Localizes'], [4, 'Withdraws'], [3, 'Flexion'], [2, 'Extension'], [1, 'None']], 6),
    out(root) {
      const r = window.NursePathCalculators.gcsScore(segValue(root, 'g-e'), segValue(root, 'g-v'), segValue(root, 'g-m'));
      return answer(`GCS ${r.total}`, `E${r.eye} V${r.verbal} M${r.motor} · ${r.severity}<br>${esc(r.attention)}`);
    }
  },
  {
    id: 'apgar', title: 'APGAR', blurb: 'At 1 and 5 minutes', tag: 'OB',
    form: () => ['appearance', 'pulse', 'grimace', 'activity', 'respiration']
      .map((k) => seg('a-' + k, k[0].toUpperCase() + k.slice(1), [[0, '0'], [1, '1'], [2, '2']], 2)).join(''),
    out(root) {
      const s = {};
      ['appearance', 'pulse', 'grimace', 'activity', 'respiration'].forEach((k) => { s[k] = segValue(root, 'a-' + k); });
      const r = window.NursePathCalculators.apgarScore(s);
      return answer(`APGAR ${r.total}`, esc(r.interpretation));
    }
  }
];

export function calcHtml(calc) {
  return `<p class="eyebrow">Calculator</p><h2 id="sheet-title">${esc(calc.title)}</h2>
    <form class="form" data-calc="${calc.id}" onsubmit="return false">${calc.form()}</form>
    <div data-calc-out></div>
    <p class="note">Check the math yourself and with your CI before you act on it.</p>`;
}

export function bindCalc(root, calc) {
  const outEl = root.querySelector('[data-calc-out]');
  const update = () => { outEl.innerHTML = calc.out(root); };
  root.addEventListener('input', update);
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-seg] button');
    if (!b) return;
    b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    update();
  });
  update();
}
