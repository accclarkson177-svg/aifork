import type { MessageTurn } from '../adapters/types';
import type { CanvasCard } from './canvas-store';
import { stripMarkdownToPlain } from './rich-text';

interface ActiveRangeEntry {
  cardId: string;
  range: Range;
}

let activeRanges: ActiveRangeEntry[] = [];

const HOST_STYLE_ID = 'aifork-host-styles';

export function ensureHostStyles(): void {
  if (document.getElementById(HOST_STYLE_ID)) return;

  const style = document.createElement('style');
  style.id = HOST_STYLE_ID;
  style.textContent = `
    ::highlight(aifork-quotes) {
      background-color: rgba(0, 113, 227, 0.16);
      text-decoration: underline solid rgba(56, 152, 255, 0.75) 1.5px;
      text-underline-offset: 4px;
    }
    ::highlight(aifork-active-quote) {
      background-color: rgba(0, 113, 227, 0.28);
      text-decoration: underline solid #0071e3 2px;
      text-underline-offset: 4px;
    }
    html.aifork-split-active body {
      width: calc(100vw - var(--aifork-panel-width, 48vw)) !important;
      max-width: calc(100vw - var(--aifork-panel-width, 48vw)) !important;
      overflow-x: hidden !important;
    }
    html.aifork-split-active body > div:first-of-type,
    html.aifork-split-active #root,
    html.aifork-split-active #root > div:first-of-type,
    html.aifork-split-active body > chat-app,
    html.aifork-split-active #app-root,
    html.aifork-split-active bard-sidenav-container,
    html.aifork-split-active mat-sidenav-container {
      left: 0 !important;
      width: calc(100vw - var(--aifork-panel-width, 48vw)) !important;
      max-width: calc(100vw - var(--aifork-panel-width, 48vw)) !important;
      box-sizing: border-box !important;
    }
    html.aifork-split-active #gb,
    html.aifork-split-active .boqOnegoogleliteOgbOneGoogleBar,
    html.aifork-split-active top-bar-actions,
    html.aifork-split-active .top-bar-actions {
      max-width: calc(100vw - var(--aifork-panel-width, 48vw)) !important;
    }
  `;
  document.head.appendChild(style);
}

export function setHostSplitScreen(active: boolean, widthVw: number): void {
  ensureHostStyles();
  const root = document.documentElement;
  if (active) {
    root.style.setProperty('--aifork-panel-width', `${widthVw}vw`);
    root.classList.add('aifork-split-active');
  } else {
    root.classList.remove('aifork-split-active');
    root.style.removeProperty('--aifork-panel-width');
  }
  window.dispatchEvent(new Event('resize'));
}

function findTextRangeInElement(root: HTMLElement, targetQuote: string): Range | null {
  const cleanTarget = stripMarkdownToPlain(targetQuote).replace(/…$/, '').trim();
  if (!cleanTarget) return null;

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const segments: Array<{ node: Text; start: number; end: number }> = [];
  let fullText = '';

  let currentNode = walker.nextNode();
  while (currentNode) {
    const textNode = currentNode as Text;
    const raw = textNode.nodeValue || '';
    if (raw.length > 0) {
      const start = fullText.length;
      fullText += raw;
      segments.push({ node: textNode, start, end: fullText.length });
    }
    currentNode = walker.nextNode();
  }

  let matchStart = fullText.indexOf(cleanTarget);
  let matchLen = cleanTarget.length;

  if (matchStart === -1 && cleanTarget.length > 10) {
    const shortSnippet = cleanTarget.slice(0, Math.min(24, cleanTarget.length));
    matchStart = fullText.indexOf(shortSnippet);
    matchLen = shortSnippet.length;
  }

  if (matchStart === -1) return null;
  const matchEnd = matchStart + matchLen;

  const startSeg = segments.find((s) => matchStart >= s.start && matchStart < s.end);
  const endSeg = segments.find((s) => matchEnd > s.start && matchEnd <= s.end);
  if (!startSeg || !endSeg) return null;

  try {
    const range = document.createRange();
    range.setStart(startSeg.node, matchStart - startSeg.start);
    range.setEnd(endSeg.node, matchEnd - endSeg.start);
    return range;
  } catch {
    return null;
  }
}

