// Ablauf: Titel, neun Wellen in drei Tageszeiten, Wünsche, Wal, Morgenröte.
import { palette } from './palette.js';
import { MAX } from './cranes.js';
import { device, DISPLAY, ICONS, INK, Panel, RED, TEXT } from './panels.js';
import { clamp, polar, rand, smooth } from './util.js';

const line = (t, n, a, b, gap, o = {}) => Array.from({ length: n }, (_, i) => [t + i * gap, 'klecks', a + (b - a) * (n > 1 ? i / (n - 1) : 0), { top: 3.4 + Math.sin(i / Math.max(1, n - 1) * Math.PI) * 2.6, ...o }]);
const WAVES = [
  { act: 'morgen', name: 'Morgen', music: 1, hint: 'send', ev: [...line(0, 1, 0, 0, 1), ...line(4.5, 3, -24, 24, .5), ...line(11, 5, -44, 44, .35)] },
  { music: 2, ev: [...line(0, 6, -58, -8, .3), ...line(5.5, 6, 58, 8, .3), ...line(12, 9, -46, 46, .16), ...line(17, 5, -50, -20, .2), ...line(17.4, 5, 50, 20, .2)] , wish: true },
  { music: 2, hint: 'guard', ev: [[0, 'spucker', 0, {}], [7, 'spucker', -30, {}], [7.6, 'spucker', 30, {}], ...line(12, 6, -50, 50, .3), [15, 'spucker', -48, {}], [16, 'spucker', 48, {}], [17, 'spucker', 0, { top: 7 }]] },
  { act: 'abend', name: 'Abend', music: 2, hint: 'aal', ev: [[0, 'aal', 0, {}], ...line(9, 5, -50, -14, .3), ...line(12, 5, 50, 14, .3), [15, 'spucker', -34, {}], [16, 'aal', 0, { dir: -1 }]], wish: true },
  { music: 3, hint: 'laterne', ev: [[0, 'laterne', 0, {}], ...line(6, 6, -60, 60, .3), [10, 'spucker', -42, {}], [11, 'spucker', 42, {}], ...line(15, 8, 50, -50, .2), [18, 'laterne', -30, {}]] },
  { music: 3, ev: [[0, 'gross', -26, {}], [3, 'gross', 26, {}], [9, 'aal', 0, { dir: -1 }], ...line(13, 8, 55, -55, .25), [17, 'spucker', -50, {}], [17.5, 'spucker', 50, {}], [20, 'gross', 0, {}]], wish: true },
  { act: 'nacht', name: 'Nacht', music: 2, ev: [[0, 'aal', -20, {}], [1.2, 'aal', 20, { dir: -1 }], [6, 'spucker', -50, {}], [6.5, 'spucker', 50, {}], [7, 'spucker', 0, { top: 8 }], ...line(13, 9, -60, 60, .2), [18, 'laterne', 0, {}], [21, 'aal', 0, {}]] },
  { music: 3, ev: [[0, 'laterne', -30, {}], [.6, 'laterne', 30, {}], ...line(5, 10, -55, 55, .22), ...line(12, 10, 55, -55, .22), [16, 'gross', 0, {}], [19, 'spucker', -44, { volley: 2 }], [20, 'spucker', 44, { volley: 2 }]], wish: true },
  { music: 4, ev: [[0, 'gross', -40, {}], [.5, 'gross', 40, {}], [4, 'aal', 0, {}], [7, 'spucker', -22, { volley: 2 }], [7.5, 'spucker', 22, { volley: 2 }], ...line(11, 12, -60, 60, .15), [15, 'aal', 10, { dir: -1 }], [17, 'laterne', 0, { top: 6 }], ...line(20, 12, 60, -60, .15)], wish: true }
];
const TOUGH = [1.2, 1.9, 2.4, 4, 5.2, 6.2, 8.2, 9.4, 10.5], HURT = [1, 1.1, 1.2, 1.5, 1.6, 1.8, 2, 2.1, 2.2, 2.2], LUCK = [1.3, 1, .85, .65, .6, .55, .5, .45, .4, .5];

