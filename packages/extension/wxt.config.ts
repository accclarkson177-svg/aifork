import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  zip: {
    artifactTemplate: 'aifork-{{version}}-{{browser}}.zip'
  },
  manifest: {
    name: 'AIFork — AI 划线分支追问 & 思维导图',
    short_name: 'AIFork',
    description:
      '在 ChatGPT / Gemini / Claude / DeepSeek 对话中原位划线追问，自动生成可视化分支与思维导图，100% 复用当前对话原生模型。',
    version: '0.2.2',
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
    host_permissions: ['https://chatgpt.com/*', 'https://chat.openai.com/*']
  }
});
