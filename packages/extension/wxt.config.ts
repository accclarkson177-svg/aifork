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
    version: '0.1.3',
    permissions: ['storage'],
    host_permissions: [
      'https://chatgpt.com/*',
      'https://chat.openai.com/*'
    ]
  }
});
