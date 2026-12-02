export type PlatformId = 'chatgpt' | 'gemini' | 'claude' | 'deepseek';

export interface MessageTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  html: string;
  element: HTMLElement;
  turnContainer: HTMLElement;
}

export interface SiteAdapter {
  id: PlatformId;
  name: string;
  matches(url: URL): boolean;
  getConversationId(): string | null;
  getMessages(): MessageTurn[];
  findMessageFromNode(node: Node | null): MessageTurn | null;
  isStreaming(): boolean;
  sendPrompt(prompt: string): Promise<boolean>;
  scrollToMessage(messageId: string): void;
}
