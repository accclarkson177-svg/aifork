import React, { useMemo, useRef, useState } from 'react';
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps
} from '@xyflow/react';
import dagre from 'dagre';
import { GitBranch, GitBranchPlus, MessageSquareText, Network, Send, Sparkles } from 'lucide-react';

interface DemoBranchItem {
  id: string;
  quote: string;
  question: string;
  answer: string;
}

interface DemoNodeData extends Record<string, unknown> {
  badge: string;
  title: string;
  subtitle: string;
  isBranch: boolean;
  isActive: boolean;
  onSelect: () => void;
}

const DemoCardNode: React.FC<NodeProps<Node<DemoNodeData>>> = ({ data }) => (
  <div
    onClick={data.onSelect}
    className={`w-[220px] cursor-pointer rounded-xl border p-2.5 text-left shadow-lg transition ${
      data.isBranch
        ? data.isActive
          ? 'border-amber-400 bg-emerald-950 ring-2 ring-amber-400/30'
          : 'border-emerald-500/60 bg-slate-900 hover:border-emerald-400'
        : 'border-sky-500/50 bg-slate-900'
    }`}
  >
    <Handle type="target" position={Position.Left} className="!h-2 !w-2 !bg-emerald-400" />
    <div className="mb-1 flex items-center justify-between">
      <span
        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
          data.isBranch ? 'bg-emerald-500/20 text-emerald-300' : 'bg-sky-500/20 text-sky-300'
        }`}
      >
        {data.badge}
      </span>
    </div>
    <div className="mb-1 line-clamp-2 text-xs font-semibold text-slate-100">{data.title}</div>
    <div className="line-clamp-2 text-[11px] text-slate-400">{data.subtitle}</div>
    <Handle type="source" position={Position.Right} className="!h-2 !w-2 !bg-emerald-400" />
  </div>
);

const nodeTypes = { demoNode: DemoCardNode };

const INITIAL_BRANCHES: DemoBranchItem[] = [
  {
    id: 'b1',
    quote: '拉格朗日中值定理',
    question: '为什么这里要求闭区间连续、开区间可导？',
    answer:
      '闭区间连续保证函数在端点不会发生跳跃间断（满足极值定理前提）；开区间可导则允许端点处切线垂直（如半圆端点），条件更宽泛且足以通过罗尔定理推导出存在 ξ 使得 f′(ξ) = [f(b)-f(a)]/(b-a)。'
  },
  {
    id: 'b2',
    quote: '佩亚诺余项 o((x-x₀)ⁿ)',
    question: '求极限时该用佩亚诺余项还是拉格朗日余项？',
    answer:
      '局部求极限（x → x₀）优先用佩亚诺余项，因为它只需局部 n 阶可导且高阶无穷小化简极快；而证明不等式或估计全局近似误差界时，必须用拉格朗日余项。'
  }
];

export const LiveDemo: React.FC = () => {
  const [branches, setBranches] = useState<DemoBranchItem[]>(INITIAL_BRANCHES);
  const [activeId, setActiveId] = useState<string>('b1');
  const [tab, setTab] = useState<'mindmap' | 'thread'>('mindmap');
  const [selectedQuote, setSelectedQuote] = useState<string>('');
  const [questionInput, setQuestionInput] = useState<string>('');
  const articleRef = useRef<HTMLDivElement | null>(null);

  const handleTextMouseUp = () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return;
    if (!articleRef.current || !articleRef.current.contains(sel.anchorNode)) return;
    const text = sel.toString().trim();
    if (text.length >= 2 && text.length <= 80) {
      setSelectedQuote(text);
    }
  };

  const handleAddBranch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedQuote || !questionInput.trim()) return;
    const newId = `b_${Date.now()}`;
    const newItem: DemoBranchItem = {
      id: newId,
      quote: selectedQuote,
      question: questionInput.trim(),
      answer: `【原生模型子线程解答】针对你划选的「${selectedQuote}」：在真实插件中，AIFork 会直接复用你当前 ChatGPT 会话的原生模型与上下文流式生成解答，并自动折叠主流消息、同步挂载到右侧导图节点中！`
    };
    setBranches((prev) => [...prev, newItem]);
    setActiveId(newId);
    setSelectedQuote('');
    setQuestionInput('');
    window.getSelection()?.removeAllRanges();
  };

  const { nodes, edges } = useMemo(() => {
    const g = new dagre.graphlib.Graph();
    g.setDefaultEdgeLabel(() => ({}));
    g.setGraph({ rankdir: 'LR', ranksep: 65, nodesep: 24 });

    const W = 220;
    const H = 96;

    g.setNode('main-1', { width: W, height: H });
    g.setNode('main-2', { width: W, height: H });
    g.setEdge('main-1', 'main-2');

    const rawEdges: Edge[] = [
      {
        id: 'e-m1-m2',
        source: 'main-1',
        target: 'main-2',
        style: { stroke: '#64748b', strokeWidth: 1.5, strokeDasharray: '4 3' },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#64748b' }
      }
    ];

    branches.forEach((b) => {
      g.setNode(b.id, { width: W, height: H });
      g.setEdge('main-1', b.id);
      rawEdges.push({
        id: `e-m1-${b.id}`,
        source: 'main-1',
        target: b.id,
        style: { stroke: '#10b981', strokeWidth: 2 },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#10b981' }
      });
    });

    dagre.layout(g);

    const p1 = g.node('main-1');
    const p2 = g.node('main-2');

    const flowNodes: Node<DemoNodeData>[] = [
      {
        id: 'main-1',
        type: 'demoNode',
        position: { x: p1.x - W / 2, y: p1.y - H / 2 },
        data: {
          badge: '主线 #1',
          title: '泰勒公式是怎么推导出来的？',
          subtitle: '从多项式逼近与拉格朗日中值定理出发推导余项…',
          isBranch: false,
          isActive: false,
          onSelect: () => {}
        }
      },
      {
        id: 'main-2',
        type: 'demoNode',
        position: { x: p2.x - W / 2, y: p2.y - H / 2 },
        data: {
          badge: '主线 #2',
          title: '那多元函数的二阶泰勒展开呢？',
          subtitle: '引入梯度向量与 Hessian 矩阵表示二次型余项…',
          isBranch: false,
          isActive: false,
          onSelect: () => {}
        }
      },
      ...branches.map((b, i) => {
        const pb = g.node(b.id);
        return {
          id: b.id,
          type: 'demoNode',
          position: { x: pb.x - W / 2, y: pb.y - H / 2 },
          data: {
            badge: `🌿 划线分支 #${i + 1}`,
            title: b.question,
            subtitle: `锚点：“${b.quote}”`,
            isBranch: true,
            isActive: b.id === activeId,
            onSelect: () => {
              setActiveId(b.id);
              setTab('thread');
            }
          }
        };
      })
    ];

    return { nodes: flowNodes, edges: rawEdges };
  }, [branches, activeId]);

  const activeBranch = branches.find((b) => b.id === activeId) || branches[0];

  return (
    <div className="overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/60 shadow-2xl">
      {/* Top Window Chrome */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full bg-rose-500/80" />
          <span className="h-3 w-3 rounded-full bg-amber-500/80" />
          <span className="h-3 w-3 rounded-full bg-emerald-500/80" />
          <span className="ml-2 text-xs font-medium text-slate-400">
            在线免安装试玩：试着用鼠标在左侧回答里<strong className="text-emerald-400">划选任意一句话</strong>发起追问！
          </span>
        </div>
        <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
          Interactive Playground
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left: Simulated ChatGPT Main Stream */}
        <div className="border-b border-slate-800 p-5 lg:col-span-6 lg:border-b-0 lg:border-r">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              ChatGPT 主对话流（保持清爽，无支线刷屏）
            </span>
          </div>

          <div className="space-y-4">
            <div className="ml-auto max-w-[85%] rounded-2xl bg-slate-800 px-4 py-2.5 text-xs text-slate-100">
              泰勒公式是怎么推导出来的？它的两个余项有什么区别？
            </div>

            <div
              ref={articleRef}
              onMouseUp={handleTextMouseUp}
              className="rounded-2xl border border-slate-800 bg-slate-950/80 p-4 text-xs leading-relaxed text-slate-200"
            >
              <p className="mb-2.5">
                泰勒公式的核心思想是<strong>用高阶多项式在某点邻域内逼近复杂函数</strong>。设函数{' '}
                <code>f(x)</code> 在点 <code>x₀</code> 处具有 <code>n</code> 阶导数，我们构造多项式使其在{' '}
                <code>x₀</code> 处的各阶导数值与原函数完全一致。
              </p>
              <p className="mb-2.5">
                为了估计近似误差，对误差函数连续应用柯西中值定理或{' '}
                <span
                  onClick={() => {
                    setActiveId('b1');
                    setTab('thread');
                  }}
                  className="cursor-pointer bg-emerald-500/20 underline decoration-emerald-400 decoration-wavy underline-offset-4"
                >
                  拉格朗日中值定理
                </span>
                ，即可得到精确定量误差的拉格朗日余项；若只需要定性分析高阶无穷小阶数，则可写成{' '}
                <span
                  onClick={() => {
                    setActiveId('b2');
                    setTab('thread');
                  }}
                  className="cursor-pointer bg-emerald-500/20 underline decoration-emerald-400 decoration-wavy underline-offset-4"
                >
                  佩亚诺余项 o((x-x₀)ⁿ)
                </span>
                。
              </p>
              <p className="text-[11px] text-emerald-400/90">
                👆 提示：用鼠标选中上方任意文字（如“柯西中值定理”），或在点击绿色波浪线切换分支！
              </p>
            </div>

            {/* Inline Selection Ask Box when user highlights text */}
            {selectedQuote && (
              <form
                onSubmit={handleAddBranch}
                className="rounded-2xl border border-emerald-500/50 bg-emerald-950/30 p-3"
              >
                <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-emerald-300">
                  <span className="flex items-center gap-1.5">
                    <GitBranchPlus className="h-3.5 w-3.5" />
                    已划选：“{selectedQuote}”
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedQuote('')}
                    className="text-[11px] text-slate-400 hover:text-slate-200"
                  >
                    取消
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={questionInput}
                    onChange={(e) => setQuestionInput(e.target.value)}
                    placeholder="输入你的追问（如：柯西中值定理和拉格朗日有什么关系？）"
                    className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 outline-none focus:border-emerald-400"
                    autoFocus
                  />
                  <button
                    type="submit"
                    className="flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                  >
                    <Send className="h-3.5 w-3.5" />
                    生成导图分支
                  </button>
                </div>
              </form>
            )}

            {/* Collapsed Pill Demo */}
            <div className="flex items-center justify-between rounded-full border border-dashed border-emerald-500/40 bg-emerald-500/10 px-3.5 py-1.5 text-[11px] text-emerald-300">
              <span>🌿 已自动折叠 {branches.length} 条支线追问，主干阅读不被打断</span>
              <span className="font-semibold">右侧实时成图 →</span>
            </div>

            <div className="ml-auto max-w-[85%] rounded-2xl bg-slate-800 px-4 py-2.5 text-xs text-slate-100">
              那多元函数的二阶泰勒展开呢？
            </div>
          </div>
        </div>

        {/* Right: AIFork Dual-Mode Panel */}
        <div className="flex h-[460px] flex-col bg-slate-950 lg:col-span-6">
          <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/80 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <GitBranch className="h-4 w-4 text-emerald-400" />
              <span className="text-xs font-bold text-slate-100">AIFork 侧边画布</span>
            </div>

            <div className="flex rounded-lg border border-slate-800 bg-slate-950 p-0.5">
              <button
                type="button"
                onClick={() => setTab('mindmap')}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  tab === 'mindmap'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Network className="h-3.5 w-3.5" />
                思维导图 ({branches.length + 2})
              </button>
              <button
                type="button"
                onClick={() => setTab('thread')}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  tab === 'thread'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <MessageSquareText className="h-3.5 w-3.5" />
                子线程详情
              </button>
            </div>
          </div>

          <div className="min-h-0 flex-1">
            {tab === 'mindmap' ? (
              <ReactFlow
                nodes={nodes}
                edges={edges}
                nodeTypes={nodeTypes}
                fitView
                fitViewOptions={{ padding: 0.22 }}
                proOptions={{ hideAttribution: true }}
              >
                <Background color="#1e293b" gap={18} />
                <Controls className="!border-slate-700 !bg-slate-900 [&>button]:!border-slate-700 [&>button]:!bg-slate-900" />
              </ReactFlow>
            ) : (
              <div className="flex h-full flex-col p-4">
                <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1">
                  {branches.map((b, idx) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setActiveId(b.id)}
                      className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium ${
                        b.id === activeBranch.id
                          ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/50'
                          : 'bg-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      #{idx + 1} {b.quote}
                    </button>
                  ))}
                </div>

                {activeBranch && (
                  <div className="flex-1 overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
                    <div className="mb-2 flex items-center gap-1.5 text-[11px] text-emerald-400">
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>引用原文：“{activeBranch.quote}”</span>
                    </div>
                    <h4 className="mb-2 text-sm font-semibold text-slate-100">
                      Q: {activeBranch.question}
                    </h4>
                    <p className="text-xs leading-relaxed text-slate-300">{activeBranch.answer}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
