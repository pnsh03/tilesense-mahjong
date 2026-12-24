import React, { useState, useEffect, useCallback } from 'react';
import {
  Flame,
  Layers,
  Calculator,
  Microscope,
  Sparkles,
  Settings,
  Eye,
  ShieldCheck,
  HelpCircle,
  MessageSquarePlus,
} from 'lucide-react';
import WwydView from './components/WwydView.jsx';
import ChinitsuView from './components/ChinitsuView.jsx';
import CnScoreCalcView from './components/CnScoreCalcView.jsx';
import SandboxView from './components/SandboxView.jsx';
import EarlyBirdModal from './components/EarlyBirdModal.jsx';
import SettingsModal from './components/SettingsModal.jsx';
import FeedbackModal from './components/FeedbackModal.jsx';
import { WelcomeIntroBanner, GlossaryModal } from './components/HelpGuide.jsx';

// Note: Riichi (overseas) engine & views remain safely in codebase, hidden from UI for domestic beta.
const RULE_PACKS = [
  { id: 'sichuan', zh: '四川麻将 · 血战到底' },
  { id: 'guangdong', zh: '广东麻将 · 鸡平胡/买马' },
];

export default function App() {
  const [rulePack, setRulePack] = useState(() => {
    try {
      const saved = localStorage.getItem('ts_rule_pack');
      return saved === 'guangdong' ? 'guangdong' : 'sichuan';
    } catch {
      return 'sichuan';
    }
  });
  const [tab, setTab] = useState('score');
  const lang = 'zh';
  const [showCodes, setShowCodes] = useState(true);
  const [showIntro, setShowIntro] = useState(() => {
    try {
      return localStorage.getItem('ts_hide_intro') !== '1';
    } catch {
      return true;
    }
  });
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [waitlistOpen, setWaitlistOpen] = useState(false);
  const [waitlistSource, setWaitlistSource] = useState('header');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const [apiConfig, setApiConfig] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('ts_api_config') || '{}');
    } catch {
      return {};
    }
  });

  const [aiUsesLeft, setAiUsesLeft] = useState(() => {
    try {
      const saved = localStorage.getItem('ts_ai_uses_left');
      return saved === null ? 3 : Math.max(0, Number(saved));
    } catch {
      return 3;
    }
  });

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3800);
    return () => clearTimeout(t);
  }, [toast]);

  function handleRuleChange(nextRule) {
    setRulePack(nextRule);
    try {
      localStorage.setItem('ts_rule_pack', nextRule);
    } catch {
      // ignore
    }
  }

  function handleDismissIntro() {
    setShowIntro(false);
    try {
      localStorage.setItem('ts_hide_intro', '1');
    } catch {
      // ignore
    }
  }

  function handleShowIntroAgain() {
    setShowIntro(true);
    try {
      localStorage.removeItem('ts_hide_intro');
    } catch {
      // ignore
    }
  }

  function handleConsumeAiUse() {
    setAiUsesLeft((prev) => {
      const next = Math.max(0, prev - 1);
      try {
        localStorage.setItem('ts_ai_uses_left', String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  function handleSaveApiConfig(cfg) {
    setApiConfig(cfg);
    try {
      localStorage.setItem('ts_api_config', JSON.stringify(cfg));
    } catch {
      // ignore
    }
    showToast('AI 接口配置已保存', 'success');
  }

  function openWaitlist(source) {
    setWaitlistSource(source);
    setWaitlistOpen(true);
  }

  const tabs = [
    {
      id: 'score',
      icon: Calculator,
      zh: rulePack === 'sichuan' ? '川麻算番算倍' : '广麻算番+买马',
    },
    {
      id: 'wwyd',
      icon: Flame,
      zh: rulePack === 'sichuan' ? '血战实战刷题' : '广麻实战刷题',
    },
    {
      id: 'chinitsu',
      icon: Layers,
      zh: '清一色多面听',
    },
    {
      id: 'sandbox',
      icon: Microscope,
      zh: rulePack === 'sichuan' ? '定缺+自由牌效' : '自由手牌分析',
    },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header (sticky on desktop, normal flow on mobile so 375px phones keep full screen space) */}
      <header className="sm:sticky sm:top-0 z-30 bg-[#0b3328]/95 backdrop-blur border-b border-[#195443] text-[#f6f3eb]">
        <div className="max-w-6xl mx-auto px-4 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2.5">
          {/* Brand */}
          <div className="flex items-center gap-2.5">
            <img src="/favicon.svg" alt="TileSense" className="w-8 h-8 rounded-lg shadow" />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-extrabold text-base sm:text-lg tracking-tight leading-none">
                  TileSense · 牌感教练
                </h1>
                <span className="text-[10px] font-bold tracking-wider px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 border border-amber-400/30">
                  川麻 · 广麻专版
                </span>
              </div>
              <p className="hidden sm:block text-[11px] text-emerald-200/80 mt-0.5">
                100% 纯数学麻将算牌助手 · 开局定缺 / 算番买马 / 清一色多面听 / AI 人话拆解
              </p>
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setGlossaryOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/20 border border-white/20 cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5 text-amber-300" />
              <span>使用帮助</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCodes((v) => !v)}
              title="显示或隐藏牌面左上角标号（如 1m、5p）"
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition ${
                showCodes
                  ? 'bg-white/15 border-white/25 text-white'
                  : 'bg-transparent border-white/15 text-emerald-200/70'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">牌面标号</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 cursor-pointer"
              title="AI 教练接口设置（可选）"
            >
              <Settings className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setFeedbackOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-600 text-white border border-emerald-500/40 cursor-pointer"
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              <span>提建议</span>
            </button>

            <button
              type="button"
              onClick={() => openWaitlist('header')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-400 hover:bg-amber-300 text-[#14231c] cursor-pointer shadow-xs"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">早鸟内测</span>
              <span className="sm:hidden">内测</span>
            </button>
          </div>
        </div>

        {/* Rule Pack Selector + Feature Tabs */}
        <div className="border-t border-white/10 bg-[#092920]">
          <div className="max-w-6xl mx-auto px-4 py-2 flex flex-wrap items-center justify-between gap-2">
            {/* Rule Switcher */}
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {RULE_PACKS.map((r) => {
                const active = rulePack === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => handleRuleChange(r.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                      active
                        ? 'bg-amber-400 text-[#11231c] shadow-xs'
                        : 'bg-white/10 text-emerald-100 hover:bg-white/20'
                    }`}
                  >
                    <span>{r.zh}</span>
                  </button>
                );
              })}
            </div>

            {/* Feature Tabs */}
            <nav className="flex gap-1 overflow-x-auto no-scrollbar">
              {tabs.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                      active
                        ? 'bg-[#f6f3eb] text-[#0c3b2e] shadow-xs'
                        : 'text-emerald-100/80 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {item.zh}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-5 space-y-5">
        {showIntro && (
          <WelcomeIntroBanner
            onJumpTab={(t) => setTab(t)}
            onDismiss={handleDismissIntro}
            onOpenGlossary={() => setGlossaryOpen(true)}
          />
        )}

        {tab === 'wwyd' && (
          <WwydView
            rulePack={rulePack}
            lang={lang}
            showCodes={showCodes}
            apiConfig={apiConfig}
            aiUsesLeft={aiUsesLeft}
            onConsumeAiUse={handleConsumeAiUse}
            onOpenWaitlist={openWaitlist}
            onOpenGlossary={() => setGlossaryOpen(true)}
            onToast={showToast}
          />
        )}
        {tab === 'chinitsu' && (
          <ChinitsuView
            lang={lang}
            showCodes={showCodes}
            onOpenGlossary={() => setGlossaryOpen(true)}
          />
        )}
        {tab === 'score' && (
          <CnScoreCalcView
            rulePack={rulePack}
            lang={lang}
            showCodes={showCodes}
            onOpenGlossary={() => setGlossaryOpen(true)}
            onToast={showToast}
          />
        )}
        {tab === 'sandbox' && (
          <SandboxView
            rulePack={rulePack}
            lang={lang}
            showCodes={showCodes}
            apiConfig={apiConfig}
            aiUsesLeft={aiUsesLeft}
            onConsumeAiUse={handleConsumeAiUse}
            onOpenWaitlist={openWaitlist}
            onOpenGlossary={() => setGlossaryOpen(true)}
            onToast={showToast}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-[#e3ddd0] bg-[#efeae0]/70 py-5 mt-8">
        <div className="max-w-6xl mx-auto px-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#5d6d66]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-700" />
            <span>
              TileSense 牌感教练 — 纯数学确定性麻将引擎（四川血战 / 广东麻将），绝不让 AI 瞎算听牌和番数。
            </span>
          </div>
          <span>纯教学与算番工具 · 无筹码无博彩</span>
        </div>
      </footer>

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl shadow-lg text-xs font-semibold border ${
            toast.type === 'error'
              ? 'bg-rose-600 text-white border-rose-700'
              : toast.type === 'success'
                ? 'bg-[#0c3b2e] text-white border-emerald-700'
                : 'bg-slate-900 text-white border-slate-700'
          }`}
        >
          {toast.message}
        </div>
      )}

      {/* Floating Feedback Button for Mobile & Desktop Friends */}
      <button
        type="button"
        onClick={() => setFeedbackOpen(true)}
        className="fixed bottom-5 left-5 z-40 inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-[#0c3b2e] hover:bg-[#12503f] text-amber-300 text-xs font-bold shadow-lg border border-emerald-600/50 cursor-pointer"
      >
        <MessageSquarePlus className="w-4 h-4" />
        <span>提建议 / 吐槽</span>
      </button>

      <FeedbackModal
        open={feedbackOpen}
        rulePack={rulePack}
        activeTab={tab}
        onClose={() => setFeedbackOpen(false)}
        onToast={showToast}
      />

      <GlossaryModal
        open={glossaryOpen}
        onClose={() => setGlossaryOpen(false)}
        onShowIntroAgain={handleShowIntroAgain}
      />

      <EarlyBirdModal
        open={waitlistOpen}
        lang={lang}
        sourceTab={`${rulePack}:${waitlistSource}`}
        onClose={() => setWaitlistOpen(false)}
        onToast={showToast}
      />

      <SettingsModal
        open={settingsOpen}
        lang={lang}
        apiConfig={apiConfig}
        onSave={handleSaveApiConfig}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
