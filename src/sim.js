// Firelight 2: the rules, and nothing else. No drawing, no sound, no clock of its own: step(S, dt) moves the night
// on, act(S, ...) is the player, and everything the player should see or hear comes out as events in S.ev.
// All chance comes from the seed, so any night can be played again exactly.
//
// The promise these rules keep: every death has a sign before it and a way out of it.

export const HOUR = 55, NIGHT = HOUR * 8;                 // 10 pm to 6 am
export const PILE = 24, PORCH = 10, SHED = 120, ARMFUL = 12, STOMACH = 6, STUFFED = 8;
export const LOG_FUEL = 22, KINDLE = 46, DARK = 10, STARVE = 60;
export const DEEPEST = 5;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ------------------------------------------------------------- chance */
export function rnd(S) {
  let t = (S.r = (S.r + 0x6D2B79F5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const between = (S, a, b) => a + rnd(S) * (b - a);
const chance = (S, p) => rnd(S) < p;
const pick = (S, a) => a[Math.floor(rnd(S) * a.length)];

/* ------------------------------------------------------------- a new game */
export function newGame(o = {}) {
  const S = {
    v: 1, r: (o.seed ?? 1) | 0, seed: o.seed ?? 1, night: o.night || 1, phase: 'night', t: 0, ev: [], over: null,
    fuel: 0, lit: false, dark: 0,
    wood: 8, porch: 0, shed: null, shedWork: 0,
    raw: [], cooked: [], cooking: null, belly: 3, starve: 0, sick: 0,
    blood: 0, traps: [], built: {}, boards: 0, glass: true, lantern: false,
    axe: false,
    out: null, dialog: null, knock: null, knockT: 0, door: 0,
    her: { phase: 'away', t: 0 }, stranger: { state: 'none', hunger: 0, t: 0, asked: 0 },
    omenT: 0, busy: 0, met: {},
    tally: { trips: 0, logs: 0, watched: 0, chased: 0, burned: 0, turned: 0, let: 0, ate: 0, deepest: 0, narrow: 0 },
  };
  // a whole game: the nights it holds, and a wood that stays picked over from one night to the next
  if (o.mode) { S.mode = o.mode; S.nights = MODES[o.mode].nights; S.i = 0; S.night = S.nights[0]; S.forest = MODES[o.mode].forest.slice(); S.trust = 0; S.kept = []; S.diff = DIFFS[o.diff] ? o.diff : 'normal'; S.ch = CHALLENGES[o.ch] ? o.ch : null; S.forest = S.forest.map((n) => Math.min(n, D(S).trees));  if (S.ch === 'noVisitors' && S.nights.length < 5) S.axe = true; if (S.ch === 'oneTrap') S.traps.push({ since: 40, uses: 3 }); }
  startNight(S);
  return S;
}
export const MODES = {
  seven: { nights: [1, 2, 3, 4, 5, 6, 7], forest: [0, 4, 4, 4, 4, 4], grow: [0, 0, 0, 1, 2, 2], day: 12 },
  three: { nights: [1, 3, 7], forest: [0, 4, 4, 4, 4, 4], grow: [0, 0, 0, 0, 1, 2], day: 6 },
};
// Harder winters, for people who have seen all seven nights. Nothing new is hidden in them: less wood, less food, less time.
// burn: how fast the fire eats. day: logs the house burns by day. wood: what a tree gives. hunger. quick: how fast things that
// have started, finish. trees: how many boughs lie at each distance when it begins
export const DIFFS = {
  normal: { name: 'the winter', burn: 1, day: 0, hunger: 1, quick: 1, trees: 4 },
  hard: { name: 'a hard winter', burn: 1.05, day: 1, hunger: 1.08, quick: 1.2, trees: 4, about: 'the fire eats faster, the house wants more wood by day, and nothing waits for you.' },
  worst: { name: 'the worst winter', burn: 1.12, day: 2, hunger: 1.12, quick: 1.4, trees: 4, about: 'less of everything, except them. no button lights up to save you: put your hand on the thing itself.' },
};
export const D = (S) => DIFFS[S.diff] || DIFFS.normal;
// one thing done without, for the whole of a game. it is worth more if you get to the end of it
export const CHALLENGES = {
  noShed: { name: 'no woodshed', about: 'the pile, and what will fit on the porch.', mult: 1.3 },
  noBoards: { name: 'nothing on the window', about: 'you will never put a board up.', mult: 1.1 },
  noLantern: { name: 'no lantern', about: 'you never see how many shadows are under the door. listen instead.', mult: 1.15 },
  oneTrap: { name: 'one trap', about: 'one good one, and never another.', mult: 1.25 },
  noVisitors: { name: 'nobody knocks', about: 'nobody at all comes up the path. there is an axe in the snow, and you find it in time.', mult: 1.4 },
  shortDays: { name: 'short days', about: 'time for one thing before dark, not two.', mult: 1.35 },
  noWords: { name: 'no words', about: 'nothing is written down, and no button lights up. watch, listen, and touch the thing itself.', mult: 1.25 },
};
// how much harder the cold pulls on the fire: a little more every night of a whole game
export const winter = (S) => (S.mode ? 1 + 0.05 * S.i * (7 / S.nights.length) : 1);

export function startNight(S) {
  S.phase = 'night'; S.t = 0; S.fell = 0; S.out = null; S.dialog = null; S.knock = null;
  S.knockT = between(S, 38, 60);
  S.her = { phase: 'away', t: between(S, 20, 45) };        // counts down only once her hour has come
  S.omenT = between(S, 24, 40);
  S.hatch = { phase: 'away', t: between(S, 30, 55) };
  S.call = { t: between(S, 34, 50), near: 0, cool: 0 };      // night 5: how close it has come is how often you answered it
  S.big = { phase: 'away', t: between(S, 42, 60), seen: 0, took: 0 };
  if (S.night === 7) { S.call.t = 10; S.big.t = 8; }
  S.moon = { t: 9, bolt: 0, boltT: between(S, 18, 28), n: 0, said: 0, dawn: 0 };
  S.warm = 100; S.numb = 0; S.ice = 0; S.thaw = 0; S.gale = { phase: 'away', t: between(S, 62, 84) };
  S.gob = { in: [], id: 0, latch: 0, t: between(S, 46, 62), low: 0, soot: 0, stare: 0, cool: 0 };
}
// what each night holds
// the last night is all of them, one after another, so that each can be met on its own terms. the moon has the middle
const LASTNIGHT = { goblins: [0.9, 2.5], moon: [3, 5], caller: [5, 6], big: [5.6, 6.9], hatch: [0, 8], red: [0, 8] };
export const MOONSOON = 2.4, FALSE = 7.1;
export const has = (S, k) => S.night === 7 ? !!LASTNIGHT[k] && !(S.nights && S.nights.length < 5 && (k === 'caller' || k === 'big')) && S.t / HOUR >= LASTNIGHT[k][0] && S.t / HOUR < LASTNIGHT[k][1] : ({ goblins: S.night === 4, storm: S.night === 3, hatch: S.night >= 2, caller: S.night === 5, big: S.night === 6, fog: S.night === 5 }[k] || false);
// a fair hand for starting partway in, to try a night out
export function kit(S) {
  const n = S.night; if (n < 2) return S;
  Object.assign(S, { wood: 9, shed: 5, blood: 2 + (n >> 1), boards: 3, lantern: true, axe: true, belly: 3.5, met: { trader: n }, glass: false }); if (n === 6) S.boards = 0; S.stranger.state = 'in';
  for (let i = 0; i < 3; i++) S.cooked.push(300 + i * 9); for (let i = 0; i < 2; i++) S.traps.push({ since: 40, uses: 3 }); return S;
}

export const hour = (S) => S.t / HOUR;                      // 0 = 10 pm .. 8 = 6 am
const say = (S, type, x) => S.ev.push({ type, ...x });
export const heat = (S) => (S.lit ? S.fuel / 100 : 0);
export const stage = (S) => (!S.lit ? 0 : S.fuel > 66 ? 4 : S.fuel > 40 ? 3 : S.fuel > BRIGHT ? 2 : 1);
export const food = (S) => S.raw.length + S.cooked.length;
export const pile = (S) => S.wood;
export const herHour = (S) => (S.night === 7 ? 0.3 : S.night > 1 ? 1 : 3);
export const woodsHour = (S) => (S.night > 1 ? 0 : 0.8);

/* ------------------------------------------------------------- the player */
export const BUILDS = {
  boards: { name: 'board up the window', wood: 4, blood: 0, can: (S) => S.boards < 3 && S.ch !== 'noBoards' },
  trap: { name: 'set a trap', wood: 3, blood: 0, can: (S) => S.traps.length < (S.ch === 'oneTrap' ? 1 : 3) },
  shed: { name: 'raise a woodshed', wood: 14, blood: 0, can: (S) => S.shed === null && S.ch !== 'noShed' },
  lantern: { name: 'blood lantern', wood: 2, blood: 3, can: (S) => !S.lantern && S.ch !== 'noLantern' },
};
const porchRoom = (S) => (S.ch === 'noShed' ? 24 : PORCH);
export const canBuild = (S, k) => { const b = BUILDS[k]; return b.can(S) && S.wood >= b.wood && S.blood >= b.blood; };

export function act(S, what, arg) {
  if (S.over || S.phase !== 'night') return false;
  if (S.out) return actOutside(S, what);
  if (has(S, 'moon') && ['leave', 'fetch'].includes(what)) { die(S, 'moon', 'moonOut'); return true; }
  switch (what) {
    case 'stoke': {
      if (S.wood < 1 || S.fuel > 88) return false;
      const iced = S.ice >= S.wood; if (iced) S.ice--;           // dry logs go on first; one with ice in it mostly makes steam
      S.wood--; S.fuel = Math.min(100, S.lit ? S.fuel + (iced ? ICED : LOG_FUEL) : iced ? 16 : KINDLE);   // the first log goes on kindling, and catches well
      say(S, S.lit ? 'stoke' : 'light', { iced }); S.lit = true; S.dark = 0;
      return true;
    }
    case 'eat': {
      if (S.belly >= STUFFED - 0.5) return false;
      if (S.cooked.length) { S.cooked.shift(); S.belly = Math.min(STUFFED, S.belly + 1); S.starve = 0; S.tally.ate++; say(S, 'eat'); return true; }
      if (S.raw.length) { S.raw.shift(); S.belly = Math.min(STUFFED, S.belly + 1); S.sick = between(S, 5, 9); S.starve = 0; say(S, 'eatRaw'); return true; }
      return false;
    }
    case 'cook': {
      if (S.cooking || !S.raw.length || stage(S) < 2) return false;
      const n = Math.min(4, S.raw.length); S.raw.splice(0, n); S.cooking = { n, t: 12 };
      say(S, 'cook', { n }); return true;
    }
    case 'build': {
      if (!canBuild(S, arg)) return false;
      const b = BUILDS[arg]; S.wood -= b.wood; S.blood -= b.blood;
      if (arg === 'boards') S.boards = 3;
      if (arg === 'trap') S.traps.push({ since: 0, uses: 3 });
      if (arg === 'shed') { S.shed = S.porch; S.porch = 0; }
      if (arg === 'lantern') S.lantern = true;
      say(S, 'built', { what: arg }); return true;
    }
    case 'leave': return goOut(S, 'woods');
    case 'fetch': return (S.shed || S.porch) > 0 && S.wood < PILE ? goOut(S, 'shed') : false;
    case 'burn': {
      if (S.her.phase !== 'reach' || S.wood < 1 || stage(S) < 1) return false;
      if (S.her.fake) { S.wood--; S.her = { phase: 'away', t: between(S, 40, 60) }; answered(S, 'her'); return true; }
      S.wood--; S.tally.burned++; if (S.her.t < 0.8) S.tally.narrow++;
      S.her = { phase: 'flinch', t: 1.1 }; say(S, 'herBurned'); return true;
    }
    case 'slam': {
      const h = S.hatch; if (h.phase !== 'lift') return false;
      if (h.fake) { h.phase = 'away'; h.t = between(S, 40, 65); answered(S, 'hatch'); return true; }
      if (h.need > 1) { h.need--; h.t = Math.min(h.total, h.t + 1.3); say(S, 'stamped', { left: h.need }); return true; }
      S.tally.slams = (S.tally.slams || 0) + 1; h.phase = 'shut'; h.t = 0.8; say(S, 'slammed'); return true;
    }
    case 'smother': {                                          // ash over the coals: the only way to make a fire smaller in a hurry
      if (!S.lit || S.ash > 0 || S.fuel < 6) return false;
      S.fuel = S.fuel > BRIGHT ? BRIGHT - 6 : Math.max(4, S.fuel - 9); S.ash = 0.8; say(S, 'smothered'); return true;   // one armful of ash takes any fire down to embers
    }
    case 'swing': {                                            // a burning log clears two; a boot clears one, and takes longer
      const G = S.gob, here = G.in.filter((g) => !g.hit); if (!here.length || G.cool > 0) return false;
      const lit = S.wood > 0 && stage(S) > 0, n = lit ? 2 : 1; if (lit) S.wood--; G.cool = lit ? 1.3 : 1.8;
      here.sort((a, b) => !!b.loot - !!a.loot || a.t - b.t).slice(0, n).forEach((g) => { g.hit = true; g.run = 1.1; if (g.loot) { give(S, g.loot); g.loot = null; } S.tally.gobs = (S.tally.gobs || 0) + 1; });
      say(S, 'swung', { lit, n: Math.min(n, here.length) }); return true;
    }
    case 'bolt': { const m = S.moon; if (!(m.bolt > 0)) return false; m.bolt = 0; m.boltT = between(S, 17, 30); say(S, 'bolted'); return true; }
    case 'latch': { const G = S.gob; if (!(G.latch > 0)) return false; const slow = G.latch < LATCH * 0.45; G.latch = 0; G.t = between(S, 45, 75); G.held = (G.held || 0) + 1; if (G.held === 2 || slow || (G.held > 2 && chance(S, 0.4))) letIn(S, G.held > 3 ? 2 : 1, 'slip'); else say(S, 'latched'); return true; }
    case 'brace': {                                            // your shoulder against the door, before it goes or after
      const g = S.gale; if (g.phase !== 'strain' && g.phase !== 'open') return false;
      if (g.phase === 'open' && g.t > 5) S.tally.narrow++;
      say(S, 'braced', { late: g.phase === 'open' }); g.phase = 'away'; g.t = between(S, 60, 95); return true;
    }
    case 'open': return S.knock && S.knock.phase === 'waiting' ? openDoor(S) : false;
    case 'shut': {
      if (!S.knock || S.knock.phase !== 'waiting') return false;
      endKnock(S, true); return true;
    }
    case 'trade': return trade(S, arg);
    case 'feed': {
      if (S.stranger.state !== 'in' || !S.cooked.length) return false;
      S.cooked.shift(); S.stranger.hunger = 0; S.stranger.asked = 0; say(S, 'fedStranger'); return true;
    }
  }
  return false;
}

/* ------------------------------------------------------------- outside */
// something has already begun indoors: you see it through before you go anywhere
export const busyIn = (S) => (!S.her.fake && ['near', 'reach'].includes(S.her.phase)) || (!S.hatch.fake && ['creak', 'lift'].includes(S.hatch.phase)) || S.gale.phase !== 'away' || S.gob.latch > 0;
function goOut(S, kind) {
  if (S.dialog || S.out) return false;
  if (S.gob.stare > 0) { say(S, 'barred'); return false; }
  if (S.moon.dawn > 0) { S.knock = null; die(S, 'moon', 'falseDawn'); return true; }
  if (busyIn(S)) return false;
  S.out = {
    kind, depth: 0, load: 0, doing: null, p: 0, spots: S.forest || [0, 2, 2, 2, 2, 2], running: false, dropped: false, side: 1, tail: 0, tailT: between(S, 3, 5.5), eyed: 0, home: 0, white: 0, whiteT: between(S, 3.5, 6), lost: null,
    // what is out there. `quiet` counts down only while you move: it hunts by movement.
    it: 'away', quiet: S.t / HOUR < woodsHour(S) ? 999 : between(S, 6, 16) / (1 + 0.12 * (S.night - 1)) * (kind === 'shed' ? 2.2 : 1), t: 0, still: 0, time: 0,
  };
  S.tally.trips++; say(S, 'leave', { kind });
  return true;
}
// The blizzard. It closes in by steps while you go on or stand about, and holds off while you walk home or while
// something is listening (the wind drops then). Four warnings, and every one of them is a place to turn back.
// Goblins. They follow where you are not looking, and come in whenever the door does. Stand still and you turn round,
// and they scatter. Indoors each one steals an armful and goes. Four at once stop stealing.
export const MOB = 4, MOBTIME = 5.6, mobTime = (S) => Math.max(3.6, MOBTIME * Math.pow(0.86, S.gob.stares || 0)), LATCH = 4.6;
function letIn(S, n, how) { const G = S.gob; for (let i = 0; i < n && G.in.length < 14; i++) G.in.push({ id: G.id++, t: (how === 'behind' || how === 'waiting' ? between(S, 1.6, 3) : between(S, 4, 7)) + i * 0.5, age: -i * 0.22, how, loot: null, run: 0, hit: false }); if (n) say(S, 'gobIn', { n, how }); }
function give(S, l) { if (l.k === 'meat') for (let i = 0; i < l.n; i++) S.cooked.push(200); if (l.k === 'wood') stow(S, l.n); if (l.k === 'blood') S.blood += l.n; }
function grab(S) {
  const k = [food(S) && 'meat', food(S) > 3 && 'meat', S.wood > 2 && 'wood', S.wood > 12 && 'wood', S.blood && 'blood'].filter(Boolean); if (!k.length) return null; const w = pick(S, k);
  const n = w === 'meat' ? Math.min(2, food(S)) : w === 'wood' ? Math.min(5, S.wood) : 1; if (w === 'meat') takeFood(S, n); if (w === 'wood') S.wood -= n; if (w === 'blood') S.blood -= n; return { k: w, n };
}
function stepTail(S, dt) {
  const o = S.out; if (o.lost || o.kind !== 'woods') return;
  if (o.doing) { o.eyed = 0; o.tailT -= dt; if (o.tailT <= 0 && o.tail < 6) { o.tail++; o.tailT = between(S, 1.5, 2.7) * (S.t > NIGHT * 0.4 ? 0.7 : 1); say(S, 'tail', { n: o.tail }); } }
  else if (o.tail && ['away', 'near'].includes(o.it)) { o.eyed += dt; if (o.eyed > 1) { o.eyed = 0.5; o.tail--; o.tailT = between(S, 4.5, 7.5); say(S, 'tailRuns', { left: o.tail }); } }
  // while the tall one is looking, nobody dares move but them
  if (o.it === 'watching' && o.tail) { o.bold = (o.bold || 0) + dt; if (o.bold > 1.1 && o.tail < 6) { o.bold = 0; o.tail++; say(S, 'tail', { n: o.tail, bold: true }); } }
  // and if you are long away, some of them don't bother to follow
  if (o.time > 26 + 7 * o.home && o.home < 4) { o.home++; say(S, 'crossed', { n: o.home }); }
}
function stepGoblins(S, dt) {
  const G = S.gob, away = !!S.out; if (G.cool > 0) G.cool -= dt; if (away) stepTail(S, dt);   // the ones indoors carry on without you
  for (const g of G.in) { g.age += dt; if (g.run > 0) { g.run -= dt; if (g.run <= 0) { if (g.loot) { S.tally.stolen = (S.tally.stolen || 0) + g.loot.n; say(S, 'gobGone', g.loot); } g.gone = true; } } }
  G.in = G.in.filter((g) => !g.gone); const here = G.in.filter((g) => !g.hit && !g.run);
  // once they have started, they don't lose their nerve until only one is left
  if (!away && here.length >= (G.stare ? 2 : MOB) && (G.stare || here.filter((g) => g.age > 0.9).length >= MOB)) { if (!G.stare) say(S, 'gobStare'); G.stare += dt * D(S).quick; if (G.stare >= mobTime(S)) { die(S, 'pile', 'pile'); return; } }
  else {
    if (G.stare) { G.stare = 0; G.stares = (G.stares || 0) + 1; say(S, 'gobBreak'); }
    for (const g of here) { g.t -= dt; if (g.t > 0) continue; g.loot = grab(S); if (g.loot) { g.run = 1.7; say(S, 'gobGrabs', g.loot); } else { g.t = 7; letIn(S, 1, 'opened'); } }
  }
  if (G.latch > 0) { G.latch -= dt * D(S).quick; if (G.latch <= 0) { G.latch = 0; G.t = between(S, 34, 56); letIn(S, S.t > NIGHT * 0.45 ? 4 : 3, 'latch'); } }
  else { G.t -= dt; if (G.t <= 0) { if (away || S.knock || S.dialog || S.her.phase !== 'away' || S.hatch.phase !== 'away' || G.stare || S.t > NIGHT - 12) G.t = 2; else { G.latch = LATCH; say(S, 'latchLifts'); } } }
  // a small fire doesn't keep anything out of a chimney
  if (stage(S) <= 1 && !away) { G.low += dt; if (G.low > 5 && !G.soot) { G.soot = 3.2; say(S, 'soot'); } } else G.low = 0;
  if (G.soot > 0) { G.soot -= dt; if (G.soot <= 0) { G.soot = 0; G.low = -3; if (stage(S) >= 2) say(S, 'gobBurned'); else letIn(S, 1, 'chimney'); } }
}
export const LAST = 4, WALKLOST = 1.35, TURN = 1.7, HOME = 2.2;
function getLost(S) {
  const o = S.out, side = chance(S, 0.5) ? 1 : -1, a = side * between(S, 0.45, 0.95), d = 10 + o.depth * 0.9;
  const l = o.lost = { x: Math.sin(a) * d, z: Math.cos(a) * d, yaw: between(S, -3.1, 3.1), gust: 2.4, lull: false, drift: 0, dt: 0, t: 0 };
  // its eyes are out here too, off to one side of the way home. they do not flicker
  const home = Math.atan2(-l.x, -l.z), e = home + (chance(S, 0.5) ? 1 : -1) * between(S, 1.5, 2.4); l.ex = l.x + Math.sin(e) * 7.5; l.ez = l.z + Math.cos(e) * 7.5;
  o.doing = null; o.it = 'away'; o.quiet = 999; S.tally.lost = (S.tally.lost || 0) + 1; say(S, 'lost');
}
function stepLost(S, dt) {
  const o = S.out, l = o.lost; l.t += dt; l.gust -= dt;
  if (l.gust <= 0) { l.lull = !l.lull; l.gust = l.lull ? between(S, 2, 3) : between(S, 2.2, 4); say(S, l.lull ? 'lull' : 'gust'); }
  l.dt -= dt; if (l.dt <= 0) { l.dt = between(S, 1.5, 3.5); l.drift = between(S, -0.3, 0.3); }
  if (o.doing === 'left') l.yaw -= TURN * dt; if (o.doing === 'right') l.yaw += TURN * dt;
  if (o.doing === 'walk') { l.yaw += l.drift * dt; const v = WALKLOST * (o.load ? 0.72 : 1) * dt; l.x += Math.sin(l.yaw) * v; l.z += Math.cos(l.yaw) * v; }
  if (Math.hypot(l.x - l.ex, l.z - l.ez) < 1.7) { die(S, 'woods', 'lostEyes'); return; }
  if (Math.hypot(l.x, l.z) < HOME) { S.wasLost = true; S.tally.narrow++; comeHome(S, true); }
}
const WALK = 1.5, BACK = 1.05, GATHER = 2.1, RUN = 0.72, RUN_LIGHT = 0.42, COMING = 2.7, HUSH = 0.9, GRACE = 0.55;
export const OUT = { WALK, BACK, GATHER, RUN, RUN_LIGHT, COMING, HUSH, GRACE };
export const LOAD = 10;
export const yieldAt = (S, d) => 1 + d + (S.axe ? 1 : 0);

// deeper, gather, back are held; anything else (or letting go) is standing still. drop throws the wood down.
function actOutside(S, what) {
  const o = S.out;
  if (o.lost && what !== 'drop') { if (!['walk', 'left', 'right', 'still'].includes(what)) return false; o.doing = what === 'still' ? null : what; return true; }
  if (what === 'drop') { if (!o.load) return false; o.load = 0; o.dropped = true; say(S, 'drop'); return true; }
  if (o.it === 'coming') { if (what === 'back' && !o.running) { o.running = true; o.doing = 'back'; o.p = 0; return true; } return false; }
  if (what === 'still') { o.doing = null; return true; }
  if (what === 'deeper') { if (o.kind === 'shed' || o.depth >= DEEPEST) return false; if (o.doing !== 'deeper') { o.doing = 'deeper'; o.p = 0; } return true; }
  if (what === 'gather') {
    if (o.load >= (o.kind === 'shed' ? ARMFUL : LOAD)) return false;
    if (o.kind === 'shed' ? !(o.depth === 1 && (S.shed || S.porch) > 0) : !o.spots[o.depth]) return false;
    if (o.doing !== 'gather') { o.doing = 'gather'; o.p = 0; } return true;
  }
  if (what === 'back') { if (o.doing !== 'back') { o.doing = 'back'; o.p = 0; } return true; }
  return false;
}

function stepOutside(S, dt) {
  const o = S.out; o.time += dt; if (o.lost) return stepLost(S, dt);
  if (has(S, 'storm') && o.kind === 'woods' && o.depth + o.p > 0 && o.doing !== 'back' && (o.it === 'away' || o.it === 'near')) {
    o.whiteT -= dt; if (o.whiteT <= 0) { if (o.white >= LAST) return getLost(S); o.white++; o.whiteT = between(S, 2.5, 4.5); say(S, 'white', { n: o.white }); }
  }
  if (o.kind === 'shed' && o.it !== 'coming') { const hold = o.it === 'watching' || S.big.phase === 'here'; if (hold) o.doing = null; else if (!o.doing) o.doing = o.load || (o.depth && !(S.shed || S.porch)) ? 'back' : o.depth ? 'gather' : 'along'; }
  // it, first: what it does depends on whether you are moving right now
  const moving = !!o.doing;
  if (o.it === 'away') {
    if (moving) o.quiet -= dt * (o.doing === 'gather' ? 1.5 : 1);
    if (o.quiet <= 0) { o.it = 'near'; o.side = chance(S, 0.5) ? -1 : 1; o.t = between(S, 1.6, 5.5); say(S, 'itNear', { side: o.side }); }
  } else if (o.it === 'near') {
    o.t -= dt;
    if (o.t <= 0) { o.it = 'hush'; o.t = HUSH; say(S, 'itHush', { side: o.side }); }
  } else if (o.it === 'hush') {
    o.t -= dt;
    if (o.t <= 0) { o.it = 'watching'; o.t = between(S, 1.8, 3.8); o.still = GRACE; S.tally.watched++; say(S, 'itWatches', { side: o.side }); }
  } else if (o.it === 'watching') {
    o.t -= dt;
    if (moving) { o.still -= dt; if (o.still <= 0) { o.it = 'coming'; o.t = COMING; o.doing = null; S.tally.chased++; say(S, 'itComes', { side: o.side }); } }
    if (o.it === 'watching' && o.t <= 0) { o.it = 'away'; o.quiet = between(S, 4, 11); say(S, 'itGoes'); }
  } else if (o.it === 'coming') {
    o.t -= dt;
    if (o.t <= 0) { die(S, 'woods', o.depth > 2 && o.load ? 'woodsLoaded' : 'woods'); return; }
  }
  if (!S.out || !o.doing) return;
  const slow = (S.belly > STOMACH ? 1.2 : 1) * (has(S, 'storm') && o.kind === 'woods' && !o.running ? (o.doing === 'gather' ? 1.5 : o.doing === 'deeper' ? 1.25 : 1) : 1);
  const need = (o.doing === 'gather' ? GATHER * (o.kind === 'shed' ? 0.6 : 1) : o.doing === 'back' ? (o.running ? (o.load ? RUN : RUN_LIGHT) : BACK) : WALK) * slow;
  o.p += dt / need;
  if (o.p < 1) return;
  o.p = 0;
  if (o.doing === 'gather') {
    if (o.kind === 'shed') { const from = S.shed !== null ? 'shed' : 'porch', n = Math.min(ARMFUL, S[from], PILE - S.wood); S[from] -= n; o.load += n; o.doing = 'back'; }
    else { o.spots[o.depth]--; o.load = Math.min(LOAD, o.load + yieldAt(S, o.depth)); o.doing = null; }
    say(S, 'gathered', { load: o.load });
  } else if (o.doing === 'back') {
    if (o.depth <= 1) comeHome(S); else { o.depth--; say(S, 'footstep', { run: o.running }); }
  } else { o.depth++; o.far = Math.max(o.far || 0, o.depth); o.doing = o.kind === 'shed' ? 'gather' : null; S.tally.deepest = Math.max(S.tally.deepest, o.depth); say(S, 'footstep', {}); }
}

function comeHome(S, found) {
  const o = S.out, inside = Math.min(o.load, PILE - S.wood);
  S.wood += inside; if (has(S, 'storm') && (o.kind === 'woods' || S.shed === null)) S.ice += inside;   // out of the storm it comes in frozen; a shed keeps it dry
  let rest = o.load - inside;
  if (rest) { if (S.shed !== null) { const n = Math.min(rest, SHED - S.shed); S.shed += n; rest -= n; } else { const n = Math.min(rest, porchRoom(S) - S.porch); S.porch += n; rest -= n; } }
  if (o.kind === 'woods' && !found) (S.walks ||= []).push(o.far || 1); S.tally.logs += o.kind === 'woods' ? o.load : 0;
  const got = { strips: 0, blood: 0 };
  if (o.kind === 'woods') for (const tr of S.traps) {
    if (!chance(S, S.ch === 'oneTrap' ? clamp(tr.since / 110, 0, 0.75) : clamp(tr.since / 85, 0, 0.8))) continue;
    tr.since = 0; if (S.ch !== 'oneTrap') tr.uses--;
    const n = chance(S, 0.5) ? 2 : 1; got.strips += n; for (let i = 0; i < n; i++) S.raw.push(150);
    if (chance(S, 0.55)) got.blood++;
  }
  S.blood += got.blood; S.traps = S.traps.filter((x) => x.uses > 0);
  if (o.it === 'coming') S.tally.narrow++;
  say(S, 'home', { inside, stored: o.load - inside - rest, lost: rest, chased: o.it === 'coming', found, ...got });
  if (S.found) { say(S, 'aftermath', S.found); S.found = null; }
  S.out = null; const n = Math.min(6, o.tail + o.home); if (n) letIn(S, n, o.home ? 'waiting' : 'behind');
}

/* ------------------------------------------------------------- the door */
function nextKnock(S) { S.knockT = S.mode ? between(S, 88, 140) : between(S, 42, 74); }
const alone = (S) => S.ch === 'noVisitors';
// everyone knocks their own way. from the second night, the things that look like people have learned to walk, but not to count
export const KNOCKS = { stranger: 1, trader: 2, woodcutter: 3, widow: 5 };
function startKnock(S) {
  const pool = [], first = !S.knocks; S.knocks = (S.knocks || 0) + 1;
  if (S.stranger.state === 'none') pool.push('stranger', 'stranger');
  if (hour(S) > 0.8 && !(S.mode && S.met.woodcutter === S.night)) pool.push('woodcutter');
  if (hour(S) > 1.6 && !(S.met.trader > S.night - 3)) pool.push('trader');
  if (S.night > 1 && hour(S) > 1 && S.met.widow !== S.night) pool.push('widow');
  // the first to come is always a person, and you hear them come: that is what the next one gets measured against
  const mimic = !first && hour(S) > 0.9 && chance(S, S.night > 1 ? 0.55 : 0.45);
  const as = pick(S, pool.length ? pool : ['woodcutter']);
  // people crunch up through the snow before they knock. things that only look like people were already there.
  const steps = !mimic || S.night > 1;
  S.knock = { who: mimic ? 'mimic' : as, as, phase: steps ? 'coming' : 'silent', t: 2.6, feet: mimic ? pick(S, [1, 3]) : 2, n: KNOCKS[as] + (mimic && steps ? 1 : 0) };
  say(S, steps ? 'stepsToDoor' : 'nothingAtDoor');
}
function endKnock(S, refused) {
  const k = S.knock; if (!k) return;
  if (refused && k.who === 'stranger') S.stranger.state = 'refused';
  if (k.who === 'mimic') S.tally.turned++;
  say(S, 'knockOver', { who: k.who, refused }); S.knock = null; nextKnock(S);
}
function openDoor(S) {
  const k = S.knock; S.knock = null; nextKnock(S);
  say(S, 'doorOpens', { who: k.who, as: k.as });
  if (k.who === 'moon') { die(S, 'moon', k.as === 'morning' ? 'falseDawn' : 'moonDoor'); return true; }
  if (k.who === 'caller') { answered(S, 'door'); return true; }
  if (k.who === 'mimic') { die(S, 'mimic', S.lantern ? 'mimicFeet' : k.n > KNOCKS[k.as] ? 'mimicCount' : 'mimic'); return true; }
  S.tally.let++; S.met[k.who] = S.night; if (has(S, 'goblins')) letIn(S, 1, 'legs');
  if (k.who === 'stranger') S.stranger = { state: 'in', hunger: 0, t: 0, asked: 0 };
  else S.dialog = { who: k.who, offers: OFFERS[k.who] };
  return true;
}
export const OFFERS = {
  woodcutter: [
    { id: 'w1', text: 'two strips of meat for eight logs', can: (S) => food(S) >= 2, do: (S) => { takeFood(S, 2); stow(S, 8); } },
    { id: 'w2', text: 'three strips for his spare axe', can: (S) => food(S) >= 3 && !S.axe, do: (S) => { takeFood(S, 3); S.axe = true; } },
    { id: 'w3', text: 'six logs for two strips, smoked', can: (S) => S.wood >= 6, do: (S) => { S.wood -= 6; S.cooked.push(400, 400); } },
  ],
  trader: [
    { id: 't1', text: 'two blood for four strips, dried', can: (S) => S.blood >= 2, do: (S) => { S.blood -= 2; S.cooked.push(500, 500, 500, 500); } },
    { id: 't2', text: 'three strips for three jars of blood', can: (S) => food(S) >= 3, do: (S) => { takeFood(S, 3); S.blood += 3; } },
  ],
  widow: [                                                   // blood is worth something to somebody, every night
    { id: 'o1', text: 'three jars of blood for six logs off her sledge', can: (S) => S.blood >= 3, do: (S) => { S.blood -= 3; stow(S, 6); } },
    { id: 'o2', text: 'one strip, and she sits a while on your step', can: (S) => food(S) >= 1, do: (S) => { takeFood(S, 1); S.her.t += 55; S.hatch.t += 55; } },
  ],
};
function takeFood(S, n) { while (n-- > 0) (S.cooked.length ? S.cooked : S.raw).shift(); }
function stow(S, n) { const i = Math.min(n, PILE - S.wood); S.wood += i; n -= i; if (S.shed !== null) S.shed = Math.min(SHED, S.shed + n); else S.porch = Math.min(porchRoom(S), S.porch + n); }
function trade(S, id) {
  if (!S.dialog) return false;
  const f = S.dialog.offers.find((x) => x.id === id);
  if (f) { if (!f.can(S)) return false; f.do(S); }
  say(S, 'traded', { who: S.dialog.who, id }); S.dialog = null; return true;
}

/* ------------------------------------------------------------- her */
// You answered something that was not there. It learns where you are.
function answered(S, what) {
  const c = S.call; c.near++; c.cool = 80; say(S, 'fooled', { what, near: c.near });
  if (c.near >= 3) die(S, 'caller', what === 'door' ? 'callerDoor' : 'caller');
}
// The caller borrows a sound you know. Everything about it is the same except the fire: a fire leans toward what is real.
function stepCaller(S, dt) {
  const c = S.call; if (c.cool > 0) { c.cool -= dt; if (c.cool <= 0 && c.near) { c.near--; c.cool = 80; } }
  c.t -= dt; if (c.t > 0 || S.out || S.dialog || S.knock || S.her.phase !== 'away' || S.hatch.phase !== 'away' || S.big.phase !== 'away' || S.t > NIGHT - 20) return;
  c.t = between(S, 24, 44); const k = pick(S, ['hatch', 'her', 'knock', 'hatch']);
  if (k === 'hatch') { S.hatch = { phase: 'creak', t: 2.6, fake: true }; say(S, 'hatchCreak', { fake: true }); }
  if (k === 'her') { S.her = { phase: 'near', t: between(S, 2.6, 4), fake: true }; say(S, 'herNear', { fake: true }); }
  if (k === 'knock') { S.knock = { who: 'caller', as: pick(S, ['woodcutter', 'stranger']), phase: 'coming', t: 2.6, feet: 2, fake: true }; say(S, 'stepsToDoor', { fake: true }); }
}
// The blood moon. For two hours nothing may be opened, and everyone you have ever let in would like to be let in.
export const BOLT = 5.5, VOICES = ['woodcutter', 'inside', 'trader', 'you', 'child', 'inside2'];
function stepMoon(S, dt) {
  const m = S.moon, h = hour(S);
  if (h >= MOONSOON && !m.said && (h > 2.75 || !(S.out || S.knock || S.dialog || S.her.phase !== 'away' || S.hatch.phase !== 'away' || S.gob.latch > 0 || S.gob.stare > 0))) {
    m.said = 1; say(S, 'moonSoon', { out: !!S.out }); if (S.her.phase === 'away') S.her.t = Math.max(S.her.t, 10); if (S.hatch.phase === 'away') S.hatch.t = Math.max(S.hatch.t, 12); S.knockT = Math.max(S.knockT, 12); S.gob.t = Math.max(S.gob.t, 10); S.omenT = Math.max(S.omenT, 10);
  }
  if (h >= 3 && m.said === 1) { m.said = 2; S.knock = S.dialog = null; m.t = 11; say(S, 'moonOver'); if (S.out) { S.out.it = 'coming'; S.out.t = COMING * 1.25; S.out.doing = null; S.out.running = false; say(S, 'itComes', { side: S.out.side }); } }
  if (h >= 5 && m.said === 2) { m.said = 3; m.bolt = 0; S.knock = null; nextKnock(S); say(S, 'moonPast'); }
  if (h >= FALSE && m.said === 3) { m.said = 4; m.dawn = 15; S.knock = { who: 'moon', as: 'morning', phase: 'waiting', t: 15, feet: 2, fake: true }; say(S, 'falseDawn'); }
  if (m.dawn > 0) { m.dawn -= dt; if (m.dawn <= 0) say(S, 'dawnOut'); }
  if (m.said !== 2) return;
  if (m.bolt > 0) { m.bolt -= dt * D(S).quick; if (m.bolt <= 0) { die(S, 'moon', 'moonBolt'); return; } }
  else { m.boltT -= dt; if (m.boltT <= 0 && (!S.knock || m.n > 2) && S.her.phase === 'away' && S.hatch.phase === 'away') { m.bolt = BOLT; say(S, 'boltSlides'); return; } }
  if (!S.knock) { m.t -= dt; if (m.t <= 0 && !m.bolt && S.her.phase === 'away' && S.hatch.phase === 'away') { const v = VOICES[m.n++ % VOICES.length]; if (v.startsWith('inside') && S.stranger.state !== 'in') { m.t = 1; return; } m.t = between(S, 9, 15); S.knock = { who: 'moon', as: v, phase: 'waiting', t: 9, feet: 2, fake: true }; say(S, 'knock', { as: v, feet: 2 }); } }
}
// the old things come less often once there are new ones
const seldom = (S) => (S.mode ? 1 + 0.16 * Math.max(0, S.i - 2) : 1);
function stepHatch(S, dt) {
  const h = S.hatch; h.t -= h.phase === 'lift' ? dt * D(S).quick : dt; if (h.t > 0) return;
  if (h.phase === 'away') { if (S.out || S.her.phase !== 'away' || (S.knock && (S.knock.fake || S.t < NIGHT * 0.3)) || S.dialog || S.gale.phase !== 'away' || S.gob.latch || S.gob.in.length || S.big.phase !== 'away') { h.t = 3; return; } S.lifts = (S.lifts || 0) + 1; S.hatch = { phase: 'creak', t: between(S, 1.8, 3.2) }; say(S, 'hatchCreak'); }
  else if (h.phase === 'creak') { h.phase = 'lift'; h.peek = !h.fake && S.lifts === 1; h.need = h.fake || S.lifts < 3 ? 1 : S.lifts < 5 ? 2 : 3; h.t = h.total = 4.2; say(S, 'hatchLift', { fake: h.fake }); }
  else if (h.phase === 'lift') {
    if (h.fake) { S.hatch = { phase: 'away', t: between(S, 30, 50) }; say(S, 'hatchStill'); return; }
    if (h.peek) { S.hatch = { phase: 'away', t: between(S, 40, 60) }; say(S, 'hatchPeeked'); return; }
    const n = Math.ceil(food(S) / 2); h.took = n ? 'meat' : 'her';
    if (n) { takeFood(S, n); say(S, 'hatchTook', { n }); } else if (S.stranger.state === 'in') { S.stranger.state = 'taken'; say(S, 'hatchTookHer'); } else { die(S, 'hatch', 'hatch'); return; }
    h.phase = 'feeding'; h.t = h.total = h.took === 'her' ? 3.4 : 2.4;
  } else S.hatch = { phase: 'away', t: between(S, 50, 88) * seldom(S) };
}
// The big one is drawn to light. While it is over you, the fire has to be less than it is looking for.
// The gale. The door strains, then it goes, and what comes in is mostly snow.
function stepGale(S, dt) {
  const g = S.gale;
  if (g.phase === 'away') { g.t -= dt; if (g.t > 0) return; if (S.out || S.dialog || S.knock || S.her.phase !== 'away' || S.hatch.phase !== 'away' || S.t > NIGHT - 14) { g.t = 2; return; } g.phase = 'strain'; g.t = 4.2; say(S, 'strain'); return; }
  if (g.phase === 'strain') { g.t -= dt; if (g.t <= 0) { g.phase = 'open'; g.t = 0; say(S, 'blownOpen'); } return; }
  const was = g.t; g.t += dt * D(S).quick; S.fuel = Math.max(0.5, S.fuel - dt * 4); if (was < 3 && g.t >= 3) say(S, 'someone'); if (g.t >= GALE) die(S, 'mimic', 'gale');
}
// warmth: the fire gives it, everything else takes it
export const ICED = 7, GALE = 9, NUMB = 14;
function stepCold(S, dt) {
  const g = stage(S), full = S.belly > STOMACH ? 0.65 : 1;
  let d = S.out ? (S.out.lost ? -1.55 : -1.15) * full : (g >= 3 ? 1.1 : g === 2 ? 0.45 : g === 1 ? -0.4 : -1.3) - (S.boards || S.glass ? 0 : 0.6) - (S.gale.phase === 'open' ? 4 : 0);
  const was = S.warm; S.warm = clamp(S.warm + d * dt, 0, 100); if (was > 40 && S.warm <= 40) say(S, 'cold'); if (was > 0 && S.warm <= 0) say(S, 'numb');
  if (S.warm <= 0) { S.numb += dt; if (S.numb >= NUMB) { die(S, 'froze', S.out && S.out.lost ? 'lost' : 'froze'); return; } } else S.numb = Math.max(0, S.numb - dt * 2);
  if (S.ice > 0 && !S.out && g >= 2) { S.thaw += dt; if (S.thaw > 4) { S.thaw = 0; S.ice--; } }
}
export const BRIGHT = 26, STARE = 3.2, STAREOUT = 2.2;
function stepBig(S, dt) {
  const b = S.big; b.t -= dt;
  if (b.phase === 'away') { if (b.t <= 0) { b.phase = 'steps'; b.t = 9; say(S, 'bigSteps'); } return; }
  if (b.phase === 'steps') { if (b.t <= 0) { b.phase = 'here'; b.t = between(S, 13, 19); b.seen = 0; if (S.boards > 1) S.boards = 1; say(S, 'bigHere'); } return; }
  if (b.phase === 'here') {
    const bright = S.out ? !!S.out.doing : S.fuel > BRIGHT;
    b.seen = Math.max(0, b.seen + (bright ? dt : -dt * 0.5)); if (bright && b.seen > 0.7 && !b.told) { b.told = true; say(S, 'bigTurns'); } if (b.told && !bright && b.seen < b.seenMax - 0.35) { b.told = false; b.seenMax = 0; say(S, 'bigLoses'); } else b.seenMax = Math.max(b.seenMax || 0, b.seen);
    if (b.seen > (S.out ? STAREOUT : b.hurt ? STARE : STARE + 2)) {
      b.told = false; b.hurt = true; if (S.out) { die(S, 'big', 'bigOut'); return; }
      if ((S.shed || 0) > 4) { b.took = Math.ceil(S.shed / 2); S.shed -= b.took; say(S, 'bigTakes', { what: 'shed', n: b.took }); } else if (S.wood > 6) { b.took = S.wood; S.wood = 0; say(S, 'bigTakes', { what: 'pile', n: b.took }); } else { die(S, 'big', 'big'); return; }
      b.phase = 'takes'; b.t = 4; return;
    }
    if (b.t <= 0) { b.phase = 'goes'; b.t = 5; say(S, 'bigGoes'); } return;
  }
  if (b.t <= 0) { b.phase = 'away'; b.t = between(S, 38, 62); }
}
// what the fire knows: -1 something real at the window, 1 at the door or under the hatch, 0 nothing there at all
export function real(S) {
  if (!S.her.fake && ['near', 'reach'].includes(S.her.phase)) return -1;
  if (!S.hatch.fake && ['creak', 'lift'].includes(S.hatch.phase)) return 1;
  if (S.gob.latch > 0) return 1;
  return S.knock && !S.knock.fake && ['coming', 'waiting'].includes(S.knock.phase) ? 1 : 0;
}
// she came while you were out. she takes what she can reach, and you find out when you get back
function robbed(S) {
  if (S.out.lost || S.found) return; const f = S.found = { glass: S.glass, boards: S.boards > 0, n: 0, meat: 0 }; if (S.glass) S.glass = false; if (S.boards) S.boards = 0; else { f.n = Math.min(8, S.wood); S.wood -= f.n; if (!f.n && food(S)) { f.meat = Math.min(2, food(S)); takeFood(S, f.meat); } }
  say(S, 'herWhileOut', { how: f.glass ? 'glass' : f.boards ? 'boards' : 'feet' });
}
function stepHer(S, dt) {
  const h = S.her;
  if (h.phase === 'away') {
    if (hour(S) < herHour(S)) return;
    h.t -= dt; if (h.t <= 0 && ((S.hatch.phase !== 'away' && !(S.hatch.phase === 'creak' && !S.hatch.fake && S.t > NIGHT * 0.5 && !S.moon.bolt)) || (S.knock && (S.knock.fake || S.t < NIGHT * 0.3)) || S.gale.phase !== 'away' || S.gob.latch || S.gob.in.length)) h.t = 2; if (h.t <= 0) { if (S.out) { h.t = between(S, 60, 90); robbed(S); return; } h.phase = 'near'; h.t = between(S, 2.6, 5); h.points = S.mode && S.i > 2 && has(S, 'hatch') && S.hatch.phase === 'away' && !S.moon.bolt && chance(S, 0.35); say(S, 'herNear', { points: h.points }); }
    return;
  }
  h.t -= h.phase === 'reach' ? dt * D(S).quick : dt;
  if (h.t > 0) return;
  if (h.phase === 'near' && h.points && S.hatch.phase === 'away') {     // they have started to help each other
    S.her = { phase: 'away', t: between(S, 48, 80) * seldom(S) }; S.lifts = (S.lifts || 0) + 1; S.hatch = { phase: 'creak', t: 0.9 }; say(S, 'hatchCreak'); return;
  }
  if (h.phase === 'near') {
    if (S.glass && !h.fake) { S.glass = false; say(S, 'glass'); }
    h.phase = 'reach'; h.t = h.total = S.boards ? 5.2 : 4.2; say(S, 'herReach', { fake: h.fake });
  } else if (h.phase === 'reach') {
    if (h.fake) { S.her = { phase: 'away', t: between(S, 40, 60) }; say(S, 'herGone'); return; }
    if (S.boards) { S.wood = Math.max(0, S.wood); S.boards = 0; h.phase = 'tear'; h.t = 3; say(S, 'herTears'); }
    else if (S.wood >= 8) { S.wood -= 8; h.phase = 'take'; h.t = 3.2; say(S, 'herTakes', { n: 8 }); }
    else { die(S, 'her', 'her'); return; }
  } else { h.phase = 'away'; h.t = between(S, 48, 80) * seldom(S); say(S, 'herGone'); }
}

/* ------------------------------------------------------------- time */
export function step(S, dt) {
  if (S.over || S.phase !== 'night') return;
  if (S.dialog) dt *= 0.35;                                  // the night slows while someone is talking
  S.t += dt;
  // the fire
  if (S.lit) {
    const was = stage(S);
    S.fuel -= dt * (0.5 + 0.011 * S.fuel) * winter(S) * D(S).burn * (has(S, 'storm') ? 1.12 : has(S, 'moon') ? 1.25 : 1);
    if (S.fuel <= 0) { S.fuel = 0; S.lit = false; S.wentOut = true; say(S, 'fireOut'); }
    else if (stage(S) < was) say(S, 'fireSinks', { stage: stage(S) });
    if (S.fuel < 11 && !S.low) { S.low = true; say(S, 'fireLow'); } else if (S.fuel > 20) S.low = false;
  } else if (!S.out && (S.t > 6 || S.dark > 0)) {            // the dark is a thing that happens to a room with you in it
    S.dark += dt; if (S.dark >= DARK + (S.t < 40 ? 14 : 0)) return die(S, 'dark', S.wood > 0 ? 'dark' : S.porch + (S.shed || 0) > 0 ? 'darkFar' : 'darkBare');
  }
  // the body
  S.belly = Math.max(0, S.belly - dt / 80 * D(S).hunger * (S.sick > 0 ? 2.5 : 1));
  if (S.sick > 0) { S.sick -= dt; if (S.sick <= 0) { S.belly = Math.max(0, S.belly - 1); say(S, 'retch'); } }
  if (S.belly <= 0) { if (!S.starve) say(S, 'empty'); S.starve += dt; if (S.starve >= STARVE) return die(S, 'starve', 'starve'); } else S.starve = 0;
  // the shelf
  if (S.cooking) { S.cooking.t -= stage(S) >= 1 ? dt : 0; if (S.cooking.t <= 0) { for (let i = 0; i < S.cooking.n; i++) S.cooked.push(330); say(S, 'cookDone', { n: S.cooking.n }); S.cooking = null; } }
  const n = food(S);
  S.raw = S.raw.map((x) => x - dt).filter((x) => x > 0); S.cooked = S.cooked.map((x) => x - dt).filter((x) => x > 0);
  if (food(S) < n) say(S, 'spoiled', { n: n - food(S) });
  for (const tr of S.traps) tr.since += dt;
  // the stranger
  if (S.stranger.state === 'in') {
    if (!(S.out && S.stranger.hunger > 236)) S.stranger.hunger += dt;                     // it never happens while you are not there to see it
    const asks = [110, 160, 205][S.stranger.asked];
    if (asks && !S.out && S.stranger.hunger > asks) { S.stranger.asked++; say(S, 'strangerAsks', { n: S.stranger.asked }); }
    if (S.stranger.hunger > 240) { S.stranger.state = 'dead'; S.stranger.asked = 0; S.diedOn = S.i || 0; say(S, 'strangerDies'); }
  }
  // late on, the wind brings a bough or two down, a long way out
  if (S.forest && S.fell < 2 && S.t / HOUR > [3.2, 5.3][S.fell]) { S.fell++; const M = MODES[S.mode].forest; { const d = S.fell === 1 ? 4 : 5; S.forest[d] = Math.min(M[d], S.forest[d] + 1); } say(S, 'bough'); }
  // the door
  if (S.knock) {
    const k = S.knock; k.t -= dt;
    if (k.t <= 0) { if (k.phase === 'waiting') endKnock(S, false); else { k.phase = 'waiting'; k.t = 13; say(S, 'knock', { as: k.as, feet: k.feet }); } }
  } else if (!S.dialog && !has(S, 'moon') && !alone(S) && !(S.night === 7 && hour(S) > 2.2 && hour(S) < 5.4)) { S.knockT -= dt; if (S.knockT <= 0 && !S.out && S.her.phase === 'away' && S.hatch.phase === 'away' && S.big.phase === 'away' && S.gale.phase === 'away' && !S.gob.latch && !S.gob.in.length && S.t < NIGHT - 25) startKnock(S); }
  if (S.ash > 0) S.ash -= dt; S.ice = Math.min(S.ice, S.wood);
  if (S.night === 7) { stepMoon(S, dt); if (S.over) return; }
  if (has(S, 'goblins') || S.gob.in.length || S.gob.latch) { stepGoblins(S, dt); if (S.over) return; }
  if (has(S, 'storm')) { stepCold(S, dt); if (S.over) return; stepGale(S, dt); if (S.over) return; }
  if (has(S, 'caller')) { stepCaller(S, dt); if (S.over) return; }
  if (has(S, 'hatch')) { stepHatch(S, dt); if (S.over) return; }
  if (has(S, 'big') || S.big.phase !== 'away') { stepBig(S, dt); if (S.over) return; }
  const over = S.big.phase !== 'away';                     // nothing else comes near while it is overhead
  if (!over || S.her.phase !== 'away') stepHer(S, dt); if (S.over) return;
  if (S.out) { stepOutside(S, dt); if (S.over) return; }
  // nothing at all: when it has been quiet too long, something that might be something
  const calm = !S.out && !S.knock && !S.dialog && S.her.phase === 'away' && S.hatch.phase === 'away' && S.big.phase === 'away' && S.gale.phase === 'away' && S.lit && !has(S, 'moon') && !S.moon.bolt;
  if (calm) { S.omenT -= dt; if (S.omenT <= 0) { say(S, 'omen', { kind: pick(S, has(S, 'caller') ? ['roof', 'breath'] : ['handle', 'passes', 'passes', 'roof', 'dip', 'hush', 'breath']) }); S.omenT = between(S, 17, 36); } }
  if (S.t >= NIGHT) { S.phase = 'dawn'; S.knock = S.dialog = S.out = null; S.her.phase = 'away'; S.score = score(S); say(S, 'dawn'); }
}

function die(S, cause, why) { S.over = { cause, why, t: S.t, night: S.night }; S.phase = 'over'; say(S, 'death', { cause }); }

/* ------------------------------------------------------------- the days between */
// Two things get done before dark. Wood cut by day comes out of the same wood you walk into at night.
export const DAYS = {
  cut: { can: (S) => S.forest.some((n) => n > 0), do: (S) => { let n = 0; for (let k = 0, d = DEEPEST; k < 2 && d > 0;) { if (S.forest[d] > 0) { S.forest[d]--; S.felled = S.felled || [0, 0, 0, 0, 0, 0]; S.felled[d]++; n += yieldAt(S, d); k++; } else d--; } stow(S, n); return { n }; } },
  traps: { can: () => true, do: (S) => { const had = S.traps.length, n = 1 + had; for (let i = 0; i < n; i++) S.cooked.push(330); const blood = had ? 1 + (had > 2 ? 1 : 0) : 0; S.blood += blood; S.traps = (S.ch === 'oneTrap' ? [0] : [0, 1]).map(() => ({ since: 30, uses: 3 })); return { n, blood }; } },
  mend: { can: (S) => S.boards < 3 && S.ch !== 'noBoards' && S.wood + S.porch + (S.shed || 0) >= 2, do: (S) => { spend(S, 2); S.boards = 3; return {}; } },
  sit: { can: (S) => S.stranger.state === 'in' && S.sat !== S.night, do: (S) => { S.trust++; S.sat = S.night; const ate = S.cooked.length > 0; if (ate) S.cooked.shift(); S.stranger.hunger = ate ? 0 : Math.max(0, S.stranger.hunger - 60); return { next: S.nights[S.i + 1], ate }; } },
};
// something left tracks. following them is never what you need most, and it is always the only way to know
DAYS.follow = { can: (S) => S.nights[S.i + 1] > 1, do: (S) => { const k = S.nights[S.i + 1], f = { 2: { blood: 2 }, 3: { logs: 7 }, 4: { meat: 2, blood: 1 }, 5: { logs: 5, meat: 1 }, 6: { logs: 9 }, 7: { blood: 3 } }[k] || {}; if (f.logs) stow(S, f.logs); S.blood += f.blood || 0; for (let i = 0; i < (f.meat || 0); i++) S.cooked.push(300); return { next: k, ...f }; } };
function spend(S, n) { for (const k of ['porch', 'shed', 'wood']) { const m = Math.min(n, S[k] || 0); if (m) { S[k] -= m; n -= m; } } return n; }
export const lastNight = (S) => !S.mode || S.i >= S.nights.length - 1;
export function startDay(S) {
  if (S.phase !== 'dawn' || lastNight(S)) return false; const M = MODES[S.mode];
  S.kept.push(S.score.total); S.phase = 'day'; S.hatch = { phase: 'away', t: 99 }; S.big.phase = 'away'; S.gale.phase = 'away'; S.gob.in = []; S.gob.latch = S.gob.soot = S.gob.stare = 0; S.left = S.ch === 'shortDays' ? 1 : 2; S.did = []; S.fuelDay = 0;
  S.forest = S.forest.map((n, d) => Math.min(M.forest[d], D(S).trees, n + M.grow[d]));                 // the wind brings down a bough or two
  const eat = M.day + D(S).day, short = spend(S, eat); S.cold = short > 0; if (S.cold) { S.lit = false; S.fuel = 0; S.wentOut = true; } S.burnt = eat - short;              // the house has to be kept warm by day as well
  for (let i = S.raw.length; i > 0; i--) S.cooked.push(300); S.raw = []; S.cooked = S.cooked.map((x) => x - 60).filter((x) => x > 0); S.cooking = null; S.sick = 0; S.belly = Math.max(1, S.belly - 1);
  if (S.stranger.state === 'refused') S.stranger.state = S.stranger.twice ? 'gone' : 'none', S.stranger.twice = true;
  if (['dead', 'taken'].includes(S.stranger.state)) S.lostHer = S.stranger.state;
  say(S, 'day', { burnt: S.burnt, cold: S.cold }); return true;
}
export function dayAct(S, k) {
  if (S.phase !== 'day' || S.left < 1 || S.did.includes(k) && k !== 'cut' || !DAYS[k] || !DAYS[k].can(S)) return false;
  S.left--; S.did.push(k); say(S, 'did', { what: k, ...DAYS[k].do(S) }); return true;
}
export function nextNight(S) {
  if (S.phase !== 'day') return false;
  S.i++; S.night = S.nights[S.i]; if (S.ch === 'noVisitors' && S.i >= 2) S.axe = true; S.glass = S.glass && S.boards === 0; startNight(S); S.lifts = Math.min(1, S.lifts || 0); S.gob.held = 0; S.dark = 0; S.starve = 0; S.stranger.hunger = Math.min(S.stranger.hunger, 140); S.stranger.asked = 0;
  if (S.cold) { S.fuel = 0; S.lit = false; } else { S.lit = true; S.fuel = Math.max(46, S.fuel); } S.low = false; say(S, 'dusk', { night: S.night, i: S.i }); return true;
}

// How it ends. Mostly what you did about her; once in a while, what happened to you in the snow.
export const ENDINGS = ['keeper', 'ember', 'ring', 'hearth', 'round'];
export function ending(S) {
  const luck = (Math.abs(Math.imul(S.seed | 0, 2654435761) >> 7) % 100) / 100, need = S.nights && S.nights.length > 4 ? 3 : 2;
  if (S.stranger.state === 'in' && S.trust >= need && !S.wentOut) return 'keeper'; if (S.wasLost && luck < 0.6) return 'round'; if (S.stranger.state === 'in') return 'ember';
  return S.lostHer || ['dead', 'taken'].includes(S.stranger.state) ? 'hearth' : 'ring';
}

// what you still have when the sun comes up
export function score(S) {
  const rows = [
    S.mode ? ['nights', S.nights.length, 100] : ['the night', '', 100],
    ['logs kept', S.wood + (S.shed || 0) + S.porch, 5], ['strips of meat', food(S), 6], ['jars of blood', S.blood, 3],
    ['she is still here', S.stranger.state === 'in' ? 1 : 0, 60], ['the shed stands', S.shed !== null ? 1 : 0, 80],
    ['a fire still burning', stage(S), 10],
  ];
  const sum = () => rows.reduce((a, [, n, v]) => a + (n === '' ? v : n * v), 0), c = CHALLENGES[S.ch]; if (c) rows.push([c.name, '', Math.round(sum() * (c.mult - 1))]);
  return { rows, total: sum() };
}
