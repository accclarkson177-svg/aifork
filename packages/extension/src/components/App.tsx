import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Download,
  FileImage,
  FileText,
  FolderOpen,
  FolderPlus,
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
  computeChildPosition,
  computeNewExcerptPosition,
  estimateCardDimensions,
  exportToObsidianCanvas,
  loadBoardSnapshot,
  loadCustomBoardList,
  makeId,
  parseObsidianCanvasJson,
  resolveCardCollisions,
  saveBoardSnapshot,
  saveCustomBoardList,
  type AnchorSide,
  type BoardMeta,
  type CanvasCard,
  type CanvasLink,
  type CardBoxDim
} from '../core/canvas-store';
import { exportBoardAsPdf, exportBoardAsPng } from '../core/export-media';
import {
  ensureHostStyles,
  hitTestHighlightClick,
  scrollToQuoteOrMessage,
  setHostSplitScreen,
  syncCanvasHighlights
} from '../core/highlighter';
import {
  selectionRangeToRichMarkdown,
  stripLeadingPlatformPrefix,
  stripMarkdownToPlain
} from '../core/rich-text';
import { type SelectionDraft, SelectionPopover } from './SelectionPopover';
import { WhiteboardStage } from './WhiteboardStage';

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

export const App: React.FC<AppProps> = ({ adapter }) => {
  const [splitOpen, setSplitOpen] = useState(false);
  const [panelWidthVw, setPanelWidthVw] = useState(48);

  const [chatConvId, setChatConvId] = useState<string>(
    () => adapter.getConversationId() || `${adapter.id}-default`
  );
  // Active board can be EITHER the current chat's board (`chat:<convId>`) OR a user-created local topic board (`custom:<id>`)
  const [activeBoardId, setActiveBoardId] = useState<string>(() => `chat:${chatConvId}`);
  const [boardMeta, setBoardMeta] = useState<BoardMeta>({
    id: `chat:${chatConvId}`,
    name: '当前对话专属画布',
    kind: 'chat',
    updatedAt: Date.now()
  });
  const [customBoards, setCustomBoards] = useState<BoardMeta[]>([]);
  const [boardLoaded, setBoardLoaded] = useState(false);

  const [cards, setCards] = useState<CanvasCard[]>([]);
  const [links, setLinks] = useState<CanvasLink[]>([]);
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [editingCardId, setEditingCardId] = useState<string | null>(null);

  const [selectionDraft, setSelectionDraft] = useState<SelectionDraft | null>(null);
  const [popoverExpanded, setPopoverExpanded] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);

  const cardsRef = useRef(cards);
  cardsRef.current = cards;

  const linksRef = useRef(links);
  linksRef.current = links;

  const popoverExpandedRef = useRef(popoverExpanded);
  popoverExpandedRef.current = popoverExpanded;

  const streamingTrackerRef = useRef<StreamingTracker | null>(null);
  const cardDimsRef = useRef<Record<string, CardBoxDim>>({});

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleDimsChange = useCallback((nextDims: Record<string, CardBoxDim>) => {
    cardDimsRef.current = nextDims;
  }, []);

  const handleResolveCollisions = useCallback(
    (anchorId: string | null, mode: 'expand' | 'general') => {
      setCards((prev) => resolveCardCollisions(prev, cardDimsRef.current, { anchorId, mode }));
    },
    []
  );

  const handleJumpToCardSource = useCallback(
    (card: CanvasCard) => {
      setActiveCardId(card.id);
      const messages = adapter.getMessages();
      scrollToQuoteOrMessage(messages, card.quote, card.sourceMessageId, (msgId) =>
        adapter.scrollToMessage(msgId)
      );
    },
    [adapter]
  );

  const handleImportCanvasFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseObsidianCanvasJson(String(reader.result || ''));
      if (!parsed) {
        window.alert('无法解析该 .canvas 文件，请确认格式正确。');
        return;
      }
      setCards(resolveCardCollisions(parsed.cards, {}, { mode: 'general' }));
      setLinks(parsed.links);
    };
    reader.readAsText(file);
  };
  useEffect(() => {
    loadCustomBoardList().then(setCustomBoards);
  }, []);

  // Load board snapshot whenever activeBoardId changes
  useEffect(() => {
    let cancelled = false;
    setBoardLoaded(false);

    const isCustom = activeBoardId.startsWith('custom:');
    const customMatch = customBoards.find((b) => b.id === activeBoardId);
    const defaultName = isCustom ? customMatch?.name || '本地主题画布' : '当前对话专属画布';

    loadBoardSnapshot(activeBoardId, defaultName, isCustom ? 'custom' : 'chat').then((snap) => {
      if (cancelled) return;
      setBoardMeta(snap.meta);
      setCards(resolveCardCollisions(snap.cards, {}, { mode: 'general' }));
      setLinks(snap.links);
      setActiveCardId(null);
      setEditingCardId(null);
      setBoardLoaded(true);
    });

    return () => {
      cancelled = true;
    };
  }, [activeBoardId, customBoards]);

  // Persist board snapshot automatically to chrome.storage.local + localStorage
  useEffect(() => {
    if (!boardLoaded) return;
    saveBoardSnapshot({
      meta: boardMeta,
      cards,
      links
    });
  }, [boardLoaded, boardMeta, cards, links]);

  // Follow ChatGPT URL conversation switches ONLY if user is currently on a per-chat board
  useEffect(() => {
    const timer = window.setInterval(() => {
      const nextConv = adapter.getConversationId() || `${adapter.id}-default`;
      if (nextConv !== chatConvId) {
        setChatConvId(nextConv);
        if (activeBoardId.startsWith('chat:')) {
          setActiveBoardId(`chat:${nextConv}`);
          streamingTrackerRef.current = null;
        }
      }
    }, 800);
    return () => window.clearInterval(timer);
  }, [adapter, chatConvId, activeBoardId]);

  // Sync split-screen CSS push on host ChatGPT page
  useEffect(() => {
    setHostSplitScreen(splitOpen, panelWidthVw);
    return () => {
      setHostSplitScreen(false, panelWidthVw);
    };
  }, [splitOpen, panelWidthVw]);

  // Sync wave highlights & streaming reply
  const syncDomAndStream = useCallback(() => {
    ensureHostStyles();
    const messages = adapter.getMessages();
    const streamingNow = adapter.isStreaming();
    setIsStreaming(streamingNow);

    syncCanvasHighlights(messages, cardsRef.current, activeCardId);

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
              ? { ...c, content: latestText, answerTurnId: newAssistant.id, status: 'streaming' }
              : c
          )
        );
      } else if (!streamingNow) {
        tracker.stableTicks += 1;
        if (tracker.stableTicks >= 6) {
          setCards((prev) =>
            prev.map((c) =>
              c.id === tracker.cardId
                ? { ...c, content: latestText, answerTurnId: newAssistant.id, status: 'done' }
                : c
            )
          );
          streamingTrackerRef.current = null;
        }
      }
    } else if (Date.now() - tracker.startedAt > 90000) {
      setCards((prev) =>
        prev.map((c) => (c.id === tracker.cardId ? { ...c, status: 'done' } : c))
      );
      streamingTrackerRef.current = null;
    }
  }, [adapter, activeCardId]);

  useEffect(() => {
    syncDomAndStream();

    let throttleTimer: number | null = null;
    const schedule = () => {
      if (throttleTimer !== null) return;
      throttleTimer = window.setTimeout(() => {
        throttleTimer = null;
        syncDomAndStream();
      }, 220);
    };

    const observer = new MutationObserver(schedule);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true
    });

    const interval = window.setInterval(syncDomAndStream, 650);
    return () => {
      observer.disconnect();
      window.clearInterval(interval);
      if (throttleTimer !== null) window.clearTimeout(throttleTimer);
    };
  }, [syncDomAndStream]);

  // Selection & highlight click listener on host ChatGPT page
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
      const anchorEl =
        sel.anchorNode instanceof HTMLElement ? sel.anchorNode : sel.anchorNode?.parentElement;
      if (anchorEl?.closest('aifork-shadow-ui')) {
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

      const richQuote = selectionRangeToRichMarkdown(range);

      setPopoverExpanded(false);
      setSelectionDraft({
        messageId: turn.id,
        quote: richQuote || text,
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

  // Pure MarginNote Excerpt ("摘录成卡" — clean independent card, ZERO bogus auto-wiring!)
  const handleExcerptToCanvas = useCallback((params: { messageId: string; quote: string }) => {
    const pos = computeNewExcerptPosition(cardsRef.current, cardDimsRef.current);
    const excerptCard: CanvasCard = {
      id: makeId('exc'),
      kind: 'excerpt',
      color: 'amber',
      title: '',
      content: '',
      quote: params.quote,
      sourceMessageId: params.messageId,
      status: 'done',
      position: pos
    };

    setCards((prev) =>
      resolveCardCollisions([...prev, excerptCard], cardDimsRef.current, {
        anchorId: excerptCard.id,
        mode: 'general'
      })
    );
    setActiveCardId(excerptCard.id);
    setSelectionDraft(null);
    setPopoverExpanded(false);
    setSplitOpen(true);
    window.getSelection()?.removeAllRanges();
  }, []);

  // Highlight Fork Ask ("划线追问")
  const handleCreateBranchFromSelection = useCallback(
    async (params: { messageId: string; quote: string; question: string }) => {
      const beforeMessages = adapter.getMessages();
      const baselineIds = new Set(
        beforeMessages.filter((m) => m.role === 'assistant').map((m) => m.id)
      );

      // Only link to an existing QA/Branch parent card for that turn (NEVER link to a random sibling excerpt!)
      let parentCard = cardsRef.current.find(
        (c) =>
          (c.kind === 'qa' || c.kind === 'branch') &&
          (c.sourceMessageId === params.messageId || c.answerTurnId === params.messageId)
      );

      const nextCards = [...cardsRef.current];
      const nextLinks = [...linksRef.current];

      if (!parentCard) {
        const idx = beforeMessages.findIndex((m) => m.id === params.messageId);
        if (idx !== -1) {
          const targetTurn = beforeMessages[idx];
          const pairedUser: MessageTurn | null =
            targetTurn.role === 'assistant' && idx > 0 && beforeMessages[idx - 1].role === 'user'
              ? beforeMessages[idx - 1]
              : null;
          parentCard = {
            id: makeId('qa'),
            kind: 'qa',
            color: 'sky',
            title: pairedUser
              ? stripLeadingPlatformPrefix(pairedUser.text).slice(0, 140)
              : '原对话节点',
            content: targetTurn.text,
            sourceMessageId: targetTurn.id,
            answerTurnId: targetTurn.id,
            status: 'done',
            position: computeNewExcerptPosition(nextCards, cardDimsRef.current)
          };
          nextCards.push(parentCard);
        }
      }

      const pos = computeChildPosition(parentCard, nextCards, cardDimsRef.current);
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

      nextCards.push(branchCard);
      if (parentCard) {
        nextLinks.push({
          id: makeId('lnk'),
          source: parentCard.id,
          sourceSide: 'right',
          target: branchCard.id,
          targetSide: 'left'
        });
      }

      streamingTrackerRef.current = {
        cardId: branchCard.id,
        baselineAssistantIds: baselineIds,
        baselineTurnCount: beforeMessages.length,
        lastText: '',
        stableTicks: 0,
        startedAt: Date.now()
      };

      setCards(
        resolveCardCollisions(nextCards, cardDimsRef.current, {
          anchorId: branchCard.id,
          mode: 'general'
        })
      );
      setLinks(nextLinks);
      setActiveCardId(branchCard.id);
      setSelectionDraft(null);
      setPopoverExpanded(false);
      setSplitOpen(true);
      window.getSelection()?.removeAllRanges();

      const cleanPrompt = buildCleanFollowUpPrompt(
        stripMarkdownToPlain(params.quote),
        params.question
      );
      await adapter.sendPrompt(cleanPrompt);
    },
    [adapter]
  );

  // Fork Ask from an existing card on the whiteboard
  const handleForkFromCard = useCallback(
    async (parentCard: CanvasCard, question: string) => {
      const beforeMessages = adapter.getMessages();
      const baselineIds = new Set(
        beforeMessages.filter((m) => m.role === 'assistant').map((m) => m.id)
      );

      const contextSnippet = stripMarkdownToPlain(
        parentCard.quote || parentCard.title || parentCard.content.slice(0, 100)
      );
      const pos = computeChildPosition(parentCard, cardsRef.current, cardDimsRef.current);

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

      setCards((prev) =>
        resolveCardCollisions([...prev, childCard], cardDimsRef.current, {
          anchorId: childCard.id,
          mode: 'general'
        })
      );
      setLinks((prev) => [
        ...prev,
        {
          id: makeId('lnk'),
          source: parentCard.id,
          sourceSide: 'right',
          target: childCard.id,
          targetSide: 'left'
        }
      ]);
      setActiveCardId(childCard.id);

      const cleanPrompt = buildCleanFollowUpPrompt(contextSnippet, question);
      await adapter.sendPrompt(cleanPrompt);
    },
    [adapter]
  );

  const handleImportAllTurns = useCallback(() => {
    const messages = adapter.getMessages();
    if (messages.length === 0) return;

    const nextCards = [...cardsRef.current];
    const nextLinks = [...linksRef.current];
    let prevMainCardId: string | null = null;
    let cursorY =
      nextCards.length === 0
        ? 60
        : nextCards.reduce((acc, c) => {
            const d = cardDimsRef.current[c.id] || estimateCardDimensions(c);
            return Math.max(acc, c.position.y + d.h);
          }, 0) + 36;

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
        (c) => c.kind === 'qa' && (c.sourceMessageId === turnKey || c.answerTurnId === turnKey)
      );
      if (existing) {
        prevMainCardId = existing.id;
      } else {
        const qaCard: CanvasCard = {
          id: makeId('qa'),
          kind: 'qa',
          color: 'sky',
          title: stripLeadingPlatformPrefix(cur.text).slice(0, 160),
          content: next ? next.text : '',
          sourceMessageId: turnKey,
          answerTurnId: next?.id,
          status: 'done',
          position: { x: 60, y: cursorY }
        };
        const est = estimateCardDimensions(qaCard);
        cursorY += est.h + 36;
        nextCards.push(qaCard);
        if (prevMainCardId) {
          nextLinks.push({
            id: makeId('lnk'),
            source: prevMainCardId,
            sourceSide: 'bottom',
            target: qaCard.id,
            targetSide: 'top',
            dashed: false
          });
        }
        prevMainCardId = qaCard.id;
      }

      i += next ? 2 : 1;
    }

    setCards(resolveCardCollisions(nextCards, cardDimsRef.current, { mode: 'general' }));
    setLinks(nextLinks);
  }, [adapter]);

  const handleAddNoteCard = useCallback(() => {
    const pos = computeNewExcerptPosition(cardsRef.current, cardDimsRef.current);
    const note: CanvasCard = {
      id: makeId('note'),
      kind: 'note',
      color: 'violet',
      title: '',
      content: '',
      status: 'done',
      position: pos
    };
    setCards((prev) =>
      resolveCardCollisions([...prev, note], cardDimsRef.current, {
        anchorId: note.id,
        mode: 'general'
      })
    );
    setActiveCardId(note.id);
    setEditingCardId(note.id);
  }, []);

  const handleCreateCustomBoard = async () => {
    const name = window.prompt('新建本地独立画布（可跨多个不同对话收集卡片）：', '我的知识整理白板');
    if (!name || !name.trim()) return;
    const newMeta: BoardMeta = {
      id: `custom:${makeId('brd')}`,
      name: name.trim(),
      kind: 'custom',
      updatedAt: Date.now()
    };
    const nextList = [newMeta, ...customBoards];
    setCustomBoards(nextList);
    await saveCustomBoardList(nextList);
    setActiveBoardId(newMeta.id);
  };

  const handleAddLink = useCallback(
    (source: string, sourceSide: AnchorSide, target: string, targetSide: AnchorSide) => {
      if (source === target) return;
      setLinks((prev) => {
        if (
          prev.some(
            (l) =>
              l.source === source &&
              l.target === target &&
              l.sourceSide === sourceSide &&
              l.targetSide === targetSide
          )
        ) {
          return prev;
        }
        return [
          ...prev,
          {
            id: makeId('lnk'),
            source,
            sourceSide,
            target,
            targetSide,
            dashed: true
          }
        ];
      });
    },
    []
  );

  const handleUpdateLink = useCallback((linkId: string, patch: Partial<CanvasLink>) => {
    setLinks((prev) => prev.map((l) => (l.id === linkId ? { ...l, ...patch } : l)));
  }, []);

  const handleDeleteLink = useCallback((linkId: string) => {
    setLinks((prev) => prev.filter((l) => l.id !== linkId));
  }, []);

  const handleMoveCard = useCallback((cardId: string, pos: { x: number; y: number }) => {
    setCards((prev) => prev.map((c) => (c.id === cardId ? { ...c, position: pos } : c)));
  }, []);

  const handleUpdateCard = useCallback((cardId: string, patch: Partial<CanvasCard>) => {
    setCards((prev) => prev.map((c) => (c.id === cardId ? { ...c, ...patch } : c)));
  }, []);

  const handleDeleteCard = useCallback((cardId: string) => {
    setCards((prev) => prev.filter((c) => c.id !== cardId));
    setLinks((prev) => prev.filter((l) => l.source !== cardId && l.target !== cardId));
    setEditingCardId((prev) => (prev === cardId ? null : prev));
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
    <div className="font-sans text-[#1d1d1f]">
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

      {!splitOpen && (
        <button
          type="button"
          onClick={() => setSplitOpen(true)}
          style={{ position: 'fixed', right: '20px', bottom: '88px', zIndex: 2147483640 }}
          className="group flex items-center gap-2 rounded-full border border-black/10 bg-white/95 px-4 py-2 text-xs font-semibold text-[#1d1d1f] shadow-[0_8px_28px_rgba(0,0,0,0.28)] ring-1 ring-white/80 backdrop-blur-2xl transition hover:bg-white"
          title="开启左右并排思维白板"
        >
          <GitBranch className="h-3.5 w-3.5 text-[#1d1d1f]" />
          <span>AIFork 白板</span>
          <span className="text-[10px] text-[#6e6e73]">v0.2.0</span>
          {cards.length > 0 && (
            <span className="rounded-full bg-[#1d1d1f] px-1.5 py-0.5 text-[10px] font-semibold text-white">
              {cards.length}
            </span>
          )}
        </button>
      )}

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
          className="flex flex-col border-l border-black/[0.08] bg-[#f5f5f7] text-[#1d1d1f] shadow-2xl"
        >
          {/* Draggable Split Divider */}
          <div
            onMouseDown={startResizeSplit}
            title="左右拖动调节分屏宽度"
            style={{ position: 'absolute', top: 0, bottom: 0, left: '-4px', width: '8px', zIndex: 50 }}
            className="cursor-col-resize transition hover:bg-black/15"
          />

          {/* Top Toolbar with Board Switcher */}
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.06] bg-white/95 px-3.5 py-2.5 backdrop-blur-xl">
            <div className="flex items-center gap-1.5">
              <select
                value={activeBoardId}
                onChange={(e) => setActiveBoardId(e.target.value)}
                className="max-w-[175px] cursor-pointer rounded-full border border-black/10 bg-[#f5f5f7] px-2.5 py-1 text-[11.5px] font-semibold text-[#1d1d1f] outline-none hover:bg-black/[0.06]"
                title="切换当前对话专属画布或本地跨对话独立画布"
              >
                <option value={`chat:${chatConvId}`}>📌 当前对话专属画布</option>
                {customBoards.map((b) => (
                  <option key={b.id} value={b.id}>
                    🗂 {b.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleCreateCustomBoard}
                className="rounded-full border border-black/[0.08] bg-white p-1.5 text-[#6e6e73] shadow-sm transition hover:bg-black/[0.04] hover:text-[#1d1d1f]"
                title="新建跨对话通用的本地独立画布"
              >
                <FolderPlus className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleImportAllTurns}
                className="flex items-center gap-1 rounded-full border border-black/[0.08] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1d1d1f] shadow-sm transition hover:bg-black/[0.04]"
                title="把左侧对话的所有问答轮次一键导入白板"
              >
                <Import className="h-3 w-3 text-[#6e6e73]" />
                <span>导入对话</span>
              </button>

              <button
                type="button"
                onClick={handleAddNoteCard}
                className="flex items-center gap-1 rounded-full border border-black/[0.08] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1d1d1f] shadow-sm transition hover:bg-black/[0.04]"
                title="新建空白便签卡片并立即进入编辑"
              >
                <StickyNote className="h-3 w-3 text-[#6e6e73]" />
                <span>+ 便签</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setLinks((prev) =>
                    prev.map((l) => (l.bends ? { ...l, bends: undefined } : l))
                  );
                  setCards((prev) => autoArrangeCards(prev, linksRef.current, cardDimsRef.current));
                }}
                className="flex items-center gap-1 rounded-full border border-black/[0.08] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1d1d1f] shadow-sm transition hover:bg-black/[0.04]"
                title="按当前连线关系自动整理树状排版"
              >
                <LayoutGrid className="h-3 w-3 text-[#6e6e73]" />
                <span>自动排版</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".canvas,.json"
                onChange={handleImportCanvasFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1 rounded-full border border-black/[0.08] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1d1d1f] shadow-sm transition hover:bg-black/[0.04]"
                title="打开保存在本地硬盘的 .canvas 画布文件"
              >
                <FolderOpen className="h-3 w-3 text-[#6e6e73]" />
                <span>打开</span>
              </button>

              {/* One-click Export Group in Top-Right Toolbar: PNG / PDF / .canvas */}
              <div className="flex items-center rounded-full border border-black/10 bg-[#f5f5f7] p-0.5 shadow-sm">
                <button
                  type="button"
                  onClick={() => exportBoardAsPng(cards, links, boardMeta.name)}
                  disabled={cards.length === 0}
                  className="flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-[#1d1d1f] transition hover:bg-white hover:shadow-sm disabled:opacity-35"
                  title="一键导出全画布高清 PNG 图片到本地"
                >
                  <FileImage className="h-3 w-3 text-[#0071e3]" />
                  <span>PNG</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportBoardAsPdf(cards, links, boardMeta.name)}
                  disabled={cards.length === 0}
                  className="flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-[#1d1d1f] transition hover:bg-white hover:shadow-sm disabled:opacity-35"
                  title="一键导出全画布单页高清 PDF 文档到本地"
                >
                  <FileText className="h-3 w-3 text-[#1d1d1f]" />
                  <span>PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportToObsidianCanvas(cards, links, boardMeta.name)}
                  disabled={cards.length === 0}
                  className="flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium text-[#6e6e73] transition hover:bg-white hover:text-[#1d1d1f] hover:shadow-sm disabled:opacity-35"
                  title="保存为本地 .canvas 源文件（Obsidian 兼容）"
                >
                  <Download className="h-3 w-3" />
                  <span>.canvas</span>
                </button>
              </div>

              {cards.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`确定清空「${boardMeta.name}」中的所有卡片吗？`)) {
                      setCards([]);
                      setLinks([]);
                      setActiveCardId(null);
                      setEditingCardId(null);
                    }
                  }}
                  className="rounded-full p-1.5 text-[#86868b] hover:bg-red-500/10 hover:text-red-600"
                  title="清空当前画布"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setSplitOpen(false)}
                className="rounded-full p-1.5 text-[#86868b] hover:bg-black/[0.06] hover:text-[#1d1d1f]"
                title="收起白板"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </header>

          {/* Native PointerCapture Infinite Whiteboard */}
          <div className="relative min-h-0 flex-1">
            <WhiteboardStage
              cards={cards}
              links={links}
              activeCardId={activeCardId}
              editingCardId={editingCardId}
              isStreamingGlobal={isStreaming}
              onSelectCard={setActiveCardId}
              onStartEditCard={setEditingCardId}
              onUpdateCard={handleUpdateCard}
              onMoveCard={handleMoveCard}
              onDeleteCard={handleDeleteCard}
              onAddLink={handleAddLink}
              onUpdateLink={handleUpdateLink}
              onDeleteLink={handleDeleteLink}
              onJumpToSource={handleJumpToCardSource}
              onForkAskCard={handleForkFromCard}
              onDimsChange={handleDimsChange}
              onResolveCollisions={handleResolveCollisions}
              emptyOverlay={
                cards.length === 0 ? (
                  <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center px-8 text-center">
                    <div
                      onPointerDown={(e) => e.stopPropagation()}
                      className="pointer-events-auto max-w-sm rounded-[24px] border border-black/[0.08] bg-white/95 p-6 shadow-[0_12px_36px_rgba(0,0,0,0.08)]"
                    >
                      <h3 className="mb-2 text-sm font-semibold text-[#1d1d1f]">
                        {boardMeta.name}
                      </h3>
                      <ul className="mb-4 space-y-1.5 text-left text-xs leading-relaxed text-[#6e6e73]">
                        <li>• 左屏划选句子点「摘录成卡」，生成干净的独立摘录卡片。</li>
                        <li>• <strong>左键拖圆点</strong>连线；<strong>左键点线</strong>删除；<strong>右键按住连线</strong>自由拉伸凹凸。</li>
                        <li>• <strong>左键拖空白网格</strong>平移画布；<strong>鼠标滚轮</strong>无级缩放。</li>
                      </ul>
                      <div className="flex justify-center gap-2">
                        <button
                          type="button"
                          onClick={handleAddNoteCard}
                          className="rounded-full border border-black/10 bg-[#f5f5f7] px-3.5 py-1.5 text-xs font-medium text-[#1d1d1f] hover:bg-black/[0.06]"
                        >
                          + 新建空白卡片
                        </button>
                        <button
                          type="button"
                          onClick={handleImportAllTurns}
                          className="rounded-full bg-[#1d1d1f] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#333336]"
                        >
                          导入左侧对话
                        </button>
                      </div>
                    </div>
                  </div>
                ) : null
              }
            />
          </div>

          {/* Clear Mouse Controls Legend & Storage Indicator */}
          <footer className="flex items-center justify-between border-t border-black/[0.06] bg-white/95 px-3.5 py-1.5 text-[11px] text-[#6e6e73]">
            <span>
              左键拖圆点连线 · 左键点线可删 · <strong className="font-medium text-[#1d1d1f]">右键按住连线自由拉伸凹凸</strong> · 左键拖空白平移
            </span>
            <span>
              {cards.length} 卡 / {links.length} 线 · 本地扩展独立保存 (v0.2.0)
            </span>
          </footer>
        </aside>
      )}
    </div>
  );
};
