// Everything v3 remembers lives on this phone, in one localStorage key.
const KEY = 'np3_v1';

function blank() {
  return {
    v: 1,
    items: {},   // question id -> { seen, right, wrong, box, due, last, lastOk }
    days: {},    // 'YYYY-MM-DD' -> { ids: [], answers: { id: true|false } }
    streak: { count: 0, last: null, best: 0 },
    totals: { answered: 0, correct: 0 },
    prefs: { name: '', examDate: '', theme: 'auto' }
  };
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved && saved.v === 1) {
      const base = blank();
      return { ...base, ...saved, prefs: { ...base.prefs, ...saved.prefs }, streak: { ...base.streak, ...saved.streak }, totals: { ...base.totals, ...saved.totals } };
    }
  } catch (e) { /* fall through to a fresh state */ }
  return blank();
}

export const state = load();

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage full or blocked */ }
}

export function resetAll() {
  const fresh = blank();
  fresh.prefs = { ...state.prefs };
  Object.keys(state).forEach((k) => delete state[k]);
  Object.assign(state, fresh);
  save();
}

export function dayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(key, n) {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + n));
}

export function daysBetween(fromKey, toKey) {
  const [a, b] = [fromKey, toKey].map((k) => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d); });
  return Math.round((b - a) / 86400000);
}
