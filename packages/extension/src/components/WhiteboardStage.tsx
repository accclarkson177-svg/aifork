import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize, Minus, Plus } from 'lucide-react';
import type { AnchorSide, CanvasCard, CanvasLink } from '../core/canvas-store';
import { WhiteboardCard } from './CanvasCardNode';

interface WhiteboardStageProps {
  cards: CanvasCard[];
  links: CanvasLink[];
  activeCardId: string | null;
  editingCardId: string | null;
  isStreamingGlobal: boolean;
  onSelectCard: (id: string | null) => void;
  onStartEditCard: (id: string | null) => void;
  onUpdateCard: (id: string, patch: Partial<CanvasCard>) => void;
  onMoveCard: (id: string, pos: { x: number; y: number }) => void;
  onDeleteCard: (id: string) => void;
  onAddLink: (source: string, sourceSide: AnchorSide, target: string, targetSide: AnchorSide) => void;
  onDeleteLink: (linkId: string) => void;
  onJumpToSource: (card: CanvasCard) => void;
  onForkAskCard: (card: CanvasCard, question: string) => void;
  emptyOverlay?: React.ReactNode;
}

interface CardDimensions {
  w: number;
  h: number;
}

interface WireDraft {
  fromCardId: string;
  fromSide: AnchorSide;
  toWorldX: number;
  toWorldY: number;
  snapCardId: string | null;
  snapSide: AnchorSide | null;
}

const DEFAULT_DIM: CardDimensions = { w: 284, h: 148 };

function getAnchorPoint(
  card: CanvasCard,
  dim: CardDimensions,
  side: AnchorSide
): { x: number; y: number } {
  const { x, y } = card.position;
  const { w, h } = dim;
  switch (side) {
    case 'top':
      return { x: x + w / 2, y };
    case 'right':
      return { x: x + w, y: y + h / 2 };
    case 'bottom':
      return { x: x + w / 2, y: y + h };
    case 'left':
      return { x, y: y + h / 2 };
  }
}

function getControlOffset(side: AnchorSide, dist: number): { dx: number; dy: number } {
  const offset = Math.min(140, Math.max(48, dist * 0.42));
  switch (side) {
    case 'top':
      return { dx: 0, dy: -offset };
    case 'right':
      return { dx: offset, dy: 0 };
    case 'bottom':
      return { dx: 0, dy: offset };
    case 'left':
      return { dx: -offset, dy: 0 };
  }
}

function buildBezierPath(
  p1: { x: number; y: number },
  side1: AnchorSide,
  p2: { x: number; y: number },
  side2: AnchorSide
): { d: string; midX: number; midY: number } {
  const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
  const c1 = getControlOffset(side1, dist);
  const c2 = getControlOffset(side2, dist);

  const cp1x = p1.x + c1.dx;
  const cp1y = p1.y + c1.dy;
  const cp2x = p2.x + c2.dx;
  const cp2y = p2.y + c2.dy;

  // Cubic Bezier midpoint at t = 0.5
  const midX = 0.125 * p1.x + 0.375 * cp1x + 0.375 * cp2x + 0.125 * p2.x;
  const midY = 0.125 * p1.y + 0.375 * cp1y + 0.375 * cp2y + 0.125 * p2.y;

  return {
    d: `M ${p1.x} ${p1.y} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`,
    midX,
    midY
  };
}

function inferOppositeSide(dx: number, dy: number): AnchorSide {
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0 ? 'left' : 'right';
  }
  return dy >= 0 ? 'top' : 'bottom';
}

