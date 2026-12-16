import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Maximize, Minus, Plus, RotateCcw, X } from 'lucide-react';
import {
  CARD_DEFAULT_W,
  estimateCardDimensions,
  type AnchorSide,
  type CanvasCard,
  type CanvasLink,
  type CardBoxDim
} from '../core/canvas-store';
import {
  clampBendOutsideCards,
  getControlVector,
  hitTestRoutedWires,
  prepareWireSculptSession,
  routeAllWires,
  type RoutedWire
} from '../core/wire-router';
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
  onUpdateLink: (linkId: string, patch: Partial<CanvasLink>) => void;
  onDeleteLink: (linkId: string) => void;
  onJumpToSource: (card: CanvasCard) => void;
  onForkAskCard: (card: CanvasCard, question: string) => void;
  onDimsChange?: (dims: Record<string, CardBoxDim>) => void;
  onResolveCollisions?: (anchorId: string | null, mode: 'expand' | 'general') => void;
  emptyOverlay?: React.ReactNode;
}

interface WireDraft {
  fromCardId: string;
  fromSide: AnchorSide;
  toWorldX: number;
  toWorldY: number;
  snapCardId: string | null;
  snapSide: AnchorSide | null;
}

const DEFAULT_DIM: CardBoxDim = { w: CARD_DEFAULT_W, h: 156 };

