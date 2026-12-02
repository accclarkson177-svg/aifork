export interface BranchMetadata {
  branchId: string;
  parentMessageId: string;
  rootMessageId: string;
  quote: string;
}

export interface ParsedBranchPrompt {
  meta: BranchMetadata;
  question: string;
}

const PROTOCOL_REGEX =
  /^>?\s*🔖\s*\[AIFork:\s*branch=([a-zA-Z0-9_-]+)\s*\|\s*parent=([^\s|\]]+)\s*\|\s*root=([^\s|\]]+)\s*\|\s*quote="((?:[^"\\]|\\.)*)"\]\s*\n*/m;

export function generateBranchId(): string {
  return `br_${Math.random().toString(36).slice(2, 8)}`;
}

export function sanitizeQuote(raw: string, maxLen = 120): string {
  const compact = raw.replace(/\s+/g, ' ').trim();
  const clipped = compact.length > maxLen ? `${compact.slice(0, maxLen)}…` : compact;
  return clipped.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

export function unescapeQuote(escaped: string): string {
  return escaped.replace(/\\"/g, '"').replace(/\\\\/g, '\\');
}

export function buildBranchPrompt(params: {
  branchId: string;
  parentMessageId: string;
  rootMessageId: string;
  quote: string;
  question: string;
}): string {
  const safeQuote = sanitizeQuote(params.quote);
  const cleanQuestion = params.question.trim();
  return `> 🔖 [AIFork: branch=${params.branchId} | parent=${params.parentMessageId} | root=${params.rootMessageId} | quote="${safeQuote}"]\n\n${cleanQuestion}`;
}

export function parseBranchPrompt(text: string): ParsedBranchPrompt | null {
  const match = text.match(PROTOCOL_REGEX);
  if (!match) return null;

  const [fullHeader, branchId, parentMessageId, rootMessageId, rawQuote] = match;
  const question = text.replace(fullHeader, '').trim();

  return {
    meta: {
      branchId,
      parentMessageId,
      rootMessageId,
      quote: unescapeQuote(rawQuote)
    },
    question: question || '(空追问)'
  };
}
