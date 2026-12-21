// Tintenwesen. Körper sind viele schwarze Kugeln (verschmelzen als Silhouette), Gesichter sind Papiermasken.
import * as THREE from 'three';
import { mat } from './palette.js';
import { inst } from './fx.js';
import { TAU, clamp, lerp, polar, rand, smooth } from './util.js';

const MASKS = { klecks: 0, spucker: 1, aal: 2, laterne: 3, gross: 4, platte: 5, glied: 6, siegel: 7 };
export function maskTexture() { // 4x2 Atlas, von Hand gemalt
  const S = 256, c = document.createElement('canvas'); c.width = S * 4; c.height = S * 2; const x = c.getContext('2d');
  const INK = '#1a1420', RED = '#d93a24', PAP = '#fbf0da';
  const cell = (i, bg, f) => { x.save(); x.translate((i % 4) * S + S / 2, (i >> 2) * S + S / 2); x.beginPath(); x.rect(-S / 2, -S / 2, S, S); x.clip(); x.fillStyle = bg; x.fillRect(-S / 2, -S / 2, S, S); x.lineCap = 'round'; x.lineJoin = 'round'; f(); x.restore(); };
  const el = (a, b, r, q, rot = 0, col = INK) => { x.fillStyle = col; x.beginPath(); x.ellipse(a, b, r, q, rot, 0, TAU); x.fill(); };
  const ln = (w, col, ...p) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(p[0], p[1]); if (p.length === 6) x.quadraticCurveTo(p[2], p[3], p[4], p[5]); else x.lineTo(p[2], p[3]); x.stroke(); };
  const rim = () => { x.strokeStyle = INK; x.lineWidth = 9; x.beginPath(); x.arc(0, 0, 122, 0, TAU); x.stroke(); };
  cell(0, PAP, () => { rim(); el(-42, -8, 17, 26); el(42, -8, 17, 26); el(-37, -16, 5, 7, 0, PAP); el(47, -16, 5, 7, 0, PAP); el(0, 48, 15, 19); el(-78, 34, 17, 12, 0, RED); el(78, 34, 17, 12, 0, RED); });
  cell(1, PAP, () => { rim(); ln(15, INK, -84, -52, -46, -44, -22, -16); ln(15, INK, 84, -52, 46, -44, 22, -16); el(-48, -2, 21, 13, .35); el(48, -2, 21, 13, -.35); el(0, 58, 36, 34); el(0, 58, 21, 19, 0, RED); ln(8, RED, -104, 10, -78, 18); ln(8, RED, 104, 10, 78, 18); });
  cell(2, PAP, () => { rim(); ln(12, RED, 0, -112, 0, -50); ln(12, RED, -26, -106, -12, -58); ln(12, RED, 26, -106, 12, -58); el(-52, -12, 28, 15, .5); el(52, -12, 28, 15, -.5); el(-48, -14, 8, 8, 0, RED); el(48, -14, 8, 8, 0, RED); ln(12, INK, -66, 40, 0, 84, 66, 40); for (let i = -2; i < 3; i++) { x.fillStyle = INK; x.beginPath(); x.moveTo(i * 22 - 9, 58); x.lineTo(i * 22 + 9, 58); x.lineTo(i * 22, 80); x.fill(); } });
  cell(3, PAP, () => { rim(); x.strokeStyle = RED; x.lineWidth = 11; x.beginPath(); x.arc(0, 0, 84, 0, TAU); x.stroke(); el(0, 0, 47, 47); el(0, 0, 24, 24, 0, RED); el(-13, -15, 8, 8, 0, PAP); });
  cell(4, PAP, () => { rim(); ln(24, INK, -92, -64, -50, -62, -20, -24); ln(24, INK, 92, -64, 50, -62, 20, -24); el(-50, -8, 25, 21); el(50, -8, 25, 21); el(-46, -8, 9, 9, 0, RED); el(46, -8, 9, 9, 0, RED); ln(17, INK, -72, 66, 0, 30, 72, 66); x.fillStyle = PAP; ln(10, RED, -100, 22, -84, 62); ln(10, RED, 100, 22, 84, 62); el(0, -86, 13, 13, 0, RED); });
  cell(5, '#c78a2c', () => { x.strokeStyle = '#4a2812'; x.lineWidth = 15; x.beginPath(); x.arc(0, 0, 117, 0, TAU); x.stroke(); x.lineWidth = 6; x.beginPath(); x.arc(0, 0, 94, 0, TAU); x.stroke(); for (let r = 0; r < 5; r++) for (let q = -3; q < 4; q++) for (const w of [30, 19]) { x.beginPath(); x.arc(q * 40 + (r % 2) * 20, r * 24 - 26, w, Math.PI, TAU); if (Math.hypot(q * 40, r * 24 - 26) < 74) x.stroke(); } });
  cell(6, PAP, () => { rim(); x.strokeStyle = RED; x.lineWidth = 22; x.beginPath(); x.arc(0, 0, 66, 0, TAU); x.stroke(); el(0, 0, 20, 20, 0, RED); });
  cell(7, RED, () => { x.strokeStyle = PAP; x.lineWidth = 12; x.beginPath(); x.arc(0, 0, 106, 0, TAU); x.stroke(); x.lineWidth = 17; ln(17, PAP, -52, -56, 52, -56); ln(17, PAP, 0, -84, 0, 78); ln(17, PAP, -66, 4, 66, 4); ln(17, PAP, -44, 60, 0, 78); ln(17, PAP, 44, 60, 0, 78); });
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}

