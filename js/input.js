// Einheitliche Hände: Controller, Handtracking oder Maus/Touch liefern alle pos, dir, send, guard.
import * as THREE from 'three';
import { clamp } from './util.js';

const hand = () => ({ pos: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, -1), send: false, guard: false, sendT: 0, live: false, gone: 9, kind: 'maus', joints: null, pulse() { } });
const FINGERS = [['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'], ...['index', 'middle', 'ring', 'pinky'].map(f => ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].map(j => `${f}-finger-${j}`))];

export class Input {
  hands = [hand(), hand()]; head = { x: 0, y: 1.6, z: 0, rx: 1, rz: 0 }; kind = 'maus'; bot = null; toggle = false;
  constructor(canvas) {
    this.m = { x: 0, y: .1, l: false, r: false, touch: false }; const m = this.m, pos = e => { m.x = e.clientX / innerWidth * 2 - 1; m.y = -(e.clientY / innerHeight * 2 - 1); };
    this.touches = new Set();
    canvas.addEventListener('pointerdown', e => { pos(e); this.touches.add(e.pointerId); m.touch = e.pointerType === 'touch'; if (e.button === 2 || this.touches.size > 1) { m.r = true; m.l = false; } else m.l = true; try { canvas.setPointerCapture(e.pointerId); } catch { } });
    addEventListener('pointermove', pos); const up = e => { this.touches.delete(e.pointerId); if (e.button === 2 || !this.touches.size) m.r = false; if (e.button !== 2) m.l = this.touches.size > 0 && !m.r; };
    addEventListener('pointerup', up); addEventListener('pointercancel', up); canvas.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('keydown', e => { if (e.code === 'Space') { m.r = true; e.preventDefault(); } }); addEventListener('keyup', e => { if (e.code === 'Space') m.r = false; });
    this.ray = new THREE.Raycaster(); this.v = new THREE.Vector3(); this.q = new THREE.Quaternion();
  }
  update(dt, camera, frame, space) {
    const H = this.head;
    if (frame && space) {
      const vp = frame.getViewerPose(space); if (vp) { const p = vp.transform.position, o = vp.transform.orientation; H.x = p.x; H.y = p.y; H.z = p.z; this.v.set(1, 0, 0).applyQuaternion(this.q.set(o.x, o.y, o.z, o.w)); H.rx = this.v.x; H.rz = this.v.z; }
      if (this.kind === 'maus') this.kind = 'hand'; // bis etwas erkannt ist, Hinweise für die bloßen Hände zeigen
      for (const h of this.hands) h.live = false;
      for (const s of frame.session.inputSources) { if (s.handedness !== 'left' && s.handedness !== 'right') continue; const h = this.hands[s.handedness === 'left' ? 0 : 1]; s.hand ? this.fromHand(h, s, frame, space) : this.fromController(h, s, frame, space); }
      // Beim schnellen Schwingen verliert die Brille die Hand oft für einen Augenblick: so lange gilt die letzte Haltung weiter
      for (const h of this.hands) { h.gone = h.live ? 0 : h.gone + dt; if (h.gone > 0 && h.gone < .4 && h.kind === 'hand') h.live = true; }
    } else {
      const m = this.m; H.x = camera.position.x; H.y = camera.position.y; H.z = camera.position.z; this.v.set(1, 0, 0).applyQuaternion(camera.quaternion); H.rx = this.v.x; H.rz = this.v.z; this.kind = 'maus';
      this.ray.setFromCamera(m, camera); const d = this.ray.ray.direction;
      this.hands.forEach((h, i) => { h.kind = 'maus'; h.live = true; h.joints = null; const s = i ? 1 : -1; h.pos.set(s * .34, -.33, -.62).applyQuaternion(camera.quaternion).add(camera.position); this.v.copy(d).multiplyScalar(24).add(camera.position).sub(h.pos).normalize(); h.dir.lerp(this.v, 1 - Math.exp(-22 * dt)).normalize(); h.guard = m.r; h.want = m.l && !m.r; h.pulse = () => { }; });
    }
    if (this.bot) this.bot(this.hands, H, dt);
    for (const h of this.hands) { h.send = !!h.want && !h.guard && h.live; h.sendT = h.send ? h.sendT + dt : 0; if (!h.live) h.guard = false; }
  }
  fromController(h, s, frame, space) {
    const r = frame.getPose(s.targetRaySpace, space), g = s.gripSpace && frame.getPose(s.gripSpace, space); if (!r) { return; }
    const o = r.transform.orientation, p = (g || r).transform.position; h.live = true; h.kind = this.kind = 'controller'; h.joints = null;
    h.dir.set(0, 0, -1).applyQuaternion(this.q.set(o.x, o.y, o.z, o.w)); h.pos.set(p.x, p.y, p.z); const b = s.gamepad?.buttons; h.want = (b?.[0]?.value ?? 0) > .35; h.guard = (b?.[1]?.value ?? 0) > .45;
    if (b?.[3]?.pressed && !h.stick) this.toggle = true; h.stick = !!b?.[3]?.pressed;
    const act = s.gamepad?.hapticActuators?.[0]; h.pulse = (v, ms) => { try { act?.pulse?.(clamp(v, 0, 1), ms)?.catch?.(() => { }); } catch { } };
  }
  fromHand(h, s, frame, space) {
    const J = n => { const j = s.hand.get(n), p = j && frame.getJointPose(j, space); return p ? p.transform.position : null; }; const w = J('wrist'); if (!w) return;
    const pos = {}; pos.wrist = w; for (const f of FINGERS) for (const n of f) { const p = J(n); if (!p) return; pos[n] = p; }
    h.live = true; h.kind = this.kind = 'hand'; h.joints = pos; const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), mp = pos['middle-finger-phalanx-proximal'];
    const curl = ['middle', 'ring', 'pinky'].reduce((a, f) => a + D(pos[f + '-finger-tip'], w) / D(pos[f + '-finger-phalanx-proximal'], w), 0) / 3; // offen etwa 1.8, Faust etwa 1
    const idx = D(pos['index-finger-tip'], w) / D(pos['index-finger-phalanx-proximal'], w); const pin = D(pos['thumb-tip'], pos['index-finger-tip']), sys = !!s.gamepad?.buttons?.[0]?.pressed;
    h.guard = h.guard ? curl < 1.4 && idx < 1.5 : curl < 1.2 && (idx < 1.12 || (!h.want && idx < 1.3 && pin > .035)); // Kneifen mit eingerollten Fingern ist keine Faust
    h.want = !h.guard && (h.want ? pin < .048 || sys : pin < .024 || (sys && pin < .05));
    h.pos.set(mp.x, mp.y, mp.z); const r = !h.guard && frame.getPose(s.targetRaySpace, space); if (r) { const o = r.transform.orientation; this.v.set(0, 0, -1).applyQuaternion(this.q.set(o.x, o.y, o.z, o.w)); } else this.v.set(mp.x - w.x, mp.y - w.y, mp.z - w.z).normalize();
    h.dir.lerp(this.v, .55).normalize(); h.pulse = () => { };
  }
}
export { FINGERS };
