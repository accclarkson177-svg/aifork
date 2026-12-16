/**
 * Converts host AI chat DOM elements (ChatGPT / Gemini / DeepSeek) into clean,
 * structured Markdown while preserving hyperlinks (<a href>), bold/italic,
 * headings, lists, blockquotes, inline code, and fenced code blocks.
 */

const DEFAULT_NOISE_SELECTOR = [
  'script',
  'style',
  'svg',
  'mat-icon',
  '.mat-icon',
  '.google-symbols',
  '.material-icons',
  'message-actions',
  '.message-actions',
  'model-thoughts',
  '.thoughts-container',
  '[aria-hidden="true"]'
].join(', ');

export function stripLeadingPlatformPrefix(text: string): string {
  return text
    .replace(/^(?:你说|You said)\s*[:：]?\s*/i, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function serializeInlineChildren(node: Node): string {
  let out = '';
  node.childNodes.forEach((child) => {
    out += serializeNode(child, { inlineOnly: true, listDepth: 0 });
  });
  return out;
}

interface SerializeCtx {
  inlineOnly: boolean;
  listDepth: number;
}

function serializeNode(node: Node, ctx: SerializeCtx): string {
  if (node.nodeType === Node.TEXT_NODE) {
    const raw = node.nodeValue || '';
    return ctx.inlineOnly ? raw.replace(/\s+/g, ' ') : raw;
  }

  if (node.nodeType !== Node.ELEMENT_NODE) {
    return '';
  }

  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();

  // Skip UI buttons, toolbars, and hidden icon ligatures
  if (
    tag === 'button' ||
    tag === 'script' ||
    tag === 'style' ||
    tag === 'svg' ||
    el.getAttribute('role') === 'button' ||
    el.matches?.(DEFAULT_NOISE_SELECTOR)
  ) {
    return '';
  }

  if (tag === 'br') {
    return '\n';
  }

  if (tag === 'hr') {
    return ctx.inlineOnly ? ' ' : '\n\n---\n\n';
  }

  // Hyperlinks
  if (tag === 'a') {
    const rawHref = (el as HTMLAnchorElement).href || el.getAttribute('href') || '';
    const label = serializeInlineChildren(el).replace(/\s+/g, ' ').trim();
    if (/^https?:\/\//i.test(rawHref)) {
      if (!label || label === rawHref) {
        return rawHref;
      }
      // Escape brackets inside link label
      const safeLabel = label.replace(/\[/g, '［').replace(/\]/g, '］');
      return `[${safeLabel}](${rawHref})`;
    }
    return label;
  }

  // Fenced Code Blocks
  if (tag === 'pre') {
    const codeEl = el.querySelector('code');
    let lang = '';
    if (codeEl) {
      const m = codeEl.className.match(/language-([a-zA-Z0-9_+-]+)/);
      if (m) lang = m[1];
    }
    const codeTarget = (codeEl || el).cloneNode(true) as HTMLElement;
    codeTarget.querySelectorAll('button, [role="button"], svg').forEach((n) => n.remove());
    const rawCode = (codeTarget.textContent || '').replace(/\n+$/, '');
    if (!rawCode.trim()) return '';
    return `\n\n\`\`\`${lang}\n${rawCode}\n\`\`\`\n\n`;
  }

  // Inline Code
  if (tag === 'code') {
    const codeText = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (!codeText) return '';
    return `\`${codeText.replace(/`/g, "'")}\``;
  }

  // Bold & Strong
  if (tag === 'strong' || tag === 'b') {
    const inner = serializeInlineChildren(el).trim();
    if (!inner) return '';
    return `**${inner}**`;
  }

  // Italic / Emphasis
  if (tag === 'em' || tag === 'i') {
    const inner = serializeInlineChildren(el).trim();
    if (!inner) return '';
    return `*${inner}*`;
  }

  // Headings
  if (/^h[1-6]$/.test(tag)) {
    const level = Math.min(4, Math.max(1, Number(tag[1])));
    const hashes = '#'.repeat(level);
    const inner = serializeInlineChildren(el).replace(/\s+/g, ' ').trim();
    if (!inner) return '';
    return `\n\n${hashes} ${inner}\n\n`;
  }

  // Lists (<ul> / <ol>)
  if (tag === 'ul' || tag === 'ol') {
    const ordered = tag === 'ol';
    const startAttr = Number(el.getAttribute('start') || '1') || 1;
    const items = Array.from(el.children).filter(
      (c): c is HTMLElement => c instanceof HTMLElement && c.tagName.toLowerCase() === 'li'
    );
    if (items.length === 0) return '';

    const indent = '  '.repeat(ctx.listDepth);
    const lines = items
      .map((li, idx) => {
        const prefix = ordered ? `${startAttr + idx}. ` : '- ';
        let itemMain = '';
        const nestedBlocks: string[] = [];

        li.childNodes.forEach((child) => {
          if (
            child instanceof HTMLElement &&
            (child.tagName.toLowerCase() === 'ul' || child.tagName.toLowerCase() === 'ol')
          ) {
            const sub = serializeNode(child, {
              inlineOnly: false,
              listDepth: ctx.listDepth + 1
            }).trimEnd();
            if (sub) nestedBlocks.push(sub);
          } else {
            itemMain += serializeNode(child, {
              inlineOnly: false,
              listDepth: ctx.listDepth + 1
            });
          }
        });

        const cleanMain = itemMain
          .replace(/^\s+|\s+$/g, '')
          .replace(/\n{2,}/g, '\n' + indent + '  ');
        if (!cleanMain && nestedBlocks.length === 0) return '';
        const nestedPart = nestedBlocks.length > 0 ? '\n' + nestedBlocks.join('\n') : '';
        return `${indent}${prefix}${cleanMain}${nestedPart}`;
      })
      .filter(Boolean);

    return ctx.listDepth === 0 ? `\n\n${lines.join('\n')}\n\n` : `\n${lines.join('\n')}`;
  }

  // Blockquotes
  if (tag === 'blockquote') {
    let inner = '';
    el.childNodes.forEach((c) => {
      inner += serializeNode(c, { inlineOnly: false, listDepth: ctx.listDepth });
    });
    const quoted = inner
      .trim()
      .split('\n')
      .map((l) => `> ${l.trimEnd()}`)
      .join('\n');
    return quoted ? `\n\n${quoted}\n\n` : '';
  }

  // Tables -> concise structured lines
  if (tag === 'table') {
    const rows = Array.from(el.querySelectorAll('tr'));
    const formattedRows = rows
      .map((tr) => {
        const cells = Array.from(tr.querySelectorAll('th, td')).map((cell) =>
          serializeInlineChildren(cell).replace(/\s+/g, ' ').trim()
        );
        return cells.filter(Boolean).join(' ｜ ');
      })
      .filter(Boolean);
    if (formattedRows.length === 0) return '';
    return `\n\n${formattedRows.map((r) => `- ${r}`).join('\n')}\n\n`;
  }

  // Block wrappers (p, div, section, article, li fallback)
  const isBlock =
    !ctx.inlineOnly &&
    (tag === 'p' ||
      tag === 'div' ||
      tag === 'section' ||
      tag === 'article' ||
      tag === 'li' ||
      tag === 'tr');

  let childrenOut = '';
  el.childNodes.forEach((child) => {
    childrenOut += serializeNode(child, ctx);
  });

  if (isBlock) {
    const trimmed = childrenOut.replace(/[ \t]+\n/g, '\n').trim();
    if (!trimmed) return '';
    return tag === 'p' ? `\n\n${trimmed}\n\n` : `\n${trimmed}\n`;
  }

  return childrenOut;
}

