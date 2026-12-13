// NursePath v3: Today (daily PNLE ten), Duty (search + calculators), Me.
import { state, save, resetAll, dayKey, daysBetween } from './store.js';
import { esc } from './load.js';
import {
  DAILY_SIZE, TOPICS, loadBank, dailyIds, record, isCorrect, correctSet, conceptFor,
  liveStreak, mistakeItems, readiness
} from './practice.js';
import { TYPES, loadReference, search, getEntry, detailHtml, copyText, drugStudyHtml, drugStudyText, ORDER_FIELDS } from './reference.js';
import { CALCS, calcHtml, bindCalc } from './calc.js';

const view = document.getElementById('view');
const FLAME = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 4 5 5.5 5 11a5 5 0 0 1-10 0c0-2.2 1-3.7 2-4.6.2 1.6 1 2.6 2 2.6 0-3 0-6 1-9z"/></svg>';
const KEYS = 'ABCDEFGH';

/* Small helpers ------------------------------------------------------------ */
function toast(text) {
  const el = document.getElementById('toast');
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { el.hidden = true; }, 2200);
}

function greeting() {
  const h = new Date().getHours();
  const base = h < 12 ? 'Magandang umaga' : h < 18 ? 'Magandang hapon' : 'Magandang gabi';
  return state.prefs.name ? `${base}, ${state.prefs.name}` : base;
}

function examLine() {
  if (!state.prefs.examDate) return 'Ten a day. Board-ready by habit.';
  const left = daysBetween(dayKey(), state.prefs.examDate);
  if (left > 1) return `${left} days to your PNLE. Kaya mo 'to.`;
  if (left === 1) return 'PNLE is tomorrow. Rest well tonight.';
  if (left === 0) return 'PNLE day. Laban!';
  return 'Set your next exam date in Me.';
}

function ring(done, total) {
  const r = 32; const c = 2 * Math.PI * r;
  const off = c * (1 - (total ? done / total : 0));
  return `<svg class="ring" viewBox="0 0 76 76" role="img" aria-label="${done} of ${total} done">
    <circle class="track" cx="38" cy="38" r="${r}"/>
    <circle class="fill" cx="38" cy="38" r="${r}" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/>
    <text x="38" y="38">${done}/${total}</text></svg>`;
}

// "ms_lec_midterms_81e8.txt — PART XXI ABG" -> "MedSurg lecture, midterms — Part XXI ABG"
function prettySource(src) {
  if (!src) return 'NursePath bank';
  return String(src).replace(/\bms_(lec|lab)_?([a-z]*)?(?:_[0-9a-f]{3,})?(?:\.(?:pdf|txt))?/i, (m, kind, term) =>
    `MedSurg ${kind.toLowerCase() === 'lab' ? 'lab' : 'lecture'}${term ? ', ' + term.toLowerCase() : ''}`)
    .replace(/\bPART\b/g, 'Part');
}

function confetti() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = document.createElement('div');
  box.className = 'confetti';
  const colors = ['#0E7C74', '#E8962E', '#3CC0B1', '#F2C14E', '#B8432B'];
  for (let i = 0; i < 40; i += 1) {
    const p = document.createElement('i');
    p.style.left = Math.random() * 100 + 'vw';
    p.style.background = colors[i % colors.length];
    p.style.animationDelay = Math.random() * 0.4 + 's';
    p.style.transform = `rotate(${Math.random() * 180}deg)`;
    box.appendChild(p);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 2400);
}

function applyTheme() {
  const t = state.prefs.theme;
  if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
  else delete document.documentElement.dataset.theme;
}

/* Sheet -------------------------------------------------------------------- */
const sheet = document.getElementById('sheet');
let lastFocus = null;

function openSheet(html, onMount) {
  lastFocus = document.activeElement;
  const host = document.getElementById('sheet-body');
  const body = document.createElement('div'); // fresh node: old listeners go away with the old one
  body.innerHTML = `<div class="row sheet-close no-print"><button class="icon-btn" data-close aria-label="Close">×</button></div>${html}`;
  host.replaceChildren(body);
  sheet.hidden = false;
  sheet.querySelector('.sheet-panel').scrollTop = 0;
  document.body.style.overflow = 'hidden';
  if (onMount) onMount(body);
  // Calculators want the keyboard right away; other sheets should not pop it open.
  const focusable = body.querySelector('[data-calc] input') || body.querySelector('[data-close]');
  if (focusable) focusable.focus({ preventScroll: true });
}

