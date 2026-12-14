import React, { useState } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import {
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  GitBranchPlus,
  Loader2,
  LocateFixed,
  Pencil,
  Trash2
} from 'lucide-react';
import type { CanvasCard, CardColor } from '../core/canvas-store';

export interface CanvasCardNodeData extends Record<string, unknown> {
  card: CanvasCard;
  isActive: boolean;
  isStreamingGlobal: boolean;
  onSelect: (cardId: string) => void;
  onUpdate: (cardId: string, patch: Partial<CanvasCard>) => void;
  onDelete: (cardId: string) => void;
  onJumpToSource: (messageId: string) => void;
  onForkAsk: (parentCard: CanvasCard, question: string) => void;
}

const COLOR_STYLES: Record<
  CardColor,
  { border: string; activeRing: string; badgeBg: string; dot: string }
> = {
  sky: {
    border: 'border-black/[0.08] hover:border-black/20',
    activeRing: 'border-[#0071e3]/50 ring-2 ring-[#0071e3]/15',
    badgeBg: 'bg-[#0071e3]/10 text-[#0071e3]',
    dot: 'bg-[#0071e3]'
  },
  emerald: {
    border: 'border-black/[0.08] hover:border-black/20',
    activeRing: 'border-[#1d1d1f]/40 ring-2 ring-black/10',
    badgeBg: 'bg-black/[0.06] text-[#1d1d1f]',
    dot: 'bg-[#1d1d1f]'
  },
  amber: {
    border: 'border-black/[0.08] hover:border-black/20',
    activeRing: 'border-amber-500/50 ring-2 ring-amber-500/15',
    badgeBg: 'bg-amber-500/12 text-amber-700',
    dot: 'bg-amber-500'
  },
  violet: {
    border: 'border-black/[0.08] hover:border-black/20',
    activeRing: 'border-indigo-500/45 ring-2 ring-indigo-500/15',
    badgeBg: 'bg-indigo-500/10 text-indigo-700',
    dot: 'bg-indigo-500'
  }
};

const KIND_LABELS: Record<CanvasCard['kind'], string> = {
  qa: '对话轮次',
  excerpt: '划词摘录',
  branch: '分叉追问',
  note: '思考便签'
};

