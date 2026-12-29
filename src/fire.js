// A fire you can read: tongues that climb, split and tear off, over logs that glow. Drawn pixel by pixel.
const PAL = ['#3a0d08', '#7a1a0c', '#b8321a', '#e0561c', '#f58a28', '#ffc04a', '#ffe796', '#fffbe0'].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
const P = new Uint8Array(512); { let a = 7; for (let i = 0; i < 256; i++) P[i] = i; for (let i = 255; i; i--) { a = (a * 16807) % 2147483647; const j = a % (i + 1); [P[i], P[j]] = [P[j], P[i]]; } for (let i = 0; i < 256; i++) P[i + 256] = P[i]; }
const fade = (t) => t * t * (3 - 2 * t);
export function noise(x, y) { const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, u = fade(x - Math.floor(x)), v = fade(y - Math.floor(y)), a = P[P[X] + Y], b = P[P[X + 1] + Y], c = P[P[X] + Y + 1], d = P[P[X + 1] + Y + 1]; return ((a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v) / 255; }
export class Fire {
  constructor() { this.w = 190; this.h = 112; this.c = document.createElement('canvas'); this.c.width = this.w; this.c.height = this.h; this.g = this.c.getContext('2d'); this.im = this.g.createImageData(this.w, this.h); this.sparks = []; this.k = 0; this.lean = 0; }
  // the bed: what is left at the bottom of the pit, and always underneath the flames. hot 0..1
  bed(ctx, x, y, t, hot) {
    if (hot <= 0.01) return; const rx = 25, ry = 6;
    for (let j = -ry; j <= ry; j++) for (let i = -rx; i <= rx; i++) {
      const e = (i / rx) ** 2 + (j / ry) ** 2, g = noise(i * 0.42 + 70, j * 0.8 + 20), b = noise(i * 0.16 + t * 0.35, j * 0.3 + t * 0.22); if (e > 0.72 + g * 0.4) continue;
      const v = hot * 1.25 - e * 0.55 + (g - 0.5) * 1.1 + (b - 0.5) * 0.7; if (v < 0.12) continue;
      ctx.fillStyle = v > 0.92 ? '#f58a28' : v > 0.66 ? '#e0561c' : v > 0.38 ? '#a82c16' : '#561209'; ctx.fillRect(x + i, y + j, 1, 1);
    }
  }
  // k 0..1 how high it burns, lean -1..1 which way it bends, blow 0..1 how ragged the wind makes it. y is the bottom of the pit
  draw(ctx, x, y, t, k, lean = 0, blow = 0, dt = 0.016) {
    this.k += (k - this.k) * Math.min(1, dt * 3); this.lean += (lean - this.lean) * Math.min(1, dt * 5); const K = this.k, d = this.im.data; d.fill(0); const cx = this.w / 2;
    if (K > 0.02) {
      const hh = 7 + 72 * Math.pow(K, 0.85), ww = 6 + 22 * Math.pow(K, 0.7), side = [[0, 1, 1], [-0.62, 0.5 + 0.16 * Math.sin(t * 1.7), 0.55], [0.6, 0.46 + 0.18 * Math.sin(t * 2.1 + 2), 0.55]];
      for (let py = 0; py < this.h; py++) {
        const over = (this.h - 1 - py) / hh; if (over > 1.15) continue; const off = this.lean * (9 * over + 27 * over * over);
        for (let px = 0; px < this.w; px++) {
          if (Math.abs(px - cx - off) > ww * 1.3 + 14 * over * (1 + blow) + 3) continue;
          const n = noise(px * 0.085 + 9, py * 0.055 + t * 3.1), m = noise(px * 0.21 + 40, py * 0.13 + t * 5.3); let v = 0;
          for (const [o, tall, fat] of side) {
            const up = over / tall; if (up > 1.15) continue; const sway = (n - 0.5) * 15 * over * (1 + blow) + off + Math.sin(t * 2.3 + o * 5) * 2 * over + o * ww * (1 - over * 0.5);
            const q = Math.abs(px - cx - sway) / (ww * fat * (1 - up * 0.72) * (0.8 + 0.35 * Math.sin(up * 5 + n * 5))); v = Math.max(v, 1.18 - q * q * 0.95 - up * 0.92 + (n - 0.5) * 0.95 + (m - 0.5) * (0.5 + up * 0.7));
          }
          const foot = ((px - cx) / (ww * 1.15)) ** 2 * 5, low = this.h - 1 - py - foot; if (low < 0) continue; if (low < 3) v -= (3 - low) * 0.13;   // it stands in the pit on a rounded foot, not on a line
          if (v < 0.22) continue; const c = PAL[Math.min(7, Math.floor((v - 0.22) * 7.6 + ((px + py) & 1) * 0.42))], i = (py * this.w + px) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
        }
      }
    }
    // sparks go up behind the flames and only show once they are clear of them
    if (Math.random() < dt * (1.2 + 26 * K)) this.sparks.push({ x: x + (Math.random() - 0.5) * (8 + 22 * K), y: y - 6 - 40 * K * Math.random(), vx: (Math.random() - 0.5) * 9, vy: -14 - (12 + 26 * K) * Math.random(), a: 0.55 + 0.45 * Math.random(), s: Math.random() * 9 });
    for (const s of this.sparks) { s.x += (s.vx + Math.sin(t * 6 + s.s) * 7 + this.lean * 62) * dt; s.y += s.vy * dt; s.a -= dt * 0.5; ctx.fillStyle = s.a > 0.6 ? '#ffd56a' : s.a > 0.3 ? '#ef7a22' : '#8a2412'; if (s.a > 0 && Math.sin(t * 20 + s.s * 9) > -0.6) ctx.fillRect(Math.round(s.x), Math.round(s.y), 1, 1); }
    this.sparks = this.sparks.filter((s) => s.a > 0 && s.y > 0);
    this.g.putImageData(this.im, 0, 0); ctx.drawImage(this.c, Math.round(x - cx), Math.round(y - this.h + 1));
  }
}