function getRawSidePoint(
  card: CanvasCard,
  dim: CardBoxDim,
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

function buildPreviewBezier(
  p1: { x: number; y: number },
  side1: AnchorSide,
  p2: { x: number; y: number },
  side2: AnchorSide
): string {
  const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
  const c1 = getControlVector(side1, dist);
  const c2 = getControlVector(side2, dist);
  return `M ${p1.x} ${p1.y} C ${p1.x + c1.dx} ${p1.y + c1.dy}, ${p2.x + c2.dx} ${p2.y + c2.dy}, ${p2.x} ${p2.y}`;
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
  onUpdateLink,
  onDeleteLink,
  onJumpToSource,
  onForkAskCard,
  onDimsChange,
  onResolveCollisions,
  emptyOverlay
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const resizeObserverRef = useRef<ResizeObserver | null>(null);

  const [dims, setDims] = useState<Record<string, CardBoxDim>>({});
  const dimsRef = useRef<Record<string, CardBoxDim>>({});

  const onDimsChangeRef = useRef(onDimsChange);
  onDimsChangeRef.current = onDimsChange;

  const onResolveCollisionsRef = useRef(onResolveCollisions);
  onResolveCollisionsRef.current = onResolveCollisions;

  const [viewport, setViewport] = useState<{ x: number; y: number; zoom: number }>({
    x: 24,
    y: 24,
    zoom: 0.95
  });
  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;

  const [panning, setPanning] = useState(false);
  const [hoveredLinkId, setHoveredLinkId] = useState<string | null>(null);
  const [selectedLinkId, setSelectedLinkId] = useState<string | null>(null);
  const [wireDraft, setWireDraft] = useState<WireDraft | null>(null);
  const [sculptState, setSculptState] = useState<{
    linkId: string;
    activeIndex: number;
  } | null>(null);

  const syncAllCardDims = useCallback((checkGrowthCollision: boolean) => {
    const prev = dimsRef.current;
    const next: Record<string, CardBoxDim> = {};
    let changed = false;
    let grownAnchorId: string | null = null;

    cardElsRef.current.forEach((el, id) => {
      const w = el.offsetWidth || CARD_DEFAULT_W;
      const h = el.offsetHeight || 156;
      next[id] = { w, h };

      const old = prev[id];
      if (!old || Math.abs(old.w - w) >= 2 || Math.abs(old.h - h) >= 2) {
        changed = true;
        if (old && h > old.h + 6 && !grownAnchorId) {
          grownAnchorId = id;
        }
      }
    });

    if (Object.keys(prev).length !== Object.keys(next).length) {
      changed = true;
    }

    if (changed) {
      dimsRef.current = next;
      setDims(next);
      onDimsChangeRef.current?.(next);

      if (checkGrowthCollision) {
        onResolveCollisionsRef.current?.(grownAnchorId, grownAnchorId ? 'expand' : 'general');
      }
    }
  }, []);

  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      syncAllCardDims(true);
    });
    resizeObserverRef.current = ro;
    cardElsRef.current.forEach((el) => ro.observe(el));
    return () => {
      ro.disconnect();
      resizeObserverRef.current = null;
    };
  }, [syncAllCardDims]);

  const registerCardEl = useCallback((id: string, el: HTMLDivElement | null) => {
    const prevEl = cardElsRef.current.get(id);
    if (prevEl && prevEl !== el) {
      resizeObserverRef.current?.unobserve(prevEl);
    }
    if (el) {
      cardElsRef.current.set(id, el);
      resizeObserverRef.current?.observe(el);
    } else {
      cardElsRef.current.delete(id);
    }
  }, []);

  useEffect(() => {
    syncAllCardDims(true);
  }, [cards.length, editingCardId, syncAllCardDims]);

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

  // Hard-wired Wheel -> Cursor-centered Zoom
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const onNativeWheel = (e: WheelEvent) => {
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

  // Compute obstacle-avoiding & user-sculpted wire routes
  const routedWires = useMemo(() => routeAllWires(cards, links, dims), [cards, links, dims]);
  const routedWiresRef = useRef(routedWires);
  routedWiresRef.current = routedWires;

  const cardsRef = useRef(cards);
  cardsRef.current = cards;

  const cardMap = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);

  // Left-click empty background -> Camera Pan (Right-click pan removed completely so Right-click is 100% dedicated to wire stretching!)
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

  // Right-click & drag on any solid or dashed wire -> smooth multi-bump stretching following mouse!
  const beginWireSculpt = useCallback(
    (
      routed: RoutedWire,
      pointerId: number,
      clientX: number,
      clientY: number,
      forcedBendIndex?: number
    ) => {
      const stage = stageRef.current;
      if (!stage) return;

      const startWorld = screenToWorld(clientX, clientY);
      const grabRadius = 24 / Math.max(0.35, viewportRef.current.zoom);

      let workingBends: Array<{ x: number; y: number }>;
      let activeIndex: number;

      if (
        typeof forcedBendIndex === 'number' &&
        routed.link.bends &&
        forcedBendIndex >= 0 &&
        forcedBendIndex < routed.link.bends.length
      ) {
        workingBends = routed.link.bends.map((b) => ({ ...b }));
        activeIndex = forcedBendIndex;
      } else {
        const session = prepareWireSculptSession(routed, startWorld, grabRadius);
        workingBends = session.initialBends;
        activeIndex = session.activeIndex;
      }

      let hasDragged = false;
      try {
        stage.setPointerCapture(pointerId);
      } catch {
        // ignore
      }
      setSelectedLinkId(routed.link.id);
      setSculptState({ linkId: routed.link.id, activeIndex });

      const onMove = (moveEvt: PointerEvent) => {
        if (
          !hasDragged &&
          Math.hypot(moveEvt.clientX - clientX, moveEvt.clientY - clientY) < 1
        ) {
          return;
        }
        hasDragged = true;
        const worldPt = screenToWorld(moveEvt.clientX, moveEvt.clientY);
        workingBends = workingBends.map((b, idx) =>
          idx === activeIndex ? { x: Math.round(worldPt.x), y: Math.round(worldPt.y) } : b
        );
        onUpdateLink(routed.link.id, { bends: workingBends });
      };

      const cleanup = (upEvt?: PointerEvent) => {
        if (upEvt) {
          try {
            stage.releasePointerCapture(upEvt.pointerId);
          } catch {
            // ignore
          }
        }
        if (hasDragged) {
          // Ensure released bend handle snaps cleanly outside any card border so it is never hidden under a card
          const safeReleasedBends = workingBends.map((b) =>
            clampBendOutsideCards(b, cardsRef.current, dimsRef.current, 20)
          );
          onUpdateLink(routed.link.id, { bends: safeReleasedBends });
        }
        setSculptState(null);
        window.removeEventListener('pointermove', onMove, true);
        window.removeEventListener('pointerup', cleanup, true);
        window.removeEventListener('pointercancel', cleanup, true);
      };

      window.addEventListener('pointermove', onMove, true);
      window.addEventListener('pointerup', cleanup, true);
      window.addEventListener('pointercancel', cleanup, true);
    },
    [screenToWorld, onUpdateLink]
  );

  // Capture right-clicks ANYWHERE on the stage and mathematically hit-test all wires directly!
  // Zero layer conflicts, zero Chromium 1x1 SVG hit-test culling bugs, zero right-click panning conflict!
  const handleStagePointerDownCapture = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 2) return;

    const target = e.target as HTMLElement | null;
    if (target?.closest('input, textarea')) {
      return;
    }

    const worldPt = screenToWorld(e.clientX, e.clientY);
    const tolerance = 24 / Math.max(0.35, viewportRef.current.zoom);
    const hitWire = hitTestRoutedWires(routedWiresRef.current, worldPt, tolerance);

    e.preventDefault();
    if (hitWire) {
      e.stopPropagation();
      beginWireSculpt(hitWire, e.pointerId, e.clientX, e.clientY);
    }
  };

  // Left-click on stage: first mathematically hit-test wires (to select & show red × delete button),
  // otherwise clear selection and pan canvas with left-drag!
  const handleStageBackgroundPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if (e.target !== e.currentTarget) return;

    const worldPt = screenToWorld(e.clientX, e.clientY);
    const tolerance = 16 / Math.max(0.35, viewportRef.current.zoom);
    const hitWire = hitTestRoutedWires(routedWiresRef.current, worldPt, tolerance);

    if (hitWire) {
      e.stopPropagation();
      setSelectedLinkId(hitWire.link.id);
      onSelectCard(null);
      return;
    }

    setSelectedLinkId(null);
    onSelectCard(null);
    if (editingCardId) {
      onStartEditCard(null);
    }
    beginCameraPan(e);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (panning || sculptState || wireDraft) return;
    if (e.target !== e.currentTarget) {
      if (hoveredLinkId) setHoveredLinkId(null);
      return;
    }
    const worldPt = screenToWorld(e.clientX, e.clientY);
    const tolerance = 18 / Math.max(0.35, viewportRef.current.zoom);
    const hit = hitTestRoutedWires(routedWiresRef.current, worldPt, tolerance);
    const nextHover = hit ? hit.link.id : null;
    if (nextHover !== hoveredLinkId) {
      setHoveredLinkId(nextHover);
    }
  };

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

        for (const c of cards) {
          if (c.id === fromCardId) continue;
          const el = cardElsRef.current.get(c.id);
          const d: CardBoxDim = el
            ? { w: el.offsetWidth || CARD_DEFAULT_W, h: el.offsetHeight || 156 }
            : DEFAULT_DIM;

          const halo = 28;
          const insideHalo =
            pt.x >= c.position.x - halo &&
            pt.x <= c.position.x + d.w + halo &&
            pt.y >= c.position.y - halo &&
            pt.y <= c.position.y + d.h + halo;

          if (!insideHalo) continue;

          (['left', 'right', 'top', 'bottom'] as AnchorSide[]).forEach((candidateSide) => {
            const anchor = getRawSidePoint(c, d, candidateSide);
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
          const d: CardBoxDim = el
            ? { w: el.offsetWidth || CARD_DEFAULT_W, h: el.offsetHeight || 156 }
            : DEFAULT_DIM;
          const snappedPt = getRawSidePoint(snapCard, d, bestSide);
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
      const d = dims[c.id] || estimateCardDimensions(c);
      minX = Math.min(minX, c.position.x);
      minY = Math.min(minY, c.position.y);
      maxX = Math.max(maxX, c.position.x + d.w);
      maxY = Math.max(maxY, c.position.y + d.h);
    });

    links.forEach((l) => {
      l.bends?.forEach((b) => {
        minX = Math.min(minX, b.x - 24);
        minY = Math.min(minY, b.y - 24);
        maxX = Math.max(maxX, b.x + 24);
        maxY = Math.max(maxY, b.y + 24);
      });
    });

    const contentW = Math.max(320, maxX - minX + 120);
    const contentH = Math.max(240, maxY - minY + 120);
    const nextZoom = Math.min(
      1.15,
      Math.max(0.28, Math.min(rect.width / contentW, rect.height / contentH))
    );

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    setViewport({
      zoom: nextZoom,
      x: rect.width / 2 - centerX * nextZoom,
      y: rect.height / 2 - centerY * nextZoom
    });
  };

  const selectedRoutedWire = useMemo(
    () => routedWires.find((rw) => rw.link.id === selectedLinkId) || null,
    [routedWires, selectedLinkId]
  );

  const activeSculptRoutedWire = useMemo(
    () =>
      sculptState
        ? routedWires.find((rw) => rw.link.id === sculptState.linkId) || null
        : null,
    [routedWires, sculptState]
  );

  const handleControlsWire = activeSculptRoutedWire || selectedRoutedWire;

  return (
    <div
      ref={stageRef}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDownCapture={handleStagePointerDownCapture}
      onPointerDown={handleStageBackgroundPointerDown}
      onPointerMove={handleStagePointerMove}
      onDoubleClick={(e) => {
        if (e.target !== e.currentTarget) return;
        const worldPt = screenToWorld(e.clientX, e.clientY);
        const hit = hitTestRoutedWires(
          routedWiresRef.current,
          worldPt,
          16 / Math.max(0.35, viewportRef.current.zoom)
        );
        if (hit) {
          onDeleteLink(hit.link.id);
          setSelectedLinkId(null);
        }
      }}
      style={{
        backgroundImage: 'radial-gradient(#c7c7cc 1.25px, transparent 1.25px)',
        backgroundSize: `${20 * viewport.zoom}px ${20 * viewport.zoom}px`,
        backgroundPosition: `${viewport.x}px ${viewport.y}px`,
        touchAction: 'none'
      }}
      className={`relative h-full w-full overflow-hidden bg-[#f5f5f7] ${
        sculptState || panning
          ? 'cursor-grabbing'
          : hoveredLinkId
            ? 'cursor-pointer'
            : 'cursor-default'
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
        {/* Pure Visual SVG Edges Layer (Hit-testing is handled mathematically in world space!) */}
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
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#515154" />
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

          {routedWires.map(({ link, d }) => {
            const isSelected = selectedLinkId === link.id;
            const isSculpting = sculptState?.linkId === link.id;
            const isHovered = hoveredLinkId === link.id;
            const highlightBlue = isSelected || isSculpting || isHovered;

            return (
              <path
                key={link.id}
                d={d}
                fill="none"
                stroke={highlightBlue ? '#0071e3' : link.dashed ? '#515154' : '#1d1d1f'}
                strokeWidth={isSelected || isSculpting ? 2.7 : isHovered ? 2.3 : 1.85}
                strokeDasharray={link.dashed ? '6 4' : undefined}
                markerEnd={
                  highlightBlue
                    ? 'url(#aifork-arrow-selected)'
                    : link.dashed
                      ? 'url(#aifork-arrow-dashed)'
                      : 'url(#aifork-arrow)'
                }
              />
            );
          })}

          {/* Live Manual Wire Creation Drag Preview (Dashed, since manual custom connections are dashed!) */}
          {wireDraft &&
            (() => {
              const src = cardMap.get(wireDraft.fromCardId);
              if (!src) return null;
              const srcDim = dims[src.id] || DEFAULT_DIM;
              const p1 = getRawSidePoint(src, srcDim, wireDraft.fromSide);
              const p2 = { x: wireDraft.toWorldX, y: wireDraft.toWorldY };
              const endSide =
                wireDraft.snapSide || inferOppositeSide(p2.x - p1.x, p2.y - p1.y);
              const d = buildPreviewBezier(p1, wireDraft.fromSide, p2, endSide);

              return (
                <path
                  d={d}
                  fill="none"
                  stroke="#0071e3"
                  strokeWidth={2.3}
                  strokeDasharray="6 4"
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
            onDragEndCard={(movedId) => onResolveCollisionsRef.current?.(movedId, 'general')}
            onStartWireDrag={handleStartWireDrag}
          />
        ))}

        {/* Top-Layer HTML Wire Bend Handles & Delete/Reset Controls (zIndex 45 — NEVER blocked by SVG bounds or cards!) */}
        {handleControlsWire && (
          <>
            {handleControlsWire.link.bends?.map((b, bIdx) => {
              const isAct =
                sculptState?.linkId === handleControlsWire.link.id &&
                sculptState.activeIndex === bIdx;
              return (
                <div
                  key={`bend_html_${handleControlsWire.link.id}_${bIdx}`}
                  onPointerDown={(e) => {
                    if (e.button === 0 || e.button === 2) {
                      e.preventDefault();
                      e.stopPropagation();
                      beginWireSculpt(
                        handleControlsWire,
                        e.pointerId,
                        e.clientX,
                        e.clientY,
                        bIdx
                      );
                    }
                  }}
                  style={{
                    position: 'absolute',
                    left: `${b.x}px`,
                    top: `${b.y}px`,
                    transform: 'translate(-50%, -50%)',
                    zIndex: 44
                  }}
                  title="按住拖动可微调此处凹凸弧度"
                  className={`flex h-4 w-4 cursor-grab items-center justify-center rounded-full border-2 border-[#0071e3] shadow-sm transition-transform active:cursor-grabbing ${
                    isAct ? 'scale-125 bg-[#0071e3]' : 'bg-white hover:scale-125'
                  }`}
                />
              );
            })}

            {selectedRoutedWire && !sculptState && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                style={{
                  position: 'absolute',
                  left: `${selectedRoutedWire.midX}px`,
                  top: `${selectedRoutedWire.midY}px`,
                  transform: 'translate(-50%, -50%)',
                  zIndex: 46
                }}
                className="flex items-center gap-1"
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteLink(selectedRoutedWire.link.id);
                    setSelectedLinkId(null);
                  }}
                  title="删除此连线（或按 Delete）"
                  className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-red-500 text-white shadow-md transition hover:scale-110 hover:bg-red-600"
                >
                  <X className="h-3.5 w-3.5 stroke-[2.5]" />
                </button>

                {Boolean(
                  selectedRoutedWire.link.bends && selectedRoutedWire.link.bends.length > 0
                ) && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateLink(selectedRoutedWire.link.id, { bends: undefined });
                    }}
                    title="重置回算法最优连线形状"
                    className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[#1d1d1f] text-white shadow-md transition hover:scale-110 hover:bg-[#333336]"
                  >
                    <RotateCcw className="h-3 w-3 stroke-[2.2]" />
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Bottom-left Native Zoom Controls */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute bottom-3 left-3 z-30 flex items-center gap-1 rounded-full border border-black/10 bg-white/95 p-1 shadow-md backdrop-blur"
      >
        <button
          type="button"
          onClick={() =>
            setViewport((v) => ({
              ...v,
              zoom: Math.max(0.25, Number((v.zoom - 0.15).toFixed(2)))
            }))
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
            setViewport((v) => ({
              ...v,
              zoom: Math.min(2.2, Number((v.zoom + 0.15).toFixed(2)))
            }))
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

      {/* Bottom-right Visual Legend: Solid Arrow (Conversation) vs Dashed Arrow (Custom) */}
      <div className="pointer-events-none absolute bottom-3 right-3 z-20 flex flex-wrap items-center gap-2.5 rounded-full border border-black/10 bg-white/95 px-3 py-1.5 text-[11px] text-[#424245] shadow-sm backdrop-blur">
        <span className="inline-flex items-center gap-1.5">
          <svg width="24" height="10" viewBox="0 0 24 10" className="shrink-0">
            <line x1="1" y1="5" x2="18" y2="5" stroke="#1d1d1f" strokeWidth="1.8" />
            <path d="M 16 1.8 L 22.5 5 L 16 8.2 z" fill="#1d1d1f" />
          </svg>
          <span>
            <strong className="font-semibold text-[#1d1d1f]">实线</strong> 原对话脉络 / 分叉追问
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
              stroke="#515154"
              strokeWidth="1.8"
              strokeDasharray="3.5 2.5"
            />
            <path d="M 16 1.8 L 22.5 5 L 16 8.2 z" fill="#515154" />
          </svg>
          <span>
            <strong className="font-semibold text-[#1d1d1f]">虚线</strong> 手动自定义连线
          </span>
        </span>
      </div>
    </div>
  );
};
