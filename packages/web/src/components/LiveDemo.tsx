import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  applyNodeChanges,
  Background,
  BackgroundVariant,
  ConnectionMode,
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeChange,
  type NodeProps
} from '@xyflow/react';
import { Button, Glass, Input, SegmentedControl } from 'glisse';
import { ArrowUpRight, BookmarkPlus, GitBranchPlus, RotateCcw } from 'lucide-react';

interface DemoCardItem {
  id: string;
  tag: string;
  quote?: string;
  title: string;
  body: string;
  isMain?: boolean;
  position: { x: number; y: number };
}

interface GlassNodeData extends Record<string, unknown> {
  item: DemoCardItem;
  isActive: boolean;
  onSelect: (id: string) => void;
}

const LiquidGlassFlowNode: React.FC<NodeProps<Node<GlassNodeData>>> = ({ data }) => {
  const { item, isActive, onSelect } = data;

  return (
    <div onClick={() => onSelect(item.id)} className="cursor-grab active:cursor-grabbing">
      <Handle
        type="target"
        position={Position.Left}
        className="!h-2.5 !w-2.5 !border-2 !border-white !bg-[#1d1d1f]/60"
      />
      <Glass
        variant="regular"
        interactive
        className={`w-[244px] rounded-[22px] p-3.5 text-left transition-shadow ${
          isActive
            ? 'ring-1 ring-[#1d1d1f]/25 shadow-[0_16px_38px_rgba(0,0,0,0.10)]'
            : 'shadow-[0_8px_24px_rgba(0,0,0,0.06)]'
        }`}
      >
        <div className="mb-1.5 flex items-center justify-between">
          <span className="rounded-full bg-black/[0.05] px-2.5 py-0.5 text-[10px] font-medium tracking-tight text-[#6e6e73]">
            {item.tag}
          </span>
        </div>

        {item.quote && (
          <div className="mb-1.5 line-clamp-1 border-l-2 border-[#1d1d1f]/25 pl-2 text-[11px] text-[#6e6e73]">
            “{item.quote}”
          </div>
        )}

        <div className="mb-1 line-clamp-2 text-[12.5px] font-semibold leading-snug tracking-tight text-[#1d1d1f]">
          {item.title}
        </div>
        <div className="line-clamp-3 text-[11px] leading-relaxed text-[#6e6e73]">{item.body}</div>
      </Glass>
      <Handle
        type="source"
        position={Position.Right}
        className="!h-2.5 !w-2.5 !border-2 !border-white !bg-[#1d1d1f]/60"
      />
    </div>
  );
};

const nodeTypes = { glassNode: LiquidGlassFlowNode };

const INITIAL_CARDS: DemoCardItem[] = [
  {
    id: 'root',
    tag: '主对话 #1',
    title: '泰勒公式的本质与余项区分',
    body: '用多项式在邻域逼近复杂光滑函数，通过高阶导数匹配局部曲率。',
    isMain: true,
    position: { x: 24, y: 118 }
  },
  {
    id: 'b1',
    tag: '分叉追问',
    quote: '拉格朗日中值定理',
    title: '为什么闭区间连续、开区间可导？',
    body: '闭区间连续确保极值存在，开区间可导容许端点切线垂直，条件更普适。',
    position: { x: 326, y: 26 }
  },
  {
    id: 'b2',
    tag: '划词摘录',
    quote: '佩亚诺余项 o((x-x₀)ⁿ)',
    title: '求极限优先选佩亚诺余项',
    body: '局部定性高阶无穷小化简极快；证明全局不等式误差界则用拉格朗日余项。',
    position: { x: 326, y: 204 }
  }
];

const INITIAL_EDGES: Edge[] = [
  {
    id: 'e-root-b1',
    source: 'root',
    target: 'b1',
    style: { stroke: '#86868b', strokeWidth: 1.5 },
    markerEnd: { type: MarkerType.ArrowClosed, color: '#86868b' }
  },
  {
    id: 'e-root-b2',
    source: 'root',
    target: 'b2',
    style: { stroke: '#86868b', strokeWidth: 1.5 },
    markerEnd: { type: MarkerType.ArrowClosed, color: '#86868b' }
  }
];

