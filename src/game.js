// Firelight 2. What you see and touch; the rules live in sim.js.
import { makeOdd } from './odd.js';
import * as book from './book.js';
import * as R from './sim.js';
import { makeLight, load, W, H, VS } from './light.js';
import { makeWoods, STAND, path } from './woods.js';
import { Fire, noise } from './fire.js';
import { makeAbove } from './above.js';
import * as snd from './audio.js';

const $ = (id) => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k);
const cv = (w = W, h = H) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return [c, g]; };
const Q = new URLSearchParams(location.search);
let S = null, L, G, UP, SPR = {}, IMG = {}, scene = 'title', t = 0, last = 0, death = null, msg = { q: [], t: 0 }, fire = new Fire(), shake = 0, dip = 0, doorK = 0, doorTo = 0, visitor = null, walkIn = null, omen = null, roomKey = '', her = { t: 0 }, seed = 0, held = null, hold = {}, cam = null, flash = 0;
let [ac, A] = cv(), [nc, N] = cv(); const [t1c, T1] = cv(), [t2c, T2] = cv(), [gc, E] = cv(), [rc, RA] = cv(), [rnc, RN] = cv(), [holec, HO] = cv(), [tc, T] = cv(), [hud, HU] = cv(), [flc, FL] = cv(), [frc, FR] = cv(), [scr, SC] = cv();

/* ------------------------------------------------------------- loading */
async function boot() {
  L = await makeLight($('view')); G = makeWoods(L.gl, VS); UP = makeAbove(L.gl, VS); $('hud').width = W; $('hud').height = H;
  const meta = window.__pack ? JSON.parse(window.__pack['v2art/sprites.json']) : await (await fetch('v2art/sprites.json')).json();
  await Promise.all([...['room_a', 'room_n', 'light0', 'light1', 'light2', 'board1', 'board2', 'board3', 'board1_n', 'board2_n', 'board3_n', 'door_mask', 'fore_hearth', 'fore_table', 'cabin', 'cabin_g'].map(async (n) => { IMG[n] = await load(`v2art/${n}.png`); }),
    ...Object.entries(meta).map(async ([n, m]) => { const [a, b] = await Promise.all([load(`v2art/${n}.png`), load(`v2art/${n}_n.png`)]); SPR[n] = { ...m, a, b, name: n }; const [fc, f] = cv(b.width, b.height); f.drawImage(b, 0, 0); const im = f.getImageData(0, 0, b.width, b.height); for (let i = 0; i < im.data.length; i += 4) { if (im.data[i + 3]) { im.data[i] = 255 - im.data[i]; im.data[i + 3] = 255; } } f.putImageData(im, 0, 0); SPR[n].flipN = fc; })]);
  for (let i = 0; i < 3; i++) L.put('l' + i, IMG['light' + i]);
  G.put('cab', IMG.cabin); G.put('cabG', IMG.cabin_g); G.put('log', SPR.deadwood.a); await frameTex('it', 0);
  for (const n of ['it', 'itcome', 'itface', 'bigleg', 'bighand']) if (SPR[n]) SPR[n].tex = await Promise.all(Array.from({ length: SPR[n].n }, async (_, i) => Promise.all([SPR[n].a, SPR[n].b].map((im) => createImageBitmap(im, i * SPR[n].w, 0, SPR[n].w, SPR[n].h, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })))));
  for (let i = 1; i <= 3; i++) { const [c, g] = cv(); g.drawImage(IMG[`board${i}_n`], 0, 0); const im = g.getImageData(0, 0, W, H), d = im.data; for (let k = 0; k < d.length; k += 4) { const y = d[k + 1], z = d[k + 2]; d[k + 1] = z; d[k + 2] = 255 - y; } g.putImageData(im, 0, 0); IMG[`board${i}_n`] = c; }
  IMG.table = tableMask(); buildRoom(true); wire(); odd = makeOdd({ stage: $('stage'), view: $('view'), audioOut: snd.wires, soundOn: snd.isOn, W, H }); show('title'); $('load').remove(); last = performance.now(); requestAnimationFrame(tick);
}
async function frameTex() {}
function setIt(n, i) { const k = n + i; if (setIt.k === k) return; setIt.k = k; const [a, b] = SPR[n].tex[i]; G.put('it', a); G.put('itN', b); }

// the table, without the wall and the beam that were cut out along with it
function tableMask() { const [c, g] = cv(); g.drawImage(IMG.fore_table, 0, 0); const [k, q] = cv(); q.fillRect(284, 130, 68, 23); for (const [x, w] of [[286, 7], [299, 7], [327, 7], [345, 7]]) q.fillRect(x, 150, w, 46); g.globalCompositeOperation = 'destination-in'; g.drawImage(k, 0, 0); return c; }

/* ------------------------------------------------------------- the room as it stands */
function buildRoom(force) {
  const key = S ? `${S.boards}|${doorK > 0.5}|${S.glass}` : 'x'; if (key === roomKey && !force) return; roomKey = key;
  RA.clearRect(0, 0, W, H); RA.drawImage(IMG.room_a, 0, 0); RN.clearRect(0, 0, W, H); RN.drawImage(IMG.room_n, 0, 0);
  if (doorK > 0.5) { RA.globalCompositeOperation = 'destination-out'; RA.drawImage(IMG.door_mask, 0, 0); RA.globalCompositeOperation = 'source-over'; RA.fillStyle = '#4d3524'; RA.fillRect(278, 74, 5, 87); RA.fillStyle = '#2c1d14'; RA.fillRect(277, 74, 1, 86); RA.fillStyle = '#6a4a31'; RA.fillRect(280, 74, 1, 87); }
  for (let i = 1; i <= (S ? S.boards : 0); i++) { RA.drawImage(IMG['board' + i], 0, 0); }
  HO.globalCompositeOperation = 'source-over'; HO.fillStyle = '#fff'; HO.fillRect(0, 0, W, H); HO.globalCompositeOperation = 'destination-out'; HO.drawImage(rc, 0, 0); 
  L.put('roomA', rc); L.put('roomN', rnc);
}

/* ------------------------------------------------------------- drawing things that stand in the light */
function put(n, i, x, y, o = {}) { if (o.eyeA === undefined && /^(sit|walk)/.test(n)) o = { ...o, eyeA: 0.6 };                // x is the middle, y the feet
  const s = SPR[n]; i = ((Math.floor(i) % s.n) + s.n) % s.n; x = Math.round(x - s.w / 2); y = Math.round(y - s.h + s.foot);
  for (const [g, im] of [[o.a || A, s.a], [o.a ? null : N, o.flip ? s.flipN : s.b]]) { if (!g) continue; g.save(); if (o.flip) { g.translate(x + s.w, y); g.scale(-1, 1); g.drawImage(im, i * s.w, 0, s.w, s.h, 0, 0, s.w, s.h); } else g.drawImage(im, i * s.w, 0, s.w, s.h, x, y, s.w, s.h); g.restore(); }
  if (!o.blind) for (const [ex, ey, r, c] of s.eyes[i]) (o.eyes || eyes).push([Math.round(x + (o.flip ? s.w - ex : ex) - r), Math.round(y + ey - r), Math.max(1, Math.round(r * 2)), c, o.eyeA ?? 1]);
}
let eyes = [], dawnWait = 0, dust = [];
// who stands in front of whom. everything on the floor is put down by where its feet are, the furthest first, and
// whatever has its feet nearer than the middle of the pit is also cut out of the fire, which is painted afterwards
const PIT = 182; let floor = []; const stand = (y, fn) => floor.push([y, fn]);
function settleFloor() {
  FR.clearRect(0, 0, W, H); floor.sort((a, b) => a[0] - b[0]); let table = false; const hide = (f) => { eyes = eyes.filter((e) => !(e[1] > 120 && f(e[0] + e[2] / 2, e[1] + e[2] / 2))); }, wood = S.wood, cut = () => { table = true; hide((x, y) => (x > 284 && x < 352 && y > 134 && y < 153) || (y > 150 && [286, 299, 327, 345].some((q) => x >= q && x <= q + 6))); for (const g of [A, N]) { g.globalCompositeOperation = 'destination-out'; g.drawImage(IMG.table, 0, 0); g.globalCompositeOperation = 'source-over'; } };
  for (const [y, fn] of floor) { if (y > 192 && !table) cut(); if (y === 199) hide((x, y2) => { let n = wood, yy = 199; for (const c of [7, 6, 5, 4, 2]) { if (n <= 0) return false; const m = Math.min(c, n), x0 = 76 - (c - 1) * 4.5 - 5; if (x > x0 && x < x0 + m * 9 + 1 && y2 > yy - 9 && y2 <= yy) return true; n -= m; yy -= 7; } return false; }); fn(); if (y > PIT) { const a = A, n = N, e = eyes; A = FR; N = SC; eyes = []; fn(); A = a; N = n; eyes = e; } } if (!table) cut(); floor = []; SC.clearRect(0, 0, W, H);
}
// round the pit, not through it: behind it if you are behind it, in front if you are not
const round = (x, y) => { const k = clamp((62 - Math.abs(x - 210)) / 14, 0, 1); return y < 176 ? lerp(y, Math.min(y, 164), k) : lerp(y, Math.max(y, 197), k); };
function glint([x, y, r, c, a = 1]) { E.globalAlpha = a; E.fillStyle = c; if (r < 3) { E.fillRect(x, y, r, r); return; } const R2 = r / 2; for (let j = 0; j < r; j++) { const w = Math.round(2 * Math.sqrt(Math.max(0, R2 * R2 - (j + 0.5 - R2) ** 2))); E.fillRect(Math.round(x + R2 - w / 2), y + j, w, 1); } if (r > 4) { E.fillStyle = '#0a0604'; const p = Math.max(1, Math.round(r * 0.22)); E.fillRect(Math.round(x + R2 - p / 2), Math.round(y + R2 - p / 2), p, p); } }
// draw into a layer of its own, cut it to shape, and lay it over what is already there
function through(cut, fn) { const a = A, n = N; T1.clearRect(0, 0, W, H); T2.clearRect(0, 0, W, H); A = T1; N = T2; fn(); for (const g of [T1, T2]) { g.globalCompositeOperation = 'destination-in'; cut(g); g.globalCompositeOperation = 'source-over'; } A = a; N = n; A.drawImage(t1c, 0, 0); N.drawImage(t2c, 0, 0); }
function behindStones(fn) { const a = A, n = N; T1.clearRect(0, 0, W, H); T2.clearRect(0, 0, W, H); A = T1; N = T2; fn(); for (const g of [T1, T2]) { g.globalCompositeOperation = 'destination-out'; g.drawImage(IMG.fore_hearth, 0, 0); g.globalCompositeOperation = 'source-over'; } A = a; N = n; A.drawImage(t1c, 0, 0); N.drawImage(t2c, 0, 0); }
const HOLE = (g) => g.drawImage(holec, 0, 0), DOOR = (g) => g.drawImage(IMG.door_mask, 0, 0), WIDE = (g) => { g.fillStyle = '#fff'; g.fillRect(214, 60, 96, 103); };
const behind = (n) => { for (const g of [A, N]) { g.globalCompositeOperation = 'destination-out'; g.drawImage(IMG[n], 0, 0); g.globalCompositeOperation = 'source-over'; } };

/* ------------------------------------------------------------- the night outside the holes in the wall */
const [fogC, fogG] = cv(90, 92), fogI = fogG.createImageData(90, 92); let fogN = 0;
function outdoors(storm) {
  E.save(); E.beginPath(); E.rect(105, 76, 45, 38); E.rect(240, 70, 44, 92); E.clip();
  const g = E.createLinearGradient(0, 70, 0, 160); const mx = (a, b, r) => `rgb(${mix3(mix3(a, r, redK), b, dawnK).map(Math.round).join()})`; g.addColorStop(0, mx([7, 10, 21], [120, 118, 150], [34, 5, 9])); g.addColorStop(0.55, mx([15, 21, 36], [255, 190, 130], [104, 18, 16])); g.addColorStop(0.56, mx([44, 54, 74], [214, 190, 196], [96, 24, 24])); g.addColorStop(1, mx([64, 76, 98], [240, 226, 224], [150, 40, 34])); E.fillStyle = g; E.fillRect(100, 70, 190, 92);
  if (redK > 0.1 && dawnK < 0.3) { const mxx = 116 + clamp(R.hour(S) / 8, 0, 1) * 26, my = 94 - Math.sin(clamp(R.hour(S) / 8, 0, 1) * Math.PI) * 9, rr = 5 + 5 * redK; for (let y = -rr | 0; y <= rr; y++) for (let x = -rr | 0; x <= rr; x++) { const d = Math.hypot(x, y); if (d > rr) continue; E.fillStyle = noise(x * 0.42 + 9, y * 0.42 + 4) > 0.55 ? '#b03222' : d > rr - 1.4 ? '#c9402a' : '#f2684a'; E.fillRect(Math.round(mxx + x), Math.round(my + y), 1, 1); } }
  for (let i = 0; i < 26; i++) { const x = 98 + i * 7.6 + Math.sin(i * 7.1) * 3, w = 1 + ((i * 7) % 3), far = i % 3; E.fillStyle = (redK > 0.4 && dawnK < 0.3 ? ['#120508', '#1d070a', '#2b0a0d'] : ['#0a0d16', '#0f1420', '#151c2c'])[far]; E.fillRect(Math.round(x), 60, w + 2 - far, 62 + (2 - far) * 5 + ((i * 5) % 4)); }
  if (falseK > 0.02 && doorK > 0.3) { const q = E.createLinearGradient(0, 70, 0, 162); q.addColorStop(0, '#c9b2a8'); q.addColorStop(0.5, '#ffd08a'); q.addColorStop(0.56, '#f3d9c0'); q.addColorStop(1, '#fbeadb'); E.globalAlpha = falseK; E.fillStyle = q; E.fillRect(240, 70, 44, 92); E.fillStyle = '#8d6a5c'; for (const [x, w] of [[246, 3], [255, 2], [266, 4], [274, 2]]) E.fillRect(x, 70, w, 54); E.fillStyle = '#fff6d8'; E.fillRect(258, 104, 8, 8); E.fillRect(257, 106, 10, 4); E.globalAlpha = 1; }
  drawYard(); E.fillStyle = redK > 0.4 && dawnK < 0.3 ? '#d08a80' : '#aebbd6'; for (let i = 0; i < (storm ? 170 : 46); i++) { const s = 7 + (i % 5) * 3; E.fillRect(Math.round(100 + ((i * 37.7 + Math.sin(t * 0.9 + i) * 3 - t * (2 + storm * 60)) % 190 + 190) % 190), Math.round(70 + ((i * 23.1 + t * s) % 92)), storm ? 2 + (i % 3) : 1, 1); }
  if (S && R.has(S, 'fog')) {                      // fog, thought about once every few frames and not once a frame
    if ((fogN = (fogN + 1) % 5) === 1) { const d = fogI.data; for (let y = 0; y < 92; y++) for (let x = 0; x < 90; x++) { const X = x < 46 ? 105 + x : 194 + x, i = (y * 90 + x) * 4, on = noise(X * 0.045 + t * 0.35, y * 0.09 + 3) + ((x + y) & 1) * 0.12 > 0.42, c = y > 40 ? [76, 87, 104] : [58, 68, 84]; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = on ? 255 : 0; } fogG.putImageData(fogI, 0, 0); }
    E.drawImage(fogC, 0, 0, 46, 92, 105, 70, 46, 92); E.drawImage(fogC, 46, 0, 44, 92, 240, 70, 44, 92);
  }
  E.restore(); if (S && S.glass) { E.fillStyle = 'rgba(150,170,205,.5)'; for (const [x, y, a, b] of [[107, 78, 1, 1], [147, 78, -1, 1], [107, 112, 1, -1], [147, 112, -1, -1]]) for (let i = 0; i < 7; i++) for (let j = 0; j < 7 - i; j++) if (noise(i * 1.9 + x, j * 1.9 + y) > 0.38 + (i + j) * 0.045) E.fillRect(x + i * a, y + j * b, 1, 1); }
}

