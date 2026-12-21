// Papierschnipsel, Tintenspritzer, Stoßringe und Zahlen. Alles instanziert.
import * as THREE from 'three';
import { mat } from './palette.js';
import { lerp } from './util.js';

const inst = (scene, base, cap, attrs, m) => {
  const g = new THREE.InstancedBufferGeometry(); if (base.index) g.setIndex(base.index); g.setAttribute('position', base.attributes.position); if (base.attributes.uv) g.setAttribute('uv', base.attributes.uv); if (base.attributes.normal) g.setAttribute('normal', base.attributes.normal);
  const o = {}; for (const [n, s] of Object.entries(attrs)) { o[n] = new THREE.InstancedBufferAttribute(new Float32Array(cap * s), s).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, o[n]); }
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; scene.add(mesh);
  return { mesh, a: o, cap, set count(n) { g.instanceCount = n; mesh.visible = n > 0; for (const k in o) { o[k].clearUpdateRanges(); o[k].addUpdateRange(0, n * o[k].itemSize); o[k].needsUpdate = true; } } };
};
export { inst };

const COL = { papier: [1, .96, .87], zinnober: [.89, .27, .17], petrol: [.12, .42, .48], gold: [.96, .72, .26], tinte: [.07, .055, .1] };

export class Fx {
  parts = []; rings = []; nums = []; at = 0;
  constructor(scene, font) {
    this.cap = 520;
    for (let i = 0; i < this.cap; i++) this.parts.push({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0, max: 1, c: COL.papier, spin: 0, wet: false });
    this.scr = inst(scene, new THREE.PlaneGeometry(1, 1, 2, 1), this.cap, { iA: 4, iB: 4, iC: 3 }, mat(/* glsl */`
      attribute vec4 iA,iB;attribute vec3 iC;varying vec3 vC;varying vec3 vN;
      void main(){vec3 p=position;p.z+=abs(p.x)*.5;float a=iB.w;vec3 k=normalize(iB.xyz+.001);p=p*cos(a)+cross(k,p)*sin(a)+k*dot(k,p)*(1.-cos(a));vec3 n=vec3(0,0,1);n=n*cos(a)+cross(k,n)*sin(a)+k*dot(k,n)*(1.-cos(a));vN=n;vC=iC;
      gl_Position=projectionMatrix*viewMatrix*vec4(iA.xyz+p*iA.w,1.);}`, /* glsl */`varying vec3 vC,vN;void main(){float l=.5+.5*abs(dot(normalize(vN),normalize(uSunDir+vec3(0,.6,0))));gl_FragColor=vec4(vC*mix(uDim,uKey,l),1.);}`, {}, { side: THREE.DoubleSide }));
    this.drop = inst(scene, new THREE.IcosahedronGeometry(1, 1), this.cap, { iA: 4, iB: 4 }, mat(/* glsl */`
      attribute vec4 iA,iB;varying vec3 vN,vW;void main(){vec3 f=normalize(iB.xyz+vec3(0,.0001,0));float st=iB.w;vec3 p=position;float d=dot(p,f);p+=f*d*st;p*=iA.w/(1.+st*.35);vW=iA.xyz+p;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`, /* glsl */`
      varying vec3 vN,vW;void main(){vec3 v=normalize(uHead-vW),n=normalize(vN);float f=pow(1.-max(dot(n,v),0.),2.5);gl_FragColor=vec4(mix(vec3(.07,.055,.1),uRim,f*.55),1.);}`));
    this.rng = inst(scene, new THREE.RingGeometry(.9, 1, 48, 1), 24, { iA: 4, iB: 4 }, mat(/* glsl */`
      attribute vec4 iA,iB;varying vec3 vC;void main(){vec3 f=normalize(uHead-iA.xyz),r=normalize(cross(vec3(0,1,0),f)),u=cross(f,r);float R=length(position.xy);vec2 q=position.xy/R*(1.-step(R,.95)*.13*iB.w*iB.w);vC=iB.xyz;gl_Position=projectionMatrix*viewMatrix*vec4(iA.xyz+(r*q.x+u*q.y)*iA.w,1.);}`, /* glsl */`varying vec3 vC;void main(){gl_FragColor=vec4(vC,1.);}`, {}, { side: THREE.DoubleSide }));
    // Ziffern
    const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const x = c.getContext('2d'); x.font = `92px ${font}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; [...'0123456789+'].forEach((d, i) => x.fillText(d, i * 88 + 44, 66));
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4;
    this.dig = inst(scene, new THREE.PlaneGeometry(.72, 1.05), 120, { iA: 4, iB: 4, iC: 4 }, mat(/* glsl */`
      attribute vec4 iA,iB,iC;varying vec2 vUv;varying vec4 vC;void main(){vUv=vec2((iB.x*88.+uv.x*88.)/1024.,uv.y);vC=iC;vec3 f=normalize(uHead-iA.xyz);if(iB.w>.5)f=normalize(vec3(0.,.42,.9));vec3 r=normalize(cross(vec3(0,1,0),f)),u=cross(f,r);
      gl_Position=projectionMatrix*viewMatrix*vec4(iA.xyz+(r*(position.x+iB.y)+u*position.y)*iA.w,1.);}`, /* glsl */`uniform sampler2D uT;varying vec2 vUv;varying vec4 vC;void main(){float a=texture2D(uT,vUv).a*vC.a;if(a<.02)discard;gl_FragColor=vec4(vC.rgb,a);}`, { uT: { value: t } }, { transparent: true, depthWrite: false }));
    this.dig.mesh.renderOrder = 30;
  }
  emit(x, y, z, vx, vy, vz, s, life, color, wet = false) { const p = this.parts[this.at]; this.at = (this.at + 1) % this.cap; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.s = s; p.life = p.max = life; p.c = COL[color]; p.wet = wet; p.spin = Math.random() * 6; }
  burst(x, y, z, n, speed, size, colors = ['papier', 'papier', 'zinnober', 'petrol'], wet = false) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, u = Math.random() * 2 - 1, q = Math.sqrt(1 - u * u), v = speed * (.35 + Math.random()); this.emit(x, y, z, Math.cos(a) * q * v, u * v + speed * .35, Math.sin(a) * q * v, size * (.5 + Math.random()), .7 + Math.random() * .9, colors[i % colors.length], wet); } }
  splat(x, y, z, n, speed, size) { this.burst(x, y, z, n, speed, size, ['tinte'], true); }
  ring(x, y, z, size, color = 'papier', life = .4) { if (this.rings.length < 24) this.rings.push({ x, y, z, size, c: COL[color], t: 0, life }); }
  number(x, y, z, n) { if (this.nums.length < 16) this.nums.push({ x, y, z, s: '+' + n, t: 0 }); }
  step(dt) {
    for (const p of this.parts) if (p.life > 0) { p.life -= dt; const k = Math.exp(-(p.wet ? .5 : 2.6) * dt); p.vx *= k; p.vz *= k; p.vy = p.vy * k - (p.wet ? 13 : 3.2) * dt; if (!p.wet) { p.vx += Math.sin(p.life * 7 + p.spin) * dt * 5; } p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
    for (let i = this.rings.length; i--;) if ((this.rings[i].t += dt / this.rings[i].life) > 1) this.rings.splice(i, 1);
    for (let i = this.nums.length; i--;) if ((this.nums[i].t += dt / 1.1) > 1) this.nums.splice(i, 1);
  }
  draw(count, banner) {
    let a = 0, b = 0; const S = this.scr.a, D = this.drop.a;
    for (const p of this.parts) if (p.life > 0) {
      const f = Math.min(1, p.life / p.max * 2.2);
      if (p.wet) { const v = Math.hypot(p.vx, p.vy, p.vz); D.iA.array.set([p.x, p.y, p.z, p.s * f], b * 4); D.iB.array.set([p.vx, p.vy, p.vz, Math.min(2.6, v * .13)], b * 4); b++; }
      else { S.iA.array.set([p.x, p.y, p.z, p.s * f], a * 4); S.iB.array.set([Math.sin(p.spin), .6, Math.cos(p.spin * 2), p.spin + p.life * 7], a * 4); S.iC.array.set(p.c, a * 3); a++; }
    }
    this.scr.count = a; this.drop.count = b;
    this.rings.forEach((r, i) => { const e = 1 - (1 - r.t) ** 3; this.rng.a.iA.array.set([r.x, r.y, r.z, r.size * lerp(.25, 1, e)], i * 4); this.rng.a.iB.array.set([...r.c, (1 - r.t)], i * 4); }); this.rng.count = this.rings.length;
    let o = 0; const I = this.dig.a, put = (x, y, z, s, str, c, al, flat) => { for (let i = 0; i < str.length && o < 120; i++) { I.iA.array.set([x, y, z, s], o * 4); I.iB.array.set([str[i] === '+' ? 10 : +str[i], (i - (str.length - 1) / 2) * .7, 0, flat], o * 4); I.iC.array.set([...c, al], o * 4); o++; } };
    for (const q of this.nums) { const d = Math.hypot(q.x, q.z), s = (.35 + d * .034) * (1 + .5 * Math.max(0, 1 - q.t * 6)); put(q.x, q.y + q.t * 1.6, q.z, s, q.s, COL.papier, Math.min(1, (1 - q.t) * 3), 0); }
    if (banner) put(banner.x, banner.y, banner.z, banner.s, String(count), banner.c, 1, 1);
    this.dig.count = o;
  }
}