function closeSheet() {
  if (sheet.hidden) return;
  sheet.hidden = true;
  document.body.style.overflow = '';
  if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
}

sheet.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeSheet(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });

/* Today -------------------------------------------------------------------- */
async function renderToday() {
  view.innerHTML = '<p class="empty">Loading today…</p>';
  const bank = await loadBank();
  const ids = dailyIds(bank);
  const day = state.days[dayKey()];
  const done = Object.keys(day.answers).length;
  const score = Object.values(day.answers).filter(Boolean).length;
  const mistakes = mistakeItems(bank);
  const streak = liveStreak();
  const ready = readiness(bank);

  let heroTitle = "Today's 10";
  let heroSub = 'Mixed MedSurg items. About 8 minutes.';
  let heroBtn = '<a class="btn light" href="#/quiz/daily">Start</a>';
  if (day.completed) {
    heroTitle = `Tapos na! ${score}/${ids.length}`;
    heroSub = 'Come back tomorrow to keep your streak. Want more?';
    heroBtn = '<a class="btn light" href="#/quiz/more">Do 10 more</a>';
  } else if (done > 0) {
    heroTitle = 'Keep going';
    heroSub = `${ids.length - done} left. Finish to keep your streak.`;
    heroBtn = '<a class="btn light" href="#/quiz/daily">Continue</a>';
  }

  view.innerHTML = `
    <header class="hello">
      <div class="spacer"><h1>${esc(greeting())}</h1><p>${esc(examLine())}</p></div>
      <span class="chip streak" title="Day streak">${FLAME}<span class="num">${streak}</span></span>
    </header>

    <div class="stack">
      <section class="card hero" aria-labelledby="hero-t">
        <div class="hero-row">
          ${ring(done, ids.length)}
          <div><p class="eyebrow">${new Date().toLocaleDateString('en-PH', { weekday: 'long', month: 'short', day: 'numeric' })}</p>
          <h2 id="hero-t">${esc(heroTitle)}</h2><p class="sub">${esc(heroSub)}</p></div>
        </div>
        ${heroBtn}
      </section>

      <section class="card list-card" aria-label="Review">
        <a class="li" href="${mistakes.length ? '#/quiz/mistakes' : '#/today'}" ${mistakes.length ? '' : 'aria-disabled="true"'}>
          <span class="ico bad">${mistakes.length}</span>
          <span><span class="t">Retry your mistakes</span><br><span class="s">${mistakes.length ? 'Items you missed last time. They also come back in your daily ten.' : 'No mistakes waiting. Nice.'}</span></span>
          <span class="chev" aria-hidden="true">›</span>
        </a>
      </section>

      <section class="card" aria-labelledby="ready-t">
        <div class="row"><h2 id="ready-t">Readiness</h2><span class="spacer"></span><span class="eyebrow">MedSurg</span></div>
        <p class="sub">Fills up as you get items right on spaced reviews. Tap an area to practice it.</p>
        <div class="bars">
          ${ready.map((r) => {
            const pct = Math.round(r.progress * 100);
            const acc = r.accuracy == null ? 'not started' : `${pct}% ready · ${Math.round(r.accuracy * 100)}% right`;
            return `<a class="bar-row" href="#/quiz/topic/${r.id}" style="text-decoration:none;color:inherit">
              <span class="lbl">${esc(r.label)}</span><span class="val num">${acc}</span>
              <span class="bar"><i class="${pct < 34 ? 'low' : ''}" style="width:${Math.max(pct, 2)}%"></i></span></a>`;
          }).join('')}
        </div>
      </section>

      <p class="note" style="text-align:center">${esc(bank.disclaimer)} · ${bank.items.length} MedSurg items. Other PNLE areas are on the way.</p>
    </div>`;
}

/* Quiz --------------------------------------------------------------------- */
let session = null;

