import React from 'react';
import { Button, Glass } from 'glisse';
import {
  ArrowDownToLine,
  ArrowUpRight,
  Bookmark,
  FileImage,
  FileText,
  FolderKanban,
  GitBranchPlus,
  LocateFixed,
  MessageSquare,
  MousePointer,
  PencilLine,
  StickyNote
} from 'lucide-react';
import { LiveDemo } from './components/LiveDemo';

const REPO_URL = 'https://github.com/accclarkson177-svg/aifork';
const DIRECT_ZIP_URL = `${import.meta.env.BASE_URL}downloads/aifork-chrome-v0.1.0.zip`;

export const App: React.FC = () => {
  const triggerDownload = () => {
    const a = document.createElement('a');
    a.href = DIRECT_ZIP_URL;
    a.download = 'aifork-v0.1.0-chrome.zip';
    a.click();
  };

  return (
    <div className="apple-ambient-stage min-h-screen text-[#1d1d1f]">
      {/* Floating Glisse Liquid Glass Top Navigation */}
      <div className="sticky top-4 z-50 px-4">
        <Glass
          variant="regular"
          className="mx-auto flex max-w-5xl items-center justify-between rounded-full px-4 py-2 shadow-[0_8px_30px_rgba(0,0,0,0.06)]"
        >
          <a href="#" className="flex items-center gap-2.5 pl-1">
            <img
              src={`${import.meta.env.BASE_URL}icon.png`}
              alt="AIFork"
              className="h-7 w-7 rounded-[8px] shadow-sm"
            />
            <div className="flex items-baseline gap-2">
              <span className="text-[15px] font-semibold tracking-tight text-[#1d1d1f]">
                AIFork
              </span>
              <span className="hidden text-xs font-medium text-[#86868b] sm:inline">
                Margin for AI Chat
              </span>
            </div>
          </a>

          <nav className="hidden items-center gap-7 text-[13px] font-medium text-[#6e6e73] md:flex">
            <a href="#studio" className="transition hover:text-[#1d1d1f]">
              实机体验
            </a>
            <a href="#cards" className="transition hover:text-[#1d1d1f]">
              四种卡片
            </a>
            <a href="#controls" className="transition hover:text-[#1d1d1f]">
              交互与导出
            </a>
            <a href="#setup" className="transition hover:text-[#1d1d1f]">
              安装指南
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
              下载 v0.1.0
            </Button>
          </div>
        </Glass>
      </div>

      {/* Apple Keynote Hero — Clear Positioning & Subtitle */}
      <section className="mx-auto max-w-4xl px-6 pb-14 pt-16 text-center sm:pt-24">
        <div className="mb-5 inline-flex items-center">
          <Glass variant="regular" className="rounded-full px-4 py-1.5">
            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[#1d1d1f]">
              Margin for AI Chat
            </span>
          </Glass>
        </div>

        <h1 className="mx-auto mb-6 max-w-3xl text-[40px] font-semibold leading-[1.1] tracking-[-0.04em] text-[#1d1d1f] sm:text-[62px]">
          理清每一场 AI 对话的思绪。
        </h1>

        <p className="mx-auto mb-9 max-w-2xl text-[17px] font-normal leading-[1.65] tracking-[-0.01em] text-[#6e6e73] sm:text-[19px]">
          长对话越聊越厚，核心结论却总在上下翻页中迷失。AIFork
          在原聊天页面旁展开一块并排思维白板——把关键回答<strong>摘录成卡</strong>、<strong>双击写下批注</strong>、<strong>拉线串起逻辑</strong>、<strong>原位引用追问</strong>，并一键导出为高清{' '}
          <span className="text-[#1d1d1f]">PNG / PDF / Obsidian 白板</span>。
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3.5">
          <Button
            variant="filled"
            tint="#1d1d1f"
            size="lg"
            icon={<ArrowDownToLine className="h-4 w-4" />}
            onClick={triggerDownload}
          >
            下载浏览器扩展 v0.1.0 (.zip)
          </Button>

          <Button
            variant="glass"
            size="lg"
            icon={<ArrowUpRight className="h-4 w-4" />}
            onClick={() => {
              document.getElementById('setup')?.scrollIntoView({ behavior: 'smooth' });
            }}
          >
            30 秒安装教程
          </Button>
        </div>

        <p className="mt-4 text-xs text-[#86868b]">
          100% 复用当前网页原生模型与上下文 · 无需 API Key · 现已支持 ChatGPT（Gemini / DeepSeek / Claude 即将推出）
        </p>
      </section>

      {/* Live Interactive Studio */}
      <section id="studio" className="px-4 pb-28 sm:px-6">
        <LiveDemo />
      </section>

      {/* Section 1: The Four Card Types */}
      <section id="cards" className="bg-white py-24">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mb-14 max-w-2xl">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.15em] text-[#86868b]">
              Four Knowledge Cards
            </p>
            <h2 className="text-3xl font-semibold leading-tight tracking-[-0.03em] text-[#1d1d1f] sm:text-[42px]">
              四种卡片，装下思考的每个切面。
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-[#6e6e73]">
              每张卡片均支持四色视觉标签切换（墨黑 / 晴空蓝 / 琥珀黄 / 靛青紫）、小标题归纳、多行批注编辑、全文展开与一键删除。
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Bookmark,
                badge: '摘录卡',
                badgeStyle: 'bg-amber-500/15 text-amber-700',
                title: '左屏划词，静默成卡',
                desc: '在 AI 回答中划选任意关键句或公式点击「摘录成卡」，不打断阅读、不发送多余提问，直接生成纯净原文卡片，点击准星即可句子级精准滚回原文并高亮闪烁。'
              },
              {
                icon: GitBranchPlus,
                badge: '追问卡',
                badgeStyle: 'bg-black/[0.06] text-[#1d1d1f]',
                title: '原位引用，分叉追问',
                desc: '划选不懂的细节或在任意卡片底部点击「追问」，自动向当前对话发送带原文引用的自然提问，左侧原生模型的流式回答实时同步进新连出的追问子节点。'
              },
              {
                icon: MessageSquare,
                badge: '对话轮次',
                badgeStyle: 'bg-[#0071e3]/10 text-[#0071e3]',
                title: '整场问答，一键上墙',
                desc: '点击白板顶栏「导入对话」，可将左侧整场历史问答按轮次批量转化为结构化卡片链，再按你自己的理解拆解重组。'
              },
              {
                icon: StickyNote,
                badge: '便签',
                badgeStyle: 'bg-indigo-500/10 text-indigo-700',
                title: '个人批注与灵感便签',
                desc: '点击顶栏「+ 便签」随时新建空白思考卡，把跨轮次的对比总结、易错点口诀或推导心得直接钉在导图节点旁。'
              }
            ].map((card) => (
              <div
                key={card.badge}
                className="flex flex-col justify-between rounded-[28px] border border-black/[0.06] bg-[#f5f5f7] p-7"
              >
                <div>
                  <div className="mb-5 flex items-center justify-between">
                    <Glass
                      variant="regular"
                      className="inline-flex h-10 w-10 items-center justify-center rounded-2xl"
                    >
                      <card.icon className="h-4 w-4 text-[#1d1d1f]" />
                    </Glass>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${card.badgeStyle}`}
                    >
                      {card.badge}
                    </span>
                  </div>
                  <h3 className="mb-2.5 text-lg font-semibold tracking-tight text-[#1d1d1f]">
                    {card.title}
                  </h3>
                  <p className="text-[13.5px] leading-relaxed text-[#6e6e73]">{card.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 2: Direct Manipulation, Mouse Controls & Multi-format Export */}
      <section id="controls" className="mx-auto max-w-6xl px-6 py-24">
        <div className="mb-14 max-w-2xl">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.15em] text-[#86868b]">
            Crafted Interactions
          </p>
          <h2 className="text-3xl font-semibold leading-tight tracking-[-0.03em] text-[#1d1d1f] sm:text-[42px]">
            每一个手势与按键，都各司其职。
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
          {/* Mouse & Wire Mechanics */}
          <Glass variant="regular" className="rounded-[30px] p-8 sm:p-9 md:col-span-7">
            <div className="mb-5 inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-black/[0.05]">
              <MousePointer className="h-5 w-5 text-[#1d1d1f]" />
            </div>
            <h3 className="mb-4 text-2xl font-semibold tracking-[-0.02em] text-[#1d1d1f]">
              清晰的鼠标左右键与连线逻辑
            </h3>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="rounded-2xl bg-white/80 p-4">
                <div className="mb-1 text-xs font-semibold text-[#1d1d1f]">
                  左键拖卡片四周圆点 → 磁吸连线
                </div>
                <p className="text-xs leading-relaxed text-[#6e6e73]">
                  每张卡片上下左右均设连接圆点，按住左键拉出贝塞尔箭头，靠近目标卡片自动磁吸连接；单击任意连线即浮现红色{' '}
                  <code>×</code> 按钮（或按 <code>Delete</code>）秒删重连。
                </p>
              </div>
              <div className="rounded-2xl bg-white/80 p-4">
                <div className="mb-1 text-xs font-semibold text-[#1d1d1f]">
                  右键按住拖拽 + 滚轮 → 视野导航
                </div>
                <p className="text-xs leading-relaxed text-[#6e6e73]">
                  在画布任意位置按住<strong>鼠标右键拖动</strong>（或左键拖空白网格）丝滑平移视角；滚动<strong>鼠标滚轮</strong>以光标为中心无级缩放，亦可拖动分屏中线自由调节左右屏宽比。
                </p>
              </div>
            </div>
          </Glass>

          {/* Annotation & Card Editing */}
          <Glass variant="regular" className="rounded-[30px] p-8 sm:p-9 md:col-span-5">
            <div className="mb-5 inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-black/[0.05]">
              <PencilLine className="h-5 w-5 text-[#1d1d1f]" />
            </div>
            <h3 className="mb-3 text-2xl font-semibold tracking-[-0.02em] text-[#1d1d1f]">
              双击批注、定位与增删
            </h3>
            <ul className="space-y-2.5 text-[13.5px] leading-relaxed text-[#6e6e73]">
              <li className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1d1d1f]" />
                <span>
                  <strong>双击卡片或点铅笔图标</strong>：原地编辑小标题、摘录文字与个人批注（支持{' '}
                  <code>Ctrl+Enter</code> 保存）。
                </span>
              </li>
              <li className="flex items-start gap-2">
                <LocateFixed className="mt-0.5 h-4 w-4 shrink-0 text-[#0071e3]" />
                <span>
                  <strong>句子级原文回跳</strong>：点击准星按钮，左屏精准滚回原句正中央并闪烁提示。
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1d1d1f]" />
                <span>
                  <strong>一键删卡与自动排版</strong>：删除卡片自动清理关联连线；卡片摆乱时点「自动排版」瞬间对齐成树。
                </span>
              </li>
            </ul>
          </Glass>

          {/* Multi-Board Storage */}
          <Glass variant="regular" className="rounded-[30px] p-8 sm:p-9 md:col-span-5">
            <div className="mb-5 inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-black/[0.05]">
              <FolderKanban className="h-5 w-5 text-[#1d1d1f]" />
            </div>
            <h3 className="mb-3 text-2xl font-semibold tracking-[-0.02em] text-[#1d1d1f]">
              对话专属画布 & 跨对话独立画布
            </h3>
            <p className="text-[13.5px] leading-relaxed text-[#6e6e73]">
              所有画布独立保存在本机浏览器扩展存储中（清理网页缓存亦不丢失）。默认「一对话一画布」自动跟随，也可在左上角新建<strong>本地跨对话主题画布</strong>，把多场不同聊天的精华卡片汇总到同一张总图。
            </p>
          </Glass>

          {/* PNG / PDF / .canvas Export */}
          <Glass variant="regular" className="rounded-[30px] p-8 sm:p-9 md:col-span-7">
            <div className="mb-5 flex items-center gap-2">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-black/[0.05]">
                <FileImage className="h-5 w-5 text-[#0071e3]" />
              </div>
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-black/[0.05]">
                <FileText className="h-5 w-5 text-[#1d1d1f]" />
              </div>
            </div>
            <h3 className="mb-3 text-2xl font-semibold tracking-[-0.02em] text-[#1d1d1f]">
              一键导出全画布高清 PNG、单页 PDF 与 Obsidian .canvas
            </h3>
            <p className="text-[14px] leading-relaxed text-[#6e6e73]">
              画布右上角内置三合一导出胶囊：采用 2.5× 高分率离屏矢量渲染引擎，不受当前窗口可视区域限制，一次性完整导出整张高清{' '}
              <strong>PNG 图片</strong>或长宽自适应的<strong>单页 PDF 文档</strong>（方便插入平板笔记或打印复习）；同时支持双向保存与打开标准{' '}
              <code>.canvas</code> 文件，与 Obsidian 白板无缝接力。
            </p>
          </Glass>
        </div>
      </section>

      {/* Setup Guide */}
      <section id="setup" className="bg-white py-24">
        <div className="mx-auto max-w-5xl px-6">
          <div className="mb-14 text-center">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.15em] text-[#86868b]">
              Installation
            </p>
            <h2 className="text-3xl font-semibold tracking-[-0.03em] text-[#1d1d1f] sm:text-4xl">
              三步装入浏览器，即刻开始整理。
            </h2>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {[
              {
                num: '1',
                title: '下载并解压 .zip',
                body: '点击本页按钮下载 aifork-v0.1.0-chrome.zip，将其解压到电脑任意固定目录。'
              },
              {
                num: '2',
                title: '开启扩展开发者模式',
                body: '在 Chrome 打开 chrome://extensions（Edge 打开 edge://extensions），开启右上角「开发者模式」。'
              },
              {
                num: '3',
                title: '加载解压文件夹',
                body: '点击左上角「加载已解压的扩展程序」选择解压目录，刷新 ChatGPT 即可看到右下角「AIFork 白板」。'
              }
            ].map((step) => (
              <div
                key={step.num}
                className="rounded-[28px] border border-black/[0.06] bg-[#f5f5f7] p-8"
              >
                <div className="mb-5 flex h-9 w-9 items-center justify-center rounded-full bg-[#1d1d1f] text-sm font-semibold text-white">
                  {step.num}
                </div>
                <h3 className="mb-2.5 text-lg font-semibold tracking-tight text-[#1d1d1f]">
                  {step.title}
                </h3>
                <p className="text-sm leading-relaxed text-[#6e6e73]">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Roadmap */}
      <section className="border-t border-black/[0.06] bg-[#f5f5f7] py-20">
        <div className="mx-auto max-w-3xl px-6">
          <div className="mb-8 text-center">
            <h2 className="text-2xl font-semibold tracking-[-0.025em] text-[#1d1d1f]">
              多平台支持路线图
            </h2>
            <p className="mt-1.5 text-xs text-[#6e6e73]">
              基于统一 SiteAdapter 架构，逐步覆盖四大主流 AI 对话平台
            </p>
          </div>

          <div className="divide-y divide-black/[0.06] rounded-[26px] border border-black/[0.06] bg-white px-6 shadow-sm">
            {[
              { name: 'ChatGPT', domain: 'chatgpt.com', state: 'v0.1.0 现已发布', active: true },
              { name: 'Google Gemini', domain: 'gemini.google.com', state: '即将推出', active: false },
              { name: 'DeepSeek', domain: 'chat.deepseek.com', state: '规划中', active: false },
              { name: 'Claude', domain: 'claude.ai', state: '规划中', active: false }
            ].map((row) => (
              <div key={row.name} className="flex items-center justify-between py-4 text-sm">
                <div>
                  <span className="font-semibold text-[#1d1d1f]">{row.name}</span>
                  <span className="ml-2.5 text-xs text-[#86868b]">{row.domain}</span>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${
                    row.active ? 'bg-[#1d1d1f] text-white' : 'bg-black/[0.05] text-[#86868b]'
                  }`}
                >
                  {row.state}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-black/[0.06] bg-white py-9 text-center text-xs text-[#86868b]">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 px-6 sm:flex-row">
          <span>AIFork · Margin for AI Chat · MIT License</span>
          <div className="flex items-center gap-5">
            <button type="button" onClick={triggerDownload} className="hover:text-[#1d1d1f]">
              下载 v0.1.0 (.zip)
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
