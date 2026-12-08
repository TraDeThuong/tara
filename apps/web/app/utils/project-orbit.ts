/**
 * Geometry for the Projects orbit HUD. All values are in the rig's 600×600 SVG
 * viewBox units; the rig is square and scales with its container.
 */

export const ORBIT_VIEWBOX = 600;
export const ORBIT_CENTER = ORBIT_VIEWBOX / 2;

/** Radius the project cards ride on. */
export const ORBIT_CARD_RADIUS = 206;
/** Radius of the 10s auto-cycle progress track. */
export const ORBIT_TRACK_RADIUS = 236;

/** Up to this many projects sit on a full ring; more switch to the half-ring ("D") layout. */
export const ORBIT_FULL_RING_MAX = 8;
/** Angular spacing between neighbouring cards in the half-ring layout (shows ~5 cards). */
export const ORBIT_ARC_STEP_DEG = 34;
/** Auto-cycle interval. */
export const ORBIT_CYCLE_SECONDS = 10;

export type OrbitMode = 'ring' | 'arc';

export function orbitModeFor(count: number): OrbitMode {
  return count > ORBIT_FULL_RING_MAX ? 'arc' : 'ring';
}

export function orbitStepDeg(mode: OrbitMode, count: number): number {
  return mode === 'arc' ? ORBIT_ARC_STEP_DEG : 360 / Math.max(1, count);
}

/** Positive modulo. */
export function mod(value: number, n: number): number {
  return ((value % n) + n) % n;
}

/** Wraps an index offset into [-n/2, n/2) so cards take the short way around the list. */
export function wrapOffset(offset: number, n: number): number {
  return mod(offset + n / 2, n) - n / 2;
}

/** Signed shortest step count from index `from` to index `to` on a looping list of `n`. */
export function shortestDelta(from: number, to: number, n: number): number {
  const forward = mod(to - from, n);
  return forward > n / 2 ? forward - n : forward;
}

/** Rounded to 0.001 viewBox units so SSR (Node) and browser trig agree and hydration matches. */
function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function polar(radius: number, deg: number): [number, number] {
  const rad = (deg * Math.PI) / 180;
  return [round3(ORBIT_CENTER + radius * Math.cos(rad)), round3(ORBIT_CENTER + radius * Math.sin(rad))];
}

/** SVG path for a circular arc (degrees, 0° = 3 o'clock, clockwise). */
export function arcPath(radius: number, startDeg: number, endDeg: number): string {
  const [x1, y1] = polar(radius, startDeg);
  const [x2, y2] = polar(radius, endDeg);
  const sweep = endDeg - startDeg;
  const largeArc = Math.abs(sweep) > 180 ? 1 : 0;
  const direction = sweep >= 0 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} ${direction} ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

/** Progress path: a full turn from 12 o'clock on the ring, top → 3 o'clock → bottom on the half ring. */
export function progressPath(mode: OrbitMode): string {
  if (mode === 'arc') {
    return arcPath(ORBIT_TRACK_RADIUS, -90, 90);
  }
  return `${arcPath(ORBIT_TRACK_RADIUS, -90, 90)} ${arcPath(ORBIT_TRACK_RADIUS, 90, 270).replace(/^M [^A]+/, '')}`;
}

export interface OrbitTick {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  major: boolean;
}

/** Radial gear-teeth ticks. */
export function gearTicks(radius: number, count: number, length: number, majorEvery: number): OrbitTick[] {
  return Array.from({ length: count }, (_, i) => {
    const deg = (360 / count) * i;
    const major = i % majorEvery === 0;
    const [x1, y1] = polar(radius, deg);
    const [x2, y2] = polar(radius - (major ? length * 1.9 : length), deg);
    return { x1, y1, x2, y2, major };
  });
}

export interface OrbitDot {
  cx: number;
  cy: number;
  r: number;
}

/** Ring of small dots with a larger dot every `majorEvery`. */
export function dotRing(radius: number, count: number, majorEvery: number): OrbitDot[] {
  return Array.from({ length: count }, (_, i) => {
    const [cx, cy] = polar(radius, (360 / count) * i);
    return { cx, cy, r: i % majorEvery === 0 ? 5.5 : 2.6 };
  });
}

/** Card orbit radius as a percentage of the rig width (cards are positioned in `cqw`). */
const CARD_RADIUS_CQW = (ORBIT_CARD_RADIUS / ORBIT_VIEWBOX) * 100;

export interface OrbitCardPose {
  transform: string;
  opacity: number;
  /** Focus factor: 1 in the focus slot (3 o'clock), 0 one step away or further. */
  focus: number;
  zIndex: number;
  hidden: boolean;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Pose of card `index` when the orbit sits at continuous `position` (the active index,
 * fractional mid-rotation). Pure, so SSR and the per-frame GSAP render agree.
 */
export function orbitCardPose(index: number, position: number, count: number, mode: OrbitMode): OrbitCardPose {
  const step = orbitStepDeg(mode, count);
  const offset = mode === 'arc' ? wrapOffset(index - position, count) : index - position;
  const deg = offset * step;
  const rad = (deg * Math.PI) / 180;
  const distance = mode === 'arc' ? Math.abs(deg) : Math.abs(wrapOffset(offset, count)) * step;

  const focus = Math.max(0, 1 - distance / Math.min(step, 90));
  // Half ring: fade cards out as they approach the flat edge.
  const edge = mode === 'arc' ? smoothstep(88, 46, distance) : 1;
  const opacity = edge * (0.72 + 0.28 * focus);
  const scale = 0.86 + 0.32 * focus;

  const x = (CARD_RADIUS_CQW * Math.cos(rad)).toFixed(3);
  const y = (CARD_RADIUS_CQW * Math.sin(rad)).toFixed(3);

  return {
    transform: `translate(-50%, -50%) translate(${x}cqw, ${y}cqw) scale(${scale.toFixed(4)})`,
    opacity: Number(opacity.toFixed(3)),
    focus: Number(focus.toFixed(3)),
    zIndex: Math.round(focus * 10) + 1,
    hidden: opacity < 0.02,
  };
}
