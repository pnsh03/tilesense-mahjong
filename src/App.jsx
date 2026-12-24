import React, { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import CnScoreCalcView from './components/CnScoreCalcView.jsx';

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
        <div className="bg-white border border-[#e7e9ec] rounded-xl p-6 text-center space-y-3">
          <div className="text-sm font-semibold text-[#191919]">页面加载异常</div>
          <p className="text-xs text-[#888888]">网络波动导致脚本未拉全，刷新一下即可。</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-4 py-2 rounded-lg bg-[#155e43] text-white text-xs font-semibold cursor-pointer"
          >
            刷新
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function TabLoadingFallback() {
  return (
    <div className="bg-white border border-[#e7e9ec] rounded-xl p-8 text-center text-xs text-[#888888]">
      加载中…
    </div>
  );
}

const RULE_PACKS = [
  { id: 'sichuan', label: '川麻' },
  { id: 'guangdong', label: '广麻' },
];

const NAV_TABS = [
  { id: 'score', label: '算番记账' },
  { id: 'wwyd', label: '练牌感' },
  { id: 'chinitsu', label: '清一色' },
  { id: 'sandbox', label: '手牌推演' },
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
  const [showCodes, setShowCodes] = useState(false);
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
    const t = setTimeout(() => setToast(null), 2800);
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
    showToast('设置已保存', 'success');
  }

  function openWaitlist(source) {
    setWaitlistSource(source);
    setWaitlistOpen(true);
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#f5f6f7] text-[#191919]">
      {/* Clean WeChat-style Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#ebedf0]">
        <div className="max-w-3xl mx-auto px-3.5 h-12 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="font-bold text-[15px] tracking-tight text-[#191919]">牌感</span>
            <div className="inline-flex rounded-lg bg-[#f0f2f4] p-0.5">
              {RULE_PACKS.map((r) => {
                const active = rulePack === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => handleRuleChange(r.id)}
                    className={`px-3 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                      active
                        ? 'bg-white text-[#155e43] shadow-2xs'
                        : 'text-[#666666] hover:text-[#191919]'
                    }`}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-[#666666]">
            <button
              type="button"
              onClick={() => setGlossaryOpen(true)}
              className="hover:text-[#191919] cursor-pointer py-1"
            >
              词典
            </button>
            <button
              type="button"
              onClick={() => setFeedbackOpen(true)}
              className="hover:text-[#191919] cursor-pointer py-1"
            >
              反馈
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="hover:text-[#191919] cursor-pointer py-1"
            >
              设置
            </button>
          </div>
        </div>

        {/* Clean Underline Tab Strip (zero giant cards) */}
        <nav className="max-w-3xl mx-auto px-2 grid grid-cols-4 border-t border-[#f2f3f5]">
          {NAV_TABS.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative py-2.5 text-[13px] text-center transition cursor-pointer ${
                  active ? 'font-semibold text-[#155e43]' : 'text-[#666666] hover:text-[#191919]'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-6 h-[2.5px] rounded-full bg-[#155e43]" />
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Focused Mobile-First Main Container */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-3 py-3 sm:py-4">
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

      {/* Minimal Quiet Footer */}
      <footer className="py-5 text-center text-[11px] text-[#999999]">
        <div className="max-w-3xl mx-auto px-4">
          仅供亲友打牌计分娱乐 · 各地规则有差异可在右上角「反馈」留言
        </div>
      </footer>

      {toast && (
        <div
          className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg shadow-md text-xs font-medium whitespace-nowrap ${
            toast.type === 'error'
              ? 'bg-[#d93025] text-white'
              : 'bg-[#1f2329]/90 text-white'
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
            showCodes={showCodes}
            onToggleShowCodes={() => setShowCodes((v) => !v)}
            apiConfig={apiConfig}
            onSave={handleSaveApiConfig}
            onClose={() => setSettingsOpen(false)}
          />
        )}
      </Suspense>
    </div>
  );
}
