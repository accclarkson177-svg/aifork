import {
  CARD_DEFAULT_W,
  estimateCardDimensions,
  type AnchorSide,
  type CanvasCard,
  type CanvasLink,
  type CardBoxDim
} from './canvas-store';

export interface CubicSegment {
  cp1x: number;
  cp1y: number;
  cp2x: number;
  cp2y: number;
  x: number;
  y: number;
}

export interface RoutedWire {
  link: CanvasLink;
  sourceSide: AnchorSide;
  targetSide: AnchorSide;
  start: { x: number; y: number };
  end: { x: number; y: number };
  segments: CubicSegment[];
  d: string;
  midX: number;
  midY: number;
}

interface Pt {
  x: number;
  y: number;
}

interface CardRect {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
}

interface UsedOrthoSeg {
  horizontal: boolean;
  fixed: number;
  min: number;
  max: number;
}

function getCardRect(card: CanvasCard, dims: Record<string, CardBoxDim>): CardRect {
  const d = dims[card.id] || estimateCardDimensions(card) || { w: CARD_DEFAULT_W, h: 156 };
  return {
    id: card.id,
    x: card.position.x,
    y: card.position.y,
    w: d.w,
    h: d.h,
    cx: card.position.x + d.w / 2,
    cy: card.position.y + d.h / 2
  };
}

/**
 * Returns the EXACT center coordinate of the chosen side's connection dot.
 * Never alters or overrides the user's chosen `side`.
 */
export function getExactDotPoint(rect: CardRect, side: AnchorSide): Pt {
  switch (side) {
    case 'top':
      return { x: rect.cx, y: rect.y };
    case 'right':
      return { x: rect.x + rect.w, y: rect.cy };
    case 'bottom':
      return { x: rect.cx, y: rect.y + rect.h };
    case 'left':
      return { x: rect.x, y: rect.cy };
  }
}

function getSideNormal(side: AnchorSide): Pt {
  switch (side) {
    case 'top':
      return { x: 0, y: -1 };
    case 'right':
      return { x: 1, y: 0 };
    case 'bottom':
      return { x: 0, y: 1 };
    case 'left':
      return { x: -1, y: 0 };
  }
}

export function getControlVector(side: AnchorSide, dist: number): { dx: number; dy: number } {
  const offset = Math.min(148, Math.max(46, dist * 0.4));
  const n = getSideNormal(side);
  return { dx: n.x * offset, dy: n.y * offset };
}

function evalCubic(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const mt = 1 - t;
  return (
    mt * mt * mt * p0 +
    3 * mt * mt * t * p1 +
    3 * mt * t * t * p2 +
    t * t * t * p3
  );
}

export function evalCubicPoint(p0: Pt, seg: CubicSegment, t: number): Pt {
  return {
    x: evalCubic(p0.x, seg.cp1x, seg.cp2x, seg.x, t),
    y: evalCubic(p0.y, seg.cp1y, seg.cp2y, seg.y, t)
  };
}

/**
 * Builds a C¹-continuous Centripetal Catmull-Rom cubic Bezier spline passing
 * smoothly through every user-sculpted bump `bends[0..m-1]` while departing `p1`
 * along `sourceSide`'s outward normal and entering `p2` along `targetSide`'s normal.
 * Segment index `s` corresponds 1-to-1 with span `s` (`0 .. bends.length`).
 */
export function buildUserSculptedSpline(
  p1: Pt,
  sourceSide: AnchorSide,
  bends: Pt[],
  p2: Pt,
  targetSide: AnchorSide
): { segments: CubicSegment[]; midX: number; midY: number } {
  const pts: Pt[] = [p1, ...bends, p2];
  const n1 = getSideNormal(sourceSide);
  const n2 = getSideNormal(targetSide);
  const k = pts.length - 1;

  const tangents: Pt[] = new Array(pts.length).fill({ x: 0, y: 0 });
  tangents[0] = n1;
  tangents[k] = { x: -n2.x, y: -n2.y };

  for (let i = 1; i < k; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const next = pts[i + 1];

    const dPrev = Math.max(4, Math.hypot(curr.x - prev.x, curr.y - prev.y));
    const dNext = Math.max(4, Math.hypot(next.x - curr.x, next.y - curr.y));
    const tPrev = Math.sqrt(dPrev);
    const tNext = Math.sqrt(dNext);

    const uPrevX = (curr.x - prev.x) / dPrev;
    const uPrevY = (curr.y - prev.y) / dPrev;
    const uNextX = (next.x - curr.x) / dNext;
    const uNextY = (next.y - curr.y) / dNext;

    let tx = (tNext * uPrevX + tPrev * uNextX) / (tPrev + tNext);
    let ty = (tNext * uPrevY + tPrev * uNextY) / (tPrev + tNext);
    const tLen = Math.hypot(tx, ty);

    if (tLen > 1e-3) {
      tx /= tLen;
      ty /= tLen;
    } else {
      tx = -uPrevY;
      ty = uPrevX;
    }
    tangents[i] = { x: tx, y: ty };
  }

  const segments: CubicSegment[] = [];
  for (let i = 0; i < k; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const spanDist = Math.hypot(b.x - a.x, b.y - a.y);

    const leadA =
      i === 0
        ? Math.min(96, Math.max(16, spanDist * 0.38))
        : Math.min(115, spanDist * 0.34);
    const leadB =
      i === k - 1
        ? Math.min(96, Math.max(16, spanDist * 0.38))
        : Math.min(115, spanDist * 0.34);

    const ta = tangents[i];
    const tb = tangents[i + 1];

    segments.push({
      cp1x: a.x + ta.x * leadA,
      cp1y: a.y + ta.y * leadA,
      cp2x: b.x - tb.x * leadB,
      cp2y: b.y - tb.y * leadB,
      x: b.x,
      y: b.y
    });
  }

  const samples: Pt[] = [p1];
  let cursor = p1;
  for (const seg of segments) {
    for (let st = 1; st <= 8; st++) {
      samples.push(evalCubicPoint(cursor, seg, st / 8));
    }
    cursor = { x: seg.x, y: seg.y };
  }

  let totalLen = 0;
  const dLens: number[] = [];
  for (let i = 0; i < samples.length - 1; i++) {
    const l = Math.hypot(samples[i + 1].x - samples[i].x, samples[i + 1].y - samples[i].y);
    dLens.push(l);
    totalLen += l;
  }

  let acc = 0;
  const half = totalLen / 2;
  let midX = bends[Math.floor(bends.length / 2)].x;
  let midY = bends[Math.floor(bends.length / 2)].y;

  for (let i = 0; i < dLens.length; i++) {
    if (acc + dLens[i] >= half && dLens[i] > 0.05) {
      const r = (half - acc) / dLens[i];
      midX = samples[i].x + (samples[i + 1].x - samples[i].x) * r;
      midY = samples[i].y + (samples[i + 1].y - samples[i].y) * r;
      break;
    }
    acc += dLens[i];
  }

  return { segments, midX, midY };
}

/**
 * Exact mathematical hit-test against all routed Bezier wires in world coordinates.
 * Completely bypasses Chromium's `1px × 1px` overflow SVG hit-test culling bug!
 */
