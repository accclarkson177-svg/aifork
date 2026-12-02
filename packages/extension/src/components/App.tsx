import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  GitBranch,
  Maximize2,
  MessageSquareText,
  Minimize2,
  Network,
  X
} from 'lucide-react';
import type { SiteAdapter } from '../adapters/types';
import {
  ensureHostStyles,
  hitTestHighlightClick,
  syncBranchTurnFolding,
  syncQuoteHighlights
} from '../core/highlighter';
import { buildBranchPrompt, generateBranchId } from '../core/protocol';
import { buildConversationGraph, type BranchThread, type ConversationGraph } from '../core/tree';
import { MindmapView } from './MindmapView';
import { type SelectionDraft, SelectionPopover } from './SelectionPopover';
import { type PendingBranchSubmission, ThreadView } from './ThreadView';

interface AppProps {
  adapter: SiteAdapter;
}

const EMPTY_GRAPH: ConversationGraph = {
  nodes: [],
  nodeById: {},
  mainNodes: [],
  threads: [],
  threadById: {}
};

export const App: React.FC<AppProps> = ({ adapter }) => {
  const [panelOpen, setPanelOpen] = useState(false);
  const [wideMode, setWideMode] = useState(false);
  const [viewMode, setViewMode] = useState<'thread' | 'mindmap'>('thread');
  const [collapseInMain, setCollapseInMain] = useState(true);
  const [activeBranchId, setActiveBranchId] = useState<string | null>(null);
  const [pendingSubmission, setPendingSubmission] = useState<PendingBranchSubmission | null>(null);
  const [selectionDraft, setSelectionDraft] = useState<SelectionDraft | null>(null);
  const [popoverExpanded, setPopoverExpanded] = useState(false);
  const [graph, setGraph] = useState<ConversationGraph>(EMPTY_GRAPH);
  const [isStreaming, setIsStreaming] = useState(false);

  const popoverExpandedRef = useRef<boolean>(false);
  popoverExpandedRef.current = popoverExpanded;

  const activeBranchRef = useRef<string | null>(null);
  activeBranchRef.current = activeBranchId;

  const collapseRef = useRef<boolean>(collapseInMain);
  collapseRef.current = collapseInMain;

  const openBranchInPanel = useCallback((branchId: string) => {
    setActiveBranchId(branchId);
    setViewMode('thread');
    setPanelOpen(true);
  }, []);

  const refreshConversation = useCallback(() => {
    ensureHostStyles();
    const messages = adapter.getMessages();
    const nextGraph = buildConversationGraph(messages);
    const streaming = adapter.isStreaming();

    setGraph(nextGraph);
    setIsStreaming(streaming);
    setPendingSubmission((prev) =>
      prev && nextGraph.threadById[prev.branchId] ? null : prev
    );

    syncQuoteHighlights(messages, nextGraph.threads, activeBranchRef.current);
    syncBranchTurnFolding(nextGraph, collapseRef.current, openBranchInPanel);
  }, [adapter, openBranchInPanel]);

  // Observe host chat DOM mutations & URL navigation
  useEffect(() => {
    refreshConversation();

    let rafId: number | null = null;
    const scheduleRefresh = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        refreshConversation();
      });
    };

    const observer = new MutationObserver(scheduleRefresh);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true
    });

    const interval = window.setInterval(scheduleRefresh, 1200);

    return () => {
      observer.disconnect();
      window.clearInterval(interval);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [refreshConversation]);

  // Re-sync highlights and folding immediately when toggle or active branch changes
  useEffect(() => {
    const messages = adapter.getMessages();
    syncQuoteHighlights(messages, graph.threads, activeBranchId);
    syncBranchTurnFolding(graph, collapseInMain, openBranchInPanel);
  }, [adapter, graph, activeBranchId, collapseInMain, openBranchInPanel]);

  // Listen to text selection in AI assistant messages (capture phase so host/other extensions cannot swallow it)
  useEffect(() => {
    const evaluateSelection = () => {
      // Do not wipe draft while user is typing in the expanded popover input
      if (popoverExpandedRef.current) return;

      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
        setSelectionDraft(null);
        return;
      }

      const text = sel.toString().trim();
      if (text.length < 1 || text.length > 800) {
        setSelectionDraft(null);
        return;
      }

      const range = sel.getRangeAt(0);
      const turn =
        adapter.findMessageFromNode(sel.anchorNode) ||
        adapter.findMessageFromNode(sel.focusNode) ||
        adapter.findMessageFromNode(range.commonAncestorContainer);

      if (!turn || turn.role !== 'assistant') {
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
    const scheduleSelectionCheck = () => {
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      debounceTimer = window.setTimeout(() => {
        debounceTimer = null;
        evaluateSelection();
      }, 90);
    };

    const handleDocumentClick = (e: MouseEvent) => {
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

      const hitBranchId = hitTestHighlightClick(e.clientX, e.clientY);
      if (hitBranchId) {
        openBranchInPanel(hitBranchId);
      }
    };

    document.addEventListener('selectionchange', scheduleSelectionCheck);
    document.addEventListener('mouseup', scheduleSelectionCheck, true);
    document.addEventListener('keyup', scheduleSelectionCheck, true);
    document.addEventListener('click', handleDocumentClick, true);
    return () => {
      if (debounceTimer !== null) window.clearTimeout(debounceTimer);
      document.removeEventListener('selectionchange', scheduleSelectionCheck);
      document.removeEventListener('mouseup', scheduleSelectionCheck, true);
      document.removeEventListener('keyup', scheduleSelectionCheck, true);
      document.removeEventListener('click', handleDocumentClick, true);
    };
  }, [adapter, openBranchInPanel]);

  const handleCreateBranch = async (params: {
    messageId: string;
    quote: string;
    question: string;
  }) => {
    const branchId = generateBranchId();
    const formattedPrompt = buildBranchPrompt({
      branchId,
      parentMessageId: params.messageId,
      rootMessageId: params.messageId,
      quote: params.quote,
      question: params.question
    });

    window.getSelection()?.removeAllRanges();
    setSelectionDraft(null);
    setPendingSubmission({
      branchId,
      rootMessageId: params.messageId,
      quote: params.quote,
      question: params.question
    });
    setActiveBranchId(branchId);
    setViewMode('thread');
    setPanelOpen(true);

    await adapter.sendPrompt(formattedPrompt);
  };

  const handleFollowUpBranch = async (params: {
    branch: BranchThread;
    parentMessageId: string;
    question: string;
  }) => {
    const formattedPrompt = buildBranchPrompt({
      branchId: params.branch.branchId,
      parentMessageId: params.parentMessageId,
      rootMessageId: params.branch.rootMessageId,
      quote: params.branch.quote,
      question: params.question
    });

    await adapter.sendPrompt(formattedPrompt);
  };

  const branchCount = graph.threads.length;
  const drawerWidthClass = wideMode ? 'w-[680px] max-w-[92vw]' : 'w-[400px] max-w-[90vw]';

  return (
    <div className="font-sans text-slate-100">
      {/* Selection Floating Popover */}
      <SelectionPopover
        draft={selectionDraft}
        expanded={popoverExpanded}
        onExpandChange={setPopoverExpanded}
        isStreaming={isStreaming}
        onClose={() => {
          setPopoverExpanded(false);
          setSelectionDraft(null);
        }}
        onSubmitNewBranch={(p) => {
          setPopoverExpanded(false);
          handleCreateBranch(p);
        }}
      />

      {/* Floating Launcher Pill (Bottom-right offset so it never collides with Voyager's timeline) */}
      {!panelOpen && (
        <button
          type="button"
          onClick={() => setPanelOpen(true)}
          style={{ position: 'fixed', right: '20px', bottom: '88px', zIndex: 2147483640 }}
          className="group flex items-center gap-2 rounded-full border border-emerald-500/40 bg-slate-900/95 px-3.5 py-2 text-xs font-medium text-slate-100 shadow-2xl backdrop-blur-md transition hover:border-emerald-400 hover:bg-slate-800"
          title="打开 AIFork 分支与思维导图面板"
        >
          <GitBranch className="h-4 w-4 text-emerald-400 transition group-hover:rotate-12" />
          <span>AIFork 导图</span>
          <span className="text-[10px] text-emerald-400/80">v0.1.3</span>
          {branchCount > 0 && (
            <span className="rounded-full bg-emerald-500 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
              {branchCount}
            </span>
          )}
        </button>
      )}

      {/* Right-side Docked Drawer / Mindmap Panel */}
      {panelOpen && (
        <aside
          style={{ position: 'fixed', top: '12px', right: '12px', bottom: '12px', zIndex: 2147483642 }}
          className={`flex flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-950/95 shadow-2xl backdrop-blur-xl transition-all duration-200 ${drawerWidthClass}`}
        >
          {/* Top Bar */}
          <header className="flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-400">
                <GitBranch className="h-3.5 w-3.5" />
              </div>
              <span className="text-xs font-bold tracking-wide text-slate-100">AIFork</span>

              {/* Dual View Switcher */}
              <div className="ml-1 flex rounded-lg border border-slate-800 bg-slate-950 p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('thread')}
                  className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition ${
                    viewMode === 'thread'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <MessageSquareText className="h-3 w-3" />
                  <span>子对话 ({branchCount})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setViewMode('mindmap');
                    setWideMode(true);
                  }}
                  className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition ${
                    viewMode === 'mindmap'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Network className="h-3 w-3" />
                  <span>思维导图 ({graph.nodes.length})</span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCollapseInMain((v) => !v)}
                className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] transition ${
                  collapseInMain
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-slate-800 text-slate-400'
                }`}
                title={
                  collapseInMain
                    ? '已折叠主对话中的支线消息（点击在主流中展开）'
                    : '在主对话中折叠支线消息'
                }
              >
                {collapseInMain ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                <span className="hidden sm:inline">{collapseInMain ? '主流已净' : '主流展开'}</span>
              </button>

              <button
                type="button"
                onClick={() => setWideMode((w) => !w)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                title={wideMode ? '切换紧凑侧栏' : '加宽画布'}
              >
                {wideMode ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              </button>

              <button
                type="button"
                onClick={() => setPanelOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                title="收起面板"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </header>

          {/* Body */}
          <div className="min-h-0 flex-1">
            {viewMode === 'thread' ? (
              <ThreadView
                graph={graph}
                activeBranchId={activeBranchId}
                pendingSubmission={pendingSubmission}
                isStreaming={isStreaming}
                onSelectBranch={(id) => setActiveBranchId(id)}
                onJumpToMessage={(msgId) => adapter.scrollToMessage(msgId)}
                onFollowUpBranch={handleFollowUpBranch}
              />
            ) : (
              <MindmapView
                graph={graph}
                activeBranchId={activeBranchId}
                onSelectBranch={(id) => setActiveBranchId(id)}
                onSwitchToThread={() => setViewMode('thread')}
                onJumpToMessage={(msgId) => adapter.scrollToMessage(msgId)}
              />
            )}
          </div>
        </aside>
      )}
    </div>
  );
};
