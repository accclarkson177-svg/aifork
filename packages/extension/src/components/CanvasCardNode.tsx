import React, { useState } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  GitBranchPlus,
  Loader2,
  LocateFixed,
  Pencil,
  Send,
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
    border: 'border-sky-500/50 hover:border-sky-400',
    activeRing: 'border-sky-400 ring-2 ring-sky-400/35',
    badgeBg: 'bg-sky-500/20 text-sky-300',
    dot: 'bg-sky-400'
  },
  emerald: {
    border: 'border-emerald-500/55 hover:border-emerald-400',
    activeRing: 'border-emerald-400 ring-2 ring-emerald-400/35',
    badgeBg: 'bg-emerald-500/20 text-emerald-300',
    dot: 'bg-emerald-400'
  },
  amber: {
    border: 'border-amber-500/55 hover:border-amber-400',
    activeRing: 'border-amber-400 ring-2 ring-amber-400/35',
    badgeBg: 'bg-amber-500/20 text-amber-300',
    dot: 'bg-amber-400'
  },
  violet: {
    border: 'border-violet-500/55 hover:border-violet-400',
    activeRing: 'border-violet-400 ring-2 ring-violet-400/35',
    badgeBg: 'bg-violet-500/20 text-violet-300',
    dot: 'bg-violet-400'
  }
};

const KIND_LABELS: Record<CanvasCard['kind'], string> = {
  qa: '💬 对话轮次',
  excerpt: '📌 划词摘录',
  branch: '🌿 分叉追问',
  note: '📝 思考便签'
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
      className={`group relative w-[290px] rounded-2xl border bg-slate-900/95 p-3 text-left text-slate-100 shadow-2xl backdrop-blur-md transition ${
        isActive ? theme.activeRing : theme.border
      }`}
    >
      {/* 4-Side Obsidian-style Connection Handles */}
      <Handle
        id="left"
        type="target"
        position={Position.Left}
        className="!h-3 !w-3 !border-2 !border-slate-900 !bg-emerald-400 transition group-hover:!scale-125"
      />
      <Handle
        id="top"
        type="target"
        position={Position.Top}
        className="!h-2.5 !w-2.5 !border-2 !border-slate-900 !bg-slate-400 opacity-0 transition group-hover:opacity-100"
      />
      <Handle
        id="right"
        type="source"
        position={Position.Right}
        className="!h-3 !w-3 !border-2 !border-slate-900 !bg-emerald-400 transition group-hover:!scale-125"
      />
      <Handle
        id="bottom"
        type="source"
        position={Position.Bottom}
        className="!h-2.5 !w-2.5 !border-2 !border-slate-900 !bg-slate-400 opacity-0 transition group-hover:opacity-100"
      />

      {/* Card Top Toolbar */}
      <div className="mb-2 flex items-center justify-between gap-1">
        <div className="flex items-center gap-1.5">
          <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${theme.badgeBg}`}>
            {KIND_LABELS[card.kind]}
          </span>

          {/* Color Switcher Dots on Hover */}
          <div className="nodrag hidden items-center gap-1 group-hover:flex">
            {(['sky', 'emerald', 'amber', 'violet'] as CardColor[]).map((c) => (
              <button
                key={c}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onUpdate(card.id, { color: c });
                }}
                className={`h-2.5 w-2.5 rounded-full ${COLOR_STYLES[c].dot} ${
                  card.color === c ? 'ring-1 ring-white' : 'opacity-55 hover:opacity-100'
                }`}
                title="切换卡片颜色"
              />
            ))}
          </div>
        </div>

        <div className="nodrag flex items-center gap-0.5 opacity-75 transition group-hover:opacity-100">
          {card.sourceMessageId && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onJumpToSource(card.sourceMessageId!);
              }}
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-emerald-300"
              title="在左侧原文中定位"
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
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            title="编辑卡片内容"
          >
            <Pencil className="h-3 w-3" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onUpdate(card.id, { expanded: !isExpanded });
            }}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            title={isExpanded ? '收起长文' : '展开全文'}
          >
            {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(card.id);
            }}
            className="rounded p-1 text-slate-400 hover:bg-rose-950/70 hover:text-rose-400"
            title="删除卡片"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Optional Highlight Quote Banner */}
      {card.quote && (
        <div className="mb-2 line-clamp-2 rounded-lg border-l-2 border-amber-400 bg-slate-950/75 px-2 py-1 text-[11px] leading-snug text-amber-200/90">
          “{card.quote}”
        </div>
      )}

      {/* Editable vs Read Mode */}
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
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs font-semibold text-slate-100 outline-none focus:border-emerald-400"
          />
          <textarea
            rows={4}
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
            placeholder="输入笔记或总结…"
            className="nowheel w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs leading-relaxed text-slate-200 outline-none focus:border-emerald-400"
          />
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-slate-700"
            >
              取消
            </button>
            <button
              type="button"
              onClick={saveEdit}
              className="flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-emerald-400"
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
            <div className="mb-1.5 text-xs font-bold leading-snug text-slate-100">{card.title}</div>
          )}

          {card.status === 'streaming' && !card.content ? (
            <div className="flex items-center gap-1.5 py-1 text-[11px] text-emerald-400">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>正在实时同步左侧 GPT 回答…</span>
            </div>
          ) : (
            card.content && (
              <div
                className={`whitespace-pre-wrap break-words text-[11.5px] leading-relaxed text-slate-300 ${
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
            <div className="mt-1.5 flex items-center gap-1 text-[10px] text-emerald-400">
              <Loader2 className="h-2.5 w-2.5 animate-spin" />
              <span>流式接收中…</span>
            </div>
          )}
        </div>
      )}

      {/* Card Footer: Fork Follow-up right from this node */}
      {!editing && (
        <div className="nodrag mt-2.5 border-t border-slate-800/90 pt-2">
          {!askingOpen ? (
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setAskingOpen(true);
                }}
                className="flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2 py-1 text-[11px] font-medium text-emerald-300 transition hover:bg-emerald-500/25"
              >
                <GitBranchPlus className="h-3 w-3" />
                <span>分叉追问</span>
              </button>
              <span className="text-[10px] text-slate-500">双击编辑 · 拖边缘圆点连线</span>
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
                placeholder={isStreamingGlobal ? '等待左侧回答完毕…' : '输入子问题，回车长出分支卡…'}
                className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] text-slate-100 placeholder-slate-500 outline-none focus:border-emerald-400"
              />
              <button
                type="button"
                onClick={submitFork}
                disabled={!askText.trim() || isStreamingGlobal}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:opacity-40"
              >
                <Send className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
