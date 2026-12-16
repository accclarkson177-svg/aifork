import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Glass, SegmentedControl } from 'glisse';
import {
  ArrowUpRight,
  BookmarkPlus,
  Check,
  GitBranchPlus,
  LayoutGrid,
  LocateFixed,
  Maximize,
  Minus,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  StickyNote,
  Trash2,
  X
} from 'lucide-react';
import {
  CARD_DEFAULT_W,
  autoArrangeCards,
  estimateCardDimensions,
  resolveCardCollisions,
  type AnchorSide,
  type CanvasCard,
  type CanvasLink,
  type CardBoxDim,
  type CardColor,
  type CardKind
} from '../core/canvas-store';
import {
  clampBendOutsideCards,
  getControlVector,
  hitTestRoutedWires,
  prepareWireSculptSession,
  routeAllWires,
  type RoutedWire
} from '../core/wire-router';
import { RichTextView, renderInlineRichText } from './RichTextView';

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

const INITIAL_CARDS: CanvasCard[] = [
  {
    id: 'c_qa',
    kind: 'qa',
    color: 'sky',
    title: '第 1 轮：泰勒公式的推导直觉与参考讲义',
    content: [
      '用高次多项式在展开点 `x₀` 邻域逼近光滑函数：',
      '- **导数对齐**：令多项式与原函数的 `0 ~ n` 阶导数逐项相等，解出系数 `f⁽ᵏ⁾(x₀) / k!`',
      '- **公开课讲义**：[MIT 18.01 Taylor Series](https://ocw.mit.edu/courses/18-01sc-single-variable-calculus-fall-2010/)',
      '- **收敛性提醒**：泰勒级数收敛不代表一定等于原函数，必须检验余项极限趋于 `0`'
    ].join('\n'),
    expanded: false,
    position: { x: 20, y: 22 }
  },
  {
    id: 'c_qa2',
    kind: 'qa',
    color: 'sky',
    title: '第 2 轮：两个余项分别在什么场景下选？',
    content: [
      '按问题目标二选一：',
      '1. **佩亚诺余项** `o((x-x₀)ⁿ)`：局部 `x → x₀` 求极限最精简',
      '2. **拉格朗日余项**：全局区间误差上界估计与不等式放缩必选'
    ].join('\n'),
    expanded: false,
    position: { x: 20, y: 244 }
  },
  {
    id: 'c_exc',
    kind: 'excerpt',
    color: 'amber',
    quote: '拉格朗日中值定理',
    title: '核心误差上界依据',
    content:
      '批注：证明不等式必选此项，详见 https://zh.wikipedia.org/wiki/泰勒定理 （长链接自动换行并可点击跳转）',
    expanded: false,
    position: { x: 356, y: 22 }
  },
  {
    id: 'c_br',
    kind: 'branch',
    color: 'emerald',
    quote: '佩亚诺余项 o((x-x₀)ⁿ)',
    title: '求极限时展开到第几阶才够用？',
    content: '展开至加减消去后**首个系数非零的幂次**即可（分母是几阶无穷小，分子就展到几阶）。',
    expanded: false,
    position: { x: 356, y: 244 }
  }
];

// Swapped semantics:
// - Conversation timeline (`c_qa -> c_qa2`) & follow-up branch (`c_qa2 -> c_br`) = SOLID (`dashed: false`)
// - User manual custom connection (`c_qa -> c_exc`) = DASHED (`dashed: true`)
const INITIAL_LINKS: CanvasLink[] = [
  {
    id: 'l_turn',
    source: 'c_qa',
    sourceSide: 'bottom',
    target: 'c_qa2',
    targetSide: 'top',
    dashed: false
  },
  {
    id: 'l_branch',
    source: 'c_qa2',
    sourceSide: 'right',
    target: 'c_br',
    targetSide: 'left',
    dashed: false
  },
  {
    id: 'l_custom',
    source: 'c_qa',
    sourceSide: 'right',
    target: 'c_exc',
    targetSide: 'left',
    dashed: true
  }
];

const SIDES: Array<{ side: AnchorSide; style: React.CSSProperties }> = [
  { side: 'top', style: { top: '-7px', left: '50%', transform: 'translateX(-50%)' } },
  { side: 'right', style: { right: '-7px', top: '50%', transform: 'translateY(-50%)' } },
  { side: 'bottom', style: { bottom: '-7px', left: '50%', transform: 'translateX(-50%)' } },
  { side: 'left', style: { left: '-7px', top: '50%', transform: 'translateY(-50%)' } }
];

