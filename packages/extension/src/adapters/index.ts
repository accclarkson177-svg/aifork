import { chatgptAdapter } from './chatgpt';
import { geminiAdapter } from './gemini';
import type { SiteAdapter } from './types';

const adapters: SiteAdapter[] = [chatgptAdapter, geminiAdapter];

export function resolveSiteAdapter(url: URL = new URL(window.location.href)): SiteAdapter | null {
  return adapters.find((adapter) => adapter.matches(url)) || null;
}

export const PLATFORM_ROADMAP = [
  { id: 'chatgpt', name: 'ChatGPT', host: 'chatgpt.com', status: 'active' as const },
  { id: 'gemini', name: 'Google Gemini', host: 'gemini.google.com', status: 'active' as const },
  { id: 'deepseek', name: 'DeepSeek', host: 'chat.deepseek.com', status: 'planned' as const },
  { id: 'claude', name: 'Anthropic Claude', host: 'claude.ai', status: 'planned' as const }
];