async function startQuiz(kind, arg) {
  const bank = await loadBank();
  let queue = [];
  if (kind === 'daily') {
    const ids = dailyIds(bank);
    const day = state.days[dayKey()];
    queue = ids.map((id) => bank.byId.get(id));
    const firstOpen = ids.findIndex((id) => !(id in day.answers));
    if (firstOpen === -1) { location.hash = '#/today'; return; }
    session = { kind, queue, index: firstOpen, picked: [], locked: false, results: [], daily: true };
  } else {
    if (kind === 'mistakes') queue = mistakeItems(bank).slice(0, DAILY_SIZE);
    else {
      const daySet = new Set(dailyIds(bank));
      let pool = bank.items.filter((it) => !daySet.has(it.id));
      if (kind === 'topic') pool = bank.items.filter((it) => it.topic === arg);
      // Unseen first, then missed, then the rest, a little shuffled.
      const rank = (it) => { const r = state.items[it.id]; return !r ? 0 : r.lastOk ? 2 : 1; };
      queue = pool.map((it) => ({ it, k: rank(it) + Math.random() * 0.9 })).sort((a, b) => a.k - b.k).slice(0, DAILY_SIZE).map((x) => x.it);
    }
    if (!queue.length) { toast('Nothing to practice here yet.'); location.hash = '#/today'; return; }
    session = { kind, arg, queue, index: 0, picked: [], locked: false, results: [], daily: false };
  }
  renderQuestion();
}

function renderQuestion() {
  const s = session;
  const item = s.queue[s.index];
  const sata = item.format === 'sata';
  const right = correctSet(item);
  const lockedOk = s.locked ? isCorrect(item, s.picked) : null;
  const total = s.queue.length;
  const title = s.kind === 'daily' ? "Today's 10" : s.kind === 'mistakes' ? 'Mistakes' : s.kind === 'topic' ? TOPICS[s.arg] : 'Extra practice';

  const choices = item.choices.map((c, i) => {
    let cls = '';
    if (s.locked) cls = right.has(i) ? 'right' : s.picked.includes(i) ? 'wrong' : 'dim';
    const why = item.reasons && item.reasons[i] ? `<span class="why">${esc(item.reasons[i])}</span>` : '';
    return `<button class="choice ${cls}" data-choice="${i}" aria-pressed="${s.picked.includes(i)}" ${s.locked ? 'disabled' : ''}>
      <span class="key">${KEYS[i]}</span><span>${esc(c)}</span>${why}</button>`;
  }).join('');

  let after = '';
  if (s.locked) {
    const concept = conceptFor(item);
    after = `<div class="verdict ${lockedOk ? 'ok' : 'no'}">${lockedOk ? 'Tama! Correct.' : 'Not quite.'}</div>
      ${concept ? `<div class="card lesson"><h3>${esc(concept.title)}</h3><p>${esc(concept.summary)}</p></div>` : ''}
      <p class="source">Source: ${esc(prettySource(item.source))}</p>`;
  }

  const last = s.index === total - 1;
  let dock = '';
  if (s.locked) dock = `<button class="btn" data-next>${last ? 'See results' : 'Next'}</button>`;
  else if (sata) dock = `<button class="btn" data-check ${s.picked.length ? '' : 'disabled'}>Check answer</button>`;

  document.body.classList.add('quiz-mode');
  view.classList.add('no-tabs');
  view.innerHTML = `
    <div class="qtop">
      <a class="icon-btn" href="#/today" aria-label="Close practice">×</a>
      <span class="count num">${s.index + 1} of ${total}</span>
      <span class="spacer"></span>
      <span class="chip">${esc(title)}</span>
    </div>
    <div class="progress" aria-hidden="true"><i style="width:${((s.index + (s.locked ? 1 : 0)) / total) * 100}%"></i></div>
    <p class="eyebrow">${esc(TOPICS[item.topic] || item.topic)}${item.level === 'hard' ? ' · Hard' : ''}</p>
    <h1 class="stem" data-id="${esc(item.id)}">${esc(item.stem)}</h1>
    ${sata ? '<p class="sata-hint">Select all that apply</p>' : ''}
    <div class="choices ${s.locked ? 'locked' : ''}">${choices}</div>
    ${after}
    ${dock ? `<div class="dock">${dock}</div>` : ''}`;
  if (s.locked) {
    const v = view.querySelector('.verdict');
    if (v) v.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  } else {
    window.scrollTo(0, 0);
  }
}

function lockAnswer() {
  const s = session;
  const item = s.queue[s.index];
  s.locked = true;
  const ok = isCorrect(item, s.picked);
  s.results.push(ok);
  s.finishedDaily = record(item, ok, { daily: s.daily }) || s.finishedDaily;
  if (navigator.vibrate) navigator.vibrate(ok ? 12 : [20, 40, 20]);
  renderQuestion();
}

