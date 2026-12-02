import React from 'react';
import ReactDOM from 'react-dom/client';
import { CheckCircle2, Clock, ExternalLink, GitBranch, Sparkles } from 'lucide-react';
import { PLATFORM_ROADMAP } from '../../adapters';
import './style.css';

const PopupApp: React.FC = () => {
  return (
    <div className="w-[320px] bg-slate-950 p-4 text-slate-100">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-500/30">
            <GitBranch className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-sm font-bold">AIFork</h1>
            <p className="text-[11px] text-slate-400">划线分支追问 & 可视化思维导图</p>
          </div>
        </div>
        <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
          v0.1.0
        </span>
      </div>

      <div className="mb-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs leading-relaxed text-slate-300">
        <div className="mb-1 flex items-center gap-1 font-semibold text-emerald-400">
          <Sparkles className="h-3.5 w-3.5" />
          <span>3 秒上手指南</span>
        </div>
        <ol className="list-inside list-decimal space-y-1 text-[11px] text-slate-400">
          <li>打开 ChatGPT 任意对话，用鼠标划选 AI 回答中的词句</li>
          <li>点击弹出的「划线追问」输入问题，自动复用当前原生模型</li>
          <li>在右侧面板随时切换「子对话流」与「全局思维导图」</li>
        </ol>
      </div>

      <div className="mb-3">
        <div className="mb-1.5 text-[11px] font-semibold text-slate-400">平台适配进度</div>
        <div className="space-y-1.5">
          {PLATFORM_ROADMAP.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between rounded-lg border border-slate-800/90 bg-slate-900/50 px-2.5 py-1.5 text-xs"
            >
              <span className="font-medium text-slate-200">{item.name}</span>
              {item.status === 'active' ? (
                <span className="flex items-center gap-1 text-[11px] text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  已支持
                </span>
              ) : (
                <span className="flex items-center gap-1 text-[11px] text-slate-500">
                  <Clock className="h-3 w-3" />
                  规划中
                </span>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-slate-800 pt-2.5 text-[11px]">
        <a
          href="https://chatgpt.com"
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1 font-medium text-emerald-400 hover:underline"
        >
          <span>前往 ChatGPT 体验</span>
          <ExternalLink className="h-3 w-3" />
        </a>
        <a
          href="https://github.com/accclarkson177-svg/aifork"
          target="_blank"
          rel="noreferrer"
          className="text-slate-400 hover:text-slate-200"
        >
          GitHub 仓库
        </a>
      </div>
    </div>
  );
};

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <PopupApp />
  </React.StrictMode>
);