/* ------------------------------------------------------------- the picture, inside */
/* frost creeps in from the edges of the picture; made once, shown by degrees */
const FROST = []; function frost(k) {
  if (!FROST.length) for (let l = 1; l <= 8; l++) { const [c, g] = cv(), im = g.createImageData(W, H), d = im.data; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const e = Math.min(x, W - 1 - x, (y) * 1.15, (H - 1 - y) * 1.15), fern = noise(x * 0.11 + y * 0.05, y * 0.11 - x * 0.05) * 0.55 + noise(x * 0.4, y * 0.4 + 40) * 0.3 + Math.abs(Math.sin((x + y) * 0.35 + noise(x * 0.06, y * 0.06) * 14)) * 0.15, v = l * 5.6 * (0.35 + fern) - e; if (v < 0) continue; const i = (y * W + x) * 4, b = v > 16 ? 2 : v > 7 ? 1 : 0; if (!b && (x + y) & 1) continue; const q = [[58, 78, 112], [98, 124, 158], [150, 176, 204]][b]; d[i] = q[0]; d[i + 1] = q[1]; d[i + 2] = q[2]; d[i + 3] = b === 2 ? 235 : b ? 190 : 150; } g.putImageData(im, 0, 0); FROST.push(c); }
  const i = Math.ceil(clamp(k, 0, 1) * 8); if (i) HU.drawImage(FROST[i - 1], 0, 0);
}
let blown = []; const chill = () => R.has(S, 'storm') ? clamp((55 - S.warm) / 55, 0, 1) * 0.7 + clamp(S.numb / R.NUMB, 0, 1) * 0.3 : 0;
function snowIn(dt) {                             // what the storm puts through a hole in the wall
  const gale = S.gale.phase === 'open', win = !S.boards && !S.glass; for (let n = dt * ((gale ? 190 : 0) + (win ? 26 : 0)); n > 0; n--) if (Math.random() < n) { const d = gale && Math.random() < 0.88; blown.push(d ? { x: 246 + Math.random() * 32, y: 74 + Math.random() * 84, vx: -120 - Math.random() * 150, vy: 8 + Math.random() * 44, a: 1.7 } : { x: 110 + Math.random() * 34, y: 84 + Math.random() * 24, vx: 24 + Math.random() * 40, vy: 22 + Math.random() * 30, a: 1.5 }); }
  for (const q of blown) { q.x += (q.vx + Math.sin(t * 9 + q.y * 0.1) * 30) * dt; q.y += q.vy * dt; q.a -= dt; E.fillStyle = q.a > 0.5 ? '#b8c6dd' : '#7384a0'; E.fillRect(Math.round(q.x), Math.round(q.y), Math.abs(q.vx) > 110 ? 3 : 1, 1); } blown = blown.filter((q) => q.a > 0 && q.y < 206 && q.x > 0);
}
let dayWait = 0, dawnK = 0, redK = 0, falseK = 0, yard = 0, hearK = 0, big = { t: 0, thud: 0, holes: {} };
// where it has been through the house: sky where there was a roof, and the ends of broken boards
const TORN = { pile: [84, 34, 44, 30], wall: [356, 116, 30, 52], death: [196, 26, 62, 34] };
function bigHand(f, x, y) {                        // the arm goes on up for as long as you care to look
  const s = SPR.bighand, i = Math.floor(clamp(f, 0, s.n - 1)), X = Math.round(x - s.w / 2), Y = Math.round(y - s.h + s.foot); for (let q = Y + 4 - 18, k = 0; q > -20; q -= 18, k++) for (const [g, im] of [[A, s.a], [N, s.b]]) g.drawImage(im, i * s.w, 5, s.w, 18, X + Math.round(Math.sin(k * 1.3 + 1) * 1.5), q, s.w, 18); put('bighand', i, x, y);
}
function torn() {
  for (const k of Object.keys(big.holes)) { const [cx, cy, rx, ry] = TORN[k]; for (let y = -ry; y < ry; y++) for (let x = -rx; x < rx; x++) {
    const X = cx + x, Y = cy + y; if (X < 0 || X >= W || Y < 0) continue; const e = Math.hypot(x / rx, y / ry), j = noise(Math.floor(X / 5) * 1.7, Math.floor(Y / (k === 'wall' ? 7 : 40)) * 2.3) * 0.62 + (Math.floor(X / 5) % 2) * 0.08, v = 1 - e - j * 0.75; if (v < 0) continue;
    if (v < 0.09) { A.fillStyle = (X + Y) % 3 ? '#c99a62' : '#8a6038'; N.fillStyle = '#80a0f0'; A.fillRect(X, Y, 1, 1); N.fillRect(X, Y, 1, 1); } else { A.fillStyle = '#05070e'; N.fillStyle = '#8080ff'; A.fillRect(X, Y, 1, 1); N.fillRect(X, Y, 1, 1); if ((X * 73 + Y * 151) % 197 === 0) starry.push([X, Y]); } } }
}
let starry = [];
function redness(dt) { if (!S) return; const h = R.hour(S), to = S.night !== 7 ? 0 : S.phase === 'dawn' ? 0 : h < R.MOONSOON ? 0.22 + h * 0.06 : h < 3 ? 0.62 : h < 5 ? 1 : 0.3; redK += (to - redK) * Math.min(1, dt * 0.9); const f = S.night === 7 && (S.moon.dawn > 0 || (death && S.over.why === 'falseDawn' && death.t < 1.5)) ? 1 : 0; falseK += (f - falseK) * Math.min(1, dt * (f ? 0.7 : 9)); hearK = Math.max(0, hearK - dt); }
const mix3 = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
// they come and stand in the snow. every time you do not open, there is one more of them, and it is nearer
const YARD = [[142, 0.42, 1], [112, 0.5, 0], [131, 0.62, 2], [120, 0.74, 4], [139, 0.86, 3], [109, 0.98, 1], [126, 1.2, 4]];
function drawYard() {
  if (S.night !== 7 || yard < 0.05) return; YARD.slice(0, Math.ceil(yard)).forEach(([x, z, k], i) => { const a = clamp(yard - i, 0, 1), w = Math.round(11 * z), hh = Math.round(36 * z * (k === 3 ? 0.62 : 1)), X = Math.round(x + Math.sin(t * 0.5 + i * 2) * 0.6), Y = Math.round(118 + z * 6 - (k === 3 ? 0 : 0)), top = Y - hh, fr = Math.round(6 * z); E.globalAlpha = a;
    E.fillStyle = '#0a0406'; E.fillRect(X - (w >> 1), top + fr, w, hh); E.fillRect(X - (w >> 1) + 1, top + fr - 1, w - 2, 1); if (k === 1) { E.fillRect(X - Math.round(4 * z), top - Math.round(7 * z), Math.round(8 * z), Math.round(9 * z)); E.fillRect(X - Math.round(6 * z), top + 1, Math.round(12 * z), Math.max(1, Math.round(1.4 * z))); } else if (k === 2) E.fillRect(X - Math.round(5 * z), top - Math.round(3 * z), Math.round(10 * z), Math.round(12 * z)); else E.fillRect(X - Math.round(3.6 * z), top - 1, Math.round(7.2 * z), 3);
    const fw = Math.max(2, Math.round(5 * z)), fh = Math.max(3, Math.round(6.6 * z)); E.fillStyle = '#b98a7c'; E.fillRect(X - (fw >> 1), top + 2, fw, fh - 1); E.fillRect(X - (fw >> 1) + 1, top + 1, Math.max(1, fw - 2), fh + 1); E.fillStyle = '#5a2a26'; E.fillRect(X, top + 2, 1, fh - 1); }); const up = clamp((yard - 2.4) / 1.2, 0, 1); if (up > 0) { const q = SPR.moonmen, bob = Math.round(Math.sin(t * 0.4) * 0.7); E.globalAlpha = up; E.drawImage(q.a, 0, 0, q.w, 44, 106, 82 + bob + Math.round((1 - up) * 14), q.w, 44); E.globalAlpha = up * 0.42; E.fillStyle = '#1a0205'; E.fillRect(104, 76, 48, 36); } E.globalAlpha = 1;
}
// the bolt on the door. it is a good bolt. tonight it moves
function drawBolt(D) {
  if (S.night !== 7 || doorK > 0.5) return; const m = S.moon, k = m.bolt > 0 ? 1 - m.bolt / R.BOLT : 0, jit = m.bolt > 0 ? Math.round(Math.sin(t * 31) * 0.6) : 0, x = 236 + Math.round(k * 15) + jit; const bar = (c, n, X, Y, w, h) => { A.fillStyle = c; A.fillRect(X, Y, w, h); N.fillStyle = n; N.fillRect(X, Y, w, h); };
  bar('#3c3d42', '#8080ff', 235, 121, 5, 9); bar('#17181b', '#8080ff', 236, 123, 3, 5); bar('#4a4b52', '#8080ff', 247, 121, 3, 9); bar('#4a4b52', '#8080ff', 260, 121, 3, 9);
  bar('#a3a7b0', '#80c0e0', x, 124, 22, 3); bar('#d6dae0', '#80e0b0', x, 124, 22, 1); bar('#c4c8d0', '#80b0e8', x + 15, 121, 3, 5);
  if (m.bolt > 0) { E.fillStyle = '#ff3a22'; E.globalAlpha = 0.5 + 0.5 * Math.sin(t * 12); E.fillRect(242, 78, 1, 80); E.globalAlpha = 1; }
}
function drawInside(dt) {
  dawnK += ((S.phase === 'dawn' ? 1 : S.phase === 'day' ? (S.left ? 0.8 : 0.42) : S.phase === 'night' ? clamp((S.t - R.NIGHT + 30) / 30, 0, 1) * 0.3 : 0) - dawnK) * Math.min(1, dt * 0.8);
  A.clearRect(0, 0, W, H); N.clearRect(0, 0, W, H); E.clearRect(0, 0, W, H); eyes = []; const seen = [];
  redness(dt); yard += clamp((S.night === 7 && R.has(S, 'moon') ? Math.min(7, 1 + S.moon.n * 0.9) : 0) - yard, -dt * 0.8, dt * 0.35); doorK += clamp(doorTo - doorK, -dt * 3.2, dt * 4.5); buildRoom();
  const D = death, dt2 = D ? D.t : 0; outdoors(R.has(S, 'storm') ? 1 : 0); E.globalCompositeOperation = 'destination-in'; E.drawImage(holec, 0, 0); E.globalCompositeOperation = 'source-over';
  // who is at the door
  if (R.has(S, 'storm') && (S.gale.phase === 'open' || (D && S.over.why === 'gale' && dt2 < 0.7))) {   // the whole doorway is weather, and then there is somebody in it
    E.fillStyle = '#5a6b88'; for (let y = 70; y < 162; y++) for (let x = 243; x < 278; x += 2) if (noise(x * 0.05 - t * 7, y * 0.43 + t * 2) > 0.56) E.fillRect(x, y, 2, 1);
    const g = S.gale.t; if (g > 2.4 && !D) through(DOOR, () => put('far', Math.min(2, Math.floor((g - 2.4) / 2.2)), 262 + Math.sin(g * 1.3) * 2, 146 + Math.min(2, Math.floor((g - 2.4) / 2.2)) * 6, { blind: g < 6.8 }));
  }
  if (visitor === 'caller' || (D && D.cause === 'caller' && dt2 < 2.6)) through(DOOR, () => put('caller', dt2 > 0.9 ? 6 + Math.min(3, (dt2 - 0.9) * 4) : t * 3, 260, 177));
  if (visitor && visitor !== 'caller' && doorK > 0.5) through(DOOR, () => put(visitor, t * 4, 261, 161));
  if (D && D.cause === 'mimic' && dt2 < 3.1) through(dt2 > 2.2 ? WIDE : DOOR, () => put('mimic', clamp((dt2 - 0.7) / 1.9 * 11, 0, 11), 261, 162));
  if (D && D.cause === 'moon' && dt2 < 2.75) { const f = S.over.why === 'falseDawn', c = f ? clamp((dt2 - 1.5) * 9, 0, 1) : clamp((dt2 - 0.35) * 2.2, 0, 1); if (c > 0) through(DOOR, () => { for (const [k, x, y, w] of S.over.why === 'moonBolt' ? [[4, 262, 166, 4]] : [[1, 250, 158, 0], [0, 274, 158, 1], [2, 263, 157, 2], [3, 252, 163, 3], [4, 262, 166, 4]]) put('moonmen', k, x + Math.sin(dt2 * 1.1 + w) * 0.8, y - (1 - c) * 3, {}); }); }
  drawBolt(D); for (let i = 1; i <= S.boards; i++) { A.drawImage(IMG['board' + i], 0, 0); N.drawImage(IMG[`board${i}_n`], 0, 0); }
  if (!D || D.cause !== 'dark') drawProps();
  // she is outside the glass, then she is not outside
  const h = S.her;
  if (!D) {
    if (h.phase === 'near') { her.t += dt; const k = clamp(her.t / 2.2, 0, 1); through(HOLE, () => put('herface', t * 5, 127 + Math.sin(t * 1.1) * 3, 146 - ease(k) * 21, { eyeA: k })); }
    else if (h.phase === 'reach') { const k = clamp(1 - h.t / h.total, 0, 1), f = () => put('herreach', Math.min(4, k * 9) + (k > 0.5 ? Math.floor(t * 9) % 3 : 0), 127 + Math.sin(t * 23) * (k > 0.75 ? 1 : 0), 131 + k * 3); if (S.boards) through(HOLE, f); else f(); if (S.boards) for (const [x, y, d] of [[111, 88, 1], [116, 101, 1], [134, 88, 1], [140, 101, 1], [124, 88, 0]]) { const n = Math.round(clamp(k * 6 - (x % 5) * 0.4, 0, 4) + Math.sin(t * 13 + x)); for (let q = 0; q < 4 && n > 0; q++) for (const [g, c] of [[A, q % 2 ? '#c4bfae' : '#a39e90'], [N, '#8060f0']]) { g.fillStyle = c; g.fillRect(x + q * 2, y - (q === 1 || q === 2 ? 1 : 0), 1, 2 + n); } } }
    else if (h.phase === 'tear') put('herreach', 4 + Math.floor(t * 11) % 4, 127 + Math.sin(t * 31) * 2, 134);
    else if (h.phase === 'take') put('herclimb', 2 + Math.floor(t * 9) % 5, 127 + Math.sin(t * 5) * 8, 146);
    else if (h.phase === 'flinch') through(HOLE, () => put('herreach', clamp(h.t * 5, 0, 5), 127 + Math.sin(t * 60) * 2, 134 + (1.1 - h.t) * 26));
    if (S.big && S.big.phase === 'here') {
      const b = S.big, age = big.t += dt, lk = Math.sin(t * 0.55), f = age < 1.1 ? Math.min(3, age * 3) : S.fuel > R.BRIGHT ? 4 : lk > 0.4 ? 5 : lk < -0.4 ? 3 : 4; through(HOLE, () => put('bigeye', b.t < 0.5 ? 1 : Math.sin(t * 0.8) > 0.985 ? 1 : f, 127 + Math.sin(t * 0.4) * 5, 95 + 42 - SPR.bigeye.foot + Math.sin(t * 0.6) * 3));
    }
    if (S.big && S.big.phase === 'takes') { const q = 4 - S.big.t, wall = big.what === 'shed', x = wall ? 352 : 84, dn = Math.sin(clamp(q / 2.8, 0, 1) * Math.PI); big.holes[wall ? 'wall' : 'pile'] = 1; torn(); const f = q < 1.4 ? clamp(q * 3, 0, 4) : 5; if (wall) through((g) => { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(356, 116, 24, 43, 0, 0, 7); g.fill(); }, () => bigHand(f, 354 + Math.sin(q * 5) * 2, lerp(120, 176, dn))); else bigHand(f, x, lerp(12, 206, dn)); } else torn();
    if (omen && omen.kind === 'passes') through(HOLE, () => put('herface', 0, 100 + omen.t * 34, 128, { blind: true }));
  }
  if (walkIn) { walkIn.t += dt; const k = clamp(walkIn.t / 3.6, 0, 1); const wx = lerp(256, 150, k), wy = lerp(166, 187, ease(clamp((180 - wx) / 28, 0, 1))), wt = walkIn.t * 9; stand(wy, () => put('walk', wt, wx, wy, {})); if (k >= 1) walkIn = null; }
  else if (S.stranger.state === 'dead' && S.diedOn === (S.i || 0)) { const q = SPR.sitlook; for (const [G2, im] of [[A, q.a], [N, q.flipN]]) { G2.save(); G2.translate(146, 180); G2.rotate(-1.38); G2.scale(-1, 1); G2.drawImage(im, 0, 0, q.w, q.h, -q.w / 2, -q.h / 2 - 6, q.w, q.h); G2.restore(); } }
  else if (S.stranger.state === 'in') { const F1 = { flip: true }; stand(187, () => { const ask = S.stranger.asked; if (D && D.cause === 'froze') put('sitlook', clamp((dt2 - 2) * 2.5, 0, 3), 148, 187, F1); else if (hearK > 0 || (!h.fake && h.phase !== 'away') || ['creak', 'lift'].includes(S.hatch.phase) && !S.hatch.fake || S.gob.latch > 0 || S.gob.stare > 0 || (S.night === 7 && S.moon.bolt > 0)) put('sitlook', hearK > 0 ? clamp((9 - hearK) * 2.5, 0, 3) : h.phase !== 'away' ? 0 : 3, 148, 187, F1); else if (ask) put('sitask', 3 + (Math.sin(t * 2) > 0.8 ? 1 : 0), 148, 187, F1); else if (Math.sin(t * 0.31) > 0.86) put('sitlook', clamp((Math.sin(t * 0.31) - 0.86) * 40, 0, 3), 148, 187, F1); else put('sit', t * 2.4, 148, 187, F1); }); }
  if (!D) drawGoblins(dt);
  if (S.lit || S.dark < 4) { const m = S.lit ? 1 + Math.ceil(R.heat(S) * 2) : 1; if (!(D && D.big)) stand(PIT - 1, () => behindStones(() => [[-6, 0, 0], [6, 1, 1], [0, 2, 1]].slice(0, m).forEach(([dx, i, dy]) => put('firelog', i, 210 + dx, 183 - dy * 3)))); }
  settleFloor();
  if (D) { const n = eyes.length; drawDeath(D, dt2); if (D.big) eyes.splice(0, n); }
  // light
  E.globalCompositeOperation = 'destination-out'; E.drawImage(ac, 0, 0); for (let i = 1; i <= S.boards; i++) E.drawImage(IMG['board' + i], 0, 0); E.globalCompositeOperation = 'source-over';
  dip = Math.max(0, dip - dt * 0.7); const heat = R.heat(S) * (1 - dip * 0.75), n1 = noise(t * 2.1, 3), n2 = noise(t * 7.3, 9), fl = (0.78 + n1 * 0.3 + n2 * 0.14) * (D && D.low ? D.low : 1), up = S.lit ? clamp((heat * 100 - R.BRIGHT) / (100 - R.BRIGHT), 0, 1) : 0, k = S.lit ? 1.32 * Math.pow(up, 1.15) + 0.07 * clamp(up * 12, 0, 1) : 0, hot = S.lit ? clamp(0.28 + heat * 1.9, 0.28, 1) : clamp(0.3 - S.dark * 0.075, 0, 1), sw = clamp(0.5 + (noise(t * 1.3, 20) - 0.5) * 1.5, 0, 1), F = [1.95, lerp(0.78, 1.06, clamp(up * 3, 0, 1)), lerp(0.26, 0.46, clamp(up * 3, 0, 1))];
  if (S.lit || S.dark < 4) {
    FL.clearRect(0, 0, W, H); fire.bed(FL, 210, 179, t, hot * (0.9 + 0.2 * n1));
    fire.draw(FL, 210, PIT + 1, t, up > 0 ? 0.1 + 0.9 * up : 0, S.gale && S.gale.phase === 'open' ? -1.5 : R.real(S) * (1.25 + (R.has(S, 'caller') ? 0.9 * (1 - heat) : 0)), R.has(S, 'storm') ? (S.gale.phase !== 'away' ? 2 : 0.8) : 0.2, dt);
    FL.globalCompositeOperation = 'destination-out'; FL.drawImage(IMG.fore_hearth, 0, 0); if (!D) FL.drawImage(frc, 0, 0); FL.globalCompositeOperation = 'source-over'; E.drawImage(flc, 0, 0);
  }
  if (D && D.void) E.clearRect(0, 0, W, H);
  if (D && D.big) { E.globalCompositeOperation = 'destination-out'; E.drawImage(ac, 0, 0); E.globalCompositeOperation = 'source-over'; }
  const lan = S.lantern ? 0.26 + 0.05 * noise(t * 3, 50) : 0; if (S.lantern && !(D && (D.void || D.cause === 'caller'))) { E.fillStyle = '#e0261a'; E.fillRect(261, 68, 3, 4); E.fillStyle = '#ffb09a'; E.fillRect(262, 69, 1, 2); }
  for (const e of eyes) glint(e); E.globalAlpha = 1; if (R.has(S, 'storm') && !(D && D.big)) snowIn(dt); for (const q of dust) { E.fillStyle = `rgba(150,118,84,${Math.min(0.5, q.a * 0.4)})`; E.fillRect(Math.round(q.x), Math.round(q.y), 1, 1); }
  if (starry.length) { E.fillStyle = '#8fa3cc'; for (const [x, y] of starry) E.fillRect(x, y, 1, 1); starry = []; }
  if (redK > 0.65 && doorK < 0.5 && !D) { E.fillStyle = '#e0301c'; E.globalAlpha = clamp((redK - 0.65) * 3, 0, 1) * (0.85 + 0.15 * Math.sin(t * 2)); const feet = S.knock && S.knock.phase === 'waiting'; for (let x = 244; x < 278; x++) if (!(feet && ((x > 251 && x < 257) || (x > 263 && x < 269)))) { E.fillRect(x, 160, 1, 2); if ((x & 1) === 0) E.fillRect(x + Math.round((x - 261) * 0.12), 163, 1, 3); } E.globalAlpha = 1; }
  if (falseK > 0.02 && doorK < 0.5) { E.fillStyle = '#ffc070'; E.globalAlpha = falseK * (0.8 + 0.2 * Math.sin(t * 3)); E.fillRect(244, 160, 34, 2); E.fillRect(242, 76, 1, 85); E.fillRect(279, 76, 1, 85); E.fillStyle = '#c98240'; E.globalAlpha *= 0.55; for (let y = 162; y < 176; y += 1) E.fillRect(244 - (y - 162) * 1.4, y, 34 + (y - 162) * 2.4, (y & 1)); E.globalAlpha = 1; }
  darkEyes(dt); L.put('actA', ac); L.put('actN', nc); L.put('glow', gc);
  const z = D ? D.zoom || 1 : 1, starve = clamp((1.5 - S.belly) / 1.5, 0, 1); shake = Math.max(0, shake - dt * 2.4);
  L.use(); L.draw({
    lamps: { fireL: F.map((c) => c * k * fl * (1 - sw) * 1.05), fireR: F.map((c) => c * k * fl * sw * 1.05), coals: [1.5, 0.42, 0.13].map((c) => c * hot * (0.8 + 0.3 * n1)), lantern: [0.8 * lan, 0.085 * lan, 0.055 * lan], window: (S.big && S.big.phase === 'here' ? [1.5, 0.86, 0.2].map((c) => c * clamp(big.t - 0.4, 0, 1) * (0.8 + 0.2 * Math.sin(t * 2))) : mix3((S.phase === 'day' ? [0.13 + 5.2 * dawnK, 0.19 + 4.7 * dawnK, 0.36 + 4.2 * dawnK] : [0.13 + 1.9 * dawnK, 0.19 + 1.15 * dawnK, 0.36 + 0.5 * dawnK]), [4.6, 0.3, 0.16], redK * redK * (1 - dawnK))).map((c) => c * (1 - S.boards * (redK > 0.5 ? 0.13 : 0.2))), doorway: falseK > 0.02 ? [2.2, 1.15, 0.55].map((c) => c * falseK * (0.4 + 0.9 * doorK)) : mix3([0.22, 0.31, 0.55], [2.6, 0.18, 0.1], redK).map((c) => c * Math.max(doorK, redK > 0.7 ? (redK - 0.7) * 0.7 : 0)) },
    at: { fireL: [203, 150, 40], fireR: [216, 148, 40], coals: [210, 172, 34], lantern: [262, 71, 26], candle: [310, 132, 10], window: [127, 92, -14], doorway: [261, 118, -16] },
    aura: 13 + 17 * hot + 60 * up, dim: D && D.low ? D.low : 1, room: D && D.void ? 0 : 1, ambient: [0.008, 0.011, 0.021].map((v, i) => v + dawnK * (S.phase === 'day' ? [0.15, 0.15, 0.17] : [0.05, 0.045, 0.05])[i]), push: [shake * Math.sin(t * 71) * 5 + (D && D.at ? D.at[0] * W * (1 - 1 / z) * 1.6 : 0), shake * Math.cos(t * 63) * 4 + (D && D.at ? D.at[1] * H * (1 - 1 / z) * 1.6 : 0)], zoom: z, veil: D ? [...(D.col || [0, 0, 0]), D.veil || 0] : [0, 0, 0, 0], tint: D && D.tint ? D.tint : [1 + 0.06 * redK, (1 - 0.1 * starve) * (1 - 0.12 * redK), (1 - 0.25 * starve) * (1 - 0.16 * redK)], steps: 19,
  });
}
/* goblins: each one in the rules has a body here that runs about. the heap at the end is only pictures, ready-made */
let gobV = {}; const SPOT = [[112, 184], [168, 190], [246, 190], [300, 187], [330, 184], [70, 190], [278, 172], [152, 184]], RING = [[96, 186], [172, 190], [252, 190], [318, 188], [66, 190], [290, 180], [346, 190], [118, 178], [276, 174], [330, 176]];
function drawGoblins(dt) {
  const G = S.gob; if (!G || !R.has(S, 'goblins')) return; const L = [];
  G.in.forEach((g, i) => {
    if (g.age < 0) return; const v = gobV[g.id] ||= g.how === 'chimney' ? { x: 210, y: 150, drop: 1, k: 0 } : { x: 261, y: 163, k: 0 };
    if (v.drop) { v.y += dt * 120; if (v.y > 186) { v.y = 186; v.drop = 0; } }
    const out = g.run > 0, stare = G.stare > 0 && !out; let q = out ? [261, 162] : stare ? RING[i % RING.length] : g.t < 1.1 ? [[92, 188], [120, 184]][g.id % 2] : v.to; if (!q || (!out && !stare && g.t >= 1.1 && (v.wait -= dt) < 0)) { v.to = q = SPOT[Math.floor(Math.random() * SPOT.length)]; v.wait = 0.7 + Math.random() * 1.6; }
    const dx = q[0] - v.x, dy = q[1] - v.y, d = Math.hypot(dx, dy), sp = (out ? 190 : 105) * dt; v.go = d > 3 && !v.drop; if (v.go) { v.x += dx / d * Math.min(sp, d); v.y += dy / d * Math.min(sp, d); v.f = dx < 0; v.k += dt * (out ? 20 : 13); } L.push([v, g, stare]);
  });
  for (const [v, g, stare] of L) { const vy = v.drop ? v.y : round(v.x, v.y); stand(v.drop ? PIT + 3 : vy, () => {
    if (v.go || v.drop) put('goblin', v.k, v.x, vy - (v.go ? Math.abs(Math.sin(v.k * 0.8)) * 3 : 0), { flip: v.f }); else put('gobfront', stare ? (G.stare > 3.4 ? 4 + (t * 9 + g.id) % 4 : (t * 0.7 + g.id * 0.37) % 1 > 0.93 ? 2 : 0) : (t * 4 + g.id) % 4, v.x, vy);
    if (g.loot) put({ meat: 'cooked', wood: 'logend', blood: 'jar' }[g.loot.k], 1, v.x + (v.f ? -9 : 9), vy - 18);
  }); }
  if (G.latch > 0) { const k = clamp((R.LATCH - G.latch) / 1.5, 0, 1), w = 1 + Math.round(k * 4 + Math.sin(t * 9) * 0.6); A.fillStyle = '#040303'; A.fillRect(243, 76, w, 86); N.fillStyle = '#8080ff'; N.fillRect(243, 76, w, 86); if (k > 0.5) for (const [y, s] of [[141, 0], [150, 1], [132, 2]]) if (Math.sin(t * 1.7 + s * 2.1) > -0.6) eyes.push([244 + (s & 1), y, 2, '#e8f59a', 1]); A.fillStyle = '#8b8f6c'; N.fillStyle = '#90a0f0'; for (let i = 0; i < 4; i++) for (const g of [A, N]) g.fillRect(243 + w - 1, 114 + i * 3, 5 - (i === 3), 2); }
  if (G.soot > 0 && Math.random() < 0.8) dust.push({ x: 196 + Math.random() * 28, y: 92, v: 50 + Math.random() * 60, a: 1.3 });
}
// the heap: where every one of them ends up, worked out once
const HEAP = Array.from({ length: 104 }, (_, i) => { const h = (n) => { const v = Math.sin(i * 12.9 + n * 78.2) * 43758.5; return v - Math.floor(v); }; const row = Math.floor(i / 11); return { x: 6 + (i % 11) * 37 + (row % 2) * 18 + (h(1) - 0.5) * 16, y: 222 - row * 19 + (h(2) - 0.5) * 8, t: 0.35 + row * 0.2 + h(3) * 0.35, side: h(4) < 0.5 ? -1 : 1, f: h(5) * 6 }; });
function drawPile(D, d) {
  D.low = lerp(1, 0.2, clamp((d - 0.7) / 1.3, 0, 1)); if (d < 1.15) S.gob.in.filter((q) => !q.hit).slice(0, 8).forEach((q, i) => { const s0 = RING[i % RING.length], j = clamp((d - 0.25 - i * 0.07) / 0.5, 0, 1); if (j < 1) put('gobfront', 5 + (t * 12 + i) % 3, lerp(s0[0], 192 + (s0[0] - 192) * 0.45, j), s0[1] - Math.sin(j * Math.PI * 0.75) * 70 + j * 60); }); for (const q of HEAP.slice(0, 66).reverse()) { const k = clamp((d - q.t) / 0.34, 0, 1); if (!k) continue; const e = 1 - (1 - k) * (1 - k); put(k < 1 ? 'goblin' : 'gobgrab', q.f + d * (k < 1 ? 16 : 9), lerp(q.x + q.side * 150, q.x, e), q.y - Math.sin(k * Math.PI) * 34, { flip: q.side > 0 && k < 1 }); }
  [[84, 262, 1.35], [306, 266, 1.6], [192, 250, 1.95]].forEach(([x, y, s], i) => { const k = clamp((d - s) / 0.5, 0, 1); if (!k) return; const Y = lerp(y + 130, y, ease(k)); eyes = eyes.filter((e) => Math.hypot((e[0] - x) / 62, (e[1] - Y + 62) / 58) > 1); put('gobbig', d * 10 + i * 2, x, Y); });
  shake = Math.max(shake, clamp((d - 0.6) * 0.3, 0, 0.7)); if (d > 1.3) D.big = 1; D.veil = clamp((d - 3.05) / 0.1, 0, 1);
}
// one of them, on the wrong side of your own window
let crossed = false; function crossTex(k) {
  const im = IMG.cabin_g; if (k < 0) { crossed = false; G.put('cabG', im); return; } crossed = true; const [c, g] = cv(im.width, im.height); g.drawImage(im, 0, 0);
  if (!crossTex.box) { const d = g.getImageData(0, 0, im.width, im.height).data; let a = 1e9, b = 0, y0 = 1e9, y1 = 0; for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (d[(y * im.width + x) * 4] > 128) { a = Math.min(a, x); b = Math.max(b, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } crossTex.box = [a, b, y0, y1]; }
  const [a, b, y0, y1] = crossTex.box, h = (y1 - y0) * 0.85, w = h * 1.1, x = lerp(a - w, b, k); g.fillStyle = '#000'; g.beginPath(); g.ellipse(x + w * 0.5, y1 - h * 0.35, w * 0.34, h * 0.42, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(x + w * 0.2, y1 - h * 0.5); g.lineTo(x - w * 0.1, y1 - h * 0.85); g.lineTo(x + w * 0.45, y1 - h * 0.7); g.moveTo(x + w * 0.8, y1 - h * 0.5); g.lineTo(x + w * 1.1, y1 - h * 0.85); g.lineTo(x + w * 0.55, y1 - h * 0.7); g.fill(); G.put('cabG', c);
}
// the ones behind you, out in the trees: a strip of picture with as many of them on it as there are
const [pkA, PA] = cv(236, 44), [pkN, PN] = cv(236, 44);
function packTex(n, runK) {
  PA.clearRect(0, 0, 236, 44); PN.clearRect(0, 0, 236, 44); const a = A, m = N, e = eyes; A = PA; N = PN; eyes = [];
  for (let i = 0; i < n; i++) { const x = 118 + ((i % 2 ? 1 : -1) * Math.ceil(i / 2)) * 35 + (i % 3) * 4, r = runK && i === n - 1; r ? put('goblin', t * 16, x + (i % 2 ? 1 : -1) * runK * 70, 43 - (i * 5) % 9, { flip: i % 2 === 0 }) : put('gobfront', (t * 3 + i * 1.7) % 4, x + (i * 7) % 5, 43 - (i * 5) % 9); } A = a; N = m; eyes = e;
  setIt.k = 'pack'; G.put('it', pkA); G.put('itN', pkN);
}
const HX = 272, HY = 187;
// she goes across the floor on her side, holding on to it, and then there is no more floor
function dragged(k) {
  const s = SPR.sitlook, q = clamp(k / 0.5, 0, 1), dn = clamp((k - 0.68) / 0.28, 0, 1), x = lerp(150, HX - 6, q * q * (0.75 + 0.25 * Math.abs(Math.sin(k * 26)))), y = HY - 9 + 9 * clamp((56 - Math.abs(x - 210)) / 12, 0, 1) + (q >= 1 && dn < 0.02 ? Math.sin(t * 34) * 0.8 : 0) + dn * dn * 60, a = -Math.min(1.35, k * 6); if (dn >= 1) return;
  for (const [g, im] of [[A, s.a], [N, s.flipN]]) { g.save(); g.beginPath(); if (dn > 0) g.rect(HX - 24, 0, 48, HY + 1); else g.rect(0, 0, W, H); g.clip(); g.translate(Math.round(x), Math.round(y)); g.rotate(a + dn * 0.5); g.scale(-1, 1); g.drawImage(im, (g === A ? 3 : s.n - 1 - 3) * 0 + 3 * s.w, 0, s.w, s.h, -s.w / 2, -s.h / 2 - 8, s.w, s.h); g.restore(); }
  A.fillStyle = '#2a1a12'; for (let i = 0; i < 4; i++) for (let X = 158 + i * 3; X < x + 16; X += 1) if (noise(X * 0.6, i * 9) > 0.35) A.fillRect(X, HY - 2 + i * 2, 1, 1);
}
// the first time, only fingers: too long, one joint too many, hooked over the edge and counting along the boards
function fingers(k) {
  for (let i = 0; i < 8; i++) {
    const on = clamp(k * 9 - i * 0.45, 0, 1); if (on <= 0) continue; const tap = Math.sin(t * 2.6 - i * 0.8) > 0.8 ? 1 : 0, x = HX + (i < 4 ? -15 : 4) + (i % 4) * 3 + (i < 4 ? 0 : 1), len = Math.round(on * ([6, 8, 9, 7][i < 4 ? i % 4 : 3 - i % 4])), y = HY - 3 - tap;
    for (let q = 0; q < len; q++) { const bend = q > 5 ? (i < 4 ? -1 : 1) : 0, j = q === 2 || q === 5; A.fillStyle = q > len - 3 && on === 1 ? '#1d1a14' : j ? '#a9b5a2' : '#8d9a86'; A.fillRect(x + bend, y + q, 1, 1); A.fillStyle = q > len - 3 && on === 1 ? '#1d1a14' : '#525d52'; A.fillRect(x + bend + 1, y + q, 1, 1); N.fillStyle = '#70a0f0'; N.fillRect(x + bend, y + q, 2, 1); }
  }
}
function drawHatch() {
  const h = S.hatch, up = h.phase === 'lift' ? clamp(1 - h.t / h.total, 0, 1) : ['feeding'].includes(h.phase) ? 1 : 0, D = death && death.cause === 'hatch', k = D ? 1 : up, jit = h.phase === 'creak' ? Math.round(Math.sin(t * 47)) * 0.5 : 0;
  const quad = (g, c, y0, y1, w0, w1) => { g.fillStyle = c; for (let y = y0; y < y1; y++) { const w = lerp(w0, w1, (y - y0) / Math.max(1, y1 - y0 - 1)); g.fillRect(Math.round(HX - w / 2), Math.round(y), Math.round(w), 1); } };
  quad(A, '#241812', HY - 11, HY + 3, 37, 45); quad(N, '#80ff80', HY - 11, HY + 3, 37, 45);
  if (k < 0.08) { quad(A, '#7a573a', HY - 10 + jit, HY + 2, 34, 42); quad(N, '#80f090', HY - 10, HY + 2, 34, 42); A.fillStyle = '#4b3423'; for (const x of [-11, -1, 9]) for (let y = -9; y < 2; y++) A.fillRect(Math.round(HX + x * (1 + y * 0.012)), HY + y, 1, 1); A.fillStyle = '#8f8a84'; A.fillRect(HX + 11, HY - 4, 5, 1); A.fillRect(HX + 11, HY - 3, 1, 2); A.fillRect(HX + 15, HY - 3, 1, 2); }
  else { quad(A, '#050404', HY - 10, HY + 2, 34, 42); const lift = h.peek ? 4 + Math.round(Math.sin(t * 2.3)) : Math.round(24 * ease(Math.min(1, k * 1.3))); quad(A, '#5b412c', HY - 11 - lift, HY - 10, 31, 34); quad(N, '#8080ff', HY - 11 - lift, HY - 10, 31, 34); A.fillStyle = '#3a281b'; for (const x of [-10, 0, 10]) A.fillRect(HX + x, HY - 10 - lift, 1, lift);  const f = h.phase === 'feeding' && h.took === 'meat' ? 1 - h.t / h.total : -1, inHole = !D; if (inHole) for (const g of [A, N]) { g.save(); g.beginPath(); g.rect(0, 0, W, HY + 2); g.clip(); } if (h.peek) fingers(k); else put('under', D ? 7 + (t * 9) % 3 : clamp(k * 7, 0, 6) + (k > 0.6 ? (t * 8) % 2 : 0), HX, HY + (f >= 0 ? ease(f) * 34 : 0) + (1 - k) * 12 + 1); if (f >= 0) for (let i = 0; i < 2; i++) put('cooked', i, HX - 9 + i * 15, HY - 12 + ease(f) * 34); if (inHole) for (const g of [A, N]) g.restore(); if (f >= 0 || h.took === 'her') { quad(A, '#7a573a', HY + 2, HY + 5, 44, 47); quad(N, '#80f090', HY + 2, HY + 5, 44, 47); } }
  if (S.hatchBar) quad(A, '#8a6a44', HY - 5, HY - 2, 50, 52);
}
function drawProps() {
  if (R.has(S, 'hatch')) { stand(176.5, drawHatch); const h = S.hatch; if (h.took === 'her' && h.phase === 'feeding') stand(191, () => dragged(1 - h.t / h.total)); }
  // the pile, end on: seven, six, five, four, two
  const rows = [7, 6, 5, 4, 2]; let n = S.wood, y = 199; stand(199, () => { for (const c of rows) { for (let i = 0; i < c && n > 0; i++, n--) put(S.wood - n >= S.wood - S.ice ? 'logice' : 'logend', (i * 3 + c) % 5, 76 - (c - 1) * 4.5 + i * 9 + (c % 2) * 0.5, y); y -= 7; } });
  if (S.stranger.state === 'in' && !walkIn) ; else stand(187, () => put('stool', 0, 147, 187));
  // meat on the line, where the smoke goes past it
  E.fillStyle = '#0000'; A.fillStyle = '#6b5a48'; N.fillStyle = '#8080ff'; for (let x = 82; x < 172; x++) { const yy = Math.round(50 + Math.sin((x - 82) / 90 * Math.PI) * 4); A.fillRect(x, yy, 1, 1); N.fillRect(x, yy, 1, 1); }
  const food = [...S.cooked.map(() => 'cooked'), ...S.raw.map(() => 'raw')].slice(0, 14); food.forEach((k, i) => { const x = 86 + i * 6.2; put(k, i, x + Math.sin(t * 0.8 + i) * 0.4, 66 + Math.round(Math.sin((x - 82) / 90 * Math.PI) * 4)); });
  if (S.cooking) stand(190, () => { if (!S.cooking) return; A.fillStyle = '#3a3634'; N.fillStyle = '#80ff80'; for (const g of [A, N]) g.fillRect(190, 158, 40, 1); for (let i = 0; i < S.cooking.n; i++) put(S.cooking.t < 5 ? 'cooked' : 'raw', i, 196 + i * 9, 172); });
  for (let i = 0; i < Math.min(5, S.blood); i++) put('jar', 0, 181 + i * 8, 92);
}
/* the dark comes in with eyes: more of them, and nearer, the less light there is */
const DE = [[26, 172, 2], [352, 176, 2], [338, 58, 1], [44, 60, 1], [128, 100, 1], [261, 128, 1], [316, 176, 1], [96, 154, 1]];
function eyePair(x, y, s, lid, look, red) {       // almond lids, a slit that follows you
  const w = [5, 7, 12][s], h = [3, 4, 7][s], gap = [3, 5, 9][s], op = Math.max(0, Math.round(h * lid)); if (!op) return;
  for (const q of [-1, 1]) { const cx = Math.round(x + q * (gap + w) / 2); for (let j = 0; j < op; j++) { const v = Math.abs((j + 0.5) / op * 2 - 1), ww = Math.max(1, Math.round(w * Math.sqrt(1 - v * v * 0.86))); E.fillStyle = red ? (v > 0.6 ? '#6e1410' : '#c93420') : v > 0.6 ? '#5c6238' : '#c3cc86'; E.fillRect(Math.round(cx - ww / 2), Math.round(y - op / 2 + j), ww, 1); } E.fillStyle = '#080705'; E.fillRect(Math.round(cx + look * w * 0.25 - (s ? 0.5 : 0)), Math.round(y - op / 2), s > 1 ? 2 : 1, op); }
}
function darkEyes() {
  const low = S.lit ? clamp((16 - S.fuel) / 16, 0, 1) * 0.5 : clamp(0.4 + S.dark / R.DARK, 0, 1); if (low <= 0 || t < shy || scene !== 'in' || death || (S.t < 12 && !S.dark)) return;
  DE.slice(0, Math.ceil(low * DE.length)).forEach(([x, y, s], i) => { const b = Math.sin(t * 0.7 + i * 2.3), lid = b > 0.94 ? 0 : clamp((low * DE.length - i) * 0.9, 0, 1), near = S.lit ? 0 : clamp(S.dark / R.DARK, 0, 1); eyePair(lerp(x, 192 + (x - 192) * 0.72, near), lerp(y, 118 + (y - 118) * 0.8, near), Math.min(2, s - 1 + (near > 0.6 ? 1 : 0)), lid, clamp((192 - x) / 120, -1, 1), i === 5); });
}

/* ------------------------------------------------------------- the picture, in the trees */
function drawWoods(dt) {
  redness(dt); const o = S.out || cam.o, D = death; const goingBack = o.doing === 'back' || (cam.back && !['deeper', 'gather'].includes(o.doing)); cam.back = goingBack;
  let z = STAND[o.depth]; if (o.doing === 'deeper' || o.doing === 'along') z = lerp(STAND[o.depth], STAND[Math.min(5, o.depth + 1)], ease(clamp(o.p, 0, 1)) * (o.doing === 'along' ? 1 : 1)); else if (o.doing === 'back') z = lerp(STAND[o.depth], STAND[Math.max(0, o.depth - 1)], o.p);
  if (o.kind === 'shed') z = 0.4; if (o.lost) return drawLost(o, dt, D);
  const moved = Math.abs(z - cam.z); cam.z = z; cam.walk += moved * 2.4; cam.x = path(z) + (o.kind === 'shed' ? 3.2 * (o.depth + (o.doing === 'along' || o.doing === 'deeper' ? o.p : o.doing === 'back' ? -o.p : 0)) : 0);
  if (moved > 0.001 && Math.floor(cam.walk / 1.9) !== cam.foot) { cam.foot = Math.floor(cam.walk / 1.9); cam.steps.push([cam.x + (cam.foot % 2 ? 0.16 : -0.16), z, 1, 0]); if (cam.steps.length > 40) cam.steps.shift(); snd.step(o.running); }
  let want = goingBack ? Math.PI : (path(z + 3) - cam.x) / 3; if (o.kind === 'shed') want = goingBack ? -1.35 : 1.35; const far = 7.2, side = o.side; if (o.tail && !o.doing && ['away', 'near'].includes(o.it)) want = goingBack ? 0 : Math.PI;
  if (['hush', 'watching'].includes(o.it) && !cam.itAt) { 
    // it has to stand where you could see it, if you looked: between trunks, not behind one
    let best = null; for (let i = 0; i < 60; i++) { const a = cam.yaw + side * (0.13 + (i % 10) * 0.045), dd = 7.4 + Math.floor(i / 10) * 0.6, p = [cam.x + Math.sin(a) * dd, z + Math.cos(a) * dd]; let clear = 9; for (const q of G.trees) { const dx = q[0] - cam.x, dz = q[1] - z, f = dx * Math.sin(a) + dz * Math.cos(a); if (f < 0.2 || f > dd + 0.5) continue; clear = Math.min(clear, Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) * 6 / f - q[2] * 6 / f); } if (!best || clear > best[0]) best = [clear, p]; if (clear > 0.55) break; } cam.itAt = best[1]; } if (o.it === 'away') { cam.itAt = null; cam.eye = 0; }
  if (o.it === 'coming') { if (cam.was !== 'coming') { cam.from = cam.itAt || [cam.x + 4, z + 6]; cam.look2 = 1.15; } const k = 1 - clamp(o.t / R.OUT.COMING, 0, 1); cam.itAt = [lerp(cam.from[0], cam.x, k * 0.62), lerp(cam.from[1], z, k * 0.62)]; if (!o.running || (cam.look2 < 0.75 && cam.look2 > 0.3)) want = Math.atan2(cam.itAt[0] - cam.x, cam.itAt[1] - z); cam.look2 -= dt * 0.62; }
  if (D) want = cam.dead ??= Math.atan2((cam.itAt || [cam.x, z + 3])[0] - cam.x, (cam.itAt || [cam.x, z + 3])[1] - z);
  cam.was = o.it; let d = want - cam.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; cam.yaw += d * Math.min(1, dt * (o.it === 'coming' || D ? 9 : 5)); cam.eye += clamp((o.it === 'watching' || o.it === 'coming' || D ? 1 : 0) - cam.eye, -dt * 3, dt * 5);
  const gather = o.doing === 'gather', bob = Math.sin(cam.walk * 3.3) * (o.running ? 5 : 2) * Math.min(1, moved / dt / 1.5), dip2 = gather ? -26 - Math.abs(Math.sin(o.p * 9)) * 5 : 0; cam.pitch += (dip2 + (cam.itAt && (o.it === 'coming' && !o.running || D) ? Math.max(0, (4.15 - 1.52) / Math.max(1.2, Math.hypot(cam.itAt[0] - cam.x, cam.itAt[1] - z)) * 235 - 58) : 0) - cam.pitch) * Math.min(1, dt * 7);
  cam.wind += ((['hush', 'watching'].includes(o.it) ? 0 : 1) - cam.wind) * Math.min(1, dt * 5); cam.time += dt * lerp(0.06, 1, cam.wind);
  const storm = R.has(S, 'storm') && !D; cam.white = (cam.white ?? 0) + clamp((storm && ['away', 'near'].includes(o.it) ? o.white : storm ? o.white * 0.35 : 0) - (cam.white ?? 0), -dt * 2.4, dt * 0.8);
  const fog = R.has(S, 'fog') ? 0.95 : R.has(S, 'storm') ? 0.3 + cam.white * 0.42 : 0.12; let it = null, size = [2.52, 5.95], flip = 1; if (cam.itAt) { const run = o.it === 'coming' || D; setIt(run ? 'itcome' : 'it', run ? Math.min(7, Math.floor(clamp(1 - o.t / R.OUT.COMING, 0, 1) * 5) + Math.floor(t * 9) % 3) : 0); if (run) size = [4.14, 5.95]; it = [cam.itAt[0], cam.itAt[1], -0.1, 1]; flip = side; }
  if (cam.pack > 0) cam.pack -= dt; if (!it && !D && (o.tail || cam.pack > 0) && !o.doing) { const n = Math.max(1, o.tail + (cam.pack > 0 ? 1 : 0)), a = goingBack ? 0 : Math.PI; if (!cam.packAt) { let top = -9; for (let i = 0; i < 26; i++) { const q = a + (i % 2 ? 1 : -1) * Math.floor(i / 2) * 0.03, dd = 5.2 + (i % 3) * 0.7; let c = 9; for (const w of G.trees) { const dx = w[0] - cam.x, dz = w[1] - z, f = dx * Math.sin(q) + dz * Math.cos(q); if (f > 0.2 && f < dd) c = Math.min(c, (Math.abs(dx * Math.cos(q) - dz * Math.sin(q)) - w[2]) / f); } if (c > top + 0.02) { top = c; cam.packAt = [cam.x + Math.sin(q) * dd, z + Math.cos(q) * dd]; } } } packTex(n, cam.pack > 0 ? 1 - cam.pack / 0.5 : 0); it = [...cam.packAt, -0.06, 1]; size = [8.05, 1.5]; flip = 1; cam.eye = 1; } else if (o.doing) cam.packAt = null;
  const bg = R.has(S, 'big') ? S.big : null;
  if (!it && bg && SPR.bigleg && (['steps', 'here', 'goes'].includes(bg.phase) || (D && D.cause === 'big'))) {
    // one leg at a time, wider than any tree, coming down where it likes
    const p = bg.phase, k = p === 'steps' ? 1 - bg.t / 9 : p === 'goes' ? bg.t / 5 : 1, dist = lerp(15, 6.4, k), sd = p === 'here' || D ? 0.22 : big.leg % 2 ? -0.3 : 0.32, a0 = cam.yaw + sd; if (!cam.leg || cam.legN !== big.leg) { let a = a0, top = -9; for (let i = 0; i < 17; i++) { const q = cam.yaw + (sd < 0 ? -1 : 1) * (0.05 + i * 0.035); let c = 9; for (const w of G.trees) { const dx = w[0] - cam.x, dz = w[1] - z, f = dx * Math.sin(q) + dz * Math.cos(q); if (f > 0.2 && f < dist) c = Math.min(c, (Math.abs(dx * Math.cos(q) - dz * Math.sin(q)) - w[2]) / f); } if (c > top) { top = c; a = q; } } cam.leg = [cam.x + Math.sin(a) * dist, z + Math.cos(a) * dist]; cam.legN = big.leg; }
    const up = Math.max(0, big.thud - 1.05) * 0 + (p === 'here' ? 0 : clamp(1 - big.thud / 0.35, 0, 1) * 1.6); setIt('bigleg', p === 'here' ? 0 : 1); size = [4.2, 9.6]; it = [cam.leg[0], cam.leg[1], -0.1 + up, 1]; flip = big.leg % 2 ? -1 : 1;
  }
  if (D && D.out) { const d = D.t, k = clamp((d - 0.3) / 1.9, 0, 1), a = cam.dead ?? cam.yaw; setIt('bighand', d < 2.3 ? 1 + Math.floor(Math.min(2, d)) : 5); size = [7.4, 8]; it = [cam.x + Math.sin(a) * lerp(5.6, 3.5, k), z + Math.cos(a) * lerp(5.6, 3.5, k), lerp(8.2, -0.2, k), 1]; flip = 1; cam.pitch += (lerp(120, 40, k) - cam.pitch) * Math.min(1, dt * 5); shake = 0.6; }
  if (cam.crossing && Math.cos(cam.yaw) < -0.8) { cam.crossing = 0; cam.cross = 1.3; now('something small crosses your window.', 3); snd.play('goblin', { vol: 0.25, lowpass: 900 }); }
  if (cam.cross > 0) { cam.cross -= dt; crossTex(1 - cam.cross / 1.3); } else if (crossed) crossTex(-1);
  const logs = o.kind === 'woods' ? [1, 2, 3, 4, 5].filter((i) => o.spots[i]).map((i) => [path(STAND[i] + 1.7) + (i % 2 ? 0.95 : -0.95), STAND[i] + 1.9, i, 1]) : [];
  shake = Math.max(0, shake - dt * 2); if (o.it === 'coming') shake = Math.max(shake, 0.25 + 0.5 * clamp(1 - o.t / R.OUT.COMING, 0, 1) * Math.abs(Math.sin(t * 9)));
  G.draw({ cam: [cam.x, 1.52, z], look: [cam.yaw + Math.sin(t * 57) * shake * 0.02, cam.pitch], time: cam.time * (R.has(S, 'storm') ? 1.5 : 1), fog, storm: R.has(S, 'storm') ? 0.62 : 0, lamp: (D && D.out ? 3 : 0.85) + 0.15 * noise(t * 5, 2), glowk: (0.25 + 1.2 * R.heat(S)) * (R.has(S, 'storm') ? Math.max(0.12, 1 - cam.white * 0.2) : 1), red: o.it === 'coming' ? 0.25 + 0.35 * Math.abs(Math.sin(t * 7)) : 0, bob: bob + shake * 8 * Math.sin(t * 41), veilk: Math.max(cam.fade, D ? D.veil || 0 : 0), dark: o.it === 'watching' ? 1.5 : o.it === 'coming' || D ? 1.2 : 0.25 + (cam.white || 0) * 0.35, fogc: R.has(S, 'storm') ? [0.012 + cam.white * 0.006, 0.017 + cam.white * 0.0078, 0.031 + cam.white * 0.0098] : fog > 0.5 ? [0.034, 0.042, 0.056] : mix3([0.010, 0.015, 0.031], [0.060, 0.009, 0.010], redK), moon: mix3([0.085, 0.125, 0.235], [0.34, 0.055, 0.045], redK), moonk: redK, it, itSize: size, itFlip: flip, itEyes: cam.eye, cabin: [0, -4.6, 0, 1], logs, bare: D && D.out ? 7 : 0, steps: cam.steps.map((q) => (R.has(S, 'storm') ? [q[0], q[1], Math.max(0, 1 - cam.white * 0.34), 0] : q)).filter((q) => (q[0] - cam.x) ** 2 + (q[1] - z) ** 2 < 60) });
  if (R.has(S, 'caller') && !D && (cam.call = (cam.call ?? 6) - dt) < 0) { cam.call = 14 + Math.random() * 16; snd.play('whistle', { vol: 0.8, pan: Math.random() * 1.8 - 0.9, wet: 0.9, lowpass: 2200 }); }
  cam.fade = Math.max(0, cam.fade - dt * 2.4); if (cam.sift && (cam.sift.t += dt) > 1.7) cam.sift = null;
}

// lost: the same wood, but no path, no cabin, and two lights. one of them flickers
function drawLost(o, dt, D) {
  const l = o.lost; if (!cam.lost) { cam.lost = 1; cam.fogL = 3; cam.steps = []; cam.itAt = null; }
  if (D && S.over.why === 'lost') {               // the storm stops. the window was right there
    const d = D.t, k = clamp((d - 1.4) / 1.6, 0, 1); D.veil = d < 1.4 ? 0 : clamp((d - 5.2) / 0.7, 0, 1); cam.fogL = lerp(3.2, 0.12, ease(k)); cam.time += dt * lerp(1, 0.05, k);
    G.draw({ cam: [0.5, lerp(0.9, 0.55, k), 3.4], look: [Math.PI - 0.05, -4 + k * 6], time: cam.time * 1.5, fog: cam.fogL, storm: 0.62 * (1 - k), lamp: 0.5 * (1 - k * 0.8), glowk: 1.3 * k, bob: 0, veilk: D.veil, dark: 0.6, fogc: [lerp(0.05, 0.010, k), lerp(0.062, 0.015, k), lerp(0.085, 0.031, k)], moon: [0.085, 0.125, 0.235], it: null, itSize: [1, 1], cabin: [0, -4.6, 0, 1], logs: [], steps: [] }); return;
  }
  const near = Math.hypot(l.x - l.ex, l.z - l.ez), v = o.doing === 'walk' ? 1 : 0; cam.walk += v * dt * 2.6; if (Math.floor(cam.walk / 1.9) !== cam.foot) { cam.foot = Math.floor(cam.walk / 1.9); snd.step(false); }
  cam.fogL += ((l.lull ? 0.75 : 2.9) - cam.fogL) * Math.min(1, dt * (l.lull ? 3 : 2)); cam.time += dt * (l.lull ? 0.35 : 1.25);
  setIt(D ? 'itcome' : 'it', D ? 6 : 0); const bob = Math.sin(cam.walk * 3.3) * 2 * v, fl = 0.72 + 0.6 * noise(t * 5, 3) * (0.6 + 0.4 * Math.sin(t * 13)), c = l.lull ? 1 : 0.16;
  G.draw({ cam: [l.x, 1.45, l.z], look: [l.yaw, D ? 12 : 0], time: cam.time * 1.5, fog: cam.fogL, storm: 0.62, lamp: 0.75 + 0.15 * noise(t * 5, 2), glowk: S.lit ? (0.9 + R.heat(S)) * fl * c : 0, bob, veilk: Math.max(cam.fade, D ? D.veil || 0 : 0), dark: 1.7, fogc: l.lull ? [0.018, 0.025, 0.041] : [0.034, 0.046, 0.068], moon: [0.085, 0.125, 0.235], it: [l.ex, l.ez, D ? -0.1 : lerp(-0.2, -3.6, clamp((near - 1.8) / 1.8, 0, 1)), 1], itSize: D ? [4.14, 5.95] : [3.4, 8], itFlip: 1, itEyes: l.lull || near < 3 ? 1 : 0.1, cabin: [0, -4.6, 0, 1], logs: [], steps: [], thin: 0.62, bare: 1.7 });
  cam.fade = Math.max(0, cam.fade - dt * 2.4);
}

/* ------------------------------------------------------------- dying */
const WHY = {
  dark: ['The fire went out.', 'You had ten seconds of embers. One log on them is enough.'],
  starve: ['You starved.', 'When your stomach is empty you have a minute. Fill it before the bad hours, not during them.'],
  mimic: ['It was not a person.', 'People come up through the snow before they knock, and you can hear them come. You heard nothing.'],
  mimicFeet: ['It was not a person.', 'The lantern shows what stands at the door. People have two feet.'],
  pile: ['There were too many of them.', 'They follow while your back is turned and come in when the door does. Stop and turn round before you go in. Four together stop stealing: drive some out before they finish looking at you.'],
  gale: ['It walked in with the snow.', 'When the door strains, put your shoulder to it. If it blows open, shut it before whoever is out there gets there.'],
  froze: ['You froze.', 'A big fire warms you, a small one does not. Come in before your hands go blue, and board the window: it lets the storm in.'],
  lost: ['The window was right there.', 'When the wind draws breath, listen for the fire and look for the light that flickers. Turn back before the storm hides the cabin and you never have to.'],
  lostEyes: ['That was not the window.', 'Firelight flickers, and there is one of it. Eyes are steady, and there are two.'],
  her: ['She came in.', 'She gives you a moment with her arms through the window. A burning log sends her back. With no boards, and fewer than eight logs for her to take, she takes you.'],
  hatch: ['It came up through the floor.', 'When the hatch lifts, stamp it shut. If there is meat it takes meat; with nothing to take, it takes you.'],
  caller: ['It followed your answers in.', 'Three times you answered something that was not there. The fire leans toward what is real. Watch it before you move.'],
  callerDoor: ['There was nobody at the door.', 'The footsteps were borrowed. When someone is really there, the fire leans toward the door.'],
  moonOut: ['They were all waiting for you to come out.', 'While the moon is full, nothing opens. Have the wood inside before it rises.'],
  moonDoor: ['It was not who it said it was.', 'While the moon is full, nobody at the door is a person. Leave it shut, whoever it sounds like.'],
  moonBolt: ['The bolt was not all the way home.', 'When it starts to slide, push it back before anything else.'],
  falseDawn: ['It was not morning.', 'Look at the window, not the door. Look at the clock. The sun comes up at six.'],
  big: ['It was looking for a light.', 'While it is over the house, keep the fire down to embers. Ash will do it quickly.'],
  bigOut: ['It saw something small move.', 'If it comes while you are outside, stand still until it has gone.'],
  woods: ['It saw you move.', 'When the wind stops, it is looking. Stand still until its eyes close. If it is already coming, run.'],
  woodsLoaded: ['It caught you with your arms full.', 'That deep, you cannot outrun it carrying wood. Drop it.'],
};
const LEN = { moon: 5.2, hatch: 4.6, caller: 5, big: 5.2, dark: 5.4, starve: 5, mimic: 6.2, her: 5.4, woods: 2.7, froze: 6, pile: 4 };
function drawDeath(D, d) {
  if (D.cause === 'mimic') { if (d > 3.1) { D.big = 1; D.low = 0.4; const k = clamp((d - 3.1) / 2.4, 0, 1); put('mimicbig', d * 8, lerp(250, 200, k), lerp(206, 258, ease(k))); D.veil = clamp((d - 5.4) / 0.6, 0, 1); } }
  if (D.cause === 'her') {
    // over the sill, down onto the bed, off the end of it, and then she is too close to see all of
    const P = [[0, 127, 138], [0.9, 127, 146], [1.35, 136, 160], [2.0, 152, 166], [2.5, 168, 186], [3.0, 178, 200]]; let i = 0; while (i < P.length - 2 && d > P[i + 1][0]) i++; const k = clamp((d - P[i][0]) / (P[i + 1][0] - P[i][0]), 0, 1), x = lerp(P[i][1], P[i + 1][1], ease(k)), y = lerp(P[i][2], P[i + 1][2], k * k);
    if (d < 0.8) through(HOLE, () => put('herclimb', d * 8, x, y)); else if (d < 3.05) put('herclimb', d * 11, x, y);
    else if (d < 3.3) D.black = 1; else { D.black = 0; D.big = 1; D.low = 0.45; const q = clamp((d - 3.3) / 1.1, 0, 1); put('herbig', d * 9, lerp(176, 192, q), lerp(248, 214, ease(q))); } D.veil = D.black ? 1 : clamp((d - 4.7) / 0.5, 0, 1);
  }
  if (D.cause === 'dark') {                       // they open one at a time. then the ones in front of you open
    const at = [[60, 150], [322, 150], [100, 70], [290, 74], [30, 90], [354, 96]]; at.forEach(([x, y], i) => { const k = clamp((d - 0.7 - i * 0.32) * 5, 0, 1); if (d < 3.1 && k) eyePair(lerp(x, 192, d * 0.05), lerp(y, 110, d * 0.05), 1, k, clamp((192 - x) / 120, -1, 1), i === 3); });
    if (d > 3.5) { const k = clamp((d - 3.5) * 7, 0, 1); for (const q of [-1, 1]) { const cx = 192 + q * 47; for (let j = -21; j <= 21; j++) { const v = j / 21, top = v < 0 ? 0.62 : 0.9, half = 30 * Math.sqrt(Math.max(0, 1 - (v / top) ** 2)); if (Math.abs(v) > top || Math.abs(j) > 21 * k) continue; for (let i = -Math.floor(half); i < half; i++) {
      const rr = Math.hypot(i, j * 1.25), an = Math.atan2(j * 1.25, i), st = noise(an * 9 + 40 * (q + 2), rr * 0.09), edge = Math.min(half - Math.abs(i), (top * 21 - Math.abs(j)) * 1.6), pu = Math.abs(i + q * -2) < 3.4 * Math.sqrt(Math.max(0, 1 - (j / 14) ** 2)); let g = 1.05 - rr / 30 + (st - 0.5) * 0.9 - (v < -0.1 ? 0.35 : 0) - (edge < 4 ? 0.5 : 0); if (pu) g = -1; if (Math.hypot(i + 8, j + 6) < 2) g = 1.4;
      if (g < 0.02) { if (pu || edge < 3) { E.fillStyle = '#040302'; E.fillRect(cx + i, 106 + j, 1, 1); } continue; } E.fillStyle = g > 1.2 ? '#f4efc9' : g > 0.75 ? '#b9a94a' : g > 0.45 ? '#7d6f2a' : g > 0.2 ? '#4a3f18' : '#241d0c'; E.fillRect(cx + i, 106 + j, 1, 1); } } } } D.veil = clamp((d - 4.5) / 0.12, 0, 1);
  }
  if (D.cause === 'caller') { if (d > 2.6 && d < 2.8) D.black = 1; else D.black = 0; if (d >= 2.8) { D.big = 1; D.void = 1; D.low = 0.4; A.clearRect(0, 0, W, H); N.clearRect(0, 0, W, H); const k = clamp((d - 3) / 1.3, 0, 1); put('callerbig', clamp((d - 3) * 4, 0, 4), 192, 222 - SPR.callerbig.foot - k * 8); } D.veil = D.black ? 1 : clamp((d - 4.5) / 0.4, 0, 1); }
  if (D.cause === 'hatch') {                      // you are pulled down to it: the hole gets nearer, then black, then what it was
    if (d < 1.9) { D.zoom = 1 + ease(clamp((d - 0.4) / 1.5, 0, 1)) * 1.6; D.at = [0.23, 0.33]; D.low = lerp(0.9, 0.12, clamp(d / 1.8, 0, 1)); D.veil = clamp((d - 1.6) / 0.25, 0, 1); }
    else { D.zoom = 1; D.at = null; D.big = 1; D.void = 1; D.low = 0.4; A.clearRect(0, 0, W, H); N.clearRect(0, 0, W, H); const k = clamp((d - 2.1) / 1.6, 0, 1); put('underface', k * 5, 192 + Math.sin(d * 31) * 1.5, 215 + k * 2); D.veil = d < 2.1 ? 1 : clamp((d - 3.9) / 0.12, 0, 1); }
  }
  if (D.cause === 'big') { shake = Math.max(shake, 0.5); D.low = lerp(1, 0.8, clamp(d / 3, 0, 1)); if (d > 0.55) big.holes.death = 1; torn(); if (d > 2.2) S.lit = false; const k = clamp((d - 0.8) / 1.7, 0, 1); bigHand(d < 2.6 ? clamp(k * 3, 0, 3) : 5, 196, lerp(10, 176, ease(k))); if (Math.random() < 0.5) dust.push({ x: 120 + Math.random() * 150, y: 40, v: 60 + Math.random() * 60, a: 1.4 }); D.veil = clamp((d - 3.3) / 0.25, 0, 1); }
  if (D.cause === 'moon') { D.low = lerp(1, 0.25, clamp((d - 1.4) / 1.2, 0, 1)); if (d > 2.75) { D.big = 1; D.void = 1; D.low = 0.55; A.clearRect(0, 0, W, H); N.clearRect(0, 0, W, H); const k = clamp((d - 3.5) / 0.8, 0, 1), j = d > 3.5 ? Math.sin(d * 57) * 1.6 : 0; const lone = S.over.why === 'moonBolt'; if (lone) for (const G2 of [A, N]) { G2.save(); G2.beginPath(); G2.ellipse(191, 92, 43, 54, 0, 0, 7); G2.moveTo(150, 124); G2.lineTo(232, 124); G2.lineTo(256, 148); G2.lineTo(266, 216); G2.lineTo(116, 216); G2.lineTo(126, 148); G2.fill(); G2.clip(); G2.clearRect(0, 0, W, H); } put('mooncrowd', d < 3.5 ? 0 : 1 + k * 4.4, 192 + j, 216 - SPR.mooncrowd.foot + 9 - Math.min(9, (d - 2.9) * 5), {}); if (lone) for (const G2 of [A, N]) G2.restore(); D.tint = [1.25, 0.72, 0.62]; } D.veil = d > 2.6 && d < 2.9 ? 1 : clamp((d - 4.75) / 0.12, 0, 1); }
  if (D.cause === 'pile') drawPile(D, d);
  if (D.cause === 'froze') { const k = clamp(d / 5, 0, 1); D.zoom = 1 + ease(clamp((d - 1.6) / 3, 0, 1)) * 0.9; D.at = [-0.09, 0.24]; S.fuel = Math.max(0.5, S.fuel - d * 0.4); if (d > 1.8) S.lit = false; D.low = 1 - k * 0.45; D.tint = [1 - k * 0.6, 1 - k * 0.35, 1]; D.veil = clamp((d - 4.8) / 1, 0, 1); }
  if (D.cause === 'starve') { const k = clamp(d / 4.4, 0, 1); D.zoom = 1 + k * 0.5; D.veil = ease(k); D.tint = [1 - k * 0.4, 1 - k * 0.5, 1 - k * 0.5]; }
}
function die(e) { if (e.cause === 'moon') { scene = 'in'; if (S.out) S.out = null; doorTo = 1; visitor = null; const f = S.over.why === 'falseDawn'; snd.play('creak', { vol: 1, pan: 0.5, rate: 0.7 }); snd.play('dooropen', { vol: 0.8, pan: 0.5 }); snd.wind(0); setTimeout(() => snd.play('whisper', { vol: 1.1 }), 700); setTimeout(() => { snd.play('crack', { vol: 1.1 }); snd.play('crack', { vol: 0.9, rate: 0.7 }); snd.play('monster', { vol: 1.2, rate: 0.75 }); snd.scare(); }, 3480); if (f) setTimeout(() => snd.sub(), 1500); } if (e.cause === 'pile') { snd.play('monster', { rate: 1.5, vol: 0.9 }); for (let i = 0; i < 9; i++) setTimeout(() => snd.play('goblin', { vol: 0.9, rate: 0.8 + Math.random() * 0.6, pan: Math.random() * 1.6 - 0.8 }), i * 260); setTimeout(() => snd.play('collapse', { vol: 0.8 }), 1500); }
  death = { cause: e.cause, t: 0, veil: 0 }; closeDialog(); held = null; msg.q = []; $('say').textContent = '';
  if (e.cause === 'froze') { snd.play('gasp', { vol: 0.9 }); if (S.out && S.out.lost) { cam.o = { ...S.out }; } else { if (S.out) S.out = null; scene = 'in'; } } if (S.over.why === 'gale') death.t = 0.5;
  if (e.cause === 'mimic' || e.cause === 'caller') { doorTo = 1; visitor = null; snd.play('slam'); } if (e.cause === 'big' && S.over.why === 'bigOut') { cam.o = { ...S.out }; death.out = 1; } if (e.cause === 'hatch' || (e.cause === 'big' && !death.out)) scene = 'in'; if (e.cause === 'hatch' || e.cause === 'big') { snd.play('monster', { rate: 0.6 }); snd.play(e.cause === 'big' ? 'collapse' : 'gurgle', { vol: 1.2 }); } if (e.cause === 'caller') snd.play('gurgle', { vol: 1.3 }); if (e.cause === 'starve') snd.play('stomach', { vol: 1 }); if (e.cause === 'woods') { cam.o = { ...S.out }; snd.play('monster', { vol: 1.2 }); snd.scare(); } if (e.cause === 'her') snd.play('scream'); if (e.cause === 'dark') snd.play('whisper', { vol: 1 }); snd.hush(true);
}

/* ------------------------------------------------------------- bars: a stomach, a pile, a shelf */
const STOM = ['..XX...........', '..XX...........', '...XX....XXXX..', '...XXX.XXXXXXX.', '....XXXXXXXXXXX', '....XXXXXXXXXXX', '.....XXXXXXXXXX', 'XX...XXXXXXXXX.', 'XXXXXXXXXXXXX..', '.XXXXXXXXXXX...', '...XXXXXXX.....'];
const HAND = ['...X.X......', '.X.X.X.X....', '.X.X.X.X....', '.X.X.X.X....', '.XXXXXXX..X.', '.XXXXXXX.XX.', '.XXXXXXXXXX.', '.XXXXXXXXX..', '..XXXXXXX...', '...XXXXX....', '...XXXXX....'];
let HUDW = 0; const DIG = { 0: '757', 1: '262', 2: '', 3: '' }; const FONT = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001010010010', '111101111101111', '111101111001111'];
function num(n, x, y, c) { HU.fillStyle = c; for (const ch of String(n)) { const f = FONT[+ch]; for (let i = 0; i < 15; i++) if (f[i] === '1') HU.fillRect(x + (i % 3), y + Math.floor(i / 3), 1, 1); x += 4; } return x; }
function drawHud() {
  HU.clearRect(0, 0, W, H); if (S && scene !== 'title' && S.gale) { const D = death, k = D && D.cause === 'froze' && S.over.why === 'froze' ? 0.75 + D.t * 0.1 : D && S.over.why === 'lost' ? 0.3 + D.t * 0.11 : D ? 0 : chill(); if (k > 0.02) frost(k); }
  if (!S || death || scene === 'title' || scene === 'end') { flush(); return; }
  HU.fillStyle = 'rgba(6,4,5,.62)'; if (HUDW) HU.fillRect(28, 3, HUDW - 27, 18);
  const b = S.belly, full = b / R.STOMACH, hungry = b < 1.2, X = 7, Y = 6, pulse = hungry && Math.sin(t * 7) > 0; HU.fillStyle = 'rgba(6,4,5,.62)'; HU.fillRect(3, 3, 23, 18);
  STOM.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === 'X') { const lv = (STOM.length - 1 - j) / (STOM.length - 1); HU.fillStyle = lv <= full * 1.02 && b > 0.05 ? (b > R.STOMACH ? '#e08a5a' : hungry ? '#c23a26' : '#b0563c') : pulse ? '#5a1a16' : '#2f2023'; HU.fillRect(X + i, Y + j, 1, 1); if (!STOM[j - 1] || STOM[j - 1][i] !== 'X') { HU.fillStyle = pulse ? '#ff7a5a' : '#d8a48a'; HU.fillRect(X + i, Y + j - 1, 1, 1); } } });
  let x = 31; const item = (n, i, v, c = '#e9d9b8', dy = 0) => { const s = SPR[n]; HU.drawImage(s.a, i * s.w, 0, s.w, s.h, x, 11 - (s.h >> 1) + dy, s.w, s.h); x = num(v, x + s.w + 2, 9, c) + 6; };
  item('logend', 1, S.wood, S.wood >= R.PILE ? '#ffc04a' : '#e9d9b8'); if (S.shed !== null || S.porch) { x -= 3; HU.fillStyle = '#7d8aa6'; HU.fillRect(x, 11, 3, 1); HU.fillRect(x + 1, 10, 1, 3); x = num(S.shed ?? S.porch, x + 5, 9, '#9fb0d0') + 6; }
  if (R.has(S, 'storm')) { const w = S.warm / 100, bad = S.warm < 30 && Math.sin(t * 7) > 0; HAND.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === 'X') { const lv = (HAND.length - j) / HAND.length; HU.fillStyle = bad ? '#cfe2ff' : lv <= w ? (S.warm > 45 ? '#e08a4a' : '#b8705a') : '#5f82b8'; HU.fillRect(x + i, 5 + j, 1, 1); } }); x += 15; if (S.ice) { item('logice', 1, S.ice, '#b8cdea'); } }
  if (S.cooked.length) item('cooked', 0, S.cooked.length); if (S.raw.length) item('raw', 0, S.raw.length, '#e8a090'); if (S.blood) item('jar', 0, S.blood, '#ff8a78');
  HUDW = x - 2;
  if (!S.out && S.t < 26 && S.night === 1) if (S.t < 13) tag('stomach', 3, 24); else tag('logs', 31, 24);
  if (S.out && !death && cam && cam.sift) { const k = cam.sift.t, x0 = 192 + cam.sift.side * 118; for (let i = 0; i < 34; i++) { const y0 = 30 + (k * 95 * (0.7 + (i % 7) * 0.09)) - (i % 9) * 5; if (y0 > 30 && y0 < 168) { HU.fillStyle = i % 3 ? '#8fa0c4' : '#c4d0e8'; HU.fillRect(Math.round(x0 + Math.sin(i * 5.1) * 9 + Math.sin(k * 3 + i) * 2), Math.round(y0), i % 4 ? 1 : 2, 1); } } }
  if (S.out && !death) { const o = S.out; const h = R.heat(S), g = S.lit ? 0.25 + 0.75 * clamp(h * 1.4, 0, 1) : 0; HU.fillStyle = '#120c0c'; HU.fillRect(52, 24, 15, 13); HU.fillStyle = `rgb(${Math.round(30 + 225 * g)},${Math.round(22 + 140 * g)},${Math.round(24 + 40 * g)})`; for (const [a, b] of [[54, 26], [60, 26], [54, 31], [60, 31]]) HU.fillRect(a, b, 5, 4); if (S.lit && h < 0.12 && Math.sin(t * 8) > 0) { HU.fillStyle = '#ff5a2c'; HU.fillRect(52, 37, 15, 1); } HU.fillStyle = 'rgba(6,4,5,.62)'; HU.fillRect(3, 24, 46, 12); for (let i = 0; i < R.LOAD; i++) { HU.fillStyle = i < o.load ? '#c79a63' : '#33282a'; HU.fillRect(6 + i * 4, 28, 3, 4); } if (o.doing && o.doing !== 'back') { HU.fillStyle = '#ffc04a'; HU.fillRect(192 - 20, 178, Math.round(40 * o.p), 2); } }
  flush();
}
function flush() { const g = $('hud').getContext('2d'); g.clearRect(0, 0, W, H); g.drawImage(hud, 0, 0); }