view.addEventListener('click', (e) => {
  if (!session || !document.body.classList.contains('quiz-mode')) return;
  const c = e.target.closest('[data-choice]');
  if (c && !session.locked) {
    const i = Number(c.dataset.choice);
    const item = session.queue[session.index];
    if (item.format === 'sata') {
      session.picked = session.picked.includes(i) ? session.picked.filter((x) => x !== i) : session.picked.concat(i);
      renderQuestion();
    } else {
      session.picked = [i];
      lockAnswer();
    }
    return;
  }
  if (e.target.closest('[data-check]')) { lockAnswer(); return; }
  if (e.target.closest('[data-next]')) {
    if (session.index < session.queue.length - 1) {
      session.index += 1; session.picked = []; session.locked = false;
      renderQuestion();
    } else {
      renderResults();
    }
  }
});

function renderResults() {
  const s = session;
  const right = s.results.filter(Boolean).length;
  const total = s.results.length;
  const wrong = total - right;
  let line = right === total ? 'Perfect run. Galing!' : right >= total * 0.7 ? 'Solid work. The misses will come back for review.' : 'Every miss is a lesson now, not on board day.';
  if (s.kind === 'daily' && s.finishedDaily) line = `Day ${liveStreak()} of your streak. ${line}`;

  view.innerHTML = `
    <div class="card done-burst">
      <p class="eyebrow">${s.kind === 'daily' ? "Today's 10 done" : 'Practice done'}</p>
      <div class="big num">${right}/${total}</div>
      <h2>${esc(line)}</h2>
      <p class="sub">${wrong ? `${wrong} item${wrong > 1 ? 's' : ''} added to Retry your mistakes.` : 'Nothing to retry.'}</p>
    </div>
    <div class="stack" style="margin-top:14px">
      <a class="btn block" href="#/today">Back to Today</a>
      ${wrong ? '<a class="btn ghost block" href="#/quiz/mistakes">Retry mistakes now</a>' : ''}
    </div>`;
  if (s.kind === 'daily' && s.finishedDaily) confetti();
  session = null;
}

/* Duty --------------------------------------------------------------------- */
let dutyQuery = '';
let dutyType = '';
let dutySub = '';
// Second-row filters, same as the current app's chips.
const SUBS = {
  abbr: { chips: [['danger', 'Do not use'], ['chart', 'Charting'], ['orders', 'Orders'], ['routes', 'Routes'], ['labs', 'Labs']], test: (it, id) => (id === 'danger' ? it.danger : it.group === id) },
  size: { chips: [['needles', 'Needles'], ['syringes', 'Syringes'], ['iv', 'IV cannulas'], ['tubes', 'Tubes']], test: (it, id) => it.family === id }
};

async function renderDuty() {
  view.innerHTML = `
    <div class="search">
      <label class="search-box">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <input id="duty-q" type="search" placeholder="Search drugs, labs, abbreviations…" autocomplete="off" enterkeyhint="search" aria-label="Search the duty reference" value="${esc(dutyQuery)}">
        <button type="button" data-clear aria-label="Clear search" ${dutyQuery ? '' : 'hidden'}>×</button>
      </label>
      <div class="chips" role="group" aria-label="Filter">
        <button data-type="" aria-pressed="${!dutyType}">All</button>
        ${Object.entries(TYPES).map(([k, t]) => `<button data-type="${k}" aria-pressed="${dutyType === k}">${t.label}</button>`).join('')}
      </div>
    </div>
    <div id="duty-results"><p class="empty">Loading reference…</p></div>`;
  await loadReference();
  drawDutyResults();
  const q = document.getElementById('duty-q');
  q.addEventListener('input', () => {
    dutyQuery = q.value;
    view.querySelector('[data-clear]').hidden = !dutyQuery;
    drawDutyResults();
  });
}

