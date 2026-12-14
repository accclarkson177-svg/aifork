import React from 'react';
import { Button, Glass } from 'glisse';
import { ArrowDownToLine, ArrowUpRight, Compass, Layers, PenTool, Sparkles } from 'lucide-react';
import { LiveDemo } from './components/LiveDemo';

const REPO_URL = 'https://github.com/accclarkson177-svg/aifork';
const DIRECT_ZIP_URL = `${import.meta.env.BASE_URL}downloads/aifork-chrome-v0.1.0.zip`;

export const App: React.FC = () => {
  const triggerDownload = () => {
    const a = document.createElement('a');
    a.href = DIRECT_ZIP_URL;
    a.download = 'aifork-chrome-latest.zip';
    a.click();
  };

  return (
    <div className="apple-ambient-stage min-h-screen text-[#1d1d1f]">
      {/* Floating Apple / Glisse Liquid Glass Navigation Pill */}
      <div className="sticky top-4 z-50 px-4">
        <Glass
          variant="regular"
          className="mx-auto flex max-w-4xl items-center justify-between rounded-full px-4 py-2 shadow-[0_8px_30px_rgba(0,0,0,0.06)]"
        >
          <a href="#" className="flex items-center gap-2.5 pl-1">
            <img
              src={`${import.meta.env.BASE_URL}icon.png`}
              alt="AIFork"
              className="h-7 w-7 rounded-[8px] shadow-sm"
            />
            <span className="text-[15px] font-semibold tracking-tight text-[#1d1d1f]">AIFork</span>
          </a>

          <nav className="hidden items-center gap-7 text-[13px] font-medium text-[#6e6e73] sm:flex">
            <a href="#studio" className="transition hover:text-[#1d1d1f]">
              互动体验
            </a>
            <a href="#design" className="transition hover:text-[#1d1d1f]">
              产品理念
            </a>
            <a href="#setup" className="transition hover:text-[#1d1d1f]">
              安装方式
            </a>
            <a href="#platforms" className="transition hover:text-[#1d1d1f]">
              平台计划
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Button
              variant="glass"
              size="sm"
              onClick={() => window.open(REPO_URL, '_blank', 'noopener')}
            >
              GitHub
            </Button>
            <Button
              variant="filled"
              tint="#1d1d1f"
              size="sm"
              icon={<ArrowDownToLine className="h-3.5 w-3.5" />}
              onClick={triggerDownload}
            >
              下载扩展
            </Button>
          </div>
        </Glass>
      </div>

      {/* Apple Keynote Editorial Hero */}
      <section className="mx-auto max-w-4xl px-6 pb-14 pt-20 text-center sm:pt-28">
        <div className="mb-6 inline-flex items-center">
          <Glass variant="regular" className="rounded-full px-4 py-1.5">
            <span className="text-xs font-medium tracking-tight text-[#6e6e73]">
              AIFork v0.2 · 面向深度学习者的非线性对话白板
            </span>
          </Glass>
        </div>

        <h1 className="mx-auto mb-6 max-w-3xl text-[42px] font-semibold leading-[1.08] tracking-[-0.04em] text-[#1d1d1f] sm:text-[64px]">
          别在一条直线里，
          <br />
          困住发散的思考。
        </h1>

        <p className="mx-auto mb-10 max-w-2xl text-[17px] font-normal leading-[1.6] tracking-[-0.01em] text-[#6e6e73] sm:text-[20px]">
          AI 聊天窗口天生是一维瀑布流，而真正读懂一个复杂概念，总是树状生长的。AIFork
          在原网页旁展开一块自由白板——随手划词摘录、原位分叉追问、自由连线推导。直接复用当前原生模型，无需配置
          API Key。
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3.5">
          <Button
            variant="filled"
            tint="#1d1d1f"
            size="lg"
            icon={<ArrowDownToLine className="h-4 w-4" />}
            onClick={triggerDownload}
          >
            免费下载安装包 (.zip)
          </Button>

          <Button
            variant="glass"
            size="lg"
            icon={<ArrowUpRight className="h-4 w-4" />}
            onClick={() => {
              document.getElementById('setup')?.scrollIntoView({ behavior: 'smooth' });
            }}
          >
            30 秒导入教程
          </Button>
        </div>

        <p className="mt-4 text-xs text-[#86868b]">
          适用于 Chrome、Edge、Arc 与 Brave · 开源免费 · 本地存储零隐私上传
        </p>
      </section>

      {/* Interactive Liquid Glass Studio */}
      <section id="studio" className="px-4 pb-28 sm:px-6">
        <LiveDemo />
      </section>

      {/* Apple Bento Grid — Clear, Restrained Product Positioning */}
      <section id="design" className="bg-white py-28">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mb-16 max-w-2xl">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#86868b]">
              Product Philosophy
            </p>
            <h2 className="text-3xl font-semibold leading-tight tracking-[-0.03em] text-[#1d1d1f] sm:text-[44px]">
              只做一件事：
              <br />
              把线性问答，还原成知识结构。
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
            {/* Bento 1 */}
            <div className="relative overflow-hidden rounded-[30px] bg-[#f5f5f7] p-8 sm:p-10 md:col-span-7">
              <div className="pointer-events-none absolute -right-12 -top-12 h-52 w-52 rounded-full bg-[#dbeafe]/80 blur-3xl" />
              <Glass variant="regular" className="mb-6 inline-flex h-11 w-11 items-center justify-center rounded-2xl">
                <Layers className="h-5 w-5 text-[#1d1d1f]" />
              </Glass>
              <h3 className="mb-3 text-2xl font-semibold tracking-[-0.02em] text-[#1d1d1f]">
                左屏沉浸阅读，右屏分叉生长。
              </h3>
              <p className="max-w-lg text-[15px] leading-relaxed text-[#6e6e73]">
                如同在 MarginNote 中一边读教材一边搭脑图。开启白板后，原生 ChatGPT
                自动让出右半屏空间；无论是连续追问公式细节还是随手摘录核心论据，主线脉络始终一目了然，不再上下翻找。
              </p>
            </div>

            {/* Bento 2 */}
            <div className="relative overflow-hidden rounded-[30px] bg-[#f5f5f7] p-8 sm:p-10 md:col-span-5">
              <div className="pointer-events-none absolute -bottom-10 -right-10 h-44 w-44 rounded-full bg-[#fde8d7]/80 blur-3xl" />
              <Glass variant="regular" className="mb-6 inline-flex h-11 w-11 items-center justify-center rounded-2xl">
                <Sparkles className="h-5 w-5 text-[#1d1d1f]" />
              </Glass>
              <h3 className="mb-3 text-2xl font-semibold tracking-[-0.02em] text-[#1d1d1f]">
                100% 原生对话模型。
              </h3>
              <p className="text-[15px] leading-relaxed text-[#6e6e73]">
                无需折腾第三方 API Key，也不新开一堆碎片标签页。直接共享当前对话已上传的 PDF
                课件、图片与完整上下文，流式回答实时同步至对应分支卡片。
              </p>
            </div>

            {/* Bento 3 */}
            <div className="relative overflow-hidden rounded-[30px] bg-[#f5f5f7] p-8 sm:p-10 md:col-span-5">
              <Glass variant="regular" className="mb-6 inline-flex h-11 w-11 items-center justify-center rounded-2xl">
                <PenTool className="h-5 w-5 text-[#1d1d1f]" />
              </Glass>
              <h3 className="mb-3 text-2xl font-semibold tracking-[-0.02em] text-[#1d1d1f]">
                手动拼图与自动分叉兼得。
              </h3>
              <p className="text-[15px] leading-relaxed text-[#6e6e73]">
                你可以只用「摘录成卡」静默收集片段、手动拖拽连线、双击写下批注；也可以在任意卡片上点「分叉追问」，让知识树自然向外延伸。
              </p>
            </div>

            {/* Bento 4 */}
            <div className="relative overflow-hidden rounded-[30px] bg-[#f5f5f7] p-8 sm:p-10 md:col-span-7">
              <div className="pointer-events-none absolute -left-10 -bottom-12 h-48 w-48 rounded-full bg-[#e9e3ff]/75 blur-3xl" />
              <Glass variant="regular" className="mb-6 inline-flex h-11 w-11 items-center justify-center rounded-2xl">
                <Compass className="h-5 w-5 text-[#1d1d1f]" />
              </Glass>
              <h3 className="mb-3 text-2xl font-semibold tracking-[-0.02em] text-[#1d1d1f]">
                与 Obsidian 白板无缝衔接。
              </h3>
              <p className="max-w-lg text-[15px] leading-relaxed text-[#6e6e73]">
                支持一键导出开放标准的 <code className="rounded bg-black/[0.05] px-1.5 py-0.5 text-xs">.canvas</code>{' '}
                文件，拖入 Obsidian 即可原样保留所有卡片排版、引用原文与推导连线；采用独立 Shadow DOM
                封装，与你浏览器中已有的其他效率扩展安静共存。
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Minimalist 3-Step Apple Setup Section */}
      <section id="setup" className="mx-auto max-w-5xl px-6 py-28">
        <div className="mb-14 text-center">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#86868b]">
            Quick Start
          </p>
          <h2 className="text-3xl font-semibold tracking-[-0.03em] text-[#1d1d1f] sm:text-4xl">
            三步，装入浏览器。
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {[
            {
              num: '1',
              title: '下载并解压安装包',
              body: '点击本页下载按钮获取最新的 aifork-chrome.zip，解压至电脑任意固定文件夹。'
            },
            {
              num: '2',
              title: '开启开发者模式',
              body: '在 Chrome 地址栏打开 chrome://extensions（Edge 打开 edge://extensions），开启右上角「开发者模式」。'
            },
            {
              num: '3',
              title: '载入解压目录',
              body: '点击左上角「加载已解压的扩展程序」选中解压后的文件夹，刷新 ChatGPT 页面即可划词使用。'
            }
          ].map((step) => (
            <Glass key={step.num} variant="regular" className="rounded-[28px] p-8">
              <div className="mb-5 flex h-9 w-9 items-center justify-center rounded-full bg-[#1d1d1f] text-sm font-semibold text-white">
                {step.num}
              </div>
              <h3 className="mb-2.5 text-lg font-semibold tracking-tight text-[#1d1d1f]">
                {step.title}
              </h3>
              <p className="text-sm leading-relaxed text-[#6e6e73]">{step.body}</p>
            </Glass>
          ))}
        </div>
      </section>

      {/* Clean Apple Spec-Table Roadmap */}
      <section id="platforms" className="border-t border-black/[0.06] bg-white py-24">
        <div className="mx-auto max-w-3xl px-6">
          <div className="mb-10 text-center">
            <h2 className="text-2xl font-semibold tracking-[-0.025em] text-[#1d1d1f] sm:text-3xl">
              平台支持计划
            </h2>
            <p className="mt-2 text-sm text-[#6e6e73]">逐步覆盖主流网页端 AI 学习与科研环境</p>
          </div>

          <div className="divide-y divide-black/[0.06] rounded-[26px] border border-black/[0.06] bg-[#fbfbfd] px-6">
            {[
              { name: 'ChatGPT', domain: 'chatgpt.com', state: '现已可用', active: true },
              { name: 'Google Gemini', domain: 'gemini.google.com', state: '下一阶段', active: false },
              { name: 'Claude', domain: 'claude.ai', state: '规划中', active: false },
              { name: 'DeepSeek', domain: 'chat.deepseek.com', state: '规划中', active: false }
            ].map((row) => (
              <div key={row.name} className="flex items-center justify-between py-4 text-sm">
                <div>
                  <span className="font-semibold text-[#1d1d1f]">{row.name}</span>
                  <span className="ml-2.5 text-xs text-[#86868b]">{row.domain}</span>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${
                    row.active
                      ? 'bg-[#1d1d1f] text-white'
                      : 'bg-black/[0.05] text-[#86868b]'
                  }`}
                >
                  {row.state}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-black/[0.06] bg-[#f5f5f7] py-10 text-center text-xs text-[#86868b]">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 px-6 sm:flex-row">
          <span>AIFork · Open Source under MIT License</span>
          <div className="flex items-center gap-5">
            <button type="button" onClick={triggerDownload} className="hover:text-[#1d1d1f]">
              直接下载 .zip
            </button>
            <a href={REPO_URL} target="_blank" rel="noreferrer" className="hover:text-[#1d1d1f]">
              GitHub 仓库
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