const spot = (o = {}) => ({ x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, r: .5, on: true, pull: true, clean: false, hit: null, ...o });

export class Foes {
  list = []; targets = []; shots = []; arc = 1; speed = 1; tough = 1;
  constructor(scene, fx) {
    this.fx = fx;
    this.ink = inst(scene, new THREE.IcosahedronGeometry(1, 5), 260, { iA: 4, iB: 4 }, mat(/* glsl */`
      attribute vec4 iA,iB;varying vec3 vN,vW;varying vec2 vS;
      void main(){vec3 n=normalize(position);float t=uTime*1.9+iB.x*17.;float w=sin(n.x*3.1+t)*sin(n.y*3.7-t*.8+iB.x)*sin(n.z*2.9+t*.6);
        float r=iA.w*(1.+w*.17*iB.y);vN=normalize(n-.35*iB.y*vec3(cos(n.x*3.1+t),cos(n.y*3.7-t*.8),cos(n.z*2.9+t*.6))*w);vW=iA.xyz+n*r;vS=iB.zw;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`, /* glsl */`
      varying vec3 vN,vW;varying vec2 vS;
      void main(){vec3 v=normalize(uHead-vW),n=normalize(vN);float f=pow(1.-max(dot(n,v),0.),3.);
        vec3 c=vec3(.062,.048,.09);c+=vec3(.05,.045,.09)*smoothstep(.1,.9,n.y);c=mix(c,uRim,f*.6);
        vec3 h=normalize(v+normalize(uSunDir+vec3(.25,1.1,.4)));float s=dot(n,h);c=mix(c,uFoam,smoothstep(.962,.972,s)*.92);
        c=mix(c,vec3(.93,.3,.19),vS.y*.8);c=mix(c,vec3(.95,.36,.2),vS.x*(.35+.25*sin(uTime*70.)));gl_FragColor=vec4(c,1.);}`));
    const disc = new THREE.CircleGeometry(1, 30); { const p = disc.attributes.position; for (let i = 0; i < p.count; i++) { const q = p.getX(i) ** 2 + p.getY(i) ** 2; p.setZ(i, .22 * (1 - q)); } }
    this.mask = inst(scene, disc, 120, { iA: 4, iB: 4, iC: 4 }, mat(/* glsl */`
      attribute vec4 iA,iB,iC;varying vec2 vUv;varying vec3 vN;varying vec2 vS;
      void main(){vec3 f=normalize(iB.xyz),r=normalize(cross(vec3(0,1,.001),f)),u=cross(f,r);float c=cos(iC.w),s=sin(iC.w);vec2 q=mat2(c,s,-s,c)*position.xy;
        float i=iB.w;vUv=(vec2(mod(i,4.),1.-floor(i/4.))+mix(vec2(.03),vec2(.97),uv))*vec2(.25,.5);vN=normalize(f+(r*q.x+u*q.y)*.42);vS=iC.xy;
        gl_Position=projectionMatrix*viewMatrix*vec4(iA.xyz+(r*q.x*iC.z+u*q.y+f*position.z)*iA.w,1.);}`, /* glsl */`
      uniform sampler2D uT;varying vec2 vUv;varying vec3 vN;varying vec2 vS;
      void main(){vec3 c=texture2D(uT,vUv).rgb;float l=smoothstep(-.6,.7,dot(normalize(vN),normalize(uSunDir*.4+vec3(0,.7,.5))));c*=mix(uDim*.4+.6,mix(uKey,vec3(1.),.4),l);
        c=mix(c,vec3(.95,.3,.18),vS.y*.65);c=mix(c,vec3(1.,.62,.4),vS.x*(.22+.2*sin(uTime*70.)));gl_FragColor=vec4(c,1.);}`, { uT: { value: maskTexture() } }));
  }
  clear() { this.list.length = 0; this.targets.length = 0; this.shots.length = 0; }
  get alive() { return this.list.length; }

