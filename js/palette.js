// Tageszeiten. Alle Materialien teilen sich dieselben Uniforms, ein Farbwechsel kostet also nichts.
import * as THREE from 'three';
import { lerp } from './util.js';

const NAMES = ['Top', 'Mid', 'Low', 'Sun', 'Halo', 'WaveA', 'WaveB', 'Foam', 'HillA', 'HillB', 'Cloud', 'Rim', 'Key', 'Dim'];
const P = {
  morgen: { c: ['#2a7f86', '#a9cdb9', '#f8e6c1', '#e0432a', '#f6b98a', '#0d4757', '#79b3ac', '#faf1dd', '#2d7074', '#a6c9b8', '#fbf0d8', '#e9785a', '#fffaf0', '#b9a58c'],
    az: -16, el: 13, size: .165, stars: 0, glow: .25, eclipse: 0 },
  abend: { c: ['#35285a', '#c9502f', '#fbb655', '#fff0c4', '#ffd27a', '#3a1d49', '#bf5548', '#ffe4b3', '#572a50', '#dc7a4c', '#ef8f52', '#ff9a5a', '#ffe9cb', '#8d5a63'],
    az: 14, el: 7, size: .13, stars: .15, glow: .8, eclipse: 0 },
  nacht: { c: ['#070f2b', '#173561', '#4a86a3', '#f8f0dc', '#5f8fb5', '#0a1a3b', '#33648a', '#d3ebe8', '#0f2650', '#3a6c90', '#28537d', '#7fc4d8', '#e6f0f2', '#4d6488'],
    az: -10, el: 24, size: .21, stars: 1, glow: 1, eclipse: 0 },
  finsternis: { c: ['#16080f', '#6d1322', '#ee4a2c', '#12070c', '#ffd9a0', '#1f0a17', '#9a2830', '#f8d6b0', '#2e0c1b', '#a52a2e', '#7d1a28', '#ff6a3c', '#ffdcc0', '#7a3a44'],
    az: 0, el: 22, size: .2, stars: .5, glow: 1, eclipse: 1 },
  wunsch: { c: ['#4aa3b5', '#ffd3b0', '#fff4dd', '#ee4f34', '#ffc09a', '#167383', '#9fd6cc', '#fffaf0', '#3f8f97', '#c4ded0', '#fffaf0', '#f59a7a', '#fffdf6', '#d3b8a4'],
    az: 0, el: 11, size: .19, stars: 0, glow: .4, eclipse: 0 }
};

const paper = (() => { // Papierfaser als kleine, kachelbare Graustufentextur
  const n = 256, a = new Float32Array(n * n), d = new Uint8Array(n * n * 4);
  for (let i = 0; i < a.length; i++) a[i] = Math.random() * .35;
  for (let k = 0; k < 900; k++) {
    let x = Math.random() * n, y = Math.random() * n, w = Math.random() * 6.28; const s = Math.random() * .5 - .22;
    for (let j = 0; j < 26; j++) { a[((y | 0) & 255) * n + ((x | 0) & 255)] += s; w += (Math.random() - .5) * .5; x += Math.cos(w); y += Math.sin(w); if (x < 0) x += n; if (y < 0) y += n; }
  }
  for (let i = 0; i < a.length; i++) { const v = Math.max(0, Math.min(255, 128 + a[i] * 120)); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true; return t;
})();

export const U = { uTime: { value: 0 }, uHead: { value: new THREE.Vector3(0, 1.6, 0) }, uPaper: { value: paper }, uSunDir: { value: new THREE.Vector3() }, uSunSize: { value: .1 }, uStars: { value: 0 }, uGlow: { value: 0 }, uEclipse: { value: 0 } };
const cur = {}, from = {}, to = {};
const parse = p => { const o = { az: p.az, el: p.el, size: p.size, stars: p.stars, glow: p.glow, eclipse: p.eclipse }; p.c.forEach((h, i) => { const n = parseInt(h.slice(1), 16); o[NAMES[i]] = [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }); return o; };
const SETS = Object.fromEntries(Object.entries(P).map(([k, v]) => [k, parse(v)]));
NAMES.forEach(n => U['u' + n] = { value: new THREE.Vector3() });
let k = 1, dur = 1;
function apply() {
  for (const n of NAMES) U['u' + n].value.fromArray(cur[n]);
  const a = cur.az * Math.PI / 180, e = cur.el * Math.PI / 180;
  U.uSunDir.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
  U.uSunSize.value = cur.size; U.uStars.value = cur.stars; U.uGlow.value = cur.glow; U.uEclipse.value = cur.eclipse;
}
export const palette = {
  name: 'morgen',
  set(name, seconds = 0) {
    this.name = name;
    for (const n in SETS[name]) { const v = SETS[name][n]; from[n] = cur[n] === undefined ? v : Array.isArray(v) ? [...cur[n]] : cur[n]; to[n] = v; }
    k = 0; dur = Math.max(seconds, 1e-4); if (!seconds) this.update(1);
  },
  update(dt) {
    if (k >= 1) return; k = Math.min(1, k + dt / dur); const e = k * k * (3 - 2 * k);
    for (const n in to) cur[n] = Array.isArray(to[n]) ? to[n].map((v, i) => lerp(from[n][i], v, e)) : lerp(from[n], to[n], e);
    apply();
  }
};
palette.set('morgen');

export const GLSL = /* glsl */`
precision highp float;
uniform float uTime,uSunSize,uStars,uGlow,uEclipse;
uniform vec3 uHead,uSunDir,uTop,uMid,uLow,uSun,uHalo,uWaveA,uWaveB,uFoam,uHillA,uHillB,uCloud,uRim,uKey,uDim;
uniform sampler2D uPaper;
float h11(float n){return fract(sin(n*127.1)*43758.5453);}
float h31(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
export function mat(vertexShader, fragmentShader, extra = {}, opts = {}) {
  return new THREE.ShaderMaterial({ vertexShader: GLSL + vertexShader, fragmentShader: GLSL + fragmentShader, uniforms: { ...U, ...extra }, ...opts });
}
