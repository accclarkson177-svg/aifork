import type { MessageTurn } from '../adapters/types';
import { type BranchMetadata, parseBranchPrompt } from './protocol';

export interface QANode {
  id: string;
  kind: 'main' | 'branch';
  index: number;
  userTurn: MessageTurn;
  assistantTurn: MessageTurn | null;
  question: string;
  answerText: string;
  answerHtml: string;
  parentNodeId: string | null;
  branchMeta: BranchMetadata | null;
  childNodeIds: string[];
}

export interface BranchThread {
  branchId: string;
  rootMessageId: string;
  rootNodeId: string | null;
  quote: string;
  nodes: QANode[];
}

export interface ConversationGraph {
  nodes: QANode[];
  nodeById: Record<string, QANode>;
  mainNodes: QANode[];
  threads: BranchThread[];
  threadById: Record<string, BranchThread>;
}

export function buildConversationGraph(messages: MessageTurn[]): ConversationGraph {
  const nodes: QANode[] = [];
  const nodeById: Record<string, QANode> = {};
  const nodeByMessageId: Record<string, QANode> = {};

  let i = 0;
  let qaIndex = 1;

  while (i < messages.length) {
    const current = messages[i];
    if (current.role !== 'user') {
      i++;
      continue;
    }

    const next = i + 1 < messages.length && messages[i + 1].role === 'assistant' ? messages[i + 1] : null;
    const parsed = parseBranchPrompt(current.text);

    const nodeId = next ? next.id : current.id;
    const node: QANode = {
      id: nodeId,
      kind: parsed ? 'branch' : 'main',
      index: qaIndex++,
      userTurn: current,
      assistantTurn: next,
      question: parsed ? parsed.question : current.text,
      answerText: next ? next.text : '',
      answerHtml: next ? next.html : '',
      parentNodeId: null,
      branchMeta: parsed ? parsed.meta : null,
      childNodeIds: []
    };

    nodes.push(node);
    nodeById[node.id] = node;
    nodeByMessageId[current.id] = node;
    if (next) {
      nodeByMessageId[next.id] = node;
    }

    i += next ? 2 : 1;
  }

  const mainNodes = nodes.filter((n) => n.kind === 'main');
  for (let m = 1; m < mainNodes.length; m++) {
    mainNodes[m].parentNodeId = mainNodes[m - 1].id;
    mainNodes[m - 1].childNodeIds.push(mainNodes[m].id);
  }

  const threadById: Record<string, BranchThread> = {};

  for (const node of nodes) {
    if (node.kind !== 'branch' || !node.branchMeta) continue;
    const { branchId, parentMessageId, rootMessageId, quote } = node.branchMeta;

    const parentNode =
      nodeByMessageId[parentMessageId] ||
      nodeByMessageId[rootMessageId] ||
      mainNodes[mainNodes.length - 1] ||
      null;

    if (parentNode && parentNode.id !== node.id) {
      node.parentNodeId = parentNode.id;
      parentNode.childNodeIds.push(node.id);
    }

    if (!threadById[branchId]) {
      const rootNode = nodeByMessageId[rootMessageId] || parentNode;
      threadById[branchId] = {
        branchId,
        rootMessageId,
        rootNodeId: rootNode ? rootNode.id : null,
        quote,
        nodes: []
      };
    }
    threadById[branchId].nodes.push(node);
  }

  return {
    nodes,
    nodeById,
    mainNodes,
    threads: Object.values(threadById),
    threadById
  };
}