export function syncCanvasHighlights(
  messages: MessageTurn[],
  cards: CanvasCard[],
  activeCardId: string | null
): void {
  const cssAny = CSS as unknown as {
    highlights?: Map<string, unknown>;
  };
  const HighlightCtor = (window as unknown as { Highlight?: new (...ranges: Range[]) => unknown })
    .Highlight;

  if (!cssAny.highlights || !HighlightCtor) return;

  const messageMap = new Map(messages.map((m) => [m.id, m]));
  const normalRanges: Range[] = [];
  const selectedRanges: Range[] = [];
  const nextActive: ActiveRangeEntry[] = [];

  for (const card of cards) {
    if (!card.quote) continue;

    // Match by sourceMessageId first, or search across assistant turns if ID shifted
    let range: Range | null = null;
    if (card.sourceMessageId && messageMap.has(card.sourceMessageId)) {
      range = findTextRangeInElement(messageMap.get(card.sourceMessageId)!.element, card.quote);
    }
    if (!range) {
      for (const m of messages) {
        if (m.role !== 'assistant') continue;
        range = findTextRangeInElement(m.element, card.quote);
        if (range) break;
      }
    }
    if (!range) continue;

    nextActive.push({ cardId: card.id, range });
    if (card.id === activeCardId) {
      selectedRanges.push(range);
    } else {
      normalRanges.push(range);
    }
  }

  activeRanges = nextActive;

  if (normalRanges.length > 0) {
    cssAny.highlights.set('aifork-quotes', new HighlightCtor(...normalRanges));
  } else {
    cssAny.highlights.delete('aifork-quotes');
  }

  if (selectedRanges.length > 0) {
    cssAny.highlights.set('aifork-active-quote', new HighlightCtor(...selectedRanges));
  } else {
    cssAny.highlights.delete('aifork-active-quote');
  }
}

export function hitTestHighlightClick(clientX: number, clientY: number): string | null {
  for (const entry of activeRanges) {
    const rects = entry.range.getClientRects();
    for (let i = 0; i < rects.length; i++) {
      const r = rects[i];
      if (
        clientX >= r.left - 2 &&
        clientX <= r.right + 2 &&
        clientY >= r.top - 2 &&
        clientY <= r.bottom + 2
      ) {
        return entry.cardId;
      }
    }
  }
  return null;
}

export function scrollToQuoteOrMessage(
  messages: MessageTurn[],
  quote: string | undefined,
  sourceMessageId: string | undefined,
  fallbackScroll: (msgId: string) => void
): void {
  if (quote) {
    const messageMap = new Map(messages.map((m) => [m.id, m]));
    let range: Range | null = null;

    if (sourceMessageId && messageMap.has(sourceMessageId)) {
      range = findTextRangeInElement(messageMap.get(sourceMessageId)!.element, quote);
    }
    if (!range) {
      for (const m of messages) {
        if (m.role !== 'assistant') continue;
        range = findTextRangeInElement(m.element, quote);
        if (range) break;
      }
    }

    if (range) {
      const targetEl =
        range.startContainer instanceof HTMLElement
          ? range.startContainer
          : range.startContainer.parentElement;
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        targetEl.animate(
          [
            {
              backgroundColor: 'rgba(0, 113, 227, 0.36)',
              boxShadow: '0 0 0 4px rgba(0, 113, 227, 0.28)',
              borderRadius: '6px'
            },
            {
              backgroundColor: 'rgba(0, 113, 227, 0)',
              boxShadow: '0 0 0 0px rgba(0, 113, 227, 0)',
              borderRadius: '6px'
            }
          ],
          { duration: 1600, easing: 'ease-out' }
        );
        return;
      }
    }
  }

  if (sourceMessageId) {
    fallbackScroll(sourceMessageId);
  }
}
