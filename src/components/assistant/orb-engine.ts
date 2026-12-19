/**
 * Geometry for Clippy's voice orb: two glassy ribbons whose shape depends on the voice state.
 *
 * Each ribbon is an elliptical arc centreline, offset on both sides by a tapered half-width and
 * a travelling wave, then smoothed into a closed cubic Bézier outline. Every state is a set of
 * those parameters that changes over time; a state change blends one set into the next.
 * Pure functions only, so it can run in an animation loop without React re-renders.
 */

export type OrbState = "idle" | "listening" | "thinking" | "speaking" | "muted";

export const ORB_STATES: OrbState[] = ["idle", "listening", "thinking", "speaking", "muted"];

export interface RibbonParams {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  /** start angle, degrees */
  a0: number;
  /** arc length, degrees */
  sweep: number;
  /** maximum width */
  w: number;
  /** wave amplitude across the ribbon */
  amp: number;
  /** waves along the ribbon */
  freq: number;
  /** wave phase, radians */
  ph: number;
}

export interface OrbShape {
  A: RibbonParams;
  B: RibbonParams;
}

export interface OrbPaths {
  a: string;
  b: string;
  c: string;
}

/** Ribbon parameters for a state at time `ms` (in a 200×200 viewBox). */
export function liveShape(state: OrbState, ms: number): OrbShape {
  const T = ms / 1000;
  const s = Math.sin;
  switch (state) {
    case "listening": {
      const p = 0.5 + 0.5 * s(T * 4.4);
      const q = 0.5 + 0.5 * s(T * 4.4 + 1.6);
      return {
        A: { cx: 100, cy: 100, rx: 46 + 7 * p, ry: 30 + 5 * p, a0: 195, sweep: 150, w: 16 + 10 * p, amp: 4, freq: 1.5, ph: T * 3 },
        B: { cx: 100, cy: 100, rx: 46 + 7 * q, ry: 30 + 5 * q, a0: 15, sweep: 150, w: 14 + 10 * q, amp: 4, freq: 1.5, ph: -T * 3 },
      };
    }
    case "thinking": {
      const r = T * 150;
      return {
        A: { cx: 100, cy: 100, rx: 24, ry: 24, a0: r, sweep: 290, w: 15 + 2 * s(T * 3), amp: 2, freq: 2, ph: T * 4 },
        B: { cx: 100, cy: 100, rx: 42, ry: 42, a0: 180 - r * 0.8, sweep: 230, w: 11, amp: 3, freq: 2, ph: -T * 3 },
      };
    }
    case "speaking":
      return {
        A: { cx: 100, cy: 90, rx: 58, ry: 11 + 6 * s(T * 5), a0: 180, sweep: 180, w: 20 + 6 * s(T * 7), amp: 7 + 4 * s(T * 3), freq: 1.5, ph: T * 9 },
        B: { cx: 100, cy: 113, rx: 52, ry: 10 + 5 * s(T * 6 + 1), a0: 0, sweep: 180, w: 16 + 5 * s(T * 8 + 2), amp: 6, freq: 1.8, ph: -T * 8 },
      };
    case "muted":
      return {
        A: { cx: 100, cy: 98, rx: 24, ry: 6, a0: 180, sweep: 180, w: 13, amp: 0, freq: 1, ph: 0 },
        B: { cx: 100, cy: 106, rx: 20, ry: 5, a0: 0, sweep: 180, w: 9, amp: 0, freq: 1, ph: 0 },
      };
    default:
      return {
        A: { cx: 100, cy: 98, rx: 40, ry: 34, a0: -30 + 8 * s(T * 0.5), sweep: 250, w: 24 + 3 * s(T * 0.8), amp: 3, freq: 1, ph: T * 0.6 },
        B: { cx: 116, cy: 122, rx: 36, ry: 13, a0: 190 + 10 * s(T * 0.4), sweep: 160, w: 17 + 2 * s(T), amp: 2, freq: 1, ph: T * 0.7 },
      };
  }
}

const KEYS = ["cx", "cy", "rx", "ry", "a0", "sweep", "w", "amp", "freq", "ph"] as const;

/** Interpolate two shapes; `a0` takes the short way round the circle. */
export function blendShapes(from: OrbShape, to: OrbShape, e: number): OrbShape {
  const mix = (a: RibbonParams, b: RibbonParams): RibbonParams => {
    const out = { ...b };
    for (const k of KEYS) {
      let x = a[k];
      const y = b[k];
      if (k === "a0") x = y + ((((x - y) % 360) + 540) % 360) - 180;
      out[k] = x + (y - x) * e;
    }
    return out;
  };
  return { A: mix(from.A, to.A), B: mix(from.B, to.B) };
}

export function easeInOutCubic(k: number) {
  return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
}

/** Closed SVG path for one ribbon. */
export function ribbonPath(p: RibbonParams, segments = 14): string {
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  const d2r = Math.PI / 180;
  const dir = p.sweep < 0 ? -1 : 1;
  for (let k = 0; k <= segments; k++) {
    const t = k / segments;
    const a = (p.a0 + p.sweep * t) * d2r;
    let x = p.cx + p.rx * Math.cos(a);
    let y = p.cy + p.ry * Math.sin(a);
    const dx = -p.rx * Math.sin(a) * dir;
    const dy = p.ry * Math.cos(a) * dir;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const off = p.amp * Math.sin(Math.PI * 2 * p.freq * t + p.ph);
    x += nx * off;
    y += ny * off;
    const hw = (p.w / 2) * (0.45 + 0.55 * Math.sin(Math.PI * t));
    left.push([x + nx * hw, y + ny * hw]);
    right.push([x - nx * hw, y - ny * hw]);
  }
  const pts = left.concat(right.reverse());
  const m = pts.length;
  const f = (v: number) => v.toFixed(1);
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  // closed Catmull-Rom → cubic Bézier
  for (let i = 0; i < m; i++) {
    const p0 = pts[(i - 1 + m) % m];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % m];
    const p3 = pts[(i + 2) % m];
    d +=
      `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ` +
      `${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + "Z";
}

/** The mint ribbon (a), the violet ribbon (b) and a thin inner fold on the mint one (c). */
export function shapePaths(s: OrbShape): OrbPaths {
  const fold: RibbonParams = { ...s.A, w: s.A.w * 0.4, sweep: s.A.sweep * 0.55, a0: s.A.a0 + s.A.sweep * 0.2 };
  return { a: ribbonPath(s.A), b: ribbonPath(s.B), c: ribbonPath(fold) };
}
