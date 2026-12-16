import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  zip: {
    artifactTemplate: 'aifork-{{version}}-{{browser}}.zip'
  },
  manifest: {
    name: 'AIFork — Margin for AI Chat',
    short_name: 'AIFork',
    description:
      'Margin for AI Chat：在 AI 对话旁铺开思维白板，帮助整理对话思绪。支持划词摘录、批注便签、自由连线、原位追问与导出 PNG/PDF/.canvas。',
    version: '0.2.0',
    icons: {
      16: 'icon/16.png',
      32: 'icon/32.png',
      48: 'icon/48.png',
      128: 'icon/128.png'
    },
    action: {
      default_title: 'AIFork — 划线追问 & 导图白板',
      default_icon: {
        16: 'icon/16.png',
        32: 'icon/32.png',
        48: 'icon/48.png',
        128: 'icon/128.png'
      }
    },
    permissions: ['storage'],
    host_permissions: [
      'https://chatgpt.com/*',
      'https://chat.openai.com/*',
      'https://gemini.google.com/*',
      'https://chat.deepseek.com/*'
    ]
  }
});