/* ------------------------------------------------------------- words */
const wordless = () => S && S.ch === 'noWords' && S.phase === 'night' && !death;
const now = (s, d = 3) => { if (wordless()) return; msg.q = [[s, d]]; msg.t = 0; };
const say = (s, d = 3.6) => { if (wordless()) return; msg.q.push([s, d]); if (msg.q.length > 2) msg.q.shift(); if (msg.q.length > 1) msg.t = Math.min(msg.t, 0.9); };
const LINES = {
  light: 'the kindling takes. the room comes back.', fireOut: 'the fire is out. there are still embers.', herNear: 'something is standing at the window.', glass: '', herReach: 'she has her arms through.', herBurned: 'she lets go. the smell stays.', herTears: 'she pulls, and the boards come away like bread.', herGone: 'the window is empty again.', fireLow: 'the fire is almost gone.', itHush: 'the wind has stopped.', itGoes: 'the wind comes back.',
  hatchCreak: 'the boards of the hatch creak.', hatchLift: 'the hatch is lifting.', slammed: 'you stamp it shut on its fingers.', hatchStill: 'you look again. the hatch is shut. it never moved.', smothered: '', bigSteps: 'far off, something heavy puts its foot down.', bigHere: 'it is over the house.',  bigLoses: 'it has lost you.', bigGoes: 'the footsteps go on, away.',
  latchLifts: 'the latch is lifting, very slowly.', latched: 'you hold it down until the little fingers let go.', gobStare: 'they are not stealing. they are all looking at you.', gobBreak: 'the last one looks away.', barred: 'they are between you and the door.', soot: 'soot is coming down the chimney.', gobBurned: 'something comes down into the flames, and goes straight back up.', 
  strain: 'the door is straining on its hinges.', blownOpen: 'the door blows in.', someone: 'there is somebody out there in it.', cold: 'you cannot feel your feet.', numb: 'your hands have stopped. get warm.', lost: 'you turn round, and there is nothing to turn round to.', lull: 'the wind draws breath.', gust: 'it comes down again.',
  boltSlides: 'the bolt is sliding. nobody is touching it.', bolted: 'you push it home.', moonPast: 'the red goes thin. one by one, they turn and walk back into the trees.', dawnOut: 'the light goes out. all of it, at once. it is still night.', falseDawn: 'light, under the door. somebody says: "It\'s morning. You did it. Come and see."',
  empty: 'your stomach is empty. eat something soon.', retch: 'the raw meat comes back up.', eatRaw: 'it is cold and slick. you keep it down for now.', strangerDies: 'she has stopped moving.', fedStranger: 'she eats with her back to you.', dawn: 'light.',
};
const WHITE = [, 'the wind is getting up.', 'your tracks are filling in behind you.', 'the cabin is only a glow now.', 'you can hardly see the glow. go back.'];
const GOBIN = { behind: 'they come in round your ankles.', waiting: 'the door is open. they are already inside.', latch: 'the latch goes up, and they pour through.', chimney: 'it drops out of the chimney and shakes itself.', legs: 'something small runs in past the door.', slip: 'you get it down, but not before one is through.', opened: 'it lifts the latch for a friend.' }, LOOT = (l) => (l.k === 'meat' ? (l.n > 1 ? 'two strips of meat' : 'a strip of meat') : l.k === 'wood' ? `${l.n} logs` : 'a jar of blood');
const URGENT = new Set(['boltSlides', 'bolted', 'falseDawn', 'dawnOut', 'moonPast', 'latchLifts', 'gobStare', 'barred', 'strain', 'blownOpen', 'someone', 'numb', 'lost', 'lull', 'gust', 'hatchCreak', 'hatchLift', 'slammed', 'bigHere', 'bigTurns', 'bigLoses', 'bigSteps', 'fireOut', 'fireLow', 'herNear', 'herReach', 'herBurned', 'herTears', 'itHush', 'empty']);
const KNOCK = { stranger: 'a soft knock. "Please. I saw your light."', woodcutter: 'three heavy knocks. "Woodcutter. Cold night to be out in."', trader: 'two knocks, evenly spaced. "I have things you need."' };
const MOONSAY = { woodcutter: 'three heavy knocks. "Woodcutter. It is bad out here. It is right behind me."', inside: 'her voice, on the other side of the door. "Please. That is not me in there with you."', trader: 'two knocks, evenly spaced. "I have the things you need. I have your things."', you: 'it is your own voice, out of breath. "Open it. Quick. Open it."', child: 'a small knock, low down. "I can see the fire through the crack."', inside2: 'her voice, close to the wood. "Look at its hands. Go on. Look at its hands."' };
const ASK = ['"Is there any of that left?"', '"I wouldn\'t ask. I would not ask if I could wait."', '"Please. I can hear myself going."'];
let hinted = 0; function watchFire() { if (R.has(S, 'caller') && S.stranger.state === 'in' && hinted++ < 3) setTimeout(() => !death && say(['she does not look up. she looks at the fire.', 'she leans to see which way it burns.', 'her eyes go to the fire again.'][hinted - 1], 3.4), 900); }
function events() {
  for (const e of S.ev.splice(0)) {
    if (LINES[e.type]) (URGENT.has(e.type) ? now : say)(LINES[e.type]);
    switch (e.type) {
      case 'light': case 'stoke': if (e.type === 'light' && msg.t > 1) msg.t = 0.2; if (e.iced) { snd.play('hiss', { vol: 0.6 }); say('there is ice in it. it hisses, and hardly burns.'); } snd.play('logdrop', { vol: 0.7, pan: 0.05 }); flash = 1; break;
      case 'eat': snd.play('bite'); break; case 'eatRaw': snd.play('bite'); break; case 'retch': snd.old('retch'); break; case 'cook': snd.play('sizzle'); break;
      case 'built': snd.play('knock', { vol: 0.8 }); setTimeout(() => snd.play('knock', { vol: 0.9 }), 260); setTimeout(() => snd.play('knock'), 560); say({ boards: 'three boards across the window.', trap: 'a trap, out past the porch.', shed: 'a woodshed against the wall. what will not fit inside goes there.', lantern: 'you hang the lantern by the door. it burns red.' }[e.what]); break;
      case 'leave': odd.wipe(); cam = { z: 0.4, x: 0, yaw: 0, pitch: 0, walk: 0, foot: 0, steps: [], wind: 1, time: t, fade: 1, eye: 0, back: false }; scene = 'out'; snd.door(); snd.outside(true); break;
      case 'home': odd.wipe(); scene = 'in'; snd.outside(false); snd.play('latch', { vol: 1, pan: 0.5 }); snd.play('logdrop', { vol: e.inside ? 0.7 : 0 }); { const g = []; if (e.inside) g.push(`${e.inside} logs on the pile`); if (e.stored) g.push(`${e.stored} ${S.shed !== null ? 'in the shed' : 'on the porch'}`); if (e.strips) g.push(`${e.strips} strip${e.strips > 1 ? 's' : ''} from the traps`); if (e.blood) g.push('a jar of blood'); say(e.found ? 'your hand finds a wall. then a door. you were walking past it.' : e.chased ? 'you get the door shut. it stands outside for a while.' : g.length ? g.join(', ') + '.' : 'you come back with nothing.'); } break;
      case 'itNear': cam.sift = { side: e.side, t: 0 }; snd.play('sift', { vol: 1.3, pan: e.side * 0.85 }); snd.play('snap', { vol: 0.45, pan: e.side * 0.85, lowpass: 2600 }); break; case 'itHush': snd.wind(0); break; case 'itWatches': snd.sub(); break; case 'itGoes': snd.wind(1); snd.play('treecreak', { vol: 0.6, pan: S.out ? S.out.side * 0.7 : 0, rate: 0.8 }); break;
      case 'itComes': snd.wind(1); snd.play('treecreak', { vol: 1.4, rate: 1.25 }); snd.play('monster', { vol: 0.9 }); snd.chase(); shake = 1; break; case 'drop': snd.play('logdrop', { vol: 1.2 }); snd.play('thump'); break; case 'gathered': snd.play('logdrop', { vol: 0.9 }); snd.play('snap', { vol: 0.35 }); break;
      case 'tail': { if (e.bold) { snd.play('snowrun', { vol: 0.4, rate: 1.4, pan: Math.random() - 0.5 }); break; } const p = Math.random() * 1.8 - 0.9; if (e.n === 1 || e.n === 3 || e.n === 5) { snd.play('goblin', { vol: 0.35 + e.n * 0.08, pan: p, rate: 1.15 }); now(e.n === 1 ? 'something behind you laughs. stand still, and you will turn round.' : e.n === 3 ? 'there are more of them now.' : 'they have stopped bothering to be quiet.', 3); } else snd.play('snowrun', { vol: 0.35, pan: p, rate: 1.5 }); } break;
      case 'tailRuns': if (cam) cam.pack = 0.5; snd.play('snowrun', { vol: 0.6, rate: 1.5, pan: Math.random() - 0.5 }); snd.play('goblin', { vol: 0.3, rate: 1.4 }); if (!e.left) now('you turn round, and they scatter.', 2.4); break; case 'crossed': if (cam) cam.crossing = 1; break;
      case 'latchLifts': snd.play('handle', { vol: 0.9, pan: 0.6, rate: 1.2 }); break; case 'latched': snd.play('latch', { pan: 0.6, vol: 0.8 }); snd.play('goblin', { vol: 0.4, pan: 0.6, lowpass: 1600 }); break;
      case 'gobIn': now(GOBIN[e.how], 3); snd.play('goblin', { vol: 0.9, pan: e.how === 'chimney' ? 0 : 0.5 }); if (e.how === 'chimney') snd.play('thump', { vol: 0.7 }); else if (e.how !== 'legs') { doorTo = 1; setTimeout(() => { if (!death && !visitor) { doorTo = 0; snd.play('slam', { vol: 0.5, pan: 0.5 }); } }, 500 + e.n * 240); } break;
      case 'gobGrabs': snd.play('goblin', { vol: 0.8, rate: 1.2 }); doorTo = 1; setTimeout(() => { if (!death && !visitor) doorTo = 0; }, 1900); say(`it has ${LOOT(e)}.`, 2); break; case 'gobGone': say(`it is away into the trees with ${LOOT(e)}.`, 2.6); break;
      case 'swung': flash = 1; shake = 0.4; snd.play(e.lit ? 'hiss' : 'thump', { vol: 0.9 }); snd.play('goblin', { vol: 1, rate: 1.35 }); doorTo = 1; setTimeout(() => { if (!death && !visitor) { doorTo = 0; snd.play('slam', { vol: 0.5, pan: 0.5 }); } }, 1100); now(e.lit ? 'you swing a burning log, and they scream.' : 'you kick one out into the snow.', 2); break;
      case 'gobStare': snd.wind(0); snd.sub(); break; case 'gobBreak': snd.wind(1); break; case 'gobBurned': snd.play('goblin', { vol: 1.1, rate: 1.5 }); snd.play('hiss'); flash = 1; break; case 'soot': snd.play('sift', { vol: 0.9 }); break;
      case 'white': now(WHITE[e.n], 3.4); snd.play('howl', { vol: 0.25 + e.n * 0.16, pan: Math.random() - 0.5 }); break; case 'lost': snd.play('howl', { vol: 1 }); break;
      case 'strain': snd.play('creak', { vol: 1, pan: 0.6, rate: 0.9 }); setTimeout(() => S.gale.phase === 'strain' && snd.play('handle', { vol: 1, pan: 0.6 }), 1300); setTimeout(() => S.gale.phase === 'strain' && snd.play('thump', { vol: 0.9, pan: 0.6 }), 2600); break; case 'blownOpen': doorTo = 1; doorK = 0.6; shake = 1; snd.play('slam', { vol: 1.2, pan: 0.5 }); snd.play('howl', { vol: 0.8 }); break;
      case 'braced': doorTo = 0; shake = 0.4; snd.play('slam', { vol: e.late ? 1 : 0.6, pan: 0.5 }); say(e.late ? 'you get it shut. something leans on the other side, once.' : 'you hold it until the gust goes by.'); break; case 'cold': snd.play('gasp', { vol: 0.5 }); break;
      case 'stepsToDoor': watchFire(); snd.old('footsteps', 5); now('footsteps. someone is crunching up through the snow to your door.', 2.6); break; case 'moonSoon': now(e.out ? 'the moon is coming up red behind the trees. get in, and then open nothing.' : S.stranger.state === 'in' ? 'she speaks to the fire. "When it is full, do not open. Not to anyone. Not to me."' : 'scratched into the door, low down: NOTHING OPENS UNDER THE FULL MOON.', 8); snd.play('treecreak', { vol: 0.7, rate: 0.7 }); break;
      case 'moonOver': now('the moon is full. nothing opens now. not for anyone.', 6); snd.wind(0); setTimeout(() => { if (!death) snd.wind(0.6); }, 6000); snd.sub(); if (['trader', 'cutter'].includes(visitor)) { closeDialog(); visitor = null; doorTo = 0; } break;
      case 'moonPast': snd.wind(1); break; case 'boltSlides': snd.play('latch', { vol: 1, pan: 0.5, rate: 0.55 }); snd.play('creak', { vol: 0.8, pan: 0.5, rate: 1.2 }); shake = 0.15; break; case 'bolted': snd.play('slam', { vol: 0.6, pan: 0.5, rate: 1.3 }); snd.play('latch', { vol: 1, pan: 0.5 }); shake = 0.3; break;
      case 'falseDawn': snd.play('knock', { vol: 0.5, pan: 0.5 }); break; case 'dawnOut': snd.wind(0); snd.sub(); setTimeout(() => { if (!death) snd.wind(1); }, 3500); break;
      case 'knock': if (MOONSAY[e.as] && S.knock && S.knock.who === 'moon') { if (e.as.startsWith('inside')) { hearK = 9; snd.play('scratch', { vol: 0.6, pan: 0.5 }); } if (e.as === 'you') snd.play('closebreath', { vol: 0.9, pan: 0.5 }); else snd.old('knock', e.as === 'trader' ? 2 : 3, e.as === 'woodcutter'); now(MOONSAY[e.as], 8); S.feet = 2; break; } snd.old('knock', e.as === 'trader' ? 2 : 3, e.as === 'woodcutter'); now(KNOCK[e.as], 9); S.feet = e.feet; break;
      case 'knockOver': if (e.who === 'moon') { if (S.moon.said === 2) say(['it stays where it is. you can hear it not breathing.', 'it does not walk away.', 'another one comes and stands beside it.', 'it laughs once, in the same voice.'][S.moon.n % 4]); break; } say(e.refused ? 'the knocking stops.' : 'whoever it was has gone.'); break;
      case 'doorOpens': doorTo = 1; snd.door(); if (e.who === 'stranger') { visitor = null; walkIn = { t: -0.4 }; setTimeout(() => { doorTo = 0; snd.play('slam', { vol: 0.5 }); }, 2100); say('she comes in without looking at you, and sits by the fire.'); } else if (!['mimic', 'caller', 'moon'].includes(e.who)) { visitor = e.who === 'trader' ? 'trader' : 'cutter'; setTimeout(openDialog, 500); } break;
      case 'traded': closeDialog(); setTimeout(() => { doorTo = 0; visitor = null; snd.play('slam', { vol: 0.5 }); }, 350); break;
      case 'herNear': watchFire(); her.t = 0; snd.play('tapping', { vol: 0.8, pan: -0.6 }); setTimeout(() => snd.play('scratch', { vol: 0.6 }), 900); break; case 'glass': snd.play('shatter'); break; case 'herReach': snd.play('scream', { vol: 0.45, lowpass: 2600 }); shake = 0.4; break; case 'herBurned': snd.play('hiss'); snd.play('scream', { vol: 0.8 }); flash = 1; break; case 'herTears': snd.play('crack'); setTimeout(() => snd.play('crack'), 600); setTimeout(() => snd.play('crack'), 1300); shake = 0.8; break; case 'herTakes': say('she takes an armful of your wood back out with her.'); snd.play('logdrop', { vol: 1, pan: -0.5 }); break;
      case 'strangerAsks': say(ASK[e.n - 1], 6); break; case 'spoiled': say(e.n > 1 ? `${e.n} strips have turned.` : 'a strip of meat has turned.'); break; case 'cookDone': say('the meat is done.'); break;  case 'empty': snd.play('stomach'); break;
      case 'hatchCreak': watchFire(); snd.play('creak', { vol: 1, pan: 0.4 }); break; case 'hatchLift': snd.play('creak', { vol: 1.1, pan: 0.4, rate: 0.8 }); break; case 'slammed': snd.play('slam', { pan: 0.4 }); shake = 0.6; break;
      case 'herWhileOut': now('behind you, from the house: glass, and then nothing.', 4); snd.play('shatter', { vol: 0.35, lowpass: 1400 }); break;
      case 'aftermath': now(e.boards ? 'the boards are off the window. they were pulled from outside.' : e.n ? `wet handprints, all the way to the woodpile. ${e.n} logs are gone.` : e.meat ? 'wet handprints on the wall, up to where the meat was.' : 'wet handprints, all over the bed. there was nothing she wanted.', 5); snd.play('closebreath', { vol: 0.4 }); break;
      case 'stamped': now(e.left > 1 ? 'it shoves back. there is a lot of it.' : 'it is still pushing.', 1.6); snd.play('slam', { vol: 0.9, pan: 0.4, rate: 1.1 }); shake = 0.7; break; case 'hatchPeeked': now('the fingers feel along the edge, count the boards, and go back down.', 4.5); snd.play('scratch', { vol: 0.5, pan: 0.4 }); break;
      case 'hatchTook': say(`grey arms come up and take ${e.n} strip${e.n > 1 ? 's' : ''} down with them.`); snd.play('gurgle', { pan: 0.4 }); break; case 'hatchTookHer': now('it has her by the ankle. she looks at you the whole way.', 5); for (let i = 0; i < 4; i++) setTimeout(() => snd.play('scratch', { vol: 0.8, pan: 0.1 + i * 0.1 }), 300 + i * 520); dip = 1; snd.play('gurgle', { pan: 0.4, vol: 1.2 }); break;
      case 'fooled': S.fooled = 1; now([, 'there was nothing there. outside, something heard you answer.', 'nothing there. it is much closer now.', ''][e.near] || '', 5); if (e.what === 'door') { doorTo = 1; snd.door(); setTimeout(() => { if (!death) { doorTo = 0; snd.play('slam', { vol: 0.6 }); } }, 2600); if (e.near === 1) now('there is nobody there. only fog, and no tracks in the snow.', 5); } snd.play('gurgle', { vol: 0.5 + e.near * 0.3, pan: -0.5, wet: 0.6 }); snd.play('slam', { vol: e.what === 'hatch' ? 0.8 : 0 }); break;
      case 'smothered': snd.play('hiss', { vol: 0.8 }); break; case 'bigSteps': big.thud = 0; break; case 'bigHere': big.t = 0; if (S.out) now('it is standing over you.', 6); snd.wind(0); snd.play('roofgroan', { vol: 1 }); setTimeout(() => snd.play('bigbreath', { vol: 1.2, rate: 0.55, lowpass: 1100, pan: -0.5 }), 1800); setTimeout(() => S.big && S.big.phase === 'here' && snd.play('bigbreath', { vol: 1.1, rate: 0.5, lowpass: 900, pan: 0.2 }), 9000); break; case 'bigTurns': now(S.out ? 'it has seen you move.' : 'it has seen the light.', 3.4); snd.play('monster', { rate: 0.42, vol: 1.1, lowpass: 900 }); break; case 'bigGoes': snd.wind(1); break;
      case 'bigTakes': big.what = e.what; now(e.what === 'shed' ? `the wall groans. it has torn the shed open and eaten ${e.n} logs.` : `a hand comes through the roof and takes the pile. ${e.n} logs.`, 5); shake = 1.6; snd.play('collapse', { vol: 1.3 }); snd.play('monster', { rate: 0.5, vol: 1.2 }); setTimeout(() => snd.play('crack'), 500); break;
      case 'omen': omen = { kind: e.kind, t: 0 }; ({ handle: () => snd.play('handle', { vol: 0.8, pan: 0.6 }), roof: () => { for (let i = 0; i < 4; i++) setTimeout(() => snd.play('thump', { vol: 0.4, pan: -0.5 + i * 0.3, lowpass: 500 }), i * 620); }, dip: () => { dip = 1; }, hush: () => { snd.wind(0); setTimeout(() => snd.wind(1), 3200); }, breath: () => snd.play('closebreath', { vol: 0.5, lowpass: 1400, pan: -0.7 }), passes: () => {} })[e.kind](); break;
      case 'did': now(DID[e.what](e), 9); if (e.what === 'cut') snd.play('logdrop', { vol: 0.8 }); if (e.what === 'mend') { big.holes = {}; for (let i = 0; i < 4; i++) setTimeout(() => snd.play('knock', { vol: 0.7 }), i * 330); } break;
      case 'death': die(e); break; case 'dawn': scene = 'in'; doorTo = 0; visitor = null; closeDialog(); snd.outside(false); if (S.stranger.state === 'in') say('she watches the window until the light reaches her.', 5); dawnWait = 5.5; break;
    }
  }
}

