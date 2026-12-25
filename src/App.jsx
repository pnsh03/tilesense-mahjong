import React, { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import HowToWinView from './components/HowToWinView.jsx';
import UsageGuideModal, { FirstVisitGuideBanner } from './components/UsageGuideModal.jsx';

const CnScoreCalcView = lazy(() => import('./components/CnScoreCalcView.jsx'));
const TableLedger = lazy(() => import('./components/TableLedger.jsx'));
const PracticeHub = lazy(() => import('./components/PracticeHub.jsx'));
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

const NAV_TABS = [
  { id: 'learn', label: '① 怎么胡' },
  { id: 'practice', label: '② 练出牌' },
  { id: 'score', label: '③ 算番' },
  { id: 'ledger', label: '④ 记账' },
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
  // Default home tab = ① 怎么胡 (so beginners immediately understand how to play & win)
  const [tab, setTab] = useState('learn');
  const lang = 'zh';
  const [showCodes, setShowCodes] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [showFirstGuide, setShowFirstGuide] = useState(() => {
    try {
      return localStorage.getItem('ts_guide_seen_v2') !== '1';
    } catch {
      return true;
    }
  });
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackCategory, setFeedbackCategory] = useState('rule_bug');
  const [waitlistOpen, setWaitlistOpen] = useState(false);
  const [waitlistSource, setWaitlistSource] = useState('footer');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState(null);

  // Cross-module handoff state
  const [calcDraft, setCalcDraft] = useState(null);
  const [pendingLedgerResult, setPendingLedgerResult] = useState(null);
  const [calcContext, setCalcContext] = useState(null);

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
    const t = setTimeout(() => setToast(null), 2600);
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

  const handleTryInCalc = useCallback((hand, opts) => {
    setCalcDraft({ hand, opts, ts: Date.now() });
    setTab('score');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSendToLedger = useCallback((res) => {
    setPendingLedgerResult(res);
    setTab('ledger');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenFeedback = useCallback((cat = 'rule_bug') => {
    setFeedbackCategory(cat);
    setFeedbackOpen(true);
    setMenuOpen(false);
  }, []);

  const handleDismissFirstGuide = useCallback(() => {
    setShowFirstGuide(false);
    try {
      localStorage.setItem('ts_guide_seen_v2', '1');
    } catch {
      // ignore
    }
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#f5f6f7] text-[#191919]">
      {/* 360px-Safe Compact Header (<= 240px content width, zero wrap) */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#ebedf0]">
        <div className="max-w-3xl mx-auto px-3 h-11 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-bold text-[15px] tracking-tight text-[#191919] shrink-0">牌感</span>
            <select
              aria-label="选择麻将地区"
              value={rulePack}
              onChange={(e) => handleRuleChange(e.target.value)}
              className="px-2 py-1 rounded-md bg-[#f0f2f4] text-xs font-semibold text-[#155e43] outline-none cursor-pointer"
            >
              <option value="sichuan">川麻血战 ▾</option>
              <option value="guangdong">广麻(内测) ▾</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 relative shrink-0">
            <button
              type="button"
              onClick={() => handleOpenFeedback('rule_bug')}
              className="px-2.5 py-1 rounded-md bg-[#eef6f2] text-[#155e43] text-xs font-semibold cursor-pointer"
            >
              反馈
            </button>
            <button
              type="button"
              aria-label="更多菜单"
              onClick={() => setMenuOpen((v) => !v)}
              className="w-7 h-7 rounded-md bg-[#f4f5f7] hover:bg-[#e8eaed] text-[#444444] text-sm font-bold flex items-center justify-center cursor-pointer"
            >
              ⋯
            </button>

            {menuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setMenuOpen(false)}
                />
                <div className="absolute right-0 top-9 z-50 w-28 bg-white border border-[#e7e9ec] rounded-lg shadow-lg py-1 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setGuideOpen(true);
                      setMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-[#f5f6f7] text-[#155e43] font-semibold cursor-pointer"
                  >
                    使用说明
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGlossaryOpen(true);
                      setMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-[#f5f6f7] text-[#333333] cursor-pointer"
                  >
                    麻将词典
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsOpen(true);
                      setMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-[#f5f6f7] text-[#333333] cursor-pointer"
                  >
                    显示设置
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* 44px Touch-Friendly 4-Module Tab Bar */}
        <nav className="max-w-3xl mx-auto px-1 grid grid-cols-4 border-t border-[#f2f3f5]">
          {NAV_TABS.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative h-11 text-[13px] flex items-center justify-center transition cursor-pointer ${
                  active ? 'font-bold text-[#155e43]' : 'text-[#666666] hover:text-[#191919]'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-7 h-[2.5px] rounded-full bg-[#155e43]" />
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-3 py-3 sm:py-4">
        {showFirstGuide && (
          <FirstVisitGuideBanner
            onDismiss={handleDismissFirstGuide}
            onJumpTab={(nextTab) => setTab(nextTab)}
            onOpenFullGuide={() => setGuideOpen(true)}
          />
        )}
        <ErrorBoundary>
          <Suspense fallback={<TabLoadingFallback />}>
            {tab === 'learn' && (
              <HowToWinView
                rulePack={rulePack}
                showCodes={showCodes}
                onTryInCalc={handleTryInCalc}
                onGoTab={setTab}
                onToast={showToast}
              />
            )}

            {tab === 'practice' && (
              <PracticeHub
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

            {tab === 'score' && (
              <CnScoreCalcView
                rulePack={rulePack}
                showCodes={showCodes}
                externalDraft={calcDraft}
                onClearDraft={() => setCalcDraft(null)}
                onSendToLedger={handleSendToLedger}
                onReportRuleBug={() => handleOpenFeedback('rule_bug')}
                onContextChange={setCalcContext}
              />
            )}

            {tab === 'ledger' && (
              <TableLedger
                rulePack={rulePack}
                pendingCalcResult={pendingLedgerResult}
                onClearPending={() => setPendingLedgerResult(null)}
                onToast={showToast}
              />
            )}
          </Suspense>
        </ErrorBoundary>
      </main>

      <footer className="py-5 text-center text-[11px] text-[#999999]">
        <div className="max-w-3xl mx-auto px-4">
          仅供亲友娱乐计分 · 规则差异请点右上角「反馈」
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

      <UsageGuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        onJumpTab={(nextTab) => setTab(nextTab)}
      />

      <Suspense fallback={null}>
        {feedbackOpen && (
          <FeedbackModal
            open={feedbackOpen}
            rulePack={rulePack}
            activeTab={tab}
            initialCategory={feedbackCategory}
            calcContext={calcContext}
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
