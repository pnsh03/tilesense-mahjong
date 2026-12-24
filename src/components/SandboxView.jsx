import React, { useState, useMemo, useEffect } from 'react';
import { Microscope, Trash2, Sparkles, Loader2, Lock, Compass } from 'lucide-react';
import MahjongTile from './MahjongTile.jsx';
import CoachText from './CoachText.jsx';
import { FeatureGuideStrip } from './HelpGuide.jsx';
import { parseHand, formatHand, tileName, tileShortLabel } from '../engine/tiles.js';
import { analyzeHand14 } from '../engine/analyzer.js';
import { buildDeterministicExplanation } from '../engine/explainer.js';
import {
  analyzeSichuanDingque,
  analyzeSichuanHand14,
  analyzeGuangdongHand14,
  buildChineseExplanation,
} from '../engine/chinese.js';

const SAMPLES_BY_RULE = {
  sichuan: [
    { labelZh: '开局三门定缺测试', labelEn: 'Opening Dingque Test', hand: '23456m23456p78p39s' },
    { labelZh: '带根龙七对胚胎', labelEn: 'Quad (Gen) 7-Pairs', hand: '222234p556677s89s' },
    { labelZh: '清一色 14 张大叫', labelEn: 'Full Flush 14 Tiles', hand: '222345678m45678m' },
  ],
  guangdong: [
    { labelZh: '混一色取舍', labelEn: 'Half Flush Choice', hand: '22345m678m111z55z9p' },
    { labelZh: '碰碰胡冲刺', labelEn: 'All Triplets Sprint', hand: '333m555p777s22p66z4m' },
    { labelZh: '十三幺十三面', labelEn: '13 Orphans Wait', hand: '19m19p19s123456z5m7z' },
  ],
  riichi: [
    { labelZh: '复合一向听', labelEn: '1-Shanten Complex', hand: '2345m3456p5678s22z' },
    { labelZh: '清一色 14 张', labelEn: 'Pure Flush 14 Tiles', hand: '222345678m45678m' },
    { labelZh: '七对 vs 顺子', labelEn: '7 Pairs vs Regular', hand: '112233m4455p6678s' },
  ],
};

