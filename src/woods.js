// The walk. A real wood of bare pines you move through, drawn a pixel at a time by the graphics chip: trunks are
// round, snow is ground, fog is distance, and whatever stands between two trees is behind the near one and in front of
// the far one. Things to know: x is right, z is into the trees, the cabin is behind you at z < 0.
import { W, H } from './light.js';
const N = 44;
const FS = `precision highp float; varying vec2 v; uniform vec4 tr[${N}]; uniform vec3 cam; uniform vec2 look; uniform float time, fog, storm, lamp, glowk, red, bob, veilk, dark, moonk; uniform vec3 fogc, moon;
uniform sampler2D it, itN, cab, cabG, log; uniform vec4 itAt, cabAt; uniform vec4 logs[6]; uniform vec2 itSize; uniform float itFlip, itEyes; uniform vec4 steps_[32]; uniform float day;
float h1(float n){ return fract(sin(n*12.9898)*43758.5453); } float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float bayer(vec2 q){ vec2 a = mod(floor(q),4.); float x = a.x, y = a.y; float r = mod(x,2.)*2.+mod(y,2.)*3.-4.*mod(x,2.)*mod(y,2.); float s = floor(x/2.)*2.+floor(y/2.)*3.-4.*floor(x/2.)*floor(y/2.); return (r*4.+s+.5)/16.-.5; }
void main(){
  vec2 R = vec2(${W}.,${H}.), px = floor(v*R)+.5; float F = 235.; float hor = 112.+bob+look.y;
  float sx = (px.x-R.x*.5)/F, sy = (hor-px.y)/F; float c = cos(look.x), s = sin(look.x);
  // a ray: forward (s, c), right (c, -s)
  vec2 rd = vec2(s+sx*c, c-sx*s); float best = 60.; vec3 col = mix(fogc*mix(1.15,1.,day), fogc*mix(vec3(.28),vec3(.50,.56,.66),day), smoothstep(-.02,.5,sy)); 
  float st = step(.9975,h2(floor(px+vec2(look.x*F,0.))))*(1.-fog)*step(.08,sy)*(1.-storm)*(1.-day); col += st*.35; if (moonk > .01) { vec2 q = vec2(mod(look.x+atan(sx)-.12+3.14159,6.28318)-3.14159, sy-.265); float d = length(q), rr = .085+.05*moonk; float mar = n2(q*26.+7.)*.6+n2(q*60.)*.4; if (d < rr) col = vec3(1.15,.17,.09)*(.45+.6*step(.46,mar))*(1.-.35*smoothstep(rr*.6,rr,d)); else col += vec3(.55,.05,.03)*moonk*.10/(.05+(d-rr)*7.); } float kind = 0.; vec3 nrm = vec3(0,1,0); vec3 alb = vec3(0.); vec2 P = vec2(0.); float y = 0.;
  if (sy < -.004) {                              // snow underfoot, lifting and dipping, with your own tracks in it
    float d = cam.y/(-sy); if (d < best) { P = cam.xz+rd*d; float b = n2(P*.7)*.6+n2(P*2.3)*.3+n2(P*7.)*.12; float bx = n2(P*.7+vec2(.1,0.))*.6+n2(P*2.3+vec2(.3,0.))*.3+n2(P*7.+vec2(.6,0.))*.12; best = d; kind = 1.; nrm = normalize(vec3((b-bx)*3.,1.,.1)); alb = vec3(.74,.80,.93)*(.72+.34*b); if (d < 9.) alb *= 1.+.12*step(.93,h2(floor(P*40.)));
      for (int i = 0; i < 32; i++) { vec4 t = steps_[i]; if (t.z == 0.) continue; vec2 q = (P-t.xy)/max(t.w,.01); float m = length(q*vec2(1.7,1.))+.05*(n2(P*11.)-.5); if (t.z < 0.) alb = mix(alb, vec3(.26,.018,.016), -t.z*smoothstep(.17,.11,m)); else alb *= 1.-(.55+.3*day)*t.z*smoothstep(.17,.09,m); } alb *= 1.-.25*step(.955,n2(P*vec2(9.,9.)))*step(d,14.); } }
  for (int i = 0; i < ${N}; i++) {               // trunks
    vec4 t = tr[i]; vec2 o = cam.xz-t.xy; float a = dot(rd,rd), b = dot(o,rd), k = dot(o,o)-t.z*t.z, q = b*b-a*k; if (q < 0.) continue; float d = (-b-sqrt(q))/a; if (d < .12 || d > best) continue;
    float yy = cam.y+sy*d, tw = t.w; if (tw >= 2.) { tw -= 2.; float top = .34+.16*tw; if (yy > top) { if (sy > -.004) continue; d = (cam.y-top)/(-sy); if (d > best) continue; vec2 e = cam.xz+rd*d-t.xy; float r = length(e)/t.z; if (r > 1.) continue; best = d; kind = 2.; y = top; nrm = vec3(0.,1.,0.); alb = r > .86 ? vec3(.13,.10,.09) : vec3(.62,.43,.24)*(.78+.22*step(.5,fract(r*4.5+n2(e*9.)*.5))); continue; } } float g = t.z*(1.+.6*exp(-max(yy,0.)*4.)); if (yy < -.02) continue; vec2 p = cam.xz+rd*d; vec2 m = (p-t.xy)/t.z; float an = atan(m.y,m.x); best = d; kind = 2.; y = yy; nrm = vec3(m.x,0.,m.y);
    float br = n2(vec2(an*5.+tw*9.,yy*2.2+tw*31.)); float fi = n2(vec2(an*13.+tw,yy*7.)); alb = mix(vec3(.13,.115,.12),vec3(.33,.28,.25),br*.65+fi*.45); alb *= .55+.6*step(.34,br); float sn = step(.70,n2(vec2(an*2.6+tw*4.,yy*1.3))+.34*m.x*-1.+.55*exp(-yy*3.)-.12); alb = mix(alb,vec3(.72,.79,.92),sn*step(.1,m.x*-1.+.35*exp(-yy*3.)+.25)); }
  float lum = 0.; vec3 em = vec3(0.);
  // dead boughs crossing overhead
  for (int i = 0; i < 14; i++) { vec4 t = tr[i]; if (t.w >= 2.) continue; vec2 o = t.xy-cam.xz; float z = dot(o,vec2(s,c)); if (z < .5 || z > best+.3) continue; float x = dot(o,vec2(c,-s)); vec2 q = vec2(sx*z-x, cam.y+sy*z); for (int j = 0; j < 4; j++) { float f = float(j), u = h1(t.w*7.+f), sd = u > .5 ? 1. : -1.; float by = 1.75+f*.62+u*.4, L = .5+u*1.1; float w = q.x*sd; if (w < 0. || w > L) continue; float cy = by+w*(.34-u*.3)-w*w*.12+.05*sin(w*9.+t.w*9.); float th = .035*(1.-w/L)+.008; if (abs(q.y-cy) < th) { best = z; kind = 2.; nrm = vec3(0.,.3,-.9); alb = vec3(.15,.13,.135); } else if (q.y-cy > 0. && q.y-cy < th+.035*step(.4,h1(floor(w*14.)+t.w))) { best = z; kind = 2.; nrm = vec3(0.,1.,0.); alb = vec3(.70,.77,.90); } } }
  // wood worth picking up
  for (int i = 0; i < 6; i++) { vec4 l = logs[i]; if (l.w < .5) continue; vec2 o = l.xy-cam.xz; float z = dot(o,vec2(s,c)); if (z < .3 || z > best) continue; vec2 q = vec2(sx*z-dot(o,vec2(c,-s)), cam.y+sy*z)/vec2(1.3,.52)+vec2(.5,0.); if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) continue; vec4 a = texture2D(log,vec2(q.x,1.-q.y)); if (a.a > .5) { best = z; kind = 3.; alb = pow(a.rgb,vec3(2.2)); nrm = vec3(0.,.8,-.6); } }
  // the cabin, and its one lit window
  if (cabAt.w > .5) { vec2 o = cabAt.xy-cam.xz; float z = dot(o,vec2(s,c)); if (z > .4 && z < best) { vec2 q = vec2(sx*z-dot(o,vec2(c,-s)), cam.y+sy*z); vec2 w = vec2(q.x/7.2+.5, 1.-(q.y+.65)/5.4); if (w.x > 0. && w.x < 1. && w.y > 0. && w.y < 1.) { vec4 a = texture2D(cab,w); if (a.a > .5) { best = z; kind = 3.; alb = pow(a.rgb,vec3(2.2)); nrm = vec3(0.,.4,-.9); float g = texture2D(cabG,w).r; if (g > .5) { alb = vec3(0.); em = vec3(1.5,.72,.24)*glowk; } } } }
    vec2 o2 = cabAt.xy+vec2(-1.4,0.)-cam.xz; float zz = dot(o2,vec2(s,c)); if (zz > .4) { vec2 q = vec2(sx-dot(o2,vec2(c,-s))/zz, sy-(1.2-cam.y)/zz); em += vec3(1.,.42,.12)*glowk*.05/(.02+dot(q,q)*22.)*exp(-zz*.09*fog)*step(zz-1.,best); } }
  // it
  if (itAt.w > .01) { vec2 o = itAt.xy-cam.xz; float z = dot(o,vec2(s,c)); if (z > .25 && z < best) { vec2 q = vec2((sx*z-dot(o,vec2(c,-s)))*itFlip, cam.y+sy*z-itAt.z); vec2 w = vec2(q.x/itSize.x+.5, 1.-q.y/itSize.y); if (w.x > 0. && w.x < 1. && w.y > 0. && w.y < 1.) { vec4 a = texture2D(it,w); if (a.a > .5) { vec3 m = texture2D(itN,w).xyz*2.-1.; best = z; em = vec3(0.); kind = 3.; alb = pow(a.rgb,vec3(2.2)); nrm = vec3(m.x*itFlip,m.y,-m.z); if (texture2D(itN,w).a < .6) em += vec3(1.7,.85,.2)*itEyes; } } } }
  if (kind > 0.) { vec3 L = moon*(max(dot(nrm,normalize(vec3(-.55,.75,-.25))),0.)*.95+.10)+fogc*.25; float d = best; vec3 dir = normalize(vec3(-rd.x,.25-sy,-rd.y)); L += vec3(1.0,.52,.22)*lamp*(max(dot(nrm,dir),0.)*.85+.15)*1.15/(1.+d*d*.42); if (kind < 1.5) L *= 1.; col = mix(fogc, alb*L, exp(-best*best*.0022*(1.+fog*7.)-best*.02*(1.+fog*3.))); }
  col += em;
  // snow in the air: three depths of it
  for (int i = 0; i < 3; i++) { float f = float(i), sc = 1.+f*1.1; vec2 q = px/sc+vec2(look.x*F/sc-time*(6.+storm*260.)/sc+sin(time*.7+f*2.)*3., -time*(17.+storm*46.)*(1.4-f*.3)); vec2 g = floor(q/vec2(17.,15.)); float r = h2(g+f*71.); if (r < .33+storm*.62) { vec2 o = (g+vec2(h1(r*91.),h1(r*47.)))*vec2(17.,15.); vec2 e = abs(floor(q)-floor(o)); if (e.x < .5+storm*(2.-f) && e.y < .5) col += (moon*(1.5-.45*f)+vec3(.9,.62,.42)*lamp*.10)*(f < .5 ? step(.55,h1(r*13.)) : 1.); } }
  col *= 1.-veilk; col = mix(col, col*vec3(1.5,.25,.2)+vec3(.05,0.,0.), red); vec2 e = v-.5; col *= max(.10,1.-dot(e,e)*(1.1+dark));
  float l = max(max(col.r,col.g),col.b)+1e-5, q = pow(l/(1.+l*.5)*1.25,.4545); q = floor(q*17.+bayer(px)*.85+.5)/17.; gl_FragColor = vec4(pow(col/l,vec3(.4545))*q,1.); }`;