export const CanvasCardNode: React.FC<NodeProps<Node<CanvasCardNodeData>>> = ({ data }) => {
  const {
    card,
    isActive,
    isStreamingGlobal,
    onSelect,
    onUpdate,
    onDelete,
    onJumpToSource,
    onForkAsk
  } = data;

  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(card.title);
  const [editContent, setEditContent] = useState(card.content);
  const [askingOpen, setAskingOpen] = useState(false);
  const [askText, setAskText] = useState('');

  const theme = COLOR_STYLES[card.color] || COLOR_STYLES.emerald;
  const isExpanded = Boolean(card.expanded);

  const saveEdit = () => {
    onUpdate(card.id, {
      title: editTitle.trim() || card.title,
      content: editContent
    });
    setEditing(false);
  };

  const submitFork = () => {
    const q = askText.trim();
    if (!q || isStreamingGlobal) return;
    onForkAsk(card, q);
    setAskText('');
    setAskingOpen(false);
  };

  return (
    <div
      onClick={() => onSelect(card.id)}
      className={`group relative w-[290px] rounded-[22px] border bg-white/88 p-3.5 text-left text-[#1d1d1f] shadow-[0_10px_30px_rgba(0,0,0,0.06)] ring-1 ring-white/80 backdrop-blur-2xl transition ${
        isActive ? theme.activeRing : theme.border
      }`}
    >
      {/* 4-Side Connection Handles */}
      <Handle
        id="left"
        type="target"
        position={Position.Left}
        className="!h-2.5 !w-2.5 !border-2 !border-white !bg-[#86868b] transition group-hover:!scale-125 group-hover:!bg-[#1d1d1f]"
      />
      <Handle
        id="top"
        type="target"
        position={Position.Top}
        className="!h-2.5 !w-2.5 !border-2 !border-white !bg-[#86868b] opacity-0 transition group-hover:opacity-100"
      />
      <Handle
        id="right"
        type="source"
        position={Position.Right}
        className="!h-2.5 !w-2.5 !border-2 !border-white !bg-[#86868b] transition group-hover:!scale-125 group-hover:!bg-[#1d1d1f]"
      />
      <Handle
        id="bottom"
        type="source"
        position={Position.Bottom}
        className="!h-2.5 !w-2.5 !border-2 !border-white !bg-[#86868b] opacity-0 transition group-hover:opacity-100"
      />

      {/* Card Header */}
      <div className="mb-2 flex items-center justify-between gap-1">
        <div className="flex items-center gap-1.5">
          <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${theme.badgeBg}`}>
            {KIND_LABELS[card.kind]}
          </span>

          <div className="nodrag hidden items-center gap-1 group-hover:flex">
            {(['emerald', 'sky', 'amber', 'violet'] as CardColor[]).map((c) => (
              <button
                key={c}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onUpdate(card.id, { color: c });
                }}
                className={`h-2.5 w-2.5 rounded-full ${COLOR_STYLES[c].dot} ${
                  card.color === c ? 'ring-1 ring-black/40' : 'opacity-45 hover:opacity-100'
                }`}
                title="切换标签色调"
              />
            ))}
          </div>
        </div>

        <div className="nodrag flex items-center gap-0.5 opacity-65 transition group-hover:opacity-100">
          {card.sourceMessageId && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onJumpToSource(card.sourceMessageId!);
              }}
              className="rounded-full p-1 text-[#6e6e73] hover:bg-black/[0.05] hover:text-[#1d1d1f]"
              title="定位左侧原文"
            >
              <LocateFixed className="h-3 w-3" />
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setEditTitle(card.title);
              setEditContent(card.content);
              setEditing((v) => !v);
            }}
            className="rounded-full p-1 text-[#6e6e73] hover:bg-black/[0.05] hover:text-[#1d1d1f]"
            title="编辑卡片"
          >
            <Pencil className="h-3 w-3" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onUpdate(card.id, { expanded: !isExpanded });
            }}
            className="rounded-full p-1 text-[#6e6e73] hover:bg-black/[0.05] hover:text-[#1d1d1f]"
            title={isExpanded ? '收起' : '展开全文'}
          >
            {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(card.id);
            }}
            className="rounded-full p-1 text-[#6e6e73] hover:bg-red-500/10 hover:text-red-600"
            title="删除卡片"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Quote Callout */}
      {card.quote && (
        <div className="mb-2 line-clamp-2 rounded-xl border-l-2 border-black/20 bg-black/[0.035] px-2.5 py-1 text-[11px] leading-snug text-[#6e6e73]">
          “{card.quote}”
        </div>
      )}

      {/* Body */}
      {editing ? (
        <div
          className="nodrag space-y-2"
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
        >
          <input
            type="text"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            placeholder="卡片标题…"
            className="w-full rounded-xl border border-black/10 bg-[#f5f5f7] px-2.5 py-1 text-xs font-semibold text-[#1d1d1f] outline-none focus:bg-white"
          />
          <textarea
            rows={4}
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
            placeholder="输入笔记或总结…"
            className="nowheel w-full rounded-xl border border-black/10 bg-[#f5f5f7] px-2.5 py-1.5 text-xs leading-relaxed text-[#1d1d1f] outline-none focus:bg-white"
          />
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-full bg-black/[0.05] px-3 py-1 text-[11px] text-[#6e6e73] hover:bg-black/[0.09]"
            >
              取消
            </button>
            <button
              type="button"
              onClick={saveEdit}
              className="flex items-center gap-1 rounded-full bg-[#1d1d1f] px-3 py-1 text-[11px] font-medium text-white hover:bg-[#333336]"
            >
              <Check className="h-3 w-3" />
              保存
            </button>
          </div>
        </div>
      ) : (
        <div
          onDoubleClick={(e) => {
            e.stopPropagation();
            setEditTitle(card.title);
            setEditContent(card.content);
            setEditing(true);
          }}
        >
          {card.title && (
            <div className="mb-1.5 text-[12.5px] font-semibold leading-snug tracking-tight text-[#1d1d1f]">
              {card.title}
            </div>
          )}

          {card.status === 'streaming' && !card.content ? (
            <div className="flex items-center gap-1.5 py-1 text-[11px] text-[#6e6e73]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#1d1d1f]" />
              <span>正在实时同步左侧回答…</span>
            </div>
          ) : (
            card.content && (
              <div
                className={`whitespace-pre-wrap break-words text-[11.5px] leading-relaxed text-[#6e6e73] ${
                  isExpanded
                    ? 'nodrag nowheel max-h-[280px] overflow-y-auto pr-1 select-text'
                    : 'line-clamp-4'
                }`}
              >
                {card.content}
              </div>
            )
          )}

          {card.status === 'streaming' && card.content && (
            <div className="mt-1.5 flex items-center gap-1 text-[10px] text-[#6e6e73]">
              <Loader2 className="h-2.5 w-2.5 animate-spin" />
              <span>流式生成中…</span>
            </div>
          )}
        </div>
      )}

      {/* Footer */}
      {!editing && (
        <div className="nodrag mt-2.5 border-t border-black/[0.06] pt-2">
          {!askingOpen ? (
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setAskingOpen(true);
                }}
                className="flex items-center gap-1 rounded-full bg-black/[0.05] px-2.5 py-1 text-[11px] font-medium text-[#1d1d1f] transition hover:bg-black/[0.09]"
              >
                <GitBranchPlus className="h-3 w-3" />
                <span>分叉追问</span>
              </button>
              <span className="text-[10px] text-[#86868b]">双击编辑 · 拖圆点连线</span>
            </div>
          ) : (
            <div
              className="flex items-center gap-1.5"
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
            >
              <input
                type="text"
                value={askText}
                onChange={(e) => setAskText(e.target.value)}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    submitFork();
                  } else if (e.key === 'Escape') {
                    setAskingOpen(false);
                  }
                }}
                autoFocus
                disabled={isStreamingGlobal}
                placeholder={isStreamingGlobal ? '等待回答完成…' : '输入追问，回车分叉…'}
                className="flex-1 rounded-full border border-black/10 bg-[#f5f5f7] px-3 py-1 text-[11px] text-[#1d1d1f] placeholder-[#86868b] outline-none focus:bg-white"
              />
              <button
                type="button"
                onClick={submitFork}
                disabled={!askText.trim() || isStreamingGlobal}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1d1d1f] text-white hover:bg-[#333336] disabled:opacity-35"
              >
                <ArrowUp className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
