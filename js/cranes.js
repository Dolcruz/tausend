// Der Schwarm. Jeder Kranich ist Leben, Munition und Punkt zugleich.
// Simulation in flachen Arrays, Darstellung in einem einzigen Instanz-Draw-Call.
import * as THREE from 'three';
import { mat } from './palette.js';
import { GOLD, TAU, clamp, frac, lerp } from './util.js';

export const MAX = 1000;
const LOST = 120, CAP = MAX + LOST, NEAR = 14;
export const HOME = 0, OUT = 1, BACK = 2, GUARD = 3, NEW = 4;

export class Flock {
  n = 0; time = 0; lostAt = 0;
  px = new Float32Array(CAP); py = new Float32Array(CAP); pz = new Float32Array(CAP);
  vx = new Float32Array(CAP); vy = new Float32Array(CAP); vz = new Float32Array(CAP);
  size = new Float32Array(CAP); ink = new Float32Array(CAP); roll = new Float32Array(CAP); flap = new Float32Array(CAP); age = new Float32Array(CAP);
  st = new Uint8Array(CAP);
  mods = { speed: 1, dmg: 1, magnet: 1, guard: 1, gold: 0, wash: 1 };
  hits = [0, 0]; out = [0, 0]; wish = 0;
  onHit = null;

