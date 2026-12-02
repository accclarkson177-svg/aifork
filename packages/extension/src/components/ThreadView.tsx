import React, { useState } from 'react';
import {
  ChevronRight,
  CornerDownRight,
  Loader2,
  LocateFixed,
  MessageSquarePlus,
  Quote,
  Send
} from 'lucide-react';
import type { BranchThread, ConversationGraph } from '../core/tree';

export interface PendingBranchSubmission {
  branchId: string;
  rootMessageId: string;
  quote: string;
  question: string;
}

interface ThreadViewProps {
  graph: ConversationGraph;
  activeBranchId: string | null;
  pendingSubmission: PendingBranchSubmission | null;
  isStreaming: boolean;
  onSelectBranch: (branchId: string) => void;
  onJumpToMessage: (messageId: string) => void;
  onFollowUpBranch: (params: {
    branch: BranchThread;
    parentMessageId: string;
    question: string;
  }) => void;
}

export const ThreadView: React.FC<ThreadViewProps> = ({
  graph,
  activeBranchId,
  pendingSubmission,
  isStreaming,
  onSelectBranch,
  onJumpToMessage,
  onFollowUpBranch
}) => {
  const [followUpText, setFollowUpText] = useState('');

  const threads = graph.threads;
  const currentThread =
    (activeBranchId ? graph.threadById[activeBranchId] : null) || threads[threads.length - 1] || null;

  if (threads.length === 0 && !pendingSubmission) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-6 text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-500/30">
          <MessageSquarePlus className="h-6 w-6" />
        </div>
        <h3 className="mb-1.5 text-sm font-semibold text-slate-100">暂无划线支线追问</h3>
        <p className="text-xs leading-relaxed text-slate-400">
          用鼠标在左侧 AI 回答中<span className="text-emerald-400">划选任意不懂的词句或公式</span>
          ，点击弹出的「划线追问」即可在此开启独立子线程，主对话界面始终保持清爽。
        </p>
      </div>
    );
  }

  const handleFollowUp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentThread || !followUpText.trim() || isStreaming) return;
    const lastNode = currentThread.nodes[currentThread.nodes.length - 1];
    const parentMessageId =
      lastNode?.assistantTurn?.id || lastNode?.userTurn.id || currentThread.rootMessageId;

    onFollowUpBranch({
      branch: currentThread,
      parentMessageId,
      question: followUpText.trim()
    });
    setFollowUpText('');
  };

  return (
    <div className="flex h-full flex-col">
      {/* Branch selector tabs */}
      <div className="flex gap-1.5 overflow-x-auto border-b border-slate-800 px-3 py-2">
        {threads.map((t, idx) => {
          const isActive = currentThread?.branchId === t.branchId;
          return (
            <button
              key={t.branchId}
              type="button"
              onClick={() => onSelectBranch(t.branchId)}
              className={`flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                isActive
                  ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/50'
                  : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              <span>#{idx + 1}</span>
              <span className="max-w-[110px] truncate">{t.quote}</span>
              <span className="rounded bg-slate-800 px-1 text-[10px] text-slate-400">
                {t.nodes.length}
              </span>
            </button>
          );
        })}
      </div>

      {/* Optimistic Pending State before ChatGPT mounts the new turn */}
      {!currentThread && pendingSubmission && (
        <div className="flex flex-1 flex-col">
          <div className="border-b border-slate-800/80 bg-slate-900/60 px-3.5 py-2.5">
            <span className="mb-1 flex items-center gap-1 text-[11px] font-medium text-emerald-400">
              <Quote className="h-3 w-3" />
              划线锚点原文
            </span>
            <p className="line-clamp-2 text-xs leading-relaxed text-slate-200">
              “{pendingSubmission.quote}”
            </p>
          </div>
          <div className="flex-1 p-3.5">
            <div className="rounded-xl border border-emerald-500/40 bg-slate-900/70 p-3 shadow-sm">
              <div className="mb-2 flex items-start gap-2">
                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded bg-emerald-500/20 text-[10px] font-bold text-emerald-300">
                  Q1
                </span>
                <p className="text-xs font-semibold leading-relaxed text-slate-100">
                  {pendingSubmission.question}
                </p>
              </div>
              <div className="flex items-center gap-1.5 border-t border-slate-800/80 pt-2 text-xs text-emerald-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>正在发送至当前 ChatGPT 原生模型…</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Current Thread Content */}
      {currentThread && (
        <>
          {/* Anchor Header */}
          <div className="border-b border-slate-800/80 bg-slate-900/60 px-3.5 py-2.5">
            <div className="mb-1 flex items-center justify-between">
              <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-400">
                <Quote className="h-3 w-3" />
                划线锚点原文
              </span>
              <button
                type="button"
                onClick={() => onJumpToMessage(currentThread.rootMessageId)}
                className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-slate-400 transition hover:bg-slate-800 hover:text-emerald-300"
                title="在主对话中定位原文位置"
              >
                <LocateFixed className="h-3 w-3" />
                <span>定位原文</span>
              </button>
            </div>
            <p className="line-clamp-2 text-xs leading-relaxed text-slate-200">
              “{currentThread.quote}”
            </p>
          </div>

          {/* Sub-thread Q&A list */}
          <div className="flex-1 space-y-3 overflow-y-auto px-3.5 py-3">
            {currentThread.nodes.map((node, idx) => (
              <div
                key={node.id}
                className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 shadow-sm"
              >
                <div className="mb-2 flex items-start gap-2">
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded bg-emerald-500/20 text-[10px] font-bold text-emerald-300">
                    Q{idx + 1}
                  </span>
                  <p className="text-xs font-semibold leading-relaxed text-slate-100">
                    {node.question}
                  </p>
                </div>

                <div className="border-t border-slate-800/80 pt-2 text-xs leading-relaxed text-slate-300">
                  {node.answerText ? (
                    <div className="whitespace-pre-wrap break-words">{node.answerText}</div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-emerald-400">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>正在通过当前原生模型生成解答…</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Continue follow-up inside this branch */}
          <form
            onSubmit={handleFollowUp}
            className="border-t border-slate-800 bg-slate-950 p-3"
          >
            <div className="mb-1.5 flex items-center gap-1 text-[11px] text-slate-400">
              <CornerDownRight className="h-3 w-3 text-emerald-400" />
              <span>在此支线继续深入追问</span>
              <ChevronRight className="h-3 w-3 opacity-50" />
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={followUpText}
                onChange={(e) => setFollowUpText(e.target.value)}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    handleFollowUp(e as unknown as React.FormEvent);
                  }
                }}
                disabled={isStreaming}
                placeholder={isStreaming ? '等待回答完成…' : '继续追问当前分支细节…'}
                className="flex-1 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={(e) => handleFollowUp(e as unknown as React.FormEvent)}
                disabled={!followUpText.trim() || isStreaming}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-slate-950 transition hover:bg-emerald-400 disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
};
