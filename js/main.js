import * as THREE from 'three';
import { U, mat, palette } from './palette.js';
import { buildWorld } from './world.js';
import { Flock } from './cranes.js';
import { Fx, inst } from './fx.js';
import { Foes } from './foes.js';
import { Whale } from './whale.js';
import { Sound } from './audio.js';
import { FINGERS, Input } from './input.js';
import { Game } from './game.js';
import { Panel } from './panels.js';
import { lerp } from './util.js';

const APP = globalThis.TAUSEND_APP; // gesetzt von app/start.js, wenn das Spiel als eigene App auf der Quest läuft

const $ = s => document.querySelector(s), canvas = $('#c'), msg = t => { $('#msg').textContent = t; };
THREE.ColorManagement.enabled = false;

async function boot() {
  await Promise.allSettled([document.fonts.load('40px "Dela Gothic One"'), document.fonts.load('700 40px "Zen Kaku Gothic New"')]);
  if (APP) await APP.ready;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // Farben sind direkt als Bildschirmwerte gemischt, wie Druckfarben
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFramebufferScaleFactor(1.1);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(72, 1, .05, 500); camera.position.set(0, 1.6, 0);
  buildWorld(scene);
  const flock = new Flock(scene), fx = new Fx(scene, '"Dela Gothic One", sans-serif'), foes = new Foes(scene, fx), whale = new Whale(scene, foes, fx), sound = APP ? new APP.Sound() : new Sound(), input = new Input(canvas);
  const game = new Game(scene, flock, foes, whale, fx, sound, input);
  const limbs = buildLimbs(scene), perf = new Panel(scene, .5, .14, 900); perf.mesh.position.set(-.75, .75, -1.7); let showPerf = false, frames = 0, acc = 0, worst = 0;

  const size = () => { const w = innerWidth, h = innerHeight; if (renderer.xr.isPresenting) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w > h ? 68 : 84; camera.updateProjectionMatrix(); foes.arc = game.vr ? 1 : Math.min(.62, .2 + .24 * w / h); };
  addEventListener('resize', size); size();

  let last = 0, recentered = false, base = null, look = { y: 0, p: 0 };
  function step(dt, frame) {
    const xr = renderer.xr.isPresenting; let space = xr ? renderer.xr.getReferenceSpace() : null;
    if (xr && frame && !recentered && space) { // Bühne nach der Blickrichtung beim Start ausrichten
      const p = frame.getViewerPose(space); if (p) { const o = p.transform.orientation, yaw = Math.atan2(2 * (o.w * o.y + o.x * o.z), 1 - 2 * (o.y * o.y + o.x * o.x)), t = p.transform.position; base = space; space = base.getOffsetReferenceSpace(new XRRigidTransform({ x: t.x, y: 0, z: t.z }, { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) })); renderer.xr.setReferenceSpace(space); recentered = true; }
    }
    if (!xr) { const k = 1 - Math.exp(-3.5 * dt), m = input.m, play = game.live; look.y = lerp(look.y, play ? -m.x * .42 : Math.sin(U.uTime.value * .13) * .06, k); look.p = lerp(look.p, play ? .02 + m.y * .2 : .13, k); camera.rotation.set(look.p, look.y, 0, 'YXZ'); camera.updateMatrixWorld(); }
    input.update(dt, camera, xr ? frame : null, space); const H = input.head; U.uHead.value.set(H.x, H.y, H.z); if (input.toggle) { input.toggle = false; showPerf = !showPerf; perf.mesh.visible = showPerf; }
    if (game.live) game.update(dt); else { flock.step(dt, idleHands, [], H); fx.step(dt); }
    U.uTime.value += game.live ? game.sdt : dt; palette.update(dt); game.draw(); limbs(input, xr);
  }
  const idleHands = input.hands;
  renderer.setAnimationLoop((t, frame) => {
    const raw = (t - last) / 1000; last = t; if (paused) { renderer.render(scene, camera); return; }
    const dt = Math.min(.05, Math.max(.001, raw || .016)); step(dt, frame); sound.update(); renderer.render(scene, camera);
    if (showPerf) { frames++; acc += raw; worst = Math.max(worst, raw); if (acc > .5) { perf.paper(); perf.text(`${Math.round(frames / acc)} Bilder/s, langsamstes ${(worst * 1000).toFixed(0)} ms, ${renderer.info.render.calls} Calls`, 22, perf.w / 2, perf.h / 2); perf.done(); frames = acc = worst = 0; } }
  });
  let paused = false;

  // Einstieg
  const begin = vr => { sound.init(); game.vr = vr; game.live = true; game.board.mesh.scale.setScalar(vr ? 1 : .62); game.board.mesh.position.set(0, vr ? .5 : .74, -2.15); document.body.classList.add('play'); size(); foes.arc = vr ? 1 : foes.arc; if (!game.opts.length && game.state === 'titel') game.titleOffer(); };
  const leave = () => { document.body.classList.remove('play'); game.live = false; paused = false; game.wished = game.shown = false; game.title.mesh.visible = false; game.hintP.mesh.visible = false; game.toTitle(); game.resetRun(); size(); };
  const vrB = $('#vr'), deskB = $('#desk'); let can = false;
  const why = !('xr' in navigator) ? 'Dieser Browser kann kein WebXR. Öffne die Seite im Browser der Quest.' : null;
  if (why) msg(why); else { try { can = await navigator.xr.isSessionSupported('immersive-vr'); } catch { can = false; } const pol = document.permissionsPolicy || document.featurePolicy; if (!can) msg(pol && !pol.allowsFeature('xr-spatial-tracking') ? 'VR ist in diesem eingebetteten Fenster gesperrt. Auf der Quest brauchst du die Seite direkt, nicht im Rahmen.' : 'Keine VR-Brille gefunden. Am Bildschirm geht es trotzdem.'); }
  vrB.hidden = !can; deskB.classList.toggle('main', !can);
  const enter = async () => {
    try {
      sound.init(); const ask = APP && navigator.xr.offerSession ? 'offerSession' : 'requestSession', s = await navigator.xr[ask]('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking'] }); recentered = false; await renderer.xr.setSession(s); renderer.xr.setFoveation(.6);
      const r = s.supportedFrameRates; if (r && s.updateTargetFrameRate) { const w = [...r].filter(x => x <= 90).pop(); if (w) s.updateTargetFrameRate(w).catch(() => { }); }
      s.addEventListener('visibilitychange', () => { paused = s.visibilityState !== 'visible'; if (sound.ctx) paused ? sound.ctx.suspend() : sound.ctx.resume(); }); s.addEventListener('end', () => { sound.ctx?.resume(); leave(); if (APP) setTimeout(enter, 300); }); begin(true);
    } catch (e) { console.error('VR ließ sich nicht starten: ' + e.message); msg('VR ließ sich nicht starten: ' + e.message); }
  };
  vrB.onclick = enter; if (APP) enter();
  deskB.onclick = () => begin(false); $('#quit').onclick = leave;
  addEventListener('keydown', e => { if (e.code === 'Escape' && game.live && !renderer.xr.isPresenting) leave(); });
  document.addEventListener('visibilitychange', () => { if (renderer.xr.isPresenting) return; paused = document.hidden; sound.ctx && (document.hidden ? sound.ctx.suspend() : sound.ctx.resume()); });
  document.body.classList.add('ready');
  window.tausend = { game, flock, foes, whale, fx, sound, input, palette, renderer, scene, camera, step, U }; // für Tests und Neugierige
}

