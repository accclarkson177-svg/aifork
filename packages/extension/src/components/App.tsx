import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  Background,
  ConnectionMode,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  type Connection,
  type Edge,
  type EdgeChange,
  type Node,
  type NodeChange
} from '@xyflow/react';
import {
  Download,
  GitBranch,
  Import,
  LayoutGrid,
  StickyNote,
  Trash2,
  X
} from 'lucide-react';
import type { MessageTurn, SiteAdapter } from '../adapters/types';
import {
  autoArrangeCards,
  buildCleanFollowUpPrompt,
  computeNextChildPosition,
  exportToObsidianCanvas,
  loadCanvasState,
  makeId,
  saveCanvasState,
  type CanvasCard
} from '../core/canvas-store';
import {
  ensureHostStyles,
  hitTestHighlightClick,
  setHostSplitScreen,
  syncCanvasHighlights
} from '../core/highlighter';
import { CanvasCardNode, type CanvasCardNodeData } from './CanvasCardNode';
import { type SelectionDraft, SelectionPopover } from './SelectionPopover';

interface AppProps {
  adapter: SiteAdapter;
}

interface StreamingTracker {
  cardId: string;
  baselineAssistantIds: Set<string>;
  baselineTurnCount: number;
  lastText: string;
  stableTicks: number;
  startedAt: number;
}

const nodeTypes = {
  canvasCard: CanvasCardNode
};

function makeStyledEdge(source: string, target: string, isBranch = true): Edge {
  return {
    id: `e_${source}_${target}_${Math.random().toString(36).slice(2, 6)}`,
    source,
    target,
    sourceHandle: 'right',
    targetHandle: 'left',
    style: {
      stroke: isBranch ? '#10b981' : '#64748b',
      strokeWidth: isBranch ? 2.2 : 1.6,
      strokeDasharray: isBranch ? undefined : '5 4'
    },
    markerEnd: {
      type: MarkerType.ArrowClosed,
      color: isBranch ? '#10b981' : '#64748b'
    }
  };
}