export function hitTestRoutedWires(
  routedWires: RoutedWire[],
  worldPt: Pt,
  toleranceWorldPx: number
): RoutedWire | null {
  let bestWire: RoutedWire | null = null;
  let bestDist = toleranceWorldPx;

  // Check distance from point `p` to line segment `a -> b`
  const distToSeg = (p: Pt, a: Pt, b: Pt): number => {
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const lenSq = abx * abx + aby * aby;
    if (lenSq < 1e-4) return Math.hypot(p.x - a.x, p.y - a.y);
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby) / lenSq));
    return Math.hypot(p.x - (a.x + abx * t), p.y - (a.y + aby * t));
  };

  for (let wIdx = routedWires.length - 1; wIdx >= 0; wIdx--) {
    const rw = routedWires[wIdx];

    // Check existing bend handles first
    if (rw.link.bends) {
      for (const b of rw.link.bends) {
        const bd = Math.hypot(worldPt.x - b.x, worldPt.y - b.y);
        if (bd <= bestDist) {
          bestDist = bd;
          bestWire = rw;
        }
      }
    }

    let prev = rw.start;
    for (const seg of rw.segments) {
      // Quick bounding-box reject per cubic segment
      const minX = Math.min(prev.x, seg.cp1x, seg.cp2x, seg.x) - bestDist;
      const maxX = Math.max(prev.x, seg.cp1x, seg.cp2x, seg.x) + bestDist;
      const minY = Math.min(prev.y, seg.cp1y, seg.cp2y, seg.y) - bestDist;
      const maxY = Math.max(prev.y, seg.cp1y, seg.cp2y, seg.y) + bestDist;

      if (
        worldPt.x >= minX &&
        worldPt.x <= maxX &&
        worldPt.y >= minY &&
        worldPt.y <= maxY
      ) {
        let samplePrev = prev;
        for (let st = 1; st <= 14; st++) {
          const sampleCurr = evalCubicPoint(prev, seg, st / 14);
          const d = distToSeg(worldPt, samplePrev, sampleCurr);
          if (d < bestDist) {
            bestDist = d;
            bestWire = rw;
          }
          samplePrev = sampleCurr;
        }
      }

      prev = { x: seg.x, y: seg.y };
    }
  }

  return bestWire;
}

/**
 * Determines which bend index to grab or insert when the user right-clicks a wire at `clickPt`.
 * - Re-grabs an existing bend if within `grabRadiusPx` so existing bumps can be reshaped.
 * - Otherwise inserts a new smooth bump at the exact curve span clicked (supporting multiple bumps),
 *   seeding from algorithmic detour anchors if the wire previously bypassed obstacle cards!
 */
export function prepareWireSculptSession(
  routed: RoutedWire,
  clickPt: Pt,
  grabRadiusPx: number
): { initialBends: Pt[]; activeIndex: number } {
  const existing = routed.link.bends;

  if (existing && existing.length > 0) {
    let bestGrabIdx = -1;
    let bestGrabDist = grabRadiusPx;
    existing.forEach((b, idx) => {
      const d = Math.hypot(b.x - clickPt.x, b.y - clickPt.y);
      if (d <= bestGrabDist) {
        bestGrabDist = d;
        bestGrabIdx = idx;
      }
    });

    if (bestGrabIdx !== -1) {
      const copy = existing.map((b) => ({ ...b }));
      copy[bestGrabIdx] = { x: clickPt.x, y: clickPt.y };
      return { initialBends: copy, activeIndex: bestGrabIdx };
    }

    // Find which span `s` (0 .. existing.length) was right-clicked to insert a new bump
    let bestSpan = 0;
    let bestDist = Infinity;
    let segStart = routed.start;
    routed.segments.forEach((seg, sIdx) => {
      for (let st = 1; st <= 16; st++) {
        const pt = evalCubicPoint(segStart, seg, st / 16);
        const d = Math.hypot(pt.x - clickPt.x, pt.y - clickPt.y);
        if (d < bestDist) {
          bestDist = d;
          bestSpan = sIdx;
        }
      }
      segStart = { x: seg.x, y: seg.y };
    });

    const insertIdx = Math.min(existing.length, Math.max(0, bestSpan));
    const nextBends = existing.map((b) => ({ ...b }));
    nextBends.splice(insertIdx, 0, { x: clickPt.x, y: clickPt.y });
    return { initialBends: nextBends, activeIndex: insertIdx };
  }

  // First time sculpting an algorithmic route:
  if (routed.segments.length <= 1) {
    return { initialBends: [{ x: clickPt.x, y: clickPt.y }], activeIndex: 0 };
  }

  // Multi-segment obstacle detour: find clicked segment & preserve far detour anchors
  let bestSeg = 0;
  let bestDist = Infinity;
  let segStart = routed.start;
  routed.segments.forEach((seg, sIdx) => {
    for (let st = 1; st <= 14; st++) {
      const pt = evalCubicPoint(segStart, seg, st / 14);
      const d = Math.hypot(pt.x - clickPt.x, pt.y - clickPt.y);
      if (d < bestDist) {
        bestDist = d;
        bestSeg = sIdx;
      }
    }
    segStart = { x: seg.x, y: seg.y };
  });

  const seeded: Pt[] = [];
  let activeIndex = 0;
  for (let sIdx = 0; sIdx < routed.segments.length; sIdx++) {
    if (sIdx === bestSeg) {
      activeIndex = seeded.length;
      seeded.push({ x: clickPt.x, y: clickPt.y });
    }
    if (sIdx < routed.segments.length - 1) {
      const junction = { x: routed.segments[sIdx].x, y: routed.segments[sIdx].y };
      // Keep detour anchor only if sufficiently separated from user's grabbed point & card dots
      if (
        Math.hypot(junction.x - clickPt.x, junction.y - clickPt.y) > 52 &&
        Math.hypot(junction.x - routed.start.x, junction.y - routed.start.y) > 36 &&
        Math.hypot(junction.x - routed.end.x, junction.y - routed.end.y) > 36
      ) {
        // Avoid clustering duplicate fillet endpoints from the same 90° corner
        const prevKept = seeded[seeded.length - 1];
        if (!prevKept || Math.hypot(prevKept.x - junction.x, prevKept.y - junction.y) > 52) {
          seeded.push(junction);
        }
      }
    }
  }

  return { initialBends: seeded, activeIndex };
}

function pointInsideRect(px: number, py: number, r: CardRect, pad: number): boolean {
  return (
    px >= r.x - pad &&
    px <= r.x + r.w + pad &&
    py >= r.y - pad &&
    py <= r.y + r.h + pad
  );
}

/**
 * Pushes a bend point smoothly out to the nearest padded card boundary if a card
 * covers or moves onto it.
 */
function projectPointOutsideRects(pt: Pt, rects: CardRect[], pad = 20): Pt {
  let x = pt.x;
  let y = pt.y;

  for (let pass = 0; pass < 3; pass++) {
    let moved = false;
    for (const r of rects) {
      const left = r.x - pad;
      const right = r.x + r.w + pad;
      const top = r.y - pad;
      const bottom = r.y + r.h + pad;

      if (x > left && x < right && y > top && y < bottom) {
        const dLeft = x - left;
        const dRight = right - x;
        const dTop = y - top;
        const dBot = bottom - y;
        const minD = Math.min(dLeft, dRight, dTop, dBot);

        if (minD === dLeft) x = left;
        else if (minD === dRight) x = right;
        else if (minD === dTop) y = top;
        else y = bottom;
        moved = true;
      }
    }
    if (!moved) break;
  }

  return { x: Math.round(x), y: Math.round(y) };
}

