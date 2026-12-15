import type { AnchorSide, CanvasCard, CanvasLink, CardColor } from './canvas-store';

interface MeasuredCardLayout {
  card: CanvasCard;
  w: number;
  h: number;
  titleLines: string[];
  quoteLines: string[];
  contentLines: string[];
}

const FONT_STACK =
  '-apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Microsoft YaHei", sans-serif';

const BADGE_THEMES: Record<
  CardColor,
  { bg: string; text: string; bar: string }
> = {
  sky: { bg: 'rgba(0, 113, 227, 0.12)', text: '#0071e3', bar: '#0071e3' },
  emerald: { bg: 'rgba(29, 29, 31, 0.08)', text: '#1d1d1f', bar: '#1d1d1f' },
  amber: { bg: 'rgba(245, 158, 11, 0.16)', text: '#b45309', bar: '#f59e0b' },
  violet: { bg: 'rgba(99, 102, 241, 0.12)', text: '#4338ca', bar: '#6366f1' }
};

const KIND_LABELS: Record<CanvasCard['kind'], string> = {
  qa: '对话轮次',
  excerpt: '摘录卡',
  branch: '追问卡',
  note: '便签'
};

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines?: number
): string[] {
  if (!text) return [];
  const paragraphs = text.replace(/\r\n/g, '\n').split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (!para.trim()) {
      if (lines.length > 0) lines.push('');
      continue;
    }

    let currentLine = '';
    for (let i = 0; i < para.length; i++) {
      const ch = para[i];
      const testLine = currentLine + ch;
      if (ctx.measureText(testLine).width > maxWidth && currentLine.length > 0) {
        lines.push(currentLine);
        currentLine = ch;
        if (maxLines && lines.length >= maxLines) {
          const last = lines[lines.length - 1];
          lines[lines.length - 1] = `${last.slice(0, Math.max(1, last.length - 1))}…`;
          return lines;
        }
      } else {
        currentLine = testLine;
      }
    }
    if (currentLine) {
      lines.push(currentLine);
      if (maxLines && lines.length >= maxLines) {
        return lines;
      }
    }
  }

  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function getAnchorPoint(
  x: number,
  y: number,
  w: number,
  h: number,
  side: AnchorSide
): { x: number; y: number } {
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

function getControlOffset(side: AnchorSide, dist: number): { dx: number; dy: number } {
  const offset = Math.min(140, Math.max(48, dist * 0.42));
  switch (side) {
    case 'top':
      return { dx: 0, dy: -offset };
    case 'right':
      return { dx: offset, dy: 0 };
    case 'bottom':
      return { dx: 0, dy: offset };
    case 'left':
      return { dx: -offset, dy: 0 };
  }
}

function renderBoardToCanvas(
  cards: CanvasCard[],
  links: CanvasLink[],
  boardName: string,
  scale = 2.5
): HTMLCanvasElement {
  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d')!;

  const CARD_W = 288;
  const PAD_X = 16;
  const INNER_W = CARD_W - PAD_X * 2;

  // 1. Measure exact wrapped lines & dynamic height for each card
  const layouts: Map<string, MeasuredCardLayout> = new Map();

  for (const card of cards) {
    const isExpanded = Boolean(card.expanded);

    mCtx.font = `600 12.5px ${FONT_STACK}`;
    const titleLines = card.title ? wrapTextLines(mCtx, card.title, INNER_W, 4) : [];

    let quoteLines: string[] = [];
    let contentLines: string[] = [];

    if (card.kind === 'excerpt') {
      mCtx.font = `400 12.5px ${FONT_STACK}`;
      quoteLines = card.quote
        ? wrapTextLines(mCtx, card.quote, INNER_W - 14, isExpanded ? 30 : 8)
        : [];

      mCtx.font = `400 11.5px ${FONT_STACK}`;
      contentLines = card.content
        ? wrapTextLines(mCtx, card.content, INNER_W - 18, isExpanded ? 30 : 10)
        : [];
    } else {
      mCtx.font = `400 11px ${FONT_STACK}`;
      quoteLines = card.quote ? wrapTextLines(mCtx, `“${card.quote}”`, INNER_W - 16, 3) : [];

      mCtx.font = `400 11.5px ${FONT_STACK}`;
      contentLines = card.content
        ? wrapTextLines(mCtx, card.content, INNER_W, isExpanded ? 36 : 8)
        : [];
    }

    let h = 14 + 22 + 10; // top pad + badge row + gap
    if (card.kind === 'excerpt') {
      if (titleLines.length > 0) h += titleLines.length * 18 + 6;
      if (quoteLines.length > 0) h += quoteLines.length * 19 + 4;
      if (contentLines.length > 0) h += contentLines.length * 17 + 16 + 8;
    } else {
      if (quoteLines.length > 0) h += quoteLines.length * 16 + 12 + 8;
      if (titleLines.length > 0) h += titleLines.length * 18 + 6;
      if (contentLines.length > 0) h += contentLines.length * 17.5 + 4;
    }
    h += 14; // bottom pad

    layouts.set(card.id, {
      card,
      w: CARD_W,
      h: Math.max(96, Math.ceil(h)),
      titleLines,
      quoteLines,
      contentLines
    });
  }

  // 2. Compute world bounding box
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  layouts.forEach(({ card, w, h }) => {
    minX = Math.min(minX, card.position.x);
    minY = Math.min(minY, card.position.y);
    maxX = Math.max(maxX, card.position.x + w);
    maxY = Math.max(maxY, card.position.y + h);
  });

  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 600;
    maxY = 400;
  }

  const MARGIN_X = 72;
  const HEADER_H = 52;
  const MARGIN_BOTTOM = 64;

  const logicalW = Math.max(520, Math.ceil(maxX - minX + MARGIN_X * 2));
  const logicalH = Math.max(360, Math.ceil(maxY - minY + MARGIN_X + HEADER_H + MARGIN_BOTTOM));

  // Cap scale if graph is huge so canvas stays within browser max pixel dimensions
  const maxDim = Math.max(logicalW, logicalH);
  const safeScale = maxDim * scale > 8192 ? Math.max(1.2, 8192 / maxDim) : scale;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(logicalW * safeScale);
  canvas.height = Math.round(logicalH * safeScale);

  const ctx = canvas.getContext('2d')!;
  ctx.scale(safeScale, safeScale);

  // 3. Apple Porcelain Background + Subtle Dot Grid
  ctx.fillStyle = '#f5f5f7';
  ctx.fillRect(0, 0, logicalW, logicalH);

  ctx.fillStyle = '#d2d2d7';
  for (let gx = 20; gx < logicalW; gx += 20) {
    for (let gy = 20; gy < logicalH; gy += 20) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1.05, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Subtle Header Watermark & Arrow Legend
  ctx.font = `600 13px ${FONT_STACK}`;
  ctx.fillStyle = '#86868b';
  ctx.fillText(`AIFork · ${boardName}`, MARGIN_X - 12, 34);

  ctx.save();
  ctx.font = `400 11px ${FONT_STACK}`;
  ctx.fillStyle = '#86868b';
  ctx.textAlign = 'right';
  ctx.fillText(
    '实线 ──▶ 分叉追问 / 逻辑关联    ·    虚线 - - ▶ 原对话先后脉络',
    logicalW - MARGIN_X + 12,
    34
  );
  ctx.restore();

  const offsetX = MARGIN_X - minX;
  const offsetY = HEADER_H + 24 - minY;

  // 4. Draw Bezier Arrow Links
  for (const link of links) {
    const srcLayout = layouts.get(link.source);
    const tgtLayout = layouts.get(link.target);
    if (!srcLayout || !tgtLayout) continue;

    const p1 = getAnchorPoint(
      srcLayout.card.position.x + offsetX,
      srcLayout.card.position.y + offsetY,
      srcLayout.w,
      srcLayout.h,
      link.sourceSide || 'right'
    );
    const p2 = getAnchorPoint(
      tgtLayout.card.position.x + offsetX,
      tgtLayout.card.position.y + offsetY,
      tgtLayout.w,
      tgtLayout.h,
      link.targetSide || 'left'
    );

    const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const c1 = getControlOffset(link.sourceSide || 'right', dist);
    const c2 = getControlOffset(link.targetSide || 'left', dist);

    const cp1x = p1.x + c1.dx;
    const cp1y = p1.y + c1.dy;
    const cp2x = p2.x + c2.dx;
    const cp2y = p2.y + c2.dy;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
    ctx.strokeStyle = link.dashed ? '#86868b' : '#1d1d1f';
    ctx.lineWidth = 1.85;
    if (link.dashed) {
      ctx.setLineDash([5, 4]);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw crisp arrowhead tangent at t -> 1
    let tanX = p2.x - cp2x;
    let tanY = p2.y - cp2y;
    if (Math.hypot(tanX, tanY) < 0.01) {
      tanX = p2.x - p1.x;
      tanY = p2.y - p1.y;
    }
    const angle = Math.atan2(tanY, tanX);
    const arrowLen = 8.5;
    const arrowSpread = 0.44;

    ctx.beginPath();
    ctx.moveTo(p2.x, p2.y);
    ctx.lineTo(
      p2.x - arrowLen * Math.cos(angle - arrowSpread),
      p2.y - arrowLen * Math.sin(angle - arrowSpread)
    );
    ctx.lineTo(
      p2.x - arrowLen * Math.cos(angle + arrowSpread),
      p2.y - arrowLen * Math.sin(angle + arrowSpread)
    );
    ctx.closePath();
    ctx.fillStyle = link.dashed ? '#86868b' : '#1d1d1f';
    ctx.fill();
    ctx.restore();
  }

  // 5. Draw Cards
  layouts.forEach(({ card, w, h, titleLines, quoteLines, contentLines }) => {
    const x = card.position.x + offsetX;
    const y = card.position.y + offsetY;
    const theme = BADGE_THEMES[card.color] || BADGE_THEMES.emerald;

    // Card surface + soft Apple shadow
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.08)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 8;
    drawRoundedRect(ctx, x, y, w, h, 20);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();

    // Card subtle border
    ctx.save();
    drawRoundedRect(ctx, x, y, w, h, 20);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.09)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    let cursorY = y + 14;

    // Category Badge Pill
    const label = KIND_LABELS[card.kind];
    ctx.font = `500 10px ${FONT_STACK}`;
    const badgeW = ctx.measureText(label).width + 16;
    drawRoundedRect(ctx, x + PAD_X, cursorY, badgeW, 19, 9.5);
    ctx.fillStyle = theme.bg;
    ctx.fill();
    ctx.fillStyle = theme.text;
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + PAD_X + 8, cursorY + 9.5);
    ctx.textBaseline = 'alphabetic';

    cursorY += 29;

    if (card.kind === 'excerpt') {
      if (titleLines.length > 0) {
        ctx.font = `600 12.5px ${FONT_STACK}`;
        ctx.fillStyle = '#1d1d1f';
        for (const line of titleLines) {
          cursorY += 15;
          ctx.fillText(line, x + PAD_X, cursorY);
          cursorY += 3;
        }
        cursorY += 6;
      }

      if (quoteLines.length > 0) {
        const quoteTop = cursorY + 2;
        const quoteH = quoteLines.length * 19;
        // Vertical accent bar
        drawRoundedRect(ctx, x + PAD_X, quoteTop, 2.5, quoteH - 2, 1.25);
        ctx.fillStyle = theme.bar;
        ctx.fill();

        ctx.font = `400 12.5px ${FONT_STACK}`;
        ctx.fillStyle = '#1d1d1f';
        for (const line of quoteLines) {
          cursorY += 15;
          ctx.fillText(line, x + PAD_X + 11, cursorY);
          cursorY += 4;
        }
        cursorY += 4;
      }

      if (contentLines.length > 0) {
        cursorY += 6;
        const boxH = contentLines.length * 17 + 14;
        drawRoundedRect(ctx, x + PAD_X, cursorY, INNER_W, boxH, 10);
        ctx.fillStyle = '#f5f5f7';
        ctx.fill();

        ctx.font = `400 11.5px ${FONT_STACK}`;
        ctx.fillStyle = '#48484a';
        let noteY = cursorY + 5;
        for (const line of contentLines) {
          noteY += 13.5;
          ctx.fillText(line, x + PAD_X + 9, noteY);
          noteY += 3.5;
        }
      }
    } else {
      if (quoteLines.length > 0) {
        const qBoxH = quoteLines.length * 16 + 10;
        drawRoundedRect(ctx, x + PAD_X, cursorY, INNER_W, qBoxH, 9);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.038)';
        ctx.fill();

        ctx.font = `400 11px ${FONT_STACK}`;
        ctx.fillStyle = '#6e6e73';
        let qY = cursorY + 4;
        for (const line of quoteLines) {
          qY += 12.5;
          ctx.fillText(line, x + PAD_X + 8, qY);
          qY += 3.5;
        }
        cursorY += qBoxH + 8;
      }

      if (titleLines.length > 0) {
        ctx.font = `600 12.5px ${FONT_STACK}`;
        ctx.fillStyle = '#1d1d1f';
        for (const line of titleLines) {
          cursorY += 15;
          ctx.fillText(line, x + PAD_X, cursorY);
          cursorY += 3;
        }
        cursorY += 6;
      }

      if (contentLines.length > 0) {
        ctx.font = `400 11.5px ${FONT_STACK}`;
        ctx.fillStyle = '#6e6e73';
        for (const line of contentLines) {
          cursorY += 14;
          ctx.fillText(line, x + PAD_X, cursorY);
          cursorY += 3.5;
        }
      }
    }
  });

  return canvas;
}

