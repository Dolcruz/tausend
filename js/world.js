// Das Papiertheater: Himmel, Berge, Wolken, Wellenkulissen, Bühne. Vier Draw Calls.
import * as THREE from 'three';
import { mat } from './palette.js';
import { TAU, hash, lerp } from './util.js';

const V2 = (x, y) => new THREE.Vector2(x, y);

// Sammelt Dreiecke in Zylinderkoordinaten: x = Winkel, y = Höhe, z = Radius
class Cut {
  pos = []; info = []; ring = [];
  constructor() { this.r = [0, 0, 0, 0]; }
  tri(a, b, c, rad, kind, tone, g) { [a, b, c].forEach(p => { this.pos.push(p.x, p.y, rad); this.info.push(kind, tone, g(p)); this.ring.push(...this.r); }); }
  shape(pts, rad, kind, tone, g) { for (const f of THREE.ShapeUtils.triangulateShape(pts, [])) this.tri(pts[f[0]], pts[f[1]], pts[f[2]], rad, kind, tone, g); }
  ribbon(line, a, b, rad, kind, tone, g, asp) { // Streifen parallel zur Kante, nach innen versetzt von a bis b
    const off = d => line.map((p, i) => { const q = line[Math.max(0, i - 1)], r = line[Math.min(line.length - 1, i + 1)]; let nx = (r.y - q.y), ny = -(r.x - q.x) / asp; const l = Math.hypot(nx, ny) || 1; return V2(p.x + nx / l * d * asp, p.y + ny / l * d); });
    const A = off(a), B = off(b); for (let i = 0; i < line.length - 1; i++) { this.tri(A[i], B[i], A[i + 1], rad, kind, tone, g); this.tri(A[i + 1], B[i], B[i + 1], rad, kind, tone, g); }
  }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('aInfo', new THREE.Float32BufferAttribute(this.info, 3)); g.setAttribute('aRing', new THREE.Float32BufferAttribute(this.ring, 4)); return g; }
}

// Ein Wellenkamm in Einheitskoordinaten, mit überkippender Lippe und Schaumfingern
function crest() {
  const p = new THREE.Path(); p.moveTo(0, .1);
  p.bezierCurveTo(.16, .08, .3, .3, .4, .62); p.bezierCurveTo(.46, .82, .56, 1, .7, 1);
  p.bezierCurveTo(.83, 1, .93, .86, .92, .66);
  p.quadraticCurveTo(.9, .56, .865, .66); p.quadraticCurveTo(.85, .56, .815, .7); p.quadraticCurveTo(.79, .62, .765, .73);
  p.quadraticCurveTo(.735, .66, .71, .7); p.bezierCurveTo(.64, .66, .62, .5, .66, .36); p.bezierCurveTo(.72, .2, .86, .12, 1, .1);
  return p.getPoints(7);
}
const swell = () => { const p = new THREE.Path(); p.moveTo(0, .1); p.bezierCurveTo(.2, .1, .3, .5, .5, .5); p.bezierCurveTo(.7, .5, .8, .1, 1, .1); return p.getPoints(12); };

