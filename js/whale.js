// Der Tintenwal: 36 Meter, schwimmt entlang einer Bahn. Jedes gebrochene Siegel verwandelt Tinte in Papier.
import * as THREE from 'three';
import { mat } from './palette.js';
import { clamp, lerp, polar, smooth, TAU } from './util.js';

const LEN = 36, SP = 16, KEY = [[0, .4], [.03, 1.65], [.1, 2.85], [.22, 3.75], [.36, 3.8], [.5, 3.15], [.65, 2.1], [.8, 1.1], [.92, .5], [1, .42]];
const width = t => { for (let i = 1; i < KEY.length; i++) if (t <= KEY[i][0]) { const a = KEY[i - 1], b = KEY[i], k = (t - a[0]) / (b[0] - a[0]); return lerp(a[1], b[1], k * k * (3 - 2 * k)); } return .4; };
const section = (t, a) => { const w = width(t), s = Math.sin(a), c = Math.cos(a), hy = t > .6 ? lerp(.92, 1.15, (t - .6) / .4) : .92; return [s * w, c * w * hy * (c < 0 ? lerp(.98, 1, t) : .86) + (t < .3 ? -.35 * (1 - t / .3) : 0)]; };
// Siegel: Position entlang des Körpers, Winkel um den Körper (0 = Rücken, PI = Bauch)
const SEALS = [[.2, 1.75], [.2, -1.75], [.35, 1.5], [.35, -1.5], [.5, 1.8], [.5, -1.8], [.65, 1.5], [.65, -1.5], [.012, 0]];

function geometry() {
  const P = [], I = [], X = [], R = 46, S = 26;
  const v = (x, y, dz, t, k) => { P.push(x, y, dz); X.push(t, k); return P.length / 3 - 1; };
  for (let i = 0; i <= R; i++) for (let j = 0; j <= S; j++) { const t = Math.pow(i / R, 1.15), [x, y] = section(t, j / S * TAU); v(x, y, 0, t, 0); if (i && j) { const a = (i - 1) * (S + 1) + j - 1, b = a + S + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } }
  const fin = (pts, k) => { const base = P.length / 3; pts.forEach(p => v(p[0], p[1], p[2], p[3], k)); for (const f of THREE.ShapeUtils.triangulateShape(pts.map(p => new THREE.Vector2(p[4], p[5])), [])) I.push(base + f[0], base + f[1], base + f[2]); };
  for (const s of [-1, 1]) { // Fluke, Brustflosse, dazu je ein Rückenfinnenstück
    const F = [[0, -1.2], [1.4, -.6], [3.1, .5], [4.9, 2.2], [4.5, 2.3], [2.9, 1.7], [1.2, 1.55], [0, 2.1]]; fin(F.map(([x, z]) => [s * x, .12 + x * .05, z + .6, 1, x, z]), 1);
    const B = [[0, -1], [1.7, -.7], [4.2, .6], [6.6, 2.7], [7.4, 4.1], [6.7, 4], [5.2, 3], [3.4, 2.4], [1.6, 1.7], [0, 1.4]]; fin(B.map(([x, z]) => [s * (2.8 + x * .82), -1.4 - x * .42, z, .27, x, z]), 2);
  }
  fin([[0, -1], [.9, .4], [1.05, .9], [.6, .95], [0, 1.6]].map(([y, z]) => [0, 1.75 + y, z, .62, z, y]), 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(X, 2)); g.setIndex(I); return g;
}

