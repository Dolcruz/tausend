// Einstieg der Quest-App: Schriften und gebackene Klänge laden, dann das ganz normale Spiel starten.
import { BakedSound } from '../js/klang.js';
class AppSound extends BakedSound { constructor() { super(); Object.assign(this, { c0: pre.c0, S: pre.S }); } }
const pre = new BakedSound(), font = async (name, url, weight) => { const f = new FontFace(name, `url(${url})`, { weight }); await f.load(); document.fonts.add(f); };
globalThis.TAUSEND_APP = { Sound: AppSound, ready: Promise.all([font('Dela Gothic One', 'fonts/dela.woff2', '400'), font('Zen Kaku Gothic New', 'fonts/zen700.woff2', '700'), pre.fetchAll()]) };
import('../js/main.js');
