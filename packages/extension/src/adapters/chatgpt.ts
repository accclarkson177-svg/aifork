import type { MessageTurn, SiteAdapter } from './types';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractTurnTextAndHtml(container: HTMLElement, role: 'user' | 'assistant'): {
  text: string;
  html: string;
} {
  if (role === 'assistant') {
    const mdBlocks = Array.from(container.querySelectorAll<HTMLElement>('.markdown'));
    if (mdBlocks.length > 0) {
      return {
        text: mdBlocks.map((b) => (b.innerText || b.textContent || '').trim()).filter(Boolean).join('\n\n'),
        html: mdBlocks.map((b) => b.innerHTML).join('\n')
      };
    }
  } else {
    const userBubble =
      container.querySelector<HTMLElement>('[data-message-author-role="user"] .whitespace-pre-wrap') ||
      container.querySelector<HTMLElement>('.whitespace-pre-wrap') ||
      container.querySelector<HTMLElement>('[data-message-author-role="user"]');
    if (userBubble) {
      return {
        text: (userBubble.innerText || userBubble.textContent || '').trim(),
        html: userBubble.innerHTML
      };
    }
  }

  return {
    text: (container.innerText || container.textContent || '').trim(),
    html: container.innerHTML
  };
}

export const chatgptAdapter: SiteAdapter = {
  id: 'chatgpt',
  name: 'ChatGPT',

  matches(url: URL): boolean {
    return url.hostname === 'chatgpt.com' || url.hostname === 'chat.openai.com';
  },

  getConversationId(): string | null {
    const match = window.location.pathname.match(/\/c\/([a-zA-Z0-9-]+)/);
    return match ? match[1] : 'chatgpt-draft';
  },

  getMessages(): MessageTurn[] {
    // Primary strategy: iterate conversation-turn containers in DOM order
    const turnContainers = Array.from(
      document.querySelectorAll<HTMLElement>(
        'article[data-testid^="conversation-turn-"], [data-testid^="conversation-turn-"], article[data-turn]'
      )
    );

    if (turnContainers.length > 0) {
      const turns: MessageTurn[] = [];

      turnContainers.forEach((container, idx) => {
        const dataTurn = container.getAttribute('data-turn');
        const userRoleEl = container.querySelector<HTMLElement>('[data-message-author-role="user"]');
        const assistantRoleEl = container.querySelector<HTMLElement>(
          '[data-message-author-role="assistant"]'
        );
        const hasMarkdown = Boolean(container.querySelector('.markdown'));

        let role: 'user' | 'assistant';
        if (dataTurn === 'user' || (userRoleEl && !assistantRoleEl)) {
          role = 'user';
        } else if (dataTurn === 'assistant' || assistantRoleEl || hasMarkdown) {
          role = 'assistant';
        } else {
          role = idx % 2 === 0 ? 'user' : 'assistant';
        }

        const roleEl = role === 'assistant' ? assistantRoleEl : userRoleEl;
        const id =
          roleEl?.getAttribute('data-message-id') ||
          container.querySelector('[data-message-id]')?.getAttribute('data-message-id') ||
          container.getAttribute('data-testid') ||
          `turn-${idx}`;

        const { text, html } = extractTurnTextAndHtml(container, role);

        turns.push({
          id,
          role,
          text,
          html,
          element: container,
          turnContainer: container
        });
      });

      return turns;
    }

    // Secondary strategy: [data-message-author-role] nodes directly
    const roleNodes = Array.from(
      document.querySelectorAll<HTMLElement>('[data-message-author-role]')
    );
    const fallbackTurns: MessageTurn[] = [];

    roleNodes.forEach((node, idx) => {
      const roleAttr = node.getAttribute('data-message-author-role');
      if (roleAttr !== 'user' && roleAttr !== 'assistant') return;
      const container = node.closest<HTMLElement>('article') || node;
      const id = node.getAttribute('data-message-id') || `turn-${idx}`;
      const { text, html } = extractTurnTextAndHtml(container, roleAttr);

      fallbackTurns.push({
        id,
        role: roleAttr,
        text,
        html,
        element: container,
        turnContainer: container
      });
    });

    return fallbackTurns;
  },

  findMessageFromNode(node: Node | null): MessageTurn | null {
    if (!node) return null;
    const el = node instanceof HTMLElement ? node : node.parentElement;
    if (!el) return null;

    // Ignore selections inside input composer, forms, navigation sidebars, or user's own bubble
    if (
      el.closest('#prompt-textarea, form, nav, header, [data-message-author-role="user"], [data-turn="user"]')
    ) {
      return null;
    }

    const all = this.getMessages();
    const matchedAssistant = all.find(
      (m) => m.role === 'assistant' && (m.turnContainer.contains(el) || m.element.contains(el))
    );
    if (matchedAssistant) return matchedAssistant;

    // Ultimate fallback: if selection is inside <main> or any .markdown block on ChatGPT,
    // never fail silently — synthesize an assistant turn reference so the popover ALWAYS appears!
    const fallbackContainer =
      el.closest<HTMLElement>('article') ||
      el.closest<HTMLElement>('.markdown') ||
      el.closest<HTMLElement>('main');

    if (fallbackContainer) {
      const fallbackId =
        fallbackContainer.querySelector('[data-message-id]')?.getAttribute('data-message-id') ||
        fallbackContainer.getAttribute('data-testid') ||
        all.filter((m) => m.role === 'assistant').pop()?.id ||
        'assistant-latest';

      return {
        id: fallbackId,
        role: 'assistant',
        text: (fallbackContainer.innerText || '').trim(),
        html: fallbackContainer.innerHTML,
        element: fallbackContainer,
        turnContainer: fallbackContainer
      };
    }

    return null;
  },

  isStreaming(): boolean {
    return Boolean(
      document.querySelector(
        'button[data-testid="stop-button"], button[aria-label*="Stop streaming"], button[aria-label*="停止生成"]'
      )
    );
  },

  async sendPrompt(prompt: string): Promise<boolean> {
    // Prefer visible ProseMirror contenteditable over any hidden fallback textarea
    const editor =
      document.querySelector<HTMLElement>('#prompt-textarea.ProseMirror[contenteditable="true"]') ||
      document.querySelector<HTMLElement>('div.ProseMirror[contenteditable="true"]') ||
      document.querySelector<HTMLElement>('#prompt-textarea[contenteditable="true"]') ||
      document.querySelector<HTMLElement>('textarea#prompt-textarea') ||
      document.querySelector<HTMLElement>('#prompt-textarea');

    if (!editor) return false;

    // Release focus from Shadow DOM input first so host ProseMirror receives selection & execCommand
    if (document.activeElement instanceof HTMLElement && document.activeElement !== editor) {
      document.activeElement.blur();
    }
    await sleep(25);
    editor.focus();
    await sleep(15);

    if (editor instanceof HTMLTextAreaElement) {
      const nativeSetter = Object.getOwnPropertyDescriptor(
        window.HTMLTextAreaElement.prototype,
        'value'
      )?.set;
      nativeSetter?.call(editor, prompt);
      editor.dispatchEvent(new Event('input', { bubbles: true }));
    } else {
      const selection = window.getSelection();
      if (selection) {
        const range = document.createRange();
        const targetNode = editor.querySelector('p') || editor;
        range.selectNodeContents(targetNode);
        selection.removeAllRanges();
        selection.addRange(range);
      }

      // Method 1: Native execCommand('insertText') — updates ProseMirror internal state reliably
      let inserted = false;
      try {
        inserted = document.execCommand('insertText', false, prompt);
        await sleep(35);
      } catch {
        inserted = false;
      }

      // Method 2: Synthetic beforeinput + paste fallback if editor is still empty
      if (!inserted || (editor.innerText || '').trim().length < 3) {
        try {
          editor.dispatchEvent(
            new InputEvent('beforeinput', {
              bubbles: true,
              cancelable: true,
              inputType: 'insertText',
              data: prompt
            })
          );
          await sleep(30);
        } catch {
          // ignore
        }
      }

      if ((editor.innerText || '').trim().length < 3) {
        try {
          const dt = new DataTransfer();
          dt.setData('text/plain', prompt);
          editor.dispatchEvent(
            new ClipboardEvent('paste', {
              bubbles: true,
              cancelable: true,
              clipboardData: dt
            })
          );
          await sleep(35);
        } catch {
          // ignore
        }
      }

      if ((editor.innerText || '').trim().length < 3) {
        editor.innerHTML = '';
        prompt.split('\n').forEach((line) => {
          const p = document.createElement('p');
          p.textContent = line || '\u200B';
          editor.appendChild(p);
        });
        editor.dispatchEvent(
          new InputEvent('input', { bubbles: true, inputType: 'insertText', data: prompt })
        );
      }
    }

    // Poll for enabled send button and trigger click
    for (let i = 0; i < 20; i++) {
      await sleep(50);
      const sendBtn = document.querySelector<HTMLButtonElement>(
        [
          'button[data-testid="send-button"]:not([disabled])',
          'button[data-testid="composer-send-button"]:not([disabled])',
          'form button[aria-label*="Send"]:not([disabled])',
          'form button[aria-label*="发送"]:not([disabled])'
        ].join(', ')
      );
      if (sendBtn) {
        sendBtn.click();
        return true;
      }
    }

    const parentForm = editor.closest('form');
    if (parentForm) {
      try {
        parentForm.requestSubmit();
        return true;
      } catch {
        // fallback to Enter keydown
      }
    }

    editor.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        code: 'Enter',
        keyCode: 13,
        which: 13,
        bubbles: true,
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
        { boxShadow: '0 0 0 2px rgba(16, 185, 129, 0.75)', borderRadius: '12px' },
        { boxShadow: '0 0 0 0px rgba(16, 185, 129, 0)', borderRadius: '12px' }
      ],
      { duration: 1400, easing: 'ease-out' }
    );
  }
};