function getAnchor(
  card: CanvasCard,
  dim: CardBoxDim,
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

function needsCollapse(text?: string): boolean {
  if (!text) return false;
  if (text.length > 84) return true;
  return text.split('\n').filter((l) => l.trim().length > 0).length >= 4;
}

const RotatingTriangle: React.FC<{ expanded: boolean }> = ({ expanded }) => (
  <svg
    viewBox="0 0 10 10"
    className={`h-2.5 w-2.5 shrink-0 text-[#1d1d1f] transition-transform duration-200 ease-out ${
      expanded ? 'rotate-90' : 'rotate-0'
    }`}
  >
    <path d="M 2.2 1.4 L 8.5 5 L 2.2 8.6 Z" fill="currentColor" />
  </svg>
);

export const LiveDemo: React.FC = () => {
  const [cards, setCards] = useState<CanvasCard[]>(INITIAL_CARDS);
  const [links, setLinks] = useState<CanvasLink[]>(INITIAL_LINKS);
  const [activeId, setActiveId] = useState<string | null>('c_qa');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');

  const [hoveredLinkId, setHoveredLinkId] = useState<string | null>(null);
  const [selectedLinkId, setSelectedLinkId] = useState<string | null>(null);
  const [sculptState, setSculptState] = useState<{
    linkId: string;
    activeIndex: number;
  } | null>(null);

  const [mode, setMode] = useState<string>('split');
  const [selectedQuote, setSelectedQuote] = useState<string>('');
  const [askInput, setAskInput] = useState<string>('');
  const [askingMode, setAskingMode] = useState<boolean>(false);
  const [flashedQuote, setFlashedQuote] = useState<string | null>(null);

  const articleRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const resizeObserverRef = useRef<ResizeObserver | null>(null);

  const [dims, setDims] = useState<Record<string, CardBoxDim>>({});
  const dimsRef = useRef<Record<string, CardBoxDim>>({});
  const cardsRef = useRef(cards);
  cardsRef.current = cards;

  const [viewport, setViewport] = useState({ x: 14, y: 14, zoom: 0.84 });
  const vpRef = useRef(viewport);
  vpRef.current = viewport;

  const [panning, setPanning] = useState(false);
  const [autoPlaying, setAutoPlaying] = useState(true);
  const [demoCaption, setDemoCaption] = useState<string | null>(null);
  const [demoCursor, setDemoCursor] = useState<{
    x: number;
    y: number;
    badge: string;
    clicking?: boolean;
  } | null>(null);
  const demoRunIdRef = useRef(0);

  const stopAutoDemo = useCallback(() => {
    demoRunIdRef.current += 1;
    setAutoPlaying(false);
    setDemoCaption(null);
    setDemoCursor(null);
  }, []);

  const [wireDraft, setWireDraft] = useState<{
    fromId: string;
    fromSide: AnchorSide;
    toX: number;
    toY: number;
    snapId: string | null;
    snapSide: AnchorSide | null;
  } | null>(null);

  const syncAllDims = useCallback((checkCollision: boolean) => {
    const prev = dimsRef.current;
    const next: Record<string, CardBoxDim> = {};
    let changed = false;
    let grownId: string | null = null;

    cardElsRef.current.forEach((el, id) => {
      const w = el.offsetWidth || CARD_DEFAULT_W;
      const h = el.offsetHeight || 150;
      next[id] = { w, h };
      const old = prev[id];
      if (!old || Math.abs(old.w - w) >= 2 || Math.abs(old.h - h) >= 2) {
        changed = true;
        if (old && h > old.h + 6 && !grownId) {
          grownId = id;
        }
      }
    });

    if (Object.keys(prev).length !== Object.keys(next).length) {
      changed = true;
    }

    if (changed) {
      dimsRef.current = next;
      setDims(next);
      if (checkCollision) {
        setCards((curr) =>
          resolveCardCollisions(curr, next, {
            anchorId: grownId,
            mode: grownId ? 'expand' : 'general'
          })
        );
      }
    }
  }, []);

  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => syncAllDims(true));
    resizeObserverRef.current = ro;
    cardElsRef.current.forEach((el) => ro.observe(el));
    return () => {
      ro.disconnect();
      resizeObserverRef.current = null;
    };
  }, [syncAllDims]);

  const registerCardEl = useCallback((id: string, el: HTMLDivElement | null) => {
    const prev = cardElsRef.current.get(id);
    if (prev && prev !== el) {
      resizeObserverRef.current?.unobserve(prev);
    }
    if (el) {
      cardElsRef.current.set(id, el);
      resizeObserverRef.current?.observe(el);
    } else {
      cardElsRef.current.delete(id);
    }
  }, []);

  useEffect(() => {
    syncAllDims(true);
  }, [cards.length, editingId, mode, syncAllDims]);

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
        const nextZoom = Math.min(1.85, Math.max(0.38, prev.zoom * Math.exp(-e.deltaY * 0.0014)));
        const r = nextZoom / prev.zoom;
        return { x: mx - (mx - prev.x) * r, y: my - (my - prev.y) * r, zoom: nextZoom };
      });
    };
    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onWheel);
  }, []);

  // Delete selected wire with Backspace / Delete
  useEffect(() => {
    if (!selectedLinkId) return;
    const onKey = (e: KeyboardEvent) => {
      if (editingId) return;
      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        setLinks((p) => p.filter((l) => l.id !== selectedLinkId));
        setSelectedLinkId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedLinkId, editingId]);

  const screenToWorld = useCallback((cx: number, cy: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    const vp = vpRef.current;
    return { x: (cx - rect.left - vp.x) / vp.zoom, y: (cy - rect.top - vp.y) / vp.zoom };
  }, []);

  const routedWires = useMemo(() => routeAllWires(cards, links, dims), [cards, links, dims]);
  const routedWiresRef = useRef(routedWires);
  routedWiresRef.current = routedWires;

  const cardMap = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);

  const startPan = (e: React.PointerEvent<HTMLDivElement>) => {
    const stage = stageRef.current;
    if (!stage) return;
    stage.setPointerCapture(e.pointerId);
    setPanning(true);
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
      setPanning(false);
      stage.removeEventListener('pointermove', onMove);
      stage.removeEventListener('pointerup', onUp);
      stage.removeEventListener('pointercancel', onUp);
    };
    stage.addEventListener('pointermove', onMove);
    stage.addEventListener('pointerup', onUp);
    stage.addEventListener('pointercancel', onUp);
  };

  // Right-click & drag on any wire -> smooth multi-bump sculpting with dynamic card & wire avoidance!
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
      const grabRadius = 24 / Math.max(0.35, vpRef.current.zoom);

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
        setLinks((prev) =>
          prev.map((l) => (l.id === routed.link.id ? { ...l, bends: workingBends } : l))
        );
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
          const safeBends = workingBends.map((b) =>
            clampBendOutsideCards(b, cardsRef.current, dimsRef.current, 18)
          );
          setLinks((prev) =>
            prev.map((l) => (l.id === routed.link.id ? { ...l, bends: safeBends } : l))
          );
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
    [screenToWorld]
  );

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
    setSelectedLinkId(null);
    stage.setPointerCapture(e.pointerId);

    const onMove = (me: PointerEvent) => {
      const pt = screenToWorld(me.clientX, me.clientY);
      let bestId: string | null = null;
      let bestSide: AnchorSide | null = null;
      let bestDist = Infinity;

      for (const c of cards) {
        if (c.id === fromId) continue;
        const d = dims[c.id] || estimateCardDimensions(c);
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
        const sp = getAnchor(sc, dims[bestId] || estimateCardDimensions(sc), bestSide);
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
            targetSide: draft.snapSide!,
            dashed: true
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
    const nextCard: CanvasCard = {
      id: newId,
      kind,
      color: kind === 'excerpt' ? 'amber' : 'emerald',
      quote: selectedQuote,
      title: kind === 'excerpt' ? '' : qText || '这一步的直观意义是什么？',
      content:
        kind === 'excerpt'
          ? ''
          : `关于「${selectedQuote}」：复用当前对话上下文**直接流式回答**并沉淀为新节点。`,
      expanded: false,
      position: { x: 356, y: 140 + (cards.length % 3) * 70 }
    };
    setCards((prev) =>
      resolveCardCollisions([...prev, nextCard], dimsRef.current, {
        anchorId: newId,
        mode: 'general'
      })
    );
    if (kind === 'branch') {
      setLinks((prev) => [
        ...prev,
        {
          id: `l_${Date.now()}`,
          source: 'c_qa',
          sourceSide: 'right',
          target: newId,
          targetSide: 'left',
          dashed: false
        }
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
    const n: CanvasCard = {
      id,
      kind: 'note',
      color: 'violet',
      title: '新便签',
      content: '',
      expanded: false,
      position: { x: 180, y: 130 }
    };
    setCards((p) =>
      resolveCardCollisions([...p, n], dimsRef.current, { anchorId: id, mode: 'general' })
    );
    setActiveId(id);
    setEditingId(id);
    setEditTitle('新便签');
    setEditContent('');
  };

  const beginEdit = (c: CanvasCard) => {
    setEditingId(c.id);
    setEditTitle(c.title);
    setEditContent(c.content);
  };

  const commitEdit = (id: string) => {
    setCards((prev) =>
      prev.map((c) =>
        c.id === id ? { ...c, title: editTitle.trim(), content: editContent.trim() } : c
      )
    );
    setEditingId(null);
  };

  // Auto-playing 60fps showcase animation (yields immediately on any user interaction)
  useEffect(() => {
    if (!autoPlaying) return;
    const runId = ++demoRunIdRef.current;
    let rafId = 0;
    const timers: number[] = [];

    const wait = (ms: number) =>
      new Promise<boolean>((resolve) => {
        const tid = window.setTimeout(() => resolve(demoRunIdRef.current === runId), ms);
        timers.push(tid);
      });

    const animateProgress = (durationMs: number, onTick: (t: number) => void) =>
      new Promise<boolean>((resolve) => {
        const t0 = performance.now();
        const frame = (now: number) => {
          if (demoRunIdRef.current !== runId) {
            resolve(false);
            return;
          }
          const raw = Math.min(1, (now - t0) / durationMs);
          const eased = 0.5 - 0.5 * Math.cos(Math.PI * raw);
          onTick(eased);
          if (raw < 1) {
            rafId = window.requestAnimationFrame(frame);
          } else {
            resolve(true);
          }
        };
        rafId = window.requestAnimationFrame(frame);
      });

    (async () => {
      while (demoRunIdRef.current === runId) {
        // Reset clean stage
        setCards(INITIAL_CARDS);
        setLinks(INITIAL_LINKS);
        setEditingId(null);
        setSelectedLinkId(null);
        setWireDraft(null);
        setDemoCursor(null);
        setDemoCaption('演示 1/3 · 点击旋转小三角 ▶ 展开富文本与超链接，下方卡片自动推开零重叠');

        if (!(await wait(700))) return;

        // Move virtual cursor to Card 1's rotating disclosure triangle
        setDemoCursor({ x: 38, y: 40, badge: '左键点 ▶ 展开全文' });
        if (!(await wait(550))) return;

        setDemoCursor({ x: 38, y: 40, badge: '展开富文本 · 自动防重叠', clicking: true });
        setActiveId('c_qa');
        setCards((prev) => prev.map((c) => (c.id === 'c_qa' ? { ...c, expanded: true } : c)));
        if (!(await wait(1650))) return;

        // Phase 2: Right-click drag on dashed custom wire (`l_custom`) to sculpt smooth multi-bumps
        setDemoCaption('演示 2/3 · 按住鼠标右键拖动连线，跟随光标捏出多处平滑凹凸并动态避障');
        setSelectedLinkId('l_custom');
        setDemoCursor({ x: 325, y: 88, badge: '右键按住连线拉伸', clicking: true });
        if (!(await wait(380))) return;

        const okWave1 = await animateProgress(1250, (t) => {
          const bx = Math.round(325 + Math.sin(t * Math.PI) * 6);
          const by = Math.round(88 - t * 44);
          const bx2 = Math.round(342);
          const by2 = Math.round(88 + t * 34);
          setDemoCursor({ x: bx, y: by, badge: '右键拖动：平滑多凹凸塑形', clicking: true });
          setLinks((prev) =>
            prev.map((l) =>
              l.id === 'l_custom'
                ? {
                    ...l,
                    bends: [
                      { x: bx, y: by },
                      { x: bx2, y: by2 }
                    ]
                  }
                : l
            )
          );
        });
        if (!okWave1) return;
        if (!(await wait(1150))) return;

        // Phase 3: Left-click drag locked bottom dot of `c_exc` -> top dot of `c_br` (custom dashed wire)
        setDemoCaption('演示 3/3 · 左键锁定所选圆点连出自定义虚线（实线 = 原对话脉络，虚线 = 自定义连线）');
        setSelectedLinkId(null);
        const excCard = cardsRef.current.find((c) => c.id === 'c_exc') || INITIAL_CARDS[2];
        const brCard = cardsRef.current.find((c) => c.id === 'c_br') || INITIAL_CARDS[3];
        const excDim = dimsRef.current['c_exc'] || estimateCardDimensions(excCard);
        const brDim = dimsRef.current['c_br'] || estimateCardDimensions(brCard);
        const pStart = getAnchor(excCard, excDim, 'bottom');
        const pEnd = getAnchor(brCard, brDim, 'top');

        setDemoCursor({ x: pStart.x, y: pStart.y, badge: '左键拖所选圆点' });
        if (!(await wait(420))) return;

        const okWire = await animateProgress(1050, (t) => {
          const curX = Math.round(pStart.x + (pEnd.x - pStart.x) * t);
          const curY = Math.round(pStart.y + (pEnd.y - pStart.y) * t);
          const snapped = t > 0.86;
          setDemoCursor({
            x: curX,
            y: curY,
            badge: snapped ? '锁定目标圆点 · 生成虚线' : '左键拉出自定义虚线',
            clicking: true
          });
          setWireDraft({
            fromId: 'c_exc',
            fromSide: 'bottom',
            toX: snapped ? pEnd.x : curX,
            toY: snapped ? pEnd.y : curY,
            snapId: snapped ? 'c_br' : null,
            snapSide: snapped ? 'top' : null
          });
        });
        if (!okWire) return;

        setWireDraft(null);
        setLinks((prev) => [
          ...prev.filter((l) => l.id !== 'l_demo_auto'),
          {
            id: 'l_demo_auto',
            source: 'c_exc',
            sourceSide: 'bottom',
            target: 'c_br',
            targetSide: 'top',
            dashed: true
          }
        ]);
        setDemoCursor({ x: pEnd.x, y: pEnd.y, badge: '已锁定上下圆点连线' });
        if (!(await wait(2000))) return;
      }
    })();

    return () => {
      window.cancelAnimationFrame(rafId);
      timers.forEach((tid) => window.clearTimeout(tid));
    };
  }, [autoPlaying]);

  const selectedRoutedWire = useMemo(
    () => routedWires.find((rw) => rw.link.id === selectedLinkId) || null,
    [routedWires, selectedLinkId]
  );

  const activeSculptWire = useMemo(
    () =>
      sculptState ? routedWires.find((rw) => rw.link.id === sculptState.linkId) || null : null,
    [routedWires, sculptState]
  );

  const handleControlsWire = activeSculptWire || selectedRoutedWire;

  return (
    <div
      className="relative mx-auto max-w-6xl"
      onPointerDownCapture={(e) => {
        if ((e.target as HTMLElement | null)?.closest('[data-demo-toggle="true"]')) {
          return;
        }
        if (autoPlaying) {
          stopAutoDemo();
        }
      }}
    >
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
                在线实机演示 · 点小三角 ▶ 展开富文本（自动推开不重叠），左键拖圆点连虚线，右键按住连线自由拉伸凹凸
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-demo-toggle="true"
                onClick={() => {
                  if (autoPlaying) {
                    stopAutoDemo();
                  } else {
                    setAutoPlaying(true);
                  }
                }}
                className={`inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition ${
                  autoPlaying
                    ? 'bg-[#0071e3] text-white shadow-sm hover:bg-[#0062c4]'
                    : 'border border-black/10 bg-white text-[#1d1d1f] shadow-sm hover:bg-[#f5f5f7]'
                }`}
              >
                {autoPlaying ? (
                  <>
                    <Pause className="h-3 w-3" />
                    <span>动画演示中</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3 w-3 fill-current" />
                    <span>播放演示</span>
                  </>
                )}
              </button>
              <Button
                variant="glass"
                size="sm"
                icon={<StickyNote className="h-3.5 w-3.5" />}
                onClick={addBlankNote}
              >
                + 便签
              </Button>
              <Button
                variant="glass"
                size="sm"
                icon={<LayoutGrid className="h-3.5 w-3.5" />}
                onClick={() => {
                  setLinks((prev) =>
                    prev.map((l) => (l.bends ? { ...l, bends: undefined } : l))
                  );
                  setCards((prev) => autoArrangeCards(prev, links, dimsRef.current));
                }}
              >
                自动排版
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
                  setViewport({ x: 14, y: 14, zoom: 0.84 });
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
                            placeholder="输入追问，回车生成实线追问卡…"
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
                    <div className="mt-5 space-y-1.5 rounded-2xl bg-[#f5f5f7] px-3.5 py-3 text-xs leading-relaxed text-[#424245]">
                      <div>
                        • <strong>点击右侧卡片的旋转小三角 ▶</strong>：展开完整富文本与超链接，下方卡片自动顺滑推开不打架。
                      </div>
                      <div>
                        • <strong>左键点连线</strong>可删除；<strong>按住右键拖动任意连线</strong>可捏出多处平滑凹凸（仍自动避开卡片与其他线）。
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-black/[0.06] pt-3 text-[11px] font-medium text-[#515154]">
                  <span>现已验证支持 ChatGPT · Gemini · DeepSeek</span>
                  <span>
                    {cards.length} 卡 / {links.length} 线
                  </span>
                </div>
              </div>
            )}

            {/* Right Interactive v0.2.0 Native Whiteboard */}
            <div
              ref={stageRef}
              onContextMenu={(e) => e.preventDefault()}
              onPointerDownCapture={(e) => {
                if (e.button !== 2) return;
                const target = e.target as HTMLElement | null;
                if (target?.closest('input, textarea')) return;

                const worldPt = screenToWorld(e.clientX, e.clientY);
                const hit = hitTestRoutedWires(
                  routedWiresRef.current,
                  worldPt,
                  24 / Math.max(0.35, vpRef.current.zoom)
                );
                e.preventDefault();
                if (hit) {
                  e.stopPropagation();
                  beginWireSculpt(hit, e.pointerId, e.clientX, e.clientY);
                }
              }}
              onPointerDown={(e) => {
                if (e.button !== 0 || e.target !== e.currentTarget) return;
                const worldPt = screenToWorld(e.clientX, e.clientY);
                const hit = hitTestRoutedWires(
                  routedWiresRef.current,
                  worldPt,
                  16 / Math.max(0.35, vpRef.current.zoom)
                );
                if (hit) {
                  e.stopPropagation();
                  setSelectedLinkId(hit.link.id);
                  setActiveId(null);
                  return;
                }
                setSelectedLinkId(null);
                setActiveId(null);
                setEditingId(null);
                startPan(e);
              }}
              onPointerMove={(e) => {
                if (panning || sculptState || wireDraft) return;
                if (e.target !== e.currentTarget) {
                  if (hoveredLinkId) setHoveredLinkId(null);
                  return;
                }
                const worldPt = screenToWorld(e.clientX, e.clientY);
                const hit = hitTestRoutedWires(
                  routedWiresRef.current,
                  worldPt,
                  18 / Math.max(0.35, vpRef.current.zoom)
                );
                const nextHover = hit ? hit.link.id : null;
                if (nextHover !== hoveredLinkId) setHoveredLinkId(nextHover);
              }}
              style={{
                backgroundImage: 'radial-gradient(#c7c7cc 1.25px, transparent 1.25px)',
                backgroundSize: `${20 * viewport.zoom}px ${20 * viewport.zoom}px`,
                backgroundPosition: `${viewport.x}px ${viewport.y}px`,
                touchAction: 'none'
              }}
              className={`canvas-light-mesh relative h-[520px] overflow-hidden ${
                mode === 'split' ? 'lg:col-span-7' : 'lg:col-span-12'
              } ${
                sculptState || panning
                  ? 'cursor-grabbing'
                  : hoveredLinkId
                    ? 'cursor-pointer'
                    : 'cursor-default'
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
                      <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#515154" />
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

                  {routedWires.map(({ link, d }) => {
                    const isSel = selectedLinkId === link.id;
                    const isSculpt = sculptState?.linkId === link.id;
                    const isHov = hoveredLinkId === link.id;
                    const blue = isSel || isSculpt || isHov;

                    return (
                      <path
                        key={link.id}
                        d={d}
                        fill="none"
                        stroke={blue ? '#0071e3' : link.dashed ? '#515154' : '#1d1d1f'}
                        strokeWidth={isSel || isSculpt ? 2.7 : isHov ? 2.25 : 1.8}
                        strokeDasharray={link.dashed ? '6 4' : undefined}
                        markerEnd={
                          blue
                            ? 'url(#demo-arrow-sel)'
                            : link.dashed
                              ? 'url(#demo-arrow-dashed)'
                              : 'url(#demo-arrow)'
                        }
                      />
                    );
                  })}

                  {wireDraft &&
                    (() => {
                      const s = cardMap.get(wireDraft.fromId);
                      if (!s) return null;
                      const p1 = getAnchor(
                        s,
                        dims[s.id] || estimateCardDimensions(s),
                        wireDraft.fromSide
                      );
                      const p2 = { x: wireDraft.toX, y: wireDraft.toY };
                      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
                      const c1 = getControlVector(wireDraft.fromSide, dist);
                      const c2 = getControlVector(wireDraft.snapSide || 'left', dist);
                      const d = `M ${p1.x} ${p1.y} C ${p1.x + c1.dx} ${p1.y + c1.dy}, ${p2.x + c2.dx} ${p2.y + c2.dy}, ${p2.x} ${p2.y}`;
                      return (
                        <path
                          d={d}
                          fill="none"
                          stroke="#0071e3"
                          strokeWidth={2.2}
                          strokeDasharray="6 4"
                          markerEnd="url(#demo-arrow-sel)"
                        />
                      );
                    })()}
                </svg>

                {cards.map((card) => {
                  const isEd = editingId === card.id;
                  const isAct = activeId === card.id;
                  const isSnap = wireDraft?.snapId === card.id;
                  const isExpanded = Boolean(card.expanded);
                  const isCollapsible = needsCollapse(card.content) || needsCollapse(card.quote);
                  const km = KIND_META[card.kind];

                  const toggleCardExpand = (e: React.MouseEvent) => {
                    e.stopPropagation();
                    setCards((prev) =>
                      prev.map((x) => (x.id === card.id ? { ...x, expanded: !isExpanded } : x))
                    );
                  };

                  return (
                    <div
                      key={card.id}
                      ref={(el) => registerCardEl(card.id, el)}
                      onPointerDown={(e) => {
                        if (e.button !== 0) return;
                        e.stopPropagation();
                        if (isEd) return;
                        if (
                          (e.target as HTMLElement).closest(
                            'button, a, input, textarea, [data-dot], [data-no-card-drag]'
                          )
                        ) {
                          return;
                        }
                        setActiveId(card.id);
                        setSelectedLinkId(null);
                        const el = e.currentTarget;
                        el.setPointerCapture(e.pointerId);
                        const sx = e.clientX;
                        const sy = e.clientY;
                        const cx = card.position.x;
                        const cy = card.position.y;
                        let moved = false;
                        const onMove = (me: PointerEvent) => {
                          const dx = (me.clientX - sx) / viewport.zoom;
                          const dy = (me.clientY - sy) / viewport.zoom;
                          if (Math.abs(dx) > 1 || Math.abs(dy) > 1) moved = true;
                          setCards((prev) =>
                            prev.map((x) =>
                              x.id === card.id
                                ? {
                                    ...x,
                                    position: {
                                      x: Math.round(cx + dx),
                                      y: Math.round(cy + dy)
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
                          if (moved) {
                            setCards((prev) =>
                              resolveCardCollisions(prev, dimsRef.current, {
                                anchorId: card.id,
                                mode: 'general'
                              })
                            );
                          }
                        };
                        el.addEventListener('pointermove', onMove);
                        el.addEventListener('pointerup', onUp);
                      }}
                      onDoubleClick={(e) => {
                        if (isEd) return;
                        if (
                          (e.target as HTMLElement).closest('button, a, input, textarea, [data-dot]')
                        ) {
                          return;
                        }
                        e.stopPropagation();
                        beginEdit(card);
                      }}
                      style={{
                        position: 'absolute',
                        left: `${card.position.x}px`,
                        top: `${card.position.y}px`,
                        width: `${CARD_DEFAULT_W}px`
                      }}
                      className={`group rounded-[20px] border bg-white/95 p-3 text-left shadow-[0_10px_28px_rgba(0,0,0,0.07)] backdrop-blur-xl [overflow-wrap:anywhere] break-words ${
                        autoPlaying ? 'transition-[top,left,box-shadow] duration-300' : 'transition-shadow'
                      } ${
                        isEd
                          ? 'z-30 select-text'
                          : 'z-10 cursor-grab select-none active:cursor-grabbing'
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
                          title="左键拖动圆点连出自定义虚线"
                        >
                          <span className="block h-3 w-3 rounded-full border-2 border-[#86868b] bg-white transition-transform hover:scale-125 hover:border-[#0071e3] hover:bg-[#0071e3]" />
                        </div>
                      ))}

                      <div className="mb-1.5 flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          {isCollapsible && !isEd && (
                            <button
                              type="button"
                              onPointerDown={(e) => e.stopPropagation()}
                              onClick={toggleCardExpand}
                              className="flex h-5 w-5 items-center justify-center rounded-md hover:bg-black/[0.06]"
                              title={isExpanded ? '收起全文' : '展开全部富文本'}
                            >
                              <RotatingTriangle expanded={isExpanded} />
                            </button>
                          )}
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${km.badge}`}
                          >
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
                                  card.color === clr
                                    ? 'ring-1 ring-black/40'
                                    : 'opacity-45 hover:opacity-100'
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
                            rows={3}
                            value={editContent}
                            onChange={(e) => setEditContent(e.target.value)}
                            placeholder="支持 **加粗**、列表与 https:// 链接…"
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
                            <div className="mb-1.5 border-l-2 border-amber-500/80 pl-2 text-xs leading-relaxed text-[#1d1d1f] [overflow-wrap:anywhere]">
                              {renderInlineRichText(card.quote, `dq_${card.id}`)}
                            </div>
                          )}
                          {card.title && (
                            <div className="mb-1 text-xs font-semibold text-[#1d1d1f] [overflow-wrap:anywhere]">
                              {renderInlineRichText(card.title, `dt_${card.id}`)}
                            </div>
                          )}
                          {card.content ? (
                            <div
                              className={`relative rounded-lg bg-[#f5f5f7] px-2 py-1.5 text-[11px] text-[#424245] ${
                                isExpanded ? 'select-text' : 'max-h-[78px] overflow-hidden'
                              }`}
                            >
                              <RichTextView markdown={card.content} />
                              {!isExpanded && isCollapsible && (
                                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-5 bg-gradient-to-t from-[#f5f5f7] to-transparent" />
                              )}
                            </div>
                          ) : (
                            <div className="text-[10.5px] text-[#a1a1a6]">双击卡片写批注…</div>
                          )}

                          {isCollapsible && (
                            <button
                              type="button"
                              onPointerDown={(e) => e.stopPropagation()}
                              onClick={toggleCardExpand}
                              className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-black/[0.045] px-2 py-0.5 text-[10px] font-medium text-[#424245] transition hover:bg-black/[0.08] hover:text-[#1d1d1f]"
                            >
                              <RotatingTriangle expanded={isExpanded} />
                              <span>{isExpanded ? '收起全文' : '展开全部富文本'}</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}

                {/* Top-Layer HTML Wire Bend Handles & Delete/Reset Controls */}
                {handleControlsWire && (
                  <>
                    {handleControlsWire.link.bends?.map((b, bIdx) => {
                      const isAct =
                        sculptState?.linkId === handleControlsWire.link.id &&
                        sculptState.activeIndex === bIdx;
                      return (
                        <div
                          key={`demo_bend_${handleControlsWire.link.id}_${bIdx}`}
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
                          title="拖动微调此处凹凸弧度"
                          className={`h-3.5 w-3.5 cursor-grab rounded-full border-2 border-[#0071e3] shadow-sm transition-transform active:cursor-grabbing ${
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
                            setLinks((p) =>
                              p.filter((x) => x.id !== selectedRoutedWire.link.id)
                            );
                            setSelectedLinkId(null);
                          }}
                          title="删除此连线"
                          className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-red-500 text-white shadow-md transition hover:scale-110"
                        >
                          <X className="h-3.5 w-3.5 stroke-[2.5]" />
                        </button>
                        {Boolean(
                          selectedRoutedWire.link.bends &&
                            selectedRoutedWire.link.bends.length > 0
                        ) && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setLinks((p) =>
                                p.map((x) =>
                                  x.id === selectedRoutedWire.link.id
                                    ? { ...x, bends: undefined }
                                    : x
                                )
                              );
                            }}
                            title="恢复算法默认最优形状"
                            className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[#1d1d1f] text-white shadow-md transition hover:scale-110"
                          >
                            <RotateCcw className="h-3 w-3 stroke-[2.2]" />
                          </button>
                        )}
                      </div>
                    )}
                  </>
                )}

                {/* Virtual Animated Cursor for Auto-Play Demo */}
                {demoCursor && (
                  <div
                    style={{
                      position: 'absolute',
                      left: `${demoCursor.x}px`,
                      top: `${demoCursor.y}px`,
                      zIndex: 55,
                      pointerEvents: 'none'
                    }}
                    className="transition-[left,top] duration-75 ease-out"
                  >
                    {demoCursor.clicking && (
                      <span className="absolute -left-2.5 -top-2.5 h-6 w-6 animate-ping rounded-full bg-[#0071e3]/35" />
                    )}
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      className="drop-shadow-[0_2px_6px_rgba(0,0,0,0.28)]"
                    >
                      <path
                        d="M4 3.5L19.5 11.2L12.3 13.4L9.8 20.5L4 3.5Z"
                        fill="#1d1d1f"
                        stroke="#ffffff"
                        strokeWidth="1.8"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <div className="mt-1 whitespace-nowrap rounded-full border border-white/60 bg-[#1d1d1f]/90 px-2.5 py-0.5 text-[10.5px] font-medium text-white shadow-md backdrop-blur">
                      {demoCursor.badge}
                    </div>
                  </div>
                )}
              </div>

              {/* Top Floating Step Caption Pill during Auto-Play Demo */}
              {demoCaption && (
                <div className="pointer-events-none absolute left-1/2 top-3 z-30 -translate-x-1/2 rounded-full border border-black/10 bg-white/95 px-3.5 py-1 text-[11px] font-medium text-[#1d1d1f] shadow-md backdrop-blur">
                  {demoCaption}
                </div>
              )}

              {/* Bottom-left Zoom Pill */}
              <div
                onPointerDown={(e) => e.stopPropagation()}
                className="absolute bottom-3 left-3 z-30 flex items-center gap-1 rounded-full border border-black/10 bg-white/95 p-1 shadow-sm"
              >
                <button
                  type="button"
                  onClick={() =>
                    setViewport((v) => ({ ...v, zoom: Math.max(0.38, v.zoom - 0.12) }))
                  }
                  className="rounded-full p-1 text-[#1d1d1f] hover:bg-black/[0.06]"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="min-w-[40px] text-center text-[11px] font-medium text-[#6e6e73]">
                  {Math.round(viewport.zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setViewport((v) => ({ ...v, zoom: Math.min(1.85, v.zoom + 0.12) }))
                  }
                  className="rounded-full p-1 text-[#1d1d1f] hover:bg-black/[0.06]"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewport({ x: 14, y: 14, zoom: 0.84 })}
                  className="rounded-full p-1 text-[#1d1d1f] hover:bg-black/[0.06]"
                  title="复位视角"
                >
                  <Maximize className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Bottom-right Updated Legend Pill: Solid = Conversation/Branch, Dashed = Custom */}
              <div className="pointer-events-none absolute bottom-3 right-3.5 z-20 flex flex-wrap items-center gap-2.5 rounded-full border border-black/10 bg-white/95 px-3 py-1.5 text-[10.5px] font-medium text-[#424245] shadow-sm backdrop-blur">
                <span className="inline-flex items-center gap-1.5">
                  <svg width="22" height="10" viewBox="0 0 24 10" className="shrink-0">
                    <line x1="1" y1="5" x2="18" y2="5" stroke="#1d1d1f" strokeWidth="1.8" />
                    <path d="M 16 1.8 L 22.5 5 L 16 8.2 z" fill="#1d1d1f" />
                  </svg>
                  <span>
                    <strong className="font-semibold text-[#1d1d1f]">实线</strong> 原对话脉络 / 分叉追问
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
          </div>
        </div>
      </Glass>
    </div>
  );
};
