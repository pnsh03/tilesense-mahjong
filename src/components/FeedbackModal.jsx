import React, { useState, useEffect } from 'react';
import { copyText } from '../utils/copyText.js';
import { formatDiagnosticsText } from '../utils/diagnostics.js';

const CATEGORIES = [
  { id: 'rule_bug', label: '算番 / 规则有出入' },
  { id: 'learn_ux', label: '入门教学没看懂' },
  { id: 'mobile_ux', label: '手机排版 / 操作卡手' },
  { id: 'feature', label: '其他建议 / 想要功能' },
];

export default function FeedbackModal({
  open,
  rulePack,
  activeTab,
  initialCategory = 'rule_bug',
  calcContext = null,
  onClose,
  onToast,
}) {
  const [category, setCategory] = useState(initialCategory);
  const [nickname, setNickname] = useState('');
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedText, setSubmittedText] = useState('');

  useEffect(() => {
    if (open) {
      setCategory(initialCategory || 'rule_bug');
    }
  }, [open, initialCategory]);

  if (!open) return null;

  const catLabel = CATEGORIES.find((c) => c.id === category)?.label || category;
  const diagText = formatDiagnosticsText({ rulePack, activeTab, calcContext });

  function buildFullText() {
    return [
      '【牌感内测反馈】',
      `分类：${catLabel}`,
      `称呼：${nickname.trim() || '牌友'}`,
      `内容：${content.trim() || '（仅附上诊断信息）'}`,
      '--- 诊断上下文 ---',
      diagText,
    ].join('\n');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!content.trim()) return;
    setSubmitting(true);
    const fullText = buildFullText();

    try {
      await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          categoryLabel: catLabel,
          nickname: nickname.trim(),
          content: content.trim(),
          rulePack,
          activeTab,
          diagnostics: diagText,
        }),
      }).catch(() => null);
      setSubmittedText(fullText);
      onToast?.('反馈已整理好，点按钮复制发微信即可', 'success');
    } finally {
      setSubmitting(false);
    }
  }

  function handleCopy(textToCopy) {
    copyText(textToCopy).then((ok) => {
      onToast?.(
        ok ? '已复制（含手牌与版本诊断信息），直接粘微信发给作者' : '复制失败，请长按上方文字复制',
        ok ? 'success' : 'error'
      );
    });
  }

  function resetAndClose() {
    setSubmittedText('');
    setContent('');
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
      <div className="bg-white border border-[#e7e9ec] rounded-xl max-w-md w-full p-5 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-[15px] font-bold text-[#191919]">内测反馈 / 规则报错</h3>
          <button
            type="button"
            onClick={resetAndClose}
            className="text-xs text-[#888888] hover:text-[#191919] px-1.5 py-0.5 cursor-pointer"
          >
            关闭
          </button>
        </div>

        {submittedText ? (
          <div className="space-y-3 text-xs">
            <div className="text-[#155e43] font-semibold">已生成带手牌与版本上下文的反馈文本：</div>
            <pre className="bg-[#f7f8fa] border border-[#e7e9ec] rounded-lg p-3 whitespace-pre-wrap font-sans text-[#333333] max-h-52 overflow-y-auto">
              {submittedText}
            </pre>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleCopy(submittedText)}
                className="flex-1 py-2 rounded-lg bg-[#155e43] text-white font-semibold cursor-pointer"
              >
                一键复制发微信
              </button>
              <button
                type="button"
                onClick={resetAndClose}
                className="px-4 py-2 rounded-lg border border-[#dcdfe6] text-[#555555] cursor-pointer"
              >
                完成
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-1.5">
              {CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategory(c.id)}
                  className={`px-2.5 py-1.5 rounded-lg border text-left font-medium cursor-pointer ${
                    category === c.id
                      ? 'bg-[#eef6f2] text-[#155e43] border-[#9fd0bc]'
                      : 'bg-[#fafafa] text-[#555555] border-[#e7e9ec]'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <textarea
              required
              rows={3}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="直接写哪里算错了、哪里没看懂，或者你们本地的规则口径…"
              className="w-full px-3 py-2 rounded-lg border border-[#dcdfe6] text-xs outline-none focus:border-[#155e43] resize-none"
            />

            <input
              type="text"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="称呼（选填）"
              className="w-full px-3 py-1.5 rounded-lg border border-[#dcdfe6] text-xs outline-none focus:border-[#155e43]"
            />

            <div className="rounded-lg bg-[#f7f8fa] border border-[#ebedf0] p-2.5 text-[11px] text-[#666666] whitespace-pre-line">
              <div className="font-semibold text-[#444444] mb-1">将自动附带以下上下文（方便复现）：</div>
              {diagText}
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={submitting || !content.trim()}
                className="flex-1 py-2 rounded-lg bg-[#155e43] text-white font-semibold disabled:opacity-45 cursor-pointer"
              >
                {submitting ? '整理中…' : '生成反馈发微信'}
              </button>
              <button
                type="button"
                onClick={() => handleCopy(buildFullText())}
                className="px-3 py-2 rounded-lg border border-[#dcdfe6] text-[#444444] cursor-pointer"
              >
                直接复制诊断
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
