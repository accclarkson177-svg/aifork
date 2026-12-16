import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
  GitBranchPlus,
  Loader2,
  LocateFixed,
  Pencil,
  Trash2
} from 'lucide-react';
import {
  CARD_DEFAULT_W,
  type AnchorSide,
  type CanvasCard,
  type CardColor
} from '../core/canvas-store';
import { stripLeadingPlatformPrefix } from '../core/rich-text';
import { RichTextView, renderInlineRichText } from './RichTextView';

interface WhiteboardCardProps {
  card: CanvasCard;
  isActive: boolean;
  isDropTarget: boolean;
  snapSide: AnchorSide | null;
  isEditing: boolean;
  isStreamingGlobal: boolean;
  zoom: number;
  registerCardEl: (id: string, el: HTMLDivElement | null) => void;
  onSelect: (id: string) => void;
  onStartEdit: (id: string | null) => void;
  onUpdate: (id: string, patch: Partial<CanvasCard>) => void;
  onDelete: (id: string) => void;
  onJumpToSource: (card: CanvasCard) => void;
  onForkAsk: (card: CanvasCard, question: string) => void;
  onMoveCard: (id: string, pos: { x: number; y: number }) => void;
  onDragEndCard: (id: string) => void;
  onStartWireDrag: (cardId: string, side: AnchorSide, e: React.PointerEvent) => void;
}

const COLOR_STYLES: Record<
  CardColor,
  { border: string; activeRing: string; badgeBg: string; dot: string }
> = {
  sky: {
    border: 'border-black/10 hover:border-black/25',
    activeRing: 'border-[#0071e3] ring-2 ring-[#0071e3]/20',
    badgeBg: 'bg-[#0071e3]/10 text-[#0071e3]',
    dot: 'bg-[#0071e3]'
  },
  emerald: {
    border: 'border-black/10 hover:border-black/25',
    activeRing: 'border-[#1d1d1f]/65 ring-2 ring-black/10',
    badgeBg: 'bg-black/[0.06] text-[#1d1d1f]',
    dot: 'bg-[#1d1d1f]'
  },
  amber: {
    border: 'border-black/10 hover:border-black/25',
    activeRing: 'border-amber-500 ring-2 ring-amber-500/20',
    badgeBg: 'bg-amber-500/15 text-amber-700',
    dot: 'bg-amber-500'
  },
  violet: {
    border: 'border-black/10 hover:border-black/25',
    activeRing: 'border-indigo-500 ring-2 ring-indigo-500/20',
    badgeBg: 'bg-indigo-500/10 text-indigo-700',
    dot: 'bg-indigo-500'
  }
};

const KIND_LABELS: Record<CanvasCard['kind'], string> = {
  qa: '对话轮次',
  excerpt: '摘录卡',
  branch: '追问卡',
  note: '便签'
};

const SIDES: Array<{ side: AnchorSide; posStyle: React.CSSProperties }> = [
  {
    side: 'top',
    posStyle: { top: '-7px', left: '50%', transform: 'translateX(-50%)' }
  },
  {
    side: 'right',
    posStyle: { right: '-7px', top: '50%', transform: 'translateY(-50%)' }
  },
  {
    side: 'bottom',
    posStyle: { bottom: '-7px', left: '50%', transform: 'translateX(-50%)' }
  },
  {
    side: 'left',
    posStyle: { left: '-7px', top: '50%', transform: 'translateY(-50%)' }
  }
];

function needsRichCollapse(text?: string): boolean {
  if (!text) return false;
  if (text.length > 92) return true;
  const lineCount = text.split('\n').filter((l) => l.trim().length > 0).length;
  return lineCount >= 4;
}

