import type { MessageTurn, SiteAdapter } from './types';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getOrAssignTurnId(el: HTMLElement, fallbackIdx: number): string {
  const existing =
    el.getAttribute('data-message-id') ||
    el.querySelector('[data-message-id]')?.getAttribute('data-message-id') ||
    el.getAttribute('data-testid') ||
    el.getAttribute('data-aifork-turn-id');

  if (existing) return existing;

  const assigned = `turn-${fallbackIdx}`;
  el.setAttribute('data-aifork-turn-id', assigned);
  return assigned;
}

export const chatgptAdapter: SiteAdapter = {
  id: 'chatgpt',
  name: 'ChatGPT',

  matches(url: URL): boolean {
    return url.hostname === 'chatgpt.com' || url.hostname === 'chat.openai.com';
  },

  getConversationId(): string | null {
    const match = window.location.pathname.match(/\/(?:c|g\/[^/]+\/c)\/([a-zA-Z0-9-]+)/);
    return match ? match[1] : `chatgpt-${window.location.pathname.replace(/\W+/g, '_') || 'home'}`;
  },

  getMessages(): MessageTurn[] {
    const main = document.querySelector<HTMLElement>('main') || document.body;

    // Strategy 1: <article> or conversation-turn blocks inside <main>
    const articles = Array.from(
      main.querySelectorAll<HTMLElement>(
        'article, [data-testid^="conversation-turn-"], [data-turn]'
      )
    ).filter((el) => !el.closest('form') && !el.parentElement?.closest('article'));

    if (articles.length > 0) {
      return articles.map((container, idx) => {
        const dataTurn = container.getAttribute('data-turn');
        const hasUserAttr = Boolean(container.querySelector('[data-message-author-role="user"]'));
        const hasAssistantAttr = Boolean(
          container.querySelector('[data-message-author-role="assistant"]')
        );
        const mdBlocks = Array.from(container.querySelectorAll<HTMLElement>('.markdown, .prose'));

        let role: 'user' | 'assistant';
        if (dataTurn === 'user' || (hasUserAttr && !hasAssistantAttr)) {
          role = 'user';
        } else if (dataTurn === 'assistant' || hasAssistantAttr || mdBlocks.length > 0) {
          role = 'assistant';
        } else {
          role = idx % 2 === 0 ? 'user' : 'assistant';
        }

        const id = getOrAssignTurnId(container, idx);

        let text = '';
        let html = '';
        if (role === 'assistant' && mdBlocks.length > 0) {
          text = mdBlocks
            .map((b) => (b.innerText || b.textContent || '').trim())
            .filter(Boolean)
            .join('\n\n');
          html = mdBlocks.map((b) => b.innerHTML).join('\n');
        } else {
          const userTextEl =
            container.querySelector<HTMLElement>('.whitespace-pre-wrap') || container;
          text = (userTextEl.innerText || userTextEl.textContent || '').trim();
          html = userTextEl.innerHTML;
        }

        return {
          id,
          role,
          text,
          html,
          element: container,
          turnContainer: container
        };
      });
    }

    // Strategy 2: Attribute-less DOM fallback — scan top-level user bubbles (.whitespace-pre-wrap)
    // and assistant blocks (.markdown / .prose) in document order inside <main>
    const rawCandidates = Array.from(
      main.querySelectorAll<HTMLElement>(
        '[data-message-author-role], .whitespace-pre-wrap, .markdown, .prose'
      )
    ).filter((el) => !el.closest('form, nav, header, #prompt-textarea'));

    // Deduplicate nested elements so only outermost message blocks remain
    const topBlocks = rawCandidates.filter(
      (el) => !rawCandidates.some((other) => other !== el && other.contains(el))
    );

    return topBlocks
      .map((block, idx) => {
        const roleAttr = block.getAttribute('data-message-author-role');
        const isMarkdown =
          block.classList.contains('markdown') ||
          block.classList.contains('prose') ||
          Boolean(block.querySelector('.markdown, .prose'));

        const role: 'user' | 'assistant' =
          roleAttr === 'user'
            ? 'user'
            : roleAttr === 'assistant' || isMarkdown
              ? 'assistant'
              : 'user';

        const id = getOrAssignTurnId(block, idx);
        const text = (block.innerText || block.textContent || '').trim();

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

    if (el.closest('#prompt-textarea, form, nav, header')) {
      return null;
    }

    const all = this.getMessages();
    const matched = all.find((m) => m.turnContainer.contains(el) || m.element.contains(el));
    if (matched) return matched;

    const main = el.closest<HTMLElement>('main');
    if (main) {
      const container =
        el.closest<HTMLElement>('article, .markdown, .prose, .whitespace-pre-wrap') || main;
      const id = getOrAssignTurnId(container, all.length);
      return {
        id,
        role: 'assistant',
        text: (container.innerText || '').trim(),
        html: container.innerHTML,
        element: container,
        turnContainer: container
      };
    }

    return null;
  },

  isStreaming(): boolean {
    return Boolean(
      document.querySelector(
        [
          'button[data-testid="stop-button"]',
          'button[aria-label*="Stop"]',
          'button[aria-label*="停止"]',
          '.result-streaming'
        ].join(', ')
      )
    );
  },

  async sendPrompt(prompt: string): Promise<boolean> {
    const editor =
      document.querySelector<HTMLElement>('#prompt-textarea.ProseMirror[contenteditable="true"]') ||
      document.querySelector<HTMLElement>('div.ProseMirror[contenteditable="true"]') ||
      document.querySelector<HTMLElement>('#prompt-textarea[contenteditable="true"]') ||
      document.querySelector<HTMLElement>('textarea#prompt-textarea') ||
      document.querySelector<HTMLElement>('#prompt-textarea');

    if (!editor) return false;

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

      let inserted = false;
      try {
        inserted = document.execCommand('insertText', false, prompt);
        await sleep(35);
      } catch {
        inserted = false;
      }

      if (!inserted || (editor.innerText || '').trim().length < 2) {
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

      if ((editor.innerText || '').trim().length < 2) {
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
        // fallback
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
        { boxShadow: '0 0 0 2px rgba(16, 185, 129, 0.85)', borderRadius: '12px' },
        { boxShadow: '0 0 0 0px rgba(16, 185, 129, 0)', borderRadius: '12px' }
      ],
      { duration: 1500, easing: 'ease-out' }
    );
  }
};
