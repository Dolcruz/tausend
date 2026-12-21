// Kleine Helfer, die überall gebraucht werden.
export const TAU = Math.PI * 2, GOLD = 2.399963;
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const frac = x => x - Math.floor(x);
export const hash = n => frac(Math.sin(n * 127.1 + 3.7) * 43758.5453);
// Azimut in Grad (0 = geradeaus, positiv = rechts) in eine Weltposition
export const polar = (deg, dist, y, out = {}) => {
  const a = deg * Math.PI / 180;
  out.x = Math.sin(a) * dist; out.y = y; out.z = -Math.cos(a) * dist; return out;
};