export function makeWoods(gl, VS) {
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error('woods: ' + gl.getShaderInfoLog(o)); return o; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('woods: ' + gl.getProgramInfoLog(pr));
  const loc = {}, U = (n) => (n in loc ? loc[n] : (loc[n] = gl.getUniformLocation(pr, n)));
  const names = ['it', 'itN', 'cab', 'cabG', 'log'], tex = {};
  gl.useProgram(pr);
  names.forEach((n, i) => { tex[n] = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + 8 + i); gl.bindTexture(gl.TEXTURE_2D, tex[n]); for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, x); gl.uniform1i(U(n), 8 + i); });
  const put = (n, src) => { gl.activeTexture(gl.TEXTURE0 + 8 + names.indexOf(n)); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); };
  // the wood itself is always the same wood; you learn it
  let a = 9; const rnd = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
  const trees = []; for (let tries = 0; trees.length < 520 && tries < 20000; tries++) { const x = (rnd() - 0.5) * 44, z = -9 + rnd() * 46, r = 0.13 + rnd() * rnd() * 0.24; if (z < 1.5 && Math.abs(x) < 6.5) continue; if (Math.abs(x - path(z)) < 1.15) continue; if (trees.some((q) => (q[0] - x) ** 2 + (q[1] - z) ** 2 < 1.5)) continue; trees.push([x, z, r, rnd()]); }
  // the ones you cut are stumps from then on. nearest to where you stood first
  const byDepth = STAND.map((z, d) => (d ? trees.filter((q) => Math.abs(q[1] - z - 1.6) < 2 && Math.abs(q[0] - path(z)) < 5).sort((a, b) => Math.hypot(a[0] - path(z), a[1] - z - 1.6) - Math.hypot(b[0] - path(z), b[1] - z - 1.6)) : []));
  const gone = (q, felled) => felled.some((n, d) => n && byDepth[d].indexOf(q) >= 0 && byDepth[d].indexOf(q) < n * 2);
  const buf = new Float32Array(N * 4), logb = new Float32Array(24), stb = new Float32Array(128);
  return {
    put, trees,
    draw(f) {
      gl.useProgram(pr);
      const [x, , z] = f.cam, s = Math.sin(f.look[0]), c = Math.cos(f.look[0]);
      const near = (f.thin ? trees.filter((q) => q[3] > f.thin && (!f.it || (q[0] - f.it[0]) ** 2 + (q[1] - f.it[1]) ** 2 > 4)) : trees).filter((q) => !f.bare || (q[0] - x) ** 2 + (q[1] - z) ** 2 > f.bare ** 2).map((t) => { const dx = t[0] - x, dz = t[1] - z, fz = dx * s + dz * c, fx = dx * c - dz * s; return [fz, fx, t]; }).filter(([fz, fx, t]) => fz > -0.2 && Math.abs(fx) < fz * 0.86 + 1).sort((p, q) => p[0] - q[0]).slice(0, N);
      buf.fill(0); near.forEach(([, , t], i) => buf.set(f.felled && gone(t, f.felled) ? [t[0], t[1], t[2], t[3] + 2] : t, i * 4)); for (let i = near.length; i < N; i++) buf.set([0, -999, 0.01, 0], i * 4);
      gl.uniform4fv(U('tr[0]'), buf); gl.uniform3fv(U('cam'), f.cam); gl.uniform2fv(U('look'), f.look);
      for (const k of ['time', 'fog', 'storm', 'lamp', 'glowk', 'red', 'bob', 'veilk', 'dark', 'moonk', 'day', 'itFlip', 'itEyes']) gl.uniform1f(U(k), f[k] || 0);
      gl.uniform3fv(U('fogc'), f.fogc); gl.uniform3fv(U('moon'), f.moon); gl.uniform4fv(U('itAt'), f.it || [0, 0, 0, 0]); gl.uniform2fv(U('itSize'), f.itSize || [1, 1]); gl.uniform4fv(U('cabAt'), f.cabin || [0, 0, 0, 0]);
      logb.fill(0); (f.logs || []).slice(0, 6).forEach((l, i) => logb.set(l, i * 4)); gl.uniform4fv(U('logs[0]'), logb);
      stb.fill(0); (f.steps || []).slice(-32).forEach((l, i) => stb.set(l, i * 4)); gl.uniform4fv(U('steps_[0]'), stb);
      gl.viewport(0, 0, W, H); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
export const path = (z) => Math.sin(z * 0.31) * 0.9 * Math.min(1, Math.max(0, z / 4));
export const STAND = [0.4, 4.2, 8, 11.8, 15.6, 19.4];        // where you are at each depth
