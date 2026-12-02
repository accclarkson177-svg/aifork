# 🌿 AIFork — AI 对话划线追问与思维导图插件

> 把豆包式的「原位划线追问」与「可视化思维导图」带入 **ChatGPT、Gemini、Claude、DeepSeek** 原生网页端。无需自备 API Key，100% 复用当前对话的原生模型与多模态上下文，与 Voyager 等效率插件零冲突共存。

[![GitHub Release](https://img.shields.io/github/v/release/accclarkson177-svg/aifork?style=flat-square&label=Download%20ZIP)](https://github.com/accclarkson177-svg/aifork/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg?style=flat-square)](./LICENSE)

---

## ✨ 为什么做 AIFork？

传统的 AI 聊天窗口是**一维线性堆叠**的：当你在学习数学推导、阅读论文或啃代码时，针对某句话连续追问 5 个细节，主干脉络就会被彻底冲散；而新建窗口复制上下文又会导致会话列表碎片化、丢失已上传的 PDF/图片上下文。

**AIFork 的核心解法（同会话视觉分流 + 内嵌锚点协议）：**

1. **🖍️ 原位无损划线追问**：在 AI 回答中选中任意词句，一键弹出「划线追问」，使用浏览器原生 `CSS.highlights` 绘制高亮标记，零 DOM 侵入，绝不触发 React/Angular 页面崩溃。
2. **🧠 100% 原生模型 & 零额外 API 费用**：底层驱动当前网页原生输入框发送带轻量引用锚点的追问，自动折叠主对话流中的支线问答，保持主线干爽。
3. **💬 + 🗺️ 双视图无缝切换**：
   - **右侧子线程抽屉（Thread View）**：像飞书文档批注/豆包一样在侧栏连续多轮追问；
   - **全局思维导图（Mindmap View）**：基于 React Flow + Dagre 自动将主干与各分支渲染为树状思维导图，点击任意节点即刻定位复习。
4. **☁️ 免后端跨设备自动还原**：轻量级 `[AIFork: ...]` 锚点随官方云端聊天记录保存，刷新页面或换电脑打开同一历史对话，0.1 秒自动重建整棵思维导图。
5. **🤝 与 Voyager 等插件和平共处**：全量 UI 封装于独立的 `Shadow DOM` 沙盒中，样式与 DOM 完全隔离。

---

## 🗺️ 平台支持路线图

- [x] **Phase 1: ChatGPT** (`chatgpt.com`) — MVP 核心闭环已就绪
- [ ] **Phase 2: Google Gemini** (`gemini.google.com`)
- [ ] **Phase 3: Anthropic Claude** (`claude.ai`)
- [ ] **Phase 4: DeepSeek** (`chat.deepseek.com`)

---

## 📦 仓库架构 (Monorepo)

```text
aifork/
├── packages/
│   ├── extension/       # 浏览器插件本体 (WXT + React 18 + Tailwind CSS + React Flow)
│   │   └── src/
│   │       ├── adapters/    # 跨平台站点适配器 (chatgpt.ts -> gemini / claude / deepseek)
│   │       ├── core/        # 内嵌锚点协议、CSS.highlights 无损高亮、问答树构建器
│   │       ├── components/  # 划词浮窗、右侧分支抽屉、React Flow 思维导图
│   │       └── entrypoints/ # Shadow DOM 注入脚本与 Popup 面板
│   └── web/             # 产品宣传官网 + 在线交互试玩 Playground + 安装包下载页
└── .github/workflows/   # 自动构建 Release .zip 安装包 & 自动部署宣传官网
```

---

## 🚀 本地开发指南

环境要求：`Node.js >= 20`

```bash
# 1. 安装依赖
npm install

# 2. 启动插件开发模式 (自动打开带热更新的浏览器或生成 .output/chrome-mv3-dev)
npm run dev:ext

# 3. 编译插件生产包 & 生成可分发的 .zip 离线安装包
npm run build:ext
npm run zip:ext

# 4. 启动宣传官网本地预览 (含在线划线转思维导图交互 Demo)
npm run dev:web
```

### 手动加载本地插件测试
1. 运行 `npm run build:ext`，产物位于 `packages/extension/.output/chrome-mv3`。
2. 在 Chrome / Edge 地址栏打开 `chrome://extensions`（或 `edge://extensions`）。
3. 开启右上角 **「开发者模式」**，点击 **「加载已解压的扩展程序」**，选择上述 `chrome-mv3` 文件夹即可在 `https://chatgpt.com` 体验！
