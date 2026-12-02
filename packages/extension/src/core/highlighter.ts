import type { MessageTurn } from '../adapters/types';
import type { BranchThread, ConversationGraph } from './tree';

interface ActiveRangeEntry {
  branchId: string;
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
      background-color: rgba(16, 185, 129, 0.22);
      text-decoration: underline wavy #10b981 1.5px;
      text-underline-offset: 4px;
    }
    ::highlight(aifork-active-quote) {
      background-color: rgba(245, 158, 11, 0.30);
      text-decoration: underline solid #f59e0b 2px;
      text-underline-offset: 4px;
    }
    [data-aifork-collapsed="assistant"] {
      display: none !important;
    }
    [data-aifork-collapsed="user"] > * {
      display: none !important;
    }
    [data-aifork-collapsed="user"] > .aifork-branch-pill-bar {
      display: flex !important;
    }
    .aifork-branch-pill-bar {
      max-width: 48rem;
      margin: 6px auto;
      padding: 6px 14px;
      border-radius: 9999px;
      border: 1px dashed rgba(16, 185, 129, 0.45);
      background: rgba(16, 185, 129, 0.08);
      color: #10b981;
      font-size: 12.5px;
      line-height: 1.4;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      cursor: pointer;
      user-select: none;
      transition: background 0.15s ease, border-color 0.15s ease;
    }
    .aifork-branch-pill-bar:hover {
      background: rgba(16, 185, 129, 0.16);
      border-color: rgba(16, 185, 129, 0.8);
    }
    .aifork-branch-pill-text {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .aifork-branch-pill-cta {
      flex-shrink: 0;
      font-weight: 600;
      font-size: 11.5px;
      opacity: 0.9;
    }
  `;
  document.head.appendChild(style);
}

function findTextRangeInElement(root: HTMLElement, targetQuote: string): Range | null {
  const cleanTarget = targetQuote.replace(/…$/, '').trim();
  if (!cleanTarget || cleanTarget.length < 2) return null;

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

  // Try exact match first, then whitespace-normalized prefix match
  let matchStart = fullText.indexOf(cleanTarget);
  let matchLen = cleanTarget.length;

  if (matchStart === -1) {
    const shortSnippet = cleanTarget.slice(0, Math.min(28, cleanTarget.length));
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

export function syncQuoteHighlights(
  messages: MessageTurn[],
  threads: BranchThread[],
  activeBranchId: string | null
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

  for (const thread of threads) {
    const msg = messageMap.get(thread.rootMessageId);
    if (!msg) continue;

    const range = findTextRangeInElement(msg.element, thread.quote);
    if (!range) continue;

    nextActive.push({ branchId: thread.branchId, range });
    if (thread.branchId === activeBranchId) {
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
        return entry.branchId;
      }
    }
  }
  return null;
}

export function syncBranchTurnFolding(
  graph: ConversationGraph,
  collapseInMain: boolean,
  onOpenBranch: (branchId: string) => void
): void {
  const branchContainerSet = new Set<HTMLElement>();

  for (const node of graph.nodes) {
    if (node.kind !== 'branch' || !node.branchMeta) continue;
    const { branchId, quote } = node.branchMeta;

    const userContainer = node.userTurn.turnContainer;
    branchContainerSet.add(userContainer);

    if (collapseInMain) {
      userContainer.setAttribute('data-aifork-collapsed', 'user');
      let pill = userContainer.querySelector<HTMLElement>('.aifork-branch-pill-bar');
      if (!pill) {
        pill = document.createElement('div');
        pill.className = 'aifork-branch-pill-bar';
        userContainer.appendChild(pill);
      }
      pill.onclick = (e) => {
        e.stopPropagation();
        onOpenBranch(branchId);
      };
      const shortQuote = quote.length > 24 ? `${quote.slice(0, 24)}…` : quote;
      const shortQ = node.question.length > 36 ? `${node.question.slice(0, 36)}…` : node.question;
      pill.innerHTML = `<span class="aifork-branch-pill-text">🌿 支线追问「${escapeHtml(shortQuote)}」：${escapeHtml(shortQ)}</span><span class="aifork-branch-pill-cta">在侧栏查看 →</span>`;

      if (node.assistantTurn && node.assistantTurn.turnContainer !== userContainer) {
        branchContainerSet.add(node.assistantTurn.turnContainer);
        node.assistantTurn.turnContainer.setAttribute('data-aifork-collapsed', 'assistant');
      }
    } else {
      userContainer.removeAttribute('data-aifork-collapsed');
      const pill = userContainer.querySelector('.aifork-branch-pill-bar');
      if (pill) pill.remove();
      if (node.assistantTurn) {
        node.assistantTurn.turnContainer.removeAttribute('data-aifork-collapsed');
      }
    }
  }

  // Clean up any stale attributes on non-branch containers
  document.querySelectorAll<HTMLElement>('[data-aifork-collapsed]').forEach((el) => {
    if (!branchContainerSet.has(el)) {
      el.removeAttribute('data-aifork-collapsed');
      el.querySelector('.aifork-branch-pill-bar')?.remove();
    }
  });
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
