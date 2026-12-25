import React, { useState, useMemo, useEffect } from 'react';
import MahjongTile from './MahjongTile.jsx';
import { parseHand, formatHand } from '../engine/tiles.js';
import {
  scoreSichuanHand,
  scoreGuangdongHand,
  analyzeHandWaits13,
  analyzeNonWinning14,
} from '../engine/chinese.js';
import { trackEvent } from '../utils/diagnostics.js';

const SC_PRESETS = [
  {
    id: 'sc-ql7',
    label: '清龙七对',
    hand: '11112233445566m',
    opts: { isTsumo: true, hasOpenMeld: false, tsumoMode: 'jiafan', extraGen: 0, isGangKai: false, isHaiDi: false, isJinGou: false, baseStake: 1, maxFan: 5 },
  },
  {
    id: 'sc-jd',
    label: '将对258',
    hand: '222555888m22255p',
    opts: { isTsumo: false, hasOpenMeld: false, tsumoMode: 'jiafan', extraGen: 0, isGangKai: false, isHaiDi: false, isJinGou: false, baseStake: 1, maxFan: 4 },
  },
  {
    id: 'sc-wait13',
    label: '13张查听牌',
    hand: '123456789m2355p',
    opts: { isTsumo: true, hasOpenMeld: false, tsumoMode: 'jiafan', extraGen: 0, isGangKai: false, isHaiDi: false, isJinGou: false, baseStake: 1, maxFan: 4 },
  },
];

const GD_PRESETS = [
  {
    id: 'gd-hp',
    label: '混一色碰碰胡',
    hand: '111333555m111z55z',
    opts: { isTsumo: true, hasOpenMeld: false, baseStake: 1, maxFan: 8, horseCount: 4, horseHitCount: 2, horseMode: 'per_horse_double' },
  },
  {
    id: 'gd-qph',
    label: '清一色平胡',
    hand: '123456789p234p88p',
    opts: { isTsumo: true, hasOpenMeld: false, baseStake: 2, maxFan: 8, horseCount: 4, horseHitCount: 1, horseMode: 'per_horse_double' },
  },
  {
    id: 'gd-wait13',
    label: '13张查听牌',
    hand: '123m456p789s2355p',
    opts: { isTsumo: true, hasOpenMeld: false, baseStake: 1, maxFan: 8, horseCount: 4, horseHitCount: 0, horseMode: 'per_horse_double' },
  },
];

