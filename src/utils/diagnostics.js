/**
 * Local-only lightweight event & diagnostics logger for Phase 1A friend testing.
 * Never phones home; exported as plain text when the user clicks "反馈".
 */
export const APP_VERSION = 'v2.2-1A';
const STORAGE_KEY = 'ts_diag_v1';

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return {
    version: APP_VERSION,
    firstVisitAt: new Date().toISOString(),
    firstHowToWinAt: null,
    quiz: {
      sichuan: { attempts: 0, bestScore: 0 },
      guangdong: { attempts: 0, bestScore: 0 },
    },
    calcSuccessCount: 0,
    waitPreviewCount: 0,
    ledgerEntryCount: 0,
    lastQuickRecordMs: null,
    recentEvents: [],
  };
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota / Safari private mode
  }
}

export function trackEvent(name, detail = '') {
  const s = loadState();
  s.version = APP_VERSION;

  if (name === 'enter_how_to_win' && !s.firstHowToWinAt) {
    s.firstHowToWinAt = new Date().toISOString();
  } else if (name === 'quiz_finish' && detail && typeof detail === 'object') {
    const rule = detail.rule === 'guangdong' ? 'guangdong' : 'sichuan';
    if (!s.quiz[rule]) s.quiz[rule] = { attempts: 0, bestScore: 0 };
    s.quiz[rule].attempts += 1;
    s.quiz[rule].bestScore = Math.max(s.quiz[rule].bestScore, Number(detail.score) || 0);
  } else if (name === 'calc_success') {
    s.calcSuccessCount += 1;
  } else if (name === 'wait_preview') {
    s.waitPreviewCount += 1;
  } else if (name === 'ledger_record') {
    s.ledgerEntryCount += 1;
    if (detail && typeof detail === 'object' && Number.isFinite(detail.durationMs)) {
      s.lastQuickRecordMs = detail.durationMs;
    }
  }

  const stamp = new Date().toTimeString().slice(0, 8);
  const msg = typeof detail === 'string' ? detail : JSON.stringify(detail);
  s.recentEvents = [`${stamp} ${name}${msg ? `:${msg}` : ''}`, ...(s.recentEvents || [])].slice(0, 10);
  saveState(s);
}

export function getDiagnosticsSnapshot() {
  return loadState();
}

export function formatDiagnosticsText({ rulePack, activeTab, calcContext }) {
  const s = loadState();
  const lines = [
    `版本：${APP_VERSION}`,
    `地区：${rulePack === 'sichuan' ? '川麻血战' : '广麻(内测)'} | 模块：${activeTab}`,
  ];
  if (calcContext?.handText) {
    lines.push(`当前手牌(${calcContext.tileCount || 0}张)：${calcContext.handText}`);
  }
  if (calcContext?.summary) {
    lines.push(`当前算番/听牌：${calcContext.summary}`);
  }
  lines.push(
    `使用记录：小测(川${s.quiz?.sichuan?.bestScore || 0}/3, 广${s.quiz?.guangdong?.bestScore || 0}/3) | 算番${s.calcSuccessCount}次 | 记账${s.ledgerEntryCount}笔${
      s.lastQuickRecordMs ? ` | 快记耗时${(s.lastQuickRecordMs / 1000).toFixed(1)}秒` : ''
    }`
  );
  return lines.join('\n');
}