const WISHES = [
  { id: 'falz', t: 'Scharfer Falz', d: 'Jeder Treffer zählt anderthalbfach.', f: m => m.dmg *= 1.5, max: 3 },
  { id: 'wind', t: 'Rückenwind', d: 'Dein Schwarm fliegt ein Drittel schneller.', f: m => m.speed *= 1.33, max: 2 },
  { id: 'gold', t: 'Blattgold', d: 'Jeder achte Kranich ist golden und trifft fünffach.', f: m => m.gold = m.gold ? 4 : 8, max: 2 },
  { id: 'doppel', t: 'Doppelfalz', d: 'Besiegte Tinte gibt die Hälfte mehr Kraniche.', f: (m, g) => g.luck *= 1.5, max: 2 },
  { id: 'spiegel', t: 'Spiegelpapier', d: 'Größerer Fächer. Zurückgeworfene Tinte trifft vierfach.', f: (m, g) => { m.guard *= 1.35; g.reflect *= 4; }, max: 1 },
  { id: 'sog', t: 'Witterung', d: 'Kraniche biegen von selbst zum nächsten Ziel ab.', f: m => m.magnet *= 1.7, max: 1 },
  { id: 'feuer', t: 'Zunder', d: 'Besiegte Tinte platzt und reißt Nachbarn mit.', f: (m, g) => g.burst += 1, max: 2 },
  { id: 'ruhe', t: 'Ruhe', d: 'Wirst du getroffen, verlierst du nur halb so viele Kraniche.', f: (m, g) => g.calm *= .5, max: 1 }
];
const HINTS = { // icon zeigt, welche Taste oder Geste gemeint ist
  wahl: { icon: 'send', controller: 'Ziel auf einen Zettel und\nhalte den Trigger,\nbis er ganz rot ist.', hand: 'Handfläche nach vorn und zielen.\nDaumen und Zeigefinger zusammen\nund halten, bis der Zettel rot ist.', maus: 'Ziel auf einen Zettel und\nhalte die linke Maustaste,\nbis er ganz rot ist.' },
  send: { icon: 'send', controller: 'Trigger halten: der Schwarm greift an.\nSchwing die Hand durch die Tinte.\nLoslassen holt ihn zurück.', hand: 'Daumen und Zeigefinger zusammen: Angriff.\nSchwing die Hand durch die Tinte.\nÖffnen holt den Schwarm zurück.', maus: 'Linke Maustaste halten: Angriff.\nZieh den Schwarm durch die Tinte.\nLoslassen holt ihn zurück.' },
  guard: { icon: 'guard', controller: 'Greiftaste am Griff halten: Fächer.\nHalt ihn vor die Tintenkugeln,\ndann fliegen sie zurück.', hand: 'Faust machen: Fächer.\nHalt ihn vor die Tintenkugeln,\ndann fliegen sie zurück.', maus: 'Rechte Maustaste halten: Fächer.\nHalt ihn vor die Tintenkugeln,\ndann fliegen sie zurück.' },
  zahl: 'Die Zahl vor dir sind deine Kraniche.\nTreffer kosten welche, besiegte Tinte bringt neue.\nBei null ist Schluss.',
  aal: 'Folge dem Aal mit dem Schwarm, vom Kopf bis zum Schwanz.', laterne: 'Triff durch die Lücken im Goldschild.', wal: 'Brich die acht roten Siegel.', stirn: 'Das letzte Siegel sitzt auf der Stirn. Beide Hände!'
};

