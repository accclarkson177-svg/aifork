import dagre from 'dagre';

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
    links: snapshot.links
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

export function computeNewExcerptPosition(existingCards: CanvasCard[]): { x: number; y: number } {
  if (existingCards.length === 0) {
    return { x: 60, y: 60 };
  }
  const col = existingCards.length % 2;
  const row = Math.floor(existingCards.length / 2);
  const targetX = 60 + col * 320;
  let targetY = 60 + row * 170;

  while (
    existingCards.some(
      (c) => Math.abs(c.position.x - targetX) < 120 && Math.abs(c.position.y - targetY) < 110
    )
  ) {
    targetY += 155;
  }

  return { x: targetX, y: targetY };
}

export function computeChildPosition(
  parent: CanvasCard | undefined,
  existingCards: CanvasCard[]
): { x: number; y: number } {
  if (!parent) {
    return computeNewExcerptPosition(existingCards);
  }

  const targetX = parent.position.x + 340;
  let targetY = parent.position.y;

  while (
    existingCards.some(
      (c) => Math.abs(c.position.x - targetX) < 120 && Math.abs(c.position.y - targetY) < 120
    )
  ) {
    targetY += 165;
  }

  return { x: targetX, y: targetY };
}

export function autoArrangeCards(cards: CanvasCard[], links: CanvasLink[]): CanvasCard[] {
  if (cards.length === 0) return cards;

  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: 'LR', ranksep: 95, nodesep: 44 });

  const CARD_W = 284;
  const CARD_H = 155;

  cards.forEach((c) => {
    g.setNode(c.id, { width: CARD_W, height: CARD_H });
  });

  links.forEach((l) => {
    if (g.hasNode(l.source) && g.hasNode(l.target)) {
      g.setEdge(l.source, l.target);
    }
  });

  dagre.layout(g);

  return cards.map((c) => {
    const pos = g.node(c.id);
    if (!pos) return c;
    return {
      ...c,
      position: {
        x: Math.round(pos.x - CARD_W / 2),
        y: Math.round(pos.y - CARD_H / 2)
      }
    };
  });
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
