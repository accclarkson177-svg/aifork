import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, BookmarkPlus, GitBranchPlus, X } from 'lucide-react';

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
  const popWidth = expanded ? 336 : 204;

  const preferredLeft = expanded
    ? draft.rect.left + draft.rect.width / 2 - popWidth / 2
    : draft.rect.left - 8;
  const left = Math.min(Math.max(12, preferredLeft), viewportW - popWidth - 16);

  const nearBottom = draft.rect.bottom > viewportH - (expanded ? 210 : 70);
  const isGeminiHost =
    typeof window !== 'undefined' && window.location.hostname === 'gemini.google.com';

  // On Gemini, native "↳ 问问 Gemini" pill pops directly below selection, so place ours cleanly ABOVE selection!
  const preferAbove = isGeminiHost ? draft.rect.top > (expanded ? 190 : 58) : nearBottom;
  const top = preferAbove
    ? Math.max(12, draft.rect.top - (expanded ? 176 : 46))
    : draft.rect.bottom + (isGeminiHost ? 46 : 8);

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
        <div className="flex items-center gap-1 rounded-full border border-black/10 bg-white/95 p-1 text-[#1d1d1f] shadow-[0_10px_32px_rgba(0,0,0,0.25)] ring-1 ring-white/80 backdrop-blur-2xl">
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onClick={() => onExcerptToCanvas({ messageId: draft.messageId, quote: draft.quote })}
            className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-[#1d1d1f] transition hover:bg-black/[0.06]"
            title="摘录成白板卡片（不发送消息）"
          >
            <BookmarkPlus className="h-3.5 w-3.5 text-[#6e6e73]" />
            <span>摘录成卡</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onClick={() => onExpandChange(true)}
            className="flex items-center gap-1 rounded-full bg-[#1d1d1f] px-3 py-1 text-xs font-medium text-white transition hover:bg-[#333336]"
            title="原位分叉追问"
          >
            <GitBranchPlus className="h-3.5 w-3.5" />
            <span>划线追问</span>
          </button>
        </div>
      ) : (
        <div className="w-[336px] rounded-[22px] border border-black/10 bg-white/95 p-3.5 text-[#1d1d1f] shadow-[0_20px_50px_rgba(0,0,0,0.28)] ring-1 ring-white/80 backdrop-blur-2xl">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold tracking-tight text-[#1d1d1f]">
              新建分叉追问
            </span>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-1 text-[#86868b] hover:bg-black/[0.06] hover:text-[#1d1d1f]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mb-2.5 line-clamp-2 rounded-xl bg-black/[0.04] px-2.5 py-1.5 text-[11px] text-[#6e6e73]">
            “{draft.quote}”
          </div>

          <div className="mb-2.5 flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={isStreaming}
                onClick={() => handleSubmit(preset)}
                className="rounded-full border border-black/[0.08] bg-white/80 px-2.5 py-0.5 text-[11px] text-[#1d1d1f] transition hover:bg-black/[0.05] disabled:opacity-40"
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
              placeholder={isStreaming ? '等待当前回答完成…' : '输入追问，回车发送…'}
              disabled={isStreaming}
              className="flex-1 rounded-full border border-black/10 bg-[#f5f5f7] px-3.5 py-1.5 text-xs text-[#1d1d1f] placeholder-[#86868b] outline-none focus:border-[#1d1d1f]/40 focus:bg-white"
            />
            <button
              type="button"
              onClick={() => handleSubmit()}
              disabled={!question.trim() || isStreaming}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1d1d1f] text-white transition hover:bg-[#333336] disabled:opacity-35"
              title="发送追问"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