export class Game {
  state = 'titel'; time = 0; slow = 0; wave = 0; chain = 0; chainT = 0; best = null; whaleRate = 1; vr = false;
  constructor(scene, flock, foes, whale, fx, sound, input) {
    Object.assign(this, { flock, foes, whale, fx, sound, input }); foes.game = whale.game = this;
    this.board = new Panel(scene, 1.24, .5, 420, { curve: .12 }); this.board.mesh.position.set(0, .5, -2.15); this.board.mesh.rotation.x = -.43;
    this.hintP = new Panel(scene, 2.7, .84, 300, { curve: .06 }); this.hintP.mesh.position.set(0, 1.02, -4.3); this.hintP.mesh.rotation.x = -.14; this.hintP.u.uOpen.value = 0;
    this.title = new Panel(scene, 7.4, 2.1, 210, { alpha: true }); this.title.mesh.renderOrder = 20;
    this.strips = [0, 1, 2].map(() => { const p = new Panel(scene, 1.3, 2.7, 330, { curve: .05 }); p.u.uSway.value = .5; return p; }); this.opts = [];
    try { this.best = JSON.parse(localStorage.getItem('tausend.best')); } catch { }
    try { this.known = !!localStorage.getItem('tausend.geuebt'); } catch { } if (this.best) this.known = true;
    this.resetRun(); this.toTitle();
  }
  resetRun() { this.luck = 1; this.reflect = 1; this.burst = 0; this.calm = 1; this.taken = {}; Object.assign(this.flock.mods, { speed: 1, dmg: 1, magnet: 1, guard: 1, gold: 0, wash: 1 }); this.stats = { t: 0, lost: 0, chain: 0, kills: 0, parry: 0, peak: 0 }; this.flock.reset(100); this.save = null; }
  board0() { const b = this.board; b.paper(); b.x.fillStyle = RED; b.x.fillRect(0, 0, b.w, 13); b.x.fillRect(0, b.h - 13, b.w, 13); b.text('von 1000 Kranichen', 31, b.w / 2, b.h - 42); b.done(); b.mesh.visible = true; }
  heading(big, small = '', dur = 3.2) {
    const p = this.title, x = p.x; x.clearRect(0, 0, p.w, p.h); x.lineJoin = 'round'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const put = (s, px, y, font) => { x.font = `${font.includes('Zen') ? 700 : 400} ${px}px ${font}`; const wide = x.measureText(s).width, k = Math.min(1, p.w * .93 / wide); x.save(); x.translate(p.w / 2, y); x.scale(k, k); x.strokeStyle = INK; x.lineWidth = px * .2; x.strokeText(s, 0, 0); x.fillStyle = '#fff6e4'; x.fillText(s, 0, 0); x.restore(); };
    put(big, 190, small ? 150 : 220, DISPLAY); if (small) put(small, 62, 335, TEXT); p.done(); this.titleT = dur; p.mesh.visible = true;
  }
  hint(k, dur = 13) {
    if (!k) { this.hintT = 0; return; } const h = HINTS[k], s = typeof h === 'string' ? h : h[this.input.kind], p = this.hintP; p.paper(); p.x.fillStyle = RED; p.x.fillRect(0, 0, 14, p.h); p.x.fillRect(p.w - 14, 0, 14, p.h);
    if (h.icon) { device(p.x, 128, p.h / 2, p.h / 235, this.input.kind, h.icon); p.fit(s, 45, p.w - 290, p.h * .84, INK, 1.3, p.w / 2 + 110); } else p.fit(s, 45, p.w * .9, p.h * .86); p.done(); this.hintT = dur; this.hintK = k; this.hintFor = this.input.kind;
  }