const markdownCache = new WeakMap<HTMLElement, { sig: string; md: string }>();

export function htmlToRichMarkdown(
  root: HTMLElement,
  extraNoiseSelector?: string
): string {
  const rawText = root.textContent || '';
  const sig = `${extraNoiseSelector || ''}:${root.childNodes.length}:${rawText.length}:${rawText.slice(-40)}`;
  const cached = markdownCache.get(root);
  if (cached && cached.sig === sig) {
    return cached.md;
  }

  const clone = root.cloneNode(true) as HTMLElement;
  const selector = extraNoiseSelector
    ? `${DEFAULT_NOISE_SELECTOR}, ${extraNoiseSelector}`
    : DEFAULT_NOISE_SELECTOR;

  try {
    clone.querySelectorAll(selector).forEach((n) => n.remove());
  } catch {
    clone.querySelectorAll(DEFAULT_NOISE_SELECTOR).forEach((n) => n.remove());
  }

  // Resolve relative <a href> against live document before serializing detached clone
  const liveLinks = Array.from(root.querySelectorAll<HTMLAnchorElement>('a[href]'));
  const cloneLinks = Array.from(clone.querySelectorAll<HTMLAnchorElement>('a[href]'));
  if (liveLinks.length === cloneLinks.length) {
    cloneLinks.forEach((a, i) => {
      const resolved = liveLinks[i]?.href;
      if (resolved && /^https?:\/\//i.test(resolved)) {
        a.setAttribute('href', resolved);
      }
    });
  }

  const rawMd = serializeNode(clone, { inlineOnly: false, listDepth: 0 });
  const finalMd = stripLeadingPlatformPrefix(
    rawMd
      .replace(/\r\n/g, '\n')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  );

  markdownCache.set(root, { sig, md: finalMd });
  return finalMd;
}

/**
 * Extracts rich Markdown (preserving <a href> links, inline code, bold, lists)
 * from a user's DOM Selection Range so excerpt cards keep clickable links!
 */
export function selectionRangeToRichMarkdown(range: Range): string {
  try {
    const frag = range.cloneContents();
    const wrapper = document.createElement('div');
    wrapper.appendChild(frag);

    // Resolve any relative anchor hrefs against window.location.href
    wrapper.querySelectorAll('a[href]').forEach((a) => {
      const raw = a.getAttribute('href') || '';
      if (raw && !/^https?:\/\//i.test(raw)) {
        try {
          a.setAttribute('href', new URL(raw, window.location.href).href);
        } catch {
          // ignore
        }
      }
    });

    const md = htmlToRichMarkdown(wrapper);
    return md || range.toString().trim();
  } catch {
    return range.toString().trim();
  }
}

/**
 * Strips Markdown formatting markers back to plain readable text so host DOM
 * TreeWalker text-node matching (`CSS.highlights` & sentence jump) still matches accurately.
 */
export function stripMarkdownToPlain(md: string): string {
  if (!md) return '';
  return md
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '$1')
    .replace(/```[a-zA-Z0-9_+-]*\n([\s\S]*?)```/g, '$1')
    .replace(/`([^`\n]+)`/g, '$1')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/^#{1,4}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/^\s*(?:[-*•]|\d+\.)\s+/gm, '')
    .trim();
}