/* ------------------------------------------------------------- buttons */
const B = {
  stoke: [() => (S.lit ? 'feed the fire' : 'light the fire'), () => S.wood > 0 && S.fuel <= 88], eat: [() => (S.cooked.length || !S.raw.length ? 'eat' : 'eat it raw'), () => R.food(S) > 0 && S.belly < R.STUFFED - 0.5], cook: [() => 'cook', () => S.raw.length > 0 && !S.cooking && R.stage(S) >= 2],
  leave: [() => 'go out', () => !S.dialog && !R.busyIn(S)], fetch: [() => (S.shed !== null ? 'to the shed' : 'to the porch'), () => (S.shed || S.porch) > 0 && S.wood < R.PILE && !R.busyIn(S)], smother: [() => 'smother it', () => S.lit && !(S.ash > 0) && S.fuel >= 6], build: [() => 'build', () => true],
};
function actions() {
  const inn = scene === 'in' && S && !death && S.phase === 'night'; $('bar').classList.toggle('off', !inn || !!S.dialog); $('out').classList.toggle('off', !(scene === 'out' && S && S.out && !death)); if (!inn) $('build').classList.add('off');
  if (inn) for (const [k, [name, can]] of Object.entries(B)) { const b = $('b-' + k); if (!b) continue; const n = name(); if (b.firstChild.data !== n) b.firstChild.data = n; b.disabled = !can(); if (k === 'smother') b.classList.toggle('off', !R.has(S, 'big')); if (k === 'fetch') b.classList.toggle('off', !(S.shed || S.porch)); }
  $('say').classList.toggle('high', inn);
  const u = inn && !S.dialog ? (['strain', 'open'].includes(S.gale.phase) ? 'brace' : S.gob.stare > 2 ? 'swing' : S.moon.bolt > 0 ? 'bolt' : S.hatch.phase === 'lift' ? 'slam' : S.her.phase === 'reach' ? 'burn' : S.gob.latch > 0 ? 'latch' : S.gob.in.some((g) => !g.hit) ? 'swing' : S.knock && S.knock.phase === 'waiting' ? 'door' : S.stranger.asked && S.cooked.length ? 'feed' : '') : ''; for (const k of ['burn', 'door', 'feed', 'slam', 'brace', 'latch', 'swing', 'bolt']) $('u-' + k).classList.toggle('off', u !== k);
  if (u === 'brace') { $('u-brace').querySelector('i').style.width = 100 * (S.gale.phase === 'strain' ? S.gale.t / 4.2 : 1 - S.gale.t / R.GALE) + '%'; const n = S.gale.phase === 'strain' ? 'lean on the door' : 'shut the door'; if ($('u-brace').firstChild.data !== n) $('u-brace').firstChild.data = n; }
  if (u === 'bolt') $('u-bolt').querySelector('i').style.width = 100 * S.moon.bolt / R.BOLT + '%'; if (u === 'latch') $('u-latch').querySelector('i').style.width = 100 * S.gob.latch / R.LATCH + '%'; if (u === 'swing') { const n = S.wood && S.lit ? 'swing a burning log' : 'kick one out', b = $('u-swing'); if (b.firstChild.data !== n) b.firstChild.data = n; b.disabled = S.gob.cool > 0; b.querySelector('i').style.width = S.gob.stare ? 100 * (1 - S.gob.stare / R.mobTime(S)) + '%' : '0'; }
  if (u === 'slam') $('u-slam').querySelector('i').style.width = 100 * clamp(S.hatch.t / S.hatch.total, 0, 1) + '%'; if (u === 'burn') $('u-burn').querySelector('i').style.width = 100 * clamp(S.her.t / S.her.total, 0, 1) + '%'; if (u === 'door') $('feet').textContent = S.lantern ? ['', 'one shadow under the door', 'two shadows under the door', 'three shadows under the door'][S.knock.feet] : '';
  if (scene === 'out' && S && S.out && S.out.lost) { for (const [k, n] of [['back', 'turn left'], ['gather', 'walk'], ['deeper', 'turn right']]) { const b = $('o-' + k); if (b.textContent !== n) b.textContent = n; b.disabled = false; b.classList.remove('off', 'hot'); } $('o-drop').classList.toggle('off', !S.out.load); return; }
  if ($('o-deeper').textContent !== 'deeper') $('o-deeper').textContent = 'deeper';
  if (scene === 'out' && S && S.out) { const o = S.out; { const full = o.load >= R.LOAD, n = full ? 'arms full' : !o.depth ? 'no wood here' : !o.spots[o.depth] ? 'picked clean' : 'gather'; if ($('o-gather').textContent !== n) $('o-gather').textContent = n; $('o-gather').disabled = n !== 'gather' || o.kind === 'shed'; } $('o-deeper').disabled = o.depth >= R.DEEPEST || o.kind === 'shed'; $('o-drop').classList.toggle('off', !o.load); const c = o.it === 'coming', w = c ? 'run' : 'go back'; if ($('o-back').textContent !== w) $('o-back').textContent = w; $('o-back').classList.toggle('hot', c); $('o-gather').classList.toggle('off', c || o.kind === 'shed'); $('o-deeper').classList.toggle('off', c || o.kind === 'shed'); $('o-back').classList.toggle('off', o.kind === 'shed' && !c); }
  if (!$('build').classList.contains('off')) for (const b of $('build').querySelectorAll('[data-b]')) b.disabled = !R.canBuild(S, b.dataset.b);
}
function tag(w, x, y) { HU.fillStyle = 'rgba(6,4,5,.7)'; HU.fillRect(x, y, w.length * 4 + 3, 8); HU.fillStyle = '#b89a78'; let q = x + 2; for (const ch of w) { const f = ABC[ch]; for (let i = 0; i < 15; i++) if (f[i] === '1') HU.fillRect(q + (i % 3), y + 1 + Math.floor(i / 3), 1, 1); q += 4; } }
const ABC = { s: '011100010001110', t: '010111010010011', o: '000111101101111', m: '000111111101101', a: '000011101101111', c: '000111100100111', h: '100100111101101', l: '110010010010111', g: '011101111001110' };
const COST = (b) => [b.wood && `${b.wood} logs`, b.blood && `${b.blood} blood`].filter(Boolean).join(', ');
const ABOUT = { boards: 'three planks across the window.', trap: 'catches small things, out past the porch.', shed: 'keeps more wood than the room can.', lantern: 'burns red, and throws its light under the door.' };
function toggleBuild() { const el = $('build'); if (!el.classList.toggle('off')) { el.innerHTML = ''; for (const [k, b] of Object.entries(R.BUILDS)) { if (!b.can(S)) continue; const q = document.createElement('button'); q.dataset.b = k; q.innerHTML = `<b>${b.name}</b><em>${ABOUT[k]}</em><u>${COST(b)}</u>`; q.onclick = () => { if (R.act(S, 'build', k)) el.classList.add('off'); }; el.append(q); } } }
function openDialog() { if (!S.dialog) return; const d = $('talk'); d.innerHTML = ''; const p = document.createElement('p'); p.textContent = S.dialog.who === 'trader' ? 'He opens his coat. Things hang inside it.' : 'He stamps the snow off and waits.'; d.append(p); for (const f of S.dialog.offers) { const b = document.createElement('button'); b.textContent = f.text; b.disabled = !f.can(S); b.onclick = () => R.act(S, 'trade', f.id); d.append(b); } const n = document.createElement('button'); n.textContent = 'nothing tonight'; n.onclick = () => R.act(S, 'trade', null); d.append(n); d.classList.remove('off'); }
function closeDialog() { $('talk').classList.add('off'); }
let sureT = -99;
function press(k) { if (!S || death) return; if (k === 'build') return toggleBuild(); if ((k === 'leave' || k === 'fetch') && scene === 'in' && (R.has(S, 'moon') || S.moon.dawn > 0) && !(t - sureT < 6 && t - sureT > 0.5)) { sureT = t; now(S.moon.dawn > 0 ? 'it is light under the door. it is still dark at the window.' : 'your hand is on the bolt. there is red light all round the door.', 4); return; } R.act(S, k); }
function wire() {
  for (const k of Object.keys(B)) $('b-' + k).onclick = () => press(k);
  $('u-burn').onclick = () => press('burn'); $('u-slam').onclick = () => press('slam'); $('u-latch').onclick = () => press('latch'); $('u-swing').onclick = () => press('swing'); $('u-brace').onclick = () => press('brace'); $('u-bolt').onclick = () => press('bolt'); $('d-open').onclick = () => press('open'); $('d-shut').onclick = () => press('shut'); $('u-feed').onclick = () => press('feed');
  for (const k of ['deeper', 'gather', 'back']) { const b = $('o-' + k); b.onpointerdown = (e) => { e.preventDefault(); held = k; }; for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => { if (held === k) held = null; }); } $('o-drop').onpointerdown = () => press('drop');
  const KEY = { KeyW: 'deeper', ArrowUp: 'deeper', KeyG: 'gather', Space: 'gather', KeyS: 'back', ArrowDown: 'back' }, ONE = { KeyF: 'stoke', KeyE: 'eat', KeyC: 'cook', KeyG: 'leave', KeyR: 'fetch', KeyB: 'build' };
  addEventListener('keydown', (e) => { if (e.repeat || !S) return; if (scene === 'out') { const lostKey = S.out && S.out.lost && { KeyA: 'back', ArrowLeft: 'back', KeyD: 'deeper', ArrowRight: 'deeper', KeyW: 'gather', ArrowUp: 'gather', Space: 'gather' }[e.code]; if (lostKey) { held = lostKey; e.preventDefault(); return; } if (KEY[e.code]) { held = KEY[e.code]; e.preventDefault(); } if (e.code === 'KeyQ') press('drop'); } else if (scene === 'in') { if (e.code === 'Space') { e.preventDefault(); if (['strain', 'open'].includes(S.gale.phase)) press('brace'); else if (S.gob.stare > 2) press('swing'); else if (S.moon.bolt > 0) press('bolt'); else if (S.hatch.phase === 'lift') press('slam'); else if (S.her.phase === 'reach') press('burn'); else if (S.gob.latch > 0) press('latch'); else if (S.gob.in.length) press('swing'); } else if (ONE[e.code]) press(ONE[e.code]); } }); addEventListener('keyup', (e) => { if (S && S.out && S.out.lost ? /^(Key[AWD]|Arrow|Space)/.test(e.code) : KEY[e.code] && held === KEY[e.code]) held = null; }); addEventListener('blur', () => { held = null; });
  addEventListener('pointerdown', () => snd.init(), { passive: true }); addEventListener('keydown', () => snd.init());
  $('t-new').onclick = () => start({ mode: 'seven' }); $('t-three').onclick = () => start({ mode: 'three' }); $('t-winters').onclick = () => show('winters'); $('t-book').onclick = () => show('book'); $('w-go').onclick = () => start({ ...want }); $('t-on').onclick = () => { const k = store(KEEP); if (k) resume(k); }; $('dead-over').onclick = () => start({ mode: S.mode, diff: S.diff, ch: S.ch }); for (const b of document.querySelectorAll('[data-again]')) b.onclick = () => (S.mode && !S.over ? start({ mode: S.mode, diff: S.diff, ch: S.ch }) : again()); for (const b of document.querySelectorAll('[data-night]')) b.onclick = () => start({ night: +b.dataset.night }); for (const b of document.querySelectorAll('[data-title]')) b.onclick = () => show('title');
  $('s-sound').onclick = () => { $('s-sound').textContent = snd.toggle() ? 'sound on' : 'sound off'; }; $('s-music').onclick = () => { $('s-music').textContent = snd.toggleMusic() ? 'music on' : 'music off'; };
  $('view').onclick = (e) => { if (scene === 'end' && end) { end.fast = true; return; } const r = $('view').getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H; if (oddClick(x, y)) return; if (scene !== 'in' || death || !S) return; if (Math.hypot(x - 210, y - 160) < 26) press('stoke'); else if (x > 104 && x < 150 && y > 74 && y < 116) press('burn'); else if (x > 80 && x < 175 && y > 44 && y < 74) press(S.cooked.length ? 'eat' : 'cook'); else if (x > 240 && x < 284 && y > 70 && y < 160) { if (S.moon.bolt > 0) press('bolt'); else if (!S.knock) press('leave'); } };
  document.addEventListener('visibilitychange', () => snd.hidden(document.hidden));
}
let nightNo = 1;
/* ------------------------------------------------------------- the other weapon */
// Switched on at the bottom of the book. Then: when the fire is nearly out and there are eyes in the dark, click on a pair five
// times, quickly. From there on whatever you click, you shoot. The game is marked the moment it is found.
const ODDKEY = 'firelight2.odd'; let odd = null, taps = [], shy = 0;
const darkSpots = () => { const low = S.lit ? clamp((16 - S.fuel) / 16, 0, 1) * 0.5 : clamp(0.4 + S.dark / R.DARK, 0, 1), near = S.lit ? 0 : clamp(S.dark / R.DARK, 0, 1); return low <= 0 || t < shy ? [] : DE.slice(0, Math.ceil(low * DE.length)).map(([x, y]) => [lerp(x, 192 + (x - 192) * 0.72, near), lerp(y, 118 + (y - 118) * 0.8, near)]); };
function oddTargets() {
  const T = [], add = (x, y, r, size, kill) => T.push({ x, y, r, size, kill }), h = S.her;
  if (S.out) { const o = S.out; if (o.it !== 'away' && !o.lost) add(192, 104, 60, 18, () => { o.it = 'away'; o.quiet = 9; snd.wind(1); say('it comes apart, all over the snow.'); }); else if (o.tail) add(192, 130, 70, 9, () => { o.tail--; }); return T; }
  if (['near', 'reach', 'tear', 'take', 'flinch'].includes(h.phase)) add(127, 104, 26, 14, () => { S.her = { phase: 'away', t: 40 }; say('what was at the window is all over the window.'); });
  if (['creak', 'lift', 'feeding'].includes(S.hatch.phase)) add(HX, HY - 14, 24, 13, () => { S.hatch = { phase: 'away', t: 45 }; say('something under the floor stops being something.'); });
  if (S.big && S.big.phase === 'here') add(127, 95, 26, 18, () => { S.big.phase = 'goes'; S.big.t = 5; S.big.seen = 0; shake = 1.4; say('it did not know it had an eye until now.'); });
  for (const g of S.gob.in) { const v = gobV[g.id]; if (v && !g.hit) add(v.x, round(v.x, v.y) - 14, 15, 8, () => { S.gob.in = S.gob.in.filter((q) => q !== g); if (!S.gob.in.length) S.gob.stare = 0; }); }
  if (S.gob.latch > 0) add(258, 126, 24, 8, () => { S.gob.latch = 0; S.gob.t = 45; });
  if (S.dialog) add(261, 118, 24, 13, () => { S.dialog = null; closeDialog(); visitor = null; doorTo = 0; say('nobody will come and trade with you for a while.'); S.knockT = 90; });
  else if (S.moon.bolt > 0) add(261, 118, 26, 12, () => { S.moon.bolt = 0; S.moon.boltT = 25; }); else if (S.knock && S.knock.phase === 'waiting') add(261, 118, 26, 13, () => { const w = S.knock.who; S.knock = null; S.knockT = 60; say(w === 'mimic' ? 'through the door. it had too many legs, and now it has none.' : w === 'moon' || w === 'caller' ? 'through the door. nothing falls down.' : 'through the door. that one was only cold.'); });
  if (S.stranger.state === 'in') add(148, 164, 20, 14, () => { S.stranger.state = 'gone'; S.stranger.asked = 0; S.lostHer = 'taken'; say('she looks more surprised than you are.'); });
  for (const [x, y] of darkSpots()) add(x, y, 9, 6, () => { shy = t + 14; }); return T;
}
function oddClick(x, y) {
  if (!store(ODDKEY) || !S || S.phase !== 'night' || death) return false;
  if (!odd.on) { if (S.out || !darkSpots().some(([a, b]) => Math.hypot(a - x, b - y) < 11)) return false; const n = performance.now(); if (taps.length && n - taps[taps.length - 1] > 1500) taps = []; taps.push(n); if (taps.length >= 5) { taps = []; odd.unlock(); S.odd = 1; now('there is something heavy in your hands. none of this counts any more.', 5); } return true; }
  let best = null, bd = 1e9; if (odd.shown) for (const g of oddTargets()) { const d = Math.hypot(g.x - x, g.y - y); if (d < g.r && d < bd) { bd = d; best = g; } }
  if (!best && odd.inGun(x, y)) { odd.toggle(); return true; } if (!odd.shown) return x > 300 && y > 190 ? (odd.toggle(), true) : false; if (!odd.fire()) return true; shake = Math.max(shake, 0.5);
  if (best) { odd.gib(x, y, best.size); best.kill(); } odd.puff(x, y, best ? 2 : 6); return true;
}
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];
function dusk1() { const she = S.stranger.state === 'in'; return { 1: 'the room is cold and dark. light the fire.', 2: 'the sun goes down. the boards over the cellar are colder than the rest.', 3: she ? 'snow, sideways. she says the shed keeps wood dry. nothing else will.' : 'snow, sideways. a shed would keep the wood dry. nothing else will.', 4: 'the storm has gone. the snow is covered in very small footprints.', 5: she ? 'fog. she has turned from the door, and watches the fire.' : 'fog. there is nothing left to look at but the fire.', 6: 'the fog is gone. nothing is moving out there. nothing at all.', 7: 'the last night. the moon comes up red, and it is not full yet.' }[S.night]; }
function settle() { odd.off(); taps = []; shy = 0; dust = []; blown = []; hinted = 0; gobV = {}; death = null; visitor = walkIn = omen = null; doorK = doorTo = dawnWait = dayWait = shake = dip = falseK = yard = hearK = 0; held = null; cam = null; msg = { q: [], t: 0 }; $('say').textContent = ''; scene = 'in'; for (const c of document.querySelectorAll('.card')) c.classList.add('off'); closeDialog(); $('day').classList.add('off'); buildRoom(true); snd.hush(false); snd.outside(false); snd.wind(1); }
// a whole game is kept at every nightfall, so that a bad night costs you the night
const KEEP = 'firelight2.game', store = book.store;
function keep() { if (S.mode) store(KEEP, { S: { ...S, ev: [] }, holes: big.holes }); }
function again() { const k = S && S.mode && store(KEEP); if (!k) return start({ night: nightNo }); resume(k); S.tries = (S.tries || 0) + 1; S.r = (S.r + 7919 * S.tries) | 0; if (S.forest) for (const d of [1, 2, 3]) S.forest[d] = Math.min(4, S.forest[d] + 1); keep(); }   // the same night, not the same luck, and a bough or two came down
function resume(k) { S = k.S; S.ev = []; big = { t: 0, thud: 0, holes: k.holes || {} }; dawnK = redK = 0; sureT = -99; settle(); say(dusk1(), 6); }
function dawnDay() { if (R.startDay(S)) return dayCard(); if (S.mode) return theEnd(R.ending(S)); show('dawn'); }
/* the ends. all of them are the same shot: up through the smoke hole, and on up, until you can see where you have been */
const END = {
  keeper: { name: 'the keeper', to: 2.1, len: 25, say: ['she is up before you, and has put a log on.', 'you never knew how many others there were.', 'all of them dark, for a very long time.', 'then one of them is not.'] },
  ember: { name: 'the ember', to: 3.0, len: 24, say: ['her place by the fire is empty, and the door is open.', 'the snow has melted where she walked.', 'you let your own fire go out.', 'you will not need it.'] },
  ring: { name: 'the ring', to: 5.2, len: 24, say: ['you never let her in.', 'she was not out there by herself.', 'every night they came as far as the ash, and stood.', 'there are a great many of them, and there is one of you.'] },
  hearth: { name: 'the cold hearth', to: 0.40, len: 27, say: ['nobody else is awake.', 'it is very quiet. it has been quiet all week.', 'you go to the window to see how far the trees go.', 'somebody is looking in.'] },
  round: { name: 'the long way round', to: 4.3, len: 25, say: ['you came home, that night in the snow. you remember a door.', 'your tracks go out from the house.', 'they go all the way round.', 'they come in at the window.'] },
};
let end = null;
function theEnd(k) { odd.off(); end = { k, t: 0, n: 0 }; scene = 'end'; closeDialog(); held = null; msg = { q: [], t: 0 }; snd.outside(true); snd.wind(1); snd.play('dooropen', { vol: 0.5 }); const w = {}; for (const d of S.walks || []) w[d] = (w[d] || 0) + 1; end.walks = [2, 3, 4, 5].map((d) => (w[d] ? STAND[d] : d === 2 && w[1] ? STAND[1] : 0)); }
function drawEnd(dt) {
  const e = end, E1 = END[e.k], T = E1.len; if (!e.done) e.t += dt * (e.fast ? 5 : 1); else e.t += dt * 0.25; const d = e.t, k = clamp((d - 1.2) / (T - (e.k === 'keeper' ? 11 : 5)), 0, 1), z = Math.exp(lerp(Math.log(74), Math.log(E1.to), k * k * (3 - 2 * k) * 0.55 + k * 0.45)), f = { s: z, time: t, near: clamp(1.25 - k * 5, 0, 1), light: 0.85 + 0.15 * noise(t * 3, 2), walks: e.walks, dawn: 0.12, veilk: clamp(1 - d / 1.2, 0, 1), pan: [lerp(0.3, 0, clamp(k * 3, 0, 1)), lerp(0.2, 0, clamp(k * 3, 0, 1))] };
  if (e.k === 'keeper') { f.other = 0.02 + 0.6 * clamp((d - T + 5.6) / 1.4, 0, 1) + 0.38 * clamp((d - T + 1.5) / 5, 0, 1); f.dawn = 0.12 + 0.3 * clamp((d - T + 6) / 6, 0, 1); }
  if (e.k === 'ember') { f.trail = clamp((d - 2) / T, 0, 1) * 0.30; f.light *= clamp(1 - (d - T * 0.52) / 1.4, 0, 1); f.pan = [lerp(0.3, 3, k), lerp(0.2, 17, ease(k))]; }
  if (e.k === 'ring') f.ring = clamp((d - 3) / 4, 0, 1);
  if (e.k === 'round') f.loop = clamp((d - 4.5) / (T - 10), 0, 1);
  if (e.k === 'hearth') { f.globe = clamp((k - 0.5) * 6, 0, 1); f.pan = [lerp(0.3, 74, ease(clamp((k - 0.62) / 0.38, 0, 1))), lerp(0.2, 26, ease(clamp((k - 0.62) / 0.38, 0, 1)))]; f.near *= 1; }
  UP.draw(f); const at = [2, T * 0.32, T * 0.58, T * 0.8]; if (e.n < 4 && d > at[e.n]) { const l = E1.say[e.n++]; now(e.k === 'ember' && e.n === 3 && !S.wentOut ? 'behind her, your own fire goes out by itself.' : l, Math.min(6, T * 0.2)); }
  if (e.k === 'round' && e.n === 4 && !e.tap) { e.tap = 1; snd.play('tapping', { vol: 0.7 }); } if (e.k === 'hearth' && e.n === 4 && !e.tap) { e.tap = 1; snd.play('closebreath', { vol: 0.8 }); } if (e.k === 'ring' && e.n === 3 && !e.tap) { e.tap = 1; snd.play('snowstep', { vol: 0.6 }); }
  if (!e.done && d > T + 1.5) { e.done = true; show('dawn'); }
}
const DID = { cut: (e) => `you walk out in daylight and drag home ${e.n} logs. every day it is a longer walk.`, traps: (e) => `${e.n} strip${e.n > 1 ? 's' : ''} of meat, smoked${e.blood ? ', and a little blood' : ''}. the traps are set again.`, mend: () => 'you board the window, and the worst of the holes.', sit: (e) => SHE[e.next] };
const SHE = { 2: '"There is a room under this one. I have heard it feeling along the boards. If they lift, stamp."', 3: '"Snow tonight. If you cannot see the house, stand and listen for the fire. The window flickers. Nothing else out there does."', 4: '"The little ones will come. Only behind you. Look back before you touch your own door."', 5: '"Tonight something will use sounds that are not its own. Do not listen to it. Watch which way the fire leans."', 6: '"There is one too tall to see. It walks towards light. When the ground shakes, let the fire go down."', 7: '"When the moon is full, nothing opens. I will ask you to open it. Do not."' };
const TASK = { cut: ['cut wood', 'from deep in. tonight you go into the same trees.'], traps: ['see to the traps', 'meat, and two traps set for tonight.'], mend: ['mend the house', 'boards on the window. two logs.'], sit: ['sit with her', 'she knows this place better than you do.'] };
function dayCard() { const d = $('day'); d.classList.remove('off'); d.innerHTML = ''; const n = S.i + 1, p = document.createElement('p'); p.textContent = S.left ? `day ${WORDS[n]}. ${S.cold ? 'there was not enough wood to keep the house warm.' : `the house burned ${S.burnt} logs.`} ${S.left === 2 ? 'time for two things before dark.' : 'time for one more thing.'}` : 'the light is going.'; d.append(p); if (S.left) for (const [k, [name, about]] of Object.entries(TASK)) { if (S.did.includes(k) && k !== 'cut' || !R.DAYS[k].can(S)) continue; const b = document.createElement('button'); b.dataset.d = k; b.innerHTML = `<b>${name}</b><em>${about}</em>`; b.onclick = () => { if (!R.dayAct(S, k)) return; d.classList.add('off'); if (k === 'sit') hearK = 7; dayWait = k === 'sit' ? 6 : 2.6; }; d.append(b); } const b = document.createElement('button'); b.dataset.d = 'dark'; b.className = 'dark'; b.innerHTML = `<b>${S.left ? 'do nothing, and wait for dark' : 'wait for dark'}</b>`; b.onclick = () => { if (!R.nextNight(S)) return; nightNo = S.night; dawnK = Math.min(dawnK, 0.35); settle(); keep(); say(dusk1(), 6); }; d.append(b); }
function start(o = {}) { seed = o.seed ?? ((Math.random() * 1e9) | 0); S = o.mode ? R.newGame({ seed, mode: o.mode, diff: o.diff, ch: o.ch }) : R.kit(R.newGame({ seed, night: o.night || 1 })); if (o.night > 1) { S.lit = true; S.fuel = 60; } big = { t: 0, thud: 0, holes: {} }; nightNo = S.night; dawnK = redK = 0; settle(); keep(); say(dusk1(), 6); }
/* other winters, and the book. neither is mentioned until there is a reason to */
const want = { mode: 'seven', diff: 'hard', ch: null }; let leaf = 'seven';
const el = (tag, txt, cls) => { const n = document.createElement(tag); if (txt !== undefined) n.textContent = txt; if (cls) n.className = cls; return n; };
function choice(box, list, on, pick) { box.innerHTML = ''; for (const [k, name, about, tail] of list) { const b = el('button', undefined, on === k ? 'on' : ''); b.append(el('b', name)); if (about) b.append(el('em', about)); if (tail) b.append(el('u', tail)); b.setAttribute('aria-pressed', on === k); b.onclick = () => pick(k); box.append(b); } }
function winters() {
  choice($('w-mode'), [['seven', 'seven nights'], ['three', 'three nights']], want.mode, (k) => { want.mode = k; winters(); }); choice($('w-diff'), Object.entries(R.DIFFS).map(([k, d]) => [k, d.name]), want.diff, (k) => { want.diff = k; winters(); }); $('w-about').textContent = R.DIFFS[want.diff].about || 'the one you know.';
  const key = book.keyOf(want.mode, want.diff); choice($('w-ch'), [[null, 'with everything', 'nothing missing. it is bad enough.'], ...Object.entries(R.CHALLENGES).map(([k, c]) => { const b = book.bestWith(key, k); return [k, c.name, c.about, b ? `${b.s}` : `x${c.mult}`]; })], want.ch, (k) => { want.ch = k; winters(); });
}
function pages() {
  const tabs = []; for (const m of ['seven', 'three']) for (const d of [...Object.keys(R.DIFFS), 'odd']) { const k = book.keyOf(m, d, d === 'odd'); if (k === m || book.board(k).length) tabs.push([k, `${m}${d === 'normal' ? ' nights' : d === 'odd' ? ', not counted' : ', ' + R.DIFFS[d].name.replace('the ', '').replace('a ', '')}`]); }
  if (!tabs.some(([k]) => k === leaf)) leaf = 'seven'; choice($('b-tabs'), tabs, leaf, (k) => { leaf = k; pages(); }); const l = book.board(leaf), tb = $('b-list'); tb.innerHTML = ''; l.forEach((e, i) => { const tr = el('tr'); tr.append(el('td', `${i + 1}`), el('td', e.n || '...'), el('td', `${e.s}`), el('td', [e.e && END[e.e].name, e.c && R.CHALLENGES[e.c] && R.CHALLENGES[e.c].name].filter(Boolean).join(', '))); tb.append(tr); }); $('b-none').classList.toggle('off', l.length > 0);
  const have = book.marks(), m = $('b-marks'); m.innerHTML = ''; for (const [n, about] of book.MARKS_ALL) if (have.includes(n)) { const x = el('div'); x.append(el('b', n), el('em', about)); m.append(x); } { const x = $('b-odd'); x.textContent = `experimental features: ${store(ODDKEY) ? 'on' : 'off'}`; x.onclick = () => { store(ODDKEY, store(ODDKEY) ? null : 1); if (!store(ODDKEY)) odd.off(); pages(); }; } $('b-count').textContent = have.length ? `earned, ${have.length} of ${book.MARKS_ALL.length}` : `nothing earned yet, of ${book.MARKS_ALL.length}.`;
}
function show(k) {
  if (k === 'title') odd.off(); if (k === 'winters') winters(); if (k === 'book') pages();
  for (const c of document.querySelectorAll('.card')) c.classList.toggle('off', c.id !== 'c-' + k); if (k === 'title') { msg = { q: [], t: 0 }; $('say').textContent = ''; const kp = store(KEEP); $('t-on').classList.toggle('off', !kp); if (kp) $('t-on').textContent = `carry on, night ${WORDS[kp.S.night]}${kp.S.diff && kp.S.diff !== 'normal' ? ', ' + R.DIFFS[kp.S.diff].name : ''}`; $('t-winters').classList.toggle('off', !book.beaten()); $('t-book').classList.toggle('off', !book.any()); $('day').classList.add('off'); S = R.newGame({ seed: 4 }); S.lit = true; S.fuel = 62; S.ev = []; S.phase = 'title'; S.stranger.state = 'in'; S.wood = 17; S.cooked = [9, 9, 9, 9]; death = null; scene = 'title'; doorK = doorTo = 0; buildRoom(true); }
  if (k === 'dead') { $('dead-again').textContent = S.mode ? 'this night again' : 'try again'; $('dead-over').classList.toggle('off', !S.mode || !S.i); const [h, w] = WHY[S.over.why]; $('dead-h').textContent = h; $('dead-w').textContent = w; const m = Math.floor((S.over.t / R.HOUR) * 60), hr = (22 + Math.floor(m / 60)) % 24; $('dead-t').textContent = `${((hr + 11) % 12) + 1}:${String(m % 60).padStart(2, '0')} ${hr >= 12 ? 'pm' : 'am'}, night ${S.over.night}`; }
  if (k === 'dawn') { $('dawn-h').textContent = S.mode && end ? END[end.k].name : 'morning.'; $('c-dawn').classList.toggle('over', !!S.mode); if (S.mode && end && !S.odd) { const sn = store('firelight2.ends') || []; if (!sn.includes(end.k)) { sn.push(end.k); store('firelight2.ends', sn); } $('dawn-seen').textContent = `${WORDS[S.nights.length]} nights. ${sn.length} of ${R.ENDINGS.length} endings seen.`; } else $('dawn-seen').textContent = S.odd ? 'played with the other weapon. it is kept apart, and counts for nothing.' : ''; $('dawn-again').textContent = S.mode ? 'from the beginning' : 'another night'; $('dawn-best').textContent = ''; $('dawn-sign').classList.add('off'); const first = !book.beaten(), marks = book.earn(S, !!S.mode); if (S.mode && !S.counted) { S.counted = true; store(KEEP, null); const key = book.keyOf(S.mode, S.diff, S.odd), e = book.enter(key, { s: S.score.total, e: end ? end.k : '', c: S.ch || '' }); $('dawn-best').textContent = !e.was ? '' : S.score.total > e.was ? 'your best yet.' : `your best is ${e.was}.`; if (e.place >= 0) { $('dawn-sign').classList.remove('off'); const q = $('sign'); q.value = book.lastName(); q.oninput = () => { q.value = book.clean(q.value); book.sign(key, e.id, q.value); }; } if (first && book.beaten()) $('dawn-best').textContent = 'there are worse winters than this one. look at the beginning.'; } if (marks.length) $('dawn-best').textContent += ` you have earned: ${marks.join(', ')}.`; $('score').innerHTML = S.score.rows.filter(([, n]) => n !== 0).map(([a, n, v]) => `<tr><td>${a}</td><td>${n === '' ? '' : n}</td><td>${n === '' ? v : n * v}</td></tr>`).join('') + `<tr class="sum"><td>${S.mode ? 'in all' : 'the night'}</td><td></td><td>${S.score.total}</td></tr>`; }
}