  // Auswahl per Schwarm: Zettel hängen in der Luft, Kraniche füllen sie rot
  offer(list, cb) {
    this.opts = list.map((o, i) => { const p = this.strips[i], n = list.length, az = (i - (n - 1) / 2) * (this.foes.arc < .5 ? 13 : 25), q = polar(az, 6.4, 2.35), H = this.input.head; p.mesh.position.set(H.x + q.x, H.y + .02, H.z + q.z); p.mesh.rotation.set(0, -az * Math.PI / 180, 0); p.u.uFill.value = 0; p.u.uFlash.value = 0; p.u.uOpen.value = 0; p.mesh.visible = true; this.drawStrip(p, o);
      const t = { x: p.mesh.position.x, y: p.mesh.position.y, z: p.mesh.position.z, vx: 0, vy: 0, vz: 0, r: .85, on: false, pull: true, clean: true, fill: 0, o, p }; t.hit = (d, h, x, y, z) => { t.fill += 1 / Math.max(26, this.flock.n * .2); t.p.u.uFlash.value = .25; this.sound.hit(0); this.fx.emit(x, y, z, rand(-1, 1), 1, rand(1), .06, .5, 'zinnober'); }; return t; });
    this.pick = cb; this.optT = 0; this.armed = false; this.hint('wahl', 1e9);
  }
  drawStrip(p, o) {
    const { x, w, h } = p; p.paper(); x.fillStyle = INK; x.fillRect(0, 0, w, 22); x.fillRect(0, h - 22, w, 22); x.beginPath(); x.arc(w / 2, 64, 15, 0, 7); x.fill();
    x.save(); x.translate(w / 2, 250); x.scale(2, 2); x.fillStyle = x.strokeStyle = RED; x.beginPath(); (ICONS[o.id] || ICONS.falz)(x); x.restore();
    let px = 62; x.font = `${px}px ${DISPLAY}`; while (Math.max(...o.t.split('\n').map(l => x.measureText(l).width)) > w * .86) x.font = `${--px}px ${DISPLAY}`; x.fillStyle = INK; x.textAlign = 'center'; x.textBaseline = 'middle'; o.t.split('\n').forEach((l, i) => x.fillText(l, w / 2, 440 + i * px * 1.15)); p.text(o.d, 41, w / 2, 540 + (o.t.split('\n').length - 1) * px * 1.1, INK, TEXT, w * .84, 1.32); p.done();
  }
  updateOffer(dt) {
    if (!this.opts.length) return; this.optT += dt; const H = this.input.hands; if (this.optT > .7 && H.every(h => !h.send)) this.armed = true;
    for (const o of this.opts) { const u = o.p.u; u.uOpen.value = smooth(0, .6, this.optT); u.uFlash.value *= Math.exp(-9 * dt); u.uFill.value += (o.fill - u.uFill.value) * Math.min(1, dt * 14); if (o.fill > 0 && o.fill < 1) o.fill = Math.max(0, o.fill - dt * .12); if (this.armed && !o.on) { o.on = true; this.foes.targets.push(o); }
      if (o.fill >= 1) { const cb = this.pick, c = o.o; for (const q of this.opts) { q.on = false; q.p.mesh.visible = false; this.fx.burst(q.x, q.y, q.z, q === o ? 50 : 12, q === o ? 6 : 3, q === o ? .26 : .16, q === o ? ['zinnober', 'papier', 'gold'] : ['papier']); } this.fx.ring(o.x, o.y, o.z, 3, 'zinnober', .5); this.opts = []; this.hint(); this.sound.chime(); this.sound.clapper(1); this.input.hands.forEach(h => h.pulse(.6, 120)); cb(c); return; } }
  }

  toTitle() { this.state = 'titel'; this.hintT = 0; this.whale.end(); this.foes.clear(); palette.set('morgen', 2); this.sound.mood('morgen'); this.sound.want = 0; this.board.mesh.visible = false; this.opts = []; this.strips.forEach(s => s.mesh.visible = false); }
  titleOffer() {
    const o = [{ id: 'falz', t: 'Beginnen', d: this.known ? 'Neun Wellen, dann der Wal.' : 'Erst zwei Handgriffe üben, dann geht es los.' }]; if (this.best) o.push({ id: 'sog', t: 'Endlos', d: `Wellen ohne Ende.\nDein Rekord: Welle ${this.best.endless || 0}` }); if (this.known) o.push({ id: 'spiegel', t: 'Üben', d: 'Angreifen und abwehren in Ruhe ausprobieren.' });
    this.state = 'titel'; this.heading('Tausend', 'Wer tausend Kraniche faltet, hat einen Wunsch frei.', 1e9); this.offer(o, c => { this.titleT = .5; this.resetRun(); this.endless = c.id === 'sog'; this.board0(); if (c.id === 'spiegel' || !this.known) this.practice(0); else this.startWave(0); });
  }
  // Übung: jeder Schritt wartet, bis der Handgriff wirklich geklappt hat. Treffer kosten hier nichts.
  practice(i) { this.state = 'uebung'; this.foes.clear(); this.step = i; this.stepT = 0; this.stats.kills = this.stats.parry = 0; this.foes.tough = i ? 40 : 1; this.foes.speed = .8; this.stepAll = 0; this.sound.want = 1; this.heading(['Angreifen', 'Abwehren', 'Bereit?'][i], '', 3); this.hint(['send', 'guard', 'zahl'][i], 1e9); this.sound.clapper(1); }
  updatePractice(dt, sdt) {
    this.stepT += dt; this.stepAll += dt; const i = this.step, empty = !this.foes.alive && this.stepT > 1.2;
    if (i === 0) { if (this.stats.kills >= 4) { this.sound.chime(true); this.practice(1); } else if (empty) { this.stepT = 0; [-16, 0, 16].forEach(a => this.foes.spawn('klecks', a, { top: 4.5 })); } }
    else if (i === 1) { if (this.stats.parry >= 2 || this.stepAll > 60) { this.foes.clear(); this.sound.chime(true); this.practice(2); } else if (empty) { this.stepT = 0; this.foes.spawn('spucker', 0, {}); } }
    else if (this.stepT > 6.5) { this.known = true; try { localStorage.setItem('tausend.geuebt', '1'); } catch { } this.hint(); this.resetRun(); this.startWave(0); }
  }

