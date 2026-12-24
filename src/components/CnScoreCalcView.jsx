import React, { useState, useMemo, useEffect } from 'react';
import { Calculator, Trash2, Sparkles, CheckCircle2, AlertCircle, Trophy } from 'lucide-react';
import MahjongTile from './MahjongTile.jsx';
import { FeatureGuideStrip } from './HelpGuide.jsx';
import TableLedger from './TableLedger.jsx';
import { parseHand, formatHand } from '../engine/tiles.js';
import { scoreSichuanHand, scoreGuangdongHand } from '../engine/chinese.js';

const SC_PRESETS = [
  {
    id: 'sc-ql7',
    labelZh: '清龙七对（5番32倍）',
    labelEn: 'Full Flush Dragon 7 Pairs',
    hand: '11112233445566m',
    opts: { isTsumo: true, tsumoMode: 'jiafan', extraGen: 0, isGangKai: false, isHaiDi: false, isJinGou: false, baseStake: 1, maxFan: 5 },
  },
  {
    id: 'sc-jd',
    labelZh: '将对 258（3番8倍）',
    labelEn: '2/5/8 Triplets (8x)',
    hand: '222555888m22255p',
    opts: { isTsumo: false, tsumoMode: 'jiafan', extraGen: 0, isGangKai: false, isHaiDi: false, isJinGou: false, baseStake: 1, maxFan: 4 },
  },
  {
    id: 'sc-qdd',
    labelZh: '清一色对对胡',
    labelEn: 'Full Flush Triplets',
    hand: '11133355577799s',
    opts: { isTsumo: true, tsumoMode: 'jiafan', extraGen: 0, isGangKai: false, isHaiDi: false, isJinGou: false, baseStake: 2, maxFan: 4 },
  },
  {
    id: 'sc-huazhu',
    labelZh: '三门齐（花猪反例）',
    labelEn: 'Hua Zhu (Invalid 3 Suits)',
    hand: '123m456p789s234p55s',
    opts: { isTsumo: false, tsumoMode: 'jiafan', extraGen: 0, isGangKai: false, isHaiDi: false, isJinGou: false, baseStake: 1, maxFan: 4 },
  },
];

const GD_PRESETS = [
  {
    id: 'gd-hp',
    labelZh: '混一色碰碰胡（4番）',
    labelEn: 'Half Flush + All Triplets',
    hand: '111333555m111z55z',
    opts: { isTsumo: true, baseStake: 1, maxFan: 8, horseHitCount: 2, horseMode: 'per_horse_double' },
  },
  {
    id: 'gd-qph',
    labelZh: '清一色平胡（5番）',
    labelEn: 'Full Flush + Pinghu',
    hand: '123456789p234p88p',
    opts: { isTsumo: true, baseStake: 2, maxFan: 8, horseHitCount: 1, horseMode: 'per_horse_double' },
  },
  {
    id: 'gd-l7',
    labelZh: '豪华七小对（6番）',
    labelEn: 'Luxury 7 Pairs (6 Fan)',
    hand: '22223344p5566s77z',
    opts: { isTsumo: false, baseStake: 1, maxFan: 8, horseHitCount: 0, horseMode: 'per_horse_double' },
  },
  {
    id: 'gd-13',
    labelZh: '十三幺（爆棚）',
    labelEn: 'Thirteen Orphans (Limit)',
    hand: '19m19p19s12345677z',
    opts: { isTsumo: true, baseStake: 1, maxFan: 8, horseHitCount: 2, horseMode: 'per_horse_double' },
  },
];

