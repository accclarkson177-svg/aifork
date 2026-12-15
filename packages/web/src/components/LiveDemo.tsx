import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Glass, SegmentedControl } from 'glisse';
import {
  ArrowUpRight,
  BookmarkPlus,
  Check,
  GitBranchPlus,
  LocateFixed,
  Maximize,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  StickyNote,
  Trash2
} from 'lucide-react';

type CardKind = 'qa' | 'excerpt' | 'branch' | 'note';
type CardColor = 'sky' | 'emerald' | 'amber' | 'violet';
type AnchorSide = 'top' | 'right' | 'bottom' | 'left';

interface DemoCard {
  id: string;
  kind: CardKind;
  color: CardColor;
  quote?: string;
  title: string;
  content: string;
  position: { x: number; y: number };
}

interface DemoLink {
  id: string;
  source: string;
  sourceSide: AnchorSide;
  target: string;
  targetSide: AnchorSide;
  dashed?: boolean;
}

const KIND_META: Record<CardKind, { label: string; badge: string }> = {
  qa: { label: '对话轮次', badge: 'bg-[#0071e3]/10 text-[#0071e3]' },
  excerpt: { label: '摘录卡', badge: 'bg-amber-500/15 text-amber-700' },
  branch: { label: '追问卡', badge: 'bg-black/[0.06] text-[#1d1d1f]' },
  note: { label: '便签', badge: 'bg-indigo-500/10 text-indigo-700' }
};

const COLOR_DOTS: Record<CardColor, string> = {
  emerald: 'bg-[#1d1d1f]',
  sky: 'bg-[#0071e3]',
  amber: 'bg-amber-500',
  violet: 'bg-indigo-500'
};

const INITIAL_CARDS: DemoCard[] = [
  {
    id: 'c_qa',
    kind: 'qa',
    color: 'sky',
    title: '第 1 轮：泰勒公式的推导直觉',
    content: '用高次多项式在邻域逼近光滑函数，令各阶导数在展开点逐一对齐。',
    position: { x: 22, y: 28 }
  },
  {
    id: 'c_qa2',
    kind: 'qa',
    color: 'sky',
    title: '第 2 轮：两个余项分别怎么选？',
    content: '全局区间估误差选拉格朗日余项；局部趋近求极限选佩亚诺余项。',
    position: { x: 22, y: 222 }
  },
  {
    id: 'c_exc',
    kind: 'excerpt',
    color: 'amber',
    quote: '拉格朗日中值定理',
    title: '核心误差上界依据',
    content: '批注：证明不等式或估计截断误差上界时必选此项。',
    position: { x: 332, y: 24 }
  },
  {
    id: 'c_br',
    kind: 'branch',
    color: 'emerald',
    quote: '佩亚诺余项 o((x-x₀)ⁿ)',
    title: '求极限时为何优先用佩亚诺余项？',
    content: '只需局部 n 阶可导，高阶无穷小在 x → x₀ 极限化简中最简洁。',
    position: { x: 332, y: 214 }
  }
];

const INITIAL_LINKS: DemoLink[] = [
  {
    id: 'l_turn',
    source: 'c_qa',
    sourceSide: 'bottom',
    target: 'c_qa2',
    targetSide: 'top',
    dashed: true
  },
  { id: 'l1', source: 'c_qa', sourceSide: 'right', target: 'c_exc', targetSide: 'left' },
  { id: 'l2', source: 'c_qa2', sourceSide: 'right', target: 'c_br', targetSide: 'left' }
];

const SIDES: Array<{ side: AnchorSide; style: React.CSSProperties }> = [
  { side: 'top', style: { top: '-7px', left: '50%', transform: 'translateX(-50%)' } },
  { side: 'right', style: { right: '-7px', top: '50%', transform: 'translateY(-50%)' } },
  { side: 'bottom', style: { bottom: '-7px', left: '50%', transform: 'translateX(-50%)' } },
  { side: 'left', style: { left: '-7px', top: '50%', transform: 'translateY(-50%)' } }
];