export function clampBendOutsideCards(
  pt: Pt,
  cards: CanvasCard[],
  dims: Record<string, CardBoxDim>,
  pad = 20
): Pt {
  const rects = cards.map((c) => getCardRect(c, dims));
  return projectPointOutsideRects(pt, rects, pad);
}

function sampleWirePolyline(start: Pt, segments: CubicSegment[], stepsPerSeg = 10): Pt[] {
  const pts: Pt[] = [start];
  let curr = start;
  for (const seg of segments) {
    for (let s = 1; s <= stepsPerSeg; s++) {
      pts.push(evalCubicPoint(curr, seg, s / stepsPerSeg));
    }
    curr = { x: seg.x, y: seg.y };
  }
  return pts;
}

function minDistToPolyline(pt: Pt, poly: Pt[]): { dist: number; segDir: Pt } {
  let best = Infinity;
  let bestDir: Pt = { x: 1, y: 0 };
  for (let i = 0; i < poly.length - 1; i++) {
    const a = poly[i];
    const b = poly[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-3) continue;
    const t = Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / lenSq));
    const d = Math.hypot(pt.x - (a.x + dx * t), pt.y - (a.y + dy * t));
    if (d < best) {
      best = d;
      const len = Math.sqrt(lenSq);
      bestDir = { x: dx / len, y: dy / len };
    }
  }
  return { dist: best, segDir: bestDir };
}

/**
 * Counts how many interior samples of `candidatePoly` run parallel & overly close
 * (`< thresholdPx`) to any already-routed wire in `existingPolys` (ignoring shared port tips).
 */
function countParallelWireCollisions(
  candidatePoly: Pt[],
  fullStart: Pt,
  fullEnd: Pt,
  existingPolys: Pt[][],
  thresholdPx = 13
): number {
  if (existingPolys.length === 0 || candidatePoly.length < 3) return 0;
  let hits = 0;

  for (let i = 1; i < candidatePoly.length - 1; i++) {
    const p = candidatePoly[i];
    // Ignore the 24px fan zone immediately adjacent to connection dots
    if (
      Math.hypot(p.x - fullStart.x, p.y - fullStart.y) < 24 ||
      Math.hypot(p.x - fullEnd.x, p.y - fullEnd.y) < 24
    ) {
      continue;
    }

    const vx = candidatePoly[i + 1].x - candidatePoly[i - 1].x;
    const vy = candidatePoly[i + 1].y - candidatePoly[i - 1].y;
    const vLen = Math.hypot(vx, vy);
    if (vLen < 1e-3) continue;
    const ux = vx / vLen;
    const uy = vy / vLen;

    for (const poly of existingPolys) {
      const { dist, segDir } = minDistToPolyline(p, poly);
      if (dist < thresholdPx) {
        const align = Math.abs(ux * segDir.x + uy * segDir.y);
        // Penalize parallel / hugging overlap (clean perpendicular crossings are fine!)
        if (align >= 0.58 || dist < 6) {
          hits++;
          break;
        }
      }
    }
  }

  return hits;
}

/** Checks whether axis-aligned segment `a -> b` intersects padded rectangle `r`. */
function orthoSegmentHitsRect(a: Pt, b: Pt, r: CardRect, pad: number): boolean {
  const left = r.x - pad;
  const right = r.x + r.w + pad;
  const top = r.y - pad;
  const bottom = r.y + r.h + pad;

  const minX = Math.min(a.x, b.x);
  const maxX = Math.max(a.x, b.x);
  const minY = Math.min(a.y, b.y);
  const maxY = Math.max(a.y, b.y);

  return maxX > left && minX < right && maxY > top && minY < bottom;
}

/** Checks whether arbitrary segment `a -> b` intersects padded rectangle `r`. */
function segmentHitsRect(a: Pt, b: Pt, r: CardRect, pad: number): boolean {
  if (!orthoSegmentHitsRect(a, b, r, pad)) return false;
  const steps = Math.max(4, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 14));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = a.x + (b.x - a.x) * t;
    const py = a.y + (b.y - a.y) * t;
    if (pointInsideRect(px, py, r, pad)) return true;
  }
  return false;
}

function segmentsToSvgPath(start: Pt, segments: CubicSegment[]): string {
  let d = `M ${start.x.toFixed(1)} ${start.y.toFixed(1)}`;
  for (const s of segments) {
    d += ` C ${s.cp1x.toFixed(1)} ${s.cp1y.toFixed(1)}, ${s.cp2x.toFixed(1)} ${s.cp2y.toFixed(1)}, ${s.x.toFixed(1)} ${s.y.toFixed(1)}`;
  }
  return d;
}

function dedupeSortedNumbers(nums: number[], minGap = 5): number[] {
  const sorted = [...nums].sort((a, b) => a - b);
  const out: number[] = [];
  for (const v of sorted) {
    if (out.length === 0 || Math.abs(v - out[out.length - 1]) >= minGap) {
      out.push(v);
    }
  }
  return out;
}

function ensureSortedContains(arr: number[], exactVal: number): number {
  let bestIdx = 0;
  let bestDiff = Infinity;
  for (let i = 0; i < arr.length; i++) {
    const diff = Math.abs(arr[i] - exactVal);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIdx = i;
    }
  }
  if (bestDiff <= 5) {
    arr[bestIdx] = exactVal;
    arr.sort((a, b) => a - b);
    return arr.indexOf(exactVal);
  }
  arr.push(exactVal);
  arr.sort((a, b) => a - b);
  return arr.indexOf(exactVal);
}

/**
 * Finds a safe outward stub point outside `anchorRect`'s chosen dot that does NOT
 * penetrate any neighboring card.
 */
function computeSafeOutwardStub(
  dot: Pt,
  side: AnchorSide,
  slotOffsetIdx: number,
  allRects: CardRect[],
  ownId: string
): Pt {
  const n = getSideNormal(side);
  const perp: Pt = { x: -n.y, y: n.x };
  const fanPx = slotOffsetIdx * 13;
  const preferredDist = 26 + Math.abs(slotOffsetIdx) * 7;

  const others = allRects.filter((r) => r.id !== ownId);

  for (const dist of [preferredDist, 20, 14, 10]) {
    const candidate: Pt = {
      x: dot.x + n.x * dist + perp.x * (dist >= 20 ? fanPx : fanPx * 0.4),
      y: dot.y + n.y * dist + perp.y * (dist >= 20 ? fanPx : fanPx * 0.4)
    };
    const blocked = others.some((r) => pointInsideRect(candidate.x, candidate.y, r, 6));
    if (!blocked) return candidate;
  }

  return { x: dot.x + n.x * 10, y: dot.y + n.y * 10 };
}