export default function CnScoreCalcView({ rulePack, lang, showCodes, onOpenGlossary, onToast }) {
  const isSichuan = rulePack === 'sichuan';
  const presets = isSichuan ? SC_PRESETS : GD_PRESETS;

  const [tiles, setTiles] = useState(() => parseHand(presets[0].hand).tiles);
  const [notationInput, setNotationInput] = useState(presets[0].hand);
  const [opts, setOpts] = useState(presets[0].opts);
  const [parseError, setParseError] = useState('');

  useEffect(() => {
    const first = isSichuan ? SC_PRESETS[0] : GD_PRESETS[0];
    setTiles(parseHand(first.hand).tiles);
    setNotationInput(first.hand);
    setOpts(first.opts);
    setParseError('');
  }, [isSichuan]);

  const counts = useMemo(() => {
    const c = new Array(34).fill(0);
    for (const t of tiles) c[t]++;
    return c;
  }, [tiles]);

  const result = useMemo(() => {
    if (tiles.length !== 14) return null;
    return isSichuan ? scoreSichuanHand(counts, opts) : scoreGuangdongHand(counts, opts);
  }, [counts, tiles.length, opts, isSichuan]);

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
      setParseError(lang === 'zh' ? '最多只能输入 14 张牌' : 'Maximum 14 tiles');
      return;
    }
    setParseError('');
    setTiles(p.tiles);
  }

  function addTile(id) {
    if (tiles.length >= 14 || counts[id] >= 4) return;
    const next = [...tiles, id].sort((a, b) => a - b);
    setTiles(next);
    setNotationInput(formatHand(next));
    setParseError('');
  }

  function removeTileAt(idx) {
    const next = tiles.filter((_, i) => i !== idx);
    setTiles(next);
    setNotationInput(formatHand(next));
    setParseError('');
  }

  function loadPreset(preset) {
    setTiles(parseHand(preset.hand).tiles);
    setNotationInput(preset.hand);
    setOpts(preset.opts);
    setParseError('');
  }

  const keyboardRows = isSichuan
    ? [[0, 9], [9, 18], [18, 27]]
    : [[0, 9], [9, 18], [18, 27], [27, 34]];

  return (
    <div className="space-y-5">
      <FeatureGuideStrip
        title={isSichuan ? '怎么用「川麻算番算倍」？' : '怎么用「广麻算番 + 买马」？'}
        steps={
          isSichuan
            ? ['点上方经典牌型直接看效果，或点「清空手牌」后在下方麻将牌盘点击凑满 14 张你的胡牌', '按牌桌约定选好自摸/点炮、加番/加底、额外杠根和封顶档位', '下方自动算出总番数、总倍数、每家应给分数（三门齐自动拦截花猪！）']
            : ['点上方经典牌型体验，或点「清空手牌」后在下方麻将牌盘点出 14 张胡牌', '勾选自摸/点炮、选择实际中了几匹马以及底分和封顶', '下方直接出总番数、中马加倍结果和每家该给多少分，再也不怕算错账']
        }
        tip={
          isSichuan
            ? '小技巧：有碰牌直接把碰出的 3 张一起点进去并开启「有碰/杠副露」；有杠牌按 3 张录入并在「额外杠根」+1。'
            : '范围说明：当前支持传统广东鸡平胡 / 推倒胡与买马（暂不含红中赖子 / 翻鬼万能牌玩法）；有碰/吃请开启「有副露」。'
        }
        onOpenGlossary={onOpenGlossary}
      />

      <div className="bg-white border border-[#e4dfd3] rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calculator className="w-5 h-5 text-emerald-700" />
            <h2 className="font-bold text-base sm:text-lg text-[#182620]">
              {isSichuan
                ? lang === 'zh'
                  ? '四川血战到底 · 算番算倍计算器（含根 / 龙七对 / 封顶）'
                  : 'Sichuan Bloody Mahjong Score & Fan Calculator'
                : lang === 'zh'
                  ? '广东麻将 · 鸡平胡/推倒胡算番 + 买马计算器'
                  : 'Guangdong Mahjong Score + Buy-Horse Calculator'}
            </h2>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {presets.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => loadPreset(p)}
                className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[#f4f0e6] hover:bg-[#e8e2d2] text-[#283931] cursor-pointer"
              >
                {lang === 'zh' ? p.labelZh : p.labelEn}
              </button>
            ))}
          </div>
        </div>

        {/* Notation input */}
        <div className="flex flex-wrap gap-2 items-center">
          <input
            type="text"
            value={notationInput}
            onChange={(e) => applyNotation(e.target.value)}
            placeholder={isSichuan ? '例如 11112233445566m（仅万m/筒p/条s）' : '例如 111333555m111z55z'}
            className="flex-1 min-w-[220px] font-mono text-sm px-3.5 py-2 rounded-xl border border-[#dcd5c5] bg-[#fcfbf8] outline-none focus:border-emerald-700"
          />
          <button
            type="button"
            onClick={() => {
              setTiles([]);
              setNotationInput('');
              setParseError('');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-[#dcd5c5] hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {lang === 'zh' ? '清空手牌' : 'Clear'}
          </button>
        </div>
        {parseError && <p className="text-xs text-rose-600 font-medium">{parseError}</p>}

        {/* Current 14-Tile Hand */}
        <div className="rounded-2xl bg-[#0e4233] p-4 text-white">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-100/85 mb-3">
            <span>
              {lang === 'zh'
                ? `当前手牌 (${tiles.length}/14)：点击任意牌可移除，凑满 14 张实时出番型与点数`
                : `Hand (${tiles.length}/14): Click a tile to remove; scores instantly at 14 tiles`}
            </span>
            <span className="font-mono text-emerald-200/80">{formatHand(tiles)}</span>
          </div>
          <div className="grid grid-cols-7 gap-1 sm:flex sm:flex-wrap sm:items-center sm:justify-center sm:gap-1.5 min-h-[70px]">
            {tiles.length === 0 ? (
              <span className="col-span-7 text-center text-xs text-emerald-200/60 self-center">
                {lang === 'zh' ? '从下方点选 14 张胡牌牌型，或点上方经典示例一键体验' : 'Pick 14 tiles below or click a preset above'}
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

        {/* Rule-Specific Controls */}
        {isSichuan ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <button
              type="button"
              onClick={() => setOpts((o) => ({ ...o, isTsumo: !o.isTsumo, isGangKai: !o.isTsumo ? o.isGangKai : false }))}
              className={`px-3 py-2 rounded-xl font-semibold border whitespace-nowrap cursor-pointer ${
                opts.isTsumo ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-[#f8f5ee] text-[#33443c] border-[#dfd8c8]'
              }`}
            >
              {opts.isTsumo ? '和牌：自摸(3家付)' : '和牌：点炮(1家付)'}
            </button>

            <button
              type="button"
              onClick={() => setOpts((o) => ({ ...o, hasOpenMeld: !o.hasOpenMeld }))}
              className={`px-3 py-2 rounded-xl font-semibold border whitespace-nowrap cursor-pointer ${
                opts.hasOpenMeld ? 'bg-[#0c3b2e] text-amber-300 border-[#0c3b2e]' : 'bg-[#f8f5ee] text-[#33443c] border-[#dfd8c8]'
              }`}
            >
              有碰/杠副露：{opts.hasOpenMeld ? '是' : '否(门清)'}
            </button>

            <button
              type="button"
              disabled={!opts.isTsumo}
              onClick={() =>
                setOpts((o) => ({ ...o, tsumoMode: o.tsumoMode === 'jiafan' ? 'jiadi' : 'jiafan' }))
              }
              className="px-3 py-2 rounded-xl font-semibold border bg-[#f8f5ee] text-[#33443c] border-[#dfd8c8] disabled:opacity-45 whitespace-nowrap cursor-pointer"
            >
              {opts.tsumoMode === 'jiafan' ? '自摸：加 1 番' : '自摸：加 1 底'}
            </button>

            <button
              type="button"
              onClick={() =>
                setOpts((o) => ({
                  ...o,
                  isGangKai: !o.isGangKai,
                  isTsumo: !o.isGangKai ? true : o.isTsumo,
                }))
              }
              className={`px-3 py-2 rounded-xl font-semibold border whitespace-nowrap cursor-pointer ${
                opts.isGangKai ? 'bg-[#0c3b2e] text-amber-300 border-[#0c3b2e]' : 'bg-[#f8f5ee] text-[#33443c] border-[#dfd8c8]'
              }`}
            >
              杠上开花：{opts.isGangKai ? '是(自动自摸)' : '否'}
            </button>

            <button
              type="button"
              onClick={() => setOpts((o) => ({ ...o, isJinGou: !o.isJinGou }))}
              className={`px-3 py-2 rounded-xl font-semibold border whitespace-nowrap cursor-pointer ${
                opts.isJinGou ? 'bg-[#0c3b2e] text-amber-300 border-[#0c3b2e]' : 'bg-[#f8f5ee] text-[#33443c] border-[#dfd8c8]'
              }`}
            >
              金钩钓(大对子)：{opts.isJinGou ? '是' : '否'}
            </button>

            <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#f8f5ee] border border-[#dfd8c8] whitespace-nowrap">
              <span className="text-[#4a5a53]">额外杠根</span>
              <input
                type="number"
                min="0"
                max="4"
                value={opts.extraGen ?? 0}
                onChange={(e) => setOpts((o) => ({ ...o, extraGen: Math.max(0, Number(e.target.value) || 0) }))}
                className="w-10 text-right font-bold bg-transparent outline-none"
              />
            </label>

            <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#f8f5ee] border border-[#dfd8c8] whitespace-nowrap">
              <span className="text-[#4a5a53]">封顶</span>
              <select
                value={opts.maxFan ?? 4}
                onChange={(e) => setOpts((o) => ({ ...o, maxFan: Number(e.target.value) }))}
                className="bg-transparent font-bold outline-none cursor-pointer"
              >
                <option value={3}>3番 (8倍)</option>
                <option value={4}>4番 (16倍)</option>
                <option value={5}>5番 (32倍)</option>
                <option value={0}>不封顶</option>
              </select>
            </label>

            <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#f8f5ee] border border-[#dfd8c8] whitespace-nowrap">
              <span className="text-[#4a5a53]">底分</span>
              <input
                type="number"
                min="1"
                max="1000"
                value={opts.baseStake ?? 1}
                onChange={(e) => setOpts((o) => ({ ...o, baseStake: Math.max(1, Number(e.target.value) || 1) }))}
                className="w-12 text-right font-bold bg-transparent outline-none"
              />
            </label>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2 text-xs">
            <button
              type="button"
              onClick={() => setOpts((o) => ({ ...o, isTsumo: !o.isTsumo }))}
              className={`px-3 py-2 rounded-xl font-semibold border whitespace-nowrap cursor-pointer ${
                opts.isTsumo ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-[#f8f5ee] text-[#33443c] border-[#dfd8c8]'
              }`}
            >
              {opts.isTsumo ? '和牌：自摸(3家付)' : '和牌：点炮(1家付)'}
            </button>

            <button
              type="button"
              onClick={() => setOpts((o) => ({ ...o, hasOpenMeld: !o.hasOpenMeld }))}
              className={`px-3 py-2 rounded-xl font-semibold border whitespace-nowrap cursor-pointer ${
                opts.hasOpenMeld ? 'bg-[#0c3b2e] text-amber-300 border-[#0c3b2e]' : 'bg-[#f8f5ee] text-[#33443c] border-[#dfd8c8]'
              }`}
            >
              有碰/吃副露：{opts.hasOpenMeld ? '是' : '否'}
            </button>

            <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-300 whitespace-nowrap">
              <span className="text-amber-950 font-bold">中马</span>
              <select
                value={opts.horseHitCount ?? 0}
                onChange={(e) => setOpts((o) => ({ ...o, horseHitCount: Number(e.target.value) }))}
                className="bg-transparent font-bold text-amber-950 outline-none cursor-pointer"
              >
                {[0, 1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    中 {n} 匹马
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#f8f5ee] border border-[#dfd8c8] whitespace-nowrap">
              <span className="text-[#4a5a53]">算马</span>
              <select
                value={opts.horseMode || 'per_horse_double'}
                onChange={(e) => setOpts((o) => ({ ...o, horseMode: e.target.value }))}
                className="bg-transparent font-bold outline-none cursor-pointer"
              >
                <option value="per_horse_double">每马+1倍</option>
                <option value="add_base">每马+1底</option>
              </select>
            </label>

            <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#f8f5ee] border border-[#dfd8c8] whitespace-nowrap">
              <span className="text-[#4a5a53]">封顶</span>
              <select
                value={opts.maxFan ?? 8}
                onChange={(e) => setOpts((o) => ({ ...o, maxFan: Number(e.target.value) }))}
                className="bg-transparent font-bold outline-none cursor-pointer"
              >
                <option value={6}>6番 (64倍)</option>
                <option value={8}>8番 (256倍)</option>
              </select>
            </label>

            <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#f8f5ee] border border-[#dfd8c8] whitespace-nowrap">
              <span className="text-[#4a5a53]">底分</span>
              <input
                type="number"
                min="1"
                max="1000"
                value={opts.baseStake ?? 1}
                onChange={(e) => setOpts((o) => ({ ...o, baseStake: Math.max(1, Number(e.target.value) || 1) }))}
                className="w-12 text-right font-bold bg-transparent outline-none"
              />
            </label>
          </div>
        )}

        {/* Tile Keyboard (open by default, 9-column aligned on mobile phones) */}
        <details open className="rounded-xl border border-[#e6e0d2] bg-[#faf8f3] p-3">
          <summary className="text-xs font-semibold text-[#2d3e37] cursor-pointer select-none">
            {isSichuan
              ? '108 张川麻可视化选牌键盘（直接点牌添加到手牌，点击可折叠）'
              : '136 张广麻可视化选牌键盘（直接点牌添加到手牌，点击可折叠）'}
          </summary>
          <div className="mt-3 space-y-2">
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
        </details>
      </div>

      {/* Scoring Output */}
      {result &&
        (result.valid ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-white border border-[#e4dfd3] rounded-2xl p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#ece7da]">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <span className="text-xs font-bold text-emerald-700">
                      {result.effectiveFan} 番 · {result.multiplier} 倍
                    </span>
                    {result.capped && (
                      <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-900">
                        已封顶（原始 {result.rawFan} 番）
                      </span>
                    )}
                  </div>
                  <div className="text-2xl sm:text-3xl font-extrabold text-[#0c3b2e] mt-1">
                    {result.isTsumo
                      ? `每家付 ${result.perPayer} 分（共赢 ${result.totalWin} 分）`
                      : `点炮方付 ${result.perPayer} 分`}
                  </div>
                </div>
                <div className="text-right text-xs text-[#64746d]">
                  <div>最优牌型拆解</div>
                  <div className="font-mono font-semibold text-[#23332c] mt-0.5">{result.decompText}</div>
                </div>
              </div>

              <div>
                <h3 className="font-bold text-sm text-[#182620] mb-2.5 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  番型与加倍明细
                </h3>
                <div className="divide-y divide-[#f0ece1] border border-[#eae4d6] rounded-xl overflow-hidden">
                  {result.items.map((it, idx) => (
                    <div key={idx} className="px-3.5 py-2.5 flex items-center justify-between text-sm bg-[#fcfbf8]">
                      <span className="font-medium text-[#1c2a24]">{lang === 'zh' ? it.zh : it.en}</span>
                      <span className="font-mono font-bold text-emerald-700">+{it.fan} 番</span>
                    </div>
                  ))}
                  {!isSichuan && result.horseHitCount > 0 && (
                    <div className="px-3.5 py-2.5 flex items-center justify-between text-sm bg-amber-50/70">
                      <span className="font-bold text-amber-950">买马加成（中 {result.horseHitCount} 匹马）</span>
                      <span className="font-mono font-bold text-amber-700">
                        {opts.horseMode === 'per_horse_double'
                          ? `×${1 + result.horseHitCount}`
                          : `+${result.horseHitCount * (opts.baseStake || 1)} 分`}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right helper card: Sichuan Rule Quick Ref OR Guangdong Buy-Horse Table */}
            <div className="lg:col-span-5 bg-white border border-[#e4dfd3] rounded-2xl p-5 shadow-xs space-y-3 h-fit">
              <h3 className="font-bold text-sm text-[#182620] flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-500" />
                {isSichuan ? '四川血战核心算番速查（线下打牌不扯皮）' : '广东麻将买马方位速查表（按庄家数）'}
              </h3>

              {isSichuan ? (
                <div className="text-xs text-[#31423b] space-y-2 leading-relaxed">
                  <div className="p-3 rounded-xl bg-[#f9f6ef] border border-[#e6e0d2] space-y-1">
                    <div><strong>0 番（1倍）</strong>：素胡 / 平胡（缺门即可胡）</div>
                    <div><strong>1 番（2倍）</strong>：对对胡（大对子）、每多 1 根 +1 番</div>
                    <div><strong>2 番（4倍）</strong>：清一色、暗七对、全带幺九</div>
                    <div><strong>3 番（8倍）</strong>：清对、龙七对（七对带 1 根）、将对（全2/5/8对对胡）</div>
                    <div><strong>4 番（16倍）</strong>：清七对、清带幺、清龙七对（5番32倍）</div>
                  </div>
                  <p className="text-[11px] text-[#66766f]">
                    💡 各地血战细则（如“清一色算 2 番还是 3 番”“自摸加底还是加番”）略有差异，上方已支持自由切换自摸模式和封顶档位，线下直接按你们牌桌约定选就行。
                  </p>
                </div>
              ) : (
                <div className="text-xs text-[#31423b] space-y-2.5 leading-relaxed">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
                      <div className="font-bold text-emerald-900">东家（庄家）中马</div>
                      <div className="font-mono mt-0.5 text-emerald-800">1 · 5 · 9 · 东 · 红中</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#f9f6ef] border border-[#e6e0d2]">
                      <div className="font-bold text-[#1c2a24]">南家（下家）中马</div>
                      <div className="font-mono mt-0.5">2 · 6 · 南 · 发财</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#f9f6ef] border border-[#e6e0d2]">
                      <div className="font-bold text-[#1c2a24]">西家（对家）中马</div>
                      <div className="font-mono mt-0.5">3 · 7 · 西 · 白板</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#f9f6ef] border border-[#e6e0d2]">
                      <div className="font-bold text-[#1c2a24]">北家（上家）中马</div>
                      <div className="font-mono mt-0.5">4 · 8 · 北</div>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#66766f]">
                    💡 深圳/珠三角常见“爆炸马 / 一马全中”或“红中必中马”，直接在上方选好实际中马匹数，一秒出总账，打完不用按计算器！
                  </p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-rose-50 border border-rose-300 p-4 flex items-start gap-3 text-rose-950">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div className="text-sm font-semibold">
              {lang === 'zh' ? result.reasonZh : result.reasonEn}
            </div>
          </div>
        ))}
      {/* 4-Player Table Score Ledger */}
      <TableLedger rulePack={rulePack} latestResult={result} onToast={onToast} />
    </div>
  );
}