function drawDutyResults() {
  const host = document.getElementById('duty-results');
  if (!host) return;
  if (!dutyQuery && !dutyType) {
    host.innerHTML = `
      ${[['duty', 'On duty', 'Works offline'], ['scores', 'Scores', '']].map(([g, h, s]) => `
      <div class="section-h"><h2>${h}</h2><span>${s}</span></div>
      <div class="grid2">
        ${CALCS.filter((c) => c.group === g).map((c) => `<button class="tool" data-calc-open="${c.id}">${c.tag ? `<span class="tag ${c.tag === 'Most used' ? 'warm' : ''}">${esc(c.tag)}</span>` : ''}<b>${esc(c.title)}</b><span>${esc(c.blurb)}</span></button>`).join('')}
      </div>`).join('')}
      <div class="section-h"><h2>Drug study in one tap</h2></div>
      <div class="card list-card">
        <button class="li" data-type-jump="iv"><span class="ico warm">DS</span><span><span class="t">Make a drug study</span><br><span class="s">Pick an IV or OTC drug, then tap “Make drug study”. Copy it or print it.</span></span><span class="chev" aria-hidden="true">›</span></button>
      </div>
      <div class="section-h"><h2>Browse</h2></div>
      <div class="card list-card">
        ${Object.entries(TYPES).map(([k, t]) => `<button class="li" data-type-jump="${k}"><span class="ico">${t.ico}</span><span class="t">${t.label}</span><span class="chev" aria-hidden="true">›</span></button>`).join('')}
      </div>`;
    return;
  }

  const sub = SUBS[dutyType];
  const subRow = sub ? `<div class="chips sub" role="group" aria-label="Narrow">${sub.chips.map(([id, label]) => `<button data-sub="${id}" aria-pressed="${dutySub === id}">${esc(label)}</button>`).join('')}</div>` : '';
  let results = search(dutyQuery, dutyType);
  if (sub && dutySub) results = results.filter((e) => sub.test(e.item, dutySub));
  if (!results.length) {
    host.innerHTML = subRow + `<p class="empty">${dutyQuery ? `No match for “${esc(dutyQuery)}”. Try the generic name or a shorter word.` : 'Nothing here.'}</p>`;
    return;
  }
  const groups = {};
  results.forEach((e) => { (groups[e.type] = groups[e.type] || []).push(e); });
  host.innerHTML = subRow + Object.keys(TYPES).filter((k) => groups[k]).map((k) => `
    <div class="result-group">
      <div class="section-h" style="margin-top:4px"><h2>${TYPES[k].label}</h2><span class="num">${groups[k].length}</span></div>
      <div class="card list-card">
        ${groups[k].map((e) => `<button class="li" data-entry="${esc(e.key)}"><span class="ico">${TYPES[k].ico}</span>
          <span style="min-width:0"><span class="t">${esc(e.title)}${e.item.highAlert || e.item.danger ? '<span class="badge">' + (e.item.danger ? 'Do not use' : 'High alert') + '</span>' : ''}</span><br>
          <span class="s">${esc(String(e.subtitle || '').slice(0, 90))}</span></span><span class="chev" aria-hidden="true">›</span></button>`).join('')}
      </div>
    </div>`).join('');
}

