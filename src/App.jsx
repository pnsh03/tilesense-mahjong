import React, { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import {
  Flame,
  Layers,
  Calculator,
  Microscope,
  Settings,
  ShieldCheck,
  HelpCircle,
  MessageSquarePlus,
  Sparkles,
} from 'lucide-react';
import CnScoreCalcView from './components/CnScoreCalcView.jsx';

// Lazy-load secondary tabs and modals so mobile / slow-network first paint stays tiny & fast
const WwydView = lazy(() => import('./components/WwydView.jsx'));
const ChinitsuView = lazy(() => import('./components/ChinitsuView.jsx'));
const SandboxView = lazy(() => import('./components/SandboxView.jsx'));
const EarlyBirdModal = lazy(() => import('./components/EarlyBirdModal.jsx'));
const SettingsModal = lazy(() => import('./components/SettingsModal.jsx'));
const FeedbackModal = lazy(() => import('./components/FeedbackModal.jsx'));
const GlossaryModal = lazy(() =>
  import('./components/HelpGuide.jsx').then((m) => ({ default: m.GlossaryModal }))
);

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="bg-white border border-rose-200 rounded-2xl p-6 text-center space-y-3">
          <div className="text-sm font-bold text-rose-700">当前模块加载异常</div>
          <p className="text-xs text-[#61716a]">可能是网络波动导致脚本没拉完，点下面刷新即可恢复。</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-4 py-2 rounded-xl bg-[#0c3b2e] text-white text-xs font-bold cursor-pointer"
          >
            刷新页面
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function TabLoadingFallback() {
  return (
    <div className="bg-white border border-[#e4dfd3] rounded-3xl p-8 text-center text-xs text-[#61716a]">
      正在加载该功能模块…
    </div>
  );
}

const RULE_PACKS = [
  { id: 'sichuan', zh: '四川麻将（血战）' },
  { id: 'guangdong', zh: '广东麻将（鸡平胡/买马）' },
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
  const [showCodes, setShowCodes] = useState(false); // Cleaner tiles by default (no confusing "1m/5p" for beginners)
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [waitlistOpen, setWaitlistOpen] = useState(false);
  const [waitlistSource, setWaitlistSource] = useState('footer');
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
    const t = setTimeout(() => setToast(null), 3500);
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

  const scenarios = [
    {
      id: 'score',
      icon: Calculator,
      title: rulePack === 'sichuan' ? '胡牌算钱 & 4人记账' : '胡牌算钱 + 买马记账',
      desc: rulePack === 'sichuan' ? '点出14张牌，秒算几番几倍' : '秒算番数、中几马和4家账',
    },
    {
      id: 'wwyd',
      icon: Flame,
      title: '10 秒点牌练手感',
      desc: '点一张打出去，马上看对错',
    },
    {
      id: 'chinitsu',
      icon: Layers,
      title: '清一色猜听哪张',
      desc: '专治清一色数不清听口',
    },
    {
      id: 'sandbox',
      icon: Microscope,
      title: rulePack === 'sichuan' ? '输我的牌：定缺+出牌' : '输我的牌：教我打哪张',
      desc: '把实战手牌点进去直接算',
    },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Ultra-Clean Single-Tier Header */}
      <header className="sm:sticky sm:top-0 z-30 bg-[#0b3328] text-[#f6f3eb] border-b border-[#195443]">
        <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Brand + Rule Switcher */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <img src="/favicon.svg" alt="TileSense" className="w-7 h-7 rounded-lg shadow" />
              <span className="font-extrabold text-base tracking-tight">牌感教练</span>
            </div>

            <div className="inline-flex rounded-full bg-black/25 p-0.5 border border-white/10">
              {RULE_PACKS.map((r) => {
                const active = rulePack === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => handleRuleChange(r.id)}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                      active ? 'bg-amber-400 text-[#11231c] shadow-xs' : 'text-emerald-100/80 hover:text-white'
                    }`}
                  >
                    {r.zh}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Minimal Header Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setGlossaryOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white/10 hover:bg-white/20 cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5 text-amber-300" />
              <span>新手词典</span>
            </button>

            <button
              type="button"
              onClick={() => setFeedbackOpen(true)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-400 hover:bg-amber-300 text-[#14231c] cursor-pointer"
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              <span>提建议</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container (Focused max-w-5xl, generous breathing room) */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-5 space-y-5">
        {/* Crystal-Clear 3-Second Scenario Selector */}
        <section className="space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-sm font-bold text-[#35463e]">
              你想干嘛？选一个直接用：
            </h2>
            <span className="text-[11px] text-[#6a7a73]">
              免费算牌工具 · 无注册无广告
            </span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            {scenarios.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`text-left p-3 sm:p-3.5 rounded-2xl border transition cursor-pointer ${
                    active
                      ? 'bg-[#0c3b2e] text-white border-[#0c3b2e] shadow-md'
                      : 'bg-white text-[#182620] border-[#e2dccf] hover:border-emerald-600/60 hover:bg-[#fcfaf4]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        active ? 'bg-amber-400 text-[#11231c]' : 'bg-[#f2ede1] text-[#0c3b2e]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="font-bold text-xs sm:text-sm leading-tight">{item.title}</div>
                  </div>
                  <p
                    className={`text-[11px] mt-1.5 leading-snug ${
                      active ? 'text-emerald-100/85' : 'text-[#61716a]'
                    }`}
                  >
                    {item.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Active Tool Workspace */}
        <ErrorBoundary>
          <Suspense fallback={<TabLoadingFallback />}>
            {tab === 'score' && (
              <CnScoreCalcView
                rulePack={rulePack}
                lang={lang}
                showCodes={showCodes}
                onOpenGlossary={() => setGlossaryOpen(true)}
                onToast={showToast}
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
          </Suspense>
        </ErrorBoundary>
      </main>

      {/* Calm Utility Footer (holds secondary toggles out of beginners' way) */}
      <footer className="border-t border-[#e3ddd0] bg-[#efeae0]/70 py-5 mt-8">
        <div className="max-w-5xl mx-auto px-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#5d6d66]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-700" />
            <span>TileSense 牌感教练 · 100% 纯数学确定性算牌，无筹码无博彩</span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setShowCodes((v) => !v)}
              className="hover:text-[#0c3b2e] underline-offset-2 hover:underline cursor-pointer"
            >
              {showCodes ? '隐藏牌面字母标号' : '显示牌面字母标号 (1m/5p)'}
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1 hover:text-[#0c3b2e] cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              AI 追问配置
            </button>
            <button
              type="button"
              onClick={() => openWaitlist('footer')}
              className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:underline cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              预约内测新功能
            </button>
          </div>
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

      <Suspense fallback={null}>
        {feedbackOpen && (
          <FeedbackModal
            open={feedbackOpen}
            rulePack={rulePack}
            activeTab={tab}
            onClose={() => setFeedbackOpen(false)}
            onToast={showToast}
          />
        )}

        {glossaryOpen && (
          <GlossaryModal open={glossaryOpen} onClose={() => setGlossaryOpen(false)} />
        )}

        {waitlistOpen && (
          <EarlyBirdModal
            open={waitlistOpen}
            lang={lang}
            sourceTab={`${rulePack}:${waitlistSource}`}
            onClose={() => setWaitlistOpen(false)}
            onToast={showToast}
          />
        )}

        {settingsOpen && (
          <SettingsModal
            open={settingsOpen}
            lang={lang}
            apiConfig={apiConfig}
            onSave={handleSaveApiConfig}
            onClose={() => setSettingsOpen(false)}
          />
        )}
      </Suspense>
    </div>
  );
}
