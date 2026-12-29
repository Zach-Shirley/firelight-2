// Sound: recordings only, plus the music from the first game. Silence is a signal here, so wind and fire always run.
import * as V1 from '../sound.js';
let on = true, music = true, ready = false, windTo = 1, windK = 1, out = false, quiet = false;
const muted = new URLSearchParams(location.search).has('mute');
export function init() { if (muted || ready) { if (ready) V1.initAudio(); return; } ready = true; V1.initAudio(); }
export const play = (n, o) => { if (ready) V1.play(n, o); };
export const old = (n, ...a) => { if (ready && V1[n]) V1[n](...a); };
export const wind = (k) => { windTo = k; };
export const outside = (v) => { out = v; windTo = 1; };
export const hush = (v) => { quiet = v; };
export const door = () => { play('latch', { pan: 0.5, vol: 0.7 }); play('dooropen', { pan: 0.5, vol: 0.9 }); };
export const step = (run) => play(run ? 'snowrun' : 'snowstep', { vol: run ? 1.1 : 0.6, rate: 1, jitter: 0.09, pan: (Math.random() - 0.5) * 0.3, wet: 0 });
export const sub = () => play('heartbeat', { vol: 0.9 });
export const chase = () => { for (let i = 0; i < 7; i++) setTimeout(() => play('bigstep', { vol: 0.35 + i * 0.13, rate: 1.05, lowpass: 600 + i * 350, wet: 0.35 }), i * 340); };
export const scare = () => play('stinger', { vol: 1.1 });
export const wires = () => (ready ? V1.audioOut() : null);
export const isOn = () => on && !muted;
export const duck = (k) => { if (ready) V1.setMusicDuck(k); };
export const hidden = (h) => { if (ready) V1.setHidden(h); };
export function toggle() { on = !on; if (ready) V1.setEnabled(on); return on; }
export function toggleMusic() { music = !music; if (ready) V1.setMusicEnabled(music); return music; }
export function levels(S, scene, t) {
  if (!ready) return; windK += (windTo - windK) * 0.12;
  const f = S.lit ? 1 + Math.floor(S.fuel / 26) : 0; V1.setLevels(out || quiet ? 0 : Math.min(4, f), t, 0, 0, 0);
  // real wind: out in it, or round the corners of the house. fog has almost none, and it all stops when something listens
  const n = S.night, big = S.big && S.big.phase === 'here', moon = n === 7 && S.t > 165 && S.t < 275 && S.phase === 'night', w = quiet ? 0 : windK, q = windK < 0.5 ? 0.12 : 0.9;
  V1.bed('housewind_loop', (out ? 1.5 : 0.42) * w * (n === 5 ? 0.35 : 1), q); V1.bed('blizzard_loop', n === 3 ? (out ? 0.8 + 0.3 * (S.out ? S.out.white : 0) : S.gale.phase === 'open' ? 1.6 : S.gale.phase === 'strain' ? 0.9 : 0.4) * w : 0, q); V1.bed('under_loop', quiet ? 0 : big ? 1.1 : S.dark > 1 ? Math.min(0.9, S.dark / 10) : moon ? 0.5 : n === 5 ? 0.16 : 0, 0.6, big ? 0.7 : moon ? 0.8 : 1);
  // the storm: louder with every step of it, thin when it draws breath. lost in it, the fire is the only thing with a direction
  const o = S.out, l = o && o.lost; if (l) { const a = Math.atan2(-l.x, -l.z) - l.yaw; V1.bed('fire_loop', (l.lull ? 1.5 : 0.25) * Math.min(1, 9 / Math.hypot(l.x, l.z)), 0.25, 1, Math.sin(a) * 0.95); V1.bed('blizzard_loop', l.lull ? 0.5 : 2.1, 0.3); } else V1.bed('fire_loop', 0, 0.3);
  V1.setMusic(quiet || scene === 'title' ? 0.5 : out ? 0.12 : 0.42, Math.min(1, S.t / 440));
}
