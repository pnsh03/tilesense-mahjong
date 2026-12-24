import React, { useState } from 'react';
import { MessageSquarePlus, X, CheckCircle2, Copy, Loader2 } from 'lucide-react';
import { copyText } from '../utils/copyText.js';

const CATEGORIES = [
  { id: 'rule_bug', label: '算番 / 规则有出入' },
  { id: 'feature', label: '想要新功能（如赖子/联机）' },
  { id: 'mobile_ux', label: '手机排版 / 操作别扭' },
  { id: 'praise_or_other', label: '其他建议 / 吐槽' },
];

export default function FeedbackModal({ open, rulePack, activeTab, onClose, onToast }) {
  const [category, setCategory] = useState('rule_bug');
  const [nickname, setNickname] = useState('');
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedText, setSubmittedText] = useState('');
  const [persistedRemotely, setPersistedRemotely] = useState(true);

  if (!open) return null;

  const catLabel = CATEGORIES.find((c) => c.id === category)?.label || category;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!content.trim()) return;
    setSubmitting(true);

    const summaryText = `【TileSense 牌友反馈】\n分类：${catLabel}\n玩法：${
      rulePack === 'sichuan' ? '四川血战' : '广东麻将'
    }（页面：${activeTab}）\n称呼：${nickname.trim() || '匿名牌友'}\n内容：${content.trim()}`;

    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          categoryLabel: catLabel,
          nickname: nickname.trim(),
          content: content.trim(),
          rulePack,
          activeTab,
        }),
      });
      const data = await res.json().catch(() => ({}));
      setPersistedRemotely(Boolean(res.ok && data.stored !== false));
      setSubmittedText(summaryText);
      onToast(
        res.ok && data.stored !== false
          ? '收到你的建议啦！非常感谢帮忙内测'
          : '已整理好反馈文案，点下方按钮一键复制发微信给作者！',
        'success'
      );
    } catch {
      setPersistedRemotely(false);
      setSubmittedText(summaryText);
    } finally {
      setSubmitting(false);
    }
  }

  function handleCopyWechat() {
    copyText(submittedText).then((ok) => {
      if (ok) {
        onToast('已复制反馈内容，直接粘贴到微信发给作者就行！', 'success');
      } else {
        onToast('复制失败，请长按上方文字复制', 'error');
      }
    });
  }

  function resetAndClose() {
    setSubmittedText('');
    setContent('');
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-[#e4dfd3] rounded-3xl max-w-md w-full p-6 shadow-2xl relative">
        <button
          type="button"
          onClick={resetAndClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-[#6a7a73] hover:bg-[#f4f0e6] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {submittedText ? (
          <div className="py-3 space-y-4 text-center">
            <CheckCircle2 className="w-11 h-11 text-emerald-600 mx-auto" />
            <div>
              <h3 className="text-lg font-extrabold text-[#182620]">
                {persistedRemotely ? '反馈已提交成功，多谢老铁！' : '反馈已整理好！'}
              </h3>
              <p className="text-xs text-[#54645d] mt-1 leading-relaxed">
                {persistedRemotely
                  ? '你的建议已经记录进后台，我今晚就会看并优先改掉卡点。也可以顺手复制到微信群一起讨论：'
                  : '点击下方按钮直接复制，发到微信给作者就能第一时间改！'}
              </p>
            </div>

            <div className="text-left text-xs bg-[#f9f6ef] border border-[#e6e0d2] rounded-xl p-3 whitespace-pre-line text-[#2a3b34]">
              {submittedText}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleCopyWechat}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                复制发微信给作者
              </button>
              <button
                type="button"
                onClick={resetAndClose}
                className="px-4 py-2.5 rounded-xl border border-[#dcd5c5] text-xs font-semibold text-[#33443c] cursor-pointer"
              >
                完成
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center gap-2 text-emerald-800 text-xs font-bold">
              <MessageSquarePlus className="w-4 h-4 text-amber-500" />
              牌友内测吐槽 & 许愿箱（无需注册）
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-[#182620]">
                哪里算得不对、不好用，直接开喷！
              </h3>
              <p className="text-xs text-[#5d6d66] mt-0.5">
                比如：“我们深圳广麻带红中赖子怎么算”“手机上牌太小”“想要 4 人联机打牌”——越直接越帮大忙。
              </p>
            </div>

            {/* Category Pills */}
            <div className="grid grid-cols-2 gap-2">
              {CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategory(c.id)}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold border text-left transition cursor-pointer ${
                    category === c.id
                      ? 'bg-[#0c3b2e] text-amber-300 border-[#0c3b2e]'
                      : 'bg-[#f8f5ee] text-[#33443c] border-[#dfd8c8] hover:bg-[#efeadd]'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="space-y-2.5">
              <textarea
                required
                rows={4}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="说说你刚才测到的问题、你们当地的麻将规则细节，或者你最想要什么功能..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#dcd5c5] text-sm outline-none focus:border-emerald-700 resize-none"
              />
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="你的称呼 / 微信昵称（选填，方便我改完找你复测）"
                className="w-full px-3.5 py-2 rounded-xl border border-[#dcd5c5] text-xs outline-none focus:border-emerald-700"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !content.trim()}
              className="w-full py-3 rounded-xl bg-[#0c3b2e] hover:bg-[#12503f] text-white font-bold text-sm cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              提交建议给作者
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