view.addEventListener('click', (e) => {
  if (document.body.classList.contains('quiz-mode')) return;
  const chip = e.target.closest('[data-type]');
  if (chip && chip.closest('.chips')) {
    dutyType = chip.dataset.type; dutySub = '';
    view.querySelectorAll('.chips [data-type]').forEach((b) => b.setAttribute('aria-pressed', String(b === chip)));
    drawDutyResults();
    return;
  }
  const subBtn = e.target.closest('[data-sub]');
  if (subBtn) {
    dutySub = dutySub === subBtn.dataset.sub ? '' : subBtn.dataset.sub;
    drawDutyResults();
    return;
  }
  const jump = e.target.closest('[data-type-jump]');
  if (jump) {
    dutyType = jump.dataset.typeJump; dutySub = '';
    view.querySelectorAll('.chips [data-type]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.type === dutyType)));
    drawDutyResults();
    window.scrollTo(0, 0);
    return;
  }
  if (e.target.closest('[data-clear]')) {
    dutyQuery = '';
    const q = document.getElementById('duty-q');
    q.value = ''; q.focus();
    e.target.closest('[data-clear]').hidden = true;
    drawDutyResults();
    return;
  }
  const entryBtn = e.target.closest('[data-entry]');
  if (entryBtn) { const en = getEntry(entryBtn.dataset.entry); if (en) openSheet(detailHtml(en)); return; }
  const calcBtn = e.target.closest('[data-calc-open]');
  if (calcBtn) {
    const calc = CALCS.find((c) => c.id === calcBtn.dataset.calcOpen);
    openSheet(calcHtml(calc), (root) => bindCalc(root, calc));
  }
});

sheet.addEventListener('click', async (e) => {
  const ds = e.target.closest('[data-drugstudy]');
  if (ds) { const en = getEntry(ds.dataset.drugstudy); if (en) openSheet(drugStudyHtml(en)); return; }
  const ref = e.target.closest('[data-copy-ref]');
  if (ref) {
    const en = getEntry(ref.dataset.copyRef);
    try { await navigator.clipboard.writeText(copyText(en)); toast('Copied'); } catch (err) { toast('Copy blocked. Long-press to select instead.'); }
    return;
  }
  const cp = e.target.closest('[data-copy-ds]');
  if (cp) {
    const en = getEntry(cp.dataset.copyDs);
    const vals = {};
    ORDER_FIELDS.forEach(([, id]) => { const el = document.getElementById('ds-' + id); vals[id] = el ? el.value.trim() : ''; });
    try { await navigator.clipboard.writeText(drugStudyText(en, vals)); toast('Drug study copied'); } catch (err) { toast('Copy blocked. Long-press to select instead.'); }
    return;
  }
  if (e.target.closest('[data-print]')) window.print();
});

/* Me ----------------------------------------------------------------------- */
function renderMe() {
  const t = state.totals;
  const acc = t.answered ? Math.round((t.correct / t.answered) * 100) + '%' : '–';
  view.innerHTML = `
    <header class="hello"><div class="spacer"><h1>Me</h1><p>Your progress stays on this phone.</p></div></header>
    <div class="stack">
      <div class="stats">
        <div class="stat"><b class="num">${t.answered}</b><span>Answered</span></div>
        <div class="stat"><b class="num">${acc}</b><span>Accuracy</span></div>
        <div class="stat"><b class="num">${state.streak.best}</b><span>Best streak</span></div>
      </div>

      <section class="card">
        <h2>About you</h2>
        <form class="form" id="me-form" onsubmit="return false">
          <div class="field"><label for="me-name">What should we call you?</label><input id="me-name" maxlength="24" autocomplete="given-name" placeholder="Optional" value="${esc(state.prefs.name)}"></div>
          <div class="field"><label for="me-exam">PNLE date</label><input id="me-exam" type="date" value="${esc(state.prefs.examDate)}"></div>
          <div class="field"><label>Theme</label>
            <div class="seg" role="group" aria-label="Theme" data-theme-seg>
              ${[['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']].map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${state.prefs.theme === v}">${l}</button>`).join('')}
            </div>
          </div>
        </form>
      </section>

      <section class="card">
        <h2>Privacy</h2>
        <p class="sub">This preview has no sign-in and sends nothing to a server. Never type patient names, initials, or room numbers anywhere in NursePath.</p>
        <p class="sub" style="margin-top:8px">NursePath is a study reference. Your Clinical Instructor, the written order, and hospital protocol always win.</p>
      </section>

      <section class="card list-card">
        <a class="li" href="/"><span class="ico">v2</span><span><span class="t">Open the current NursePath</span><br><span class="s">The full current version, with Study mode lessons</span></span><span class="chev" aria-hidden="true">›</span></a>
        <button class="li" data-reset><span class="ico bad">↺</span><span class="t">Reset my practice progress</span></button>
      </section>
    </div>`;

  const name = document.getElementById('me-name');
  const exam = document.getElementById('me-exam');
  name.addEventListener('change', () => { state.prefs.name = name.value.trim(); save(); toast('Saved'); });
  exam.addEventListener('change', () => { state.prefs.examDate = exam.value; save(); toast('Saved'); });
  view.querySelector('[data-theme-seg]').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    state.prefs.theme = b.dataset.v; save(); applyTheme();
    b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  });
  view.querySelector('[data-reset]').addEventListener('click', () => {
    if (window.confirm('Reset all practice progress and your streak on this phone?')) { resetAll(); toast('Progress reset'); renderMe(); }
  });
}

/* Router ------------------------------------------------------------------- */
async function route() {
  closeSheet();
  const parts = (location.hash || '#/today').slice(2).split('/');
  const tab = parts[0] || 'today';
  if (tab !== 'quiz') {
    document.body.classList.remove('quiz-mode');
    view.classList.remove('no-tabs');
    session = null;
  }
  document.querySelectorAll('.tabbar a').forEach((a) => {
    if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  view.style.animation = 'none'; void view.offsetWidth; view.style.animation = '';
  try {
    if (tab === 'duty') await renderDuty();
    else if (tab === 'me') renderMe();
    else if (tab === 'quiz') await startQuiz(parts[1], parts[2]);
    else await renderToday();
  } catch (err) {
    console.error(err);
    view.innerHTML = `<div class="card"><h2>Could not open this screen</h2><p class="sub">${esc(err.message)}. Connect once so NursePath can save itself for offline use, then try again.</p></div>`;
  }
  if (tab !== 'quiz') window.scrollTo(0, 0);
}

applyTheme();
window.addEventListener('hashchange', route);
route();

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}
