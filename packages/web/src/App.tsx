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
const DIRECT_ZIP_URL = `${import.meta.env.BASE_URL}downloads/aifork-chrome-v0.2.0.zip`;

export const App: React.FC = () => {
  const triggerDownload = () => {
    const a = document.createElement('a');
    a.href = DIRECT_ZIP_URL;
    a.download = 'aifork-v0.2.0-chrome.zip';
    a.click();
  };

  return (
    <div className="apple-ambient-stage min-h-screen text-[#1d1d1f]">
      {/* Crystal-White Apple Liquid Glass Top Navigation — Evenly Distributed */}
      <header className="sticky top-3 z-50 px-4">
        <Glass
          variant="regular"
          className="mx-auto flex max-w-[980px] items-center justify-between rounded-full px-5 py-2 shadow-[0_8px_28px_rgba(0,0,0,0.06)]"
        >
          <a href="#" className="flex items-center gap-2">
            <img
              src={`${import.meta.env.BASE_URL}icon.png`}
              alt="AIFork"
              className="h-7 w-7 rounded-[8px] border border-black/[0.06] shadow-sm"
            />
            <span className="text-[15px] font-semibold tracking-tight text-[#1d1d1f]">
              AIFork
            </span>
          </a>

          <a
            href="#studio"
            className="hidden text-[13.5px] font-medium text-[#1d1d1f] transition-colors hover:text-[#0066cc] md:inline-block"
          >
            实机体验
          </a>
          <a
            href="#cards"
            className="hidden text-[13.5px] font-medium text-[#1d1d1f] transition-colors hover:text-[#0066cc] md:inline-block"
          >
            四种卡片
          </a>
          <a
            href="#controls"
            className="hidden text-[13.5px] font-medium text-[#1d1d1f] transition-colors hover:text-[#0066cc] md:inline-block"
          >
            交互与导出
          </a>
          <a
            href="#setup"
            className="hidden text-[13.5px] font-medium text-[#1d1d1f] transition-colors hover:text-[#0066cc] md:inline-block"
          >
            安装指南
          </a>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="hidden text-[13.5px] font-medium text-[#1d1d1f] transition-colors hover:text-[#0066cc] sm:inline-block"
          >
            GitHub
          </a>

          <Button
            variant="filled"
            tint="#1d1d1f"
            size="sm"
            icon={<ArrowDownToLine className="h-3.5 w-3.5" />}
            onClick={triggerDownload}
          >
            下载 v0.2.0
          </Button>
        </Glass>
      </header>

      {/* Apple Keynote Hero — Compact Top Rhythm & Dignified Product Subhead */}
      <section className="mx-auto max-w-4xl px-6 pb-12 pt-8 text-center sm:pt-11">
        <p className="mb-2.5 text-[20px] font-semibold tracking-[-0.015em] text-[#424245] sm:text-[24px]">
          Margin for AI Chat
        </p>

        <h1 className="mx-auto mb-5 max-w-3xl text-[40px] font-semibold leading-[1.1] tracking-[-0.04em] text-[#1d1d1f] sm:text-[58px]">
          理清每一场 AI 对话的思绪。
        </h1>

        <p className="mx-auto mb-9 max-w-2xl text-[17px] font-normal leading-[1.65] tracking-[-0.01em] text-[#424245] sm:text-[19px]">
          长对话越聊越厚，核心结论却总在上下翻页中迷失。AIFork
          在原聊天页面旁展开一块并排思维白板——把关键回答
          <strong className="font-semibold text-[#1d1d1f]">摘录成卡</strong>、
          <strong className="font-semibold text-[#1d1d1f]">双击写下批注</strong>、
          <strong className="font-semibold text-[#1d1d1f]">拉线串起逻辑</strong>、
          <strong className="font-semibold text-[#1d1d1f]">原位引用追问</strong>
          ，并一键导出为高清{' '}
          <span className="font-semibold text-[#1d1d1f]">PNG / PDF / Obsidian 白板</span>。
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3.5">
          <Button
            variant="filled"
            tint="#1d1d1f"
            size="lg"
            icon={<ArrowDownToLine className="h-4 w-4" />}
            onClick={triggerDownload}
          >
            下载浏览器扩展 v0.2.0 (.zip)
          </Button>

          <Button
            variant="glass"
            size="lg"
            icon={<ArrowUpRight className="h-4 w-4 text-[#1d1d1f]" />}
            onClick={() => {
              document.getElementById('setup')?.scrollIntoView({ behavior: 'smooth' });
            }}
          >
            <span className="font-medium text-[#1d1d1f]">30 秒安装教程</span>
          </Button>
        </div>

        <p className="mt-4 text-xs font-medium text-[#515154]">
          100% 复用当前网页原生模型与上下文 · 无需 API Key · 现已支持 ChatGPT、Google Gemini 与 DeepSeek（Claude 即将推出）
        </p>
      </section>

      {/* Live Interactive Studio */}
      <section id="studio" className="px-4 pb-20 sm:px-6">
        <LiveDemo />
      </section>

      {/* Section 1: The Four Card Types — Seamless Stage + Generous Apple Pastel Washes */}
      <section id="cards" className="py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mb-12 max-w-2xl">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#0066cc]">
              Four Knowledge Cards
            </p>
            <h2 className="text-3xl font-semibold leading-tight tracking-[-0.03em] text-[#1d1d1f] sm:text-[42px]">
              四种卡片，装下思考的每个切面。
            </h2>
            <p className="mt-3 text-[15.5px] leading-relaxed text-[#424245]">
              全面支持 Markdown 富文本（标题、加粗、列表、代码块）与长链接自动换行点击跳转；点击旋转小三角（▶ → ▼）展开全文时下方卡片自动顺滑避让、零重叠不打架，并支持四色标签切换、多行批注与一键删除。
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Bookmark,
                iconColor: 'text-amber-800',
                badge: '摘录卡',
                badgeStyle: 'bg-white/75 text-amber-900 ring-1 ring-amber-700/15',
                surfaceClass: 'apple-card-amber border-amber-500/20',
                title: '左屏划词，静默成卡',
                desc: '在 AI 回答中划选任意关键句或公式点击「摘录成卡」，不打断阅读、不发送多余提问，直接生成纯净原文卡片，点击准星即可句子级精准滚回原文并高亮闪烁。'
              },
              {
                icon: GitBranchPlus,
                iconColor: 'text-[#1d1d1f]',
                badge: '追问卡',
                badgeStyle: 'bg-white/75 text-[#1d1d1f] ring-1 ring-black/10',
                surfaceClass: 'apple-card-slate border-slate-400/25',
                title: '原位引用，分叉追问',
                desc: '划选不懂的细节或在任意卡片底部点击「追问」，自动向当前对话发送带原文引用的自然提问，左侧原生模型的流式回答实时同步进新连出的追问子节点。'
              },
              {
                icon: MessageSquare,
                iconColor: 'text-[#0066cc]',
                badge: '对话轮次',
                badgeStyle: 'bg-white/75 text-[#005bb5] ring-1 ring-[#0071e3]/20',
                surfaceClass: 'apple-card-sky border-sky-400/25',
                title: '整场问答，一键上墙',
                desc: '点击白板顶栏「导入对话」，可将左侧整场历史问答按轮次批量转化为结构化卡片链，再按你自己的理解拆解重组。'
              },
              {
                icon: StickyNote,
                iconColor: 'text-indigo-700',
                badge: '便签',
                badgeStyle: 'bg-white/75 text-indigo-800 ring-1 ring-indigo-500/20',
                surfaceClass: 'apple-card-violet border-indigo-400/25',
                title: '个人批注与灵感便签',
                desc: '点击顶栏「+ 便签」随时新建空白思考卡，把跨轮次的对比总结、易错点口诀或推导心得直接钉在导图节点旁。'
              }
            ].map((card) => (
              <div
                key={card.badge}
                className={`relative flex flex-col justify-between overflow-hidden rounded-[28px] border p-7 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_12px_34px_rgba(15,23,42,0.04)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_18px_42px_rgba(15,23,42,0.07)] ${card.surfaceClass}`}
              >
                <div className="relative">
                  <div className="mb-6 flex items-center justify-between">
                    <Glass
                      variant="regular"
                      className="inline-flex h-10 w-10 items-center justify-center rounded-2xl shadow-sm"
                    >
                      <card.icon className={`h-4 w-4 ${card.iconColor}`} />
                    </Glass>
                    <span
                      className={`rounded-full px-3 py-0.5 text-[11px] font-semibold backdrop-blur-md ${card.badgeStyle}`}
                    >
                      {card.badge}
                    </span>
                  </div>
                  <h3 className="mb-2.5 text-lg font-semibold tracking-tight text-[#1d1d1f]">
                    {card.title}
                  </h3>
                  <p className="text-[13.5px] leading-[1.68] text-[#3a3a3c]">{card.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 2: Apple Bento Grid — Floating Translucent Porcelain Cards on Continuous Stage */}
      <section id="controls" className="py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mb-12 max-w-2xl">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#0066cc]">
              Crafted Interactions
            </p>
            <h2 className="text-3xl font-semibold leading-tight tracking-[-0.03em] text-[#1d1d1f] sm:text-[42px]">
              每一个手势与按键，都各司其职。
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
            {/* Mouse & Wire Mechanics */}
            <div className="relative overflow-hidden rounded-[30px] border border-black/[0.06] bg-white/90 p-8 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_12px_34px_rgba(15,23,42,0.04)] backdrop-blur-xl sm:p-9 md:col-span-7">
              <div className="pointer-events-none absolute -right-10 -top-10 h-56 w-56 rounded-full bg-sky-200/45 blur-3xl" />
              <div className="relative">
                <Glass
                  variant="regular"
                  className="mb-5 inline-flex h-11 w-11 items-center justify-center rounded-2xl shadow-sm"
                >
                  <MousePointer className="h-5 w-5 text-[#1d1d1f]" />
                </Glass>
                <h3 className="mb-4 text-2xl font-semibold tracking-[-0.02em] text-[#1d1d1f]">
                  清晰的鼠标左右键与连线逻辑
                </h3>
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div className="rounded-2xl border border-black/[0.05] bg-[#f5f5f7] p-4">
                    <div className="mb-1.5 text-[13px] font-semibold text-[#1d1d1f]">
                      鼠标左键：锁定圆点连线 · 删线 · 拖卡与平移
                    </div>
                    <p className="text-[12.5px] leading-[1.65] text-[#424245]">
                      按住左键拖卡片上下左右圆点，<strong className="font-semibold text-[#1d1d1f]">100% 锁定你选中的圆点方向</strong>拉出自定义虚线（绝不自动改点）；左键单击任意连线浮现红色{' '}
                      <code className="rounded bg-white px-1 py-0.5 font-semibold text-[#1d1d1f]">
                        ×
                      </code>{' '}
                      删除与{' '}
                      <code className="rounded bg-white px-1 py-0.5 font-semibold text-[#1d1d1f]">
                        ↺
                      </code>{' '}
                      重置形状；左键拖卡片自动防重叠避让，左键拖空白网格丝滑平移画布（配合滚轮无级缩放）。
                    </p>
                  </div>
                  <div className="rounded-2xl border border-black/[0.05] bg-[#f5f5f7] p-4">
                    <div className="mb-1.5 text-[13px] font-semibold text-[#1d1d1f]">
                      鼠标右键：按住连线自由拉伸多处平滑凹凸
                    </div>
                    <p className="text-[12.5px] leading-[1.65] text-[#424245]">
                      在算法默认算出最优避障路径的基础上，对准任意实线或虚线<strong className="font-semibold text-[#1d1d1f]">按住鼠标右键拖动</strong>，连线即跟随光标实时凹凸塑形，一条线支持捏出多个平滑波峰波谷；拉伸定型后<strong className="font-semibold text-[#1d1d1f]">依然保持对所有卡片与其他连线的动态避障</strong>。
                    </p>
                  </div>
                  <div className="rounded-2xl border border-black/[0.05] bg-[#f5f5f7] p-4 sm:col-span-2">
                    <div className="mb-2 text-[13px] font-semibold text-[#1d1d1f]">
                      实线箭头 vs 虚线箭头：一眼区分「原对话脉络」与「自定义连线」
                    </div>
                    <div className="grid gap-2.5 text-[12.5px] leading-[1.6] text-[#424245] sm:grid-cols-2">
                      <div className="flex items-start gap-2 rounded-xl bg-white/85 px-3 py-2">
                        <svg width="28" height="12" viewBox="0 0 28 12" className="mt-1 shrink-0">
                          <line x1="1" y1="6" x2="21" y2="6" stroke="#1d1d1f" strokeWidth="2" />
                          <path d="M 19 2.2 L 26.5 6 L 19 9.8 z" fill="#1d1d1f" />
                        </svg>
                        <span>
                          <strong className="font-semibold text-[#1d1d1f]">实线箭头</strong>
                          ：「导入对话」自动串联的原生问答先后脉络，以及「划线追问 / 卡片追问」生成的父子推导分支。
                        </span>
                      </div>
                      <div className="flex items-start gap-2 rounded-xl bg-white/85 px-3 py-2">
                        <svg width="28" height="12" viewBox="0 0 28 12" className="mt-1 shrink-0">
                          <line
                            x1="1"
                            y1="6"
                            x2="21"
                            y2="6"
                            stroke="#515154"
                            strokeWidth="2"
                            strokeDasharray="4 3"
                          />
                          <path d="M 19 2.2 L 26.5 6 L 19 9.8 z" fill="#515154" />
                        </svg>
                        <span>
                          <strong className="font-semibold text-[#1d1d1f]">虚线箭头</strong>
                          ：你按自己的思考逻辑，用鼠标左键拖动卡片四周圆点手动建立的跨卡片自定义关联。
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Annotation & Card Editing */}
            <div className="relative overflow-hidden rounded-[30px] border border-black/[0.06] bg-white/90 p-8 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_12px_34px_rgba(15,23,42,0.04)] backdrop-blur-xl sm:p-9 md:col-span-5">
              <div className="pointer-events-none absolute -right-8 -top-8 h-52 w-52 rounded-full bg-amber-200/45 blur-3xl" />
              <div className="relative">
                <Glass
                  variant="regular"
                  className="mb-5 inline-flex h-11 w-11 items-center justify-center rounded-2xl shadow-sm"
                >
                  <PencilLine className="h-5 w-5 text-[#1d1d1f]" />
                </Glass>
                <h3 className="mb-3.5 text-2xl font-semibold tracking-[-0.02em] text-[#1d1d1f]">
                  富文本超链接、零重叠与批注
                </h3>
                <ul className="space-y-3 text-[13.5px] leading-[1.68] text-[#424245]">
                  <li className="flex items-start gap-2.5">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1d1d1f]" />
                    <span>
                      <strong className="font-semibold text-[#1d1d1f]">
                        旋转小三角展开 & 卡片零重叠
                      </strong>
                      ：支持富文本与长网址自动换行点击打开；点小三角{' '}
                      <code className="rounded bg-[#f5f5f7] px-1 py-0.5 text-xs font-medium text-[#1d1d1f]">
                        ▶
                      </code>{' '}
                      展开全文时自动瀑布式推开下方卡片，绝不重叠打架。
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1d1d1f]" />
                    <span>
                      <strong className="font-semibold text-[#1d1d1f]">
                        双击卡片或点铅笔写批注
                      </strong>
                      ：原地编辑小标题、富文本与链接（{' '}
                      <code className="rounded bg-[#f5f5f7] px-1.5 py-0.5 text-xs font-medium text-[#1d1d1f]">
                        Ctrl+Enter
                      </code>{' '}
                      保存）。
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <LocateFixed className="mt-0.5 h-4 w-4 shrink-0 text-[#0071e3]" />
                    <span>
                      <strong className="font-semibold text-[#1d1d1f]">
                        句子级原文回跳 & 二维智能排版
                      </strong>
                      ：点准星精准滚回左屏原句闪烁；点「自动排版」按所选上下左右圆点方向二维对齐。
                    </span>
                  </li>
                </ul>
              </div>
            </div>

            {/* Multi-Board Auto-Save & Persistence Policy */}
            <div className="relative overflow-hidden rounded-[30px] border border-black/[0.06] bg-white/90 p-8 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_12px_34px_rgba(15,23,42,0.04)] backdrop-blur-xl sm:p-9 md:col-span-5">
              <div className="pointer-events-none absolute -left-8 -top-8 h-52 w-52 rounded-full bg-indigo-200/45 blur-3xl" />
              <div className="relative">
                <Glass
                  variant="regular"
                  className="mb-5 inline-flex h-11 w-11 items-center justify-center rounded-2xl shadow-sm"
                >
                  <FolderKanban className="h-5 w-5 text-[#1d1d1f]" />
                </Glass>
                <h3 className="mb-3 text-2xl font-semibold tracking-[-0.02em] text-[#1d1d1f]">
                  自动实时保存 & 跨平台独立画布
                </h3>
                <p className="text-[13.5px] leading-[1.68] text-[#424245]">
                  每次制卡、连线或写批注均<strong className="font-semibold text-[#1d1d1f]">默认实时自动保存</strong>（扩展独立库{' '}
                  <code className="rounded bg-[#f5f5f7] px-1 py-0.5 text-xs font-medium text-[#1d1d1f]">
                    chrome.storage.local
                  </code>{' '}
                  + 本地双写）：切换历史对话自动恢复原白板，新开对话则自动分配干净的新画布；亦可新建<strong className="font-semibold text-[#1d1d1f]">跨对话主题画布</strong>，把 ChatGPT、Gemini 与 DeepSeek 的卡片汇总同屏。卸载扩展会清空浏览器扩展库，重要成果建议随时导出{' '}
                  <code className="rounded bg-[#f5f5f7] px-1 py-0.5 text-xs font-medium text-[#1d1d1f]">
                    .canvas
                  </code>{' '}
                  归档。
                </p>
              </div>
            </div>

            {/* PNG / PDF / .canvas Export */}
            <div className="relative overflow-hidden rounded-[30px] border border-black/[0.06] bg-white/90 p-8 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_12px_34px_rgba(15,23,42,0.04)] backdrop-blur-xl sm:p-9 md:col-span-7">
              <div className="pointer-events-none absolute -right-8 -bottom-8 h-56 w-56 rounded-full bg-sky-200/45 blur-3xl" />
              <div className="relative">
                <div className="mb-5 flex items-center gap-2.5">
                  <Glass
                    variant="regular"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-2xl shadow-sm"
                  >
                    <FileImage className="h-5 w-5 text-[#0071e3]" />
                  </Glass>
                  <Glass
                    variant="regular"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-2xl shadow-sm"
                  >
                    <FileText className="h-5 w-5 text-[#1d1d1f]" />
                  </Glass>
                </div>
                <h3 className="mb-3 text-2xl font-semibold tracking-[-0.02em] text-[#1d1d1f]">
                  一键导出全画布高清 PNG、单页 PDF 与 Obsidian .canvas
                </h3>
                <p className="text-[14px] leading-[1.7] text-[#424245]">
                  画布右上角内置三合一导出胶囊：采用 2.5× 高分率离屏矢量渲染引擎，不受当前窗口可视区域限制，一次性完整导出整张高清{' '}
                  <strong className="font-semibold text-[#1d1d1f]">PNG 图片</strong>
                  或长宽自适应的
                  <strong className="font-semibold text-[#1d1d1f]">单页 PDF 文档</strong>
                  （方便插入平板笔记或打印复习）；同时支持双向保存与打开标准{' '}
                  <code className="rounded bg-[#f5f5f7] px-1.5 py-0.5 text-xs font-medium text-[#1d1d1f]">
                    .canvas
                  </code>{' '}
                  文件，与 Obsidian 白板无缝接力。
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Setup Guide — Seamless Continuation */}
      <section id="setup" className="py-20">
        <div className="mx-auto max-w-5xl px-6">
          <div className="mb-12 text-center">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#0066cc]">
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
                body: '点击本页按钮下载 aifork-v0.2.0-chrome.zip，将其解压到电脑任意固定目录。'
              },
              {
                num: '2',
                title: '开启扩展开发者模式',
                body: '在 Chrome 打开 chrome://extensions（Edge 打开 edge://extensions），开启右上角「开发者模式」。'
              },
              {
                num: '3',
                title: '加载解压文件夹',
                body: '点击左上角「加载已解压的扩展程序」选择解压目录，刷新 ChatGPT、Gemini 或 DeepSeek 即可看到右下角「AIFork 白板」。'
              }
            ].map((step) => (
              <div
                key={step.num}
                className="rounded-[28px] border border-black/[0.06] bg-white/90 p-8 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_12px_32px_rgba(15,23,42,0.035)] backdrop-blur-xl"
              >
                <div className="mb-5 flex h-9 w-9 items-center justify-center rounded-full bg-[#1d1d1f] text-sm font-semibold text-white">
                  {step.num}
                </div>
                <h3 className="mb-2.5 text-lg font-semibold tracking-tight text-[#1d1d1f]">
                  {step.title}
                </h3>
                <p className="text-sm leading-relaxed text-[#424245]">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Roadmap */}
      <section className="pb-24 pt-12">
        <div className="mx-auto max-w-3xl px-6">
          <div className="mb-8 text-center">
            <h2 className="text-2xl font-semibold tracking-[-0.025em] text-[#1d1d1f]">
              多平台支持路线图
            </h2>
            <p className="mt-1.5 text-xs font-medium text-[#515154]">
              基于统一 SiteAdapter 架构，逐步覆盖四大主流 AI 对话平台
            </p>
          </div>

          <div className="divide-y divide-black/[0.06] rounded-[28px] border border-black/[0.06] bg-white/90 px-6 shadow-[0_12px_34px_rgba(15,23,42,0.04)] backdrop-blur-xl">
            {[
              { name: 'ChatGPT', domain: 'chatgpt.com', state: 'v0.2.0 已验证支持', active: true },
              {
                name: 'Google Gemini',
                domain: 'gemini.google.com',
                state: 'v0.2.0 已验证支持',
                active: true
              },
              {
                name: 'DeepSeek',
                domain: 'chat.deepseek.com',
                state: 'v0.2.0 已验证支持',
                active: true
              },
              { name: 'Claude', domain: 'claude.ai', state: '即将推出', active: false }
            ].map((row) => (
              <div key={row.name} className="flex items-center justify-between py-4 text-sm">
                <div>
                  <span className="font-semibold text-[#1d1d1f]">{row.name}</span>
                  <span className="ml-2.5 text-xs text-[#515154]">{row.domain}</span>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${
                    row.active ? 'bg-[#1d1d1f] text-white' : 'bg-[#f5f5f7] text-[#515154]'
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
      <footer className="border-t border-black/[0.06] bg-white/70 py-9 text-center text-xs text-[#515154] backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 px-6 sm:flex-row">
          <span className="font-medium">AIFork · Margin for AI Chat · MIT License</span>
          <div className="flex items-center gap-5 font-medium">
            <button type="button" onClick={triggerDownload} className="hover:text-[#1d1d1f]">
              下载 v0.2.0 (.zip)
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