/* ------------------------------------------------------------- time */
function advance(dt) {
  if (S && S.phase === 'night' && !S.over) { if (S.out) { if (S.out.lost) R.act(S, { back: 'left', gather: 'walk', deeper: 'right' }[held] || 'still'); else if (held) R.act(S, held); else if (S.out.doing && S.out.kind === 'woods' && S.out.it !== 'coming') R.act(S, 'still'); } R.step(S, dt); }
  if (S && S.phase !== 'title') events();
  if (death) { death.t += dt; if (death.t > LEN[death.cause] + 0.3 && !death.done) { death.done = true; show('dead'); } }
  if (dayWait > 0 && S.phase === 'day') { dayWait -= dt; if (dayWait <= 0) dayCard(); }
  if (dawnWait > 0) { dawnWait -= dt; if (dawnWait <= 0) dawnDay(); }
  if (S && S.phase === 'night' && !death && S.big && ['steps', 'here', 'goes'].includes(S.big.phase)) { big.thud -= dt; if (big.thud <= 0) { const p = S.big.phase, k = p === 'steps' ? 1 - S.big.t / 9 : p === 'here' ? 0.35 : S.big.t / 5; big.thud = p === 'here' ? 99 : 1.55; big.leg = (big.leg || 0) + 1; shake = Math.max(shake, 0.25 + 0.95 * k); dust.push(...Array.from({ length: 14 + 20 * k }, () => ({ x: 60 + Math.random() * 270, y: 34 + Math.random() * 12, v: 14 + Math.random() * 30, a: 1.4 }))); snd.play('bigstep', { vol: 0.35 + 0.95 * k, rate: 0.62, lowpass: 260 + 900 * k, wet: 0.5 }); } }
  for (const q of dust) { q.y += q.v * dt; q.a -= dt; } dust = dust.filter((q) => q.a > 0 && q.y < 190);
  if (omen) { omen.t += dt; if (omen.t > 2.4) omen = null; }
  msg.t -= dt; if (msg.t <= 0) { if (msg.q.length) { const [s, d] = msg.q.shift(); $('say').textContent = s; msg.t = d; $('say').classList.remove('gone'); } else $('say').classList.add('gone'); }
}
let oddWas = false; function oddFrame(dt) { if (!odd.on && !oddWas) return; oddWas = odd.on; odd.frame(dt, S && S.phase === 'night' && !death); odd.syncSound(); snd.duck(odd.shown ? 0.12 : 1); }
function render(dt) {
  t += dt; flash = Math.max(0, flash - dt * 2); if (!S) return;
  if (scene === 'end') { oddFrame(dt); drawEnd(dt); drawHud(); actions(); $('time').textContent = ''; snd.levels(S, 'end', t, null); return; }
  if (scene === 'out') { if (death && death.out) { const d = death.t; death.veil = clamp((d - 3) / 0.12, 0, 1); }
    if (death && death.cause === 'woods') { const d = death.t; death.veil = d > 1.15 && d < 1.3 ? 1 : clamp((d - 2.3) / 0.3, 0, 1); if (d > 1.2) { faceLunge(d - 1.2, dt); drawHud(); actions(); return; } } drawWoods(dt); } else drawInside(dt);
  drawHud(); actions(); clock(); snd.levels(S, scene, t, cam); oddFrame(dt);
}
function handDown(d) {                            // out of the dark above the trees
  A.clearRect(0, 0, W, H); N.clearRect(0, 0, W, H); E.clearRect(0, 0, W, H); eyes = []; const s = SPR.bighand, k = clamp(d / 1.5, 0, 1), f = d < 1.35 ? 1 : 5, z = 1.5 + k * 0.9, w = s.w * z, h = s.h * z, x = 192 - w / 2, y = lerp(-h, 10, ease(k)); for (const [g, im] of [[A, s.a], [N, s.b]]) g.drawImage(im, f * s.w, 0, s.w, s.h, Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  E.fillStyle = '#aebbd6'; for (let i = 0; i < 60; i++) E.fillRect((i * 53) % W, Math.round(((i * 37) + d * (60 + i % 9 * 14)) % H), 1, 1 + i % 2); E.globalCompositeOperation = 'destination-out'; E.drawImage(ac, 0, 0); E.globalCompositeOperation = 'source-over';
  L.put('actA', ac); L.put('actN', nc); L.put('glow', gc); RA.clearRect(0, 0, W, H); L.put('roomA', rc); roomKey = ''; L.use(); L.draw({ lamps: { fireL: [0.9, 0.5, 0.24], window: [0.5, 0.75, 1.5] }, at: { fireL: [192, 240, 90], window: [70, -20, 30] }, ambient: [0.008, 0.012, 0.024], veil: [0, 0, 0, clamp((d - 1.7) / 0.15, 0, 1)], push: [Math.sin(d * 80) * 2, 0] });
}
function faceLunge(d, dt) { A.clearRect(0, 0, W, H); N.clearRect(0, 0, W, H); E.clearRect(0, 0, W, H); eyes = []; put('itface', Math.min(4, d * 7), 192 + Math.sin(d * 50) * 3, 216 - SPR.itface.foot + 10 - d * 12, {}); for (const e of eyes) glint(e); T.clearRect(0, 0, W, H); L.put('actA', ac); L.put('actN', nc); L.put('glow', gc); RA.clearRect(0, 0, W, H); L.put('roomA', rc); roomKey = ''; L.use(); L.draw({ lamps: { fireL: [3.4, 1.7, 0.8], window: [0.7, 1.0, 2.0] }, at: { fireL: [150, 235, 150], window: [330, -30, 30] }, ambient: [0.02, 0.025, 0.05], veil: [0, 0, 0, clamp((d - 1.05) / 0.3, 0, 1)], push: [Math.sin(d * 90) * 3, Math.cos(d * 70) * 3] }); }
function clock() { if (S.phase === 'day') { $('time').textContent = `day ${WORDS[S.i + 1]}`; return; } if (S.phase !== 'night') { $('time').textContent = ''; return; } const m = Math.floor(R.hour(S) * 60), h = (22 + Math.floor(m / 60)) % 24; let s = `${((h + 11) % 12) + 1}:${String(Math.floor(m % 60 / 10) * 10).padStart(2, '0')} ${h >= 12 ? 'pm' : 'am'}`; if (S.odd) s = 'not counted   ' + s; if ($('time').textContent !== s) $('time').textContent = s; }
function tick(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; requestAnimationFrame(tick); if (!window.__hold) { advance(dt); render(dt); } }
window.__f2 = { get UP() { return UP; }, get S() { return S; }, R, start, show, press, theEnd, get end() { return end; }, again, resume, dayCard, set held(v) { held = v; }, step(sec, d = 1 / 30) { for (let i = 0; i < sec; i += d) { advance(d); render(d); } }, book, want, get odd() { return odd; }, oddClick, oddTargets, get scene() { return scene; }, get death() { return death; }, say };
boot().catch((e) => { $('load').textContent = e.message; console.error(e); });