  spawn(kind, az, o = {}) {
    const e = { kind, t: 0, seed: Math.random() * 10, flash: 0, tell: 0, dead: false, az: az * this.arc, parts: [], ...o };
    const add = (r, hp, x = {}) => { const s = spot({ r, ...x }); s.hp = s.max = hp * this.tough; s.hit = x.hit || ((d, h, a, b, c) => this.damage(e, s, d, h, a, b, c)); e.parts.push(s); this.targets.push(s); return s; };
    const from = polar(e.az, o.dist || (kind === 'klecks' ? 27 : 18), -3.6); e.x = from.x; e.y = from.y; e.z = from.z;
    if (kind === 'klecks') { e.gain = 5; add(.86, 5); e.top = o.top ?? rand(3, 6.5); e.v = o.v || 3.1; if (o.at) { e.x = o.at.x; e.y = o.at.y; e.z = o.at.z; e.t = 1.3; } }
    if (kind === 'gross') { e.gain = 14; add(2.1, 46); e.top = 5; e.v = 1.9; }
    if (kind === 'spucker') { e.gain = 11; add(1.2, 17); e.top = o.top ?? rand(3.5, 7); e.next = 2.4 + rand(1); }
    if (kind === 'laterne') { e.gain = 24; add(1.3, 52); e.top = o.top ?? 5; e.next = 4; for (let i = 0; i < 3; i++) add(1.3, 1, { pull: false, hit: (d, h, a, b, c) => this.clang(e, a, b, c, h) }); }
    if (kind === 'aal') { e.gain = 3; const n = o.n || 13; for (let i = 0; i < n; i++) { const s = add(i ? lerp(.86, .42, i / n) : 1.02, i ? 6 : 14); s.i = i; } e.trail = []; e.dir = o.dir || 1; }
    this.list.push(e); this.fx.splat(from.x, -2.2, from.z, 10, 7, .22); return e;
  }
  clang(e, x, y, z, h) { e.clang = 1; this.game.onClang(x, y, z, h); }
  damage(e, s, d, h, x, y, z) {
    if (!s.on) return; s.hp -= d; s.flash = 1; this.game.onDamage(x, y, z, h);
    if (Math.random() < .35) this.fx.splat(x, y, z, 1, 4, .13);
    if (s.hp > 0) return;
    s.on = false;
    if (e.kind === 'aal') { this.pop(s.x, s.y, s.z, s.r, e.gain, .5); if (e.parts.every(p => !p.on)) { e.dead = true; this.game.onKill(e, s, 6); } else this.game.onKill(e, s, e.gain, true); return; }
    e.dead = true; e.parts.forEach(p => p.on = false); this.pop(s.x, s.y, s.z, s.r, e.gain, 1); this.game.onKill(e, s, e.gain);
    if (e.kind === 'gross') for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; this.spawn('klecks', 0, { at: { x: s.x + Math.cos(a) * 1.8, y: s.y + Math.sin(a) * 1.5, z: s.z }, v: 2.6, top: s.y + Math.sin(a) * 2 }); }
  }
  pop(x, y, z, r, n, k) { const f = this.fx; f.burst(x, y, z, 6 + n * .8 | 0, 5 + r * 4, .16 + r * .12); f.splat(x, y, z, 5 + r * 8 | 0, 5 + r * 3, .12 + r * .16); f.ring(x, y, z, 1.2 + r * 1.7, 'papier', .3 * k + .1); }
  shoot(x, y, z, head, v = 8.5, sx = 0, sy = 0) {
    const s = spot({ x, y, z, r: .28, t: 0, back: false }), dx = head.x - x + sx, dy = head.y - .3 - y + sy, dz = head.z - z, l = Math.hypot(dx, dy, dz); s.vx = dx / l * v; s.vy = dy / l * v; s.vz = dz / l * v; s.hp = 2;
    s.hit = d => { if ((s.hp -= d) <= 0 && s.on) { s.on = false; this.fx.splat(s.x, s.y, s.z, 5, 4, .1); this.game.onShot(s); } }; this.shots.push(s); this.targets.push(s); this.fx.ring(x, y, z, 1.1, 'zinnober', .25);
  }

  update(dt, head, hands, guardR) {
    const G = this.game;
    for (const e of this.list) {
      e.t += dt; const t = e.t, p = e.parts[0]; for (const s of e.parts) s.flash = Math.max(0, (s.flash || 0) - dt * 9);
      const ox = p.x, oy = p.y, oz = p.z;
      if (e.kind === 'klecks' || e.kind === 'gross') {
        if (t < 1.3) e.y = lerp(-3.6, e.top, smooth(0, 1.3, t));
        else { const dx = head.x - e.x, dz = head.z - e.z, d = Math.hypot(dx, dz) || 1, v = e.v * this.speed * dt * (t < 2.3 ? t - 1.3 : 1); e.x += dx / d * v; e.z += dz / d * v; const ty = d > 11 ? e.top : lerp(head.y - .1, e.top, smooth(1.5, 11, d)); e.y += (ty - e.y) * Math.min(1, dt * 2.6);
          if (d < .85 + p.r * .5) { e.dead = true; e.parts.forEach(s => s.on = false); this.fx.splat(e.x, e.y, e.z, 26, 6, .16); G.onHurt(e.kind === 'gross' ? 26 : 13, e); continue; } }
        const w = clamp((Math.hypot(e.x - head.x, e.z - head.z) - 3) / 8, 0, 1), s = Math.sin(t * 1.5 + e.seed) * 1.5 * w, a = e.az * Math.PI / 180; p.x = e.x + Math.cos(a) * s; p.z = e.z + Math.sin(a) * s; p.y = e.y + Math.sin(t * 2.3 + e.seed) * .5 * w;
      } else if (e.kind === 'spucker' || e.kind === 'laterne') {
        const s = smooth(0, 1.5, t); polar(e.az + Math.sin(t * .42 + e.seed) * 9, e.dist || (e.kind === 'laterne' ? 16 : 18), lerp(-3.6, e.top, s) + Math.sin(t * 1.4 + e.seed) * .55, p); p.x += head.x; p.z += head.z;
        e.next -= dt * this.speed; e.tell = smooth(.95, .1, e.next);
        if (e.next < 0) { if (e.kind === 'laterne') { for (let i = -1; i < 2; i++) this.shoot(p.x, p.y, p.z, head, 7.5, i * 1.5, 0); e.next = 4.2; } else { this.shoot(p.x, p.y, p.z, head); e.vol = (e.vol || 0) + 1; e.next = (e.volley || 1) > e.vol % 4 && e.vol % (e.volley || 1) ? .35 : 2.6; } G.onSpit(p.x, p.y, p.z); }
        if (e.kind === 'laterne') { e.clang = Math.max(0, (e.clang || 0) - dt * 6); for (let i = 0; i < 3; i++) { const a = t * 1.25 * (e.az < 0 ? 1 : -1) + i * TAU / 3, q = e.parts[i + 1]; q.x = p.x + Math.sin(a) * 2.35; q.z = p.z + Math.cos(a) * 2.35; q.y = p.y + Math.sin(a * 2 + t) * .25; q.nx = Math.sin(a); q.nz = Math.cos(a); } }
      } else if (e.kind === 'aal') {
        // Kopf schlängelt quer durchs Sichtfeld und kommt dabei näher
        const life = 17 / this.speed, k = t / life, a = e.az + Math.sin(t * .62 * e.dir) * 46 * this.arc * (1 - k * .75), d = lerp(27, 1, Math.pow(clamp(k, 0, 1), 1.35)), y = lerp(-3.6, 4.6, smooth(0, 1.4, t)) + Math.sin(t * 1.35 + e.seed) * 2.1 * (1 - k) - k * 3.1;
        const h = polar(a, d, y, {}); h.x += head.x; h.z += head.z; e.trail.unshift(h); if (e.trail.length > 260) e.trail.pop();
        let acc = 0, j = 0; for (const s of e.parts) { const want = s.i * 1.22; while (j < e.trail.length - 1 && acc < want) { const A = e.trail[j], B = e.trail[j + 1]; acc += Math.hypot(A.x - B.x, A.y - B.y, A.z - B.z); j++; } const q = e.trail[j]; s.hid = acc < want - .4; if (!s.hid) { s.x = q.x; s.y = q.y; s.z = q.z; } }
        const lead = e.parts.find(s => s.on); if (lead && Math.hypot(lead.x - head.x, lead.z - head.z) < 1.3) { this.fx.splat(lead.x, lead.y, lead.z, 14, 6, .16); lead.on = false; G.onHurt(9, e); if (!e.parts.some(s => s.on)) e.dead = true; }
        if (t > life + 9) e.dead = true;
      }
      p.vx = (p.x - ox) / dt; p.vy = (p.y - oy) / dt; p.vz = (p.z - oz) / dt; if (Math.abs(p.vx) > 40 || Math.abs(p.vy) > 60) p.vx = p.vy = p.vz = 0;
    }
    for (const s of this.shots) if (s.on) {
      s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      if (s.back) { for (const e of this.list) for (const q of e.parts) if (q.on && s.on && q !== s && Math.hypot(q.x - s.x, q.y - s.y, q.z - s.z) < q.r + .7) { s.on = false; q.hit(9 * this.game.flock.mods.dmg * (this.game.reflect || 1), 0, s.x, s.y, s.z); this.fx.ring(s.x, s.y, s.z, 2, 'gold', .3); } }
      else {
        for (const h of hands) if (h.guard && s.on) { const cx = h.pos.x + h.dir.x * .62 - s.x, cy = h.pos.y + h.dir.y * .62 - s.y, cz = h.pos.z + h.dir.z * .62 - s.z; if (cx * cx + cy * cy + cz * cz < guardR * guardR) this.reflect(s, h); }
        const dx = s.x - head.x, dy = s.y - (head.y - .3), dz = s.z - head.z; if (!s.back && dx * dx + dy * dy * .55 + dz * dz < .16) { s.on = false; this.fx.splat(s.x, s.y, s.z - .3, 12, 4, .09); G.onHurt(8, s); }
      }
      if (s.t > 7 || s.y < -4) s.on = false;
    }
    this.sweep();
  }
  reflect(s, h) { // zurück zum nächsten Gegner
    let b = null, m = 1e9; for (const e of this.list) for (const q of e.parts) if (q.on && q.pull) { const d = Math.hypot(q.x - s.x, q.y - s.y, q.z - s.z); if (d < m && d > 2) { m = d; b = q; } }
    if (!b && this.whale) b = this.whale.anySeal(); const v = 30; let dx = h.dir.x, dy = h.dir.y, dz = h.dir.z; if (b) { dx = b.x - s.x; dy = b.y - s.y; dz = b.z - s.z; const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l; }
    s.vx = dx * v; s.vy = dy * v; s.vz = dz * v; s.back = true; s.t = 3; s.r = .3; const i = this.targets.indexOf(s); if (i >= 0) this.targets.splice(i, 1); this.fx.ring(s.x, s.y, s.z, .5, 'gold', .3); this.game.onReflect(s, h);
  }
  sweep() {
    const keep = (a, f) => { let j = 0; for (let i = 0; i < a.length; i++) if (f(a[i])) a[j++] = a[i]; a.length = j; };
    keep(this.list, e => !e.dead); keep(this.shots, s => s.on); keep(this.targets, t => t.on);
  }

  draw(head) {
    let n = 0, m = 0; const I = this.ink.a, M = this.mask.a, a = I.iA.array, b = I.iB.array, A = M.iA.array, B = M.iB.array, C = M.iC.array;
    const ball = (x, y, z, r, seed, wob, fl = 0, tell = 0) => { if (n >= 260) return; const j = n++ * 4; a[j] = x; a[j + 1] = y; a[j + 2] = z; a[j + 3] = r; b[j] = seed; b[j + 1] = wob; b[j + 2] = fl; b[j + 3] = tell; };
    const mask = (x, y, z, r, fx, fy, fz, id, fl = 0, tell = 0, asp = 1, rot = 0) => { if (m >= 120) return; const j = m++ * 4; A[j] = x; A[j + 1] = y; A[j + 2] = z; A[j + 3] = r; B[j] = fx; B[j + 1] = fy; B[j + 2] = fz; B[j + 3] = id; C[j] = fl; C[j + 1] = tell; C[j + 2] = asp; C[j + 3] = rot; };
    this.putMask = mask;
    for (const e of this.list) {
      const p = e.parts[0], t = e.t, s = e.seed;
      if (e.kind === 'aal') {
        for (const q of e.parts) if (q.on && !q.hid) { const nx = e.parts[Math.max(0, q.i - 1)], dx = q.i ? nx.x - q.x : q.x - e.parts[1].x, dy = q.i ? nx.y - q.y : q.y - e.parts[1].y, dz = q.i ? nx.z - q.z : q.z - e.parts[1].z; ball(q.x, q.y, q.z, q.r, s + q.i, .7, q.flash * .6);
          if (q.i) { ball(q.x + dx * .45, q.y + dy * .45, q.z + dz * .45, q.r * .8, s - q.i, .5, q.flash * .5); if (nx.on === false) mask(q.x, q.y, q.z, q.r * .8, head.x - q.x, head.y - q.y, head.z - q.z, 6, q.flash); else if (q.i % 2) { const l = Math.hypot(head.x - q.x, head.y - q.y, head.z - q.z); mask(q.x + (head.x - q.x) / l * q.r * .98, q.y + (head.y - q.y) / l * q.r * .98, q.z + (head.z - q.z) / l * q.r * .98, q.r * .56, head.x - q.x, head.y - q.y, head.z - q.z, 6, q.flash); } }
          else { const l = Math.hypot(head.x - q.x, head.y - q.y, head.z - q.z); const ux = (head.x - q.x) / l, uy = (head.y - q.y) / l, uz = (head.z - q.z) / l; mask(q.x + ux * q.r * .95, q.y + uy * q.r * .95, q.z + uz * q.r * .95, q.r * 1.1, ux, uy, uz, 2, q.flash, 0, .92, Math.sin(t * 3) * .2); } }
        continue;
      }
      const dx = head.x - p.x, dy = head.y - p.y, dz = head.z - p.z, l = Math.hypot(dx, dy, dz) || 1, ux = dx / l, uy = dy / l, uz = dz / l, pf = p.flash || 0, r = p.r, sp = Math.hypot(p.vx, p.vz), tx = sp > .1 ? -p.vx / sp : -ux, tz = sp > .1 ? -p.vz / sp : -uz;
      const breathe = 1 + Math.sin(t * 4 + s) * .04 + e.tell * .16;
      ball(p.x, p.y, p.z, r * breathe, s, 1, pf * .7, e.tell * .7);
      if (e.kind !== 'laterne') for (let i = 1; i < (e.kind === 'gross' ? 8 : 5); i++) { const w = Math.sin(t * 3 + i * 1.7 + s) * r * .38, q = i * r * .52; ball(p.x + tx * q + tz * w * .6, p.y - i * r * .2 + w * .5, p.z + tz * q - tx * w * .6, r * (.82 - i * (e.kind === 'gross' ? .09 : .15)), s + i, 1, pf * .4); }
      else for (let i = 0; i < 5; i++) { const q = t * .8 + i; ball(p.x + Math.sin(q * 1.3) * .25, p.y - r * (.5 + i * .36), p.z + Math.cos(q) * .2, r * (.7 - i * .12), s + i, 1, pf * .4); }
      const id = MASKS[e.kind], push = r * .97 * breathe; mask(p.x + ux * push, p.y + uy * push, p.z + uz * push, r * (e.kind === 'laterne' ? .82 : .86), ux, uy * .7, uz, id, pf, e.tell, .94, Math.sin(t * 1.9 + s) * .16 + pf * .15);
      if (e.kind === 'laterne') for (let i = 1; i < 4; i++) { const q = e.parts[i]; mask(q.x, q.y, q.z, 1.36, q.nx, .05, q.nz, 5, (e.clang || 0) * .4); mask(q.x - q.nx * .03, q.y, q.z - q.nz * .03, 1.36, -q.nx, .05, -q.nz, 5); }
    }
    for (const q of this.shots) if (q.on) { const v = Math.hypot(q.vx, q.vy, q.vz) || 1; const f = q.back ? .9 : .25 + .25 * Math.sin(q.t * 22); ball(q.x, q.y, q.z, q.r, q.t, 1.2, 0, q.back ? 1.2 : f); for (let i = 1; i < 4; i++) ball(q.x - q.vx / v * i * .22, q.y - q.vy / v * i * .22, q.z - q.vz / v * i * .22, q.r * (1 - i * .24), i, 1, 0, q.back ? 1.1 : 0); }
    this._n = n; this._m = m; this._ball = ball; this._count = () => [n, m];
  }
  flush() { const [n, m] = this._count(); this.ink.count = n; this.mask.count = m; }
}