export function buildWorld(scene) {
  const c = new Cut(), one = () => 1;
  const rings = [5.2, 7.4, 10.4, 14.5, 20, 27.5, 38, 52, 72];
  rings.forEach((R, i) => {
    const t = i / (rings.length - 1), H = lerp(1.15, 5.6, Math.pow(t, .8)), base = lerp(-2.9, -4.6, t), n = Math.round(TAU * R / (H * 2.5)), w = TAU / n;
    c.r = [i * 1.7, (i % 2 ? -1 : 1) * .34 / R, .5 / R, .1 + H * .035];
    const A = crest(), B = swell(), edge = [], g = p => (p.y - base) / H;
    for (let k = 0; k < n; k++) {
      const s = hash(i * 31 + k), big = s > .34, src = big ? A : B, hh = H * (big ? .72 + s * .42 : .7 + s * .6), L = src.map(p => V2((k + p.x) * w, base + (p.y - .1) * hh + .1 * H));
      const flip = i % 2 ? L.map(p => V2((2 * k + 1) * w - p.x, p.y)).reverse() : L;
      c.shape([...flip, V2((k + 1) * w, base - 4), V2(k * w, base - 4)].reverse(), R, 0, t, g); edge.push(...(k ? flip.slice(1) : flip));
    }
    edge.push(V2(edge[1].x + n * w, edge[1].y)); // Schaum als ein durchgehender Streifen, ohne Nähte
    c.ribbon(edge, 0, .2 * H, R * .992, 2, t, g, 1 / R); c.ribbon(edge, 0, .075 * H, R * .985, 1, t, g, 1 / R); c.ribbon(edge, .125 * H, .145 * H, R * .985, 1, t, g, 1 / R);
  });
  c.r = [0, 0, 0, 0];
  // Berge
  [[185, 30, 1, 5], [150, 21, .55, 9], [118, 13, .12, 13]].forEach(([R, H, tone, f], j) => {
    const N = 260, y = a => { let s = 0; for (let o = 1; o < 6; o++) { const q = a * f * o / TAU + j * 7.3, i = Math.floor(q), u = q - i; const m = Math.round(f * o); s += lerp(hash((i % m + m) % m + o * 91 + j * 17), hash(((i + 1) % m + m) % m + o * 91 + j * 17), u) / o; } return -6 + H * Math.pow(s / 2.28, 1.7) * 1.9; };
    for (let k = 0; k < N; k++) { const a = k / N * TAU, b = (k + 1) / N * TAU, ya = y(a), yb = k === N - 1 ? y(0) : y(b), g = p => (p.y + 6) / H; c.tri(V2(a, -8), V2(b, -8), V2(b, yb), R, 3, tone, g); c.tri(V2(a, -8), V2(b, yb), V2(a, ya), R, 3, tone, g); }
  });
  { // ein großer Gipfel mit Schneekappe
    const R = 172, a0 = .62, W = .36, H = 62, prof = [[-1, 0], [-.6, .17], [-.34, .47], [-.15, .84], [-.07, .97], [0, 1], [.08, .955], [.16, .83], [.36, .46], [.63, .16], [1, 0]].map(([x, y]) => V2(a0 + x * W, -8 + y * H));
    c.shape([...prof].reverse(), R, 3, .8, p => (p.y + 8) / H);
    const snow = [[-.265, .6], [-.15, .84], [-.07, .97], [0, 1], [.08, .955], [.16, .83], [.27, .62], [.2, .69], [.15, .57], [.09, .7], [.02, .54], [-.05, .7], [-.12, .59], [-.19, .7]].map(([x, y]) => V2(a0 + x * W, -8 + y * H));
    c.shape(snow.reverse(), R - 1, 1, .9, one);
  }
  // Wolken: gestapelte Streifen mit runden Enden, wie auf alten Drucken
  const bar = (a, y, w, h, R, tone) => { const p = []; for (let i = 0; i <= 8; i++) { const q = Math.PI / 2 - i / 8 * Math.PI; p.push(V2(a + w / 2 + Math.cos(q) * h / 2 / R, y + Math.sin(q) * h / 2)); } for (let i = 0; i <= 8; i++) { const q = -Math.PI / 2 - i / 8 * Math.PI; p.push(V2(a - w / 2 + Math.cos(q) * h / 2 / R, y + Math.sin(q) * h / 2)); } c.shape(p.reverse(), R, 4, tone, q => (q.y - y) / h + .5); };
  for (let i = 0; i < 17; i++) {
    const R = 62 + hash(i) * 48, a = i / 17 * TAU + hash(i + 5) * .2, y = 9 + hash(i + 9) * 26, s = R * .035; c.r = [i, (.25 + hash(i + 2) * .3) / R, 0, .2];
    const n = 3 + Math.floor(hash(i + 3) * 3);
    for (let k = 0; k < n; k++) bar(a + (hash(i * 7 + k) - .5) * .16, y + (k - n / 2) * s * .82, .12 + hash(i * 3 + k) * .22, s, R + k * .05, hash(i * 5 + k) * .5);
  }
  // Inseln mit Kiefern
  c.r = [0, 0, 0, 0];
  [[.95, 17, 1.25], [-1.12, 25, 1.7], [.3, 46, 2.3], [2.4, 16, 1.4], [-2.5, 30, 2]].forEach(([a, R, s], j) => {
    const X = (x, y) => V2(a + x * s / R, -4.4 + y * s), G = p => (p.y + 4.4) / (6 * s);
    c.shape([X(-2.6, -2), X(-2.1, 1.1), X(-1.3, 2.3), X(-.7, 2.1), X(-.2, 3.2), X(.8, 3), X(1.2, 1.9), X(2, 1.5), X(2.7, -2)].reverse(), R, 5, .3, G);
    c.shape([X(-1.8, -2), X(-1.6, .5), X(-.6, 1.6), X(.4, 1.3), X(1.1, 1.9), X(1.7, .2), X(1.9, -2)].reverse(), R - .25, 5, .75, G);
    const m = j % 2 ? -1 : 1, T = (x, y) => X(.2 + x * m, 3 + y), o = q => m < 0 ? q : q.reverse();
    c.shape(o([T(-.16, -.3), T(-.1, 1), T(.35, 1.9), T(.15, 2.9), T(.7, 3.9), T(.86, 3.85), T(.42, 2.85), T(.62, 1.85), T(.14, .9), T(.16, -.3)]), R - .1, 6, 0, G);
    const pad = (x, y, w, tone, d) => { const p = [], nb = Math.max(3, Math.round(w * 2.2)); p.push(T(x - w, y)); for (let b = 0; b < nb; b++) for (let i = 1; i <= 5; i++) { const q = Math.PI - i / 5 * Math.PI, e = 1 - Math.abs((b + .5) / nb * 2 - 1); p.push(T(x - w + (b + .5 + Math.cos(q) * .5) * 2 * w / nb, y + Math.sin(q) * (.22 + e * .34))); } c.shape(o(p.reverse()).reverse(), R - .2 - d, 7, tone, G); };
    pad(-.55, 1.55, .95, .1, 0); pad(1.25, 2.2, 1, .5, .05); pad(-.3, 3, .9, .3, .1); pad(.85, 3.85, 1.25, .8, .15);
  });
  const theatre = new THREE.Mesh(c.geo(), mat(/* glsl */`
    attribute vec3 aInfo;attribute vec4 aRing;varying vec3 vC;varying vec2 vUv;varying float vG;varying float vK;
    void main(){float k=aInfo.x,t=aInfo.y,a=position.x+aRing.y*uTime+aRing.z*sin(uTime*.55+aRing.x),r=position.z;
      float y=position.y+aRing.w*sin(uTime*.8+aRing.x*2.1);
      vec3 body=mix(uWaveA,uWaveB,pow(t,.85));
      vC=k<.5?body:k<1.5?mix(uFoam,uLow,t*.25):k<2.5?body*mix(.72,.86,t):k<3.5?mix(uHillA,uHillB,t):k<4.5?mix(uCloud,uFoam,t):k<5.5?mix(uWaveA*.55,uHillA*.9,t):k<6.5?uWaveA*.45:mix(uHillA*.55,uHillA*1.05,t);
      vG=aInfo.z;vK=k;vUv=vec2(position.x*r,position.y)*(k>2.5&&k<4.5?.03:.3);
      gl_Position=projectionMatrix*viewMatrix*vec4(sin(a)*r,y,-cos(a)*r,1.);}`, /* glsl */`
    varying vec3 vC;varying vec2 vUv;varying float vG;varying float vK;
    void main(){vec3 c=vC;
      if(vK<.5)c=mix(c*.62,c,smoothstep(-.25,.75,vG));
      else if(vK>2.5&&vK<3.5)c=mix(mix(uLow,c,.12),c,smoothstep(.0,.62,vG));
      else if(vK>3.5&&vK<4.5)c=mix(mix(uMid,c,.55),c,smoothstep(.0,.8,vG));
      c*=.86+.28*texture2D(uPaper,vUv).r;gl_FragColor=vec4(c,1.);}`));
  theatre.frustumCulled = false; scene.add(theatre);

  const sky = new THREE.Mesh(new THREE.SphereGeometry(320, 32, 20), mat(/* glsl */`
    varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`, /* glsl */`
    varying vec3 vD;
    void main(){vec3 d=normalize(vD);float h=d.y;
      vec3 c=mix(uLow,uMid,smoothstep(-.02,.24,h));c=mix(c,uTop,smoothstep(.16,.72,h));
      float a=acos(clamp(dot(d,uSunDir),-1.,1.)),w=max(fwidth(a),1e-4);
      c=mix(c,uHalo,.62*exp(-max(a-uSunSize,0.)*(5.+uEclipse*9.)));
      if(uStars>.01&&h>.05){vec3 q=d*62.;vec3 i=floor(q);float s=h31(i);if(s>.965){vec3 p=i+.3+.4*vec3(h31(i+7.),h31(i+13.),h31(i+29.));float r=length(q-p*(length(q)/length(p)));c=mix(c,uFoam,uStars*smoothstep(.13,.05,r)*smoothstep(.05,.3,h)*(.6+.4*sin(uTime*1.5+s*900.)));}}
      vec3 sun=uSun*(1.-.1*smoothstep(-.6,1.,(uSunDir.y-h)/uSunSize)*(1.-uEclipse));
      if(uEclipse>.01){float cor=uSunSize*(1.055+.03*sin(atan(d.x-uSunDir.x,d.y-uSunDir.y)*9.+uTime*.7)*uEclipse);c=mix(c,uFoam,uEclipse*smoothstep(cor+w,cor-w,a));}
      c=mix(c,sun,smoothstep(uSunSize+w,uSunSize-w,a));
      c+=(h31(d*911.)-.5)*.012;gl_FragColor=vec4(c,1.);}`, {}, { side: THREE.BackSide, depthWrite: false }));
  sky.frustumCulled = false; sky.renderOrder = 10; scene.add(sky); // zuletzt, damit verdeckter Himmel nichts kostet

  scene.add(buildDeck());
}