function getAnchor(
  card: DemoCard,
  dim: { w: number; h: number },
  side: AnchorSide
): { x: number; y: number } {
  const { x, y } = card.position;
  switch (side) {
    case 'top':
      return { x: x + dim.w / 2, y };
    case 'right':
      return { x: x + dim.w, y: y + dim.h / 2 };
    case 'bottom':
      return { x: x + dim.w / 2, y: y + dim.h };
    case 'left':
      return { x, y: y + dim.h / 2 };
  }
}

function ctrlOffset(side: AnchorSide, dist: number): { dx: number; dy: number } {
  const d = Math.min(130, Math.max(44, dist * 0.4));
  if (side === 'top') return { dx: 0, dy: -d };
  if (side === 'right') return { dx: d, dy: 0 };
  if (side === 'bottom') return { dx: 0, dy: d };
  return { dx: -d, dy: 0 };
}

function bezier(
  p1: { x: number; y: number },
  s1: AnchorSide,
  p2: { x: number; y: number },
  s2: AnchorSide
) {
  const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
  const c1 = ctrlOffset(s1, dist);
  const c2 = ctrlOffset(s2, dist);
  const cp1x = p1.x + c1.dx;
  const cp1y = p1.y + c1.dy;
  const cp2x = p2.x + c2.dx;
  const cp2y = p2.y + c2.dy;
  return {
    d: `M ${p1.x} ${p1.y} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`,
    midX: 0.125 * p1.x + 0.375 * cp1x + 0.375 * cp2x + 0.125 * p2.x,
    midY: 0.125 * p1.y + 0.375 * cp1y + 0.375 * cp2y + 0.125 * p2.y
  };
}

