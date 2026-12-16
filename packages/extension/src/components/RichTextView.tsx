import React from 'react';
import { ExternalLink } from 'lucide-react';

/**
 * Formats a bare long URL into a readable display string while keeping full href,
 * and allows natural line wrapping anywhere inside the card bounds.
 */
function formatBareUrlLabel(url: string): string {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '');
    const pathAndQuery = decodeURIComponent(parsed.pathname + parsed.search);
    if (pathAndQuery === '/' || !pathAndQuery) {
      return host;
    }
    const full = `${host}${pathAndQuery}`;
    return full.length > 54 ? `${full.slice(0, 50)}…` : full;
  } catch {
    return url.length > 54 ? `${url.slice(0, 50)}…` : url;
  }
}

const INLINE_TOKEN_SOURCE =
  '(`[^`\\n]+`)|(\\[([^\\]]+)\\]\\((https?:\\/\\/[^\\s)]+)\\))|(https?:\\/\\/[^\\s<>"\')\\]]+)|(\\*\\*(.+?)\\*\\*)|(\\*([^*\\n]+)\\*)';

export function renderInlineRichText(
  text: string,
  keyPrefix = 'inl',
  depth = 0
): React.ReactNode[] {
  if (!text) return [];
  if (depth > 4) return [text];

  // CRITICAL: Must instantiate a fresh local RegExp per call so recursive calls
  // for **bold** / *italic* NEVER reset the outer loop's `lastIndex`!
  const tokenRegex = new RegExp(INLINE_TOKEN_SOURCE, 'g');

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let tokenIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    const matchStart = match.index;
    const fullMatch = match[0];

    if (!fullMatch) {
      tokenRegex.lastIndex = matchStart + 1;
      continue;
    }

    if (matchStart > lastIndex) {
      nodes.push(text.slice(lastIndex, matchStart));
    }

    const key = `${keyPrefix}_${tokenIdx++}`;

    if (match[1]) {
      // Inline code `...`
      const codeContent = match[1].slice(1, -1);
      nodes.push(
        <code
          key={key}
          className="rounded bg-black/[0.065] px-1.5 py-0.5 font-mono text-[10.5px] text-[#1d1d1f] [overflow-wrap:anywhere]"
        >
          {codeContent}
        </code>
      );
    } else if (match[2] && match[3] && match[4]) {
      // Markdown hyperlink [label](url)
      const label = match[3];
      const url = match[4];
      nodes.push(
        <a
          key={key}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          title={url}
          data-no-card-drag="true"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className="inline-flex max-w-full items-baseline gap-0.5 font-medium text-[#0066cc] underline decoration-[#0066cc]/40 underline-offset-2 transition hover:text-[#004499] hover:decoration-[#004499] [overflow-wrap:anywhere] break-all"
        >
          <span className="[overflow-wrap:anywhere] break-words">{label}</span>
          <ExternalLink className="inline h-2.5 w-2.5 shrink-0 translate-y-[1px]" />
        </a>
      );
    } else if (match[5]) {
      // Bare URL https://... (trim trailing punctuation if attached)
      let rawUrl = match[5];
      let trailing = '';
      const trailMatch = rawUrl.match(/([.,;:!?，。；：！？]+)$/);
      if (trailMatch) {
        trailing = trailMatch[1];
        rawUrl = rawUrl.slice(0, -trailing.length);
      }

      nodes.push(
        <React.Fragment key={key}>
          <a
            href={rawUrl}
            target="_blank"
            rel="noopener noreferrer"
            title={rawUrl}
            data-no-card-drag="true"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex max-w-full items-baseline gap-0.5 rounded bg-[#0071e3]/[0.08] px-1.5 py-0.5 font-medium text-[#0066cc] underline decoration-[#0066cc]/35 underline-offset-2 transition hover:bg-[#0071e3]/15 [overflow-wrap:anywhere] break-all"
          >
            <span className="[overflow-wrap:anywhere] break-all">
              {formatBareUrlLabel(rawUrl)}
            </span>
            <ExternalLink className="inline h-2.5 w-2.5 shrink-0 translate-y-[1px]" />
          </a>
          {trailing}
        </React.Fragment>
      );
    } else if (match[6] && match[7]) {
      // Bold **...**
      nodes.push(
        <strong key={key} className="font-semibold text-[#1d1d1f]">
          {renderInlineRichText(match[7], `${key}_b`, depth + 1)}
        </strong>
      );
    } else if (match[8] && match[9]) {
      // Italic *...*
      nodes.push(
        <em key={key} className="italic text-[#1d1d1f]/90">
          {renderInlineRichText(match[9], `${key}_i`, depth + 1)}
        </em>
      );
    } else {
      nodes.push(fullMatch);
    }

    lastIndex = matchStart + fullMatch.length;
    if (tokenRegex.lastIndex < lastIndex) {
      tokenRegex.lastIndex = lastIndex;
    }
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

interface RichTextViewProps {
  markdown: string;
  className?: string;
}

export const RichTextView: React.FC<RichTextViewProps> = ({ markdown, className = '' }) => {
  if (!markdown) return null;

  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];

  let i = 0;
  let blockKey = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Skip blank lines
    if (!line.trim()) {
      i++;
      continue;
    }

    // 1. Fenced code block ```lang ... ```
    const fenceMatch = line.trim().match(/^```([a-zA-Z0-9_+-]*)$/);
    if (fenceMatch) {
      const lang = fenceMatch[1];
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++; // consume closing ```

      blocks.push(
        <div
          key={`code_${blockKey++}`}
          className="my-1.5 overflow-hidden rounded-xl border border-black/[0.08] bg-[#f2f2f7]"
        >
          {lang && (
            <div className="border-b border-black/[0.06] bg-black/[0.03] px-2.5 py-0.5 font-mono text-[9.5px] uppercase tracking-wider text-[#6e6e73]">
              {lang}
            </div>
          )}
          <pre className="whitespace-pre-wrap px-2.5 py-2 font-mono text-[10.5px] leading-[1.55] text-[#1d1d1f] [overflow-wrap:anywhere]">
            {codeLines.join('\n')}
          </pre>
        </div>
      );
      continue;
    }

    // 2. Horizontal rule
    if (/^(-{3,}|\*{3,})$/.test(line.trim())) {
      blocks.push(<hr key={`hr_${blockKey++}`} className="my-1.5 border-black/[0.08]" />);
      i++;
      continue;
    }

    // 3. Heading (# .. ####)
    const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const headingText = headingMatch[2].trim();
      const sizeClass =
        level === 1
          ? 'text-[13px] font-bold text-[#1d1d1f] mt-1.5'
          : level === 2
            ? 'text-[12.5px] font-semibold text-[#1d1d1f] mt-1.5'
            : 'text-[12px] font-semibold text-[#1d1d1f] mt-1';
      blocks.push(
        <div key={`h_${blockKey++}`} className={`${sizeClass} leading-snug [overflow-wrap:anywhere]`}>
          {renderInlineRichText(headingText, `h_${blockKey}`)}
        </div>
      );
      i++;
      continue;
    }

    // 4. Blockquote (> ...)
    if (line.trimStart().startsWith('> ')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trimStart().startsWith('>')) {
        quoteLines.push(lines[i].trimStart().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push(
        <blockquote
          key={`bq_${blockKey++}`}
          className="my-1 border-l-2 border-[#0071e3]/50 bg-[#0071e3]/[0.04] py-1 pl-2.5 pr-2 text-[11px] leading-relaxed text-[#424245] rounded-r-lg [overflow-wrap:anywhere]"
        >
          {quoteLines.map((ql, qi) => (
            <div key={qi}>{renderInlineRichText(ql, `bq_${blockKey}_${qi}`)}</div>
          ))}
        </blockquote>
      );
      continue;
    }

    // 5. Unordered or Ordered List (- / * / • / 1.)
    if (/^\s*(?:[-*•]|\d+\.)\s+/.test(line)) {
      const listItems: Array<{ indent: number; marker: string; content: string }> = [];
      while (i < lines.length && /^\s*(?:[-*•]|\d+\.)\s+/.test(lines[i])) {
        const m = lines[i].match(/^(\s*)([-*•]|\d+\.)\s+(.*)$/);
        if (m) {
          listItems.push({
            indent: Math.min(3, Math.floor(m[1].length / 2)),
            marker: /\d+\./.test(m[2]) ? m[2] : '•',
            content: m[3].trim()
          });
        }
        i++;
      }

      blocks.push(
        <ul key={`ul_${blockKey++}`} className="my-1 space-y-1">
          {listItems.map((item, liIdx) => (
            <li
              key={liIdx}
              style={{ paddingLeft: `${item.indent * 12}px` }}
              className="flex items-start gap-1.5 leading-[1.6] [overflow-wrap:anywhere]"
            >
              <span className="mt-[1px] shrink-0 select-none text-[10.5px] font-semibold text-[#6e6e73]">
                {item.marker}
              </span>
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere] break-words">
                {renderInlineRichText(item.content, `li_${blockKey}_${liIdx}`)}
              </span>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // 6. Regular paragraph (merge consecutive normal lines separated by single newline)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith('```') &&
      !/^(#{1,4})\s+/.test(lines[i]) &&
      !lines[i].trimStart().startsWith('> ') &&
      !/^\s*(?:[-*•]|\d+\.)\s+/.test(lines[i]) &&
      !/^(-{3,}|\*{3,})$/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i]);
      i++;
    }

    blocks.push(
      <p
        key={`p_${blockKey++}`}
        className="leading-[1.62] [overflow-wrap:anywhere] break-words"
      >
        {paraLines.map((pl, pi) => (
          <React.Fragment key={pi}>
            {pi > 0 && <br />}
            {renderInlineRichText(pl, `p_${blockKey}_${pi}`)}
          </React.Fragment>
        ))}
      </p>
    );
  }

  return (
    <div className={`space-y-1.5 [overflow-wrap:anywhere] break-words ${className}`}>
      {blocks}
    </div>
  );
};