// Hände aus Papier und Taktstöcke: alles Kapseln in einem Draw Call
function buildLimbs(scene) {
  const C = inst(scene, new THREE.SphereGeometry(1, 12, 9), 64, { iA: 4, iB: 4, iC: 3 }, mat(/* glsl */`
    attribute vec4 iA,iB;attribute vec3 iC;varying vec3 vN,vC;void main(){vec3 d=iB.xyz-iA.xyz;float l=length(d);d/=max(l,1e-5);vec3 r=normalize(cross(d,abs(d.y)>.9?vec3(1,0,0):vec3(0,1,0))),u=cross(d,r);vec3 n=r*position.x+u*position.y+d*position.z;
    vec3 p=position.z>0.?iB.xyz+n*iB.w:iA.xyz+n*iA.w;vN=n;vC=iC;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, /* glsl */`varying vec3 vN,vC;void main(){float l=smoothstep(-.7,.8,dot(normalize(vN),normalize(uSunDir+vec3(0,.8,0))));gl_FragColor=vec4(vC*mix(uDim*1.1,uKey,l),1.);}`));
  const cork = [.8, .6, .4], red = [.87, .26, .16], pap = [1, .95, .86]; let n = 0; const A = C.a;
  const cap = (a, b, r, s, c) => { A.iA.array.set([a.x, a.y, a.z, r], n * 4); A.iB.array.set([b.x, b.y, b.z, s], n * 4); A.iC.array.set(c, n * 3); n++; }, at = (h, d) => ({ x: h.pos.x + h.dir.x * d, y: h.pos.y + h.dir.y * d, z: h.pos.z + h.dir.z * d });
  return (input, xr) => {
    n = 0; for (const h of input.hands) if (h.live) { // eine erkannte Geste färbt die Finger
      if (h.joints) { const J = h.joints; for (const f of FINGERS) { let p = J.wrist; const c = h.guard || (h.send && f[0][0] !== 'm' && f[0][0] !== 'r' && f[0][0] !== 'p') ? red : pap; f.forEach((k, i) => { cap(p, J[k], i ? .0088 : .016, i > 2 ? .0068 : .0088, i ? c : pap); p = J[k]; }); } }
      else { cap(at(h, -.05), at(h, .03), .008, .011, cork); cap(at(h, .038), at(h, .045), .0085, .008, red); cap(at(h, .045), at(h, xr ? .36 : .3), .0045, .0024, pap); cap(at(h, xr ? .36 : .3), at(h, xr ? .362 : .302), .0055, .0055, red); }
    } C.count = n;
  };
}
boot().catch(e => { console.error(e); msg('Start fehlgeschlagen: ' + e.message); });
