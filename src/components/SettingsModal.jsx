import React, { useState } from 'react';

export default function SettingsModal({
  open,
  showCodes = false,
  onToggleShowCodes,
  apiConfig,
  onSave,
  onClose,
}) {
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
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
      <div className="bg-white border border-[#e7e9ec] rounded-xl max-w-sm w-full p-5 shadow-xl relative">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-[15px] text-[#191919]">设置</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-xs text-[#888888] hover:text-[#191919] cursor-pointer px-1.5 py-0.5"
          >
            关闭
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4 text-xs">
          {/* Tile code toggle */}
          <div className="flex items-center justify-between py-2.5 border-b border-[#f0f2f4]">
            <div>
              <div className="font-medium text-[#191919]">牌面角标 (1m/5p)</div>
              <div className="text-[11px] text-[#888888] mt-0.5">在牌左上角显示英文简写</div>
            </div>
            <button
              type="button"
              onClick={onToggleShowCodes}
              className={`px-3 py-1 rounded-md font-medium cursor-pointer ${
                showCodes ? 'bg-[#155e43] text-white' : 'bg-[#f0f2f4] text-[#555555]'
              }`}
            >
              {showCodes ? '已开启' : '已关闭'}
            </button>
          </div>

          {/* Optional BYOK AI config */}
          <div className="space-y-2.5">
            <div className="font-medium text-[#191919]">自定义解析接口（选填）</div>
            <label className="block">
              <span className="text-[#666666]">Base URL</span>
              <input
                type="text"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#dcdfe6] font-mono outline-none focus:border-[#155e43]"
              />
            </label>
            <label className="block">
              <span className="text-[#666666]">Model</span>
              <input
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#dcdfe6] font-mono outline-none focus:border-[#155e43]"
              />
            </label>
            <label className="block">
              <span className="text-[#666666]">API Key（仅存本机浏览器）</span>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="sk-..."
                className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#dcdfe6] font-mono outline-none focus:border-[#155e43]"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg border border-[#dcdfe6] text-[#555555] cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-[#155e43] text-white font-semibold cursor-pointer"
            >
              保存
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