export const LiveDemo: React.FC = () => {
  const [cards, setCards] = useState<DemoCard[]>(INITIAL_CARDS);
  const [links, setLinks] = useState<DemoLink[]>(INITIAL_LINKS);
  const [activeId, setActiveId] = useState<string | null>('c_exc');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [selectedLinkId, setSelectedLinkId] = useState<string | null>(null);

  const [mode, setMode] = useState<string>('split');
  const [selectedQuote, setSelectedQuote] = useState<string>('');
  const [askInput, setAskInput] = useState<string>('');
  const [askingMode, setAskingMode] = useState<boolean>(false);
  const [flashedQuote, setFlashedQuote] = useState<string | null>(null);

  const articleRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const [dims, setDims] = useState<Record<string, { w: number; h: number }>>({});

  const [viewport, setViewport] = useState({ x: 16, y: 16, zoom: 0.88 });
  const vpRef = useRef(viewport);
  vpRef.current = viewport;

  const [wireDraft, setWireDraft] = useState<{
    fromId: string;
    fromSide: AnchorSide;
    toX: number;
    toY: number;
    snapId: string | null;
    snapSide: AnchorSide | null;
  } | null>(null);

  useEffect(() => {
    const next: Record<string, { w: number; h: number }> = {};
    cards.forEach((c) => {
      const el = cardElsRef.current.get(c.id);
      if (el) next[c.id] = { w: el.offsetWidth || 256, h: el.offsetHeight || 136 };
    });
    setDims(next);
  }, [cards, editingId, mode]);

  // Native non-passive wheel zoom on demo whiteboard
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = stage.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      setViewport((prev) => {
        const nextZoom = Math.min(1.8, Math.max(0.4, prev.zoom * Math.exp(-e.deltaY * 0.0014)));
        const r = nextZoom / prev.zoom;
        return { x: mx - (mx - prev.x) * r, y: my - (my - prev.y) * r, zoom: nextZoom };
      });
    };
    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onWheel);
  }, []);

  const screenToWorld = useCallback((cx: number, cy: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    const vp = vpRef.current;
    return { x: (cx - rect.left - vp.x) / vp.zoom, y: (cy - rect.top - vp.y) / vp.zoom };
  }, []);

  const startPan = (e: React.PointerEvent<HTMLDivElement>) => {
    const stage = stageRef.current;
    if (!stage) return;
    stage.setPointerCapture(e.pointerId);
    const sx = e.clientX;
    const sy = e.clientY;
    const vx = vpRef.current.x;
    const vy = vpRef.current.y;
    const onMove = (me: PointerEvent) => {
      setViewport((p) => ({ ...p, x: vx + (me.clientX - sx), y: vy + (me.clientY - sy) }));
    };
    const onUp = (ue: PointerEvent) => {
      try {
        stage.releasePointerCapture(ue.pointerId);
      } catch {
        // ignore
      }
      stage.removeEventListener('pointermove', onMove);
      stage.removeEventListener('pointerup', onUp);
    };
    stage.addEventListener('pointermove', onMove);
    stage.addEventListener('pointerup', onUp);
  };

  const startWireDrag = (fromId: string, fromSide: AnchorSide, e: React.PointerEvent) => {
    const stage = stageRef.current;
    if (!stage) return;
    const pt0 = screenToWorld(e.clientX, e.clientY);
    let draft = {
      fromId,
      fromSide,
      toX: pt0.x,
      toY: pt0.y,
      snapId: null as string | null,
      snapSide: null as AnchorSide | null
    };
    setWireDraft(draft);
    stage.setPointerCapture(e.pointerId);

    const onMove = (me: PointerEvent) => {
      const pt = screenToWorld(me.clientX, me.clientY);
      let bestId: string | null = null;
      let bestSide: AnchorSide | null = null;
      let bestDist = Infinity;

      for (const c of cards) {
        if (c.id === fromId) continue;
        const d = dims[c.id] || { w: 256, h: 136 };
        if (
          pt.x >= c.position.x - 24 &&
          pt.x <= c.position.x + d.w + 24 &&
          pt.y >= c.position.y - 24 &&
          pt.y <= c.position.y + d.h + 24
        ) {
          (['left', 'right', 'top', 'bottom'] as AnchorSide[]).forEach((s) => {
            const a = getAnchor(c, d, s);
            const dist = Math.hypot(pt.x - a.x, pt.y - a.y);
            if (dist < bestDist) {
              bestDist = dist;
              bestId = c.id;
              bestSide = s;
            }
          });
        }
      }

      if (bestId && bestSide) {
        const sc = cards.find((c) => c.id === bestId)!;
        const sp = getAnchor(sc, dims[bestId] || { w: 256, h: 136 }, bestSide);
        draft = { fromId, fromSide, toX: sp.x, toY: sp.y, snapId: bestId, snapSide: bestSide };
      } else {
        draft = { fromId, fromSide, toX: pt.x, toY: pt.y, snapId: null, snapSide: null };
      }
      setWireDraft(draft);
    };

    const onUp = (ue: PointerEvent) => {
      try {
        stage.releasePointerCapture(ue.pointerId);
      } catch {
        // ignore
      }
      stage.removeEventListener('pointermove', onMove);
      stage.removeEventListener('pointerup', onUp);
      if (draft.snapId && draft.snapSide) {
        setLinks((prev) => [
          ...prev,
          {
            id: `l_${Date.now()}`,
            source: draft.fromId,
            sourceSide: draft.fromSide,
            target: draft.snapId!,
            targetSide: draft.snapSide!
          }
        ]);
      }
      setWireDraft(null);
    };

    stage.addEventListener('pointermove', onMove);
    stage.addEventListener('pointerup', onUp);
  };

  const handleSelectText = () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return;
    if (!articleRef.current || !articleRef.current.contains(sel.anchorNode)) return;
    const text = sel.toString().trim();
    if (text.length >= 1 && text.length <= 90) {
      setSelectedQuote(text);
      setAskingMode(false);
    }
  };

  const spawnFromSelection = (kind: 'excerpt' | 'branch', qText?: string) => {
    if (!selectedQuote) return;
    const newId = `c_${Date.now()}`;
    const nextCard: DemoCard = {
      id: newId,
      kind,
      color: kind === 'excerpt' ? 'amber' : 'emerald',
      quote: selectedQuote,
      title: kind === 'excerpt' ? '' : qText || '这一步的直观意义是什么？',
      content:
        kind === 'excerpt'
          ? ''
          : `关于「${selectedQuote}」：复用当前对话上下文直接流式回答并沉淀为节点。`,
      position: { x: 170, y: 120 + (cards.length % 3) * 60 }
    };
    setCards((prev) => [...prev, nextCard]);
    if (kind === 'branch') {
      setLinks((prev) => [
        ...prev,
        { id: `l_${Date.now()}`, source: 'c_qa', sourceSide: 'right', target: newId, targetSide: 'left' }
      ]);
    }
    setActiveId(newId);
    setSelectedQuote('');
    setAskInput('');
    setAskingMode(false);
    window.getSelection()?.removeAllRanges();
  };

  const addBlankNote = () => {
    const id = `note_${Date.now()}`;
    const n: DemoCard = {
      id,
      kind: 'note',
      color: 'violet',
      title: '新便签',
      content: '',
      position: { x: 160, y: 130 }
    };
    setCards((p) => [...p, n]);
    setActiveId(id);
    setEditingId(id);
    setEditTitle('新便签');
    setEditContent('');
  };

  const beginEdit = (c: DemoCard) => {
    setEditingId(c.id);
    setEditTitle(c.title);
    setEditContent(c.content);
  };

  const commitEdit = (id: string) => {
    setCards((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title: editTitle.trim(), content: editContent.trim() } : c))
    );
    setEditingId(null);
  };

  const cardMap = new Map(cards.map((c) => [c.id, c]));

  return (
    <div className="relative mx-auto max-w-6xl">
      <div className="pointer-events-none absolute -left-10 top-12 h-64 w-64 rounded-full bg-[#cfe0ff]/60 blur-3xl" />
      <div className="pointer-events-none absolute -right-8 bottom-10 h-64 w-64 rounded-full bg-[#f5dec9]/60 blur-3xl" />

      <Glass
        variant="regular"
        className="relative overflow-hidden rounded-[32px] p-2 shadow-[0_24px_70px_rgba(0,0,0,0.08)]"
      >
        <div className="overflow-hidden rounded-[26px] border border-black/[0.06] bg-white/85">
          {/* Studio Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] bg-[#fbfbfd]/95 px-5 py-3">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-[#ff5f57] ring-1 ring-black/10" />
              <span className="h-3 w-3 rounded-full bg-[#febc2e] ring-1 ring-black/10" />
              <span className="h-3 w-3 rounded-full bg-[#28c840] ring-1 ring-black/10" />
              <span className="ml-2.5 text-xs font-medium tracking-tight text-[#424245]">
                在线实机演示 · 左屏划选文字制卡，右屏左键拖圆点连线、双击卡片写批注、右键拖拽平移
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="glass"
                size="sm"
                icon={<StickyNote className="h-3.5 w-3.5" />}
                onClick={addBlankNote}
              >
                + 便签
              </Button>
              <SegmentedControl
                size="sm"
                value={mode}
                onValueChange={(v) => v && setMode(v)}
                items={[
                  { value: 'split', label: '并排分屏' },
                  { value: 'canvas', label: '展开白板' }
                ]}
              />
              <Button
                variant="glass"
                size="sm"
                icon={<RotateCcw className="h-3.5 w-3.5" />}
                aria-label="重置演示"
                onClick={() => {
                  setCards(INITIAL_CARDS);
                  setLinks(INITIAL_LINKS);
                  setEditingId(null);
                  setSelectedLinkId(null);
                  setViewport({ x: 16, y: 16, zoom: 0.88 });
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Left Reading Pane */}
            {mode === 'split' && (
              <div className="flex flex-col justify-between border-b border-black/[0.06] bg-white p-6 sm:p-7 lg:col-span-5 lg:border-b-0 lg:border-r">
                <div>
                  <div className="mb-4 inline-flex rounded-2xl bg-[#f5f5f7] px-3.5 py-2 text-xs font-medium text-[#1d1d1f]">
                    泰勒公式是怎么推导出来的？它的两个余项该如何选择？
                  </div>

                  <div
                    ref={articleRef}
                    onMouseUp={handleSelectText}
                    className="space-y-3.5 text-[13.5px] leading-[1.78] text-[#1d1d1f]"
                  >
                    <p>
                      泰勒展开的核心直觉是<strong>以简驭繁</strong>：用高次多项式在某点{' '}
                      <code className="rounded bg-[#f5f5f7] px-1.5 py-0.5 text-xs">x₀</code>{' '}
                      附近拟合复杂函数，令各阶导数逐一对齐。
                    </p>
                    <p>
                      衡量截断误差时，对辅助函数应用柯西定理或
                      <span
                        onClick={() => setActiveId('c_exc')}
                        className={`mx-0.5 cursor-pointer rounded px-1 underline decoration-[#0071e3]/60 underline-offset-4 transition ${
                          flashedQuote === '拉格朗日中值定理'
                            ? 'bg-[#0071e3]/30 ring-2 ring-[#0071e3]/40'
                            : 'bg-[#0071e3]/10 hover:bg-[#0071e3]/20'
                        }`}
                      >
                        拉格朗日中值定理
                      </span>
                      ，即可给出估计全局误差上界的拉格朗日余项；若只关心局部趋近阶数，则记作
                      <span
                        onClick={() => setActiveId('c_br')}
                        className={`mx-0.5 cursor-pointer rounded px-1 underline decoration-[#0071e3]/60 underline-offset-4 transition ${
                          flashedQuote === '佩亚诺余项 o((x-x₀)ⁿ)'
                            ? 'bg-[#0071e3]/30 ring-2 ring-[#0071e3]/40'
                            : 'bg-[#0071e3]/10 hover:bg-[#0071e3]/20'
                        }`}
                      >
                        佩亚诺余项 o((x-x₀)ⁿ)
                      </span>
                      。
                    </p>
                  </div>

                  {selectedQuote ? (
                    <div className="mt-5 rounded-2xl border border-black/10 bg-[#f2f2f7] p-3.5 shadow-[0_6px_20px_rgba(0,0,0,0.06)]">
                      <div className="mb-2.5 flex items-center justify-between text-xs">
                        <span className="line-clamp-1 font-semibold text-[#1d1d1f]">
                          已划选：“{selectedQuote}”
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedQuote('')}
                          className="ml-2 shrink-0 text-[11px] font-medium text-[#515154] hover:text-[#1d1d1f]"
                        >
                          取消
                        </button>
                      </div>

                      {!askingMode ? (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => spawnFromSelection('excerpt')}
                            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-black/15 bg-white px-3.5 text-xs font-semibold text-[#1d1d1f] shadow-sm transition hover:bg-[#fafafa]"
                          >
                            <BookmarkPlus className="h-3.5 w-3.5 text-[#1d1d1f]" />
                            <span>摘录成卡</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setAskingMode(true)}
                            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#1d1d1f] px-3.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#333336]"
                          >
                            <GitBranchPlus className="h-3.5 w-3.5 text-white" />
                            <span>划线追问</span>
                          </button>
                        </div>
                      ) : (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            spawnFromSelection('branch', askInput);
                          }}
                          className="flex items-center gap-2"
                        >
                          <input
                            type="text"
                            value={askInput}
                            onChange={(e) => setAskInput(e.target.value)}
                            placeholder="输入追问，回车生成追问卡…"
                            autoFocus
                            className="h-8 flex-1 rounded-full border border-black/15 bg-white px-3.5 text-xs text-[#1d1d1f] placeholder:text-[#6e6e73] outline-none focus:border-[#0071e3]"
                          />
                          <button
                            type="submit"
                            className="inline-flex h-8 items-center gap-1 rounded-full bg-[#1d1d1f] px-3.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#333336]"
                          >
                            <ArrowUpRight className="h-3.5 w-3.5 text-white" />
                            <span>发送</span>
                          </button>
                        </form>
                      )}
                    </div>
                  ) : (
                    <div className="mt-5 rounded-2xl bg-[#f5f5f7] px-3.5 py-2.5 text-xs leading-relaxed text-[#424245]">
                      试一试：划选上方文字点「摘录成卡」，或在右侧双击任意卡片写批注、拖四周圆点自由连线。
                    </div>
                  )}
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-black/[0.06] pt-3 text-[11px] font-medium text-[#515154]">
                  <span>点右侧卡片准星可反跳高亮原文</span>
                  <span>{cards.length} 卡 / {links.length} 线</span>
                </div>
              </div>
            )}

            {/* Right Interactive Native Whiteboard */}
            <div
              ref={stageRef}
              onContextMenu={(e) => e.preventDefault()}
              onPointerDownCapture={(e) => {
                if (e.button === 2 || e.button === 1) {
                  e.preventDefault();
                  e.stopPropagation();
                  startPan(e);
                }
              }}
              onPointerDown={(e) => {
                if (e.button !== 0 || e.target !== e.currentTarget) return;
                setSelectedLinkId(null);
                setActiveId(null);
                setEditingId(null);
                startPan(e);
              }}
              style={{
                backgroundImage: 'radial-gradient(#c7c7cc 1.25px, transparent 1.25px)',
                backgroundSize: `${20 * viewport.zoom}px ${20 * viewport.zoom}px`,
                backgroundPosition: `${viewport.x}px ${viewport.y}px`,
                touchAction: 'none'
              }}
              className={`canvas-light-mesh relative h-[490px] overflow-hidden ${
                mode === 'split' ? 'lg:col-span-7' : 'lg:col-span-12'
              }`}
            >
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
                      id="demo-arrow"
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
                      id="demo-arrow-dashed"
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
                      id="demo-arrow-sel"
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

                  {links.map((lnk) => {
                    const s = cardMap.get(lnk.source);
                    const t = cardMap.get(lnk.target);
                    if (!s || !t) return null;
                    const p1 = getAnchor(s, dims[s.id] || { w: 256, h: 136 }, lnk.sourceSide);
                    const p2 = getAnchor(t, dims[t.id] || { w: 256, h: 136 }, lnk.targetSide);
                    const { d, midX, midY } = bezier(p1, lnk.sourceSide, p2, lnk.targetSide);
                    const isSel = selectedLinkId === lnk.id;

                    return (
                      <g key={lnk.id}>
                        <path
                          d={d}
                          fill="none"
                          stroke="transparent"
                          strokeWidth={16}
                          style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            setSelectedLinkId(lnk.id);
                          }}
                        />
                        <path
                          d={d}
                          fill="none"
                          stroke={isSel ? '#0071e3' : lnk.dashed ? '#86868b' : '#1d1d1f'}
                          strokeWidth={isSel ? 2.4 : 1.75}
                          strokeDasharray={lnk.dashed ? '5 4' : undefined}
                          markerEnd={
                            isSel
                              ? 'url(#demo-arrow-sel)'
                              : lnk.dashed
                                ? 'url(#demo-arrow-dashed)'
                                : 'url(#demo-arrow)'
                          }
                        />
                        {isSel && (
                          <g
                            transform={`translate(${midX}, ${midY})`}
                            style={{ pointerEvents: 'all', cursor: 'pointer' }}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              setLinks((p) => p.filter((x) => x.id !== lnk.id));
                              setSelectedLinkId(null);
                            }}
                          >
                            <circle r={10} fill="#ef4444" stroke="#fff" strokeWidth={2} />
                            <path
                              d="M -3 -3 L 3 3 M 3 -3 L -3 3"
                              stroke="#fff"
                              strokeWidth={1.8}
                              strokeLinecap="round"
                            />
                          </g>
                        )}
                      </g>
                    );
                  })}

                  {wireDraft &&
                    (() => {
                      const s = cardMap.get(wireDraft.fromId);
                      if (!s) return null;
                      const p1 = getAnchor(s, dims[s.id] || { w: 256, h: 136 }, wireDraft.fromSide);
                      const p2 = { x: wireDraft.toX, y: wireDraft.toY };
                      const { d } = bezier(
                        p1,
                        wireDraft.fromSide,
                        p2,
                        wireDraft.snapSide || 'left'
                      );
                      return (
                        <path
                          d={d}
                          fill="none"
                          stroke="#0071e3"
                          strokeWidth={2.2}
                          strokeDasharray={wireDraft.snapId ? undefined : '5 4'}
                          markerEnd="url(#demo-arrow-sel)"
                        />
                      );
                    })()}
                </svg>

                {cards.map((card) => {
                  const isEd = editingId === card.id;
                  const isAct = activeId === card.id;
                  const isSnap = wireDraft?.snapId === card.id;
                  const km = KIND_META[card.kind];

                  return (
                    <div
                      key={card.id}
                      ref={(el) => {
                        if (el) cardElsRef.current.set(card.id, el);
                        else cardElsRef.current.delete(card.id);
                      }}
                      onPointerDown={(e) => {
                        if (e.button !== 0) return;
                        e.stopPropagation();
                        if (isEd) return;
                        if ((e.target as HTMLElement).closest('button, input, textarea, [data-dot]'))
                          return;
                        setActiveId(card.id);
                        setSelectedLinkId(null);
                        const el = e.currentTarget;
                        el.setPointerCapture(e.pointerId);
                        const sx = e.clientX;
                        const sy = e.clientY;
                        const cx = card.position.x;
                        const cy = card.position.y;
                        const onMove = (me: PointerEvent) => {
                          setCards((prev) =>
                            prev.map((x) =>
                              x.id === card.id
                                ? {
                                    ...x,
                                    position: {
                                      x: Math.round(cx + (me.clientX - sx) / viewport.zoom),
                                      y: Math.round(cy + (me.clientY - sy) / viewport.zoom)
                                    }
                                  }
                                : x
                            )
                          );
                        };
                        const onUp = (ue: PointerEvent) => {
                          try {
                            el.releasePointerCapture(ue.pointerId);
                          } catch {
                            // ignore
                          }
                          el.removeEventListener('pointermove', onMove);
                          el.removeEventListener('pointerup', onUp);
                        };
                        el.addEventListener('pointermove', onMove);
                        el.addEventListener('pointerup', onUp);
                      }}
                      onDoubleClick={(e) => {
                        if (isEd) return;
                        e.stopPropagation();
                        beginEdit(card);
                      }}
                      style={{
                        position: 'absolute',
                        left: `${card.position.x}px`,
                        top: `${card.position.y}px`,
                        width: '256px'
                      }}
                      className={`group rounded-[20px] border bg-white/95 p-3 text-left shadow-[0_10px_28px_rgba(0,0,0,0.07)] backdrop-blur-xl transition-shadow ${
                        isEd ? 'select-text z-30' : 'select-none cursor-grab active:cursor-grabbing z-10'
                      } ${
                        isSnap
                          ? 'border-[#0071e3] ring-4 ring-[#0071e3]/20'
                          : isAct
                            ? 'border-[#1d1d1f]/50 ring-2 ring-black/10'
                            : 'border-black/10 hover:border-black/25'
                      }`}
                    >
                      {SIDES.map(({ side, style }) => (
                        <div
                          key={side}
                          data-dot="true"
                          onPointerDown={(e) => {
                            if (e.button !== 0) return;
                            e.stopPropagation();
                            e.preventDefault();
                            startWireDrag(card.id, side, e);
                          }}
                          style={{ position: 'absolute', ...style, zIndex: 40 }}
                          className="flex h-5 w-5 cursor-crosshair items-center justify-center"
                          title="左键拖动圆点连线"
                        >
                          <span className="block h-3 w-3 rounded-full border-2 border-[#86868b] bg-white transition-transform hover:scale-125 hover:border-[#0071e3] hover:bg-[#0071e3]" />
                        </div>
                      ))}

                      <div className="mb-1.5 flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${km.badge}`}>
                            {km.label}
                          </span>
                          <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                            {(['emerald', 'sky', 'amber', 'violet'] as CardColor[]).map((clr) => (
                              <button
                                key={clr}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setCards((p) =>
                                    p.map((x) => (x.id === card.id ? { ...x, color: clr } : x))
                                  );
                                }}
                                className={`h-2.5 w-2.5 rounded-full ${COLOR_DOTS[clr]} ${
                                  card.color === clr ? 'ring-1 ring-black/40' : 'opacity-45 hover:opacity-100'
                                }`}
                              />
                            ))}
                          </div>
                        </div>

                        <div className="flex items-center gap-0.5">
                          {card.quote && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setMode('split');
                                setFlashedQuote(card.quote!);
                                setTimeout(() => setFlashedQuote(null), 1500);
                              }}
                              className="rounded-full p-1 text-[#6e6e73] hover:bg-black/[0.06] hover:text-[#0071e3]"
                              title="定位左侧原文"
                            >
                              <LocateFixed className="h-3 w-3" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (isEd) commitEdit(card.id);
                              else beginEdit(card);
                            }}
                            className="rounded-full p-1 text-[#6e6e73] hover:bg-black/[0.06] hover:text-[#1d1d1f]"
                            title="编辑批注"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setCards((p) => p.filter((x) => x.id !== card.id));
                              setLinks((p) =>
                                p.filter((l) => l.source !== card.id && l.target !== card.id)
                              );
                            }}
                            className="rounded-full p-1 text-[#6e6e73] hover:bg-red-500/10 hover:text-red-600"
                            title="删除卡片"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>

                      {isEd ? (
                        <div className="space-y-1.5" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            placeholder="小标题（选填）…"
                            className="w-full rounded-lg border border-black/15 bg-[#f5f5f7] px-2 py-1 text-xs font-semibold text-[#1d1d1f] outline-none focus:bg-white"
                          />
                          <textarea
                            rows={2}
                            value={editContent}
                            onChange={(e) => setEditContent(e.target.value)}
                            placeholder="输入批注笔记…"
                            autoFocus
                            className="w-full rounded-lg border border-black/15 bg-[#f5f5f7] px-2 py-1 text-xs text-[#1d1d1f] outline-none focus:bg-white"
                          />
                          <div className="flex justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="rounded-full bg-black/[0.06] px-2.5 py-0.5 text-[11px] text-[#6e6e73]"
                            >
                              取消
                            </button>
                            <button
                              type="button"
                              onClick={() => commitEdit(card.id)}
                              className="flex items-center gap-0.5 rounded-full bg-[#1d1d1f] px-2.5 py-0.5 text-[11px] text-white"
                            >
                              <Check className="h-3 w-3" />
                              保存
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          {card.quote && (
                            <div className="mb-1.5 border-l-2 border-amber-500/80 pl-2 text-xs leading-relaxed text-[#1d1d1f]">
                              {card.quote}
                            </div>
                          )}
                          {card.title && (
                            <div className="mb-1 text-xs font-semibold text-[#1d1d1f]">
                              {card.title}
                            </div>
                          )}
                          {card.content ? (
                            <div className="rounded-lg bg-[#f5f5f7] px-2 py-1.5 text-[11px] leading-relaxed text-[#48484a]">
                              {card.content}
                            </div>
                          ) : (
                            <div className="text-[10.5px] text-[#a1a1a6]">双击卡片写批注…</div>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Bottom-left Zoom Pill & Legend */}
              <div
                onPointerDown={(e) => e.stopPropagation()}
                className="absolute bottom-3 left-3 z-30 flex items-center gap-1 rounded-full border border-black/10 bg-white/95 p-1 shadow-sm"
              >
                <button
                  type="button"
                  onClick={() => setViewport((v) => ({ ...v, zoom: Math.max(0.4, v.zoom - 0.12) }))}
                  className="rounded-full p-1 text-[#1d1d1f] hover:bg-black/[0.06]"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="min-w-[40px] text-center text-[11px] font-medium text-[#6e6e73]">
                  {Math.round(viewport.zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setViewport((v) => ({ ...v, zoom: Math.min(1.8, v.zoom + 0.12) }))}
                  className="rounded-full p-1 text-[#1d1d1f] hover:bg-black/[0.06]"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewport({ x: 16, y: 16, zoom: 0.88 })}
                  className="rounded-full p-1 text-[#1d1d1f] hover:bg-black/[0.06]"
                  title="复位视角"
                >
                  <Maximize className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="pointer-events-none absolute bottom-3 right-3.5 z-20 flex flex-wrap items-center gap-2.5 rounded-full border border-black/10 bg-white/95 px-3 py-1.5 text-[10.5px] font-medium text-[#424245] shadow-sm backdrop-blur">
                <span className="inline-flex items-center gap-1.5">
                  <svg width="22" height="10" viewBox="0 0 24 10" className="shrink-0">
                    <line x1="1" y1="5" x2="18" y2="5" stroke="#1d1d1f" strokeWidth="1.8" />
                    <path d="M 16 1.8 L 22.5 5 L 16 8.2 z" fill="#1d1d1f" />
                  </svg>
                  <span>
                    <strong className="font-semibold text-[#1d1d1f]">实线</strong> 分叉追问 / 逻辑连线
                  </span>
                </span>
                <span className="h-3 w-px bg-black/10" />
                <span className="inline-flex items-center gap-1.5">
                  <svg width="22" height="10" viewBox="0 0 24 10" className="shrink-0">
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
          </div>
        </div>
      </Glass>
    </div>
  );
};