  constructor(scene) {
    const g = new THREE.InstancedBufferGeometry(), b = craneGeometry();
    g.setAttribute('position', b.position); g.setAttribute('normal', b.normal); g.setAttribute('aWing', b.wing);
    const at = (n, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(CAP * s), s).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.A = at('iA', 4); this.B = at('iB', 4); this.C = at('iC', 4); this.geo = g;
    this.mesh = new THREE.Mesh(g, mat(/* glsl */`
      attribute float aWing;attribute vec4 iA,iB,iC;varying vec3 vN,vC,vV;varying vec2 vUv;varying float vInk,vGold,vPat;
      void main(){vec3 f=iB.xyz;float ph=iB.w;vec3 r=normalize(cross(f,vec3(0.,1.,.001)));vec3 u=cross(r,f);
        float cr=cos(iC.w),sr=sin(iC.w);vec3 r2=r*cr+u*sr;u=u*cr-r*sr;r=r2;
        vec3 p=position;float w=abs(p.x);float s=sign(p.x);
        float a=sin(ph)*.62+.16,b=sin(ph-.9)*.5;float bend=a*w+b*max(w-.28,0.);p.y+=aWing*bend;p.x*=1.-aWing*abs(a)*.2;p.y-=(1.-aWing)*sin(ph)*.035;
        vec3 n=normal;n=normalize(n-vec3(s*aWing*(a+b*.5),0.,0.)*n.y);
        vN=r*n.x+u*n.y+f*n.z;vUv=position.xz;vInk=iC.x;vGold=iC.z;
        float t=iC.y;vPat=t<.72?0.:t<.82?1.:t<.92?2.:3.;
        vC=mix(uFoam,vec3(1.,.98,.93),.65);
        vec3 q=iA.xyz+(r*p.x+u*p.y+f*p.z)*iA.w;vV=uHead-q;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`, /* glsl */`
      varying vec3 vN,vC,vV;varying vec2 vUv;varying float vInk,vGold,vPat;
      void main(){vec3 n=normalize(vN);if(dot(n,vV)<0.)n=-n;
        vec3 c=vC;if(vPat>.5){vec3 q=vPat<1.5?vec3(.9,.3,.2):vPat<2.5?vec3(.12,.42,.5):vec3(.93,.68,.24);
          vec2 g=abs(fract(vUv*vec2(9.,9.)+.5*step(1.,mod(floor(vUv.y*9.),2.))*vec2(1.,0.))-.5);float d=length(g);c=mix(c,q,.9);c=mix(c,vC,smoothstep(.24,.18,d)*.75);}
        float l=smoothstep(-.7,.8,dot(n,normalize(uSunDir+vec3(0.,.8,0.))));
        c=mix(c,vec3(1.,.76,.26),vGold);
        c*=mix(mix(mix(uDim,vec3(1.),.42),uKey*1.05,l),vec3(1.12),vGold*.7);
        c=mix(c,vec3(.075,.06,.1)+uRim*.22*(1.-l),vInk);
        gl_FragColor=vec4(c,1.);}`, {}, { side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false; scene.add(this.mesh);
    for (let i = 0; i < CAP; i++) { this.C.array[i * 4 + 1] = frac(i * .7548776); this.flap[i] = i * 1.7; this.vz[i] = -1; }
  }
  reset(n) { this.n = 0; for (let i = 0; i < CAP; i++) { this.size[i] = 0; this.ink[i] = 0; } this.gain(n, 0, 3, -2, 5); this.wish = 0; }

  // Neue Kraniche falten sich an einer Stelle auf und fliegen heim
  gain(k, x, y, z, spread = 1.5) {
    k = Math.min(k, MAX - this.n);
    for (let j = 0; j < k; j++) {
      const i = this.n++; this.px[i] = x + (Math.random() - .5) * spread; this.py[i] = y + (Math.random() - .5) * spread; this.pz[i] = z + (Math.random() - .5) * spread;
      this.vx[i] = (Math.random() - .5) * 7; this.vy[i] = Math.random() * 6 + 1; this.vz[i] = (Math.random() - .5) * 7; this.size[i] = .02; this.ink[i] = 0; this.st[i] = NEW; this.age[i] = -Math.random() * .25;
    }
    return k;
  }
  // Verlorene Kraniche färben sich schwarz und stürzen ab
  lose(k, x, y, z) {
    k = Math.min(k, this.n);
    for (let j = 0; j < k; j++) {
      const i = --this.n, d = MAX + this.lostAt; this.lostAt = (this.lostAt + 1) % LOST;
      const near = Math.hypot(this.px[i] - x, this.py[i] - y, this.pz[i] - z) < 6;
      this.px[d] = near ? this.px[i] : x + (Math.random() - .5) * 2; this.py[d] = near ? this.py[i] : y + Math.random(); this.pz[d] = near ? this.pz[i] : z - .8 - Math.random();
      this.vx[d] = (Math.random() - .5) * 6; this.vy[d] = Math.random() * 4 + 1; this.vz[d] = (Math.random() - .5) * 6 - 1; this.size[d] = Math.max(.14, this.size[i]); this.ink[d] = 1; this.age[d] = 0; this.size[i] = 0;
    }
    return k;
  }

  step(dt, hands, targets, head) {
    this.time += dt; const T = this.time, m = this.mods, per = this.n / 2, SPD = 31 * m.speed, RANGE = 46, guardN = Math.min(64, per * .8 | 0);
    this.hits[0] = this.hits[1] = this.out[0] = this.out[1] = 0;
    const { px, py, pz, vx, vy, vz, st, ink, size, age, roll, flap } = this;
    for (const h of hands) { // Basis senkrecht zur Zielrichtung, für Auffächerung und Schild
      const d = h.dir; let rx = -d.z, rz = d.x; const l = Math.hypot(rx, rz) || 1; rx /= l; rz /= l; h.rx = rx; h.rz = rz; h.ux = -rz * d.y; h.uy = rz * d.x - rx * d.z; h.uz = rx * d.y;
      h.hist ??= new Float32Array(192); h.hist.copyWithin(3, 0, 189); h.hist[0] = d.x; h.hist[1] = d.y; h.hist[2] = d.z;
      h.quota = h.send ? Math.min((h.quota || 0) + dt * Math.max(per / 2.1 * m.speed, 34), 12) : 6; // gleichmäßiger Nachschub ergibt ein Band statt eines Klumpens
      if (h.uy < 0) { h.ux = -h.ux; h.uy = -h.uy; h.uz = -h.uz; }
    }
    for (let i = 0; i < this.n; i++) {
      const hi = i & 1, h = hands[hi], k = i >> 1, d = h.dir; let s = st[i], x = px[i], y = py[i], z = pz[i], tx, ty, tz, want = .24, stiff = 5, vmax = 13, seek = false;
      age[i] += dt;
      if (s === NEW) { // aufklappen und trudeln
        vy[i] -= 5 * dt; if (age[i] > .55) s = BACK; want = .3; const q = Math.exp(-1.6 * dt); vx[i] *= q; vz[i] *= q; if (age[i] < 0) want = 0;
        size[i] = lerp(size[i], want, 1 - Math.exp(-7 * dt)); px[i] = x + vx[i] * dt; py[i] = y + vy[i] * dt; pz[i] = z + vz[i] * dt; roll[i] = Math.sin(age[i] * 14 + i) * 1.4 * (1 - age[i]); flap[i] += dt * 26; st[i] = s; continue;
      }
      if (h.guard && k < guardN) { if (s !== GUARD) s = GUARD; } else if (s === GUARD) s = HOME;
      if (s === HOME && h.send && ink[i] < .35 && h.quota >= 1) { h.quota--; s = OUT; age[i] = 0; if (k < NEAR) { vx[i] = d.x * SPD * .7; vy[i] = d.y * SPD * .7; vz[i] = d.z * SPD * .7; } }
      if (s === OUT && !h.send && age[i] > .12) s = BACK;

      if (s === GUARD) { // Fächer aus Kranichen vor der Hand
        const r = .085 * Math.sqrt(k + .6) * m.guard, a = k * GOLD + T * 1.6; const c = Math.cos(a) * r, e = Math.sin(a) * r;
        tx = h.pos.x + d.x * .62 + h.rx * c + h.ux * e; ty = h.pos.y + d.y * .62 + h.uy * e; tz = h.pos.z + d.z * .62 + h.rz * c + h.uz * e;
        want = .15; const q = 1 - Math.exp(-24 * dt), ox = x, oy = y, oz = z; x += (tx - x) * q; y += (ty - y) * q; z += (tz - z) * q;
        px[i] = x; py[i] = y; pz[i] = z; vx[i] = lerp(vx[i], d.x * 3 + (x - ox) / dt * .1, q); vy[i] = lerp(vy[i], d.y * 3 + (y - oy) / dt * .1, q); vz[i] = lerp(vz[i], d.z * 3 + (z - oz) / dt * .1, q);
        ink[i] = Math.max(0, ink[i] - dt * 3); size[i] = lerp(size[i], want, 1 - Math.exp(-14 * dt)); roll[i] *= .9; flap[i] += dt * 20; st[i] = s; continue;
      }
      if (s === OUT) {
        this.out[hi]++;
        const wx = x - h.pos.x, wy = y - h.pos.y, wz = z - h.pos.z, dist = Math.sqrt(wx * wx + wy * wy + wz * wz);
        const hi3 = Math.min(63, dist * .0095 / dt | 0) * 3, Dx = h.hist[hi3], Dy = h.hist[hi3 + 1], Dz = h.hist[hi3 + 2], al = wx * Dx + wy * Dy + wz * Dz; // ferne Kraniche folgen der Hand verzögert, das ergibt die Peitsche
        const la = Math.max(al, .4) + 5.5, sp = .16 + .021 * la, a = k * GOLD + T * 5, c = Math.cos(a) * sp * (.4 + frac(k * .618) * 1.4), e = Math.sin(a) * sp * (.4 + frac(k * .618) * 1.4);
        tx = h.pos.x + Dx * la + h.rx * c + h.ux * e; ty = h.pos.y + Dy * la + h.uy * e; tz = h.pos.z + Dz * la + h.rz * c + h.uz * e;
        stiff = clamp(9.5 - dist * .13, 4.2, 9.5); vmax = SPD * (.84 + .32 * frac(k * .381)); seek = true; want = Math.min(.17 + dist * .03, 1);
        // Treffer und leichter Sog zum nächsten Ziel
        let best = 1e9, bt = null;
        for (let j = 0; j < targets.length; j++) { const t = targets[j]; if (!t.on) continue; const ax = t.x - x, ay = t.y - y, az = t.z - z, q = ax * ax + ay * ay + az * az - t.r * t.r; if (q < best) { best = q; bt = t; } }
        if (bt) {
          if (best < .12 + SPD * dt * .5 * bt.r) {
            const gold = m.gold && k % m.gold === 0;
            this.hits[hi]++; bt.hit(m.dmg * (gold ? 5 : 1) * (this.wish > 0 ? 3 : 1), hi, x, y, z, vx[i], vy[i], vz[i]);
            s = BACK; age[i] = 0; ink[i] = bt.clean ? 0 : 1; const v = SPD * .45;
            vx[i] = -vx[i] * .25 + (Math.random() - .5) * v; vy[i] = Math.random() * v * .8; vz[i] = -vz[i] * .25 + (Math.random() - .5) * v;
          } else if (bt.pull) {
            const R = (2.1 + bt.r * .5) * m.magnet * (bt.lure || 1); if (best < R * R + 2 * R * bt.r) { const f = .62; const w = Math.sqrt(Math.max(best, 0)) / SPD; tx = lerp(tx, bt.x + bt.vx * w, f); ty = lerp(ty, bt.y + bt.vy * w, f); tz = lerp(tz, bt.z + bt.vz * w, f); stiff = 13; }
          }
        }
        if (age[i] > (1.1 + .4 * frac(k * .73)) / m.speed || dist > RANGE || y < -3.4) { s = BACK; age[i] = 0; }
      } else {
        // Zuhause: ein paar Kraniche umkreisen die Hand, der Rest zieht als Wirbel über der Bühne
        if (k < NEAR) { const r = .15 + .035 * (k % 4), a = T * (2.4 + (k % 3) * .4) + k * GOLD, up = Math.sin(a * .7 + k) * .1; tx = h.pos.x + Math.cos(a) * r; ty = h.pos.y + .04 + up; tz = h.pos.z + Math.sin(a) * r; want = .075; stiff = 9; vmax = s === BACK ? 24 : 9; }
        else { const q = (k - NEAR) / 486, R = 3.7 + 6.5 * Math.sqrt(q), a = T * (2.5 / R + .12) + k * GOLD * .5 + hi * Math.PI; tx = head.x + Math.cos(a) * R; tz = head.z + Math.sin(a) * R; ty = 3.9 + 3.6 * frac(k * .618) + R * .16 + Math.sin(T * 1.1 + k) * .35; want = .25; stiff = 3.2; vmax = s === BACK ? 27 : 7; }
        const q = (tx - x) ** 2 + (ty - y) ** 2 + (tz - z) ** 2;
        if (s === BACK) { if (age[i] > .25) ink[i] = Math.max(.1, ink[i] - dt * 2.2); if (age[i] < .22) stiff = .8; if (q < (k < NEAR ? .5 : 12)) s = HOME; seek = q > 30; } else ink[i] = Math.max(0, ink[i] - dt * 4 * m.wash);
      }
      let dx = tx - x, dy = ty - y, dz = tz - z; const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1, v = seek ? vmax : Math.min(vmax, l * (k < NEAR ? 9 : 3.4) + .4);
      dx *= v / l; dy *= v / l; dz *= v / l;
      const q = 1 - Math.exp(-stiff * dt), ax = dx - vx[i], az = dz - vz[i]; vx[i] += ax * q; vy[i] += (dy - vy[i]) * q; vz[i] += az * q;
      if (k >= NEAR || s === BACK) { const hx = x - head.x, hy = y - head.y, hz = z - head.z, hd = hx * hx + hy * hy + hz * hz; if (hd < 1.1) { const f = (1.1 - hd) * 60 * dt / Math.sqrt(hd + .01); vx[i] += hx * f; vy[i] += Math.abs(hy) * f + f * .4; vz[i] += hz * f; } } // Gesicht frei halten
      px[i] = x + vx[i] * dt; py[i] = y + vy[i] * dt; pz[i] = z + vz[i] * dt;
      const sp = Math.hypot(vx[i], vz[i]) || 1; roll[i] = lerp(roll[i], clamp((ax * -vz[i] + az * vx[i]) / sp * .09, -1.2, 1.2), 1 - Math.exp(-8 * dt));
      size[i] = lerp(size[i], want, 1 - Math.exp(-8 * dt)); flap[i] += dt * (s === OUT ? 25 : 12 + (k % 5)); st[i] = s;
    }
    for (let i = MAX; i < CAP; i++) if (size[i] > 0) { age[i] += dt; vy[i] -= 6 * dt; const q = Math.exp(-1.2 * dt); vx[i] *= q; vz[i] *= q; px[i] += vx[i] * dt + Math.sin(age[i] * 9 + i) * dt * 1.2; py[i] += vy[i] * dt; pz[i] += vz[i] * dt; roll[i] += dt * 7; flap[i] += dt * 9; if (age[i] > 1.8) size[i] = 0; }
    if (this.wish > 0) this.wish -= dt;
  }
  draw() {
    const a = this.A.array, b = this.B.array, c = this.C.array; let o = 0; const G = this.mods.gold, W = this.wish > 0;
    const put = i => { const j = o * 4, l = Math.hypot(this.vx[i], this.vy[i], this.vz[i]) || 1, ph = this.flap[i] % TAU; a[j] = this.px[i]; a[j + 1] = this.py[i]; a[j + 2] = this.pz[i]; a[j + 3] = this.size[i]; b[j] = this.vx[i] / l; b[j + 1] = this.vy[i] / l; b[j + 2] = this.vz[i] / l; b[j + 3] = ph; c[j] = Math.min(1, this.ink[i]); c[j + 1] = frac(i * .7548776); c[j + 2] = i < MAX && (W || (G && (i >> 1) % G === 0)) ? 1 : 0; c[j + 3] = this.roll[i]; o++; };
    for (let i = 0; i < this.n; i++) put(i); for (let i = MAX; i < CAP; i++) if (this.size[i] > 0) put(i);
    this.geo.instanceCount = o; for (const t of [this.A, this.B, this.C]) { t.clearUpdateRanges(); t.addUpdateRange(0, o * 4); t.needsUpdate = true; }
  }
}

// Origami-Kranich, Flügelspannweite etwa 1.1, Flugrichtung +Z
function craneGeometry() {
  const P = [], N = [], W = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  const tri = (p, q, r, w = [0, 0, 0]) => { a.set(...p); b.set(...q); c.set(...r); n.subVectors(b, a).cross(c.sub(a)).normalize(); if (n.y < 0) n.negate(); [p, q, r].forEach((v, i) => { P.push(...v); N.push(n.x, n.y, n.z); W.push(w[i]); }); };
  const top = [0, .11, 0], keel = [0, -.1, .02], nf = [0, .02, .2], nb = [0, .02, -.2];
  for (const s of [-1, 1]) {
    const side = [s * .075, .03, 0];
    tri(top, side, nf); tri(top, side, nb); tri(keel, side, nf); tri(keel, side, nb);
    const nt = [0, .3, .47]; tri(nf, nt, [s * .04, .02, .1]); tri([0, .1, .1], nt, [s * .04, .02, .1]);
    tri(nt, [0, .2, .62], [s * .018, .25, .46]);
    const tt = [0, .27, -.56]; tri(nb, tt, [s * .045, .02, -.08]); tri([0, .1, -.08], tt, [s * .045, .02, -.08]);
    const rf = [s * .035, .07, .15], rb = [s * .035, .07, -.17], mf = [s * .3, .085, .13], mb = [s * .29, .07, -.16], tip = [s * .6, .06, -.1];
    tri(rf, mf, rb, [0, 1, 0]); tri(rb, mf, mb, [0, 1, 1]); tri(mf, tip, mb, [1, 1, 1]);
  }
  const f = (x, s) => new THREE.Float32BufferAttribute(x, s); return { position: f(P, 3), normal: f(N, 3), wing: f(W, 1) };
}
