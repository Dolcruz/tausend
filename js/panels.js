// Papier mit Schrift: Anzeigetafel, Hinweise, Wunschzettel.
import * as THREE from 'three';
import { mat } from './palette.js';
export const DISPLAY = '"Dela Gothic One", "Arial Black", sans-serif', TEXT = '"Zen Kaku Gothic New", "Segoe UI", sans-serif';
const INK = '#1a1420', RED = '#d93a24', PAP = '#fbf0da';

export class Panel {
  constructor(scene, w, h, px, { curve = 0, alpha = false } = {}) {
    this.c = document.createElement('canvas'); this.c.width = w * px; this.c.height = h * px; this.x = this.c.getContext('2d'); this.t = new THREE.CanvasTexture(this.c); this.t.anisotropy = 8; this.w = this.c.width; this.h = this.c.height;
    const g = new THREE.PlaneGeometry(w, h, 14, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, curve * p.getX(i) ** 2);
    this.u = { uT: { value: this.t }, uFill: { value: 0 }, uOpen: { value: 1 }, uSway: { value: 0 }, uFlash: { value: 0 } };
    this.mesh = new THREE.Mesh(g, mat(/* glsl */`uniform float uOpen,uSway;varying vec2 vUv;void main(){vUv=uv;vec3 p=position;p.y=mix(${(h / 2).toFixed(3)},p.y,uOpen);p.z+=uSway*sin(uTime*1.7+position.x*2.+modelMatrix[3].x)*(1.-uv.y)*.22;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`, /* glsl */`
      uniform sampler2D uT;uniform float uFill,uFlash;varying vec2 vUv;void main(){vec4 c=texture2D(uT,vUv);${alpha ? 'if(c.a<.02)discard;' : ''}float e=vUv.y+.018*sin(vUv.x*19.+uTime*5.);
      float f=step(e,uFill*1.05);vec3 r=mix(vec3(.88,.26,.16),vec3(1.,.95,.85),1.-smoothstep(.15,.85,dot(c.rgb,vec3(.333))));c.rgb=mix(c.rgb,r,f*.93);c.rgb=mix(c.rgb,vec3(1.),uFlash);
      gl_FragColor=vec4(c.rgb*mix(uKey,vec3(1.),.6),${alpha ? 'c.a' : '1.'});}`, this.u, { side: THREE.DoubleSide, transparent: alpha }));
    this.mesh.visible = false; scene.add(this.mesh);
  }
  paper() { const { x, w, h } = this; x.fillStyle = PAP; x.fillRect(0, 0, w, h); x.globalAlpha = .05; x.strokeStyle = '#7a5a30'; for (let i = 0; i < 160; i++) { const a = Math.random() * w, b = Math.random() * h; x.lineWidth = 1 + Math.random() * 2; x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.random() * 60 - 30, b + Math.random() * 30 - 15); x.stroke(); } x.globalAlpha = 1; }
  text(s, px, X, Y, col = INK, font = TEXT, maxW = this.w * .84, lh = 1.28, align = 'center') { const x = this.x; x.font = `700 ${px}px ${font}`; x.fillStyle = col; x.textAlign = align; x.textBaseline = 'middle'; const L = []; for (const para of s.split('\n')) { let l = ''; for (const w of para.split(' ')) { const q = l ? l + ' ' + w : w; if (x.measureText(q).width > maxW && l) { L.push(l); l = w; } else l = q; } L.push(l); } L.forEach((l, i) => x.fillText(l, X, Y + i * px * lh)); return Y + L.length * px * lh; }
  fit(s, px, maxW, maxH, col = INK, lh = 1.3) { // zentriert, schrumpft bis alles passt
    const x = this.x, wrap = q => { x.font = `700 ${q}px ${TEXT}`; const L = []; for (const para of s.split('\n')) { let l = ''; for (const w of para.split(' ')) { const t = l ? l + ' ' + w : w; if (x.measureText(t).width > maxW && l) { L.push(l); l = w; } else l = t; } L.push(l); } return L; };
    let L = wrap(px); while (L.length * px * lh > maxH) L = wrap(--px); x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; L.forEach((l, i) => x.fillText(l, this.w / 2, this.h / 2 + (i - (L.length - 1) / 2) * px * lh));
  }
  done() { this.t.needsUpdate = true; return this; }
}
// Einfache Zeichen für die Wunschzettel, alle im Raster -50..50
export const ICONS = {
  falz: x => { x.moveTo(-46, 30); x.lineTo(0, -46); x.lineTo(46, 30); x.lineTo(0, 8); x.closePath(); x.fill(); },
  wind: x => { x.lineWidth = 11; x.lineCap = 'round'; [[-46, -20, 22], [-46, 6, 40], [-46, 32, 8]].forEach(([a, y, b]) => { x.beginPath(); x.moveTo(a, y); x.lineTo(b, y); x.arc(b, y - 11, 11, Math.PI / 2, -Math.PI / 2, true); x.stroke(); }); },
  gold: x => { for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, r = i % 2 ? 22 : 48; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.fill(); },
  doppel: x => { x.fillRect(-46, -40, 54, 54); x.globalAlpha = .55; x.fillRect(-8, -12, 54, 54); x.globalAlpha = 1; },
  spiegel: x => { x.lineWidth = 12; x.beginPath(); x.arc(0, 26, 46, Math.PI, 0); x.closePath(); x.stroke(); [-.9, -.45, 0, .45, .9].forEach(a => { x.beginPath(); x.moveTo(0, 26); x.lineTo(Math.sin(a) * 44, 26 - Math.cos(a) * 44); x.lineWidth = 7; x.stroke(); }); },
  sog: x => { x.lineWidth = 10; x.lineCap = 'round'; x.beginPath(); for (let i = 0; i < 60; i++) { const a = i * .23, r = 3 + i * .75; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } x.stroke(); },
  feuer: x => { x.moveTo(0, -50); x.bezierCurveTo(12, -18, 44, -8, 34, 24); x.bezierCurveTo(26, 52, -28, 52, -34, 22); x.bezierCurveTo(-36, 2, -18, -4, -16, -22); x.bezierCurveTo(-4, -16, -2, -34, 0, -50); x.fill(); },
  ruhe: x => { x.lineWidth = 13; x.beginPath(); x.arc(0, 0, 38, -.9, 4.7); x.stroke(); }
};
export { INK, RED, PAP };