export class Whale {
  on = false; seals = []; spine = Array.from({ length: SP + 1 }, () => new THREE.Vector3());
  constructor(scene, foes, fx) {
    this.foes = foes; this.fx = fx; foes.whale = this; this.pur = Array.from({ length: 9 }, () => new THREE.Vector4(0, 0, 0, 0));
    this.u = { uSp: { value: this.spine }, uPur: { value: this.pur }, uSwim: { value: 0 }, uAll: { value: 0 }, uHurt: { value: 0 } };
    this.mesh = new THREE.Mesh(geometry(), mat(/* glsl */`
      uniform vec3 uSp[${SP + 1}];uniform float uSwim;attribute vec2 aT;varying vec3 vL,vW,vN;varying float vK;
      vec3 cat(float t,out vec3 d){float x=clamp(t,0.,.9999)*${SP}.;int i=int(x);float f=x-float(i);vec3 b=uSp[i],c=uSp[i+1],a=i>0?uSp[i-1]:2.*b-c,e=i<${SP - 1}?uSp[i+2]:2.*c-b;
        d=.5*((c-a)+2.*(2.*a-5.*b+4.*c-e)*f+3.*(-a+3.*b-3.*c+e)*f*f);return .5*(2.*b+(c-a)*f+(2.*a-5.*b+4.*c-e)*f*f+(-a+3.*b-3.*c+e)*f*f*f);}
      vec3 place(vec3 p,float t){vec3 d,c=cat(t,d);d=normalize(d);vec3 r=normalize(cross(vec3(0,1,0),d)),u=cross(d,r);return c+r*p.x+u*p.y+d*p.z;}
      void main(){vK=aT.y;vec3 p=position;float t=aT.x;
        if(vK>1.5&&vK<2.5){p.y+=sin(uSwim*.9-.6)*(abs(p.x)-2.3)*.24;}
        vec3 w=place(p,t);vL=vec3(position.xy,t*${LEN}.+position.z);vW=w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
        vec3 d,c=cat(t,d);vN=vK>.5?vec3(0,1,0):normalize(w-c);}`, /* glsl */`
      uniform vec4 uPur[9];uniform float uAll,uHurt;varying vec3 vL,vW,vN;varying float vK;
      void main(){vec3 v=normalize(uHead-vW),n=normalize(vN);if(vK>.5&&dot(n,v)<0.)n=-n;
        float ns=vn(vL*1.1)*1.5+vn(vL*3.7)*.55,p=-9.;for(int i=0;i<9;i++){p=max(p,uPur[i].w-distance(vL,uPur[i].xyz)-ns);}p=max(p,uAll*46.-vL.z-ns*2.);
        // Papierseite: petrolblauer Rücken mit Schuppenmuster, cremefarbener Bauch mit Kehlfurchen
        float belly=smoothstep(.12,-.12,vL.y+.35-vL.z*.022);if(vK>.5)belly=0.;
        vec2 g=vec2(atan(vL.x,vL.y+.4)*4.4,vL.z*1.5);float row=floor(g.y);vec2 q=vec2(fract(g.x+.5*mod(row,2.))-.5,fract(g.y));float rr=length(q*vec2(1.9,1.));float arcs=smoothstep(.07,.03,abs(rr-.85))+smoothstep(.07,.03,abs(rr-.5));arcs*=step(vK,.5)*smoothstep(70.,25.,distance(uHead,vW));
        vec3 back=mix(vec3(.1,.4,.47),uFoam,clamp(arcs,0.,1.)*.62);if(vK>.5)back=mix(vec3(.1,.4,.47),vec3(.88,.28,.18),smoothstep(3.4,5.,abs(vL.x)));
        vec3 bel=uFoam*(vL.z<15.?1.-.2*smoothstep(.36,.5,abs(fract(vL.x*2.1)-.5)):1.);vec3 pap=mix(back,bel,belly);
        float l=smoothstep(-.6,.8,dot(n,normalize(uSunDir+vec3(0,.7,0))));pap*=mix(uDim,uKey,l);pap*=.88+.24*texture2D(uPaper,vL.xz*.22+vL.y*.1).r;
        float f=pow(1.-max(dot(n,v),0.),2.6);vec3 ink=vec3(.06,.046,.085)+vec3(.04,.036,.07)*smoothstep(-.2,.9,n.y);ink=mix(ink,uRim,f*.62);
        float gl=dot(n,normalize(v+normalize(uSunDir+vec3(.2,1.2,.3))));ink=mix(ink,uFoam,smoothstep(.985,.99,gl+vn(vL*2.+uTime*.6)*.012)*.7);ink=mix(ink,vec3(.93,.3,.19),uHurt*.4);
        vec3 c=mix(ink,pap,smoothstep(-.03,.03,p));c=mix(c,vec3(1.,.42,.2),smoothstep(.35,.0,abs(p+.05))*step(uAll,.999)*step(-8.,p));
        vec3 e=vL-vec3(sign(vL.x)*2.85,-.6,3.9);float ed=length(e);float px=max(fwidth(ed),.01);if(vK<.5){c=mix(c,vec3(.98,.93,.82),smoothstep(.66+px,.66-px,ed));c=mix(c,vec3(.06,.05,.09),smoothstep(.44+px,.44-px,ed));c=mix(c,mix(vec3(.93,.28,.17),vec3(.98,.93,.82),uAll),smoothstep(.17+px,.17-px,length(e-vec3(0,.1,-.08))));}
        gl_FragColor=vec4(c,1.);}`, this.u, { side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh);
  }
  begin(hp, arc) {
    this.on = true; this.mesh.visible = true; this.s = 0; this.pass = -1; this.t = 0; this.v = 8.5; this.arc = arc; this.hp = hp; this.broken = 0; this.final = false; this.free = false; this.u.uAll.value = 0; this.pur.forEach(p => p.w = -99);
    this.seals = SEALS.map(([t, a], i) => { const s = { t, a, i, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, r: i === 8 ? 1.25 : .98, on: false, pull: true, lure: 1.7, open: i < 8, hp: i === 8 ? hp * 2.6 : hp, flash: 0 }; s.max = s.hp; s.hit = (d, h, x, y, z) => this.hurt(s, d, h, x, y, z); return s; });
    this.nextPass();
  }
  end() { this.on = false; this.mesh.visible = false; for (const s of this.seals) s.on = false; }
  anySeal() { return this.on ? this.seals.find(s => s.on && s.y > -1) : null; }
  path(pts) { this.curve = new THREE.CatmullRomCurve3(pts.map(([az, d, y]) => { const p = polar(az * (Math.abs(az) < 95 ? lerp(this.arc, 1, .35) : 1), d, y); return new THREE.Vector3(p.x, p.y, p.z); }), false, 'centripetal'); this.curve.arcLengthDivisions = 300; this.curve.updateArcLengths(); this.total = this.curve.getLength(); this.s = 0; }
  nextPass() {
    this.pass++; const A = [
      [[-62, 50, -13], [-46, 42, 1], [-24, 33, 10], [2, 29, 11.5], [28, 32, 8], [46, 40, -3], [60, 50, -15]],
      [[-6, 74, -13], [-4, 58, 2], [0, 40, 10], [6, 20, 12.5], [120, 14, 13], [165, 40, 8], [172, 70, -14]],
      [[64, 46, -13], [50, 36, 1], [28, 26, 7], [0, 23, 8.5], [-28, 26, 9.5], [-52, 36, 2], [-66, 48, -14]],
      [[-30, 62, -14], [-20, 46, 1], [6, 34, 12], [30, 27, 9], [70, 26, 9.5], [118, 32, 5], [140, 46, -14]],
      [[34, 62, -14], [22, 46, 1], [-6, 34, 12], [-30, 27, 9], [-70, 26, 9.5], [-118, 32, 5], [-140, 46, -14]]];
    if (this.free) this.path([[-70, 60, -14], [-40, 44, 4], [-8, 34, 15], [10, 18, 17], [100, 18, 17], [170, 34, 15], [-120, 34, 14], [-60, 34, 13], [-20, 36, 13], [20, 40, 11], [60, 60, 0], [70, 80, -16]]);
    else if (this.final) { this.path([[0, 88, -13], [0, 74, 1], [0, 60, 7], [0, 44, 7], [0, 24, 6], [0, 9, 7.5], [180, 14, 10], [180, 44, 2], [180, 70, -15]]); }
    else this.path(A[this.pass % A.length]);
    this.v = this.final && !this.free ? 6.2 : this.free ? 9.5 : 8.6; this.dropped = 0; this.out = false; this.dived = false; this.slammed = false; this.game.onWhaleCall(this);
  }
  hurt(s, d, h, x, y, z) {
    if (!s.on) return; s.hp -= d; s.flash = 1; this.u.uHurt.value = Math.min(1, this.u.uHurt.value + .06); this.game.onDamage(x, y, z, h); if (Math.random() < .3) this.fx.splat(x, y, z, 1, 5, .2);
    if (s.hp > 0) return; s.on = false; s.open = false; this.broken++;
    const [lx, ly] = section(s.t, s.a); this.pur[s.i].set(lx, ly, s.t * LEN, 0); s.grow = 1;
    this.fx.burst(s.x, s.y, s.z, 46, 12, .42); this.fx.splat(s.x, s.y, s.z, 26, 11, .36); this.fx.ring(s.x, s.y, s.z, 8, 'zinnober', .7); this.fx.ring(s.x, s.y, s.z, 5, 'papier', .5);
    if (this.broken === 8) this.final = true;
    if (this.broken === 9) { this.free = true; this.purge = 0; }
    this.game.onSeal(this, s);
  }
  world(t, a, out, lift = 1.02) { // gleiche Rechnung wie im Shader
    const x = clamp(t, 0, .9999) * SP, i = x | 0, f = x - i, S = this.spine, b = S[i], c = S[i + 1]; const px = lerp(b.x, c.x, f), py = lerp(b.y, c.y, f), pz = lerp(b.z, c.z, f); let dx = c.x - b.x, dy = c.y - b.y, dz = c.z - b.z; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    let rx = dz, rz = -dx; const q = Math.hypot(rx, rz) || 1; rx /= q; rz /= q; const ux = dy * rz, uy = dz * rx - dx * rz, uz = -dy * rx; let [w, h] = section(t, a); w *= lift; h *= lift;
    const nx = rx * w + ux * h, ny = uy * h, nz = rz * w + uz * h; out.nx = nx; out.ny = ny; out.nz = nz; if (t < .03) { out.nx = -dx; out.ny = -dy; out.nz = -dz; out.x = px - dx * .5; out.y = py - dy * .5; out.z = pz - dz * .5; } else { out.x = px + nx; out.y = py + ny; out.z = pz + nz; }
  }
  update(dt, head) {
    if (!this.on) return; this.t += dt; this.s += this.v * dt; this.u.uSwim.value += dt * 1.6; this.u.uHurt.value *= Math.exp(-5 * dt);
    for (let i = 0; i <= SP; i++) { const s = this.s - i / SP * LEN, u = clamp(s / this.total, 0, 1), p = this.spine[i]; this.curve.getPointAt(u, p); if (s < 0) { p.y += s * .5; p.z += s * .85; } if (s > this.total) { p.y -= (s - this.total) * .5; p.x += (s - this.total) * .5; } const k = i / SP; p.y += Math.sin(this.u.uSwim.value - k * 4.2) * (k * k * 2.1 + .12); }
    const H = this.spine[0], T = this.spine[SP], G = this.game;
    if (!this.out && H.y > -2) { this.out = true; this.splash(H); G.onBreach(this); } if (this.out && !this.dived && H.y < -2 && this.s > this.total * .5) { this.dived = true; this.splash(H); G.onBreach(this); }
    for (const s of this.seals) {
      const ox = s.x, oy = s.y, oz = s.z; this.world(s.t, s.a, s); s.vx = (s.x - ox) / dt; s.vy = (s.y - oy) / dt; s.vz = (s.z - oz) / dt; s.flash = Math.max(0, s.flash - dt * 9);
      if (s.i === 8 && this.final && !this.free) s.open = true; const want = s.open && s.hp > 0 && s.y > -1.5; if (want && !s.on) { s.on = true; this.foes.targets.push(s); } else if (!want) s.on = false;
      if (s.grow !== undefined) this.pur[s.i].w = Math.min(8.6, this.pur[s.i].w + dt * 7);
    }
    if (this.free) { this.purge += dt; this.u.uAll.value = smooth(.4, 4.4, this.purge); }
    // Angriffe
    if (!this.free) {
      this.dropped -= dt * G.whaleRate; if (this.dropped < 0 && H.y > 2 && this.s < this.total * .78) { this.dropped = 1.75; const k = Math.random();
        const m = this.spine[4 + (k * 5 | 0)]; if (Math.random() < .55) this.foes.spawn('klecks', 0, { at: { x: m.x, y: m.y - 3, z: m.z }, top: 4 + k * 2, v: 3.4 }); else { this.foes.shoot(H.x, H.y - 1.5, H.z, head, 10); G.onSpit(H.x, H.y, H.z); } }
      if (this.final && !this.slammed && Math.hypot(H.x - head.x, H.z - head.z) < 10) { this.slammed = true; G.onSlam(this); }
    }
    if (T.y < -9 && this.s > LEN + 10) this.nextPass();
    this.foes.targets = this.foes.targets.filter(t => t.on);
  }
  splash(p) { this.fx.burst(p.x, -1.5, p.z, 60, 15, .6, ['papier', 'papier', 'petrol']); this.fx.ring(p.x, -.5, p.z, 11, 'papier', .8); this.fx.ring(p.x, 0, p.z, 7, 'petrol', .6); }
  draw(head) {
    if (!this.on) return; const M = this.foes.putMask, t = this.t;
    for (const s of this.seals) if (s.open && s.hp > 0 && (s.i < 8 || this.final)) { const d = 1 + .07 * Math.sin(t * 6 + s.i), hp = 1 - s.hp / s.max; M(s.x, s.y, s.z, s.r * d, s.nx, s.ny, s.nz, 7, s.flash * .8, hp * .3, 1, hp * 2 + t * (s.i === 8 ? .6 : 0)); }
  }
}
