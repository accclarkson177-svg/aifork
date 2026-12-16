import React from 'react';
import ReactDOM from 'react-dom/client';
import { ExternalLink } from 'lucide-react';
import { PLATFORM_ROADMAP } from '../../adapters';
import './style.css';

const PopupApp: React.FC = () => {
  return (
    <div className="w-[310px] bg-[#f5f5f7] p-4 text-[#1d1d1f]">
      <div className="mb-3.5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <img
            src="/icon/48.png"
            alt="AIFork"
            className="h-8 w-8 rounded-[9px] border border-black/[0.08] shadow-sm"
          />
          <div>
            <h1 className="text-sm font-semibold tracking-tight text-[#1d1d1f]">AIFork</h1>
            <p className="text-[11px] text-[#6e6e73]">Margin for AI Chat · 整理对话思绪</p>
          </div>
        </div>
        <span className="rounded-full bg-black/[0.06] px-2.5 py-0.5 text-[10px] font-medium text-[#6e6e73]">
          v0.2.0
        </span>
      </div>

      <div className="mb-3.5 rounded-2xl border border-black/[0.06] bg-white p-3 text-xs leading-relaxed shadow-sm">
        <div className="mb-1.5 font-semibold text-[#1d1d1f]">使用方式</div>
        <ol className="list-inside list-decimal space-y-1 text-[11px] text-[#6e6e73]">
          <li>在 ChatGPT / Gemini / DeepSeek 回答中划选任意词句</li>
          <li>选择「摘录成卡」或「划线追问」开启右屏白板</li>
          <li>左键拖圆点连虚线，右键拖线自由捏出凹凸，支持导出 PNG/PDF/.canvas</li>
        </ol>
      </div>

      <div className="mb-3.5 rounded-2xl border border-black/[0.06] bg-white px-3 py-2 shadow-sm">
        <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#86868b]">
          平台进度
        </div>
        <div className="divide-y divide-black/[0.05]">
          {PLATFORM_ROADMAP.map((item) => (
            <div key={item.id} className="flex items-center justify-between py-1.5 text-xs">
              <span className="font-medium text-[#1d1d1f]">{item.name}</span>
              {item.status === 'active' ? (
                <span className="rounded-full bg-[#1d1d1f] px-2 py-0.5 text-[10px] font-medium text-white">
                  已支持
                </span>
              ) : (
                <span className="text-[11px] text-[#86868b]">规划中</span>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between px-1 text-[11px] text-[#6e6e73]">
        <div className="flex items-center gap-3">
          <a
            href="https://chatgpt.com"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 font-medium text-[#1d1d1f] hover:underline"
          >
            <span>ChatGPT</span>
            <ExternalLink className="h-3 w-3" />
          </a>
          <a
            href="https://gemini.google.com"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 font-medium text-[#1d1d1f] hover:underline"
          >
            <span>Gemini</span>
            <ExternalLink className="h-3 w-3" />
          </a>
          <a
            href="https://chat.deepseek.com"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 font-medium text-[#1d1d1f] hover:underline"
          >
            <span>DeepSeek</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
        <a
          href="https://github.com/accclarkson177-svg/aifork"
          target="_blank"
          rel="noreferrer"
          className="hover:text-[#1d1d1f]"
        >
          GitHub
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