  startWave(i) {
    this.wave = i; this.state = 'welle'; this.wt = -1.6; this.ei = 0; const W = this.endless ? this.makeWave(i) : WAVES[i]; this.W = W; const k = Math.min(i, 9);
    this.foes.tough = this.endless ? 1.2 + i * .9 + i * i * .09 : TOUGH[k]; this.foes.speed = this.endless ? Math.min(1.9, 1 + i * .045) : 1 + i * .04; this.pain = this.endless ? 1 + i * .15 : HURT[k];
    if (W.act) { palette.set(W.act, i ? 6 : 1.5); this.sound.mood(W.act); if (W.name) this.heading(W.name, this.endless ? '' : ['Neun Wellen, dann der Wal.', 'Die Tinte wird zäher.', 'Lass das Licht nicht ausgehen.'][i / 3 | 0]); this.sound.clapper(3); if (!this.endless) this.save = { i, n: Math.max(this.flock.n, [100, 200, 380][i / 3 | 0]), mods: { ...this.flock.mods }, luck: this.luck, reflect: this.reflect, burst: this.burst, calm: this.calm, taken: { ...this.taken } }; } else if (this.endless) this.heading('Welle ' + (i + 1), '', 2);
    this.sound.want = W.music; this.hint(W.hint);
  }
  makeWave(i) { const ev = [], b = 4 + i * 1.6; let t = 0, left = b; while (left > 0) { const r = Math.random(), az = rand(-55, 55); if (r < .45) { const n = Math.min(12, 5 + (i / 2 | 0)); ev.push(...line(t, n, az, -az * rand(.4, 1), .22)); left -= 2; } else if (r < .65) { ev.push([t, 'spucker', az, { volley: 1 + (i / 5 | 0) }]); left -= 1.4; } else if (r < .8 && i > 1) { ev.push([t, 'aal', az * .4, { dir: r < .72 ? 1 : -1 }]); left -= 3; } else if (r < .9 && i > 2) { ev.push([t, 'gross', az, {}]); left -= 3; } else if (i > 3) { ev.push([t, 'laterne', az, {}]); left -= 3.5; } t += rand(1.2, 3.4); } ev.sort((a, b) => a[0] - b[0]); return { act: ['morgen', 'abend', 'nacht', 'finsternis'][(i / 3 | 0) % 4], music: Math.min(4, 2 + (i / 4 | 0)), ev, wish: i % 2 === 1 }; }
  wishes(next) { this.state = 'wunsch'; this.sound.want = 1; const pool = WISHES.filter(w => (this.taken[w.id] || 0) < w.max).sort(() => Math.random() - .5).slice(0, 3); if (!pool.length) return next(); this.heading('Wähle einen Wunsch', '', 3.5); this.offer(pool, w => { this.taken[w.id] = (this.taken[w.id] || 0) + 1; w.f(this.flock.mods, this); next(); }); }
  startBoss() { this.state = 'wal'; if (this.flock.n < 400) this.flock.gain(400 - this.flock.n, 0, 6, -9, 9); this.wave = 9; palette.set('finsternis', 5); this.sound.mood('finsternis'); this.sound.want = 4; this.pain = HURT[9]; this.foes.tough = 6; this.foes.speed = 1.15; this.whaleRate = 1; this.heading('Der Wal', 'Acht Siegel halten die Tinte fest.', 4); this.hint('wal'); this.save = { i: 9, n: Math.max(this.flock.n, 450), mods: { ...this.flock.mods }, luck: this.luck, reflect: this.reflect, burst: this.burst, calm: this.calm, taken: { ...this.taken } }; this.bossT = 3.5; }
  lose() { this.state = 'verloren'; this.whale.end(); this.foes.clear(); this.opts = []; this.sound.want = 0; this.hintT = 0; this.endT = 0; if (this.endless) this.record({ endless: Math.max(this.best?.endless || 0, this.wave + 1) }); this.heading('Verlaufen', this.endless ? `Bis Welle ${this.wave + 1}` : 'Die Tinte war schneller. Papier gibt es genug.', 1e9); }
  record(r) { this.best = { ...(this.best || {}), ...r }; try { localStorage.setItem('tausend.best', JSON.stringify(this.best)); } catch { } }
  win() { this.state = 'sieg'; this.endT = 0; this.whale.v = 10; this.hintT = 0; palette.set('wunsch', 7); this.sound.mood('wunsch'); this.sound.want = 2; this.foes.list.forEach(e => { e.dead = true; e.parts.forEach(p => { if (p.on) this.foes.pop(p.x, p.y, p.z, p.r, 4, 1); p.on = false; }); }); this.foes.shots.forEach(s => s.on = false); this.foes.sweep(); this.sound.chime(true); }

