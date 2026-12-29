// The picture. Everything is 384 x 216 real pixels, lit here: the room by the light each lamp was measured to throw
// in it (v2art/light*.png), creatures by the same lamps on their own surfaces, and their shadows thrown on the wall.
// Light falls in steps with dithered edges, which is what keeps it looking drawn.

export const W = 384, H = 216;
export const LAMPS = ['fireL', 'fireR', 'coals', 'lantern', 'candle', 'torchL', 'torchB', 'window', 'doorway'];
export const VS = `attribute vec2 p; varying vec2 v; void main(){ v = p*.5+.5; v.y = 1.-v.y; gl_Position = vec4(p,0.,1.); }`;
const FS = `precision highp float; varying vec2 v;
uniform sampler2D roomA, roomN, l0, l1, l2, actA, actN, glow;
uniform vec3 lamp[9]; uniform vec3 at[9]; uniform vec3 ambient; uniform vec3 tint; uniform vec4 veil; uniform float steps, shade, lift; uniform vec2 push; uniform float zoom, room, aura;
float bayer(vec2 q){ vec2 a = mod(floor(q),4.); float x = a.x, y = a.y; float r = mod(x,2.)*2.+mod(y,2.)*3.-4.*mod(x,2.)*mod(y,2.); float s = floor(x/2.)*2.+floor(y/2.)*3.-4.*floor(x/2.)*floor(y/2.); return (r*4.+s+.5)/16.-.5; }
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
void main(){
  vec2 R = vec2(${W}.,${H}.); vec2 px = floor(((v-.5)/zoom+.5+push/R)*R); vec2 u = (px+.5)/R;
  vec4 a = texture2D(roomA,u); vec3 n = texture2D(roomN,u).xyz*2.-1.; vec3 A = texture2D(l0,u).rgb, B = texture2D(l1,u).rgb, C = texture2D(l2,u).rgb;
  A *= A; B *= B; C *= C;                      // stored as square roots, to keep the dark ends
  A = pow(A, vec3(1.45))*1.15;                 // the fire's reach falls off harder than it really would: the corners belong to something else
  vec4 c = texture2D(actA,u); vec3 col;
  // a creature between the fire and the wall: walk from here toward the flame and see if it is in the way
  float sh = 0.; vec2 f = at[0].xy; for (int i = 1; i < 4; i++) { float k = 1.-float(i)*.085; vec2 q = (f+(px-f)*k); sh += step(.5, texture2D(actA,(q+.5)/R).a)*.34; }
  sh = min(sh,1.)*shade;
  vec2 cd = (px-at[2].xy)*vec2(1.,1.7); float near = exp(-dot(cd,cd)/(aura*aura)); A.b *= near;   // embers light their own stones and not much else
  vec2 ld = px-at[3].xy; B.r *= exp(-dot(ld,ld)/4600.);   // the red lantern is for the ones outside. in here it only stains its own corner
  vec3 fire = lamp[0]*A.r+lamp[1]*A.g+lamp[2]*A.b;
  vec3 L = fire*(1.-sh*.72)+lamp[3]*B.r+lamp[4]*B.g+lamp[5]*B.b+lamp[6]*C.r+lamp[7]*C.g+lamp[8]*C.b;
  col = lin(a.rgb)*(L+ambient*(.7+.3*n.z))*room;
  if (c.a > .5) {
    vec3 m = texture2D(actN,u).xyz*2.-1.; vec3 E = ambient*(.8+.5*m.y);
    for (int i = 0; i < 9; i++) { vec3 d = at[i]-vec3(px.x, px.y, 0.); d.y = -d.y; float q = length(d); float face = max(dot(m, d/q),0.); float rim = 0.; vec2 o = normalize(d.xy)*1.; rim = 1.-step(.5, texture2D(actA,(px+vec2(o.x,-o.y)+.5)/R).a); E += lamp[i]*(i==2 ? near : 1.)*(face*1.5+rim*.95+.10)/(1.+q*q*.00030)*.95; }
    col = lin(c.rgb)*E;
  }
  vec4 g = texture2D(glow,u); col = mix(col, vec3(0.), step(.5,1.-a.a)*(1.-step(.5,c.a))); col += lin(g.rgb)*g.a*lift;
  col *= tint; vec2 vg = v-vec2(.52,.56); col *= 1.-min(.8,dot(vg,vg)*1.9); col = col/(1.+col*.55)*1.35; float l = max(max(col.r,col.g),col.b)+1e-5; float s = pow(l,.4545);
  float q = floor(s*steps+bayer(px)*.85+.5)/steps; col = pow(col/l,vec3(.4545))*q;
  col = mix(col, veil.rgb, veil.a); gl_FragColor = vec4(col,1.); }`;

export async function makeLight(canvas, base = 'v2art/') {
  canvas.width = W; canvas.height = H;
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: true });
  if (!gl) throw new Error('This browser has WebGL turned off, and Firelight needs it to draw light.');
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(pr, 'p'), 2, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(pr, n);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  const units = ['roomA', 'roomN', 'l0', 'l1', 'l2', 'actA', 'actN', 'glow'], tex = {};
  units.forEach((n, i) => { const t = tex[n] = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, x); gl.uniform1i(U(n), i); });
  const put = (n, src) => { gl.activeTexture(gl.TEXTURE0 + units.indexOf(n)); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); };
  const loc = Object.fromEntries(['lamp', 'at', 'ambient', 'tint', 'veil', 'steps', 'shade', 'lift', 'push', 'zoom', 'room', 'aura'].map((n) => [n, U(n)]));
  const lamp = new Float32Array(27), at = new Float32Array(27);
  return {
    gl, put, use: () => gl.useProgram(pr),
    draw(f) {                                     // f: { lamps: {name: [r,g,b]}, at: {name: [x,y,z]}, ... }
      LAMPS.forEach((n, i) => { const c = f.lamps[n] || [0, 0, 0], p = f.at[n] || [0, 0, 20]; for (let k = 0; k < 3; k++) { lamp[i * 3 + k] = c[k] * (n.startsWith('fire') ? 1 : f.dim ?? 1); at[i * 3 + k] = p[k]; } });
      gl.uniform3fv(loc.lamp, lamp); gl.uniform3fv(loc.at, at); gl.uniform3fv(loc.ambient, f.ambient); gl.uniform3fv(loc.tint, f.tint || [1, 1, 1]); gl.uniform4fv(loc.veil, f.veil || [0, 0, 0, 0]);
      gl.uniform1f(loc.steps, f.steps || 18); gl.uniform1f(loc.shade, f.shade ?? 1); gl.uniform1f(loc.lift, f.lift ?? 1.6); gl.uniform2fv(loc.push, f.push || [0, 0]); gl.uniform1f(loc.zoom, f.zoom || 1); gl.uniform1f(loc.room, f.room ?? 1);
      gl.uniform1f(loc.aura, f.aura || 60); gl.viewport(0, 0, W, H); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
export const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('missing ' + src)); i.src = (window.__pack && window.__pack[src]) || src; });