export default function CnScoreCalcView({
  rulePack,
  showCodes,
  externalDraft,
  onClearDraft,
  onSendToLedger,
  onReportRuleBug,
  onContextChange,
}) {
  const isSichuan = rulePack === 'sichuan';
  const presets = isSichuan ? SC_PRESETS : GD_PRESETS;

  const [tiles, setTiles] = useState(() => parseHand(presets[0].hand).tiles);
  const [notationInput, setNotationInput] = useState(presets[0].hand);
  const [opts, setOpts] = useState(presets[0].opts);
  const [parseError, setParseError] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [isDemoHand, setIsDemoHand] = useState(true);

  useEffect(() => {
    const first = isSichuan ? SC_PRESETS[0] : GD_PRESETS[0];
    setTiles(parseHand(first.hand).tiles);
    setNotationInput(first.hand);
    setOpts(first.opts);
    setParseError('');
    setIsDemoHand(true);
  }, [isSichuan]);

  // Apply hand pushed from ① 怎么胡 pattern gallery
  useEffect(() => {
    if (!externalDraft?.hand) return;
    const p = parseHand(externalDraft.hand);
    if (!p.error) {
      setTiles(p.tiles);
      setNotationInput(externalDraft.hand);
      setOpts((prev) => ({ ...prev, ...(externalDraft.opts || {}) }));
      setParseError('');
      setIsDemoHand(false);
    }
    onClearDraft?.();
  }, [externalDraft, onClearDraft]);

  const counts = useMemo(() => {
    const c = new Array(34).fill(0);
    for (const t of tiles) c[t]++;
    return c;
  }, [tiles]);

  const result = useMemo(() => {
    if (tiles.length !== 14) return null;
    return isSichuan ? scoreSichuanHand(counts, opts) : scoreGuangdongHand(counts, opts);
  }, [counts, tiles.length, opts, isSichuan]);

  const wait13 = useMemo(() => {
    if (tiles.length !== 13) return null;
    return analyzeHandWaits13(counts.slice(), rulePack, { hasOpenMeld: opts.hasOpenMeld });
  }, [counts, tiles.length, rulePack, opts.hasOpenMeld]);

  const nonWin14 = useMemo(() => {
    if (tiles.length !== 14 || result?.valid) return null;
    return analyzeNonWinning14(counts.slice(), rulePack);
  }, [counts, tiles.length, result?.valid, rulePack]);

  useEffect(() => {
    if (result?.valid && !isDemoHand) {
      trackEvent('calc_success', `${rulePack}:${result.effectiveFan}f`);
    } else if (wait13?.status === 'tenpai' && !isDemoHand) {
      trackEvent('wait_preview', `${rulePack}:${wait13.waits.length}w`);
    }
  }, [result?.valid, result?.effectiveFan, wait13?.status, wait13?.waits?.length, rulePack, isDemoHand]);

  useEffect(() => {
    const summary = result?.valid
      ? `${result.effectiveFan}番 ${result.multiplier}倍 ${result.isTsumo ? `自摸每家${result.perPayer}` : `点炮${result.perPayer}`} (${result.items.map((i) => i.zh).join('+')})`
      : wait13?.status === 'tenpai'
        ? `13张听牌：${wait13.waits.map((w) => w.label).join('、')}`
        : result?.reasonZh || `当前 ${tiles.length} 张`;
    onContextChange?.({
      handText: formatHand(tiles),
      tileCount: tiles.length,
      summary,
      opts,
    });
  }, [tiles, result, wait13, opts, onContextChange]);

  function applyNotation(str) {
    setNotationInput(str);
    if (!str.trim()) {
      setTiles([]);
      setParseError('');
      return;
    }
    const p = parseHand(str);
    if (p.error) {
      setParseError(p.error);
      return;
    }
    if (p.tiles.length > 14) {
      setParseError('最多 14 张');
      return;
    }
    setParseError('');
    setTiles(p.tiles);
    setIsDemoHand(false);
  }

  function addTile(id) {
    if (tiles.length >= 14 || counts[id] >= 4) return;
    const next = [...tiles, id].sort((a, b) => a - b);
    setTiles(next);
    setNotationInput(formatHand(next));
    setParseError('');
    setIsDemoHand(false);
  }

  function removeTileAt(idx) {
    const next = tiles.filter((_, i) => i !== idx);
    setTiles(next);
    setNotationInput(formatHand(next));
    setParseError('');
    setIsDemoHand(false);
  }

  function loadPreset(preset) {
    setTiles(parseHand(preset.hand).tiles);
    setNotationInput(preset.hand);
    setOpts(preset.opts);
    setParseError('');
    setIsDemoHand(true);
  }

  const horseCount = opts.horseCount ?? 4;
  const horseHitCount = Math.min(opts.horseHitCount ?? 0, horseCount);

  const keyboardRows = isSichuan
    ? [
        { label: '万', range: [0, 9] },
        { label: '筒', range: [9, 18] },
        { label: '条', range: [18, 27] },
      ]
    : [
        { label: '万', range: [0, 9] },
        { label: '筒', range: [9, 18] },
        { label: '条', range: [18, 27] },
        { label: '字', range: [27, 34] },
      ];

  return (
    <div className="space-y-3">
      {/* Main Pure Calculator Card */}
      <section className="bg-white rounded-xl border border-[#e7e9ec] overflow-hidden">
        {/* Top Utility Strip */}
        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 border-b border-[#f0f2f4]">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <span className="text-xs font-semibold text-[#191919] shrink-0">
              {isSichuan ? '川麻算番' : '广麻算番'}
            </span>
            <span className="text-[#dcdfe6]">|</span>
            {presets.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => loadPreset(p)}
                className="px-2 py-0.5 rounded bg-[#f4f5f7] hover:bg-[#e8eaed] text-[11px] text-[#555555] shrink-0 cursor-pointer"
              >
                {p.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setTiles([]);
              setNotationInput('');
              setParseError('');
              setIsDemoHand(false);
            }}
            className="text-xs font-medium text-[#d93025] hover:opacity-80 shrink-0 cursor-pointer"
          >
            清空
          </button>
        </div>

        {/* Felt Hand Rack */}
        <div className="bg-[#165b42] px-3 py-3 text-white">
          <div className="flex items-center justify-between text-[11px] text-white/80 mb-2">
            <span>
              手牌 <strong className="text-white tabular-nums">{tiles.length}/14</strong>
              {isDemoHand ? (
                <span className="ml-2 px-1.5 py-0.5 rounded bg-white/15 text-amber-200 text-[10px]">
                  示例 · 点清空自选
                </span>
              ) : (
                tiles.length > 0 && <span className="ml-1.5 text-white/60">点牌删除</span>
              )}
            </span>
            {tiles.length === 13 ? (
              <span className="text-amber-200 font-medium">13张实时查听牌</span>
            ) : tiles.length < 13 ? (
              <span className="text-white/75">点13张查听牌 · 14张算番</span>
            ) : null}
          </div>

          <div className="grid grid-cols-7 gap-1 sm:flex sm:flex-wrap sm:items-center sm:justify-center sm:gap-1.5 min-h-[64px]">
            {tiles.length === 0 ? (
              <span className="col-span-7 text-center text-xs text-white/70 self-center">
                点下方牌面：选 13 张实时看听牌，选 14 张秒算番数
              </span>
            ) : (
              tiles.map((id, idx) => (
                <MahjongTile
                  key={`${id}-${idx}`}
                  tileId={id}
                  size="sm"
                  fluid
                  showCode={showCodes}
                  onClick={() => removeTileAt(idx)}
                />
              ))
            )}
          </div>
        </div>

        {/* Live 13-Tile Wait Preview */}
        {wait13 && (
          <div
            className={`px-3.5 py-3 border-b space-y-2 ${
              wait13.status === 'tenpai'
                ? 'bg-[#f7fbf9] border-[#e5efe9]'
                : wait13.status === 'huazhu' || wait13.status === 'invalid'
                  ? 'bg-[#fef2f2] border-[#fee2e2]'
                  : 'bg-[#fafafa] border-[#f0f2f4]'
            }`}
          >
            {wait13.status === 'tenpai' ? (
              <>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="text-sm font-bold text-[#155e43]">
                    已听牌！胡 {wait13.waits.length} 种（约剩 {wait13.totalRemaining} 张）
                  </div>
                  <span className="text-[11px] text-[#6b7b74]">{wait13.estimateNote}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {wait13.waits.map((w) => (
                    <button
                      key={w.tile}
                      type="button"
                      onClick={() => addTile(w.tile)}
                      title={`点一下补上${w.label}直接算番`}
                      className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white border border-[#cde3d7] hover:border-[#155e43] cursor-pointer"
                    >
                      <MahjongTile tileId={w.tile} size="xs" showCode={showCodes} />
                      <div className="text-left">
                        <div className="text-xs font-bold text-[#191919]">{w.label}</div>
                        <div className="text-[10px] text-[#155e43]">剩 {w.remaining} 张</div>
                      </div>
                    </button>
                  ))}
                </div>
                <div className="text-[11px] text-[#6b7b74]">点任意听牌即可补成 14 张直接算番</div>
              </>
            ) : wait13.status === 'huazhu' || wait13.status === 'invalid' ? (
              <div className="text-xs font-medium text-[#b91c1c]">{wait13.reasonZh}</div>
            ) : (
              <div className="text-xs text-[#444444]">
                尚未听牌：<strong>离听牌还差 {wait13.shanten} 步</strong>（需要换 {wait13.shanten} 张牌）。
              </div>
            )}
          </div>
        )}

        {/* Instant 14-Tile Score Result OR Non-Winning Wait Hint */}
        {result &&
          (result.valid ? (
            <div className="px-3.5 py-3 bg-[#f7fbf9] border-b border-[#e5efe9] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="text-2xl font-bold text-[#155e43] tabular-nums">
                      {result.isTsumo ? `每家 ${result.perPayer} 分` : `点炮 ${result.perPayer} 分`}
                    </span>
                    <span className="text-xs text-[#5b6b64] tabular-nums">
                      {result.effectiveFan === 0 ? '底番' : `${result.effectiveFan}番`} · {result.multiplier}倍
                      {result.isTsumo ? ` · 共赢 ${result.totalWin}` : ''}
                    </span>
                    {result.capped && (
                      <span className="text-[11px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-medium">
                        已封顶({result.rawFan}番)
                      </span>
                    )}
                  </div>
                </div>

                {onSendToLedger && (
                  <button
                    type="button"
                    onClick={() => onSendToLedger(result)}
                    className="px-3 py-1.5 rounded-lg bg-[#155e43] hover:bg-[#104c36] text-white text-xs font-semibold cursor-pointer shrink-0"
                  >
                    记入账本 →
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-1">
                {result.items.map((it, idx) => (
                  <span
                    key={idx}
                    className="px-2 py-0.5 rounded bg-white border border-[#dce6e0] text-[11px] text-[#2b3a33]"
                  >
                    {it.zh} <strong className="text-[#155e43]">{it.fan > 0 ? `+${it.fan}` : '底番'}</strong>
                  </span>
                ))}
                {!isSichuan && result.horseHitCount > 0 && (
                  <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-[11px] font-medium text-amber-900">
                    中{result.horseHitCount}马 {opts.horseMode === 'per_horse_double' ? `×${1 + result.horseHitCount}` : `+${result.horseHitCount * (opts.baseStake || 1)}`}
                  </span>
                )}
              </div>

              {Array.isArray(result.groups) && result.groups.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#e5efe9]">
                  <span className="text-[11px] text-[#7a8a82] mr-0.5">拆牌</span>
                  {result.groups.map((grp, gIdx) => (
                    <div
                      key={gIdx}
                      className="inline-flex items-center gap-0.5 bg-white px-1 py-0.5 rounded border border-[#e2e8e4]"
                    >
                      {grp.map((tid, tIdx) => (
                        <MahjongTile key={`${gIdx}-${tIdx}`} tileId={tid} size="xs" showCode={showCodes} />
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="px-3.5 py-2.5 bg-[#fef2f2] border-b border-[#fee2e2] space-y-1.5 text-xs">
              <div className="font-medium text-[#b91c1c]">{result.reasonZh}</div>
              {nonWin14?.status === 'one_cut_to_tenpai' && (
                <div className="text-[#33443c] bg-white/90 border border-[#f5d0d0] rounded-lg p-2 space-y-1">
                  <div className="font-semibold text-[#155e43]">
                    还没胡，但打出下面任意 1 张就能直接听牌：
                  </div>
                  {nonWin14.tenpaiCuts.map((c) => (
                    <div key={c.discard} className="text-[11px]">
                      打 <strong>{c.label}</strong> → 听{' '}
                      <strong className="text-[#155e43]">
                        {c.waits.map((w) => w.label).join('、')}
                      </strong>
                      （估算约剩 {c.totalRemaining} 张）
                    </div>
                  ))}
                  <div className="text-[10px] text-[#888888]">{nonWin14.estimateNote}</div>
                </div>
              )}
              {nonWin14?.status === 'huazhu' && (
                <div className="text-[11px] text-[#7f1d1d]">
                  定缺建议：优先 <strong>{nonWin14.recommendedVoidLabel}</strong>，先打出 <strong>{nonWin14.bestDiscardLabel}</strong>。
                </div>
              )}
              {nonWin14?.status === 'not_tenpai' && (
                <div className="text-[11px] text-[#7f1d1d]">
                  当前离听牌还差 <strong>{nonWin14.shanten} 步</strong>（需换 {nonWin14.shanten} 张牌）。
                </div>
              )}
            </div>
          ))}

        {/* Compact Form Controls */}
        <div className="px-3.5 py-2.5 border-b border-[#f0f2f4] flex flex-wrap items-center gap-2 text-xs">
          <div className="inline-flex rounded-lg bg-[#f0f2f4] p-0.5">
            <button
              type="button"
              onClick={() => setOpts((o) => ({ ...o, isTsumo: true }))}
              className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                opts.isTsumo ? 'bg-white text-[#155e43] shadow-2xs' : 'text-[#666666]'
              }`}
            >
              自摸
            </button>
            <button
              type="button"
              onClick={() => setOpts((o) => ({ ...o, isTsumo: false, isGangKai: false }))}
              className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                !opts.isTsumo ? 'bg-white text-[#155e43] shadow-2xs' : 'text-[#666666]'
              }`}
            >
              点炮
            </button>
          </div>

          {!isSichuan && (
            <>
              <label className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#f4f5f7] text-[#333333]">
                <span className="text-[#666666]">买马</span>
                <select
                  value={horseCount}
                  onChange={(e) => {
                    const nextMax = Number(e.target.value);
                    setOpts((o) => ({
                      ...o,
                      horseCount: nextMax,
                      horseHitCount: Math.min(o.horseHitCount ?? 0, nextMax),
                    }));
                  }}
                  className="bg-transparent font-semibold outline-none cursor-pointer"
                >
                  {[2, 4, 6].map((n) => (
                    <option key={n} value={n}>
                      {n}匹
                    </option>
                  ))}
                </select>
              </label>

              <label className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#f4f5f7] text-[#333333]">
                <span className="text-[#666666]">中</span>
                <select
                  value={horseHitCount}
                  onChange={(e) => setOpts((o) => ({ ...o, horseHitCount: Number(e.target.value) }))}
                  className="bg-transparent font-semibold outline-none cursor-pointer"
                >
                  {Array.from({ length: horseCount + 1 }, (_, n) => (
                    <option key={n} value={n}>
                      {n}匹
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}

          <label className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#f4f5f7] text-[#333333]">
            <span className="text-[#666666]">底分</span>
            <input
              type="number"
              min="1"
              max="1000"
              value={opts.baseStake ?? 1}
              onChange={(e) => setOpts((o) => ({ ...o, baseStake: Math.max(1, Number(e.target.value) || 1) }))}
              className="w-10 text-right font-semibold tabular-nums bg-transparent outline-none"
            />
          </label>

          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="ml-auto text-xs text-[#666666] hover:text-[#191919] py-1 cursor-pointer"
          >
            {showAdvanced ? '收起规则 ▲' : '更多规则 ▾'}
          </button>
        </div>

        {/* Collapsible Advanced Options */}
        {showAdvanced && (
          <div className="px-3.5 py-3 bg-[#fafafa] border-b border-[#f0f2f4] space-y-2.5 text-xs">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setOpts((o) => ({ ...o, hasOpenMeld: !o.hasOpenMeld }))}
                className={`px-2.5 py-1 rounded-md border cursor-pointer ${
                  opts.hasOpenMeld
                    ? 'bg-[#155e43] text-white border-[#155e43]'
                    : 'bg-white text-[#444444] border-[#dcdfe6]'
                }`}
              >
                有碰/杠：{opts.hasOpenMeld ? '是' : '否'}
              </button>

              {isSichuan ? (
                <>
                  <button
                    type="button"
                    disabled={!opts.isTsumo}
                    onClick={() =>
                      setOpts((o) => ({ ...o, tsumoMode: o.tsumoMode === 'jiafan' ? 'jiadi' : 'jiafan' }))
                    }
                    className="px-2.5 py-1 rounded-md border bg-white text-[#444444] border-[#dcdfe6] disabled:opacity-40 cursor-pointer"
                  >
                    {opts.tsumoMode === 'jiafan' ? '自摸加番' : '自摸加底'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setOpts((o) => ({ ...o, isGangKai: !o.isGangKai, isTsumo: !o.isGangKai ? true : o.isTsumo }))
                    }
                    className={`px-2.5 py-1 rounded-md border cursor-pointer ${
                      opts.isGangKai
                        ? 'bg-[#155e43] text-white border-[#155e43]'
                        : 'bg-white text-[#444444] border-[#dcdfe6]'
                    }`}
                  >
                    杠上花：{opts.isGangKai ? '是' : '否'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpts((o) => ({ ...o, isJinGou: !o.isJinGou }))}
                    className={`px-2.5 py-1 rounded-md border cursor-pointer ${
                      opts.isJinGou
                        ? 'bg-[#155e43] text-white border-[#155e43]'
                        : 'bg-white text-[#444444] border-[#dcdfe6]'
                    }`}
                  >
                    金钩钓：{opts.isJinGou ? '是' : '否'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpts((o) => ({ ...o, isHaiDi: !o.isHaiDi }))}
                    className={`px-2.5 py-1 rounded-md border cursor-pointer ${
                      opts.isHaiDi
                        ? 'bg-[#155e43] text-white border-[#155e43]'
                        : 'bg-white text-[#444444] border-[#dcdfe6]'
                    }`}
                  >
                    海底捞月：{opts.isHaiDi ? '是' : '否'}
                  </button>
                  <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-[#dcdfe6]">
                    <span className="text-[#666666]">额外杠根</span>
                    <input
                      type="number"
                      min="0"
                      max="4"
                      value={opts.extraGen ?? 0}
                      onChange={(e) => setOpts((o) => ({ ...o, extraGen: Math.max(0, Number(e.target.value) || 0) }))}
                      className="w-8 text-right font-semibold bg-transparent outline-none"
                    />
                  </label>
                  <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-[#dcdfe6]">
                    <span className="text-[#666666]">封顶</span>
                    <select
                      value={opts.maxFan ?? 4}
                      onChange={(e) => setOpts((o) => ({ ...o, maxFan: Number(e.target.value) }))}
                      className="bg-transparent font-semibold outline-none cursor-pointer"
                    >
                      <option value={3}>3番 (8倍)</option>
                      <option value={4}>4番 (16倍)</option>
                      <option value={5}>5番 (32倍)</option>
                      <option value={0}>不封顶</option>
                    </select>
                  </label>
                </>
              ) : (
                <>
                  <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-[#dcdfe6]">
                    <span className="text-[#666666]">算马公式</span>
                    <select
                      value={opts.horseMode || 'per_horse_double'}
                      onChange={(e) => setOpts((o) => ({ ...o, horseMode: e.target.value }))}
                      className="bg-transparent font-semibold outline-none cursor-pointer"
                    >
                      <option value="per_horse_double">每中1马+1倍(线性)</option>
                      <option value="add_base">每中1马+1底</option>
                    </select>
                  </label>
                  <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-[#dcdfe6]">
                    <span className="text-[#666666]">封顶</span>
                    <select
                      value={opts.maxFan ?? 8}
                      onChange={(e) => setOpts((o) => ({ ...o, maxFan: Number(e.target.value) }))}
                      className="bg-transparent font-semibold outline-none cursor-pointer"
                    >
                      <option value={6}>6番</option>
                      <option value={8}>8番</option>
                    </select>
                  </label>
                </>
              )}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[#888888] shrink-0">代码输入</span>
              <input
                type="text"
                value={notationInput}
                onChange={(e) => applyNotation(e.target.value)}
                placeholder="11112233445566m"
                className="flex-1 min-w-0 font-mono text-xs px-2.5 py-1 rounded-md border border-[#dcdfe6] bg-white outline-none focus:border-[#155e43]"
              />
              {parseError && <span className="text-[#d93025] shrink-0">{parseError}</span>}
            </div>
          </div>
        )}

        {/* Tile Keyboard */}
        <div className="p-3 space-y-2 bg-white">
          {keyboardRows.map(({ label, range: [start, end] }) => (
            <div key={label} className="flex items-center gap-1.5">
              <span className="w-4 text-[11px] font-medium text-[#888888] shrink-0">{label}</span>
              <div className="flex-1 grid grid-cols-9 gap-1 sm:flex sm:flex-wrap sm:gap-1.5">
                {Array.from({ length: end - start }, (_, i) => {
                  const id = start + i;
                  const disabled = tiles.length >= 14 || counts[id] >= 4;
                  return (
                    <div key={id} className={disabled ? 'opacity-25' : ''}>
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
            </div>
          ))}
        </div>

        {/* Scope Declaration + Rule Bug Report */}
        <div className="px-3.5 py-2 bg-[#fafafa] border-t border-[#f0f2f4] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#777777]">
          <span>
            {isSichuan
              ? '当前口径：成都血战 · 108张无字 · 缺一门 · 2^n翻倍'
              : '当前口径：广麻推倒胡/鸡平胡 · 136张无花 · 暂不含红中/翻鬼'}
          </span>
          {onReportRuleBug && (
            <button
              type="button"
              onClick={onReportRuleBug}
              className="text-[#155e43] font-medium hover:underline cursor-pointer shrink-0"
            >
              规则不符？报错
            </button>
          )}
        </div>
      </section>

      {/* Minimal Reference Accordion */}
      <details className="bg-white border border-[#e7e9ec] rounded-xl px-3.5 py-3 text-xs text-[#444444]">
        <summary className="font-semibold text-[#191919] cursor-pointer select-none">
          {isSichuan ? '川麻常见番型速查' : '广麻买马方位表（按庄家数）'}
        </summary>
        {isSichuan ? (
          <div className="mt-2.5 pt-2.5 border-t border-[#f0f2f4] space-y-1 text-[#555555]">
            <div><strong>底番 (1倍)</strong>：平胡（缺一门）</div>
            <div><strong>1番 (2倍)</strong>：对对胡、每根 +1 番、金钩钓(+1番)</div>
            <div><strong>2番 (4倍)</strong>：清一色、暗七对、全带幺九</div>
            <div><strong>3番 (8倍)</strong>：清对、龙七对、将对(2/5/8)</div>
            <div><strong>4番 (16倍)</strong>：清七对、清带幺（清龙七对 5番 32倍）</div>
          </div>
        ) : (
          <div className="mt-2.5 pt-2.5 border-t border-[#f0f2f4] grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="p-2 rounded-lg bg-[#f7fbf9] border border-[#e5efe9]">
              <div className="font-semibold text-[#155e43]">东家（庄）</div>
              <div className="font-mono mt-0.5 text-[#444444]">1·5·9·东·中</div>
            </div>
            <div className="p-2 rounded-lg bg-[#f7f8fa] border border-[#ebedf0]">
              <div className="font-semibold">南家（下家）</div>
              <div className="font-mono mt-0.5 text-[#555555]">2·6·南·发</div>
            </div>
            <div className="p-2 rounded-lg bg-[#f7f8fa] border border-[#ebedf0]">
              <div className="font-semibold">西家（对家）</div>
              <div className="font-mono mt-0.5 text-[#555555]">3·7·西·白</div>
            </div>
            <div className="p-2 rounded-lg bg-[#f7f8fa] border border-[#ebedf0]">
              <div className="font-semibold">北家（上家）</div>
              <div className="font-mono mt-0.5 text-[#555555]">4·8·北</div>
            </div>
          </div>
        )}
      </details>
    </div>
  );
}
