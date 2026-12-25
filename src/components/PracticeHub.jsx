import React, { useState, lazy, Suspense } from 'react';

const ChinitsuView = lazy(() => import('./ChinitsuView.jsx'));
const WwydView = lazy(() => import('./WwydView.jsx'));
const SandboxView = lazy(() => import('./SandboxView.jsx'));

const SUB_MODES = [
  { id: 'waits', label: '13张猜听口' },
  { id: 'wwyd', label: '14张打哪张' },
  { id: 'sandbox', label: '输我的牌' },
];

export default function PracticeHub({
  rulePack,
  lang,
  showCodes,
  apiConfig,
  aiUsesLeft,
  onConsumeAiUse,
  onOpenWaitlist,
  onOpenGlossary,
  onToast,
}) {
  const [sub, setSub] = useState('waits');

  return (
    <div className="space-y-3">
      {/* Progressive 3-Step Practice Switcher */}
      <div className="bg-white border border-[#e7e9ec] rounded-xl p-2 flex items-center justify-between gap-2">
        <div className="grid grid-cols-3 gap-1 w-full">
          {SUB_MODES.map((m) => {
            const active = sub === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setSub(m.id)}
                className={`py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-[#155e43] text-white'
                    : 'bg-[#f4f5f7] text-[#555555] hover:text-[#191919]'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      {sub === 'waits' && rulePack === 'sichuan' && (
        <div className="px-3 py-2 rounded-lg bg-[#f7fbf9] border border-[#dce8e2] text-[11px] text-[#33443c]">
          口径提示：清一色 13 张只含 1 门花色（川麻默认<strong>已缺另外两门</strong>），按进张训练听口。
        </div>
      )}

      <Suspense
        fallback={
          <div className="bg-white border border-[#e7e9ec] rounded-xl p-8 text-center text-xs text-[#888888]">
            加载练习模块…
          </div>
        }
      >
        {sub === 'waits' && (
          <ChinitsuView
            lang={lang}
            showCodes={showCodes}
            onOpenGlossary={onOpenGlossary}
          />
        )}
        {sub === 'wwyd' && (
          <WwydView
            rulePack={rulePack}
            lang={lang}
            showCodes={showCodes}
            apiConfig={apiConfig}
            aiUsesLeft={aiUsesLeft}
            onConsumeAiUse={onConsumeAiUse}
            onOpenWaitlist={onOpenWaitlist}
            onOpenGlossary={onOpenGlossary}
            onToast={onToast}
          />
        )}
        {sub === 'sandbox' && (
          <SandboxView
            rulePack={rulePack}
            lang={lang}
            showCodes={showCodes}
            apiConfig={apiConfig}
            aiUsesLeft={aiUsesLeft}
            onConsumeAiUse={onConsumeAiUse}
            onOpenWaitlist={onOpenWaitlist}
            onOpenGlossary={onOpenGlossary}
            onToast={onToast}
          />
        )}
      </Suspense>
    </div>
  );
}
