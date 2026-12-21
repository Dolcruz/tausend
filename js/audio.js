// Musik und Klang ohne eine einzige Audiodatei. Treffer spielen auf dem Raster der Musik mit.
import { clamp } from './util.js';
const SCALES = { morgen: [0, 2, 5, 7, 9], abend: [0, 3, 5, 7, 10], nacht: [0, 2, 3, 7, 8], finsternis: [0, 1, 5, 7, 8], wunsch: [0, 2, 4, 7, 9] };
const BPM = 100, STEP = 60 / BPM / 4;

export class Sound {
  ctx = null; level = 0; want = 0; scale = SCALES.morgen; root = 0; hits = 0; chain = 0; queue = []; muted = false;
  init(ctx) {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const c = this.ctx = ctx || new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); if (!ctx) c.resume();
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .18;
    this.master = c.createGain(); this.master.gain.value = .85; const soft = c.createWaveShaper(), cv = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const v = (i / 512 - 1) * 2, a = Math.abs(v); cv[i] = Math.sign(v) * (a < .6 ? a : .6 + .38 * Math.tanh((a - .6) / .38)); } soft.curve = cv; const half = c.createGain(); half.gain.value = .5; this.master.connect(comp).connect(half).connect(soft).connect(c.destination);
    this.music = c.createGain(); this.music.gain.value = .8; this.music.connect(this.master); this.sfx = c.createGain(); this.sfx.connect(this.master);
    this.make(this.master);
    // Meer, Wind und Flügelrauschen laufen dauerhaft
    this.sea = this.loop('lowpass', 420, .5, .05); this.wind = this.loop('bandpass', 700, .8, .012); this.wings = [this.loop('bandpass', 1900, .7, 0, -.55), this.loop('bandpass', 2150, .7, 0, .55)];
    this.pad = [0, 7, 12].map((s, i) => { const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(); o.type = i === 2 ? 'triangle' : 'sawtooth'; o.frequency.value = 73.42 * 2 ** (s / 12); o.detune.value = i * 5 - 5; f.type = 'lowpass'; f.frequency.value = 320; g.gain.value = 0; o.connect(f).connect(g); g.connect(this.music); g.connect(this.verb); o.start(); return { o, g, s, f }; });
    this.t0 = c.currentTime + .1; this.n = 0; this.motif(); 
  }
  make(out) { // Raumklang und Instrumente, auch vom Backskript der Quest-App benutzt
    const c = this.ctx;
    const L = c.sampleRate * 2.4 | 0, ir = c.createBuffer(2, L, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let lp = 0; for (let i = 0; i < L; i++) { const t = i / L; lp += ((Math.random() * 2 - 1) - lp) * (.65 - .5 * t); d[i] = lp * Math.pow(1 - t, 2.6); } }
    this.verb = c.createConvolver(); this.verb.buffer = ir; const vg = c.createGain(); vg.gain.value = .5; this.verb.connect(vg).connect(out);
    const n = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), nd = n.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1; this.noise = n;
    this.pl = [146.83, 293.66, 587.33].map(f => this.karplus(f, f > 500 ? 1.3 : 2.2, .5));
    this.taiko = this.drum(62, 128, .75, .22); this.taikoS = this.drum(108, 200, .38, .35); this.wood = this.clap();
  }
  karplus(f, len, damp) { const c = this.ctx, sr = c.sampleRate, N = Math.round(sr / f), L = sr * len | 0, b = c.createBuffer(1, L, sr), d = b.getChannelData(0), r = new Float32Array(N); let lp = 0, peak = 0; for (let i = 0; i < N; i++) { lp += ((Math.random() * 2 - 1) - lp) * damp; r[i] = lp; } for (let i = 0, p = 0; i < L; i++) { const q = (p + 1) % N, v = r[p]; r[p] = (r[p] * .52 + r[q] * .48) * .9985; p = q; d[i] = v; } for (let i = 0; i < L; i++) { d[i] *= Math.min(1, (L - i) / (sr * .2)); peak = Math.max(peak, Math.abs(d[i])); } for (let i = 0; i < L; i++) d[i] *= .8 / peak; return b; }
  drum(lo, hi, len, nz) { const c = this.ctx, sr = c.sampleRate, L = sr * len | 0, b = c.createBuffer(1, L, sr), d = b.getChannelData(0); let ph = 0, lp = 0; for (let i = 0; i < L; i++) { const t = i / sr, f = lo + (hi - lo) * Math.exp(-t * 26); ph += f / sr * 6.283; lp += ((Math.random() * 2 - 1) - lp) * .3; d[i] = (Math.sin(ph) * Math.exp(-t * 5.5 / len * .75) + lp * nz * 2 * Math.exp(-t * 55)) * .9 * Math.min(1, (L - i) / 600); } return b; }
  clap() { const c = this.ctx, sr = c.sampleRate, L = sr * .16 | 0, b = c.createBuffer(1, L, sr), d = b.getChannelData(0); for (let i = 0; i < L; i++) { const t = i / sr; d[i] = (Math.sin(t * 6.283 * 1180) + .7 * Math.sin(t * 6.283 * 1870) + .4 * (Math.random() * 2 - 1) * Math.exp(-t * 200)) * Math.exp(-t * 42) * .5; } return b; }
  loop(type, f, q, g, pan = 0) { const c = this.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), a = c.createGain(), p = c.createStereoPanner(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = .9 + Math.random() * .2; fl.type = type; fl.frequency.value = f; fl.Q.value = q; a.gain.value = g; p.pan.value = pan; s.connect(fl).connect(a).connect(p).connect(this.sfx); s.start(0, Math.random()); return { g: a.gain, f: fl.frequency }; }
  play(buf, t, vol, rate = 1, pan = 0, dest = this.sfx, wet = 0) { const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; s.playbackRate.value = rate; g.gain.value = vol; let o = s.connect(g); if (pan) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); o = o.connect(p); } o.connect(dest); if (wet) { const w = c.createGain(); w.gain.value = wet; o.connect(w).connect(this.verb); } s.start(Math.max(t, c.currentTime)); }
  pluck(deg, t, vol, pan = 0, wet = .5, dest = this.music) { const S = this.scale, o = Math.floor(deg / 5), semi = S[((deg % 5) + 5) % 5] + o * 12 + this.root; const b = clamp(Math.round(semi / 12), 0, 2); this.play(this.pl[b], t, vol, 2 ** ((semi - b * 12) / 12), pan, dest, vol * wet); }
  tone(type, f0, f1, len, vol, pan = 0, wet = 0, t = this.ctx.currentTime) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.02, len * .2)); g.gain.exponentialRampToValueAtTime(.0001, t + len); p.pan.value = clamp(pan, -1, 1); o.connect(g).connect(p).connect(this.sfx); if (wet) { const w = c.createGain(); w.gain.value = wet; p.connect(w).connect(this.verb); } o.start(t); o.stop(t + len + .02); }
  hiss(f, len, vol, pan = 0, q = 1) { const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = this.noise; fl.type = 'bandpass'; fl.frequency.setValueAtTime(f, t); fl.frequency.exponentialRampToValueAtTime(f * .4, t + len); fl.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); p.pan.value = clamp(pan, -1, 1); s.connect(fl).connect(g).connect(p).connect(this.sfx); s.start(t, Math.random()); s.stop(t + len); }

  mood(name) { this.scale = SCALES[name]; }
  motif() { const r = () => { let d = 5 + (Math.random() * 5 | 0); return Array.from({ length: 16 }, (_, i) => { if (Math.random() < (i % 4 === 0 ? .72 : i % 2 === 0 ? .4 : .1)) { d = clamp(d + (Math.random() * 5 | 0) - 2, 3, 12); return d; } return null; }); }; this.A = r(); this.B = r(); }
  update() { // Vorausplanen in kleinen Schritten
    if (!this.ctx) return; const c = this.ctx, now = c.currentTime; if (now - this.t0 - this.n * STEP > 1) this.n = Math.ceil((now - this.t0) / STEP) + 1;
    while (this.t0 + this.n * STEP < now + .09) { this.tick(this.n, this.t0 + this.n * STEP); this.n++; }
  }
  tick(n, t) {
    const s = n % 16, bar = n >> 4, I = this.level, v = () => .85 + Math.random() * .3;
    if (s === 0) { this.level += Math.sign(this.want - this.level); if (bar % 16 === 0) this.motif(); const g = [.016, .02, .022, .02, .03][clamp(I, 0, 4)]; this.pad.forEach((p, i) => { p.g.gain.setTargetAtTime(g * (i ? .8 : 1), t, 1.2); p.f.frequency.setTargetAtTime(240 + I * 130, t, 1.5); p.o.frequency.setTargetAtTime(73.42 * 2 ** ((p.s + this.root + (i === 1 && this.scale[1] === 1 && bar % 4 > 1 ? 1 : 0)) / 12), t, .4); }); }
    const mel = (bar % 4 === 1 ? this.B : this.A)[s]; if (mel !== null && !(I > 2 && s % 2)) this.pluck(mel, t, .2 * v(), Math.sin(n) * .4, .7);
    if (I >= 1 && (s === 0 || s === 10)) this.play(this.taiko, t, .55 * v(), 1, 0, this.music, .12);
    if (I >= 2 && [3, 6, 14].includes(s)) this.play(this.taiko, t, .34 * v(), 1.12, .1, this.music, .08);
    if (I >= 2 && [0, 6, 8].includes(s)) this.pluck([0, 0, 3, -2][bar % 4] , t, .3, -.1, .2);
    if (I >= 3 && (s % 4 === 2 || (s > 12 && bar % 2))) this.play(this.taikoS, t, .24 * v(), 1.25, .3, this.music, .05);
    if (I >= 3 && s % 2 === 0) this.pluck([5, 7, 8, 7][(s / 2) % 4] + (bar % 4 > 1 ? 1 : 0), t, .1, -.35, .4);
    if (I >= 4) { if ([4, 7, 12, 13].includes(s)) this.play(this.taiko, t, .5 * v(), .84, -.15, this.music, .15); if (s % 2) this.play(this.taikoS, t, .13, 1.5, -.3, this.music); }
    // Treffer des letzten Sechzehntels werden zur Begleitstimme
    if (this.hits > 0) { const e = Math.min(1, this.hits / 14); this.pluck(5 + [0, 2, 4, 3, 5, 7, 6, 9][n % 8], t, .08 + .17 * e, this.hitPan || 0, .5); this.hits = 0; }
    const q = this.queue.shift(); if (q) { this.pluck(q.d, t, q.v, q.p, .8); this.pluck(q.d + 2, t, q.v * .6, q.p, .8); if (this.queue.length > 5) this.queue.length = 5; }
  }
  pan(x, z, head) { const d = Math.hypot(x - head.x, z - head.z) || 1; return ((x - head.x) * head.rx + (z - head.z) * head.rz) / d * .85; }
  hit(p) { this.hits++; this.hitPan = p; const t = this.ctx?.currentTime; if (!t || t - (this.lh || 0) < .035) return; this.lh = t; this.hiss(2600 + Math.random() * 1500, .05, .11, p, 2); }
  kill(p, chain, big) { if (!this.ctx) return; this.tone('sine', big ? 210 : 330 + Math.random() * 60, big ? 38 : 70, big ? .5 : .2, big ? .5 : .32, p, .1); this.hiss(1100, .16, .22, p); this.queue.push({ d: 5 + Math.min(chain, 12), v: .3, p }); }
  hurt() { if (!this.ctx) return; this.play(this.taiko, 0, 1, .7); this.hiss(500, .5, .5); this.tone('sawtooth', 130, 45, .5, .22); }
  clang(p) { const t = this.ctx?.currentTime; if (!t || t - (this.lc || 0) < .07) return; this.lc = t; this.play(this.wood, 0, .3, .75 + Math.random() * .1, p, this.sfx, .1); }
  parry(p) { if (!this.ctx) return; this.play(this.wood, 0, .7, 1.1, p, this.sfx, .4); this.pluck(12, 0, .35, p, .8, this.sfx); }
  spit(p) { if (this.ctx) { this.tone('sine', 190, 90, .22, .3, p); this.hiss(700, .2, .16, p); } }
  call(p, vol = 1) { if (!this.ctx) return; const t = this.ctx.currentTime; this.tone('sine', 82, 61, 2.6, .3 * vol, p, .8, t); this.tone('triangle', 164, 233, 1.7, .1 * vol, p, .9, t + .4); this.tone('sine', 311, 196, 2.2, .07 * vol, p, 1, t + 1.3); }
  crash(p) { if (this.ctx) { this.hiss(900, 1.7, .5, p, .4); this.play(this.taiko, 0, .9, .55, p, this.sfx, .3); } }
  chime(big) { if (!this.ctx) return; const t = this.ctx.currentTime; (big ? [5, 7, 9, 10, 12, 14] : [5, 9, 12]).forEach((d, i) => this.pluck(d, t + i * .075, .36, i * .1 - .2, .9, this.sfx)); }
  clapper(n = 2) { if (this.ctx) for (let i = 0; i < n; i++) this.play(this.wood, this.ctx.currentTime + i * .2, .5, 1, 0, this.sfx, .5); }
  flock(l, r, home) { if (!this.ctx) return; const t = this.ctx.currentTime; this.wings[0].g.setTargetAtTime(.01 * home + l * .1, t, .07); this.wings[1].g.setTargetAtTime(.01 * home + r * .1, t, .07); this.wings[0].f.setTargetAtTime(1300 + l * 1500, t, .1); this.wings[1].f.setTargetAtTime(1450 + r * 1500, t, .1); }
}
