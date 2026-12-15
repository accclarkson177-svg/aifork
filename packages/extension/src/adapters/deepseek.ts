import type { MessageTurn, SiteAdapter } from './types';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isVisible(el: HTMLElement | null): el is HTMLElement {
  if (!el) return false;
  if (el.offsetParent !== null) return true;
  return el.getClientRects().length > 0;
}

function getOrAssignDeepSeekTurnId(
  el: HTMLElement,
  role: 'user' | 'assistant',
  idx: number
): string {
  const existing =
    el.getAttribute('data-message-id') ||
    el.getAttribute('data-aifork-turn-id') ||
    el.id ||
    undefined;

  if (existing) return existing;

  const assigned = `deepseek-${role}-${idx}`;
  el.setAttribute('data-aifork-turn-id', assigned);
  return assigned;
}

function isComposerOrNav(el: HTMLElement): boolean {
  if (
    el.closest(
      'nav, header, aside, form, [class*="sidebar"], [class*="sider"], #chat-input'
    )
  ) {
    return true;
  }
  if (el.querySelector('textarea, #chat-input, input[type="file"]')) {
    return true;
  }
  return false;
}

/**
 * Extracts clean readable text from a DeepSeek turn while prioritizing the main
 * `.ds-markdown` answer over R1 `.ds-think-content` internal reasoning blocks,
 * and stripping UI action buttons / SVGs / code-block copy headers.
 */
function extractDeepSeekAssistantText(container: HTMLElement): {
  text: string;
  html: string;
  contentEl: HTMLElement;
} {
  const allMarkdowns = Array.from(container.querySelectorAll<HTMLElement>('.ds-markdown'));
  // Prefer markdown blocks that are NOT inside DeepThink (.ds-think-content)
  const answerMarkdowns = allMarkdowns.filter(
    (md) => !md.closest('.ds-think-content, [class*="think-content"]')
  );

  if (answerMarkdowns.length > 0) {
    const text = answerMarkdowns
      .map((md) => (md.innerText || md.textContent || '').trim())
      .filter(Boolean)
      .join('\n\n');
    const html = answerMarkdowns.map((md) => md.innerHTML).join('\n');
    return { text, html, contentEl: container };
  }

  // While R1 DeepThink is still reasoning and final markdown hasn't mounted yet
  const thinkEl = container.querySelector<HTMLElement>(
    '.ds-think-content, [class*="think-content"]'
  );
  if (thinkEl) {
    const thinkText = (thinkEl.innerText || thinkEl.textContent || '').trim();
    return {
      text: thinkText ? `【深度思考中…】\n${thinkText}` : '【深度思考中…】',
      html: thinkEl.innerHTML,
      contentEl: container
    };
  }

  const clone = container.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('button, [role="button"], svg, script, style').forEach((n) => n.remove());
  return {
    text: (clone.innerText || clone.textContent || '').trim(),
    html: container.innerHTML,
    contentEl: container
  };
}

function extractDeepSeekUserText(container: HTMLElement): string {
  const clone = container.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('button, [role="button"], svg, script, style').forEach((n) => n.remove());
  return (clone.innerText || clone.textContent || '').trim();
}

function findDeepSeekComposerInput(): HTMLElement | null {
  return (
    document.querySelector<HTMLElement>('textarea#chat-input') ||
    document.querySelector<HTMLElement>('textarea[placeholder*="DeepSeek" i]') ||
    document.querySelector<HTMLElement>('textarea[placeholder*="发送"]') ||
    document.querySelector<HTMLElement>('textarea[placeholder*="Message" i]') ||
    Array.from(document.querySelectorAll<HTMLElement>('textarea')).find((el) => isVisible(el)) ||
    document.querySelector<HTMLElement>('#chat-input[contenteditable="true"]') ||
    document.querySelector<HTMLElement>('div[role="textbox"][contenteditable="true"]')
  );
}

