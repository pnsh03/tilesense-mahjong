import React from 'react';

const GUIDE_ITEMS = [
  { id: 'learn', tag: '① 怎么胡', desc: '零基础入门：看懂胡牌公式、一局 5 步、定缺铁律与 3 题小测' },
  { id: 'practice', tag: '② 练出牌', desc: '实战练手感：13 张猜听口、14 张打哪张、输自己的牌看怎么打' },
  { id: 'score', tag: '③ 算番', desc: '上桌查牌：选 13 张实时看听什么，选 14 张秒算几番和买马' },
  { id: 'ledger', tag: '④ 记账', desc: '四人牌桌记分：不用拼牌也能 5 秒快记，散场一键算最简结算单' },
];

const QUICK_TIPS = [
  { title: '加牌 / 删牌', text: '点下方麻将牌加入手牌，点绿桌上已选的牌即可删除。' },
  { title: '13 张实时看听牌', text: '在「③ 算番」选满 13 张立刻显示听哪几张；点任意听牌直接补成 14 张算番。' },
  { title: '改名字 / 血战下桌', text: '在「④ 记账」直接点「东家/南家」就能改朋友昵称；川麻胡牌后自动标已下桌，也可手动点切换。' },
  { title: '记账留档', text: '账本保存在本机浏览器，打完点「发群里」即可一键复制结算单。' },
];

export function FirstVisitGuideBanner({ onDismiss, onJumpTab, onOpenFullGuide }) {
  return (
    <section className="mb-3 bg-white border border-[#cde3d7] rounded-xl p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-[#155e43]">使用说明（3 秒看懂）</span>
          <span className="text-[11px] text-[#888888]">点任意一行可直达</span>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="px-2.5 py-0.5 rounded-md bg-[#eef6f2] text-[#155e43] text-[11px] font-semibold cursor-pointer shrink-0"
        >
          知道了
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
        {GUIDE_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onJumpTab(item.id)}
            className="text-left px-2.5 py-2 rounded-lg bg-[#f7fbf9] hover:bg-[#eaf5f0] border border-[#e3efe8] transition cursor-pointer"
          >
            <div className="font-semibold text-[#155e43]">{item.tag}</div>
            <div className="text-[11px] text-[#555555] mt-0.5 leading-snug">{item.desc}</div>
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between gap-2 text-[11px] text-[#777777]">
        <span>顶部「川麻血战 ▾」可切换地区，随时可在右上角「⋯ → 使用说明」重看。</span>
        <button
          type="button"
          onClick={onOpenFullGuide}
          className="text-[#155e43] font-medium shrink-0 hover:underline cursor-pointer"
        >
          操作小技巧
        </button>
      </div>
    </section>
  );
}

export default function UsageGuideModal({ open, onClose, onJumpTab }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
      <div className="bg-white border border-[#e7e9ec] rounded-xl max-w-md w-full max-h-[85vh] overflow-y-auto p-5 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-[15px] font-bold text-[#191919]">牌感 · 使用说明</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-xs text-[#888888] hover:text-[#191919] px-1.5 py-0.5 cursor-pointer"
          >
            关闭
          </button>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-semibold text-[#191919]">4 个页面分别是干嘛的？（点一下直达）</div>
          <div className="space-y-1.5 text-xs">
            {GUIDE_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onJumpTab?.(item.id);
                  onClose();
                }}
                className="w-full text-left px-3 py-2 rounded-lg bg-[#f7fbf9] hover:bg-[#eaf5f0] border border-[#e3efe8] cursor-pointer"
              >
                <span className="font-bold text-[#155e43] mr-1.5">{item.tag}</span>
                <span className="text-[#444444]">{item.desc}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2 pt-2 border-t border-[#f0f2f4]">
          <div className="text-xs font-semibold text-[#191919]">常用操作小技巧</div>
          <div className="space-y-2 text-xs text-[#444444]">
            {QUICK_TIPS.map((tip) => (
              <div key={tip.title} className="leading-relaxed">
                <strong className="text-[#191919]">{tip.title}：</strong>
                {tip.text}
              </div>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2 rounded-lg bg-[#155e43] text-white text-xs font-semibold cursor-pointer"
        >
          我知道了，开始用
        </button>
      </div>
    </div>
  );
}
