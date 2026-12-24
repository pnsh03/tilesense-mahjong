import React from 'react';
import { BookOpen, HelpCircle, X, CheckCircle2, Flame, Calculator, Layers, Microscope } from 'lucide-react';

/**
 * First-visit welcome & plain-language site intro banner (collapsible).
 */
export function WelcomeIntroBanner({ onJumpTab, onDismiss, onOpenGlossary }) {
  return (
    <div className="bg-gradient-to-r from-[#fffdf7] via-[#faf6ea] to-[#f2f8f5] border border-[#dcd4c0] rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 bg-emerald-100/80 px-2.5 py-0.5 rounded-full">
            <BookOpen className="w-3.5 h-3.5" />
            欢迎来到 TileSense · 牌感教练（川麻 / 广麻专版）
          </div>
          <h2 className="text-base sm:text-lg font-extrabold text-[#182620]">
            这是什么网站？—— 帮你练牌感、算番算买马的「纯数学麻将助手」
          </h2>
          <p className="text-xs sm:text-sm text-[#495a52] leading-relaxed">
            打麻将总纠结<strong>“开局该缺哪一门？”“打哪张听牌最快？”“胡了这把到底几番、中几个马该给多少钱？”</strong>
            本网站用 100% 确定性数学引擎实时算牌（绝不瞎猜，无抽卡无博彩），不管你是刚入门的新手，还是经常和朋友搓两圈的牌友，点下面任意卡片都能直接上手：
          </p>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          title="收起简介（随时可在右上角「使用帮助」重新打开）"
          className="px-2.5 py-1 rounded-lg text-xs font-semibold text-[#5b6c65] hover:bg-black/5 shrink-0 cursor-pointer"
        >
          收起简介 ✕
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
        <button
          type="button"
          onClick={() => onJumpTab('wwyd')}
          className="text-left p-3 rounded-xl bg-white border border-[#e4dfd3] hover:border-emerald-600 transition cursor-pointer"
        >
          <div className="flex items-center gap-1.5 font-bold text-[#0c3b2e]">
            <Flame className="w-4 h-4 text-amber-500" />
            1. 实战刷题（点牌即测）
          </div>
          <p className="text-[#5a6b63] mt-1 leading-relaxed">
            给你 14 张实战手牌，直接点出你想切的那张，马上对比最优打法和原因。
          </p>
        </button>

        <button
          type="button"
          onClick={() => onJumpTab('score')}
          className="text-left p-3 rounded-xl bg-white border border-[#e4dfd3] hover:border-emerald-600 transition cursor-pointer"
        >
          <div className="flex items-center gap-1.5 font-bold text-[#0c3b2e]">
            <Calculator className="w-4 h-4 text-emerald-700" />
            2. 算番算倍 + 买马
          </div>
          <p className="text-[#5a6b63] mt-1 leading-relaxed">
            线下胡牌不扯皮！点选 14 张胡牌，一秒算出番型、几根、中几马和每家应付多少。
          </p>
        </button>

        <button
          type="button"
          onClick={() => onJumpTab('chinitsu')}
          className="text-left p-3 rounded-xl bg-white border border-[#e4dfd3] hover:border-emerald-600 transition cursor-pointer"
        >
          <div className="flex items-center gap-1.5 font-bold text-[#0c3b2e]">
            <Layers className="w-4 h-4 text-sky-700" />
            3. 清一色多面听
          </div>
          <p className="text-[#5a6b63] mt-1 leading-relaxed">
            专治“清一色数不清听哪几张”，答完逐张拆解面子，帮你练出听牌直觉。
          </p>
        </button>

        <button
          type="button"
          onClick={() => onJumpTab('sandbox')}
          className="text-left p-3 rounded-xl bg-white border border-[#e4dfd3] hover:border-emerald-600 transition cursor-pointer"
        >
          <div className="flex items-center gap-1.5 font-bold text-[#0c3b2e]">
            <Microscope className="w-4 h-4 text-purple-700" />
            4. 测自己的牌 & 定缺
          </div>
          <p className="text-[#5a6b63] mt-1 leading-relaxed">
            把你实战摸到的 14 张牌点进去，直接算出该缺哪一门、打哪张上听最快。
          </p>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-[#5d6e67]">
        <span>💡 新手看不懂「向听数」「有效进张」「根」「花猪」等词？点右侧 1 分钟速通。</span>
        <button
          type="button"
          onClick={onOpenGlossary}
          className="inline-flex items-center gap-1 font-bold text-emerald-800 hover:underline cursor-pointer"
        >
          <HelpCircle className="w-3.5 h-3.5" />
          打开新手术语 & 操作词典 →
        </button>
      </div>
    </div>
  );
}

/**
 * Compact per-feature "How to use" strip placed inside each tab.
 */
export function FeatureGuideStrip({ title, steps, tip, onOpenGlossary }) {
  return (
    <div className="bg-[#fffdf8] border border-[#e4dfd3] rounded-2xl px-4 py-3 text-xs text-[#3a4b43] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-2xs">
      <div className="space-y-1">
        <div className="flex items-center gap-1.5 font-bold text-[#0c3b2e]">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
          <span>{title}</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#4c5d55]">
          {steps.map((s, idx) => (
            <span key={idx}>
              <strong className="text-[#0c3b2e]">{idx + 1}.</strong> {s}
            </span>
          ))}
        </div>
        {tip && <div className="text-[11px] text-[#6d7d76]">{tip}</div>}
      </div>
      {onOpenGlossary && (
        <button
          type="button"
          onClick={onOpenGlossary}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#f4f0e6] hover:bg-[#eae3d2] text-[#0c3b2e] font-semibold shrink-0 self-start sm:self-center cursor-pointer"
        >
          <HelpCircle className="w-3.5 h-3.5" />
          术语说明
        </button>
      )}
    </div>
  );
}

const GLOSSARY_ITEMS = [
  {
    term: '向听数（如 1向听 / 2向听）',
    desc: '离“听牌（下叫）”还差几步。0向听 = 已经听牌（再摸 1 张就能胡）；1向听 = 再换进 1 张好牌就能听牌。数字越小离胡牌越近！',
  },
  {
    term: '有效进张（枚数 / 种数）',
    desc: '摸到哪些牌能让你的手牌离胡牌更近一步。例如“5 种 16 枚”代表有 5 种不同牌、牌山里总共还剩 16 张能帮到你——枚数越多，胡牌越快！',
  },
  {
    term: '定缺 & 花猪（四川麻将专属）',
    desc: '川麻只有万、筒、条（共 108 张，没东南西北中发白）。开局必须选 1 门放弃（定缺），必须先把缺门牌全打完才能胡；如果最后手里还留着三种花色，叫“花猪”，要赔惨！',
  },
  {
    term: '根 & 龙七对（川麻 / 广麻）',
    desc: '手里凑齐 4 张一模一样的牌（不管杠不杠）就叫“1 根”，川麻里每多 1 根就多 1 番（翻一倍）。七对牌型里带着 4 张一样的牌，川麻叫“龙七对”，广麻叫“豪华七小对”。',
  },
  {
    term: '买马 / 中马（广东麻将专属）',
    desc: '胡牌后从牌墙多翻几张牌（常见 2 马 / 4 马 / 6 马），按庄家方位对得上点数（如东家 1/5/9/东/中）就算“中马”，每中 1 匹马按牌桌约定翻倍或加底。',
  },
  {
    term: '牌面角标字母（1m / 5p / 3s / 1z）',
    desc: '方便快速输入牌谱的通用简写：m = 万、p = 筒、s = 条(索)、z = 字牌（1z东 2z南 3z西 4z北 5z白 6z发 7z中）。记不住也没关系，直接点页面里的可视化麻将牌就行！',
  },
];

/**
 * Beginner Glossary & Quick Operation Modal.
 */
export function GlossaryModal({ open, onClose, onShowIntroAgain }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-[#e4dfd3] rounded-3xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 shadow-2xl relative space-y-4">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-[#6a7a73] hover:bg-[#f4f0e6] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full">
            <HelpCircle className="w-3.5 h-3.5" />
            新手 1 分钟速通指南
          </div>
          <h3 className="text-xl font-extrabold text-[#182620] mt-1.5">
            麻将术语 & 网站操作大白话词典
          </h3>
          <p className="text-xs text-[#5d6d66] mt-0.5">
            哪怕你平时很少打麻将，看完这 6 条也能立刻看懂页面上的所有数字和牌型。
          </p>
        </div>

        <div className="space-y-2.5">
          {GLOSSARY_ITEMS.map((item) => (
            <div key={item.term} className="p-3.5 rounded-2xl bg-[#f9f6ef] border border-[#e6e0d2]">
              <div className="font-bold text-sm text-[#0c3b2e]">{item.term}</div>
              <p className="text-xs text-[#384840] mt-1 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#ece7da]">
          <button
            type="button"
            onClick={() => {
              onShowIntroAgain?.();
              onClose();
            }}
            className="text-xs font-semibold text-emerald-800 hover:underline cursor-pointer"
          >
            在首页重新展开网站简介卡片
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#0c3b2e] text-white text-xs font-bold cursor-pointer"
          >
            懂了，回去实操
          </button>
        </div>
      </div>
    </div>
  );
}