  // Rückmeldungen aus der Welt
  onDamage(x, y, z, h) { this.sound.hit(this.sound.pan(x, z, this.input.head)); this.hh ??= [0, 0]; this.hh[h]++; }
  onClang(x, y, z, h) { this.sound.clang(this.sound.pan(x, z, this.input.head)); this.fx.emit(x, y, z, rand(-3, 3), rand(3), rand(-3, 3), .09, .4, 'gold'); }
  onSpit(x, y, z) { this.sound.spit(this.sound.pan(x, z, this.input.head)); }
  onShot(s) { this.sound.hit(0); }
  onReflect(s, h) { this.stats.parry++; this.sound.parry(this.sound.pan(s.x, s.z, this.input.head)); h.pulse(.9, 90); }
  onKill(e, s, gain, part = false) {
    this.chain++; this.chainT = 2.6; this.stats.chain = Math.max(this.stats.chain, this.chain); if (!part) this.stats.kills++;
    const n = this.flock.gain(Math.round(gain * this.luck * (this.endless ? 1 : LUCK[Math.min(this.wave, 9)]) * (1 + Math.min(this.chain, 20) * .02)), s.x, s.y, s.z, s.r * 2); if (n && gain > 3) this.fx.number(s.x, s.y + s.r, s.z, n);
    this.sound.kill(this.sound.pan(s.x, s.z, this.input.head), this.chain, gain > 12); if (gain > 12) this.slow = Math.max(this.slow, .16);
    if (this.burst) { const R = 2.6 + this.burst * .9; this.fx.ring(s.x, s.y, s.z, R, 'zinnober', .3); for (const q of [...this.foes.targets]) if (q.on && q !== s && q.pull && !q.clean && Math.hypot(q.x - s.x, q.y - s.y, q.z - s.z) < R + q.r) { this.depth = (this.depth || 0) + 1; if (this.depth < 9) q.hit(5 * this.burst * this.flock.mods.dmg, 0, q.x, q.y, q.z); this.depth--; } }
    this.peak();
  }
  peak() { this.stats.peak = Math.max(this.stats.peak, this.flock.n); if (this.flock.n >= MAX && !this.wished && this.state !== 'sieg') { this.wished = true; this.flock.wish = 12; this.heading('Tausend!', 'Zwölf Sekunden Gold: dreifacher Schaden.', 4); this.sound.chime(true); this.sound.clapper(4); this.input.hands.forEach(h => h.pulse(1, 400)); } }
  onHurt(n, at) {
    if (this.state !== 'welle' && this.state !== 'wal') return; const H = this.input.head; n = Math.round(n * this.pain * this.calm); const k = this.flock.lose(n, H.x, H.y, H.z); this.stats.lost += k; this.chain = 0; this.hurtT = 1; this.sound.hurt(); this.input.hands.forEach(h => h.pulse(1, 220));
    if (this.flock.n <= 0) this.lose();
  }
  onSeal(w, s) { this.slow = .55; this.sound.crash(this.sound.pan(s.x, s.z, this.input.head)); this.sound.chime(); this.input.hands.forEach(h => h.pulse(1, 260)); const n = this.flock.gain(16, s.x, s.y, s.z, 4); if (n) this.fx.number(s.x, s.y + 1.5, s.z, n); this.whaleRate += .08; if (w.broken === 8) { this.heading('Das letzte Siegel', '', 3.5); this.hint('stirn'); } if (w.free) this.won = true; this.peak(); }
  onWhaleCall(w) { this.sound.call(Math.sin(w.pass * 2) * .6); }
  onBreach(w) { const H = w.spine[0]; this.sound.crash(this.sound.pan(H.x, H.z, this.input.head)); this.input.hands.forEach(h => h.pulse(.35, 300)); }
  onSlam(w) { if (w.free || this.state !== 'wal') return; this.onHurt(26, w); }

