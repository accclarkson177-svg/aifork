import type { MessageTurn, SiteAdapter } from './types';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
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
    const roleNodes = Array.from(
      document.querySelectorAll<HTMLElement>('[data-message-author-role]')
    );

    const turns: MessageTurn[] = [];

    roleNodes.forEach((node, idx) => {
      const roleAttr = node.getAttribute('data-message-author-role');
      if (roleAttr !== 'user' && roleAttr !== 'assistant') return;

      const id = node.getAttribute('data-message-id') || `turn-${idx}`;
      const turnContainer =
        node.closest<HTMLElement>('article[data-testid^="conversation-turn-"]') ||
        node.closest<HTMLElement>('article') ||
        node;

      const contentNode =
        roleAttr === 'assistant'
          ? node.querySelector<HTMLElement>('.markdown') || node
          : node.querySelector<HTMLElement>('.whitespace-pre-wrap') || node;

      const text = (contentNode.innerText || contentNode.textContent || '').trim();
      const html = contentNode.innerHTML || '';

      turns.push({
        id,
        role: roleAttr,
        text,
        html,
        element: contentNode,
        turnContainer
      });
    });

    return turns;
  },

  findMessageFromNode(node: Node | null): MessageTurn | null {
    if (!node) return null;
    const el = node instanceof HTMLElement ? node : node.parentElement;
    if (!el) return null;

    const msgRoot = el.closest<HTMLElement>('[data-message-author-role="assistant"]');
    if (!msgRoot) return null;

    const msgId = msgRoot.getAttribute('data-message-id');
    const all = this.getMessages();
    if (msgId) {
      return all.find((m) => m.id === msgId) || null;
    }
    return all.find((m) => m.element.contains(el) || msgRoot.contains(m.element)) || null;
  },

  isStreaming(): boolean {
    return Boolean(
      document.querySelector(
        'button[data-testid="stop-button"], button[aria-label*="Stop streaming"], button[aria-label*="停止生成"]'
      )
    );
  },

  async sendPrompt(prompt: string): Promise<boolean> {
    const editor = document.querySelector<HTMLElement>('#prompt-textarea');
    if (!editor) return false;

    editor.focus();

    if (editor instanceof HTMLTextAreaElement) {
      const nativeSetter = Object.getOwnPropertyDescriptor(
        window.HTMLTextAreaElement.prototype,
        'value'
      )?.set;
      nativeSetter?.call(editor, prompt);
      editor.dispatchEvent(new Event('input', { bubbles: true }));
    } else {
      // ProseMirror contenteditable div
      const selection = window.getSelection();
      if (selection) {
        const range = document.createRange();
        range.selectNodeContents(editor);
        selection.removeAllRanges();
        selection.addRange(range);
      }

      let inserted = false;
      try {
        const dt = new DataTransfer();
        dt.setData('text/plain', prompt);
        const pasteEvt = new ClipboardEvent('paste', {
          bubbles: true,
          cancelable: true,
          clipboardData: dt
        });
        editor.dispatchEvent(pasteEvt);
        await sleep(40);
        if ((editor.innerText || '').trim().length >= Math.min(8, prompt.length)) {
          inserted = true;
        }
      } catch {
        inserted = false;
      }

      if (!inserted) {
        document.execCommand('insertText', false, prompt);
        await sleep(30);
      }

      if (!(editor.innerText || '').trim()) {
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

    // Wait for send button to become enabled and click it
    for (let i = 0; i < 16; i++) {
      await sleep(50);
      const sendBtn = document.querySelector<HTMLButtonElement>(
        'button[data-testid="send-button"]:not([disabled]), button[aria-label="Send prompt"]:not([disabled]), button[aria-label="发送提示"]:not([disabled])'
      );
      if (sendBtn) {
        sendBtn.click();
        return true;
      }
    }

    // Fallback: dispatch Enter keydown on editor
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
