import React, { useEffect, useRef, useState } from 'react';
import { BookmarkPlus, GitBranchPlus, Send, Sparkles, X } from 'lucide-react';

export interface SelectionDraft {
  messageId: string;
  quote: string;
  rect: { top: number; left: number; bottom: number; width: number };
}

interface SelectionPopoverProps {
  draft: SelectionDraft | null;
  expanded: boolean;
  onExpandChange: (expanded: boolean) => void;
  isStreaming: boolean;
  onClose: () => void;
  onExcerptToCanvas: (params: { messageId: string; quote: string }) => void;
  onSubmitNewBranch: (params: { messageId: string; quote: string; question: string }) => void;
}

const QUICK_PROMPTS = ['通俗解释一下', '推导过程是什么？', '举个具体例子'];

export const SelectionPopover: React.FC<SelectionPopoverProps> = ({
  draft,
  expanded,
  onExpandChange,
  isStreaming,
  onClose,
  onExcerptToCanvas,
  onSubmitNewBranch
}) => {
  const [question, setQuestion] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setQuestion('');
  }, [draft?.messageId, draft?.quote]);

  useEffect(() => {
    if (expanded) {
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [expanded]);

  if (!draft) return null;

  const viewportW = window.innerWidth;
  const viewportH = window.innerHeight;
  const popWidth = expanded ? 340 : 210;

  const preferredLeft = expanded
    ? draft.rect.left + draft.rect.width / 2 - popWidth / 2
    : draft.rect.left - 8;
  const left = Math.min(Math.max(12, preferredLeft), viewportW - popWidth - 16);

  const nearBottom = draft.rect.bottom > viewportH - (expanded ? 210 : 70);
  const top = nearBottom
    ? Math.max(12, draft.rect.top - (expanded ? 175 : 46))
    : draft.rect.bottom + 8;

  const handleSubmit = (qText?: string) => {
    const finalQ = (qText ?? question).trim();
    if (!finalQ || isStreaming) return;
    onSubmitNewBranch({
      messageId: draft.messageId,
      quote: draft.quote,
      question: finalQ
    });
    setQuestion('');
    onExpandChange(false);
  };

  return (
    <div
      style={{ position: 'fixed', top: `${top}px`, left: `${left}px`, zIndex: 2147483647 }}
      onMouseDown={(e) => e.stopPropagation()}
      onMouseUp={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      {!expanded ? (
        <div className="flex items-center gap-1 rounded-full border border-slate-700/90 bg-slate-900/95 p-1 shadow-2xl backdrop-blur-md">
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onClick={() => onExcerptToCanvas({ messageId: draft.messageId, quote: draft.quote })}
            className="flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-1 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/35"
            title="像 MarginNote 一样直接摘录成右侧白板卡片（不发消息）"
          >
            <BookmarkPlus className="h-3.5 w-3.5" />
            <span>摘录成卡</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onClick={() => onExpandChange(true)}
            className="flex items-center gap-1 rounded-full bg-emerald-500 px-2.5 py-1 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
            title="针对选中文字发起追问，并在白板自动生成分支节点"
          >
            <GitBranchPlus className="h-3.5 w-3.5" />
            <span>划线追问</span>
          </button>
        </div>
      ) : (
        <div className="w-[340px] rounded-2xl border border-emerald-500/50 bg-slate-900/95 p-3 text-slate-100 shadow-2xl backdrop-blur-md">
          <div className="mb-2 flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>划线分叉追问（自动同步至白板新节点）</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mb-2.5 line-clamp-2 rounded-lg border-l-2 border-emerald-500 bg-slate-800/80 px-2.5 py-1.5 text-[11px] text-slate-300">
            “{draft.quote}”
          </div>

          <div className="mb-2 flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={isStreaming}
                onClick={() => handleSubmit(preset)}
                className="rounded-full border border-slate-700 bg-slate-800/70 px-2.5 py-0.5 text-[11px] text-slate-300 transition hover:border-emerald-500/60 hover:text-emerald-300 disabled:opacity-40"
              >
                {preset}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSubmit();
            }}
            className="flex items-center gap-1.5"
          >
            <input
              ref={inputRef}
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  handleSubmit();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  onClose();
                }
              }}
              placeholder={isStreaming ? '请等待当前回答生成完毕…' : '输入针对划线内容的追问，回车发送…'}
              disabled={isStreaming}
              className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-emerald-500"
            />
            <button
              type="button"
              onClick={() => handleSubmit()}
              disabled={!question.trim() || isStreaming}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-slate-950 transition hover:bg-emerald-400 disabled:opacity-40"
              title="发送追问"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
