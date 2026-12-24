import React, { useState } from 'react';
import { X, KeyRound } from 'lucide-react';

export default function SettingsModal({ open, lang, apiConfig, onSave, onClose }) {
  const [baseUrl, setBaseUrl] = useState(apiConfig?.baseUrl || 'https://api.deepseek.com/v1');
  const [apiKey, setApiKey] = useState(apiConfig?.apiKey || '');
  const [model, setModel] = useState(apiConfig?.model || 'deepseek-chat');

  if (!open) return null;

  function handleSave(e) {
    e.preventDefault();
    onSave({ baseUrl: baseUrl.trim(), apiKey: apiKey.trim(), model: model.trim() });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-[#e4dfd3] rounded-3xl max-w-md w-full p-6 shadow-2xl relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-[#6a7a73] hover:bg-[#f4f0e6] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-emerald-700" />
            <h3 className="font-bold text-base text-[#182620]">
              {lang === 'zh' ? 'AI 教练接口配置（可选 BYOK）' : 'AI Coach API Settings (Optional BYOK)'}
            </h3>
          </div>
          <p className="text-xs text-[#5d6d66] leading-relaxed">
            {lang === 'zh'
              ? '不填 Key 也可免费使用 100% 确定性教练解析。填入任意 OpenAI 兼容 Key（如 DeepSeek / Gemini / OpenAI）可解锁自由追问，Key 仅保存在你的本地浏览器中。'
              : 'Works 100% deterministically with no key. Optionally add an OpenAI-compatible key (DeepSeek / Gemini / OpenAI) for conversational follow-up Q&A. Stored locally in your browser only.'}
          </p>

          <div className="space-y-2.5 text-xs">
            <label className="block">
              <span className="font-semibold text-[#33443c]">Base URL</span>
              <input
                type="text"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-[#dcd5c5] font-mono outline-none focus:border-emerald-700"
              />
            </label>
            <label className="block">
              <span className="font-semibold text-[#33443c]">Model</span>
              <input
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-[#dcd5c5] font-mono outline-none focus:border-emerald-700"
              />
            </label>
            <label className="block">
              <span className="font-semibold text-[#33443c]">API Key</span>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="sk-..."
                className="mt-1 w-full px-3 py-2 rounded-xl border border-[#dcd5c5] font-mono outline-none focus:border-emerald-700"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold border border-[#dcd5c5] cursor-pointer"
            >
              {lang === 'zh' ? '取消' : 'Cancel'}
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#0c3b2e] text-white cursor-pointer"
            >
              {lang === 'zh' ? '保存配置' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
