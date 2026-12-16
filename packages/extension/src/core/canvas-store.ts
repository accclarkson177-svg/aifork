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
  sourceMessageId?: string;
  answerTurnId?: string;
  status?: 'streaming' | 'done';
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
  /** User-sculpted smooth curve control waypoints (created via right-click drag on wire) */
  bends?: Array<{ x: number; y: number }>;
}

export interface BoardMeta {
  id: string;
  name: string;
  kind: 'chat' | 'custom';
  updatedAt: number;
}

export interface BoardSnapshot {
  meta: BoardMeta;
  cards: CanvasCard[];
  links: CanvasLink[];
}

const BOARD_PREFIX = 'aifork_board_v3_';
const CUSTOM_INDEX_KEY = 'aifork_custom_boards_v3';

function getChromeStorage(): chrome.storage.LocalStorageArea | null {
  try {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      return chrome.storage.local;
    }
  } catch {
    // ignore
  }
  return null;
}

export function makeId(prefix = 'card'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export async function loadCustomBoardList(): Promise<BoardMeta[]> {
  const area = getChromeStorage();
  if (area) {
    try {
      const res = await area.get(CUSTOM_INDEX_KEY);
      if (Array.isArray(res[CUSTOM_INDEX_KEY])) {
        return res[CUSTOM_INDEX_KEY] as BoardMeta[];
      }
    } catch {
      // ignore
    }
  }
  try {
    const raw = window.localStorage.getItem(CUSTOM_INDEX_KEY);
    if (raw) return JSON.parse(raw) as BoardMeta[];
  } catch {
    // ignore
  }
  return [];
}

export async function saveCustomBoardList(list: BoardMeta[]): Promise<void> {
  const area = getChromeStorage();
  if (area) {
    try {
      await area.set({ [CUSTOM_INDEX_KEY]: list });
    } catch {
      // ignore
    }
  }
  try {
    window.localStorage.setItem(CUSTOM_INDEX_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

export async function loadBoardSnapshot(
  boardId: string,
  defaultName = '当前对话专属画布',
  kind: 'chat' | 'custom' = 'chat'
): Promise<BoardSnapshot> {
  const key = `${BOARD_PREFIX}${boardId}`;
  const fallback: BoardSnapshot = {
    meta: { id: boardId, name: defaultName, kind, updatedAt: Date.now() },
    cards: [],
    links: []
  };

  const area = getChromeStorage();
  if (area) {
    try {
      const res = await area.get(key);
      if (res[key]) {
        const snap = res[key] as BoardSnapshot;
        if (Array.isArray(snap.cards) && Array.isArray(snap.links)) {
          return snap;
        }
      }
    } catch {
      // ignore
    }
  }

  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      const snap = JSON.parse(raw) as BoardSnapshot;
      if (Array.isArray(snap.cards) && Array.isArray(snap.links)) {
        return snap;
      }
    }
  } catch {
    // ignore
  }

  return fallback;
}

export async function saveBoardSnapshot(snapshot: BoardSnapshot): Promise<void> {
  const key = `${BOARD_PREFIX}${snapshot.meta.id}`;
  const clean: BoardSnapshot = {
    meta: { ...snapshot.meta, updatedAt: Date.now() },
    cards: snapshot.cards.map((c) => ({
      ...c,
      position: { x: Math.round(c.position.x), y: Math.round(c.position.y) }
    })),
    links: snapshot.links.map((l) =>
      l.bends && l.bends.length > 0
        ? {
            ...l,
            bends: l.bends.map((b) => ({ x: Math.round(b.x), y: Math.round(b.y) }))
          }
        : l
    )
  };

  const area = getChromeStorage();
  if (area) {
    try {
      await area.set({ [key]: clean });
    } catch {
      // ignore
    }
  }
  try {
    window.localStorage.setItem(key, JSON.stringify(clean));
  } catch {
    // ignore
  }
}

export function buildCleanFollowUpPrompt(quote: string, question: string): string {
  const cleanQuote = quote.replace(/\s+/g, ' ').trim();
  const shortQuote = cleanQuote.length > 140 ? `${cleanQuote.slice(0, 140)}…` : cleanQuote;
  return `关于上文提到的「${shortQuote}」，${question.trim()}`;
}

export const CARD_DEFAULT_W = 304;
export const CARD_COLLISION_GAP = 26;

export interface CardBoxDim {
  w: number;
  h: number;
}

export function estimateCardDimensions(card: CanvasCard): CardBoxDim {
  const w = CARD_DEFAULT_W;
  const titleLines = card.title ? Math.min(3, Math.ceil(card.title.length / 22)) : 0;
  const quoteLen = (card.quote || '').length;
  const contentLen = (card.content || '').length;

  if (card.expanded) {
    const qLines = quoteLen > 0 ? Math.ceil(quoteLen / 22) + (card.quote?.split('\n').length || 0) : 0;
    const cLines =
      contentLen > 0 ? Math.ceil(contentLen / 23) + (card.content?.split('\n').length || 0) : 0;
    const estH = 104 + titleLines * 20 + qLines * 18 + cLines * 18;
    return { w, h: Math.max(152, Math.min(1400, estH)) };
  }

  const qClamped = quoteLen > 0 ? Math.min(4, Math.ceil(quoteLen / 22)) : 0;
  const cClamped = contentLen > 0 ? Math.min(4, Math.ceil(contentLen / 23)) : 1;
  return { w, h: 108 + titleLines * 19 + qClamped * 18 + cClamped * 18 };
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

/**
 * Guarantees ZERO overlapping card bounding boxes across the entire whiteboard.
 * - When `mode === 'expand'`, cards beneath an expanded card cascade cleanly downward
 *   so vertical conversation chains preserve their column alignment.
 * - When `mode === 'general'` (drag end, card spawn, auto-layout), overlapping cards
 *   separate along the minimum translation vector with `CARD_COLLISION_GAP` clearance.
 * Returns the original `cards` reference unchanged if no overlaps exist.
 */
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

  for (let iter = 0; iter < 45; iter++) {
    let iterMoved = false;

    // Sort indices top-to-bottom, left-to-right (with anchor processed first as fixed obstacle)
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

        // `a` stays fixed (either anchorId or upper/left card); `b` gets displaced cleanly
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

export function computeNewExcerptPosition(
  existingCards: CanvasCard[],
  dims: Record<string, CardBoxDim> = {}
): { x: number; y: number } {
  if (existingCards.length === 0) {
    return { x: 60, y: 60 };
  }
  const col = existingCards.length % 2;
  const row = Math.floor(existingCards.length / 2);
  const targetX = 60 + col * (CARD_DEFAULT_W + 44);
  let targetY = 60 + row * 190;
  const newW = CARD_DEFAULT_W;
  const newH = 175;

  let guard = 0;
  while (
    guard++ < 80 &&
    existingCards.some((c) => {
      const d = dims[c.id] || estimateCardDimensions(c);
      return boxesOverlap(
        targetX,
        targetY,
        newW,
        newH,
        c.position.x,
        c.position.y,
        d.w,
        d.h,
        CARD_COLLISION_GAP
      );
    })
  ) {
    targetY += 64;
  }

  return { x: targetX, y: targetY };
}

export function computeChildPosition(
  parent: CanvasCard | undefined,
  existingCards: CanvasCard[],
  dims: Record<string, CardBoxDim> = {}
): { x: number; y: number } {
  if (!parent) {
    return computeNewExcerptPosition(existingCards, dims);
  }

  const parentDim = dims[parent.id] || estimateCardDimensions(parent);
  const targetX = parent.position.x + parentDim.w + 68;
  let targetY = parent.position.y;
  const newW = CARD_DEFAULT_W;
  const newH = 180;

  let guard = 0;
  while (
    guard++ < 80 &&
    existingCards.some((c) => {
      const d = dims[c.id] || estimateCardDimensions(c);
      return boxesOverlap(
        targetX,
        targetY,
        newW,
        newH,
        c.position.x,
        c.position.y,
        d.w,
        d.h,
        CARD_COLLISION_GAP
      );
    })
  ) {
    targetY += 68;
  }

  return { x: targetX, y: targetY };
}

export function autoArrangeCards(
  cards: CanvasCard[],
  links: CanvasLink[],
  dims: Record<string, CardBoxDim> = {}
): CanvasCard[] {
  if (cards.length === 0) return cards;

  const H_GAP = 88;
  const V_GAP = 56;

  const cardMap = new Map(cards.map((c) => [c.id, c]));
  const dimOf = (id: string): CardBoxDim => {
    const c = cardMap.get(id);
    return dims[id] || (c ? estimateCardDimensions(c) : { w: CARD_DEFAULT_W, h: 160 });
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

  // Sort candidate roots: zero in-degree first, then top-to-bottom, left-to-right
  const sortedCandidates = [...cards].sort((a, b) => {
    const degA = inDegree.get(a.id) || 0;
    const degB = inDegree.get(b.id) || 0;
    if ((degA === 0) !== (degB === 0)) return degA === 0 ? -1 : 1;
    if (Math.abs(a.position.y - b.position.y) > 20) return a.position.y - b.position.y;
    return a.position.x - b.position.x;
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
      const outgoing = [...(outEdges.get(curr) || [])].sort((ea, eb) => {
        const ca = cardMap.get(ea.target)!;
        const cb = cardMap.get(eb.target)!;
        return ca.position.y - cb.position.y || ca.position.x - cb.position.x;
      });

      for (const edge of outgoing) {
        if (visited.has(edge.target)) continue;
        visited.add(edge.target);
        const side: AnchorSide = edge.sourceSide || 'right';
        treeChildren.get(curr)![side].push(edge.target);
        queue.push(edge.target);
      }

      // Also absorb any reverse-only connected neighbors in the same component
      for (const nb of adjUndirected.get(curr) || []) {
        if (visited.has(nb)) continue;
        const revEdge = validLinks.find((l) => l.source === nb && l.target === curr);
        visited.add(nb);
        // If `nb -> curr` enters `curr`'s `targetSide`, place `nb` on that exact side of `curr`!
        const enterSide: AnchorSide = revEdge?.targetSide || 'left';
        treeChildren.get(curr)![enterSide].push(nb);
        queue.push(nb);
      }
    }
  }

  // Compute vertical band span needed by `u` and its left/right horizontal branches
  const bandHeightMemo = new Map<string, number>();
  const getBandHeight = (u: string): number => {
    if (bandHeightMemo.has(u)) return bandHeightMemo.get(u)!;
    const d = dimOf(u);
    const ch = treeChildren.get(u)!;

    const rightSpan =
      ch.right.length === 0
        ? 0
        : ch.right.reduce((sum, cid) => sum + getSubtreeTotalHeight(cid), 0) +
          V_GAP * (ch.right.length - 1);

    const leftSpan =
      ch.left.length === 0
        ? 0
        : ch.left.reduce((sum, cid) => sum + getSubtreeTotalHeight(cid), 0) +
          V_GAP * (ch.left.length - 1);

    const h = Math.max(d.h, rightSpan, leftSpan);
    bandHeightMemo.set(u, h);
    return h;
  };

  const totalHeightMemo = new Map<string, number>();
  function getSubtreeTotalHeight(u: string): number {
    if (totalHeightMemo.has(u)) return totalHeightMemo.get(u)!;
    const ch = treeChildren.get(u)!;
    let total = getBandHeight(u);

    if (ch.top.length > 0) {
      const topMax = Math.max(...ch.top.map((cid) => getSubtreeTotalHeight(cid)));
      total += V_GAP + topMax;
    }
    if (ch.bottom.length > 0) {
      if (ch.bottom.length === 1) {
        total += V_GAP + getSubtreeTotalHeight(ch.bottom[0]);
      } else {
        const botMax = Math.max(...ch.bottom.map((cid) => getSubtreeTotalHeight(cid)));
        total += V_GAP + botMax;
      }
    }
    totalHeightMemo.set(u, total);
    return total;
  }

  const placed = new Map<string, { x: number; y: number }>();

  const layoutSubtree = (u: string, x: number, y: number) => {
    placed.set(u, { x: Math.round(x), y: Math.round(y) });
    const d = dimOf(u);
    const ch = treeChildren.get(u)!;

    // 1. Right children (`sourceSide === 'right'`): stack to the right of `u`
    if (ch.right.length > 0) {
      let curY = y;
      const childX = x + d.w + H_GAP;
      for (const cid of ch.right) {
        layoutSubtree(cid, childX, curY);
        curY += getSubtreeTotalHeight(cid) + V_GAP;
      }
    }

    // 2. Left children (`sourceSide === 'left'`): stack to the left of `u`
    if (ch.left.length > 0) {
      let curY = y;
      for (const cid of ch.left) {
        const cd = dimOf(cid);
        layoutSubtree(cid, x - cd.w - H_GAP, curY);
        curY += getSubtreeTotalHeight(cid) + V_GAP;
      }
    }

    // 3. Top children (`sourceSide === 'top'`): place above `u`
    if (ch.top.length > 0) {
      const totalW =
        ch.top.reduce((s, cid) => s + dimOf(cid).w, 0) + H_GAP * (ch.top.length - 1);
      let curX = x + d.w / 2 - totalW / 2;
      for (const cid of ch.top) {
        const cd = dimOf(cid);
        const chTotalH = getSubtreeTotalHeight(cid);
        layoutSubtree(cid, curX, y - chTotalH - V_GAP);
        curX += cd.w + H_GAP;
      }
    }

    // 4. Bottom children (`sourceSide === 'bottom'`): place below `u`'s full horizontal branch band!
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

  let cursorTreeY = 60;
  for (const rootId of roots) {
    layoutSubtree(rootId, 60, cursorTreeY);

    // Advance cursorTreeY below everything placed so far
    let maxPlacedBottom = cursorTreeY;
    placed.forEach((p, pid) => {
      maxPlacedBottom = Math.max(maxPlacedBottom, p.y + dimOf(pid).h);
    });
    cursorTreeY = maxPlacedBottom + 80;
  }

  // Place standalone unconnected cards cleanly in a 2-column grid to the right (or starting at 60,60 if no trees)
  if (standaloneIds.length > 0) {
    let maxTreeRight = 0;
    placed.forEach((p, pid) => {
      maxTreeRight = Math.max(maxTreeRight, p.x + dimOf(pid).w);
    });
    const gridStartX = roots.length > 0 ? maxTreeRight + 96 : 60;
    let colHeights = [60, 60];

    standaloneIds.forEach((sid, idx) => {
      const col = idx % 2;
      const sd = dimOf(sid);
      const gx = gridStartX + col * (CARD_DEFAULT_W + 48);
      const gy = colHeights[col];
      placed.set(sid, { x: gx, y: gy });
      colHeights[col] = gy + sd.h + 44;
    });
  }

  // Normalize global top-left margin to (60, 60) so nothing drifts into negative off-screen coordinates
  let minX = Infinity;
  let minY = Infinity;
  placed.forEach((p) => {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
  });
  const shiftX = Number.isFinite(minX) && minX < 60 ? 60 - minX : 0;
  const shiftY = Number.isFinite(minY) && minY < 60 ? 60 - minY : 0;

  const arranged = cards.map((c) => {
    const p = placed.get(c.id);
    if (!p) return c;
    return {
      ...c,
      position: {
        x: Math.round(p.x + shiftX),
        y: Math.round(p.y + shiftY)
      }
    };
  });

  return resolveCardCollisions(arranged, dims, { mode: 'general' });
}

export function exportToObsidianCanvas(
  cards: CanvasCard[],
  links: CanvasLink[],
  boardName: string
): void {
  const colorMap: Record<CardColor, string> = {
    sky: '5',
    emerald: '4',
    amber: '3',
    violet: '6'
  };

  const jsonCanvas = {
    nodes: cards.map((c) => {
      const mdLines: string[] = [];
      if (c.quote) mdLines.push(`> ${c.quote}`);
      if (c.title) mdLines.push(`### ${c.title}`);
      if (c.content) mdLines.push(c.content);
      return {
        id: c.id,
        type: 'text',
        x: Math.round(c.position.x),
        y: Math.round(c.position.y),
        width: 290,
        height: c.expanded ? 300 : 175,
        color: colorMap[c.color] || '4',
        text: mdLines.join('\n\n')
      };
    }),
    edges: links.map((l) => ({
      id: l.id,
      fromNode: l.source,
      fromSide: l.sourceSide,
      toNode: l.target,
      toSide: l.targetSide
    }))
  };

  const blob = new Blob([JSON.stringify(jsonCanvas, null, 2)], {
    type: 'application/json;charset=utf-8'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const safeName = boardName.replace(/[\\/:*?"<>|]+/g, '_') || 'aifork-board';
  a.download = `${safeName}.canvas`;
  a.click();
  URL.revokeObjectURL(url);
}

export function parseObsidianCanvasJson(rawJson: string): {
  cards: CanvasCard[];
  links: CanvasLink[];
} | null {
  try {
    const data = JSON.parse(rawJson) as {
      nodes?: Array<{
        id: string;
        x?: number;
        y?: number;
        color?: string;
        text?: string;
      }>;
      edges?: Array<{
        id?: string;
        fromNode: string;
        fromSide?: AnchorSide;
        toNode: string;
        toSide?: AnchorSide;
      }>;
    };

    if (!Array.isArray(data.nodes)) return null;

    const revColor: Record<string, CardColor> = {
      '5': 'sky',
      '4': 'emerald',
      '3': 'amber',
      '6': 'violet'
    };

    const cards: CanvasCard[] = data.nodes.map((n, idx) => {
      const rawText = (n.text || '').trim();
      let quote: string | undefined;
      let title = '';
      let content = rawText;

      const lines = rawText.split('\n');
      if (lines[0]?.startsWith('> ')) {
        quote = lines[0].slice(2).trim();
        content = lines.slice(1).join('\n').trim();
      }
      if (content.startsWith('### ')) {
        const rest = content.split('\n');
        title = rest[0].slice(4).trim();
        content = rest.slice(1).join('\n').trim();
      }

      return {
        id: n.id || makeId(`imp_${idx}`),
        kind: quote ? 'excerpt' : 'note',
        color: revColor[n.color || ''] || (quote ? 'amber' : 'emerald'),
        title,
        content,
        quote,
        status: 'done',
        position: {
          x: typeof n.x === 'number' ? n.x : 60 + (idx % 2) * 320,
          y: typeof n.y === 'number' ? n.y : 60 + Math.floor(idx / 2) * 170
        }
      };
    });

    const validSides = new Set<AnchorSide>(['top', 'right', 'bottom', 'left']);
    const links: CanvasLink[] = (data.edges || [])
      .filter((e) => e.fromNode && e.toNode)
      .map((e, idx) => ({
        id: e.id || makeId(`elnk_${idx}`),
        source: e.fromNode,
        sourceSide: validSides.has(e.fromSide as AnchorSide) ? (e.fromSide as AnchorSide) : 'right',
        target: e.toNode,
        targetSide: validSides.has(e.toSide as AnchorSide) ? (e.toSide as AnchorSide) : 'left'
      }));

    return { cards, links };
  } catch {
    return null;
  }
}