export const WhiteboardStage: React.FC<WhiteboardStageProps> = ({
  cards,
  links,
  activeCardId,
  editingCardId,
  isStreamingGlobal,
  onSelectCard,
  onStartEditCard,
  onUpdateCard,
  onMoveCard,
  onDeleteCard,
  onAddLink,
  onDeleteLink,
  onJumpToSource,
  onForkAskCard,
  emptyOverlay
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const [dims, setDims] = useState<Record<string, CardDimensions>>({});

  const [viewport, setViewport] = useState<{ x: number; y: number; zoom: number }>({
    x: 24,
    y: 24,
    zoom: 0.95
  });
  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;

  const [panning, setPanning] = useState(false);
  const [selectedLinkId, setSelectedLinkId] = useState<string | null>(null);
  const [wireDraft, setWireDraft] = useState<WireDraft | null>(null);

  // Measure actual card heights cleanly
  const registerCardEl = useCallback((id: string, el: HTMLDivElement | null) => {
    if (el) {
      cardElsRef.current.set(id, el);
    } else {
      cardElsRef.current.delete(id);
    }
  }, []);

  useEffect(() => {
    const nextDims: Record<string, CardDimensions> = {};
    cards.forEach((c) => {
      const el = cardElsRef.current.get(c.id);
      if (el) {
        nextDims[c.id] = { w: el.offsetWidth || 284, h: el.offsetHeight || 148 };
      }
    });
    setDims(nextDims);
  }, [cards, editingCardId]);

  // Delete selected link with Backspace / Delete key
  useEffect(() => {
    if (!selectedLinkId) return;
    const onKey = (e: KeyboardEvent) => {
      if (editingCardId) return;
      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        onDeleteLink(selectedLinkId);
        setSelectedLinkId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedLinkId, editingCardId, onDeleteLink]);

  const screenToWorld = useCallback((clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    const vp = viewportRef.current;
    return {
      x: (clientX - rect.left - vp.x) / vp.zoom,
      y: (clientY - rect.top - vp.y) / vp.zoom
    };
  }, []);

  // Hard-wired Wheel -> Cursor-centered Zoom (registered natively with { passive: false } to avoid Chrome passive listener errors!)
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const onNativeWheel = (e: WheelEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-scrollable-card-text="true"]')) {
        return;
      }
      e.preventDefault();
      const rect = stage.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      setViewport((prev) => {
        const factor = Math.exp(-e.deltaY * 0.0014);
        const nextZoom = Math.min(2.2, Math.max(0.25, prev.zoom * factor));
        const ratio = nextZoom / prev.zoom;
        return {
          x: mx - (mx - prev.x) * ratio,
          y: my - (my - prev.y) * ratio,
          zoom: nextZoom
        };
      });
    };

    stage.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onNativeWheel);
  }, []);

  // Start camera pan (triggered by Right-click drag ANYWHERE, Middle-click drag, or Left-click drag on empty background)
  const beginCameraPan = (e: React.PointerEvent<HTMLDivElement>) => {
    const stage = stageRef.current;
    if (!stage) return;

    stage.setPointerCapture(e.pointerId);
    setPanning(true);

    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const startVpX = viewportRef.current.x;
    const startVpY = viewportRef.current.y;

    const onMove = (moveEvt: PointerEvent) => {
      setViewport((prev) => ({
        ...prev,
        x: startVpX + (moveEvt.clientX - startClientX),
        y: startVpY + (moveEvt.clientY - startClientY)
      }));
    };

    const onUp = (upEvt: PointerEvent) => {
      try {
        stage.releasePointerCapture(upEvt.pointerId);
      } catch {
        // ignore
      }
      setPanning(false);
      stage.removeEventListener('pointermove', onMove);
      stage.removeEventListener('pointerup', onUp);
      stage.removeEventListener('pointercancel', onUp);
    };

    stage.addEventListener('pointermove', onMove);
    stage.addEventListener('pointerup', onUp);
    stage.addEventListener('pointercancel', onUp);
  };

  // Hard-wired Right-click / Middle-click anywhere -> Camera Pan!
  const handleStagePointerDownCapture = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button === 2 || e.button === 1) {
      e.preventDefault();
      e.stopPropagation();
      beginCameraPan(e);
    }
  };

  // Left-click ONLY on empty background -> clear selection & pan
  const handleStageBackgroundPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if (e.target !== e.currentTarget) return;
    setSelectedLinkId(null);
    onSelectCard(null);
    if (editingCardId) {
      onStartEditCard(null);
    }
    beginCameraPan(e);
  };

  // Hard-wired Left-click on ANY 4-side card dot -> Wire Drag & Magnetic Snap!
  const handleStartWireDrag = useCallback(
    (fromCardId: string, fromSide: AnchorSide, e: React.PointerEvent) => {
      const stage = stageRef.current;
      if (!stage) return;

      const startWorld = screenToWorld(e.clientX, e.clientY);
      let latestDraft: WireDraft = {
        fromCardId,
        fromSide,
        toWorldX: startWorld.x,
        toWorldY: startWorld.y,
        snapCardId: null,
        snapSide: null
      };
      setWireDraft(latestDraft);
      setSelectedLinkId(null);

      stage.setPointerCapture(e.pointerId);

      const onMove = (moveEvt: PointerEvent) => {
        const pt = screenToWorld(moveEvt.clientX, moveEvt.clientY);
        let bestCardId: string | null = null;
        let bestSide: AnchorSide | null = null;
        let bestDist = Infinity;

        // Magnetic snap check against all other cards (with 28px halo padding)
        for (const c of cards) {
          if (c.id === fromCardId) continue;
          const el = cardElsRef.current.get(c.id);
          const d: CardDimensions = el
            ? { w: el.offsetWidth || 284, h: el.offsetHeight || 148 }
            : DEFAULT_DIM;

          const halo = 28;
          const insideHalo =
            pt.x >= c.position.x - halo &&
            pt.x <= c.position.x + d.w + halo &&
            pt.y >= c.position.y - halo &&
            pt.y <= c.position.y + d.h + halo;

          if (!insideHalo) continue;

          (['left', 'right', 'top', 'bottom'] as AnchorSide[]).forEach((candidateSide) => {
            const anchor = getAnchorPoint(c, d, candidateSide);
            const dist = Math.hypot(pt.x - anchor.x, pt.y - anchor.y);
            if (dist < bestDist) {
              bestDist = dist;
              bestCardId = c.id;
              bestSide = candidateSide;
            }
          });
        }

        if (bestCardId && bestSide) {
          const snapCard = cards.find((c) => c.id === bestCardId)!;
          const el = cardElsRef.current.get(bestCardId);
          const d: CardDimensions = el
            ? { w: el.offsetWidth || 284, h: el.offsetHeight || 148 }
            : DEFAULT_DIM;
          const snappedPt = getAnchorPoint(snapCard, d, bestSide);
          latestDraft = {
            fromCardId,
            fromSide,
            toWorldX: snappedPt.x,
            toWorldY: snappedPt.y,
            snapCardId: bestCardId,
            snapSide: bestSide
          };
        } else {
          latestDraft = {
            fromCardId,
            fromSide,
            toWorldX: pt.x,
            toWorldY: pt.y,
            snapCardId: null,
            snapSide: null
          };
        }

        setWireDraft(latestDraft);
      };

      const onUp = (upEvt: PointerEvent) => {
        try {
          stage.releasePointerCapture(upEvt.pointerId);
        } catch {
          // ignore
        }
        stage.removeEventListener('pointermove', onMove);
        stage.removeEventListener('pointerup', onUp);
        stage.removeEventListener('pointercancel', onUp);

        if (latestDraft.snapCardId && latestDraft.snapSide) {
          onAddLink(
            latestDraft.fromCardId,
            latestDraft.fromSide,
            latestDraft.snapCardId,
            latestDraft.snapSide
          );
        }
        setWireDraft(null);
      };

      stage.addEventListener('pointermove', onMove);
      stage.addEventListener('pointerup', onUp);
      stage.addEventListener('pointercancel', onUp);
    },
    [cards, screenToWorld, onAddLink]
  );

  const fitAllCards = () => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || cards.length === 0) {
      setViewport({ x: 24, y: 24, zoom: 0.95 });
      return;
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    cards.forEach((c) => {
      const d = dims[c.id] || DEFAULT_DIM;
      minX = Math.min(minX, c.position.x);
      minY = Math.min(minY, c.position.y);
      maxX = Math.max(maxX, c.position.x + d.w);
      maxY = Math.max(maxY, c.position.y + d.h);
    });

    const contentW = Math.max(320, maxX - minX + 120);
    const contentH = Math.max(240, maxY - minY + 120);
    const nextZoom = Math.min(1.15, Math.max(0.3, Math.min(rect.width / contentW, rect.height / contentH)));

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    setViewport({
      zoom: nextZoom,
      x: rect.width / 2 - centerX * nextZoom,
      y: rect.height / 2 - centerY * nextZoom
    });
  };

  const cardMap = new Map(cards.map((c) => [c.id, c]));

  return (
    <div
      ref={stageRef}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDownCapture={handleStagePointerDownCapture}
      onPointerDown={handleStageBackgroundPointerDown}
      style={{
        backgroundImage: 'radial-gradient(#c7c7cc 1.25px, transparent 1.25px)',
        backgroundSize: `${20 * viewport.zoom}px ${20 * viewport.zoom}px`,
        backgroundPosition: `${viewport.x}px ${viewport.y}px`,
        touchAction: 'none'
      }}
      className={`relative h-full w-full overflow-hidden bg-[#f5f5f7] ${
        panning ? 'cursor-grabbing' : 'cursor-default'
      }`}
    >
      {emptyOverlay}

      {/* Transformed Infinite World Layer */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: 0,
          height: 0,
          transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
          transformOrigin: '0 0'
        }}
      >
        {/* SVG Edges Layer */}
        <svg
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '1px',
            height: '1px',
            overflow: 'visible',
            pointerEvents: 'none',
            zIndex: 5
          }}
        >
          <defs>
            <marker
              id="aifork-arrow"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6.5"
              markerHeight="6.5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#1d1d1f" />
            </marker>
            <marker
              id="aifork-arrow-dashed"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6.5"
              markerHeight="6.5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#86868b" />
            </marker>
            <marker
              id="aifork-arrow-selected"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6.5"
              markerHeight="6.5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#0071e3" />
            </marker>
          </defs>

          {links.map((link) => {
            const src = cardMap.get(link.source);
            const tgt = cardMap.get(link.target);
            if (!src || !tgt) return null;

            const srcDim = dims[src.id] || DEFAULT_DIM;
            const tgtDim = dims[tgt.id] || DEFAULT_DIM;
            const p1 = getAnchorPoint(src, srcDim, link.sourceSide || 'right');
            const p2 = getAnchorPoint(tgt, tgtDim, link.targetSide || 'left');
            const { d, midX, midY } = buildBezierPath(
              p1,
              link.sourceSide || 'right',
              p2,
              link.targetSide || 'left'
            );
            const isSelected = selectedLinkId === link.id;

            return (
              <g key={link.id}>
                {/* Wide transparent hit area for effortless clicking */}
                <path
                  d={d}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={18}
                  style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
                  onPointerDown={(e) => {
                    if (e.button !== 0) return;
                    e.stopPropagation();
                    setSelectedLinkId(link.id);
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    onDeleteLink(link.id);
                  }}
                />
                <path
                  d={d}
                  fill="none"
                  stroke={isSelected ? '#0071e3' : link.dashed ? '#86868b' : '#1d1d1f'}
                  strokeWidth={isSelected ? 2.6 : 1.8}
                  strokeDasharray={link.dashed ? '5 4' : undefined}
                  markerEnd={
                    isSelected
                      ? 'url(#aifork-arrow-selected)'
                      : link.dashed
                        ? 'url(#aifork-arrow-dashed)'
                        : 'url(#aifork-arrow)'
                  }
                  style={{ pointerEvents: 'none' }}
                />

                {/* One-click Delete Pill right on the selected arrow */}
                {isSelected && (
                  <g
                    transform={`translate(${midX}, ${midY})`}
                    style={{ pointerEvents: 'all', cursor: 'pointer' }}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onDeleteLink(link.id);
                      setSelectedLinkId(null);
                    }}
                  >
                    <circle r={11} fill="#ef4444" stroke="#ffffff" strokeWidth={2} />
                    <path
                      d="M -3.5 -3.5 L 3.5 3.5 M 3.5 -3.5 L -3.5 3.5"
                      stroke="#ffffff"
                      strokeWidth={1.8}
                      strokeLinecap="round"
                    />
                  </g>
                )}
              </g>
            );
          })}

          {/* Live Wire Drag Preview */}
          {wireDraft &&
            (() => {
              const src = cardMap.get(wireDraft.fromCardId);
              if (!src) return null;
              const srcDim = dims[src.id] || DEFAULT_DIM;
              const p1 = getAnchorPoint(src, srcDim, wireDraft.fromSide);
              const p2 = { x: wireDraft.toWorldX, y: wireDraft.toWorldY };
              const endSide =
                wireDraft.snapSide || inferOppositeSide(p2.x - p1.x, p2.y - p1.y);
              const { d } = buildBezierPath(p1, wireDraft.fromSide, p2, endSide);

              return (
                <path
                  d={d}
                  fill="none"
                  stroke="#0071e3"
                  strokeWidth={2.3}
                  strokeDasharray={wireDraft.snapCardId ? undefined : '5 4'}
                  markerEnd="url(#aifork-arrow-selected)"
                />
              );
            })()}
        </svg>

        {/* Cards Layer */}
        {cards.map((card) => (
          <WhiteboardCard
            key={card.id}
            card={card}
            isActive={activeCardId === card.id}
            isDropTarget={wireDraft?.snapCardId === card.id}
            snapSide={wireDraft?.snapCardId === card.id ? wireDraft.snapSide : null}
            isEditing={editingCardId === card.id}
            isStreamingGlobal={isStreamingGlobal}
            zoom={viewport.zoom}
            registerCardEl={registerCardEl}
            onSelect={(id) => {
              setSelectedLinkId(null);
              onSelectCard(id);
            }}
            onStartEdit={onStartEditCard}
            onUpdate={onUpdateCard}
            onDelete={onDeleteCard}
            onJumpToSource={onJumpToSource}
            onForkAsk={onForkAskCard}
            onMoveCard={onMoveCard}
            onStartWireDrag={handleStartWireDrag}
          />
        ))}
      </div>

      {/* Bottom-left Native Zoom Controls */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute bottom-3 left-3 z-30 flex items-center gap-1 rounded-full border border-black/10 bg-white/95 p-1 shadow-md backdrop-blur"
      >
        <button
          type="button"
          onClick={() =>
            setViewport((v) => ({ ...v, zoom: Math.max(0.25, Number((v.zoom - 0.15).toFixed(2))) }))
          }
          className="rounded-full p-1.5 text-[#1d1d1f] hover:bg-black/[0.06]"
          title="缩小"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setViewport((v) => ({ ...v, zoom: 1 }))}
          className="min-w-[44px] px-1 text-center text-[11px] font-medium text-[#6e6e73] hover:text-[#1d1d1f]"
          title="重置 100% 缩放"
        >
          {Math.round(viewport.zoom * 100)}%
        </button>
        <button
          type="button"
          onClick={() =>
            setViewport((v) => ({ ...v, zoom: Math.min(2.2, Number((v.zoom + 0.15).toFixed(2))) }))
          }
          className="rounded-full p-1.5 text-[#1d1d1f] hover:bg-black/[0.06]"
          title="放大"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
        <div className="mx-0.5 h-3.5 w-[1px] bg-black/10" />
        <button
          type="button"
          onClick={fitAllCards}
          className="rounded-full p-1.5 text-[#1d1d1f] hover:bg-black/[0.06]"
          title="居中适配全部卡片"
        >
          <Maximize className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Bottom-right Visual Legend: Solid Arrow vs Dashed Arrow */}
      <div className="pointer-events-none absolute bottom-3 right-3 z-20 flex flex-wrap items-center gap-2.5 rounded-full border border-black/10 bg-white/95 px-3 py-1.5 text-[11px] text-[#424245] shadow-sm backdrop-blur">
        <span className="inline-flex items-center gap-1.5">
          <svg width="24" height="10" viewBox="0 0 24 10" className="shrink-0">
            <line x1="1" y1="5" x2="18" y2="5" stroke="#1d1d1f" strokeWidth="1.8" />
            <path d="M 16 1.8 L 22.5 5 L 16 8.2 z" fill="#1d1d1f" />
          </svg>
          <span>
            <strong className="font-semibold text-[#1d1d1f]">实线</strong> 分叉追问 / 逻辑关联
          </span>
        </span>
        <span className="h-3 w-px bg-black/10" />
        <span className="inline-flex items-center gap-1.5">
          <svg width="24" height="10" viewBox="0 0 24 10" className="shrink-0">
            <line
              x1="1"
              y1="5"
              x2="18"
              y2="5"
              stroke="#86868b"
              strokeWidth="1.8"
              strokeDasharray="3.5 2.5"
            />
            <path d="M 16 1.8 L 22.5 5 L 16 8.2 z" fill="#86868b" />
          </svg>
          <span>
            <strong className="font-semibold text-[#1d1d1f]">虚线</strong> 原对话先后脉络
          </span>
        </span>
      </div>
    </div>
  );
};
