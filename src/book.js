// The book: what you have finished, how well, and what it earned. Kept in this browser only, and never mixed with the first
// game's. Every winter has its own list, and so does anything played with the other weapon.
import { ENDINGS, STOMACH } from './sim.js';
export const store = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { return null; } };
const BEST = 'firelight2.best', MARKS = 'firelight2.marks', NAME = 'firelight2.name', SIZE = 10;
export const keyOf = (mode, diff, odd) => mode + (odd ? ':odd' : diff && diff !== 'normal' ? ':' + diff : '');
// older saves kept bare numbers
const tidy = (l) => (Array.isArray(l) ? l : []).map((e) => (typeof e === 'number' ? { s: e } : e)).filter((e) => e && Number.isFinite(e.s)).map((e) => ({ n: clean(e.n), s: Math.round(e.s), e: ENDINGS.includes(e.e) ? e.e : '', c: typeof e.c === 'string' ? e.c : '', id: +e.id || 0 })).sort((a, b) => b.s - a.s).slice(0, SIZE);
export const clean = (n) => String(n || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
const all = () => { const b = store(BEST); return b && typeof b === 'object' ? b : {}; };
export const board = (key) => tidy(all()[key]);
export const any = () => Object.keys(all()).some((k) => board(k).length) || marks().length > 0;
export const beaten = () => Object.keys(all()).some((k) => /^seven(:|$)/.test(k) && k !== 'seven:odd' && board(k).length);
export const bestWith = (key, c) => board(key).filter((e) => e.c === c)[0];
export const lastName = () => clean(store(NAME));
// puts a finished game in its list. says whether it is the best there, and where it came
export function enter(key, e) { const b = all(), l = tidy(b[key]), was = l[0] ? l[0].s : 0, id = Date.now(); b[key] = tidy([...l, { ...e, n: lastName(), id }]); store(BEST, b); return { id, was, place: b[key].findIndex((x) => x.id === id) }; }
export function sign(key, id, n) { const b = all(), l = tidy(b[key]), x = l.find((q) => q.id === id); if (!x) return; x.n = clean(n); b[key] = l; store(BEST, b); store(NAME, x.n); }

export const MARKS_ALL = [
  ['morning', 'you saw it get light.', (S) => S.phase === 'dawn'],
  ['a hair', 'three times in one game, with no time left at all.', (S) => S.tally.narrow >= 3],
  ['burned fingers', 'you burned her hands five times in one game.', (S) => S.tally.burned >= 5],
  ['heavy boots', 'you stamped the hatch shut five times in one game.', (S) => (S.tally.slams || 0) >= 5],
  ['overfed', 'morning came, and you had eaten more than you can hold.', (S) => S.phase === 'dawn' && S.belly > STOMACH],
  ['the way home', 'you lost the house in the snow, and found it again.', (S) => S.wasLost],
  ['the last one looked away', 'four of them stared at you, and you are still here.', (S) => (S.gob.stares || 0) > 0],
  ['not your voice', 'a whole night of fog, and you answered nothing that was not there.', (S) => S.phase === 'dawn' && S.night === 5 && !S.fooled],
  ['too small to see', 'it stood over the house, and never found your light.', (S) => S.phase === 'dawn' && S.night === 6 && !S.big.hurt],
  ['never once out', 'seven nights on one fire.', (S, k) => k && S.mode === 'seven' && !S.wentOut],
  ['went without', 'you did it with one thing missing.', (S, k) => k && !!S.ch],
  ['a hard winter', 'seven nights of it.', (S, k) => k && S.mode === 'seven' && S.diff !== 'normal'],
  ['the worst winter', 'nobody will believe you.', (S, k) => k && S.mode === 'seven' && S.diff === 'worst'],
  ['every way it ends', 'all five of them.', () => (store('firelight2.ends') || []).length >= ENDINGS.length],
];
export const marks = () => { const m = store(MARKS); return Array.isArray(m) ? m : []; };
export function earn(S, finished) { if (S.odd) return []; const have = marks(), got = MARKS_ALL.filter(([n, , f]) => !have.includes(n) && f(S, finished)).map(([n]) => n); if (got.length) store(MARKS, [...have, ...got]); return got; }
