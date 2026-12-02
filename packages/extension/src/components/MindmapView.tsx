import React, { useMemo, useState } from 'react';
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
import { ExternalLink, GitBranch, MessageSquare, Sparkles } from 'lucide-react';
import type { ConversationGraph, QANode } from '../core/tree';

interface MindmapNodeData extends Record<string, unknown> {
  qa: QANode;
  isActive: boolean;
  onInspect: (qa: QANode) => void;
}

const QAMindNode: React.FC<NodeProps<Node<MindmapNodeData>>> = ({ data }) => {
  const { qa, isActive, onInspect } = data;
  const isBranch = qa.kind === 'branch';

  return (
    <div
      onClick={() => onInspect(qa)}
      className={`w-[230px] cursor-pointer rounded-xl border p-2.5 text-left shadow-lg transition ${
        isBranch
          ? isActive
            ? 'border-amber-400 bg-emerald-950/95 ring-2 ring-amber-400/40'
            : 'border-emerald-500/60 bg-slate-900/95 hover:border-emerald-400'
          : isActive
            ? 'border-sky-400 bg-slate-800 ring-2 ring-sky-400/40'
            : 'border-slate-700 bg-slate-900 hover:border-slate-500'
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-2 !w-2 !border-slate-600 !bg-emerald-400"
      />

      <div className="mb-1 flex items-center justify-between gap-1">
        <span
          className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
            isBranch
              ? 'bg-emerald-500/20 text-emerald-300'
              : 'bg-sky-500/20 text-sky-300'
          }`}
        >
          {isBranch ? <GitBranch className="h-2.5 w-2.5" /> : <MessageSquare className="h-2.5 w-2.5" />}
          {isBranch ? '划线支线' : `主线 #${qa.index}`}
        </span>
        {qa.branchMeta && (
          <span className="max-w-[115px] truncate text-[10px] text-amber-300/90">
            “{qa.branchMeta.quote}”
          </span>
        )}
      </div>

      <div className="mb-1 line-clamp-2 text-xs font-semibold text-slate-100">
        {qa.question}
      </div>

      <div className="line-clamp-2 text-[11px] leading-snug text-slate-400">
        {qa.answerText || '⏳ 生成中…'}
      </div>

      <Handle
        type="source"
        position={Position.Right}
        className="!h-2 !w-2 !border-slate-600 !bg-emerald-400"
      />
    </div>
  );
};

const nodeTypes = {
  qaNode: QAMindNode
};

interface MindmapViewProps {
  graph: ConversationGraph;
  activeBranchId: string | null;
  onSelectBranch: (branchId: string) => void;
  onSwitchToThread: () => void;
  onJumpToMessage: (messageId: string) => void;
}

export const MindmapView: React.FC<MindmapViewProps> = ({
  graph,
  activeBranchId,
  onSelectBranch,
  onSwitchToThread,
  onJumpToMessage
}) => {
  const [selectedQA, setSelectedQA] = useState<QANode | null>(null);

  const { nodes, edges } = useMemo(() => {
    const g = new dagre.graphlib.Graph();
    g.setDefaultEdgeLabel(() => ({}));
    g.setGraph({ rankdir: 'LR', ranksep: 64, nodesep: 28 });

    const NODE_WIDTH = 230;
    const NODE_HEIGHT = 104;

    graph.nodes.forEach((qa) => {
      g.setNode(qa.id, { width: NODE_WIDTH, height: NODE_HEIGHT });
    });

    const rawEdges: Edge[] = [];

    graph.nodes.forEach((qa) => {
      if (!qa.parentNodeId) return;
      const isBranch = qa.kind === 'branch';
      g.setEdge(qa.parentNodeId, qa.id);

      rawEdges.push({
        id: `e-${qa.parentNodeId}-${qa.id}`,
        source: qa.parentNodeId,
        target: qa.id,
        animated: isBranch && !qa.answerText,
        style: {
          stroke: isBranch ? '#10b981' : '#64748b',
          strokeWidth: isBranch ? 2 : 1.5,
          strokeDasharray: isBranch ? undefined : '4 3'
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: isBranch ? '#10b981' : '#64748b'
        }
      });
    });

    dagre.layout(g);

    const layoutedNodes: Node<MindmapNodeData>[] = graph.nodes.map((qa) => {
      const pos = g.node(qa.id) || { x: 0, y: 0 };
      const isActive =
        selectedQA?.id === qa.id ||
        (Boolean(activeBranchId) && qa.branchMeta?.branchId === activeBranchId);

      return {
        id: qa.id,
        type: 'qaNode',
        position: {
          x: pos.x - NODE_WIDTH / 2,
          y: pos.y - NODE_HEIGHT / 2
        },
        data: {
          qa,
          isActive,
          onInspect: (clicked) => {
            setSelectedQA(clicked);
            if (clicked.branchMeta) {
              onSelectBranch(clicked.branchMeta.branchId);
            }
          }
        }
      };
    });

    return { nodes: layoutedNodes, edges: rawEdges };
  }, [graph, activeBranchId, selectedQA, onSelectBranch]);

  if (graph.nodes.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-6 text-center">
        <Sparkles className="mb-2 h-7 w-7 text-emerald-400" />
        <p className="text-xs text-slate-400">开始对话后，这里会自动生成问答脉络思维导图。</p>
      </div>
    );
  }

  return (
    <div className="relative flex h-full flex-col">
      <div className="flex-1 bg-slate-950">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          fitView
          fitViewOptions={{ padding: 0.2 }}
          minZoom={0.25}
          maxZoom={1.6}
          proOptions={{ hideAttribution: true }}
        >
          <Background color="#1e293b" gap={18} />
          <Controls className="!border-slate-700 !bg-slate-900 !fill-slate-200 [&>button]:!border-slate-700 [&>button]:!bg-slate-900 [&>button:hover]:!bg-slate-800" />
        </ReactFlow>
      </div>

      {/* Node Inspector Drawer at bottom of Mindmap */}
      {selectedQA && (
        <div className="max-h-[44%] overflow-y-auto border-t border-slate-800 bg-slate-900/95 p-3.5 backdrop-blur">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-emerald-400">
              {selectedQA.kind === 'branch'
                ? `🌿 划线分支 (“${selectedQA.branchMeta?.quote}”)`
                : `💬 主线第 ${selectedQA.index} 轮问答`}
            </span>
            <div className="flex items-center gap-1.5">
              {selectedQA.branchMeta && (
                <button
                  type="button"
                  onClick={() => {
                    onSelectBranch(selectedQA.branchMeta!.branchId);
                    onSwitchToThread();
                  }}
                  className="rounded-lg bg-emerald-500/20 px-2 py-0.5 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/30"
                >
                  去追问此分支
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  onJumpToMessage(
                    selectedQA.branchMeta?.rootMessageId ||
                      selectedQA.assistantTurn?.id ||
                      selectedQA.userTurn.id
                  )
                }
                className="flex items-center gap-1 rounded-lg bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300 hover:bg-slate-700"
              >
                <ExternalLink className="h-3 w-3" />
                定位消息
              </button>
            </div>
          </div>
          <p className="mb-1.5 text-xs font-semibold text-slate-100">Q: {selectedQA.question}</p>
          <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-300">
            {selectedQA.answerText || '⏳ 正在生成回答…'}
          </p>
        </div>
      )}
    </div>
  );
};