// Runde Holzbühne auf einem Felsen, mit vier Laternen
function buildDeck() {
  const pos = [], nor = [], inf = [];
  const add = (g, kind, m) => { g = g.index ? g.toNonIndexed() : g; if (m) g.applyMatrix4(m); const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); inf.push(kind); } };
  const at = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
  add(new THREE.CylinderGeometry(1.55, 1.55, .1, 56), 0, at(0, -.05, 0));
  add(new THREE.TorusGeometry(1.56, .055, 8, 72).rotateX(Math.PI / 2), 1, at(0, -.04, 0));
  const rock = new THREE.CylinderGeometry(1.35, 2.5, 4, 11, 4).toNonIndexed(), rp = rock.attributes.position;
  for (let i = 0; i < rp.count; i++) { const k = Math.round(rp.getX(i) * 50) + Math.round(rp.getY(i) * 7) * 13 + Math.round(rp.getZ(i) * 50) * 5, s = rp.getY(i) > 1.9 ? 1 : .84 + hash(k) * .3; rp.setX(i, rp.getX(i) * s); rp.setZ(i, rp.getZ(i) * s); } rock.computeVertexNormals();
  add(rock, 2, at(0, -2.12, 0));
  for (const a of [.86, 2.3, -2.3, -.86]) {
    const x = Math.sin(a) * 1.5, z = -Math.cos(a) * 1.5, h = Math.abs(a) < 1 ? .62 : 1.5;
    add(new THREE.CylinderGeometry(.022, .03, h, 8), 3, at(x, h / 2, z));
    add(new THREE.SphereGeometry(.13, 18, 12).scale(1, 1.18, 1), 4, at(x, h + .13, z));
    add(new THREE.CylinderGeometry(.06, .06, .03, 12), 3, at(x, h - .02, z)); add(new THREE.CylinderGeometry(.06, .06, .03, 12), 3, at(x, h + .285, z));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(inf, 1));
  const m = new THREE.Mesh(g, mat(/* glsl */`
    attribute float aK;varying float vK;varying vec3 vP,vN;void main(){vK=aK;vP=position;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`, /* glsl */`
    varying float vK;varying vec3 vP,vN;
    void main(){vec3 n=normalize(vN),c;float l=smoothstep(-.35,.75,dot(n,normalize(uSunDir+vec3(0,.7,0))));
      if(vK<.5){float x=vP.x/.21,i=floor(x),f=abs(fract(x)-.5),off=h11(i+40.)*1.4,z=(vP.z+off)/1.5,fz=abs(fract(z)-.5);
        c=vec3(.66,.45,.3)*(.82+.3*h11(i+floor(z)*7.));float gr=texture2D(uPaper,vec2(vP.x*2.6,vP.z*.32)+h11(i)).r;c*=.62+.75*gr;
        float e=max(fwidth(x),.012);c*=1.-.6*smoothstep(.485-e,.5,f);c*=1.-.5*smoothstep(.492-fwidth(z),.5,fz)*step(abs(f),.49);
        float r=length(vP.xz);c*=mix(.8,1.,smoothstep(1.5,1.1,r));l=max(l,.55);}
      else if(vK<1.5){float s=sin(atan(vP.x,vP.z)*110.+vP.y*50.);c=vec3(.86,.74,.54)*(.86+.14*s);}
      else if(vK<2.5)c=uWaveA*(.55+.6*max(n.y+.4,0.));
      else if(vK<3.5)c=vec3(.2,.1,.1);
      else{float s=fract(vP.y*26.);c=mix(vec3(.88,.27,.17),vec3(1.,.9,.72),uGlow*.72);c*=mix(.8,1.,smoothstep(.0,.16,min(s,1.-s)));gl_FragColor=vec4(mix(c*mix(uDim,uKey,l),c*1.06,uGlow),1.);return;}
      vec3 k=mix(uDim*.8,uKey,l);k+=vec3(.5,.24,.08)*uGlow*.3*step(vK,.5);
      gl_FragColor=vec4(c*k,1.);}`)); m.frustumCulled = false; return m;
}
