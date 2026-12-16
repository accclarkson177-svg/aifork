export type CardKind = 'qa' | 'excerpt' | 'branch' | 'note';
export type CardColor = 'sky' | 'emerald' | 'amber' | 'violet';
export type AnchorSide = 'top' | 'right' | 'bottom' | 'left';

export interface CanvasCard {
  id: string;
  kind: CardKind;
  color: CardColor;
  title: string;
  content: string;
  quote?: string;
  expanded?: boolean;
  position: { x: number; y: number };
}

export interface CanvasLink {
  id: string;
  source: string;
  sourceSide: AnchorSide;
  target: string;
  targetSide: AnchorSide;
  dashed?: boolean;
  bends?: Array<{ x: number; y: number }>;
}

export const CARD_DEFAULT_W = 276;
export const CARD_COLLISION_GAP = 24;

export interface CardBoxDim {
  w: number;
  h: number;
}

export function estimateCardDimensions(card: CanvasCard): CardBoxDim {
  const w = CARD_DEFAULT_W;
  const titleLines = card.title ? Math.min(3, Math.ceil(card.title.length / 20)) : 0;
  const quoteLen = (card.quote || '').length;
  const contentLen = (card.content || '').length;

  if (card.expanded) {
    const qLines =
      quoteLen > 0 ? Math.ceil(quoteLen / 20) + (card.quote?.split('\n').length || 0) : 0;
    const cLines =
      contentLen > 0 ? Math.ceil(contentLen / 21) + (card.content?.split('\n').length || 0) : 0;
    const estH = 98 + titleLines * 19 + qLines * 17 + cLines * 17;
    return { w, h: Math.max(140, Math.min(1200, estH)) };
  }

  const qClamped = quoteLen > 0 ? Math.min(3, Math.ceil(quoteLen / 20)) : 0;
  const cClamped = contentLen > 0 ? Math.min(4, Math.ceil(contentLen / 21)) : 1;
  return { w, h: 98 + titleLines * 18 + qClamped * 17 + cClamped * 17 };
}

function boxesOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  gap: number
): boolean {
  return (
    ax < bx + bw + gap &&
    ax + aw + gap > bx &&
    ay < by + bh + gap &&
    ay + ah + gap > by
  );
}

export function resolveCardCollisions(
  cards: CanvasCard[],
  dims: Record<string, CardBoxDim> = {},
  options: {
    anchorId?: string | null;
    mode?: 'expand' | 'general';
    gap?: number;
  } = {}
): CanvasCard[] {
  if (cards.length <= 1) return cards;

  const gap = options.gap ?? CARD_COLLISION_GAP;
  const anchorId = options.anchorId ?? null;
  const mode = options.mode ?? 'general';

  const pos = cards.map((c) => ({
    id: c.id,
    x: Math.round(c.position.x),
    y: Math.round(c.position.y),
    ...(dims[c.id] || estimateCardDimensions(c))
  }));

  let anyMoved = false;

  for (let iter = 0; iter < 40; iter++) {
    let iterMoved = false;

    const order = pos
      .map((_, idx) => idx)
      .sort((ia, ib) => {
        if (pos[ia].id === anchorId) return -1;
        if (pos[ib].id === anchorId) return 1;
        if (Math.abs(pos[ia].y - pos[ib].y) > 12) return pos[ia].y - pos[ib].y;
        return pos[ia].x - pos[ib].x;
      });

    for (let oi = 0; oi < order.length; oi++) {
      for (let oj = oi + 1; oj < order.length; oj++) {
        const a = pos[order[oi]];
        const b = pos[order[oj]];

        if (!boxesOverlap(a.x, a.y, a.w, a.h, b.x, b.y, b.w, b.h, gap)) {
          continue;
        }

        const pushDown = a.y + a.h + gap - b.y;
        const pushUp = b.y + b.h + gap - a.y;
        const pushRight = a.x + a.w + gap - b.x;
        const pushLeft = b.x + b.w + gap - a.x;

        if (mode === 'expand' && b.y >= a.y - 16) {
          b.y = Math.round(b.y + pushDown);
        } else {
          const candidates = [
            { dx: 0, dy: pushDown, cost: pushDown },
            { dx: 0, dy: -pushUp, cost: pushUp + 8 },
            { dx: pushRight, dy: 0, cost: pushRight },
            { dx: -pushLeft, dy: 0, cost: pushLeft + 8 }
          ].sort((p, q) => p.cost - q.cost);

          b.x = Math.round(b.x + candidates[0].dx);
          b.y = Math.round(b.y + candidates[0].dy);
        }

        iterMoved = true;
        anyMoved = true;
      }
    }

    if (!iterMoved) break;
  }

  if (!anyMoved) return cards;

  const nextMap = new Map(pos.map((p) => [p.id, { x: p.x, y: p.y }]));
  return cards.map((c) => {
    const np = nextMap.get(c.id);
    if (!np || (np.x === c.position.x && np.y === c.position.y)) return c;
    return { ...c, position: np };
  });
}