function simplifyCollinear(pts: Pt[]): Pt[] {
  if (pts.length <= 2) return pts;
  const out: Pt[] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = out[out.length - 1];
    const curr = pts[i];
    const next = pts[i + 1];
    const dx1 = curr.x - prev.x;
    const dy1 = curr.y - prev.y;
    const dx2 = next.x - curr.x;
    const dy2 = next.y - curr.y;
    const cross = Math.abs(dx1 * dy2 - dy1 * dx2);
    if (cross > 1) {
      out.push(curr);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/**
 * Finds the cleanest minimal-bend orthogonal detour polyline from `stub1` to `stub2`
 * avoiding ALL card bounding boxes (including `src` and `tgt` themselves!), while
 * penalizing segments already occupied by other wires so solid/dashed wires separate cleanly.
 */
function findHananVisibilityRoute(
  stub1: Pt,
  stub2: Pt,
  nearbyRects: CardRect[],
  usedSegs: UsedOrthoSeg[],
  existingPolys: Pt[][],
  laneSeed: number
): Pt[] {
  // Fast check: 1-bend L-path or 2-bend Z-path if completely clear and uncrowded
  const midX = (stub1.x + stub2.x) / 2 + laneSeed * 12;
  const midY = (stub1.y + stub2.y) / 2 + laneSeed * 12;

  const isOrthoClear = (a: Pt, b: Pt): boolean => {
    if (nearbyRects.some((r) => orthoSegmentHitsRect(a, b, r, 11))) return false;
    const horiz = Math.abs(a.y - b.y) < 1;
    const fixed = horiz ? a.y : a.x;
    const sMin = horiz ? Math.min(a.x, b.x) : Math.min(a.y, b.y);
    const sMax = horiz ? Math.max(a.x, b.x) : Math.max(a.y, b.y);
    if (
      usedSegs.some(
        (u) =>
          u.horizontal === horiz &&
          Math.abs(u.fixed - fixed) < 10 &&
          Math.min(u.max, sMax) - Math.max(u.min, sMin) > 16
      )
    ) {
      return false;
    }
    const midPt = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    if (existingPolys.some((poly) => minDistToPolyline(midPt, poly).dist < 11)) {
      return false;
    }
    return true;
  };

  const candPaths: Pt[][] = [
    [stub1, { x: midX, y: stub1.y }, { x: midX, y: stub2.y }, stub2],
    [stub1, { x: stub1.x, y: midY }, { x: stub2.x, y: midY }, stub2],
    [stub1, { x: stub2.x, y: stub1.y }, stub2],
    [stub1, { x: stub1.x, y: stub2.y }, stub2]
  ];

  for (const poly of candPaths) {
    let ok = true;
    for (let i = 0; i < poly.length - 1; i++) {
      if (!isOrthoClear(poly[i], poly[i + 1])) {
        ok = false;
        break;
      }
    }
    if (ok) return simplifyCollinear(poly);
  }

  // Full Hanan visibility channel grid A* search
  const rawXs: number[] = [stub1.x, stub2.x, midX];
  const rawYs: number[] = [stub1.y, stub2.y, midY];

  const margins = [24 + Math.abs(laneSeed) * 12, 42 + Math.abs(laneSeed) * 12];
  for (const r of nearbyRects) {
    for (const m of margins) {
      rawXs.push(r.x - m, r.x + r.w + m);
      rawYs.push(r.y - m, r.y + r.h + m);
    }
  }

  // Also add natural midpoint channels between adjacent cards so wires thread 26px gaps cleanly
  for (let i = 0; i < nearbyRects.length; i++) {
    for (let j = i + 1; j < nearbyRects.length; j++) {
      const a = nearbyRects[i];
      const b = nearbyRects[j];
      if (a.x + a.w < b.x) rawXs.push((a.x + a.w + b.x) / 2);
      else if (b.x + b.w < a.x) rawXs.push((b.x + b.w + a.x) / 2);

      if (a.y + a.h < b.y) rawYs.push((a.y + a.h + b.y) / 2);
      else if (b.y + b.h < a.y) rawYs.push((b.y + b.h + a.y) / 2);
    }
  }

  const xs = dedupeSortedNumbers(rawXs, 6);
  const ys = dedupeSortedNumbers(rawYs, 6);
  const startXi = ensureSortedContains(xs, stub1.x);
  const startYi = ensureSortedContains(ys, stub1.y);
  const goalXi = ensureSortedContains(xs, stub2.x);
  const goalYi = ensureSortedContains(ys, stub2.y);

  const W = xs.length;
  const H = ys.length;

  // Direction indices: 0=right, 1=left, 2=down, 3=up, 4=start
  const DIRS = [
    { dx: 1, dy: 0, dir: 0 },
    { dx: -1, dy: 0, dir: 1 },
    { dx: 0, dy: 1, dir: 2 },
    { dx: 0, dy: -1, dir: 3 }
  ];

  const stateCount = W * H * 5;
  const gScore = new Float64Array(stateCount);
  gScore.fill(Infinity);
  const parentState = new Int32Array(stateCount);
  parentState.fill(-1);

  const encode = (xi: number, yi: number, dir: number) => (yi * W + xi) * 5 + dir;
  const startState = encode(startXi, startYi, 4);
  gScore[startState] = 0;

  // Compact binary min-heap for fast A*
  const heapStates: number[] = [startState];
  const heapPriorities: number[] = [
    Math.abs(stub2.x - stub1.x) + Math.abs(stub2.y - stub1.y)
  ];

  const pushHeap = (st: number, prio: number) => {
    heapStates.push(st);
    heapPriorities.push(prio);
    let idx = heapStates.length - 1;
    while (idx > 0) {
      const p = (idx - 1) >> 1;
      if (heapPriorities[p] <= heapPriorities[idx]) break;
      [heapStates[p], heapStates[idx]] = [heapStates[idx], heapStates[p]];
      [heapPriorities[p], heapPriorities[idx]] = [heapPriorities[idx], heapPriorities[p]];
      idx = p;
    }
  };

  const popHeap = (): number => {
    const top = heapStates[0];
    const lastSt = heapStates.pop()!;
    const lastPr = heapPriorities.pop()!;
    if (heapStates.length > 0) {
      heapStates[0] = lastSt;
      heapPriorities[0] = lastPr;
      let idx = 0;
      const n = heapStates.length;
      while (true) {
        let smallest = idx;
        const l = idx * 2 + 1;
        const r = idx * 2 + 2;
        if (l < n && heapPriorities[l] < heapPriorities[smallest]) smallest = l;
        if (r < n && heapPriorities[r] < heapPriorities[smallest]) smallest = r;
        if (smallest === idx) break;
        [heapStates[idx], heapStates[smallest]] = [heapStates[smallest], heapStates[idx]];
        [heapPriorities[idx], heapPriorities[smallest]] = [
          heapPriorities[smallest],
          heapPriorities[idx]
        ];
        idx = smallest;
      }
    }
    return top;
  };

  let goalState = -1;

  while (heapStates.length > 0) {
    const curr = popHeap();
    const dir = curr % 5;
    const cell = Math.floor(curr / 5);
    const xi = cell % W;
    const yi = Math.floor(cell / W);

    if (xi === goalXi && yi === goalYi) {
      goalState = curr;
      break;
    }

    const currG = gScore[curr];
    const pA: Pt = { x: xs[xi], y: ys[yi] };

    for (const d of DIRS) {
      const nxi = xi + d.dx;
      const nyi = yi + d.dy;
      if (nxi < 0 || nxi >= W || nyi < 0 || nyi >= H) continue;

      // Prevent immediate 180-degree reversal
      if (
        (dir === 0 && d.dir === 1) ||
        (dir === 1 && d.dir === 0) ||
        (dir === 2 && d.dir === 3) ||
        (dir === 3 && d.dir === 2)
      ) {
        continue;
      }

      const pB: Pt = { x: xs[nxi], y: ys[nyi] };
      if (nearbyRects.some((r) => orthoSegmentHitsRect(pA, pB, r, 9))) {
        continue;
      }

      const stepLen = Math.abs(pB.x - pA.x) + Math.abs(pB.y - pA.y);
      const bendPenalty = dir !== 4 && dir !== d.dir ? 85 : 0;

      // Penalize sharing the exact same channel with already-routed wires
      const horiz = d.dy === 0;
      const fixed = horiz ? pA.y : pA.x;
      const sMin = horiz ? Math.min(pA.x, pB.x) : Math.min(pA.y, pB.y);
      const sMax = horiz ? Math.max(pA.x, pB.x) : Math.max(pA.y, pB.y);
      let crowdPenalty = 0;
      for (const u of usedSegs) {
        if (
          u.horizontal === horiz &&
          Math.abs(u.fixed - fixed) < 11 &&
          Math.min(u.max, sMax) - Math.max(pA.x === pB.x ? Math.min(pA.y, pB.y) : Math.min(pA.x, pB.x), u.min) > 8
        ) {
          crowdPenalty += 190;
        }
      }
      if (existingPolys.length > 0) {
        const stepMid = { x: (pA.x + pB.x) / 2, y: (pA.y + pB.y) / 2 };
        for (const poly of existingPolys) {
          if (minDistToPolyline(stepMid, poly).dist < 12) {
            crowdPenalty += 165;
            break;
          }
        }
      }

      const nextG = currG + stepLen + bendPenalty + crowdPenalty;
      const nextState = encode(nxi, nyi, d.dir);

      if (nextG < gScore[nextState]) {
        gScore[nextState] = nextG;
        parentState[nextState] = curr;
        const h = Math.abs(stub2.x - pB.x) + Math.abs(stub2.y - pB.y);
        pushHeap(nextState, nextG + h);
      }
    }
  }

  if (goalState === -1) {
    // Fallback outer envelope bypass if cards are packed tightly around a dot
    const envTop = Math.min(stub1.y, stub2.y, ...nearbyRects.map((r) => r.y)) - 34;
    return simplifyCollinear([
      stub1,
      { x: stub1.x, y: envTop },
      { x: stub2.x, y: envTop },
      stub2
    ]);
  }

  const rev: Pt[] = [];
  let trace = goalState;
  while (trace !== -1) {
    const cell = Math.floor(trace / 5);
    const xi = cell % W;
    const yi = Math.floor(cell / W);
    rev.push({ x: xs[xi], y: ys[yi] });
    trace = parentState[trace];
  }
  rev.reverse();
  return simplifyCollinear(rev);
}

/**
 * Converts an obstacle-free orthogonal polyline `[stub1, ...corners..., stub2]`
 * anchored at exact dots `p1` (`sourceSide`) and `p2` (`targetSide`) into a smooth,
 * rounded cubic Bezier spline whose start & end tangents align strictly with the chosen dots!
 */
function polylineToRoundedBezierSpline(
  p1: Pt,
  sourceSide: AnchorSide,
  orthoPts: Pt[],
  p2: Pt,
  targetSide: AnchorSide
): { segments: CubicSegment[]; midX: number; midY: number } {
  const n1 = getSideNormal(sourceSide);
  const n2 = getSideNormal(targetSide);

  if (orthoPts.length < 2) {
    const d = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const c1 = getControlVector(sourceSide, d);
    const c2 = getControlVector(targetSide, d);
    return {
      segments: [
        {
          cp1x: p1.x + c1.dx,
          cp1y: p1.y + c1.dy,
          cp2x: p2.x + c2.dx,
          cp2y: p2.y + c2.dy,
          x: p2.x,
          y: p2.y
        }
      ],
      midX: (p1.x + p2.x) / 2,
      midY: (p1.y + p2.y) / 2
    };
  }

  const KAPPA = 0.55228;
  const segments: CubicSegment[] = [];
  const waypointsForMid: Pt[] = [p1];

  // Build rounded fillet anchors along the inner orthogonal corners
  interface SpineAnchor {
    pt: Pt;
    inCp: Pt;
    outCp: Pt;
  }

  const anchors: SpineAnchor[] = [];

  for (let i = 0; i < orthoPts.length; i++) {
    const curr = orthoPts[i];
    if (i === 0) {
      // First point (`stub1`): smoothly receives curve from `p1`
      const next = orthoPts[1];
      const lenNext = Math.hypot(next.x - curr.x, next.y - curr.y);
      const r = Math.min(28, lenNext * 0.42);
      const ux = lenNext > 0.1 ? (next.x - curr.x) / lenNext : n1.x;
      const uy = lenNext > 0.1 ? (next.y - curr.y) / lenNext : n1.y;
      const entryPt = { x: curr.x + ux * r, y: curr.y + uy * r };
      const dStart = Math.hypot(entryPt.x - p1.x, entryPt.y - p1.y);
      const lead = Math.min(24, Math.max(10, dStart * 0.45));

      segments.push({
        cp1x: p1.x + n1.x * lead,
        cp1y: p1.y + n1.y * lead,
        cp2x: entryPt.x - ux * r * 0.65,
        cp2y: entryPt.y - uy * r * 0.65,
        x: entryPt.x,
        y: entryPt.y
      });
      waypointsForMid.push(entryPt);
      anchors.push({ pt: entryPt, inCp: entryPt, outCp: entryPt });
    } else if (i < orthoPts.length - 1) {
      // Interior 90° corner: replace sharp corner with smooth cubic Bezier fillet!
      const prev = orthoPts[i - 1];
      const next = orthoPts[i + 1];
      const len1 = Math.hypot(curr.x - prev.x, curr.y - prev.y);
      const len2 = Math.hypot(next.x - curr.x, next.y - curr.y);
      const r = Math.min(36, len1 * 0.44, len2 * 0.44);

      const u1x = len1 > 0.1 ? (curr.x - prev.x) / len1 : 0;
      const u1y = len1 > 0.1 ? (curr.y - prev.y) / len1 : 0;
      const u2x = len2 > 0.1 ? (next.x - curr.x) / len2 : 0;
      const u2y = len2 > 0.1 ? (next.y - curr.y) / len2 : 0;

      const filletStart = { x: curr.x - u1x * r, y: curr.y - u1y * r };
      const filletEnd = { x: curr.x + u2x * r, y: curr.y + u2y * r };

      const lastPt = anchors[anchors.length - 1].pt;
      if (Math.hypot(filletStart.x - lastPt.x, filletStart.y - lastPt.y) > 1.5) {
        segments.push({
          cp1x: lastPt.x + (filletStart.x - lastPt.x) * 0.33,
          cp1y: lastPt.y + (filletStart.y - lastPt.y) * 0.33,
          cp2x: lastPt.x + (filletStart.x - lastPt.x) * 0.67,
          cp2y: lastPt.y + (filletStart.y - lastPt.y) * 0.67,
          x: filletStart.x,
          y: filletStart.y
        });
        waypointsForMid.push(filletStart);
      }

      if (r > 1) {
        segments.push({
          cp1x: filletStart.x + u1x * r * KAPPA,
          cp1y: filletStart.y + u1y * r * KAPPA,
          cp2x: filletEnd.x - u2x * r * KAPPA,
          cp2y: filletEnd.y - u2y * r * KAPPA,
          x: filletEnd.x,
          y: filletEnd.y
        });
        waypointsForMid.push(filletEnd);
      }

      anchors.push({ pt: filletEnd, inCp: filletStart, outCp: filletEnd });
    } else {
      // Final point (`stub2`): smoothly curves into `p2` along `-n2`
      const prev = orthoPts[i - 1];
      const lenPrev = Math.hypot(curr.x - prev.x, curr.y - prev.y);
      const r = Math.min(28, lenPrev * 0.42);
      const ux = lenPrev > 0.1 ? (curr.x - prev.x) / lenPrev : -n2.x;
      const uy = lenPrev > 0.1 ? (curr.y - prev.y) / lenPrev : -n2.y;
      const exitPt = { x: curr.x - ux * r, y: curr.y - uy * r };

      const lastPt = anchors[anchors.length - 1].pt;
      if (Math.hypot(exitPt.x - lastPt.x, exitPt.y - lastPt.y) > 1.5) {
        segments.push({
          cp1x: lastPt.x + (exitPt.x - lastPt.x) * 0.33,
          cp1y: lastPt.y + (exitPt.y - lastPt.y) * 0.33,
          cp2x: lastPt.x + (exitPt.x - lastPt.x) * 0.67,
          cp2y: lastPt.y + (exitPt.y - lastPt.y) * 0.67,
          x: exitPt.x,
          y: exitPt.y
        });
        waypointsForMid.push(exitPt);
      }

      const dEnd = Math.hypot(p2.x - exitPt.x, p2.y - exitPt.y);
      const leadEnd = Math.min(24, Math.max(10, dEnd * 0.45));
      segments.push({
        cp1x: exitPt.x + ux * r * 0.65,
        cp1y: exitPt.y + uy * r * 0.65,
        cp2x: p2.x + n2.x * leadEnd,
        cp2y: p2.y + n2.y * leadEnd,
        x: p2.x,
        y: p2.y
      });
      waypointsForMid.push(p2);
    }
  }

  // Compute midpoint at 50% cumulative polyline length for the red × delete badge
  let totalLen = 0;
  const segLens: number[] = [];
  for (let i = 0; i < waypointsForMid.length - 1; i++) {
    const l = Math.hypot(
      waypointsForMid[i + 1].x - waypointsForMid[i].x,
      waypointsForMid[i + 1].y - waypointsForMid[i].y
    );
    segLens.push(l);
    totalLen += l;
  }

  let acc = 0;
  const half = totalLen / 2;
  let midX = (p1.x + p2.x) / 2;
  let midY = (p1.y + p2.y) / 2;
  for (let i = 0; i < segLens.length; i++) {
    if (acc + segLens[i] >= half && segLens[i] > 0.1) {
      const t = (half - acc) / segLens[i];
      midX = waypointsForMid[i].x + (waypointsForMid[i + 1].x - waypointsForMid[i].x) * t;
      midY = waypointsForMid[i].y + (waypointsForMid[i + 1].y - waypointsForMid[i].y) * t;
      break;
    }
    acc += segLens[i];
  }

  return { segments, midX, midY };
}

/**
 * Routes all solid & dashed canvas wires while STRICTLY preserving every link's
 * exact `sourceSide` and `targetSide` connection dots:
 * - Never swaps or overrides the user's chosen top/right/bottom/left dot.
 * - Uses smooth direct cubic Bezier when clear of all cards (including `src` & `tgt`).
 * - Automatically detours around `src`, `tgt`, and intermediate obstacle cards via
 *   Hanan visibility A* rounded Bezier splines when blocked or backward-facing.
 * - Separates multiple solid/dashed wires sharing ports or corridors into distinct lanes.
 */
export function routeAllWires(
  cards: CanvasCard[],
  links: CanvasLink[],
  dims: Record<string, CardBoxDim>,
  coordOffset: { x: number; y: number } = { x: 0, y: 0 }
): RoutedWire[] {
  const rectMap = new Map<string, CardRect>();
  const allRects: CardRect[] = [];

  for (const c of cards) {
    const base = getCardRect(c, dims);
    const shifted: CardRect = {
      ...base,
      x: base.x + coordOffset.x,
      y: base.y + coordOffset.y,
      cx: base.cx + coordOffset.x,
      cy: base.cy + coordOffset.y
    };
    rectMap.set(c.id, shifted);
    allRects.push(shifted);
  }

  interface PreparedLink {
    link: CanvasLink;
    src: CardRect;
    tgt: CardRect;
    sourceSide: AnchorSide;
    targetSide: AnchorSide;
  }

  const prepared: PreparedLink[] = [];
  for (const link of links) {
    const src = rectMap.get(link.source);
    const tgt = rectMap.get(link.target);
    if (!src || !tgt || src.id === tgt.id) continue;
    // STRICTLY honor the exact `sourceSide` and `targetSide` stored on the link!
    const sourceSide: AnchorSide = link.sourceSide || 'right';
    const targetSide: AnchorSide = link.targetSide || 'left';
    prepared.push({ link, src, tgt, sourceSide, targetSide });
  }

  // Group incident wires on each `(cardId:side)` to fan out their outward stubs/lanes cleanly
  interface PortFanEntry {
    linkId: string;
    isSource: boolean;
    otherCoord: number;
    isDashed: boolean;
  }
  const portBuckets = new Map<string, PortFanEntry[]>();
  const pushBucket = (key: string, entry: PortFanEntry) => {
    const arr = portBuckets.get(key) || [];
    arr.push(entry);
    portBuckets.set(key, arr);
  };

  for (const item of prepared) {
    const srcHoriz = item.sourceSide === 'left' || item.sourceSide === 'right';
    pushBucket(`${item.src.id}:${item.sourceSide}`, {
      linkId: item.link.id,
      isSource: true,
      otherCoord: srcHoriz ? item.tgt.cy : item.tgt.cx,
      isDashed: Boolean(item.link.dashed)
    });

    const tgtHoriz = item.targetSide === 'left' || item.targetSide === 'right';
    pushBucket(`${item.tgt.id}:${item.targetSide}`, {
      linkId: item.link.id,
      isSource: false,
      otherCoord: tgtHoriz ? item.src.cy : item.src.cx,
      isDashed: Boolean(item.link.dashed)
    });
  }

  const slotIndexMap = new Map<string, number>();
  portBuckets.forEach((entries, bucketKey) => {
    entries.sort((a, b) => {
      if (Math.abs(a.otherCoord - b.otherCoord) > 4) return a.otherCoord - b.otherCoord;
      if (a.isDashed !== b.isDashed) return a.isDashed ? 1 : -1;
      return a.linkId.localeCompare(b.linkId);
    });
    entries.forEach((e, idx) => {
      const centeredIdx = idx - (entries.length - 1) / 2;
      slotIndexMap.set(`${bucketKey}:${e.linkId}:${e.isSource ? 's' : 't'}`, centeredIdx);
    });
  });

  // Track parallel wires between the exact same pair of cards
  const pairBuckets = new Map<string, string[]>();
  for (const item of prepared) {
    const pairKey =
      item.src.id < item.tgt.id
        ? `${item.src.id}__${item.tgt.id}`
        : `${item.tgt.id}__${item.src.id}`;
    const list = pairBuckets.get(pairKey) || [];
    list.push(item.link.id);
    pairBuckets.set(pairKey, list);
  }

  const usedOrthoSegs: UsedOrthoSeg[] = [];
  const routedPolylines: Pt[][] = [];
  const routedById = new Map<string, RoutedWire>();

  // Route user-sculpted wires FIRST so algorithmic wires automatically dodge user-sculpted curves,
  // while user-sculpted wires ALSO dynamically dodge all cards and previously-routed sculpted wires!
  const routingOrder = [...prepared].sort((a, b) => {
    const aCustom = a.link.bends && a.link.bends.length > 0 ? 0 : 1;
    const bCustom = b.link.bends && b.link.bends.length > 0 ? 0 : 1;
    return aCustom - bCustom;
  });

  const recordUsedPolyline = (poly: Pt[]) => {
    routedPolylines.push(poly);
    for (let i = 0; i < poly.length - 1; i++) {
      const a = poly[i];
      const b = poly[i + 1];
      const dx = Math.abs(b.x - a.x);
      const dy = Math.abs(b.y - a.y);
      if (dx + dy < 8) continue;
      if (dy < 3) {
        usedOrthoSegs.push({
          horizontal: true,
          fixed: (a.y + b.y) / 2,
          min: Math.min(a.x, b.x),
          max: Math.max(a.x, b.x)
        });
      } else if (dx < 3) {
        usedOrthoSegs.push({
          horizontal: false,
          fixed: (a.x + b.x) / 2,
          min: Math.min(a.y, b.y),
          max: Math.max(a.y, b.y)
        });
      }
    }
  };

  for (const item of routingOrder) {
    const { link, src, tgt, sourceSide, targetSide } = item;

    // Exact dot centers — zero port side substitution!
    const p1 = getExactDotPoint(src, sourceSide);
    const p2 = getExactDotPoint(tgt, targetSide);

    const srcSlot = slotIndexMap.get(`${src.id}:${sourceSide}:${link.id}:s`) || 0;
    const tgtSlot = slotIndexMap.get(`${tgt.id}:${targetSide}:${link.id}:t`) || 0;

    // 0. User-sculpted smooth multi-bump wire WITH live card & wire-to-wire obstacle avoidance!
    if (link.bends && link.bends.length > 0) {
      const safeBends = link.bends.map((b) =>
        projectPointOutsideRects(
          { x: b.x + coordOffset.x, y: b.y + coordOffset.y },
          allRects,
          20
        )
      );

      const trial = buildUserSculptedSpline(p1, sourceSide, safeBends, p2, targetSide);
      const chainPts: Pt[] = [p1, ...safeBends, p2];
      const lastSpanIdx = trial.segments.length - 1;
      const refinedBends: Pt[] = [];
      let needsRebuild = false;

      for (let sIdx = 0; sIdx < trial.segments.length; sIdx++) {
        const spanA = chainPts[sIdx];
        const spanB = chainPts[sIdx + 1];
        const seg = trial.segments[sIdx];

        if (sIdx > 0) {
          refinedBends.push(spanA);
        }

        // Check if this sculpted span slices through ANY card (including src, tgt, or intermediate cards)
        let spanHitsCard = false;
        for (let st = 1; st <= 15; st++) {
          const t = st / 16;
          const pt = evalCubicPoint(spanA, seg, t);

          if (!(sIdx === 0 && t < 0.16) && pointInsideRect(pt.x, pt.y, src, 4)) {
            spanHitsCard = true;
            break;
          }
          if (!(sIdx === lastSpanIdx && t > 0.84) && pointInsideRect(pt.x, pt.y, tgt, 4)) {
            spanHitsCard = true;
            break;
          }
          for (const obs of allRects) {
            if (obs.id === src.id || obs.id === tgt.id) continue;
            if (pointInsideRect(pt.x, pt.y, obs, 15)) {
              spanHitsCard = true;
              break;
            }
          }
          if (spanHitsCard) break;
        }

        if (spanHitsCard) {
          const startStub =
            sIdx === 0
              ? computeSafeOutwardStub(p1, sourceSide, srcSlot, allRects, src.id)
              : spanA;
          const endStub =
            sIdx === lastSpanIdx
              ? computeSafeOutwardStub(p2, targetSide, tgtSlot, allRects, tgt.id)
              : spanB;

          const bMinX = Math.min(startStub.x, endStub.x, src.x, tgt.x) - 220;
          const bMaxX = Math.max(startStub.x, endStub.x, src.x + src.w, tgt.x + tgt.w) + 220;
          const bMinY = Math.min(startStub.y, endStub.y, src.y, tgt.y) - 220;
          const bMaxY = Math.max(startStub.y, endStub.y, src.y + src.h, tgt.y + tgt.h) + 220;

          const spanRects = allRects.filter(
            (r) =>
              r.x + r.w >= bMinX &&
              r.x <= bMaxX &&
              r.y + r.h >= bMinY &&
              r.y <= bMaxY
          );

          const detourOrtho = findHananVisibilityRoute(
            startStub,
            endStub,
            spanRects,
            usedOrthoSegs,
            routedPolylines,
            0
          );

          // Insert interior detour waypoints (excluding endpoints already represented by p1/spanA and spanB/p2)
          const fromIdx = sIdx === 0 ? 0 : 1;
          const toIdx = sIdx === lastSpanIdx ? detourOrtho.length - 1 : detourOrtho.length - 2;
          for (let di = fromIdx; di <= toIdx; di++) {
            const wp = detourOrtho[di];
            if (
              wp &&
              Math.hypot(wp.x - p1.x, wp.y - p1.y) > 16 &&
              Math.hypot(wp.x - p2.x, wp.y - p2.y) > 16
            ) {
              refinedBends.push(wp);
              needsRebuild = true;
            }
          }
          continue;
        }

        // Check wire-to-wire parallel overlap on this sculpted span
        const spanSamples: Pt[] = [spanA];
        for (let st = 1; st <= 12; st++) {
          spanSamples.push(evalCubicPoint(spanA, seg, st / 12));
        }
        const wireHits = countParallelWireCollisions(
          spanSamples,
          p1,
          p2,
          routedPolylines,
          13
        );
        if (wireHits >= 3) {
          const mid = evalCubicPoint(spanA, seg, 0.5);
          const dx = spanB.x - spanA.x;
          const dy = spanB.y - spanA.y;
          const len = Math.max(1, Math.hypot(dx, dy));
          const nx = -dy / len;
          const ny = dx / len;

          let bestBowPt: Pt | null = null;
          let bestScore = Infinity;

          for (const offset of [22, -22, 36, -36]) {
            const cand = { x: mid.x + nx * offset, y: mid.y + ny * offset };
            if (allRects.some((r) => pointInsideRect(cand.x, cand.y, r, 16))) continue;
            const testSamples = [
              spanA,
              { x: (spanA.x + cand.x) / 2, y: (spanA.y + cand.y) / 2 },
              cand,
              { x: (cand.x + spanB.x) / 2, y: (cand.y + spanB.y) / 2 },
              spanB
            ];
            const score = countParallelWireCollisions(
              testSamples,
              p1,
              p2,
              routedPolylines,
              13
            );
            if (score < bestScore) {
              bestScore = score;
              bestBowPt = cand;
              if (score === 0) break;
            }
          }

          if (bestBowPt) {
            refinedBends.push(bestBowPt);
            needsRebuild = true;
          }
        }
      }

      const finalBends =
        needsRebuild && refinedBends.length > 0 ? refinedBends : safeBends;
      const finalSpline = needsRebuild
        ? buildUserSculptedSpline(p1, sourceSide, finalBends, p2, targetSide)
        : trial;

      recordUsedPolyline(sampleWirePolyline(p1, finalSpline.segments, 10));
      routedById.set(link.id, {
        link,
        sourceSide,
        targetSide,
        start: p1,
        end: p2,
        segments: finalSpline.segments,
        d: segmentsToSvgPath(p1, finalSpline.segments),
        midX: finalSpline.midX,
        midY: finalSpline.midY
      });
      continue;
    }

    const pairKey = src.id < tgt.id ? `${src.id}__${tgt.id}` : `${tgt.id}__${src.id}`;
    const siblings = pairBuckets.get(pairKey) || [link.id];
    const pairSlot =
      siblings.length > 1 ? siblings.indexOf(link.id) - (siblings.length - 1) / 2 : 0;

    // 1. Test Direct Smooth Cubic Bezier (trying gentle lateral bow offsets if another wire occupies the direct lane!)
    const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const n1 = getSideNormal(sourceSide);
    const n2 = getSideNormal(targetSide);
    const perp1: Pt = { x: -n1.y, y: n1.x };
    const perp2: Pt = { x: -n2.y, y: n2.x };

    const cLen = Math.min(148, Math.max(48, dist * 0.4));
    const baseBow = pairSlot * 30;
    const ux = dist > 1 ? -(p2.y - p1.y) / dist : 0;
    const uy = dist > 1 ? (p2.x - p1.x) / dist : 0;

    const forwardDot1 = (p2.x - p1.x) * n1.x + (p2.y - p1.y) * n1.y;
    const forwardDot2 = (p1.x - p2.x) * n2.x + (p1.y - p2.y) * n2.y;

    let chosenDirectSeg: CubicSegment | null = null;

    if (forwardDot1 > -8 && forwardDot2 > -8) {
      for (const extraBow of [0, 26, -26, 46, -46]) {
        const bow = baseBow + extraBow;
        const cp1x = p1.x + n1.x * cLen + perp1.x * (srcSlot * 14) + ux * bow;
        const cp1y = p1.y + n1.y * cLen + perp1.y * (srcSlot * 14) + uy * bow;
        const cp2x = p2.x + n2.x * cLen + perp2.x * (tgtSlot * 14) + ux * bow;
        const cp2y = p2.y + n2.y * cLen + perp2.y * (tgtSlot * 14) + uy * bow;

        let cardClear = true;
        const candidateSamples: Pt[] = [p1];

        for (let step = 1; step <= 19; step++) {
          const t = step / 20;
          const sx = evalCubic(p1.x, cp1x, cp2x, p2.x, t);
          const sy = evalCubic(p1.y, cp1y, cp2y, p2.y, t);
          candidateSamples.push({ x: sx, y: sy });

          if (t >= 0.08 && pointInsideRect(sx, sy, src, 2)) {
            cardClear = false;
            break;
          }
          if (t <= 0.92 && pointInsideRect(sx, sy, tgt, 2)) {
            cardClear = false;
            break;
          }
          for (const obs of allRects) {
            if (obs.id === src.id || obs.id === tgt.id) continue;
            if (pointInsideRect(sx, sy, obs, 14)) {
              cardClear = false;
              break;
            }
          }
          if (!cardClear) break;
        }

        if (!cardClear) continue;
        candidateSamples.push(p2);

        const wireOverlap = countParallelWireCollisions(
          candidateSamples,
          p1,
          p2,
          routedPolylines,
          13
        );
        if (wireOverlap < 3) {
          chosenDirectSeg = { cp1x, cp1y, cp2x, cp2y, x: p2.x, y: p2.y };
          break;
        }
      }
    }

    if (chosenDirectSeg) {
      const segments: CubicSegment[] = [chosenDirectSeg];
      const midX = evalCubic(p1.x, chosenDirectSeg.cp1x, chosenDirectSeg.cp2x, p2.x, 0.5);
      const midY = evalCubic(p1.y, chosenDirectSeg.cp1y, chosenDirectSeg.cp2y, p2.y, 0.5);
      recordUsedPolyline(sampleWirePolyline(p1, segments, 12));
      routedById.set(link.id, {
        link,
        sourceSide,
        targetSide,
        start: p1,
        end: p2,
        segments,
        d: segmentsToSvgPath(p1, segments),
        midX,
        midY
      });
      continue;
    }

    // 2. Obstacle & Wire-Avoiding Detour via Hanan Visibility A*
    const stub1 = computeSafeOutwardStub(p1, sourceSide, srcSlot, allRects, src.id);
    const stub2 = computeSafeOutwardStub(p2, targetSide, tgtSlot, allRects, tgt.id);

    const boxMinX = Math.min(stub1.x, stub2.x, src.x, tgt.x) - 240;
    const boxMaxX = Math.max(stub1.x, stub2.x, src.x + src.w, tgt.x + tgt.w) + 240;
    const boxMinY = Math.min(stub1.y, stub2.y, src.y, tgt.y) - 240;
    const boxMaxY = Math.max(stub1.y, stub2.y, src.y + src.h, tgt.y + tgt.h) + 240;

    const nearbyRects = allRects.filter(
      (r) =>
        r.x + r.w >= boxMinX &&
        r.x <= boxMaxX &&
        r.y + r.h >= boxMinY &&
        r.y <= boxMaxY
    );

    const laneSeed = Math.round(pairSlot || srcSlot || tgtSlot);
    const orthoPts = findHananVisibilityRoute(
      stub1,
      stub2,
      nearbyRects,
      usedOrthoSegs,
      routedPolylines,
      laneSeed
    );

    let finalOrtho = orthoPts;
    if (
      orthoPts.length > 2 &&
      pairSlot === 0 &&
      srcSlot === 0 &&
      tgtSlot === 0 &&
      !nearbyRects.some((r) => segmentHitsRect(stub1, stub2, r, 14)) &&
      countParallelWireCollisions([p1, stub1, stub2, p2], p1, p2, routedPolylines, 13) === 0
    ) {
      finalOrtho = [stub1, stub2];
    }

    const { segments, midX, midY } = polylineToRoundedBezierSpline(
      p1,
      sourceSide,
      finalOrtho,
      p2,
      targetSide
    );

    recordUsedPolyline(sampleWirePolyline(p1, segments, 8));
    routedById.set(link.id, {
      link,
      sourceSide,
      targetSide,
      start: p1,
      end: p2,
      segments,
      d: segmentsToSvgPath(p1, segments),
      midX,
      midY
    });
  }

  // Return in original `links` array order for stable SVG paint order
  return prepared
    .map((item) => routedById.get(item.link.id))
    .filter((rw): rw is RoutedWire => Boolean(rw));
}
