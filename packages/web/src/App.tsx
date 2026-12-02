import React from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  FolderArchive,
  GitBranch,
  Github,
  Layers,
  Network,
  ShieldCheck,
  Sparkles,
  Zap
} from 'lucide-react';
import { LiveDemo } from './components/LiveDemo';

const REPO_URL = 'https://github.com/accclarkson177-svg/aifork';
const DIRECT_ZIP_URL = `${import.meta.env.BASE_URL}downloads/aifork-chrome-v0.1.0.zip`;
const LATEST_RELEASE_URL = 'https://github.com/accclarkson177-svg/aifork/releases/latest';

export const App: React.FC = () => {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-500/40">
              <GitBranch className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight">AIFork</span>
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
              Open Source
            </span>
          </div>

          <nav className="hidden items-center gap-7 text-sm text-slate-300 md:flex">
            <a href="#playground" className="transition hover:text-emerald-400">
              在线体验
            </a>
            <a href="#features" className="transition hover:text-emerald-400">
              核心特性
            </a>
            <a href="#install" className="transition hover:text-emerald-400">
              安装指南
            </a>
            <a href="#roadmap" className="transition hover:text-emerald-400">
              支持平台
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <a
              href={REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-700 hover:bg-slate-800"
            >
              <Github className="h-4 w-4" />
              <span>GitHub</span>
            </a>
            <a
              href={DIRECT_ZIP_URL}
              download="aifork-chrome-v0.1.0.zip"
              className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
            >
              <Download className="h-4 w-4" />
              <span>下载安装包</span>
            </a>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden px-6 pb-16 pt-20">
        <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto h-80 max-w-3xl rounded-full bg-emerald-500/10 blur-3xl" />

        <div className="relative mx-auto max-w-4xl text-center">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-1.5 text-xs font-medium text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" />
            <span>专为学生啃教材、读论文、学代码打造 · 100% 复用当前对话原生模型</span>
          </div>

          <h1 className="mb-6 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
            告别冗长线性翻页，让 AI 问答长出
            <span className="bg-gradient-to-r from-emerald-400 to-teal-200 bg-clip-text text-transparent">
              {' '}
              原位划线思维导图
            </span>
          </h1>

          <p className="mx-auto mb-9 max-w-2xl text-base leading-relaxed text-slate-400 sm:text-lg">
            把豆包式的「划线局部追问」与「可视化分支导图」无缝带入 ChatGPT、Gemini、Claude 与
            DeepSeek。不跳新窗口、不丢 PDF/图片上下文、无需额外花钱配 API Key，与 Voyager 等效率插件完美共存。
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4">
            <a
              href={DIRECT_ZIP_URL}
              download="aifork-chrome-v0.1.0.zip"
              className="flex items-center gap-2 rounded-2xl bg-emerald-500 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-xl shadow-emerald-500/25 transition hover:bg-emerald-400"
            >
              <Download className="h-4 w-4" />
              <span>网页直链下载安装包 (.zip)</span>
            </a>
            <a
              href={LATEST_RELEASE_URL}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 rounded-2xl border border-slate-700 bg-slate-900/80 px-6 py-3.5 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:bg-slate-800"
            >
              <FolderArchive className="h-4 w-4 text-emerald-400" />
              <span>GitHub Releases 历史版本</span>
            </a>
          </div>
        </div>
      </section>

      {/* Interactive Playground */}
      <section id="playground" className="mx-auto max-w-6xl px-6 pb-24">
        <LiveDemo />
      </section>

      {/* Core Features */}
      <section id="features" className="border-y border-slate-900 bg-slate-900/30 py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mb-12 text-center">
            <h2 className="mb-3 text-3xl font-bold">为什么选择 AIFork？</h2>
            <p className="text-sm text-slate-400">
              从底层解决传统线性聊天流“越追问越乱”与传统 Fork“跳窗口丢记忆”的双重痛点
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Zap,
                title: '零 API 成本 · 原生模型',
                desc: '直接驱动当前网页原生模型对话，100% 保留已上传的课件 PDF、截图与会员额度，零封号风险。'
              },
              {
                icon: Layers,
                title: '单页视觉分流 · 主线净爽',
                desc: '支线追问自动折叠为迷你胶囊并分流至右侧抽屉，不跳转新标签页、不污染左侧历史会话列表。'
              },
              {
                icon: Network,
                title: '双视图一键切换成图',
                desc: '平时像飞书批注一样在侧栏连续追问，复盘时一键切换 React Flow 全局思维导图理清完整推导树。'
              },
              {
                icon: ShieldCheck,
                title: '免后端跨设备还原 & 共存',
                desc: '轻量引用协议随官方聊天记录云端保存，换电脑打开自动还原整棵导图；Shadow DOM 沙盒与 Voyager 零冲突。'
              }
            ].map((f) => (
              <div
                key={f.title}
                className="rounded-2xl border border-slate-800 bg-slate-950/80 p-6 transition hover:border-emerald-500/40"
              >
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                  <f.icon className="h-5 w-5" />
                </div>
                <h3 className="mb-2 text-base font-bold text-slate-100">{f.title}</h3>
                <p className="text-xs leading-relaxed text-slate-400">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3-Step Installation Guide */}
      <section id="install" className="mx-auto max-w-5xl px-6 py-20">
        <div className="mb-12 text-center">
          <h2 className="mb-3 text-3xl font-bold">30 秒离线安装包导入指南</h2>
          <p className="text-sm text-slate-400">
            无需访问 Chrome 商店，Chrome / Edge / Brave / Arc 等内核浏览器通用
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {[
            {
              step: '01',
              title: '下载最新 .zip 安装包',
              desc: '点击页面上方「下载离线安装包」，从 GitHub Releases 获取最新的 aifork-chrome.zip 并解压到本地文件夹。'
            },
            {
              step: '02',
              title: '开启浏览器开发者模式',
              desc: '在浏览器地址栏输入 chrome://extensions（Edge 输入 edge://extensions），打开右上角的「开发者模式」开关。'
            },
            {
              step: '03',
              title: '加载解压文件夹即刻使用',
              desc: '点击左上角「加载已解压的扩展程序」，选择刚才解压出来的文件夹，打开 chatgpt.com 划选文字即可体验！'
            }
          ].map((s) => (
            <div
              key={s.step}
              className="relative rounded-2xl border border-slate-800 bg-slate-900/50 p-6"
            >
              <span className="mb-3 inline-block font-mono text-2xl font-black text-emerald-400/80">
                STEP {s.step}
              </span>
              <h3 className="mb-2 text-base font-bold text-slate-100">{s.title}</h3>
              <p className="text-xs leading-relaxed text-slate-400">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Platform Roadmap */}
      <section id="roadmap" className="border-t border-slate-900 bg-slate-900/20 py-20">
        <div className="mx-auto max-w-4xl px-6">
          <div className="mb-10 text-center">
            <h2 className="mb-3 text-2xl font-bold">全平台适配路线图</h2>
            <p className="text-xs text-slate-400">
              基于统一 SiteAdapter 架构设计，按阶段覆盖四大主流 AI 学习平台
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {[
              { name: 'Phase 1 · ChatGPT (chatgpt.com)', done: true, note: '已支持划词追问、主线折叠与思维导图' },
              { name: 'Phase 2 · Google Gemini (gemini.google.com)', done: false, note: '下一阶段适配目标' },
              { name: 'Phase 3 · Anthropic Claude (claude.ai)', done: false, note: '规划中' },
              { name: 'Phase 4 · DeepSeek (chat.deepseek.com)', done: false, note: '规划中' }
            ].map((p) => (
              <div
                key={p.name}
                className="flex items-start gap-3 rounded-2xl border border-slate-800 bg-slate-950 p-4"
              >
                {p.done ? (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                ) : (
                  <Clock className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" />
                )}
                <div>
                  <div className="text-sm font-semibold text-slate-100">{p.name}</div>
                  <div className="mt-0.5 text-xs text-slate-400">{p.note}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-900 py-8 text-center text-xs text-slate-500">
        <p>
          MIT License ·{' '}
          <a href={REPO_URL} target="_blank" rel="noreferrer" className="text-emerald-400 hover:underline">
            github.com/accclarkson177-svg/aifork
          </a>
        </p>
      </footer>
    </div>
  );
};