export const deepseekAdapter: SiteAdapter = {
  id: 'deepseek',
  name: 'DeepSeek',

  matches(url: URL): boolean {
    return url.hostname === 'chat.deepseek.com';
  },

  getConversationId(): string | null {
    const path = window.location.pathname;
    // DeepSeek chat session route: /a/chat/s/<uuid>
    const match = path.match(/\/a\/chat\/s\/([a-zA-Z0-9_-]+)/);
    if (match && match[1]) {
      return `deepseek-${match[1]}`;
    }
    return `deepseek-${path.replace(/\W+/g, '_') || 'home'}`;
  },

  getMessages(): MessageTurn[] {
    const root = document.querySelector<HTMLElement>('#root') || document.body;

    // Strategy 1: DeepSeek design-system `.ds-message` wrappers
    const rawDsMessages = Array.from(
      root.querySelectorAll<HTMLElement>('.ds-message, [class*="ds-chat-message"]')
    ).filter((el) => !isComposerOrNav(el));

    const topDsMessages = rawDsMessages.filter(
      (el) => !rawDsMessages.some((other) => other !== el && other.contains(el))
    );

    const hasAssistantInDs = topDsMessages.some((el) =>
      Boolean(el.querySelector('.ds-markdown, .ds-think-content'))
    );
    const hasUserInDs = topDsMessages.some(
      (el) => !el.querySelector('.ds-markdown, .ds-think-content')
    );

    // If `.ds-message` wraps both user and assistant messages, parse directly in DOM order
    if (topDsMessages.length > 0 && hasAssistantInDs && hasUserInDs) {
      return topDsMessages
        .map((dsEl, idx) => {
          const isAssistant = Boolean(
            dsEl.querySelector('.ds-markdown, .ds-think-content, [class*="think-content"]')
          );
          const role: 'user' | 'assistant' = isAssistant ? 'assistant' : 'user';
          // Use parent row wrapper if available so scrollIntoView highlights full turn cleanly
          const turnContainer = dsEl.parentElement || dsEl;
          const id = getOrAssignDeepSeekTurnId(dsEl, role, idx);

          if (isAssistant) {
            const { text, html } = extractDeepSeekAssistantText(dsEl);
            return {
              id,
              role,
              text,
              html,
              element: dsEl,
              turnContainer
            };
          }

          const text = extractDeepSeekUserText(dsEl);
          return {
            id,
            role,
            text,
            html: dsEl.innerHTML,
            element: dsEl,
            turnContainer
          };
        })
        .filter((t) => t.text.length > 0 || t.role === 'assistant');
    }

    // Strategy 2: Hash-agnostic structural thread walk from `.ds-markdown` / `.ds-think-content`
    const assistantMarkers = Array.from(
      root.querySelectorAll<HTMLElement>('.ds-markdown, .ds-think-content')
    ).filter(
      (el) =>
        !isComposerOrNav(el) &&
        !(
          el.classList.contains('ds-markdown') &&
          el.closest('.ds-think-content, [class*="think-content"]')
        )
    );

    if (assistantMarkers.length === 0) {
      return [];
    }

    // Find thread list container whose direct children are the alternating user/assistant turn rows
    let threadList: HTMLElement | null = null;

    if (assistantMarkers.length >= 2) {
      const first = assistantMarkers[0];
      const last = assistantMarkers[assistantMarkers.length - 1];
      let curr: HTMLElement | null = first.parentElement;
      while (curr && curr !== document.body) {
        if (curr.contains(last)) {
          threadList = curr;
          break;
        }
        curr = curr.parentElement;
      }
    } else {
      // Single assistant response so far: walk up until an ancestor has a preceding sibling with user prompt text
      let curr: HTMLElement | null = assistantMarkers[0];
      while (curr && curr.parentElement && curr.parentElement !== document.body) {
        const prev = curr.previousElementSibling as HTMLElement | null;
        if (prev && !isComposerOrNav(prev) && extractDeepSeekUserText(prev).length > 0) {
          threadList = curr.parentElement;
          break;
        }
        curr = curr.parentElement;
      }
    }

    if (threadList) {
      const rowChildren = Array.from(threadList.children).filter(
        (c): c is HTMLElement => c instanceof HTMLElement && !isComposerOrNav(c)
      );

      const turns: MessageTurn[] = [];
      rowChildren.forEach((row, idx) => {
        const hasAssistant = Boolean(
          row.querySelector('.ds-markdown, .ds-think-content, [class*="think-content"]')
        );
        if (hasAssistant) {
          const id = getOrAssignDeepSeekTurnId(row, 'assistant', idx);
          const { text, html } = extractDeepSeekAssistantText(row);
          turns.push({
            id,
            role: 'assistant',
            text,
            html,
            element: row,
            turnContainer: row
          });
        } else {
          const text = extractDeepSeekUserText(row);
          // Skip tiny footer disclaimers if any
          if (text.length > 0 && text !== '内容由 AI 生成，请仔细甄别') {
            const id = getOrAssignDeepSeekTurnId(row, 'user', idx);
            turns.push({
              id,
              role: 'user',
              text,
              html: row.innerHTML,
              element: row,
              turnContainer: row
            });
          }
        }
      });

      if (turns.length > 0) {
        return turns;
      }
    }

    // Final fallback: return outermost assistant blocks
    const topAssistants = assistantMarkers.filter(
      (el) => !assistantMarkers.some((other) => other !== el && other.contains(el))
    );
    return topAssistants.map((block, idx) => {
      const container = block.closest<HTMLElement>('.ds-message') || block;
      const id = getOrAssignDeepSeekTurnId(container, 'assistant', idx);
      const { text, html } = extractDeepSeekAssistantText(container);
      return {
        id,
        role: 'assistant',
        text,
        html,
        element: container,
        turnContainer: container
      };
    });
  },

  findMessageFromNode(node: Node | null): MessageTurn | null {
    if (!node) return null;
    const el = node instanceof HTMLElement ? node : node.parentElement;
    if (!el) return null;

    if (isComposerOrNav(el)) {
      return null;
    }

    const all = this.getMessages();
    const matched = all.find((m) => m.turnContainer.contains(el) || m.element.contains(el));
    if (matched) return matched;

    const fallback = el.closest<HTMLElement>('.ds-message, .ds-markdown, .ds-think-content');
    if (fallback) {
      const isAssistant =
        fallback.classList.contains('ds-markdown') ||
        fallback.classList.contains('ds-think-content') ||
        Boolean(fallback.querySelector('.ds-markdown, .ds-think-content'));
      const role: 'user' | 'assistant' = isAssistant ? 'assistant' : 'user';
      const id = getOrAssignDeepSeekTurnId(fallback, role, all.length);
      const text = isAssistant
        ? extractDeepSeekAssistantText(fallback).text
        : extractDeepSeekUserText(fallback);
      return {
        id,
        role,
        text,
        html: fallback.innerHTML,
        element: fallback,
        turnContainer: fallback
      };
    }

    return null;
  },

  isStreaming(): boolean {
    // 1. Explicit aria-label or loading spinner check
    const explicitStop = document.querySelectorAll<HTMLElement>(
      [
        '[role="button"][aria-label*="Stop" i]',
        '[role="button"][aria-label*="停止"]',
        'button[aria-label*="Stop" i]',
        'button[aria-label*="停止"]',
        '.ds-loading'
      ].join(', ')
    );
    for (const el of Array.from(explicitStop)) {
      if (isVisible(el)) return true;
    }

    // 2. Composer rightmost action button state:
    // On DeepSeek, when textarea is empty, the rightmost circular button is disabled when idle,
    // and enabled (with a square/rect stop icon) only while actively streaming a reply!
    const input = findDeepSeekComposerInput();
    if (input && input instanceof HTMLTextAreaElement && input.value.trim() === '') {
      const composerBox =
        input.closest('form') ||
        input.parentElement?.parentElement?.parentElement ||
        input.parentElement?.parentElement;
      if (composerBox) {
        const iconButtons = Array.from(
          composerBox.querySelectorAll<HTMLElement>('[role="button"], button')
        ).filter((btn) => {
          if (!isVisible(btn)) return false;
          // Exclude text pills like "深度思考 (R1)" and "联网搜索"
          if ((btn.innerText || '').trim().length > 0) return false;
          if (!btn.querySelector('svg')) return false;
          return true;
        });

        const rightmost = iconButtons[iconButtons.length - 1];
        if (rightmost) {
          const isDisabled =
            rightmost.getAttribute('aria-disabled') === 'true' ||
            (rightmost as HTMLButtonElement).disabled === true ||
            rightmost.className.includes('disabled');
          const hasRectStop = Boolean(rightmost.querySelector('svg rect'));
          if (!isDisabled && hasRectStop) {
            return true;
          }
        }
      }
    }

    return false;
  },

  async sendPrompt(prompt: string): Promise<boolean> {
    const editor = findDeepSeekComposerInput();
    if (!editor) return false;

    if (document.activeElement instanceof HTMLElement && document.activeElement !== editor) {
      document.activeElement.blur();
    }
    await sleep(25);
    editor.focus();
    await sleep(20);

    if (editor instanceof HTMLTextAreaElement) {
      const nativeSetter = Object.getOwnPropertyDescriptor(
        window.HTMLTextAreaElement.prototype,
        'value'
      )?.set;
      nativeSetter?.call(editor, prompt);
      editor.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
      editor.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
    } else {
      const selection = window.getSelection();
      if (selection) {
        const range = document.createRange();
        range.selectNodeContents(editor);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      try {
        document.execCommand('insertText', false, prompt);
      } catch {
        editor.textContent = prompt;
        editor.dispatchEvent(
          new InputEvent('input', {
            bubbles: true,
            composed: true,
            inputType: 'insertText',
            data: prompt
          })
        );
      }
    }

    await sleep(70);

    // Primary submit: DeepSeek's #chat-input React onKeyDown handles Enter natively.
    // We check whether textarea.value clears to '' right after Enter to confirm submission!
    editor.focus();
    editor.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        code: 'Enter',
        keyCode: 13,
        which: 13,
        shiftKey: false,
        bubbles: true,
        composed: true,
        cancelable: true
      })
    );

    await sleep(90);
    if (editor instanceof HTMLTextAreaElement && editor.value.trim() === '') {
      return true;
    }

    // Secondary submit: click the rightmost enabled icon-only button (`div[role="button"]` or `button`) in the composer
    const composerBox =
      editor.closest('form') ||
      editor.parentElement?.parentElement?.parentElement ||
      editor.parentElement?.parentElement;

    if (composerBox) {
      for (let i = 0; i < 15; i++) {
        const buttons = Array.from(
          composerBox.querySelectorAll<HTMLElement>('[role="button"], button')
        ).filter((btn) => {
          if (!isVisible(btn)) return false;
          if (btn.getAttribute('aria-disabled') === 'true') return false;
          if ((btn as HTMLButtonElement).disabled) return false;
          if (btn.className.includes('disabled')) return false;
          // Exclude "深度思考" / "联网搜索" toggle pills which contain visible label text
          if ((btn.innerText || '').trim().length > 0) return false;
          if (!btn.querySelector('svg')) return false;
          return true;
        });

        const sendCandidate = buttons[buttons.length - 1];
        if (sendCandidate) {
          sendCandidate.click();
          return true;
        }
        await sleep(50);
      }
    }

    return true;
  },

  scrollToMessage(messageId: string): void {
    const messages = this.getMessages();
    const target = messages.find((m) => m.id === messageId);
    if (!target) return;
    target.turnContainer.scrollIntoView({ behavior: 'smooth', block: 'center' });
    target.turnContainer.animate(
      [
        { boxShadow: '0 0 0 2px rgba(0, 113, 227, 0.85)', borderRadius: '14px' },
        { boxShadow: '0 0 0 0px rgba(0, 113, 227, 0)', borderRadius: '14px' }
      ],
      { duration: 1500, easing: 'ease-out' }
    );
  }
};