export const App: React.FC<AppProps> = ({ adapter }) => {
  const [splitOpen, setSplitOpen] = useState(false);
  const [panelWidthVw, setPanelWidthVw] = useState(48);
  const [convId, setConvId] = useState<string>(() => adapter.getConversationId() || 'default');

  const [cards, setCards] = useState<CanvasCard[]>(() => loadCanvasState(convId).cards);
  const [edges, setEdges] = useState<Edge[]>(() => loadCanvasState(convId).edges);
  const [activeCardId, setActiveCardId] = useState<string | null>(null);

  const [selectionDraft, setSelectionDraft] = useState<SelectionDraft | null>(null);
  const [popoverExpanded, setPopoverExpanded] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);

  const cardsRef = useRef(cards);
  cardsRef.current = cards;

  const edgesRef = useRef(edges);
  edgesRef.current = edges;

  const popoverExpandedRef = useRef(popoverExpanded);
  popoverExpandedRef.current = popoverExpanded;

  const streamingTrackerRef = useRef<StreamingTracker | null>(null);

  // Sync split-screen CSS push on host ChatGPT page
  useEffect(() => {
    setHostSplitScreen(splitOpen, panelWidthVw);
    return () => {
      setHostSplitScreen(false, panelWidthVw);
    };
  }, [splitOpen, panelWidthVw]);

  // Reload canvas state if user navigates to another ChatGPT conversation URL
  useEffect(() => {
    const timer = window.setInterval(() => {
      const currentId = adapter.getConversationId() || 'default';
      if (currentId !== convId) {
        setConvId(currentId);
        const loaded = loadCanvasState(currentId);
        setCards(loaded.cards);
        setEdges(loaded.edges);
        setActiveCardId(null);
        streamingTrackerRef.current = null;
      }
    }, 800);
    return () => window.clearInterval(timer);
  }, [adapter, convId]);

  // Persist canvas state whenever cards or edges change
  useEffect(() => {
    saveCanvasState(convId, { cards, edges });
  }, [convId, cards, edges]);

  // Sync wave highlights in left-side ChatGPT text
  const syncDomAndStream = useCallback(() => {
    ensureHostStyles();
    const messages = adapter.getMessages();
    const streamingNow = adapter.isStreaming();
    setIsStreaming(streamingNow);

    syncCanvasHighlights(messages, cardsRef.current, activeCardId);

    // Live stream sync for an active forked branch card
    const tracker = streamingTrackerRef.current;
    if (!tracker) return;

    const assistantTurns = messages.filter((m) => m.role === 'assistant');
    const newAssistant =
      assistantTurns.find((m) => !tracker.baselineAssistantIds.has(m.id)) ||
      (messages.length > tracker.baselineTurnCount
        ? assistantTurns[assistantTurns.length - 1]
        : undefined);

    if (newAssistant && newAssistant.text) {
      const latestText = newAssistant.text;
      if (latestText !== tracker.lastText) {
        tracker.lastText = latestText;
        tracker.stableTicks = 0;
        setCards((prev) =>
          prev.map((c) =>
            c.id === tracker.cardId
              ? {
                  ...c,
                  content: latestText,
                  answerTurnId: newAssistant.id,
                  status: 'streaming'
                }
              : c
          )
        );
      } else if (!streamingNow) {
        tracker.stableTicks += 1;
        if (tracker.stableTicks >= 3) {
          setCards((prev) =>
            prev.map((c) =>
              c.id === tracker.cardId
                ? {
                    ...c,
                    content: latestText,
                    answerTurnId: newAssistant.id,
                    status: 'done'
                  }
                : c
            )
          );
          streamingTrackerRef.current = null;
        }
      }
    } else if (Date.now() - tracker.startedAt > 90000) {
      // Safety timeout after 90s
      setCards((prev) =>
        prev.map((c) => (c.id === tracker.cardId ? { ...c, status: 'done' } : c))
      );
      streamingTrackerRef.current = null;
    }
  }, [adapter, activeCardId]);

  useEffect(() => {
    syncDomAndStream();

    let rafId: number | null = null;
    const schedule = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        syncDomAndStream();
      });
    };

    const observer = new MutationObserver(schedule);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true
    });

    const interval = window.setInterval(syncDomAndStream, 400);
    return () => {
      observer.disconnect();
      window.clearInterval(interval);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [syncDomAndStream]);

  // Selection & highlight click listener on host page
  useEffect(() => {
    const evaluateSelection = () => {
      if (popoverExpandedRef.current) return;

      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
        setSelectionDraft(null);
        return;
      }

      const text = sel.toString().trim();
      if (text.length < 1 || text.length > 1000) {
        setSelectionDraft(null);
        return;
      }

      const range = sel.getRangeAt(0);
      const composedCheck =
        sel.anchorNode instanceof HTMLElement ? sel.anchorNode : sel.anchorNode?.parentElement;
      if (composedCheck?.closest('aifork-shadow-ui')) {
        return;
      }

      const turn =
        adapter.findMessageFromNode(sel.anchorNode) ||
        adapter.findMessageFromNode(sel.focusNode) ||
        adapter.findMessageFromNode(range.commonAncestorContainer);

      if (!turn) {
        setSelectionDraft(null);
        return;
      }

      const rect = range.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        setSelectionDraft(null);
        return;
      }

      setPopoverExpanded(false);
      setSelectionDraft({
        messageId: turn.id,
        quote: text,
        rect: {
          top: rect.top,
          left: rect.left,
          bottom: rect.bottom,
          width: rect.width
        }
      });
    };

    let debounceTimer: number | null = null;
    const scheduleCheck = () => {
      if (debounceTimer !== null) window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(() => {
        debounceTimer = null;
        evaluateSelection();
      }, 90);
    };

    const handleDocClick = (e: MouseEvent) => {
      const composed = e.composedPath();
      if (composed.some((n) => n instanceof HTMLElement && n.tagName === 'AIFORK-SHADOW-UI')) {
        return;
      }

      if (popoverExpandedRef.current) {
        setPopoverExpanded(false);
        setSelectionDraft(null);
      }

      const sel = window.getSelection();
      if (sel && !sel.isCollapsed) return;

      const hitCardId = hitTestHighlightClick(e.clientX, e.clientY);
      if (hitCardId) {
        setActiveCardId(hitCardId);
        setSplitOpen(true);
      }
    };

    document.addEventListener('selectionchange', scheduleCheck);
    document.addEventListener('mouseup', scheduleCheck, true);
    document.addEventListener('keyup', scheduleCheck, true);
    document.addEventListener('click', handleDocClick, true);
    return () => {
      if (debounceTimer !== null) window.clearTimeout(debounceTimer);
      document.removeEventListener('selectionchange', scheduleCheck);
      document.removeEventListener('mouseup', scheduleCheck, true);
      document.removeEventListener('keyup', scheduleCheck, true);
      document.removeEventListener('click', handleDocClick, true);
    };
  }, [adapter]);

  // Helper: Find or auto-create a parent QA card on canvas for a given messageId so every fork visibly branches!
  const ensureParentCardForMessage = useCallback(
    (
      messageId: string,
      currentCards: CanvasCard[],
      currentEdges: Edge[]
    ): { parentCard: CanvasCard | undefined; nextCards: CanvasCard[]; nextEdges: Edge[] } => {
      const existing = currentCards.find(
        (c) => c.sourceMessageId === messageId || c.answerTurnId === messageId
      );
      if (existing) {
        return { parentCard: existing, nextCards: currentCards, nextEdges: currentEdges };
      }

      const messages = adapter.getMessages();
      const idx = messages.findIndex((m) => m.id === messageId);
      if (idx === -1) {
        return { parentCard: undefined, nextCards: currentCards, nextEdges: currentEdges };
      }

      const targetTurn = messages[idx];
      const pairedUser: MessageTurn | null =
        targetTurn.role === 'assistant' && idx > 0 && messages[idx - 1].role === 'user'
          ? messages[idx - 1]
          : targetTurn.role === 'user'
            ? targetTurn
            : null;
      const pairedAssistant: MessageTurn | null =
        targetTurn.role === 'assistant'
          ? targetTurn
          : idx + 1 < messages.length && messages[idx + 1].role === 'assistant'
            ? messages[idx + 1]
            : null;

      const maxY = currentCards.reduce((acc, c) => Math.max(acc, c.position.y), -140);
      const rootCard: CanvasCard = {
        id: makeId('qa'),
        kind: 'qa',
        color: 'sky',
        title: pairedUser
          ? pairedUser.text.slice(0, 90)
          : `原对话片段`,
        content: pairedAssistant ? pairedAssistant.text : targetTurn.text,
        sourceMessageId: targetTurn.id,
        answerTurnId: pairedAssistant?.id,
        status: 'done',
        position: { x: 40, y: maxY + 190 }
      };

      return {
        parentCard: rootCard,
        nextCards: [...currentCards, rootCard],
        nextEdges: currentEdges
      };
    },
    [adapter]
  );

  // Action 1: Pure MarginNote Excerpt ("摘录成卡" — no message sent!)
  const handleExcerptToCanvas = useCallback(
    (params: { messageId: string; quote: string }) => {
      const { parentCard, nextCards, nextEdges } = ensureParentCardForMessage(
        params.messageId,
        cardsRef.current,
        edgesRef.current
      );

      const pos = computeNextChildPosition(parentCard, nextCards);
      const excerptCard: CanvasCard = {
        id: makeId('exc'),
        kind: 'excerpt',
        color: 'amber',
        title: '重点摘录（双击可写批注）',
        content: '',
        quote: params.quote,
        sourceMessageId: params.messageId,
        status: 'done',
        position: pos
      };

      const finalCards = [...nextCards, excerptCard];
      const finalEdges = parentCard
        ? [...nextEdges, makeStyledEdge(parentCard.id, excerptCard.id, true)]
        : nextEdges;

      setCards(finalCards);
      setEdges(finalEdges);
      setActiveCardId(excerptCard.id);
      setSelectionDraft(null);
      setPopoverExpanded(false);
      setSplitOpen(true);
      window.getSelection()?.removeAllRanges();
    },
    [ensureParentCardForMessage]
  );

  // Action 2: Highlight Fork Ask ("划线追问" — clean natural prompt + sprouted streaming child card!)
  const handleCreateBranchFromSelection = useCallback(
    async (params: { messageId: string; quote: string; question: string }) => {
      const beforeMessages = adapter.getMessages();
      const baselineIds = new Set(
        beforeMessages.filter((m) => m.role === 'assistant').map((m) => m.id)
      );

      const { parentCard, nextCards, nextEdges } = ensureParentCardForMessage(
        params.messageId,
        cardsRef.current,
        edgesRef.current
      );

      const pos = computeNextChildPosition(parentCard, nextCards);
      const branchCard: CanvasCard = {
        id: makeId('br'),
        kind: 'branch',
        color: 'emerald',
        title: params.question,
        content: '',
        quote: params.quote,
        sourceMessageId: params.messageId,
        status: 'streaming',
        position: pos
      };

      streamingTrackerRef.current = {
        cardId: branchCard.id,
        baselineAssistantIds: baselineIds,
        baselineTurnCount: beforeMessages.length,
        lastText: '',
        stableTicks: 0,
        startedAt: Date.now()
      };

      setCards([...nextCards, branchCard]);
      if (parentCard) {
        setEdges([...nextEdges, makeStyledEdge(parentCard.id, branchCard.id, true)]);
      }
      setActiveCardId(branchCard.id);
      setSelectionDraft(null);
      setPopoverExpanded(false);
      setSplitOpen(true);
      window.getSelection()?.removeAllRanges();

      const cleanPrompt = buildCleanFollowUpPrompt(params.quote, params.question);
      await adapter.sendPrompt(cleanPrompt);
    },
    [adapter, ensureParentCardForMessage]
  );

  // Action 3: Fork Ask directly from ANY existing card on the Canvas!
  const handleForkFromCard = useCallback(
    async (parentCard: CanvasCard, question: string) => {
      const beforeMessages = adapter.getMessages();
      const baselineIds = new Set(
        beforeMessages.filter((m) => m.role === 'assistant').map((m) => m.id)
      );

      const contextSnippet =
        parentCard.quote || parentCard.title || parentCard.content.slice(0, 100);
      const pos = computeNextChildPosition(parentCard, cardsRef.current);

      const childCard: CanvasCard = {
        id: makeId('br'),
        kind: 'branch',
        color: 'emerald',
        title: question,
        content: '',
        sourceMessageId: parentCard.answerTurnId || parentCard.sourceMessageId,
        status: 'streaming',
        position: pos
      };

      streamingTrackerRef.current = {
        cardId: childCard.id,
        baselineAssistantIds: baselineIds,
        baselineTurnCount: beforeMessages.length,
        lastText: '',
        stableTicks: 0,
        startedAt: Date.now()
      };

      setCards((prev) => [...prev, childCard]);
      setEdges((prev) => [...prev, makeStyledEdge(parentCard.id, childCard.id, true)]);
      setActiveCardId(childCard.id);

      const cleanPrompt = buildCleanFollowUpPrompt(contextSnippet, question);
      await adapter.sendPrompt(cleanPrompt);
    },
    [adapter]
  );

  // Action 4: Import all Q&A turns from left ChatGPT conversation onto Canvas
  const handleImportAllTurns = useCallback(() => {
    const messages = adapter.getMessages();
    if (messages.length === 0) return;

    const nextCards = [...cardsRef.current];
    const nextEdges = [...edgesRef.current];
    let prevMainCardId: string | null = null;
    let cursorY = nextCards.reduce((acc, c) => Math.max(acc, c.position.y), -160) + 190;

    let i = 0;
    while (i < messages.length) {
      const cur = messages[i];
      if (cur.role !== 'user') {
        i++;
        continue;
      }
      const next =
        i + 1 < messages.length && messages[i + 1].role === 'assistant' ? messages[i + 1] : null;
      const turnKey = next ? next.id : cur.id;

      const existing = nextCards.find(
        (c) => c.sourceMessageId === turnKey || c.answerTurnId === turnKey
      );
      if (existing) {
        prevMainCardId = existing.id;
      } else {
        const qaCard: CanvasCard = {
          id: makeId('qa'),
          kind: 'qa',
          color: 'sky',
          title: cur.text.slice(0, 100),
          content: next ? next.text : '',
          sourceMessageId: turnKey,
          answerTurnId: next?.id,
          status: 'done',
          position: { x: 40, y: cursorY }
        };
        cursorY += 200;
        nextCards.push(qaCard);
        if (prevMainCardId) {
          nextEdges.push(makeStyledEdge(prevMainCardId, qaCard.id, false));
        }
        prevMainCardId = qaCard.id;
      }

      i += next ? 2 : 1;
    }

    setCards(nextCards);
    setEdges(nextEdges);
  }, [adapter]);

  // Action 5: Add custom Obsidian-style Note Card
  const handleAddNoteCard = useCallback(() => {
    const maxY = cardsRef.current.reduce((acc, c) => Math.max(acc, c.position.y), -80);
    const note: CanvasCard = {
      id: makeId('note'),
      kind: 'note',
      color: 'violet',
      title: '思考便签（双击编辑）',
      content: '在这里写下你的推导总结或疑问…',
      status: 'done',
      position: { x: 200, y: maxY + 150 }
    };
    setCards((prev) => [...prev, note]);
    setActiveCardId(note.id);
  }, []);

  const handleUpdateCard = useCallback((cardId: string, patch: Partial<CanvasCard>) => {
    setCards((prev) => prev.map((c) => (c.id === cardId ? { ...c, ...patch } : c)));
  }, []);

  const handleDeleteCard = useCallback((cardId: string) => {
    setCards((prev) => prev.filter((c) => c.id !== cardId));
    setEdges((prev) => prev.filter((e) => e.source !== cardId && e.target !== cardId));
  }, []);

  // React Flow controlled handlers for smooth dragging & manual wire connecting
  const flowNodes: Node<CanvasCardNodeData>[] = useMemo(
    () =>
      cards.map((card) => ({
        id: card.id,
        type: 'canvasCard',
        position: card.position,
        data: {
          card,
          isActive: card.id === activeCardId,
          isStreamingGlobal: isStreaming,
          onSelect: setActiveCardId,
          onUpdate: handleUpdateCard,
          onDelete: handleDeleteCard,
          onJumpToSource: (msgId) => adapter.scrollToMessage(msgId),
          onForkAsk: handleForkFromCard
        }
      })),
    [
      cards,
      activeCardId,
      isStreaming,
      handleUpdateCard,
      handleDeleteCard,
      adapter,
      handleForkFromCard
    ]
  );

  const handleNodesChange = useCallback((changes: NodeChange<Node<CanvasCardNodeData>>[]) => {
    setCards((prevCards) => {
      const dummyNodes: Node<CanvasCardNodeData>[] = prevCards.map((c) => ({
        id: c.id,
        type: 'canvasCard',
        position: c.position,
        data: {} as CanvasCardNodeData
      }));
      const updated = applyNodeChanges(changes, dummyNodes);
      const posMap = new Map(updated.map((n) => [n.id, n.position]));
      const survivingIds = new Set(updated.map((n) => n.id));
      return prevCards
        .filter((c) => survivingIds.has(c.id))
        .map((c) => ({
          ...c,
          position: posMap.get(c.id) || c.position
        }));
    });
  }, []);

  const handleEdgesChange = useCallback((changes: EdgeChange[]) => {
    setEdges((nds) => applyEdgeChanges(changes, nds));
  }, []);

  const handleConnect = useCallback((connection: Connection) => {
    if (!connection.source || !connection.target) return;
    setEdges((eds) =>
      addEdge(
        {
          ...connection,
          style: { stroke: '#10b981', strokeWidth: 2.2 },
          markerEnd: { type: MarkerType.ArrowClosed, color: '#10b981' }
        },
        eds
      )
    );
  }, []);

  // Drag-to-resize split divider
  const startResizeSplit = (e: React.MouseEvent) => {
    e.preventDefault();
    const onMove = (moveEvt: MouseEvent) => {
      const rightPx = window.innerWidth - moveEvt.clientX;
      const vw = Math.min(68, Math.max(28, Math.round((rightPx / window.innerWidth) * 100)));
      setPanelWidthVw(vw);
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <div className="font-sans text-slate-100">
      {/* Floating Selection Toolbar (Excerpt + Highlight Ask) */}
      <SelectionPopover
        draft={selectionDraft}
        expanded={popoverExpanded}
        onExpandChange={setPopoverExpanded}
        isStreaming={isStreaming}
        onClose={() => {
          setPopoverExpanded(false);
          setSelectionDraft(null);
        }}
        onExcerptToCanvas={handleExcerptToCanvas}
        onSubmitNewBranch={handleCreateBranchFromSelection}
      />

      {/* Bottom-Right Launcher Pill when Split Screen is closed */}
      {!splitOpen && (
        <button
          type="button"
          onClick={() => setSplitOpen(true)}
          style={{ position: 'fixed', right: '20px', bottom: '88px', zIndex: 2147483640 }}
          className="group flex items-center gap-2 rounded-full border border-emerald-500/45 bg-slate-900/95 px-4 py-2 text-xs font-semibold text-slate-100 shadow-2xl backdrop-blur-md transition hover:border-emerald-400 hover:bg-slate-800"
          title="开启 MarginNote 式左右并排导图白板"
        >
          <GitBranch className="h-4 w-4 text-emerald-400 transition group-hover:rotate-12" />
          <span>AIFork 分屏白板</span>
          <span className="text-[10px] text-emerald-400/80">v0.2.1</span>
          {cards.length > 0 && (
            <span className="rounded-full bg-emerald-500 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
              {cards.length}
            </span>
          )}
        </button>
      )}

      {/* MarginNote True Split-Screen Right Workspace */}
      {splitOpen && (
        <aside
          style={{
            position: 'fixed',
            top: 0,
            right: 0,
            bottom: 0,
            width: `${panelWidthVw}vw`,
            zIndex: 2147483642
          }}
          className="flex flex-col border-l border-slate-800 bg-slate-950 shadow-2xl"
        >
          {/* Draggable Split Divider Handle on Left Edge */}
          <div
            onMouseDown={startResizeSplit}
            title="左右拖动调节分屏宽度"
            style={{ position: 'absolute', top: 0, bottom: 0, left: '-4px', width: '8px', zIndex: 30 }}
            className="cursor-col-resize transition hover:bg-emerald-500/50"
          />

          {/* Top Canvas Toolbar */}
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/95 px-3 py-2">
            <div className="flex items-center gap-2">
              <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-400">
                <GitBranch className="h-3.5 w-3.5" />
              </div>
              <span className="text-xs font-bold text-slate-100">AIFork 导图白板</span>
              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-emerald-400">
                v0.2.1
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleImportAllTurns}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:border-sky-400/60 hover:text-sky-300"
                title="把左侧对话的所有问答轮次一键导入白板"
              >
                <Import className="h-3 w-3" />
                <span>导入对话</span>
              </button>

              <button
                type="button"
                onClick={handleAddNoteCard}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:border-violet-400/60 hover:text-violet-300"
                title="新建一张空白思考便签卡片"
              >
                <StickyNote className="h-3 w-3" />
                <span>+ 便签</span>
              </button>

              <button
                type="button"
                onClick={() => setCards((prev) => autoArrangeCards(prev, edgesRef.current))}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:border-emerald-400/60 hover:text-emerald-300"
                title="一键整理成树状思维导图排版"
              >
                <LayoutGrid className="h-3 w-3" />
                <span>自动排版</span>
              </button>

              <button
                type="button"
                onClick={() => exportToObsidianCanvas(cards, edges, convId)}
                disabled={cards.length === 0}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:border-amber-400/60 hover:text-amber-300 disabled:opacity-40"
                title="导出为 Obsidian 原生支持的 .canvas 白板文件"
              >
                <Download className="h-3 w-3" />
                <span>.canvas</span>
              </button>

              {cards.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('确定清空当前对话的白板卡片吗？（左侧聊天记录不受影响）')) {
                      setCards([]);
                      setEdges([]);
                      setActiveCardId(null);
                    }
                  }}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-950/60 hover:text-rose-400"
                  title="清空当前白板"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setSplitOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                title="关闭分屏（恢复 ChatGPT 全屏）"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </header>

          {/* Main Infinite Canvas Area */}
          <div className="relative min-h-0 flex-1">
            {cards.length === 0 ? (
              <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center px-8 text-center">
                <div className="pointer-events-auto max-w-sm rounded-2xl border border-slate-800 bg-slate-900/85 p-6 shadow-xl backdrop-blur">
                  <h3 className="mb-2 text-sm font-bold text-emerald-400">
                    🌿 MarginNote + Obsidian 分屏导图白板
                  </h3>
                  <ul className="mb-4 space-y-1.5 text-left text-xs leading-relaxed text-slate-300">
                    <li>
                      1. <strong>左屏划词</strong>：选中任意句子 → 点「📌 摘录成卡」或「🌿 划线追问」自动分叉连线！
                    </li>
                    <li>
                      2. <strong>一键导入</strong>：点击上方「导入对话」把整场问答生成卡片链。
                    </li>
                    <li>
                      3. <strong>自由拼图</strong>：随意拖拽卡片位置、从卡片边缘圆点拉线连接、双击卡片写笔记！
                    </li>
                  </ul>
                  <button
                    type="button"
                    onClick={handleImportAllTurns}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                  >
                    <Import className="h-3.5 w-3.5" />
                    <span>立即导入左侧现有对话</span>
                  </button>
                </div>
              </div>
            ) : null}

            <ReactFlow
              nodes={flowNodes}
              edges={edges}
              nodeTypes={nodeTypes}
              connectionMode={ConnectionMode.Loose}
              onNodesChange={handleNodesChange}
              onEdgesChange={handleEdgesChange}
              onConnect={handleConnect}
              onEdgeDoubleClick={(_, edge) =>
                setEdges((eds) => eds.filter((e) => e.id !== edge.id))
              }
              fitView={cards.length > 0 && cards.length <= 3}
              fitViewOptions={{ padding: 0.25 }}
              minZoom={0.2}
              maxZoom={1.8}
              deleteKeyCode={['Backspace', 'Delete']}
              proOptions={{ hideAttribution: true }}
            >
              <Background color="#1e293b" gap={20} />
              <MiniMap
                pannable
                zoomable
                nodeColor={(n) => {
                  const c = (n.data as CanvasCardNodeData | undefined)?.card?.color;
                  if (c === 'sky') return '#38bdf8';
                  if (c === 'amber') return '#fbbf24';
                  if (c === 'violet') return '#a78bfa';
                  return '#34d399';
                }}
                className="!rounded-xl !border !border-slate-800 !bg-slate-900/90"
              />
              <Controls className="!border-slate-700 !bg-slate-900 !fill-slate-200 [&>button]:!border-slate-700 [&>button]:!bg-slate-900 [&>button:hover]:!bg-slate-800" />
            </ReactFlow>
          </div>

          {/* Bottom Helper Status Bar */}
          <footer className="flex items-center justify-between border-t border-slate-800/90 bg-slate-900/80 px-3.5 py-1.5 text-[11px] text-slate-400">
            <span>💡 拖中线调分屏宽度 · 拖卡片圆点自由连线 · 双击连线可删除</span>
            <span>共 {cards.length} 张卡片 · 自动本地保存</span>
          </footer>
        </aside>
      )}
    </div>
  );
};
