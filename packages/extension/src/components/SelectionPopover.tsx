import React, { useEffect, useRef, useState } from 'react';
import { GitBranchPlus, Send, Sparkles, X } from 'lucide-react';

export interface SelectionDraft {
  messageId: string;
  quote: string;
  rect: { top: number; left: number; bottom: number; width: number };
}

interface SelectionPopoverProps {
  draft: SelectionDraft | null;
  isStreaming: boolean;
  onClose: () => void;
  onSubmitNewBranch: (params: { messageId: string; quote: string; question: string }) => void;
}

const QUICK_PROMPTS = ['通俗解释一下', '推导过程是什么？', '举个具体例子'];

export const SelectionPopover: React.FC<SelectionPopoverProps> = ({
  draft,
  isStreaming,
  onClose,
  onSubmitNewBranch
}) => {
  const [expanded, setExpanded] = useState(false);
  const [question, setQuestion] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setExpanded(false);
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
  const popWidth = expanded ? 340 : 148;
  const left = Math.min(
    Math.max(12, draft.rect.left + draft.rect.width / 2 - popWidth / 2),
    viewportW - popWidth - 16
  );
  const placeBelow = draft.rect.top < 110 || (expanded && draft.rect.top < 190);
  const top = placeBelow
    ? Math.min(viewportH - 180, draft.rect.bottom + 10)
    : Math.max(12, draft.rect.top - (expanded ? 156 : 44));

  const handleSubmit = (qText?: string) => {
    const finalQ = (qText ?? question).trim();
    if (!finalQ || isStreaming) return;
    onSubmitNewBranch({
      messageId: draft.messageId,
      quote: draft.quote,
      question: finalQ
    });
    setQuestion('');
    setExpanded(false);
  };

  return (
    <div
      style={{ position: 'fixed', top: `${top}px`, left: `${left}px`, zIndex: 2147483645 }}
      onMouseDown={(e) => e.stopPropagation()}
      onMouseUp={(e) => e.stopPropagation()}
    >
      {!expanded ? (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="flex items-center gap-1.5 rounded-full bg-slate-900 px-3.5 py-2 text-xs font-medium text-white shadow-xl ring-1 ring-emerald-500/50 transition hover:bg-slate-800 hover:ring-emerald-400"
        >
          <GitBranchPlus className="h-3.5 w-3.5 text-emerald-400" />
          <span>划线追问</span>
        </button>
      ) : (
        <div className="w-[340px] rounded-2xl border border-slate-700/80 bg-slate-900/95 p-3 text-slate-100 shadow-2xl backdrop-blur-md">
          <div className="mb-2 flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>新建分支追问（复用当前原生模型）</span>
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
              placeholder={isStreaming ? '请等待当前回答生成完毕…' : '输入针对划线内容的追问，回车发送…'}
              disabled={isStreaming}
              className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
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