export const LiveDemo: React.FC = () => {
  const [cards, setCards] = useState<DemoCardItem[]>(INITIAL_CARDS);
  const [edges, setEdges] = useState<Edge[]>(INITIAL_EDGES);
  const [activeId, setActiveId] = useState<string>('b1');
  const [mode, setMode] = useState<string>('split');
  const [selectedQuote, setSelectedQuote] = useState<string>('');
  const [askInput, setAskInput] = useState<string>('');
  const [askingMode, setAskingMode] = useState<boolean>(false);
  const articleRef = useRef<HTMLDivElement | null>(null);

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

  const spawnCard = (kind: 'excerpt' | 'branch', questionText?: string) => {
    if (!selectedQuote) return;
    const newId = `node_${Date.now()}`;
    const maxY = cards.reduce((acc, c) => Math.max(acc, c.position.y), 60);
    const nextCard: DemoCardItem = {
      id: newId,
      tag: kind === 'excerpt' ? '划词摘录' : '分叉追问',
      quote: selectedQuote,
      title: kind === 'excerpt' ? '重点摘录便签' : questionText || '这步推导的直观几何意义？',
      body:
        kind === 'excerpt'
          ? `已从左侧原文静默摘录「${selectedQuote}」，可任意拖拽位置或手动连线。`
          : `针对「${selectedQuote}」：直接复用当前会话原生上下文流式生成解答，不污染主线阅读节奏。`,
      position: { x: 332, y: Math.min(340, maxY + 135) }
    };

    setCards((prev) => [...prev, nextCard]);
    setEdges((prev) => [
      ...prev,
      {
        id: `e-root-${newId}`,
        source: 'root',
        target: newId,
        style: { stroke: '#1d1d1f', strokeWidth: 1.6 },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#1d1d1f' }
      }
    ]);
    setActiveId(newId);
    setSelectedQuote('');
    setAskInput('');
    setAskingMode(false);
    window.getSelection()?.removeAllRanges();
  };

  const handleNodesChange = useCallback((changes: NodeChange<Node<GlassNodeData>>[]) => {
    setCards((prev) => {
      const dummy: Node<GlassNodeData>[] = prev.map((c) => ({
        id: c.id,
        type: 'glassNode',
        position: c.position,
        data: {} as GlassNodeData
      }));
      const updated = applyNodeChanges(changes, dummy);
      const posMap = new Map(updated.map((n) => [n.id, n.position]));
      return prev.map((c) => ({ ...c, position: posMap.get(c.id) || c.position }));
    });
  }, []);

  const flowNodes: Node<GlassNodeData>[] = useMemo(
    () =>
      cards.map((item) => ({
        id: item.id,
        type: 'glassNode',
        position: item.position,
        data: {
          item,
          isActive: item.id === activeId,
          onSelect: setActiveId
        }
      })),
    [cards, activeId]
  );

  const resetDemo = () => {
    setCards(INITIAL_CARDS);
    setEdges(INITIAL_EDGES);
    setActiveId('b1');
    setSelectedQuote('');
  };

  return (
    <div className="relative mx-auto max-w-6xl">
      {/* Subtle colorful ambient orbs behind the glass studio frame so borders refract real light */}
      <div className="pointer-events-none absolute -left-10 top-12 h-64 w-64 rounded-full bg-[#cfe0ff]/60 blur-3xl" />
      <div className="pointer-events-none absolute -right-8 bottom-10 h-64 w-64 rounded-full bg-[#f5dec9]/60 blur-3xl" />

      <Glass
        variant="regular"
        className="relative overflow-hidden rounded-[32px] p-2 shadow-[0_24px_70px_rgba(0,0,0,0.08)]"
      >
        <div className="overflow-hidden rounded-[26px] border border-black/[0.06] bg-white/80">
          {/* macOS Tahoe Liquid Glass Window Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] bg-[#fbfbfd]/90 px-5 py-3">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-[#ff5f57] ring-1 ring-black/10" />
              <span className="h-3 w-3 rounded-full bg-[#febc2e] ring-1 ring-black/10" />
              <span className="h-3 w-3 rounded-full bg-[#28c840] ring-1 ring-black/10" />
              <span className="ml-3 text-xs font-medium tracking-tight text-[#6e6e73]">
                互动预览 · 用鼠标划选左侧段落，或拖拽右侧液态玻璃节点
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <SegmentedControl
                size="sm"
                value={mode}
                onValueChange={(v) => v && setMode(v)}
                items={[
                  { value: 'split', label: '并排分屏' },
                  { value: 'canvas', label: '纯白板画布' }
                ]}
              />
              <Button
                variant="glass"
                size="sm"
                icon={<RotateCcw className="h-3.5 w-3.5" />}
                aria-label="重置演示"
                onClick={resetDemo}
              />
            </div>
          </div>

          {/* Split Workspace Body */}
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Left Pane: Clean Daylight Reading View */}
            {mode === 'split' && (
              <div className="flex flex-col justify-between border-b border-black/[0.06] bg-white p-6 sm:p-8 lg:col-span-5 lg:border-b-0 lg:border-r">
                <div>
                  <div className="mb-5 inline-flex rounded-2xl bg-[#f5f5f7] px-4 py-2.5 text-xs font-medium text-[#1d1d1f]">
                    泰勒公式是怎么推导出来的？它的两个余项该如何选择？
                  </div>

                  <div
                    ref={articleRef}
                    onMouseUp={handleSelectText}
                    className="space-y-3.5 text-[13.5px] leading-[1.75] text-[#1d1d1f]"
                  >
                    <p>
                      泰勒展开的核心直觉是<strong>以简驭繁</strong>：用高次多项式在某点{' '}
                      <code className="rounded bg-[#f5f5f7] px-1.5 py-0.5 text-xs">x₀</code>{' '}
                      附近拟合复杂函数，令各阶导数逐一对齐。
                    </p>
                    <p>
                      当我们衡量多项式与原函数之间的截断误差时，对辅助函数反复应用柯西定理或
                      <span
                        onClick={() => setActiveId('b1')}
                        className="mx-0.5 cursor-pointer rounded bg-[#1d1d1f]/[0.06] px-1 underline decoration-[#1d1d1f]/40 decoration-wavy underline-offset-4 transition hover:bg-[#1d1d1f]/[0.11]"
                      >
                        拉格朗日中值定理
                      </span>
                      ，就能给出精确估计全局误差上界的拉格朗日余项；如果只关心无穷小趋近速度，则记为
                      <span
                        onClick={() => setActiveId('b2')}
                        className="mx-0.5 cursor-pointer rounded bg-[#1d1d1f]/[0.06] px-1 underline decoration-[#1d1d1f]/40 decoration-wavy underline-offset-4 transition hover:bg-[#1d1d1f]/[0.11]"
                      >
                        佩亚诺余项 o((x-x₀)ⁿ)
                      </span>
                      。
                    </p>
                  </div>

                  {/* Floating Glisse Liquid Glass Selection Lens */}
                  {selectedQuote ? (
                    <Glass variant="regular" className="mt-5 rounded-2xl p-3.5">
                      <div className="mb-2 flex items-center justify-between text-xs">
                        <span className="line-clamp-1 font-medium text-[#1d1d1f]">
                          已选中：“{selectedQuote}”
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedQuote('')}
                          className="ml-2 shrink-0 text-[11px] text-[#86868b] hover:text-[#1d1d1f]"
                        >
                          取消
                        </button>
                      </div>

                      {!askingMode ? (
                        <div className="flex flex-wrap gap-2">
                          <Button
                            variant="glass"
                            size="sm"
                            icon={<BookmarkPlus className="h-3.5 w-3.5" />}
                            onClick={() => spawnCard('excerpt')}
                          >
                            摘录成卡
                          </Button>
                          <Button
                            variant="filled"
                            tint="#1d1d1f"
                            size="sm"
                            icon={<GitBranchPlus className="h-3.5 w-3.5" />}
                            onClick={() => setAskingMode(true)}
                          >
                            划线分叉追问
                          </Button>
                        </div>
                      ) : (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            spawnCard('branch', askInput);
                          }}
                          className="flex items-center gap-2"
                        >
                          <div className="flex-1">
                            <Input
                              size="sm"
                              value={askInput}
                              onValueChange={setAskInput}
                              placeholder="输入追问，回车在右侧长出玻璃节点…"
                              autoFocus
                            />
                          </div>
                          <Button
                            type="submit"
                            variant="filled"
                            tint="#1d1d1f"
                            size="sm"
                            icon={<ArrowUpRight className="h-3.5 w-3.5" />}
                          >
                            发送
                          </Button>
                        </form>
                      )}
                    </Glass>
                  ) : (
                    <div className="mt-6 rounded-2xl bg-[#f5f5f7]/80 px-3.5 py-2.5 text-xs text-[#6e6e73]">
                      试着用鼠标划选上方段落中的任意词语（例如“柯西定理”或“以简驭繁”），体验原位分叉。
                    </div>
                  )}
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-black/[0.05] pt-3 text-[11px] text-[#86868b]">
                  <span>左侧原生对话流零乱码侵入</span>
                  <span>已生成 {cards.length} 张思维卡片</span>
                </div>
              </div>
            )}

            {/* Right Pane: Spatial Canvas with Draggable Liquid Glass Cards */}
            <div
              className={`canvas-light-mesh relative h-[480px] ${
                mode === 'split' ? 'lg:col-span-7' : 'lg:col-span-12'
              }`}
            >
              {/* Soft decorative typography watermark behind canvas so dragging glass cards visibly bends background lines! */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden select-none">
                <div className="h-56 w-56 rounded-full bg-gradient-to-tr from-[#cce0ff]/50 via-[#e8dff5]/40 to-[#fae3cf]/50 blur-2xl" />
              </div>

              <ReactFlow
                nodes={flowNodes}
                edges={edges}
                nodeTypes={nodeTypes}
                connectionMode={ConnectionMode.Loose}
                onNodesChange={handleNodesChange}
                fitView
                fitViewOptions={{ padding: 0.2 }}
                proOptions={{ hideAttribution: true }}
              >
                <Background variant={BackgroundVariant.Dots} color="#c7c7cc" gap={20} size={1.3} />
                <Controls className="!rounded-2xl !border-black/10 !bg-white/80 !shadow-sm [&>button]:!border-black/5 [&>button]:!bg-transparent [&>button]:!fill-[#1d1d1f]" />
              </ReactFlow>
            </div>
          </div>
        </div>
      </Glass>
    </div>
  );
};
