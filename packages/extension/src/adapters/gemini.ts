import type { MessageTurn, SiteAdapter } from './types';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isVisible(el: HTMLElement | null): el is HTMLElement {
  if (!el) return false;
  if (el.offsetParent !== null) return true;
  return el.getClientRects().length > 0;
}

function getOrAssignGeminiTurnId(el: HTMLElement, role: 'user' | 'assistant', idx: number): string {
  const existing =
    el.getAttribute('data-message-id') ||
    el.getAttribute('id') ||
    el.querySelector('[data-message-id]')?.getAttribute('data-message-id') ||
    el.getAttribute('data-aifork-turn-id');

  if (existing) return existing;

  const assigned = `gemini-${role}-${idx}`;
  el.setAttribute('data-aifork-turn-id', assigned);
  return assigned;
}

/**
 * Extracts clean readable text from a Gemini message container while stripping
 * Angular Material icon ligature text (e.g. `edit`, `content_copy`, `thumb_up`),
 * action toolbars, and collapsed thought headers.
 */
function extractCleanGeminiText(root: HTMLElement): string {
  const noiseSelector =
    'mat-icon, .mat-icon, .google-symbols, .material-icons, message-actions, .message-actions, model-thoughts, .thoughts-container, button, script, style, [aria-hidden="true"]';

  if (!root.querySelector(noiseSelector)) {
    return (root.innerText || root.textContent || '').trim();
  }

  const clone = root.cloneNode(true) as HTMLElement;
  clone.querySelectorAll(noiseSelector).forEach((n) => n.remove());
  return (clone.innerText || clone.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
}

export const geminiAdapter: SiteAdapter = {
  id: 'gemini',
  name: 'Google Gemini',

  matches(url: URL): boolean {
    return url.hostname === 'gemini.google.com';
  },

  getConversationId(): string | null {
    const path = window.location.pathname;
    // Matches /app/<id>, /u/1/app/<id>, /gem/<gemId>/<id>, /u/1/gem/<gemId>/<id>
    const appMatch = path.match(/(?:\/u\/\d+)?\/app\/([a-zA-Z0-9_-]+)/);
    if (appMatch && appMatch[1]) {
      return `gemini-${appMatch[1]}`;
    }
    const gemChatMatch = path.match(/(?:\/u\/\d+)?\/gem\/[^/]+\/([a-zA-Z0-9_-]+)/);
    if (gemChatMatch && gemChatMatch[1]) {
      return `gemini-gem-${gemChatMatch[1]}`;
    }
    const gemHomeMatch = path.match(/(?:\/u\/\d+)?\/gem\/([a-zA-Z0-9_-]+)/);
    if (gemHomeMatch && gemHomeMatch[1]) {
      return `gemini-gemhome-${gemHomeMatch[1]}`;
    }
    return `gemini-${path.replace(/\W+/g, '_') || 'home'}`;
  },

  getMessages(): MessageTurn[] {
    const chatRoot =
      document.querySelector<HTMLElement>('chat-window') ||
      document.querySelector<HTMLElement>('main') ||
      document.body;

    // Strategy 1: Native Gemini Angular custom elements <user-query> and <model-response>
    const rawCustomTurns = Array.from(
      chatRoot.querySelectorAll<HTMLElement>('user-query, model-response')
    ).filter(
      (el) =>
        !el.closest('rich-textarea, .input-area-container, bard-sidenav, mat-sidenav') &&
        !el.parentElement?.closest('user-query, model-response')
    );

    if (rawCustomTurns.length > 0) {
      return rawCustomTurns
        .map((container, idx) => {
          const isUser = container.tagName.toLowerCase() === 'user-query';
          const role: 'user' | 'assistant' = isUser ? 'user' : 'assistant';

          const contentEl = isUser
            ? container.querySelector<HTMLElement>(
                '.query-text, user-query-content .query-content, user-query-content, [class*="query-text"]'
              ) || container
            : container.querySelector<HTMLElement>(
                'message-content .markdown, message-content, .model-response-text, .markdown-main-panel, .markdown'
              ) || container;

          const id = getOrAssignGeminiTurnId(container, role, idx);
          const text = extractCleanGeminiText(contentEl);

          return {
            id,
            role,
            text,
            html: contentEl.innerHTML,
            element: contentEl,
            turnContainer: container
          };
        })
        .filter((turn) => turn.text.length > 0 || turn.role === 'assistant');
    }

    // Strategy 2: Fallback class-based scan if custom tag names ever change
    const rawBlocks = Array.from(
      chatRoot.querySelectorAll<HTMLElement>(
        '.user-query-container, .query-content, message-content, .model-response-text, .markdown-main-panel'
      )
    ).filter(
      (el) => !el.closest('rich-textarea, .input-area-container, bard-sidenav, mat-sidenav, nav')
    );

    const topBlocks = rawBlocks.filter(
      (el) => !rawBlocks.some((other) => other !== el && other.contains(el))
    );

    return topBlocks
      .map((block, idx) => {
        const isUser =
          block.classList.contains('user-query-container') ||
          block.classList.contains('query-content') ||
          Boolean(block.closest('[class*="user-query"]'));
        const role: 'user' | 'assistant' = isUser ? 'user' : 'assistant';
        const id = getOrAssignGeminiTurnId(block, role, idx);
        const text = extractCleanGeminiText(block);

        return {
          id,
          role,
          text,
          html: block.innerHTML,
          element: block,
          turnContainer: block
        };
      })
      .filter((t) => t.text.length > 0);
  },

  findMessageFromNode(node: Node | null): MessageTurn | null {
    if (!node) return null;
    const el = node instanceof HTMLElement ? node : node.parentElement;
    if (!el) return null;

    // Never trigger selection popover inside the prompt composer, sidebar, or top header
    if (
      el.closest(
        'rich-textarea, .input-area-container, .ql-editor, bard-sidenav, mat-sidenav, header, nav, message-actions'
      )
    ) {
      return null;
    }

    const all = this.getMessages();
    const matched = all.find((m) => m.turnContainer.contains(el) || m.element.contains(el));
    if (matched) return matched;

    const fallbackContainer = el.closest<HTMLElement>(
      'model-response, user-query, message-content, .markdown, .query-text'
    );
    if (fallbackContainer) {
      const isUser =
        fallbackContainer.tagName.toLowerCase() === 'user-query' ||
        fallbackContainer.classList.contains('query-text');
      const role: 'user' | 'assistant' = isUser ? 'user' : 'assistant';
      const id = getOrAssignGeminiTurnId(fallbackContainer, role, all.length);
      return {
        id,
        role,
        text: extractCleanGeminiText(fallbackContainer),
        html: fallbackContainer.innerHTML,
        element: fallbackContainer,
        turnContainer: fallbackContainer
      };
    }

    return null;
  },

  isStreaming(): boolean {
    const stopCandidates = document.querySelectorAll<HTMLElement>(
      [
        'button.stop-button',
        'button[aria-label*="Stop" i]',
        'button[aria-label*="停止"]',
        'button.send-button.stop',
        '.input-area-container mat-icon[data-mat-icon-name="stop"]',
        '.input-area-container .stop-icon',
        'model-response [aria-busy="true"]'
      ].join(', ')
    );

    for (const candidate of Array.from(stopCandidates)) {
      if (isVisible(candidate)) {
        return true;
      }
    }
    return false;
  },

  async sendPrompt(prompt: string): Promise<boolean> {
    const editor =
      document.querySelector<HTMLElement>('rich-textarea .ql-editor[contenteditable="true"]') ||
      document.querySelector<HTMLElement>(
        '.input-area-container .ql-editor[contenteditable="true"]'
      ) ||
      document.querySelector<HTMLElement>('div.ql-editor[contenteditable="true"]') ||
      document.querySelector<HTMLElement>('rich-textarea [contenteditable="true"]') ||
      document.querySelector<HTMLElement>(
        '.input-area-container div[role="textbox"][contenteditable="true"]'
      ) ||
      document.querySelector<HTMLElement>('textarea');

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
    } else {
      // Select existing contents in Quill editor so insertText replaces cleanly
      const selection = window.getSelection();
      if (selection) {
        const range = document.createRange();
        range.selectNodeContents(editor);
        selection.removeAllRanges();
        selection.addRange(range);
      }

      let inserted = false;
      try {
        inserted = document.execCommand('insertText', false, prompt);
        await sleep(35);
      } catch {
        inserted = false;
      }

      if (!inserted || (editor.innerText || '').trim().length < 2) {
        editor.classList.remove('ql-blank');
        editor.innerHTML = '';
        prompt.split('\n').forEach((line) => {
          const p = document.createElement('p');
          if (line) {
            p.textContent = line;
          } else {
            p.appendChild(document.createElement('br'));
          }
          editor.appendChild(p);
        });

        editor.dispatchEvent(
          new InputEvent('beforeinput', {
            bubbles: true,
            composed: true,
            cancelable: true,
            inputType: 'insertText',
            data: prompt
          })
        );
        editor.dispatchEvent(
          new InputEvent('input', {
            bubbles: true,
            composed: true,
            inputType: 'insertText',
            data: prompt
          })
        );
        const richWrapper = editor.closest('rich-textarea');
        richWrapper?.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
        await sleep(35);
      }
    }

    // Poll up to 1s for Gemini's Angular send button to transition to enabled
    for (let i = 0; i < 20; i++) {
      await sleep(50);

      const candidates = Array.from(
        document.querySelectorAll<HTMLButtonElement>(
          [
            'button.send-button',
            '.send-button-container button',
            '.input-area-container button[aria-label*="Send" i]',
            '.input-area-container button[aria-label*="发送"]',
            'rich-textarea ~ * button.send-button'
          ].join(', ')
        )
      );

      const validBtn = candidates.find((btn) => {
        if (!isVisible(btn)) return false;
        if (btn.disabled || btn.getAttribute('aria-disabled') === 'true') return false;
        const label = (btn.getAttribute('aria-label') || '').toLowerCase();
        if (label.includes('stop') || label.includes('停止')) return false;
        if (label.includes('mic') || label.includes('语音') || label.includes('麦克风'))
          return false;
        return true;
      });

      if (validBtn) {
        validBtn.click();
        return true;
      }
    }

    // Fallback: press Enter inside Quill editor
    editor.focus();
    editor.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        code: 'Enter',
        keyCode: 13,
        which: 13,
        bubbles: true,
        composed: true,
        cancelable: true
      })
    );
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