function sanitizeFilename(boardName: string): string {
  return boardName.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'aifork-mindmap';
}

export function exportBoardAsPng(
  cards: CanvasCard[],
  links: CanvasLink[],
  boardName: string
): void {
  if (cards.length === 0) return;
  const canvas = renderBoardToCanvas(cards, links, boardName, 2.5);
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeFilename(boardName)}.png`;
    a.click();
    URL.revokeObjectURL(url);
  }, 'image/png');
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] || '';
  const bin = window.atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

export function buildSinglePageJpegPdf(
  jpegBytes: Uint8Array,
  pxW: number,
  pxH: number
): Uint8Array {
  const enc = new TextEncoder();
  // Convert Retina pixels to crisp PDF points (~180 DPI equivalent)
  const ptW = Number((pxW * 0.42).toFixed(2));
  const ptH = Number((pxH * 0.42).toFixed(2));

  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0]; // index 0 reserved for free object 0
  let bytePos = 0;

  const pushStr = (s: string) => {
    const b = enc.encode(s);
    chunks.push(b);
    bytePos += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    bytePos += b.length;
  };

  // PDF Header with binary marker comment
  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  // 1 0 obj: Catalog
  offsets.push(bytePos);
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // 2 0 obj: Pages
  offsets.push(bytePos);
  pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

  // 3 0 obj: Page
  offsets.push(bytePos);
  pushStr(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW} ${ptH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );

  // 4 0 obj: Image XObject (DCTDecode JPEG)
  offsets.push(bytePos);
  pushStr(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pxW} /Height ${pxH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  );
  pushBytes(jpegBytes);
  pushStr('\nendstream\nendobj\n');

  // 5 0 obj: Page Content Stream
  const contentStream = `q\n${ptW} 0 0 ${ptH} 0 0 cm\n/Im0 Do\nQ\n`;
  const contentBytes = enc.encode(contentStream);
  offsets.push(bytePos);
  pushStr(`5 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`);
  pushBytes(contentBytes);
  pushStr('\nendstream\nendobj\n');

  // Cross-reference table
  const xrefPos = bytePos;
  pushStr(`xref\n0 ${offsets.length}\n`);
  pushStr('0000000000 65535 f \n');
  for (let i = 1; i < offsets.length; i++) {
    const padded = String(offsets[i]).padStart(10, '0');
    pushStr(`${padded} 00000 n \n`);
  }

  // Trailer
  pushStr(
    `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`
  );

  const out = new Uint8Array(bytePos);
  let cursor = 0;
  for (const c of chunks) {
    out.set(c, cursor);
    cursor += c.length;
  }
  return out;
}

export function exportBoardAsPdf(
  cards: CanvasCard[],
  links: CanvasLink[],
  boardName: string
): void {
  if (cards.length === 0) return;
  const canvas = renderBoardToCanvas(cards, links, boardName, 2.5);
  const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.95);
  const jpegBytes = dataUrlToUint8Array(jpegDataUrl);
  const pdfBytes = buildSinglePageJpegPdf(jpegBytes, canvas.width, canvas.height);

  const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${sanitizeFilename(boardName)}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}