  update(dt) {
    this.slow = Math.max(0, this.slow - dt); const S = this.sound, F = this.flock, I = this.input; const sdt = dt * (this.slow > 0 ? .3 : 1); this.time += dt; this.sdt = sdt;
    if (this.state === 'titel' && !this.opts.length && this.live) this.titleOffer();
    if (this.state === 'welle') {
      this.stats.t += dt; this.wt += sdt; while (this.ei < this.W.ev.length && this.W.ev[this.ei][0] <= this.wt) { const [, k, az, o] = this.W.ev[this.ei++]; this.foes.spawn(k, az, { ...o }); }
      if (this.ei >= this.W.ev.length && !this.foes.alive) { const next = () => this.wave >= 8 && !this.endless ? this.startBoss() : this.startWave(this.wave + 1); this.sound.chime(true); this.slow = .35; if (this.endless) this.record({ endless: Math.max(this.best?.endless || 0, this.wave + 1) }); this.W.wish ? this.wishes(next) : next(); }
    } else if (this.state === 'uebung') this.updatePractice(dt, sdt);
    else if (this.state === 'wal') { this.stats.t += dt; if (this.bossT > 0 && (this.bossT -= dt) <= 0) this.whale.begin((150 + this.flock.n * .5) * Math.sqrt(this.flock.mods.dmg), this.foes.arc); }
    else if (this.state === 'sieg') {
      this.endT += dt; if (F.n < MAX && this.endT > 1) { this.gainAcc = (this.gainAcc || 0) + dt * 130; const k = this.gainAcc | 0; this.gainAcc -= k; const b = this.whale.spine[5]; F.gain(k, b.x, b.y, b.z, 5); }
      if (this.endT > 9.5 && !this.shown) { this.shown = true; const t = Math.round(this.stats.t), s = `${t / 60 | 0}:${String(t % 60).padStart(2, '0')}`; const nb = !this.best?.time || t < this.best.time; if (nb) this.record({ time: t }); this.heading('Wünsch dir was', `${s} Minuten · ${this.stats.lost} verloren · längste Kette ${this.stats.chain}`, 1e9); this.offer([{ id: 'ruhe', t: 'Noch einmal', d: nb ? 'Neue Bestzeit.\nDer Wal bleibt noch ein bisschen.' : 'Der Wal bleibt noch ein bisschen.' }], () => { this.shown = this.wished = false; this.titleT = .4; this.toTitle(); }); }
    } else if (this.state === 'verloren') { this.endT += dt; if (F.n < 60 && this.endT > 1.5) F.gain(1, rand(-3, 3), 2, -5, 1); if (this.endT > 3 && !this.opts.length) this.offer(this.endless || !this.save ? [{ id: 'falz', t: 'Zum Anfang', d: 'Neues Papier, neues Glück.' }] : [{ id: 'falz', t: 'Weiter', d: this.save.i === 9 ? 'Zurück zum Wal.' : 'Zurück zum Beginn dieser Tageszeit.' }, { id: 'ruhe', t: 'Zum Anfang', d: 'Neues Papier, neues Glück.' }], c => { this.titleT = .4; if (c.t === 'Weiter') this.restore(); else { this.wished = false; this.toTitle(); } }); }
    const gr = .74 * F.mods.guard; this.foes.update(sdt, I.head, I.hands, gr); this.whale.update(sdt, I.head); this.updateOffer(dt);
    this.hh = [0, 0]; F.step(sdt, I.hands, this.foes.targets, I.head); this.foes.sweep(); if (this.won) { this.won = false; this.win(); } // erst nach der Schwarmschleife aufräumen
    I.hands.forEach((h, i) => { const n = this.hh[i]; if (n) h.pulse(clamp(.15 + n * .05, 0, .6), 18); else if (h.send && this.time % .12 < dt) h.pulse(.06, 12); });
    this.fx.step(sdt); if ((this.chainT -= dt) < 0) this.chain = 0; this.hurtT = Math.max(0, (this.hurtT || 0) - dt * 2);
    S.flock(Math.min(1, F.out[0] / 120), Math.min(1, F.out[1] / 120), Math.min(1, F.n / 500));
    // Tafeln
    this.titleT -= dt; const T = this.title.mesh; if (T.visible) { const a = smooth(0, .5, this.titleT), H = I.head; T.position.set(H.x, H.y + 3.1 + (1 - a) * .6, H.z - 10); this.title.u.uOpen.value = Math.min(1, a, 1); if (this.titleT <= 0) T.visible = false; }
    this.idle = I.hands.some(h => h.send) || this.state !== 'welle' || !this.foes.alive ? 0 : (this.idle || 0) + dt; if (this.idle > 8 && this.hintT <= 0) { this.idle = 0; this.hint('send', 8); } // wer nicht angreift, bekommt den Handgriff noch einmal gezeigt
    if (this.hintT > 0 && this.hintFor !== I.kind) this.hint(this.hintK, this.hintT); // Controller weggelegt oder aufgenommen
    this.hintT = (this.hintT || 0) - dt; const o = this.hintP.u.uOpen, M = this.hintP.mesh; o.value += ((this.hintT > 0 ? 1 : 0) - o.value) * Math.min(1, dt * 7); M.visible = o.value > .01;
    if (this.opts.length) { M.position.set(I.head.x, I.head.y - .98, I.head.z - 2.6); M.rotation.x = -.38; M.scale.setScalar(.52); } else { M.position.set(0, 1.02, -4.3); M.rotation.x = -.14; M.scale.setScalar(1); }
    this.board.u.uFlash.value = 0; this.bumpN = this.bumpN ?? F.n; this.bump = Math.max(0, (this.bump || 0) - dt * 5); if (F.n > this.bumpN) this.bump = Math.min(1, this.bump + .3); this.bumpN = F.n;
  }
  restore() { const s = this.save; Object.assign(this.flock.mods, s.mods); this.luck = s.luck; this.reflect = s.reflect; this.burst = s.burst; this.calm = s.calm; this.taken = { ...s.taken }; this.flock.reset(s.n); this.wished = false; if (s.i === 9) this.startBoss(); else this.startWave(s.i); }
  draw() {
    const H = this.input.head; this.foes.draw(H); this.whale.draw(H); this.foes.flush(); this.flock.draw();
    this.fx.draw(this.flock.n, this.board.mesh.visible ? { x: 0, y: this.board.mesh.position.y + .062 * this.board.mesh.scale.x, z: -2.15 + .035, s: .25 * this.board.mesh.scale.x * (1 + this.bump * .14), c: this.hurtT > 0 ? [.85, .23, .14] : [.1, .08, .125] } : null);
  }
}