export default function SandboxView({
  rulePack = 'sichuan',
  lang,
  showCodes,
  apiConfig,
  aiUsesLeft,
  onConsumeAiUse,
  onOpenWaitlist,
  onOpenGlossary,
  onToast,
}) {
  const samples = SAMPLES_BY_RULE[rulePack] || SAMPLES_BY_RULE.sichuan;
  const [tiles, setTiles] = useState(() => parseHand(samples[0].hand).tiles);
  const [inputStr, setInputStr] = useState(samples[0].hand);
  const [voidSuit, setVoidSuit] = useState('auto');
  const [err, setErr] = useState('');
  const [selectedDiscard, setSelectedDiscard] = useState(null);
  const [aiReply, setAiReply] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => {
    const first = (SAMPLES_BY_RULE[rulePack] || SAMPLES_BY_RULE.sichuan)[0];
    setTiles(parseHand(first.hand).tiles);
    setInputStr(first.hand);
    setVoidSuit('auto');
    setErr('');
    setSelectedDiscard(null);
    setAiReply(null);
  }, [rulePack]);

  const counts = useMemo(() => {
    const c = new Array(34).fill(0);
    for (const t of tiles) c[t]++;
    return c;
  }, [tiles]);

  const dingque = useMemo(() => {
    if (rulePack !== 'sichuan' || tiles.length !== 14) return null;
    try {
      return analyzeSichuanDingque(counts);
    } catch {
      return null;
    }
  }, [rulePack, counts, tiles.length]);

  const effectiveVoidSuit =
    rulePack === 'sichuan'
      ? voidSuit === 'auto'
        ? dingque?.recommendedSuit || 's'
        : voidSuit
      : null;

  const analysis = useMemo(() => {
    if (tiles.length !== 14) return null;
    try {
      if (rulePack === 'sichuan') return analyzeSichuanHand14(counts, effectiveVoidSuit);
      if (rulePack === 'guangdong') return analyzeGuangdongHand14(counts);
      return analyzeHand14(counts);
    } catch {
      return null;
    }
  }, [counts, tiles.length, rulePack, effectiveVoidSuit]);

  const activeDiscard =
    selectedDiscard !== null && counts[selectedDiscard] > 0
      ? selectedDiscard
      : analysis?.candidates?.[0]?.discard ?? null;

  const deterministicText = useMemo(() => {
    if (!analysis || activeDiscard === null) return '';
    if (rulePack === 'riichi') {
      return buildDeterministicExplanation({ analysis, chosenDiscard: activeDiscard, lang });
    }
    return buildChineseExplanation({ analysis, chosenDiscard: activeDiscard, lang });
  }, [analysis, activeDiscard, lang, rulePack]);

  function handleNotationChange(str) {
    setInputStr(str);
    setAiReply(null);
    if (!str.trim()) {
      setTiles([]);
      setErr('');
      return;
    }
    const p = parseHand(str);
    if (p.error) {
      setErr(p.error);
      return;
    }
    if (rulePack === 'sichuan' && p.tiles.some((id) => id >= 27)) {
      setErr('四川麻将不含字牌（东南西北中发白），仅支持万(m)/筒(p)/条(s)');
      return;
    }
    if (p.tiles.length > 14) {
      setErr(lang === 'zh' ? '最多 14 张手牌' : 'Maximum 14 tiles');
      return;
    }
    setErr('');
    setTiles(p.tiles);
    setSelectedDiscard(null);
  }

  function addTile(id) {
    if (tiles.length >= 14 || counts[id] >= 4) return;
    const next = [...tiles, id].sort((a, b) => a - b);
    setTiles(next);
    setInputStr(formatHand(next));
    setErr('');
    setAiReply(null);
  }

  function removeAt(idx) {
    const next = tiles.filter((_, i) => i !== idx);
    setTiles(next);
    setInputStr(formatHand(next));
    setErr('');
    setAiReply(null);
  }

  async function askAi() {
    if (!analysis) return;
    if (aiUsesLeft <= 0 && !apiConfig?.apiKey) {
      onOpenWaitlist('sandbox_ai');
      return;
    }
    setAiLoading(true);
    try {
      const top5 = analysis.candidates.slice(0, 5).map((c) => ({
        discard: c.discardCode,
        shanten: c.shanten,
        ukeireTotal: c.ukeireTotal,
        ukeireTiles: c.ukeireTiles.map((u) => `${u.code}(${u.remaining})`).join(', '),
      }));
      const res = await fetch('/api/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lang,
          rulePack,
          handNotation: inputStr,
          deterministicText,
          mathPayload: JSON.stringify(
            { rule: rulePack, voidSuit: effectiveVoidSuit, hand: inputStr, comparedDiscard: tileName(activeDiscard, lang), topCandidates: top5 },
            null,
            2
          ),
          apiConfig,
        }),
      });
      const data = await res.json();
      setAiReply(data);
      if (!apiConfig?.apiKey) onConsumeAiUse();
    } catch (e) {
      onToast(e.message, 'error');
    } finally {
      setAiLoading(false);
    }
  }

  const keyboardRows =
    rulePack === 'sichuan'
      ? [[0, 9], [9, 18], [18, 27]]
      : [[0, 9], [9, 18], [18, 27], [27, 34]];

  return (
    <div className="space-y-5">
      <FeatureGuideStrip
        title={rulePack === 'sichuan' ? '怎么用「定缺 + 自由牌效」测自己的牌？' : '怎么用「自由手牌分析」测自己的牌？'}
        steps={
          rulePack === 'sichuan'
            ? ['点「清空」，直接在下方麻将键盘点满你手里摸到的 14 张牌（或点上方示例体验）', '中间卡片会自动对比「缺万 / 缺筒 / 缺条」哪种最划算，也可以点选你实际定的缺', '下方立刻排出切哪张牌进张最多，点击任意一行看右侧人话拆解']
            : ['点「清空」，直接在下方麻将键盘点满你手里摸到的 14 张牌', '凑满 14 张后，下方自动按听牌速度与有效进张数从高到低排行', '点击排行中的任意一种切牌，右侧立即给出对应的教练拆解与对比']
        }
        tip="小技巧：点击绿桌上的牌即可移除；输入框也支持直接粘贴简写（如 23456m23456p78p39s）。"
        onOpenGlossary={onOpenGlossary}
      />

      <div className="bg-white border border-[#e4dfd3] rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Microscope className="w-5 h-5 text-emerald-700" />
            <h2 className="font-bold text-base sm:text-lg text-[#182620]">
              {rulePack === 'sichuan'
                ? '川麻定缺决策 + 14 张自由牌效分析仪'
                : rulePack === 'guangdong'
                  ? '广东麻将 14 张自由牌效分析仪'
                  : lang === 'zh'
                    ? '立直日麻 14 张自由牌效分析仪'
                    : 'Free 14-Tile Hand Efficiency Sandbox'}
            </h2>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {samples.map((s) => (
              <button
                key={s.hand}
                type="button"
                onClick={() => handleNotationChange(s.hand)}
                className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[#f4f0e6] hover:bg-[#e8e2d2] text-[#283931] cursor-pointer"
              >
                {lang === 'zh' ? s.labelZh : s.labelEn}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2 items-center">
          <input
            type="text"
            value={inputStr}
            onChange={(e) => handleNotationChange(e.target.value)}
            placeholder={rulePack === 'sichuan' ? '输入 14 张手牌，如 23456m23456p78p39s' : '输入 14 张手牌，如 22345m678m111z55z9p'}
            className="flex-1 min-w-[230px] font-mono text-sm px-3.5 py-2 rounded-xl border border-[#dcd5c5] bg-[#fcfbf8] outline-none focus:border-emerald-700"
          />
          <button
            type="button"
            onClick={() => handleNotationChange('')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-[#dcd5c5] hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {lang === 'zh' ? '清空' : 'Clear'}
          </button>
        </div>
        {err && <p className="text-xs text-rose-600 font-medium">{err}</p>}

        {/* Current Rack */}
        <div className="rounded-2xl bg-[#0e4233] p-4 text-white">
          <div className="text-xs text-emerald-100/85 mb-3 flex justify-between">
            <span>
              {lang === 'zh'
                ? `已选 ${tiles.length}/14 张（点击手牌可移除）`
                : `${tiles.length}/14 tiles (click any tile to remove)`}
            </span>
            {tiles.length < 14 && (
              <span className="text-amber-300 font-semibold">
                {lang === 'zh' ? `还差 ${14 - tiles.length} 张` : `Add ${14 - tiles.length} more`}
              </span>
            )}
          </div>
          <div className="grid grid-cols-7 gap-1 sm:flex sm:flex-wrap sm:items-center sm:justify-center sm:gap-1.5 min-h-[70px]">
            {tiles.map((id, idx) => (
              <MahjongTile
                key={`${id}-${idx}`}
                tileId={id}
                size="sm"
                fluid
                showCode={showCodes}
                highlight={analysis?.optimalDiscards?.includes(id) ? 'optimal' : ''}
                onClick={() => removeAt(idx)}
              />
            ))}
          </div>
        </div>

        {/* Sichuan Opening Dingque 3-Way Deterministic Comparison */}
        {rulePack === 'sichuan' && dingque && (
          <div className="rounded-2xl bg-[#f9f6ef] border border-[#e3dccb] p-4 space-y-2.5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#182620]">
                <Compass className="w-4 h-4 text-emerald-700" />
                <span>川麻开局定缺决策对比（点击切换你的实际定缺花色）</span>
              </div>
              <span className="text-[11px] text-emerald-700 font-semibold">
                算法推荐：{dingque.options[0].labelZh}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {dingque.options.map((opt) => {
                const isRec = opt.suit === dingque.recommendedSuit;
                const isActive = opt.suit === effectiveVoidSuit;
                return (
                  <button
                    key={opt.suit}
                    type="button"
                    onClick={() => {
                      setVoidSuit(opt.suit);
                      setSelectedDiscard(null);
                      setAiReply(null);
                    }}
                    className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                      isActive
                        ? 'bg-emerald-50 border-emerald-600 ring-1 ring-emerald-600'
                        : 'bg-white border-[#e0d9c8] hover:bg-[#f4f0e6]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-[#182620]">{opt.labelZh}</span>
                      {isRec && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-600 text-white">
                          推荐定缺
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[#54645d] mt-1">
                      需打掉 <strong>{opt.voidCount}</strong> 张 · 打后 {opt.bestShanten === 0 ? '直接下叫' : `${opt.bestShanten} 向听`} · 进张{' '}
                      <strong>{opt.bestUkeire}</strong> 枚
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Visual Picker */}
        <div className="rounded-xl border border-[#e6e0d2] bg-[#faf8f3] p-3 space-y-2">
          <div className="text-xs font-semibold text-[#475850]">
            {lang === 'zh' ? '点击选牌快速拼装 14 张手牌：' : 'Click tiles below to build any 14-tile hand:'}
          </div>
          {keyboardRows.map(([start, end]) => (
            <div key={start} className="grid grid-cols-9 gap-1 sm:flex sm:flex-wrap sm:gap-1.5">
              {Array.from({ length: end - start }, (_, i) => {
                const id = start + i;
                const disabled = tiles.length >= 14 || counts[id] >= 4;
                return (
                  <div key={id} className={disabled ? 'opacity-35' : ''}>
                    <MahjongTile
                      tileId={id}
                      size="xs"
                      fluid
                      showCode={showCodes}
                      disabled={disabled}
                      onClick={() => addTile(id)}
                    />
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {analysis && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-white border border-[#e4dfd3] rounded-2xl overflow-hidden shadow-xs">
            <div className="px-4 py-3 bg-[#f9f6ef] border-b border-[#e4dfd3] flex items-center justify-between">
              <h3 className="font-bold text-sm text-[#182620]">
                {lang === 'zh' ? '实时切牌牌效排行（点击任意行切换教练对比）' : 'Instant Discard Ranking'}
              </h3>
            </div>
            <div className="divide-y divide-[#eee9dc]">
              {analysis.candidates.map((c, idx) => (
                <button
                  key={c.discard}
                  type="button"
                  onClick={() => {
                    setSelectedDiscard(c.discard);
                    setAiReply(null);
                  }}
                  className={`w-full text-left p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition cursor-pointer ${
                    c.discard === activeDiscard ? 'bg-emerald-50/75' : 'hover:bg-[#faf8f2]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-mono font-bold text-[#7c8a83] w-4">#{idx + 1}</span>
                    <MahjongTile tileId={c.discard} size="xs" showCode={showCodes} />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-sm">{tileName(c.discard, lang)}</span>
                        {c.isOptimal && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-600 text-white">
                            {lang === 'zh' ? '最优' : 'BEST'}
                          </span>
                        )}
                        {c.mustCutVoidViolation && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-600 text-white">
                            未先打缺
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#54645d]">
                        {c.shanten === 0
                          ? lang === 'zh'
                            ? '听牌'
                            : 'Tenpai'
                          : lang === 'zh'
                            ? `${c.shanten} 向听`
                            : `${c.shanten}-shanten`}{' '}
                        · <strong>{c.ukeireTotal}</strong> {lang === 'zh' ? `枚 (${c.ukeireTypes}种)` : `tiles`}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1 sm:justify-end">
                    {c.ukeireTiles.slice(0, 8).map((u) => (
                      <span
                        key={u.tile}
                        className="px-1.5 py-0.5 rounded bg-[#f4f0e6] border border-[#e2dccd] text-[11px] font-mono"
                      >
                        {tileShortLabel(u.tile, lang)}×{u.remaining}
                      </span>
                    ))}
                    {c.ukeireTiles.length > 8 && (
                      <span className="text-[11px] text-[#6d7c75] self-center px-1">
                        +{c.ukeireTiles.length - 8}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-[#e4dfd3] rounded-2xl p-5 shadow-xs space-y-4 h-fit">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-[#182620] flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-500" />
                {lang === 'zh' ? '教练拆解对比' : 'Grounded Coach Breakdown'}
              </h3>
              <button
                type="button"
                disabled={aiLoading}
                onClick={askAi}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#0c3b2e] hover:bg-[#12503f] text-white cursor-pointer"
              >
                {aiLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : aiUsesLeft <= 0 && !apiConfig?.apiKey ? (
                  <Lock className="w-3.5 h-3.5 text-amber-300" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                )}
                {lang === 'zh' ? 'AI 深度人话' : 'AI Explain'}
              </button>
            </div>
            <div className="rounded-xl bg-[#f9f6ef] border border-[#e6e0d2] p-4">
              <CoachText text={aiReply ? aiReply.text : deterministicText} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
