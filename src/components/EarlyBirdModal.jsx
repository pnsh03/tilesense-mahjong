import React, { useState } from 'react';
import { X, Sparkles, CheckCircle2, Loader2 } from 'lucide-react';

export default function EarlyBirdModal({ open, lang, sourceTab, onClose, onToast }) {
  const [plan, setPlan] = useState('early_bird_6');
  const [email, setEmail] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  if (!open) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, plan, lang, note, tab: sourceTab }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Submission failed');
      setDone(true);
      onToast(
        lang === 'zh' ? '已登记早鸟名额，上线第一时间通知你！' : 'Spot reserved! You will get the Early Bird invite first.',
        'success'
      );
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-[#e4dfd3] rounded-3xl max-w-lg w-full p-6 shadow-2xl relative">
        <button
          type="button"
          onClick={() => {
            setDone(false);
            onClose();
          }}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-[#6a7a73] hover:bg-[#f4f0e6] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {done ? (
          <div className="py-6 text-center space-y-3">
            <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
            <h3 className="text-xl font-bold text-[#182620]">
              {lang === 'zh' ? '早鸟资格已为你锁定！' : 'You are on the Early Bird list!'}
            </h3>
            <p className="text-sm text-[#53645d]">
              {lang === 'zh'
                ? '目前仍在免费公测验证期，不会扣除任何费用。正式版开放时你会第一时间收到早鸟专属折扣链接。'
                : 'No charge today — we are in open beta. You will get first access and your locked-in founder discount at launch.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setDone(false);
                onClose();
              }}
              className="mt-2 px-5 py-2.5 rounded-xl bg-[#0c3b2e] text-white text-sm font-semibold cursor-pointer"
            >
              {lang === 'zh' ? '继续免费刷题' : 'Keep Practicing'}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center gap-2 text-emerald-700 text-xs font-bold uppercase tracking-wider">
              <Sparkles className="w-4 h-4 text-amber-500" />
              {lang === 'zh' ? 'TileSense Pro · 早鸟内测预约' : 'TileSense Pro · Founder Early Bird'}
            </div>
            <h3 className="text-xl font-extrabold text-[#182620]">
              {lang === 'zh'
                ? '想要更多川麻 / 广麻实战功能？优先体验 Pro 内测版'
                : 'Finally understand WHY your Riichi AI recommends every discard'}
            </h3>
            <p className="text-xs text-[#5a6a63] leading-relaxed">
              {lang === 'zh'
                ? '所有基础算番、买马计算、定缺与清一色训练永久免费。早鸟内测版将陆续开放：无限次 AI 教练自由追问、个人错题本与牌感统计、以及按你们地方细则定制的规则包（如红中赖子/翻鬼/血战自定义番表）。'
                : 'Core calculators and drills stay free forever. Pro unlocks unlimited grounded AI Coach Q&A, personal Mistake Book, and 1-click Mahjong Soul / Tenhou blunder breakdowns.'}
            </p>

            {/* Plan choice */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPlan('early_bird_6')}
                className={`p-3.5 rounded-2xl border text-left cursor-pointer transition ${
                  plan === 'early_bird_6'
                    ? 'border-emerald-700 bg-emerald-50/70 ring-1 ring-emerald-700'
                    : 'border-[#dfd8c8] bg-[#faf8f3]'
                }`}
              >
                <div className="text-xs font-bold text-emerald-700">
                  {lang === 'zh' ? '早鸟月卡意向（原价 ¥39）' : 'Early Bird Monthly'}
                </div>
                <div className="text-2xl font-extrabold text-[#182620] mt-0.5">
                  {lang === 'zh' ? '¥19' : '$6'}
                  <span className="text-xs font-normal text-[#65756e]">{lang === 'zh' ? '/月' : '/mo'}</span>
                </div>
                <div className="text-[11px] text-[#607069] mt-1">
                  {lang === 'zh' ? '随时取消 · 无限 AI 追问' : 'Cancel anytime · Unlimited AI'}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPlan('lifetime_49')}
                className={`p-3.5 rounded-2xl border text-left cursor-pointer transition ${
                  plan === 'lifetime_49'
                    ? 'border-amber-600 bg-amber-50/70 ring-1 ring-amber-600'
                    : 'border-[#dfd8c8] bg-[#faf8f3]'
                }`}
              >
                <div className="text-xs font-bold text-amber-700">
                  {lang === 'zh' ? '创始终身买断意向（限量 50 席）' : 'Founder Lifetime (50 spots)'}
                </div>
                <div className="text-2xl font-extrabold text-[#182620] mt-0.5">
                  {lang === 'zh' ? '¥99' : '$49'}
                  <span className="text-xs font-normal text-[#65756e]">{lang === 'zh' ? ' 终身' : ' once'}</span>
                </div>
                <div className="text-[11px] text-[#607069] mt-1">
                  {lang === 'zh' ? '一次买断 · 后续新规则免费升' : 'Pay once · All future rule packs'}
                </div>
              </button>
            </div>

            <div className="space-y-2.5">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={lang === 'zh' ? '输入你的邮箱（上线时发早鸟折扣，绝不发垃圾邮件）' : 'Your email (for early-bird invite only, zero spam)'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#dcd5c5] text-sm outline-none focus:border-emerald-700"
              />
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={
                  lang === 'zh'
                    ? '可选：你现在打麻将最卡壳的点是什么？（比如算符、防守、还是川麻/美麻？）'
                    : 'Optional: What trips you up most in Riichi? (Fu math, defense, log review?)'
                }
                className="w-full px-3.5 py-2 rounded-xl border border-[#dcd5c5] text-xs outline-none focus:border-emerald-700"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-[#0c3b2e] hover:bg-[#12503f] text-white font-bold text-sm cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {lang === 'zh' ? '锁定早鸟名额（今天 0 元，无需绑卡）' : 'Reserve Early Bird Spot ($0 today, no card)'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
