// PNLE practice: the daily ten, spaced review of mistakes, and readiness by area.
import { state, save, dayKey, addDays } from './store.js';
import { loadScript } from './load.js';

export const DAILY_SIZE = 10;
const MAX_REVIEW_IN_DAILY = 4;
// Leitner boxes: after a right answer the item comes back after this many days.
const INTERVALS = [1, 2, 4, 8, 16, 32];

export const TOPICS = {
  oxygenation: 'Oxygenation',
  heart: 'Cardiac',
  blood: 'Blood & hematology',
  fluids_abg: 'Fluids & ABG',
  periop_iv: 'Periop & IV'
};

let bankCache = null;

export async function loadBank() {
  if (bankCache) return bankCache;
  await Promise.all([loadScript('/assets/pnle-medsurg.js'), loadScript('/assets/pnle-concepts.js')]);
  const raw = window.NursePathPnleMedSurg || { items: [] };
  // Same release rule as the current app: everything while testingReleaseAll is on,
  // otherwise only instructor-reviewed items.
  const items = raw.items.filter((it) => raw.testingReleaseAll || it.instructorReviewed === true);
  bankCache = { items, byId: new Map(items.map((it) => [it.id, it])), disclaimer: raw.studyContentDisclaimer || 'Unofficial questions' };
  return bankCache;
}

export function conceptFor(item) {
  const api = window.NursePathPnleConcepts;
  if (!api || typeof api.getForItem !== 'function') return null;
  try { return api.getForItem(item); } catch (e) { return null; }
}

// Small seeded shuffle so the same day gives the same ten on every reload.
function seeded(seedText) {
  let h = 2166136261;
  for (let i = 0; i < seedText.length; i += 1) h = Math.imul(h ^ seedText.charCodeAt(i), 16777619);
  return () => {
    h += 0x6D2B79F5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(list, rand) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function today() {
  const key = dayKey();
  return { key, day: state.days[key] || null };
}

/** Builds (once per day) and returns today's ten question ids. */
export function dailyIds(bank) {
  const key = dayKey();
  const existing = state.days[key];
  if (existing && existing.ids.every((id) => bank.byId.has(id))) return existing.ids;

  const rand = seeded('np3-' + key);
  const due = bank.items
    .filter((it) => state.items[it.id] && state.items[it.id].due <= key)
    .sort((a, b) => (state.items[a.id].lastOk === state.items[b.id].lastOk ? 0 : state.items[a.id].lastOk ? 1 : -1)
      || state.items[a.id].due.localeCompare(state.items[b.id].due));
  const unseen = shuffle(bank.items.filter((it) => !state.items[it.id]), rand);
  const seenLater = bank.items
    .filter((it) => state.items[it.id] && state.items[it.id].due > key)
    .sort((a, b) => state.items[a.id].due.localeCompare(state.items[b.id].due));

  const pick = [];
  const take = (list, limit) => { for (const it of list) { if (pick.length >= limit) break; if (!pick.includes(it.id)) pick.push(it.id); } };
  take(due, MAX_REVIEW_IN_DAILY);
  take(unseen, DAILY_SIZE);
  take(due, DAILY_SIZE);
  take(seenLater, DAILY_SIZE);

  state.days[key] = { ids: pick, answers: {} };
  // Keep about two months of day records.
  Object.keys(state.days).sort().slice(0, -60).forEach((k) => delete state.days[k]);
  save();
  return pick;
}

export function isCorrect(item, picked) {
  const right = (item.correctIndices && item.correctIndices.length ? item.correctIndices : [item.correctIndex]).slice().sort();
  const got = picked.slice().sort();
  return right.length === got.length && right.every((v, i) => v === got[i]);
}

export function correctSet(item) {
  return new Set(item.correctIndices && item.correctIndices.length ? item.correctIndices : [item.correctIndex]);
}

/** Records one answer. Returns true when this answer completed today's ten. */
export function record(item, ok, { daily }) {
  const key = dayKey();
  const rec = state.items[item.id] || { seen: 0, right: 0, wrong: 0, box: 0, due: key, last: null, lastOk: false };
  rec.seen += 1;
  if (ok) { rec.right += 1; rec.box = Math.min(rec.box + 1, INTERVALS.length - 1); }
  else { rec.wrong += 1; rec.box = 0; }
  rec.due = addDays(key, ok ? INTERVALS[rec.box] : 1);
  rec.last = key;
  rec.lastOk = ok;
  state.items[item.id] = rec;
  state.totals.answered += 1;
  if (ok) state.totals.correct += 1;

  let finished = false;
  if (daily && state.days[key]) {
    const day = state.days[key];
    if (!(item.id in day.answers)) day.answers[item.id] = ok;
    if (Object.keys(day.answers).length >= day.ids.length && !day.completed) {
      day.completed = true;
      bumpStreak(key);
      finished = true;
    }
  }
  save();
  return finished;
}

function bumpStreak(key) {
  const s = state.streak;
  if (s.last === key) return;
  s.count = s.last === addDays(key, -1) ? s.count + 1 : 1;
  s.last = key;
  s.best = Math.max(s.best, s.count);
}

/** Streak as shown today: still alive if the last finished day was today or yesterday. */
export function liveStreak() {
  const s = state.streak;
  const key = dayKey();
  if (s.last === key || s.last === addDays(key, -1)) return s.count;
  return 0;
}

export function mistakeItems(bank) {
  return bank.items.filter((it) => state.items[it.id] && state.items[it.id].lastOk === false);
}

export function readiness(bank) {
  return Object.entries(TOPICS).map(([id, label]) => {
    const pool = bank.items.filter((it) => it.topic === id);
    let seen = 0; let right = 0; let mastered = 0; let tried = 0;
    pool.forEach((it) => {
      const r = state.items[it.id];
      if (!r) return;
      tried += 1; seen += r.seen; right += r.right;
      if (r.box >= 2) mastered += 1;
    });
    // Progress toward mastery: each item counts fully once it reaches box 2.
    const steps = pool.reduce((sum, it) => sum + Math.min(state.items[it.id] ? state.items[it.id].box : 0, 2), 0);
    return { id, label, total: pool.length, tried, mastered, progress: pool.length ? steps / (pool.length * 2) : 0, accuracy: seen ? right / seen : null };
  });
}
