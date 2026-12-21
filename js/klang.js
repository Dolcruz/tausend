// Klang der Quest-App. Metas native Laufzeit kennt nur Sample, Lautstärke und Richtung, darum sind Filter,
// Hall und Oszillatoren hier vorab gebacken (app/backen.js). Komponiert und gemischt wird weiterhin live.
import { Sound } from './audio.js';
import { clamp } from './util.js';

const VOICES = 56, at = (v, t, k) => Math.max(0, v) * Math.exp(-t / k);
export class BakedSound extends Sound {
  voices = []; load = 0; lt = 0; duck = 1;
  async fetchAll(ctx) { // vor init aufrufen
    this.c0 = ctx || new AudioContext({ latencyHint: 'interactive' }); this.S = {}; const list = await (await fetch('klang/liste.json')).json();
    await Promise.all(Object.entries(list).map(async ([k, m]) => { const r = await fetch(`klang/${k}.wav`); this.S[k] = { ...m, b: await this.c0.decodeAudioData(await r.arrayBuffer()) }; }));
  }
  init() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const c = this.ctx = this.c0, S = this.S; c.resume?.()?.catch?.(() => { });
    this.master = c.createGain(); this.master.gain.value = 1.05; this.master.connect(c.destination); this.sfx = this.master; this.music = c.createGain(); this.music.gain.value = .8; this.music.connect(this.master);
    this.taiko = S.taiko; this.taikoS = S.taikoS; this.wood = S.holz;
    this.sea = this.bed(S.meer, .05); this.wind = this.bed(S.wind, .012); this.wings = [this.bed(S.fluegelL, 0, -.55), this.bed(S.fluegelR, 0, .55)];
    this.pad = [0, 7, 12].map((s, i) => { // zwei Klangfarben je Stimme, dazwischen wird geblendet statt gefiltert
      const g = c.createGain(); g.gain.value = 0; g.connect(this.master); const v = ['dunkel', 'hell'].map(k => { const m = S[`flaeche${i}_${k}`], q = c.createBufferSource(), a = c.createGain(); q.buffer = m.b; q.loop = true; a.gain.value = k === 'hell' ? 0 : m.g; q.connect(a).connect(g); return { q, a, m }; }), t = c.currentTime + .05; v.forEach(x => x.q.start(t));
      const f0 = 73.42 * 2 ** (s / 12);
      return { s, g, f: { frequency: { setTargetAtTime: (f, t, k) => { const x = clamp((f - 240) / 520, 0, 1); v[0].a.gain.setTargetAtTime(v[0].m.g * (1 - x), t, k); v[1].a.gain.setTargetAtTime(v[1].m.g * x, t, k); } } }, o: { frequency: { setTargetAtTime: (f, t, k) => v.forEach(x => x.q.playbackRate.setTargetAtTime(f / f0, t, k)) } } };
    });
    this.t0 = c.currentTime + .1; this.n = 0; this.motif();
  }
  side(node, pan) { const p = this.ctx.createPanner(), a = clamp(pan, -1, 1) * Math.PI / 2; p.panningModel = 'equalpower'; p.rolloffFactor = 0; p.setPosition(Math.sin(a), 0, -Math.cos(a)); return node.connect(p); }
  bed(m, g, pan = 0) { const c = this.ctx, q = c.createBufferSource(), a = c.createGain(); q.buffer = m.b; q.loop = true; a.gain.value = g * m.g; q.connect(a); (pan ? this.side(a, pan) : a).connect(this.master); q.start(0, Math.random()); return { g: { setTargetAtTime: (v, t, k) => a.gain.setTargetAtTime(v * m.g, t, k) }, f: { setTargetAtTime: (f, t, k) => q.playbackRate.setTargetAtTime(f / m.f, t, k) } }; }
  play(m, t, vol, rate = 1, pan = 0, dest = this.sfx, wet = 0) {
    if (m === this.wood && wet > .2) m = this.S.holzHall; const c = this.ctx, now = c.currentTime, q = c.createBufferSource(), a = c.createGain(); q.buffer = m.b; q.playbackRate.value = rate; a.gain.value = vol * m.g; q.connect(a); (pan ? this.side(a, pan) : a).connect(dest); t = Math.max(t, now); q.start(t);
    const V = this.voices, end = t + m.b.duration / rate; for (let i = V.length; i--;) if (V[i].end < now) V.splice(i, 1);
    V.push({ q, a, end }); if (V.length > VOICES) { const o = V.shift(); o.a.gain.setTargetAtTime(0, now, .03); o.q.stop(now + .15); }
    this.load = at(this.load, now - this.lt, .28) + vol * (dest === this.music ? .8 : 1); this.lt = now; this.press(now, .003);
  }
  press(now, k) { const l = at(this.load, now - this.lt, .28), d = 1 / Math.max(1, l * .75); if (Math.abs(d - this.duck) > .02) { this.duck = d; this.master.gain.setTargetAtTime(1.05 * d, now, k); } }
  update() { super.update(); if (this.ctx) this.press(this.ctx.currentTime, .12); }
  pluck(deg, t, vol, pan = 0, wet = .5, dest = this.music) { const S = this.scale, o = Math.floor(deg / 5), semi = S[((deg % 5) + 5) % 5] + o * 12 + this.root, b = clamp(Math.round(semi / 12), 0, 2); this.play(this.S[`koto${b}${vol * wet > .2 ? '_hall' : ''}`], t, vol, 2 ** ((semi - b * 12) / 12), pan, dest); }
  tone(type, f0, f1, len, vol, pan = 0, wet = 0, t = this.ctx.currentTime) { const m = this.S[`ton_${type}_${len * 100 | 0}`]; this.play(m, t, vol, f0 / m.f, pan); }
  hiss(f, len, vol, pan = 0) { const m = this.S[`rausch_${len * 100 | 0}`]; this.play(m, 0, vol, f / m.f, pan); }
}
