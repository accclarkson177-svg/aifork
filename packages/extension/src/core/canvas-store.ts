import type { Edge } from '@xyflow/react';
import dagre from 'dagre';

export type CardKind = 'qa' | 'excerpt' | 'branch' | 'note';
export type CardColor = 'sky' | 'emerald' | 'amber' | 'violet';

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

export interface CanvasStateData {
  cards: CanvasCard[];
  edges: Edge[];
}

const STORAGE_PREFIX = 'aifork_canvas_v2_';

export function makeId(prefix = 'card'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export function loadCanvasState(conversationId: string): CanvasStateData {
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${conversationId}`);
    if (!raw) return { cards: [], edges: [] };
    const parsed = JSON.parse(raw) as CanvasStateData;
    if (!Array.isArray(parsed.cards) || !Array.isArray(parsed.edges)) {
      return { cards: [], edges: [] };
    }
    return parsed;
  } catch {
    return { cards: [], edges: [] };
  }
}

export function saveCanvasState(conversationId: string, state: CanvasStateData): void {
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${conversationId}`, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export function buildCleanFollowUpPrompt(quote: string, question: string): string {
  const cleanQuote = quote.replace(/\s+/g, ' ').trim();
  const shortQuote = cleanQuote.length > 140 ? `${cleanQuote.slice(0, 140)}…` : cleanQuote;
  return `关于上文提到的「${shortQuote}」，${question.trim()}`;
}

export function computeNextChildPosition(
  parent: CanvasCard | undefined,
  existingCards: CanvasCard[]
): { x: number; y: number } {
  if (!parent) {
    const maxY = existingCards.reduce((acc, c) => Math.max(acc, c.position.y), -120);
    return { x: 60, y: maxY + 180 };
  }

  const targetX = parent.position.x + 340;
  let targetY = parent.position.y;

  // Avoid stacking directly on top of another sibling card near the same x/y
  while (
    existingCards.some(
      (c) => Math.abs(c.position.x - targetX) < 120 && Math.abs(c.position.y - targetY) < 130
    )
  ) {
    targetY += 165;
  }

  return { x: targetX, y: targetY };
}

export function autoArrangeCards(cards: CanvasCard[], edges: Edge[]): CanvasCard[] {
  if (cards.length === 0) return cards;

  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: 'LR', ranksep: 90, nodesep: 42 });

  const CARD_W = 280;
  const CARD_H = 150;

  cards.forEach((c) => {
    g.setNode(c.id, { width: CARD_W, height: CARD_H });
  });

  edges.forEach((e) => {
    if (g.hasNode(e.source) && g.hasNode(e.target)) {
      g.setEdge(e.source, e.target);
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
  edges: Edge[],
  conversationId: string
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
      if (c.quote) {
        mdLines.push(`> 📌 ${c.quote}\n`);
      }
      if (c.title) {
        mdLines.push(`### ${c.title}`);
      }
      if (c.content) {
        mdLines.push(c.content);
      }
      return {
        id: c.id,
        type: 'text',
        x: Math.round(c.position.x),
        y: Math.round(c.position.y),
        width: 300,
        height: c.expanded ? 320 : 190,
        color: colorMap[c.color] || '4',
        text: mdLines.join('\n\n')
      };
    }),
    edges: edges.map((e) => ({
      id: e.id,
      fromNode: e.source,
      fromSide: 'right',
      toNode: e.target,
      toSide: 'left'
    }))
  };

  const blob = new Blob([JSON.stringify(jsonCanvas, null, 2)], {
    type: 'application/json;charset=utf-8'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `aifork-${conversationId.slice(0, 12)}.canvas`;
  a.click();
  URL.revokeObjectURL(url);
}