export function autoArrangeCards(
  cards: CanvasCard[],
  links: CanvasLink[],
  dims: Record<string, CardBoxDim> = {}
): CanvasCard[] {
  if (cards.length === 0) return cards;

  const H_GAP = 74;
  const V_GAP = 48;

  const cardMap = new Map(cards.map((c) => [c.id, c]));
  const dimOf = (id: string): CardBoxDim => {
    const c = cardMap.get(id);
    return dims[id] || (c ? estimateCardDimensions(c) : { w: CARD_DEFAULT_W, h: 150 });
  };

  const validLinks = links.filter(
    (l) => l.source !== l.target && cardMap.has(l.source) && cardMap.has(l.target)
  );

  const inDegree = new Map<string, number>();
  const outEdges = new Map<string, CanvasLink[]>();
  const adjUndirected = new Map<string, string[]>();

  cards.forEach((c) => {
    inDegree.set(c.id, 0);
    outEdges.set(c.id, []);
    adjUndirected.set(c.id, []);
  });

  validLinks.forEach((l) => {
    inDegree.set(l.target, (inDegree.get(l.target) || 0) + 1);
    outEdges.get(l.source)!.push(l);
    adjUndirected.get(l.source)!.push(l.target);
    adjUndirected.get(l.target)!.push(l.source);
  });

  const sortedCandidates = [...cards].sort((a, b) => {
    const degA = inDegree.get(a.id) || 0;
    const degB = inDegree.get(b.id) || 0;
    if ((degA === 0) !== (degB === 0)) return degA === 0 ? -1 : 1;
    return a.position.y - b.position.y || a.position.x - b.position.x;
  });

  const visited = new Set<string>();
  const treeChildren = new Map<
    string,
    { top: string[]; right: string[]; bottom: string[]; left: string[] }
  >();
  cards.forEach((c) =>
    treeChildren.set(c.id, { top: [], right: [], bottom: [], left: [] })
  );

  const roots: string[] = [];
  const standaloneIds: string[] = [];

  for (const cand of sortedCandidates) {
    if (visited.has(cand.id)) continue;
    const neighbors = adjUndirected.get(cand.id) || [];
    if (neighbors.length === 0) {
      visited.add(cand.id);
      standaloneIds.push(cand.id);
      continue;
    }

    roots.push(cand.id);
    visited.add(cand.id);
    const queue: string[] = [cand.id];

    while (queue.length > 0) {
      const curr = queue.shift()!;
      const outgoing = [...(outEdges.get(curr) || [])];
      for (const edge of outgoing) {
        if (visited.has(edge.target)) continue;
        visited.add(edge.target);
        treeChildren.get(curr)![edge.sourceSide || 'right'].push(edge.target);
        queue.push(edge.target);
      }
      for (const nb of adjUndirected.get(curr) || []) {
        if (visited.has(nb)) continue;
        const revEdge = validLinks.find((l) => l.source === nb && l.target === curr);
        visited.add(nb);
        treeChildren.get(curr)![revEdge?.targetSide || 'left'].push(nb);
        queue.push(nb);
      }
    }
  }

  const bandHeightMemo = new Map<string, number>();
  const totalHeightMemo = new Map<string, number>();

  const getBandHeight = (u: string): number => {
    if (bandHeightMemo.has(u)) return bandHeightMemo.get(u)!;
    const d = dimOf(u);
    const ch = treeChildren.get(u)!;
    const rightSpan =
      ch.right.length === 0
        ? 0
        : ch.right.reduce((s, cid) => s + getSubtreeTotalHeight(cid), 0) +
          V_GAP * (ch.right.length - 1);
    const leftSpan =
      ch.left.length === 0
        ? 0
        : ch.left.reduce((s, cid) => s + getSubtreeTotalHeight(cid), 0) +
          V_GAP * (ch.left.length - 1);
    const h = Math.max(d.h, rightSpan, leftSpan);
    bandHeightMemo.set(u, h);
    return h;
  };

  function getSubtreeTotalHeight(u: string): number {
    if (totalHeightMemo.has(u)) return totalHeightMemo.get(u)!;
    const ch = treeChildren.get(u)!;
    let total = getBandHeight(u);
    if (ch.top.length > 0) {
      total += V_GAP + Math.max(...ch.top.map((cid) => getSubtreeTotalHeight(cid)));
    }
    if (ch.bottom.length > 0) {
      total +=
        V_GAP +
        (ch.bottom.length === 1
          ? getSubtreeTotalHeight(ch.bottom[0])
          : Math.max(...ch.bottom.map((cid) => getSubtreeTotalHeight(cid))));
    }
    totalHeightMemo.set(u, total);
    return total;
  }

  const placed = new Map<string, { x: number; y: number }>();

  const layoutSubtree = (u: string, x: number, y: number) => {
    placed.set(u, { x: Math.round(x), y: Math.round(y) });
    const d = dimOf(u);
    const ch = treeChildren.get(u)!;

    if (ch.right.length > 0) {
      let curY = y;
      for (const cid of ch.right) {
        layoutSubtree(cid, x + d.w + H_GAP, curY);
        curY += getSubtreeTotalHeight(cid) + V_GAP;
      }
    }
    if (ch.left.length > 0) {
      let curY = y;
      for (const cid of ch.left) {
        const cd = dimOf(cid);
        layoutSubtree(cid, x - cd.w - H_GAP, curY);
        curY += getSubtreeTotalHeight(cid) + V_GAP;
      }
    }
    if (ch.top.length > 0) {
      const totalW =
        ch.top.reduce((s, cid) => s + dimOf(cid).w, 0) + H_GAP * (ch.top.length - 1);
      let curX = x + d.w / 2 - totalW / 2;
      for (const cid of ch.top) {
        const cd = dimOf(cid);
        layoutSubtree(cid, curX, y - getSubtreeTotalHeight(cid) - V_GAP);
        curX += cd.w + H_GAP;
      }
    }
    if (ch.bottom.length > 0) {
      const nextY = y + getBandHeight(u) + V_GAP;
      if (ch.bottom.length === 1) {
        layoutSubtree(ch.bottom[0], x, nextY);
      } else {
        const totalW =
          ch.bottom.reduce((s, cid) => s + dimOf(cid).w, 0) + H_GAP * (ch.bottom.length - 1);
        let curX = x + d.w / 2 - totalW / 2;
        for (const cid of ch.bottom) {
          const cd = dimOf(cid);
          layoutSubtree(cid, curX, nextY);
          curX += cd.w + H_GAP;
        }
      }
    }
  };

  let cursorTreeY = 24;
  for (const rootId of roots) {
    layoutSubtree(rootId, 24, cursorTreeY);
    let maxBot = cursorTreeY;
    placed.forEach((p, pid) => {
      maxBot = Math.max(maxBot, p.y + dimOf(pid).h);
    });
    cursorTreeY = maxBot + 56;
  }

  standaloneIds.forEach((sid, idx) => {
    const col = idx % 2;
    placed.set(sid, { x: 24 + col * (CARD_DEFAULT_W + 40), y: cursorTreeY + Math.floor(idx / 2) * 180 });
  });

  let minX = Infinity;
  let minY = Infinity;
  placed.forEach((p) => {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
  });
  const shiftX = Number.isFinite(minX) && minX < 24 ? 24 - minX : 0;
  const shiftY = Number.isFinite(minY) && minY < 24 ? 24 - minY : 0;

  const arranged = cards.map((c) => {
    const p = placed.get(c.id);
    return p ? { ...c, position: { x: Math.round(p.x + shiftX), y: Math.round(p.y + shiftY) } } : c;
  });

  return resolveCardCollisions(arranged, dims, { mode: 'general' });
}