/** Crisp macOS / MarginNote rotating disclosure triangle (0deg -> 90deg) */
const RotatingTriangle: React.FC<{ expanded: boolean; className?: string }> = ({
  expanded,
  className = ''
}) => (
  <svg
    viewBox="0 0 10 10"
    className={`h-2.5 w-2.5 shrink-0 transition-transform duration-200 ease-out ${
      expanded ? 'rotate-90' : 'rotate-0'
    } ${className}`}
  >
    <path d="M 2.2 1.4 L 8.5 5 L 2.2 8.6 Z" fill="currentColor" />
  </svg>
);

export const WhiteboardCard: React.FC<WhiteboardCardProps> = ({
  card,
  isActive,
  isDropTarget,
  snapSide,
  isEditing,
  isStreamingGlobal,
  zoom,
  registerCardEl,
  onSelect,
  onStartEdit,
  onUpdate,
  onDelete,
  onJumpToSource,
  onForkAsk,
  onMoveCard,
  onDragEndCard,
  onStartWireDrag
}) => {
  const [editTitle, setEditTitle] = useState(card.title);
  const [editContent, setEditContent] = useState(card.content);
  const [editQuote, setEditQuote] = useState(card.quote || '');
  const [askingOpen, setAskingOpen] = useState(false);
  const [askText, setAskText] = useState('');
  const [dragging, setDragging] = useState(false);

  const noteTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (isEditing) {
      setEditTitle(stripLeadingPlatformPrefix(card.title));
      setEditContent(card.content);
      setEditQuote(card.quote || '');
      window.setTimeout(() => {
        noteTextareaRef.current?.focus();
      }, 30);
    }
  }, [isEditing, card.title, card.content, card.quote]);

  const theme = COLOR_STYLES[card.color] || COLOR_STYLES.emerald;
  const isExpanded = Boolean(card.expanded);
  const canJumpToSource = Boolean(card.sourceMessageId || card.quote);

  const displayTitle = stripLeadingPlatformPrefix(card.title);
  const isCollapsible =
    card.kind === 'excerpt'
      ? needsRichCollapse(card.quote) || needsRichCollapse(card.content)
      : needsRichCollapse(card.content);

  const toggleExpand = (e: React.MouseEvent) => {
    e.stopPropagation();
    onUpdate(card.id, { expanded: !isExpanded });
  };

  const handleCardPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();

    if (isEditing) {
      return;
    }

    const target = e.target as HTMLElement;
    if (target.closest('button, a, input, textarea, [data-no-card-drag="true"]')) {
      return;
    }

    onSelect(card.id);

    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    setDragging(true);

    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const startX = card.position.x;
    const startY = card.position.y;
    let didMove = false;

    const onMove = (moveEvt: PointerEvent) => {
      const dx = (moveEvt.clientX - startClientX) / zoom;
      const dy = (moveEvt.clientY - startClientY) / zoom;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
        didMove = true;
      }
      onMoveCard(card.id, {
        x: Math.round(startX + dx),
        y: Math.round(startY + dy)
      });
    };

    const onUp = (upEvt: PointerEvent) => {
      try {
        el.releasePointerCapture(upEvt.pointerId);
      } catch {
        // ignore
      }
      setDragging(false);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      if (didMove) {
        onDragEndCard(card.id);
      }
    };

    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
  };

  const saveEdit = () => {
    onUpdate(card.id, {
      title: editTitle.trim(),
      content: editContent.trim(),
      quote: card.kind === 'excerpt' ? editQuote.trim() || card.quote : card.quote
    });
    onStartEdit(null);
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
      ref={(el) => registerCardEl(card.id, el)}
      onPointerDown={handleCardPointerDown}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(card.id);
      }}
      onDoubleClick={(e) => {
        if (isEditing) return;
        const target = e.target as HTMLElement;
        if (target.closest('button, a, input, textarea, [data-no-card-drag="true"]')) return;
        e.stopPropagation();
        onStartEdit(card.id);
      }}
      style={{
        position: 'absolute',
        left: `${card.position.x}px`,
        top: `${card.position.y}px`,
        width: `${CARD_DEFAULT_W}px`,
        touchAction: isEditing ? 'auto' : 'none'
      }}
      className={`group rounded-[20px] border bg-white/95 p-3.5 text-left text-[#1d1d1f] shadow-[0_10px_28px_rgba(0,0,0,0.08)] transition-shadow [overflow-wrap:anywhere] break-words ${
        isEditing ? 'z-30 cursor-default select-text' : 'select-none'
      } ${
        dragging
          ? 'z-30 cursor-grabbing shadow-[0_18px_42px_rgba(0,0,0,0.16)]'
          : !isEditing
            ? 'z-10 cursor-grab'
            : ''
      } ${
        isDropTarget
          ? 'border-[#0071e3] ring-4 ring-[#0071e3]/25'
          : isActive
            ? theme.activeRing
            : theme.border
      }`}
    >
      {/* 4-Side Connection Dots */}
      {SIDES.map(({ side, posStyle }) => {
        const isSnap = isDropTarget && snapSide === side;
        return (
          <div
            key={side}
            data-no-card-drag="true"
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              e.stopPropagation();
              e.preventDefault();
              onStartWireDrag(card.id, side, e);
            }}
            onDoubleClick={(e) => e.stopPropagation()}
            style={{ position: 'absolute', ...posStyle, zIndex: 40 }}
            title="按住左键拖动圆点连线"
            className="flex h-5 w-5 cursor-crosshair items-center justify-center"
          >
            <span
              className={`block rounded-full border-2 transition-transform ${
                isSnap
                  ? 'h-4 w-4 scale-125 border-white bg-[#0071e3] shadow'
                  : 'h-3 w-3 border-[#86868b] bg-white group-hover:border-[#1d1d1f] hover:scale-125 hover:border-[#0071e3] hover:bg-[#0071e3]'
              }`}
            />
          </div>
        );
      })}

      {/* Header Row */}
      <div className="mb-2 flex items-center justify-between gap-1">
        <div className="flex items-center gap-1.5">
          {isCollapsible && !isEditing && (
            <button
              type="button"
              data-no-card-drag="true"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={toggleExpand}
              className="flex h-5 w-5 items-center justify-center rounded-md text-[#515154] transition hover:bg-black/[0.07] hover:text-[#1d1d1f]"
              title={isExpanded ? '收起全文' : '展开显示全部富文本'}
            >
              <RotatingTriangle expanded={isExpanded} />
            </button>
          )}

          <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${theme.badgeBg}`}>
            {KIND_LABELS[card.kind]}
          </span>

          {/* Color Dots */}
          <div
            data-no-card-drag="true"
            className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100"
          >
            {(['emerald', 'sky', 'amber', 'violet'] as CardColor[]).map((c) => (
              <button
                key={c}
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onUpdate(card.id, { color: c });
                }}
                className={`h-2.5 w-2.5 rounded-full ${COLOR_STYLES[c].dot} ${
                  card.color === c ? 'ring-1 ring-black/40' : 'opacity-45 hover:opacity-100'
                }`}
                title="切换卡片颜色"
              />
            ))}
          </div>
        </div>

        {/* Action Buttons */}
        <div data-no-card-drag="true" className="flex items-center gap-0.5">
          {canJumpToSource && (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onJumpToSource(card);
              }}
              className="rounded-full p-1.5 text-[#6e6e73] transition hover:bg-black/[0.07] hover:text-[#0071e3]"
              title="定位并高亮左侧原文句子"
            >
              <LocateFixed className="h-3.5 w-3.5" />
            </button>
          )}

          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              if (isEditing) {
                saveEdit();
              } else {
                onStartEdit(card.id);
              }
            }}
            className={`rounded-full p-1.5 transition ${
              isEditing
                ? 'bg-[#1d1d1f] text-white'
                : 'text-[#6e6e73] hover:bg-black/[0.07] hover:text-[#1d1d1f]'
            }`}
            title={isEditing ? '保存编辑' : '编辑小标题与批注（支持 Markdown 与链接）'}
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onDelete(card.id);
            }}
            className="rounded-full p-1.5 text-[#6e6e73] transition hover:bg-red-500/10 hover:text-red-600"
            title="删除此卡片"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Body: Edit Form vs Rich Display */}
      {isEditing ? (
        <div
          data-no-card-drag="true"
          className="select-text space-y-2 pt-0.5"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          onKeyUp={(e) => e.stopPropagation()}
        >
          {card.kind === 'excerpt' && (
            <div>
              <label className="mb-0.5 block text-[10px] font-medium text-[#86868b]">
                摘录原文（支持 Markdown 与超链接）
              </label>
              <textarea
                rows={2}
                value={editQuote}
                onChange={(e) => setEditQuote(e.target.value)}
                className="select-text w-full rounded-xl border border-black/15 bg-[#f5f5f7] px-2.5 py-1.5 text-xs leading-relaxed text-[#1d1d1f] outline-none focus:border-[#0071e3] focus:bg-white"
              />
            </div>
          )}

          <div>
            <label className="mb-0.5 block text-[10px] font-medium text-[#86868b]">
              卡片小标题（选填）
            </label>
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              onKeyDown={(e) => {
                e.stopPropagation();
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  e.preventDefault();
                  saveEdit();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  onStartEdit(null);
                }
              }}
              placeholder="例如：核心论据 / 公式条件…"
              className="select-text w-full rounded-xl border border-black/15 bg-[#f5f5f7] px-2.5 py-1.5 text-xs font-semibold text-[#1d1d1f] outline-none focus:border-[#0071e3] focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-0.5 block text-[10px] font-medium text-[#86868b]">
              批注笔记（支持 **加粗**、列表、代码块与 https:// 链接）
            </label>
            <textarea
              ref={noteTextareaRef}
              rows={4}
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              onKeyDown={(e) => {
                e.stopPropagation();
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  e.preventDefault();
                  saveEdit();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  onStartEdit(null);
                }
              }}
              placeholder="输入思考归纳，支持 Markdown 与链接…"
              className="select-text w-full rounded-xl border border-black/15 bg-[#f5f5f7] px-2.5 py-1.5 text-xs leading-relaxed text-[#1d1d1f] outline-none focus:border-[#0071e3] focus:bg-white"
            />
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-[10px] text-[#86868b]">Ctrl+Enter 保存</span>
            <div className="flex gap-1.5">
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onStartEdit(null);
                }}
                className="rounded-full bg-black/[0.06] px-3 py-1 text-[11px] font-medium text-[#6e6e73] hover:bg-black/10"
              >
                取消
              </button>
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  saveEdit();
                }}
                className="flex items-center gap-1 rounded-full bg-[#1d1d1f] px-3 py-1 text-[11px] font-medium text-white hover:bg-[#333336]"
              >
                <Check className="h-3 w-3" />
                保存
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="min-w-0 [overflow-wrap:anywhere] break-words">
          {card.kind === 'excerpt' ? (
            <>
              {displayTitle && (
                <div className="mb-1.5 text-[12.5px] font-semibold leading-snug text-[#1d1d1f] [overflow-wrap:anywhere] break-words">
                  {renderInlineRichText(displayTitle, `ttl_${card.id}`)}
                </div>
              )}

              {card.quote && (
                <div
                  className={`relative border-l-2 border-amber-500/85 pl-2.5 text-[12px] text-[#1d1d1f] ${
                    isExpanded ? 'select-text' : 'max-h-[104px] overflow-hidden'
                  }`}
                >
                  <RichTextView markdown={card.quote} />
                  {!isExpanded && needsRichCollapse(card.quote) && (
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-7 bg-gradient-to-t from-white/95 to-transparent" />
                  )}
                </div>
              )}

              {card.content ? (
                <div
                  className={`relative mt-2 rounded-xl bg-[#f5f5f7] px-2.5 py-1.5 text-[11.5px] text-[#424245] ${
                    isExpanded ? 'select-text' : 'max-h-[88px] overflow-hidden'
                  }`}
                >
                  <RichTextView markdown={card.content} />
                  {!isExpanded && needsRichCollapse(card.content) && (
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-[#f5f5f7] to-transparent" />
                  )}
                </div>
              ) : (
                <div
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onStartEdit(card.id);
                  }}
                  className="mt-1.5 cursor-text text-[10.5px] text-[#a1a1a6] transition hover:text-[#6e6e73]"
                >
                  点击或双击此处添加批注…
                </div>
              )}
            </>
          ) : (
            <>
              {card.quote && (
                <div className="mb-2 line-clamp-2 rounded-xl border-l-2 border-black/20 bg-black/[0.035] px-2.5 py-1 text-[11px] leading-snug text-[#515154] [overflow-wrap:anywhere] break-words">
                  “{renderInlineRichText(card.quote, `qt_${card.id}`)}”
                </div>
              )}

              {displayTitle && (
                <div className="mb-1.5 text-[12.5px] font-semibold leading-snug tracking-tight text-[#1d1d1f] [overflow-wrap:anywhere] break-words">
                  {renderInlineRichText(displayTitle, `ttl_${card.id}`)}
                </div>
              )}

              {card.status === 'streaming' && !card.content ? (
                <div className="flex items-center gap-1.5 py-1 text-[11px] text-[#6e6e73]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#1d1d1f]" />
                  <span>正在同步左侧回答…</span>
                </div>
              ) : card.content ? (
                <div
                  className={`relative text-[11.5px] text-[#424245] ${
                    isExpanded ? 'select-text' : 'max-h-[96px] overflow-hidden'
                  }`}
                >
                  <RichTextView markdown={card.content} />
                  {!isExpanded && needsRichCollapse(card.content) && (
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-7 bg-gradient-to-t from-white/95 to-transparent" />
                  )}
                </div>
              ) : (
                <div
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onStartEdit(card.id);
                  }}
                  className="cursor-text py-1 text-[11px] text-[#a1a1a6] hover:text-[#6e6e73]"
                >
                  点击编写便签内容…
                </div>
              )}
            </>
          )}

          {/* Explicit Rotating Disclosure Triangle Toggle Bar */}
          {isCollapsible && (
            <button
              type="button"
              data-no-card-drag="true"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={toggleExpand}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-black/[0.045] px-2.5 py-1 text-[10.5px] font-medium text-[#424245] transition hover:bg-black/[0.08] hover:text-[#1d1d1f]"
            >
              <RotatingTriangle expanded={isExpanded} className="text-[#1d1d1f]" />
              <span>{isExpanded ? '收起全文' : '展开全部富文本'}</span>
            </button>
          )}
        </div>
      )}

      {/* Footer */}
      {!isEditing && (
        <div data-no-card-drag="true" className="mt-2.5 border-t border-black/[0.05] pt-2">
          {!askingOpen ? (
            <div className="flex items-center justify-between">
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  setAskingOpen(true);
                }}
                className="flex items-center gap-1 rounded-full bg-black/[0.05] px-2.5 py-0.5 text-[10.5px] font-medium text-[#6e6e73] transition hover:bg-black/10 hover:text-[#1d1d1f]"
              >
                <GitBranchPlus className="h-3 w-3" />
                <span>追问</span>
              </button>
              <span className="text-[10px] text-[#a1a1a6]">左键拖圆点连线</span>
            </div>
          ) : (
            <div
              className="select-text flex items-center gap-1.5"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              onDoubleClick={(e) => e.stopPropagation()}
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
                placeholder={isStreamingGlobal ? '等待回答完成…' : '输入问题，回车连出新卡…'}
                className="select-text flex-1 rounded-full border border-black/15 bg-[#f5f5f7] px-3 py-1 text-[11px] text-[#1d1d1f] placeholder-[#86868b] outline-none focus:bg-white"
              />
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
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
