import React, { useState, useMemo, useEffect } from 'react';
import { Trash2, Sparkles, CheckCircle2, AlertCircle, Trophy, SlidersHorizontal } from 'lucide-react';
import MahjongTile from './MahjongTile.jsx';
import TableLedger from './TableLedger.jsx';
import { parseHand, formatHand } from '../engine/tiles.js';
import { scoreSichuanHand, scoreGuangdongHand } from '../engine/chinese.js';

const SC_PRESETS = [
  {
    id: 'sc-ql7',
    label: '示例：清龙七对',
    hand: '11112233445566m',
    opts: { isTsumo: true, hasOpenMeld: false, tsumoMode: 'jiafan', extraGen: 0, isGangKai: false, isHaiDi: false, isJinGou: false, baseStake: 1, maxFan: 5 },
  },
  {
    id: 'sc-jd',
    label: '示例：将对 258',
    hand: '222555888m22255p',
    opts: { isTsumo: false, hasOpenMeld: false, tsumoMode: 'jiafan', extraGen: 0, isGangKai: false, isHaiDi: false, isJinGou: false, baseStake: 1, maxFan: 4 },
  },
  {
    id: 'sc-huazhu',
    label: '示例：花猪报错',
    hand: '123m456p789s234p55s',
    opts: { isTsumo: false, hasOpenMeld: false, tsumoMode: 'jiafan', extraGen: 0, isGangKai: false, isHaiDi: false, isJinGou: false, baseStake: 1, maxFan: 4 },
  },
];

const GD_PRESETS = [
  {
    id: 'gd-hp',
    label: '示例：混一色碰碰胡',
    hand: '111333555m111z55z',
    opts: { isTsumo: true, hasOpenMeld: false, baseStake: 1, maxFan: 8, horseHitCount: 2, horseMode: 'per_horse_double' },
  },
  {
    id: 'gd-qph',
    label: '示例：清一色平胡',
    hand: '123456789p234p88p',
    opts: { isTsumo: true, hasOpenMeld: false, baseStake: 2, maxFan: 8, horseHitCount: 1, horseMode: 'per_horse_double' },
  },
  {
    id: 'gd-13',
    label: '示例：十三幺',
    hand: '19m19p19s12345677z',
    opts: { isTsumo: true, hasOpenMeld: false, baseStake: 1, maxFan: 8, horseHitCount: 2, horseMode: 'per_horse_double' },
  },
];

export default function CnScoreCalcView({ rulePack, showCodes, onToast }) {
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
      setParseError('最多只能输入 14 张牌');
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
    <div className="space-y-5">
      {/* Main Clean Card: Step 1 Pick Tiles -> Instant Result Right Below */}
      <div className="bg-white border border-[#e4dfd3] rounded-3xl p-4 sm:p-6 shadow-xs space-y-5">
        {/* Clean Step Header + Presets */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-extrabold text-base sm:text-lg text-[#182620]">
              {isSichuan ? '四川血战算番：点出你的 14 张胡牌' : '广东麻将算番 + 买马：点出你的 14 张胡牌'}
            </h3>
            <p className="text-xs text-[#607069] mt-0.5">
              {isSichuan
                ? '直接点下面的麻将牌凑满 14 张（点绿桌上的牌可删除），马上算出几番多少分。'
                : '直接点下面麻将牌凑满 14 张，选好中了几匹马，马上出每家该给多少（暂不含红中赖子/翻鬼）。'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {presets.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => loadPreset(p)}
                className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[#f4f0e6] hover:bg-[#e8e2d2] text-[#283931] cursor-pointer"
              >
                {p.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setTiles([]);
                setNotationInput('');
                setParseError('');
                setIsDemoHand(false);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border border-[#dcd5c5] hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              清空重选
            </button>
          </div>
        </div>

        {/* 14-Tile Green Rack */}
        <div className="rounded-2xl bg-gradient-to-b from-[#0e4233] to-[#0a2f25] p-3.5 sm:p-5 text-white">
          <div className="flex items-center justify-between flex-wrap gap-2 text-xs text-emerald-100/85 mb-3">
            <span className="flex items-center gap-2 flex-wrap">
              <span>
                当前已选 <strong>{tiles.length} / 14</strong> 张
              </span>
              {isDemoHand ? (
                <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/40 text-[11px] font-bold">
                  演示示例 · 点右上角「清空重选」拼你自己的牌
                </span>
              ) : (
                tiles.length > 0 && <span className="text-emerald-200/70">（点牌可移除）</span>
              )}
            </span>
            {tiles.length < 14 && (
              <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 font-bold">
                还差 {14 - tiles.length} 张
              </span>
            )}
          </div>

          <div className="grid grid-cols-7 gap-1 sm:flex sm:flex-wrap sm:items-center sm:justify-center sm:gap-1.5 min-h-[70px]">
            {tiles.length === 0 ? (
              <span className="col-span-7 text-center text-xs text-emerald-200/70 self-center">
                👇 点击下方麻将牌，拼出你的 14 张胡牌（或点右上角“示例”直接看效果）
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

        {/* Instant Big Answer Banner (RIGHT UNDER THE HAND — ZERO SCROLLING!) */}
        {result &&
          (result.valid ? (
            <div className="rounded-2xl bg-emerald-50/80 border border-emerald-300 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <span className="text-xs font-bold text-emerald-800">
                      {result.effectiveFan} 番 · {result.multiplier} 倍
                    </span>
                    {result.capped && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900">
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

                <div className="flex flex-wrap gap-1.5">
                  {result.items.map((it, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-emerald-200 text-xs font-semibold text-[#182620]"
                    >
                      <Sparkles className="w-3 h-3 text-amber-500" />
                      {it.zh}
                      <strong className="text-emerald-700">+{it.fan}番</strong>
                    </span>
                  ))}
                  {!isSichuan && result.horseHitCount > 0 && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 border border-amber-300 text-xs font-bold text-amber-950">
                      中 {result.horseHitCount} 马 ({opts.horseMode === 'per_horse_double' ? `×${1 + result.horseHitCount}` : `+${result.horseHitCount * (opts.baseStake || 1)}`})
                    </span>
                  )}
                </div>
              </div>

              {/* Visual Meld Grouping (shows WHY the hand wins at a glance!) */}
              {Array.isArray(result.groups) && result.groups.length > 0 && (
                <div className="pt-2.5 border-t border-emerald-200/80">
                  <div className="text-[11px] font-bold text-emerald-900/80 mb-2">
                    为什么能胡？（自动拆解面子分组）：
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {result.groups.map((grp, gIdx) => (
                      <div
                        key={gIdx}
                        className="inline-flex items-center gap-0.5 bg-white/85 px-1.5 py-1 rounded-lg border border-emerald-200 shadow-2xs"
                      >
                        {grp.map((tid, tIdx) => (
                          <MahjongTile key={`${gIdx}-${tIdx}`} tileId={tid} size="xs" showCode={showCodes} />
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl bg-rose-50 border border-rose-300 p-4 flex items-start gap-3 text-rose-950">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="text-sm font-semibold">{result.reasonZh}</div>
            </div>
          ))}

        {/* ONLY 3 Essential Controls Up Front + Collapsible Advanced Rules */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setOpts((o) => ({ ...o, isTsumo: !o.isTsumo, isGangKai: !o.isTsumo ? o.isGangKai : false }))}
            className={`px-3.5 py-2 rounded-xl font-bold border cursor-pointer ${
              opts.isTsumo ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-[#f8f5ee] text-[#33443c] border-[#dfd8c8]'
            }`}
          >
            {opts.isTsumo ? '自摸（3家付）' : '点炮（1家付）'}
          </button>

          {!isSichuan && (
            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-300">
              <span className="text-amber-950 font-bold">买马中了：</span>
              <select
                value={opts.horseHitCount ?? 0}
                onChange={(e) => setOpts((o) => ({ ...o, horseHitCount: Number(e.target.value) }))}
                className="bg-transparent font-bold text-amber-950 outline-none cursor-pointer"
              >
                {[0, 1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n} 匹马
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#f8f5ee] border border-[#dfd8c8]">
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

          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#dfd8c8] bg-white hover:bg-[#f8f5ee] text-[#475850] font-semibold cursor-pointer ml-auto"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            {showAdvanced ? '收起高级规则 ▲' : '更多规则（碰杠/封顶/杠开）▾'}
          </button>
        </div>

        {/* Collapsible Advanced Rule Toggles */}
        {showAdvanced && (
          <div className="rounded-2xl bg-[#faf8f3] border border-[#e6e0d2] p-3.5 space-y-3 text-xs">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setOpts((o) => ({ ...o, hasOpenMeld: !o.hasOpenMeld }))}
                className={`px-3 py-1.5 rounded-lg font-semibold border cursor-pointer ${
                  opts.hasOpenMeld ? 'bg-[#0c3b2e] text-amber-300 border-[#0c3b2e]' : 'bg-white text-[#33443c] border-[#dfd8c8]'
                }`}
              >
                有碰/杠/吃副露：{opts.hasOpenMeld ? '是' : '否(门清)'}
              </button>

              {isSichuan ? (
                <>
                  <button
                    type="button"
                    disabled={!opts.isTsumo}
                    onClick={() =>
                      setOpts((o) => ({ ...o, tsumoMode: o.tsumoMode === 'jiafan' ? 'jiadi' : 'jiafan' }))
                    }
                    className="px-3 py-1.5 rounded-lg font-semibold border bg-white text-[#33443c] border-[#dfd8c8] disabled:opacity-45 cursor-pointer"
                  >
                    {opts.tsumoMode === 'jiafan' ? '自摸：加 1 番' : '自摸：加 1 底'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setOpts((o) => ({ ...o, isGangKai: !o.isGangKai, isTsumo: !o.isGangKai ? true : o.isTsumo }))
                    }
                    className={`px-3 py-1.5 rounded-lg font-semibold border cursor-pointer ${
                      opts.isGangKai ? 'bg-[#0c3b2e] text-amber-300 border-[#0c3b2e]' : 'bg-white text-[#33443c] border-[#dfd8c8]'
                    }`}
                  >
                    杠上开花：{opts.isGangKai ? '是' : '否'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpts((o) => ({ ...o, isJinGou: !o.isJinGou }))}
                    className={`px-3 py-1.5 rounded-lg font-semibold border cursor-pointer ${
                      opts.isJinGou ? 'bg-[#0c3b2e] text-amber-300 border-[#0c3b2e]' : 'bg-white text-[#33443c] border-[#dfd8c8]'
                    }`}
                  >
                    金钩钓(大对子)：{opts.isJinGou ? '是' : '否'}
                  </button>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#dfd8c8]">
                    <span>额外杠根</span>
                    <input
                      type="number"
                      min="0"
                      max="4"
                      value={opts.extraGen ?? 0}
                      onChange={(e) => setOpts((o) => ({ ...o, extraGen: Math.max(0, Number(e.target.value) || 0) }))}
                      className="w-10 text-right font-bold bg-transparent outline-none"
                    />
                  </label>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#dfd8c8]">
                    <span>封顶</span>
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
                </>
              ) : (
                <>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#dfd8c8]">
                    <span>算马方式</span>
                    <select
                      value={opts.horseMode || 'per_horse_double'}
                      onChange={(e) => setOpts((o) => ({ ...o, horseMode: e.target.value }))}
                      className="bg-transparent font-bold outline-none cursor-pointer"
                    >
                      <option value="per_horse_double">每中1马多1倍</option>
                      <option value="add_base">每中1马加1底</option>
                    </select>
                  </label>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#dfd8c8]">
                    <span>封顶</span>
                    <select
                      value={opts.maxFan ?? 8}
                      onChange={(e) => setOpts((o) => ({ ...o, maxFan: Number(e.target.value) }))}
                      className="bg-transparent font-bold outline-none cursor-pointer"
                    >
                      <option value={6}>6番 (64倍)</option>
                      <option value={8}>8番 (256倍)</option>
                    </select>
                  </label>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#e6e0d2]">
              <span className="text-[#5e6e67]">老手快捷字母输入：</span>
              <input
                type="text"
                value={notationInput}
                onChange={(e) => applyNotation(e.target.value)}
                placeholder="如 11112233445566m"
                className="flex-1 min-w-[180px] font-mono text-xs px-2.5 py-1.5 rounded-lg border border-[#dcd5c5] bg-white outline-none focus:border-emerald-700"
              />
              {parseError && <span className="text-rose-600 font-medium">{parseError}</span>}
            </div>
          </div>
        )}

        {/* Clean Visual Tile Picker */}
        <div className="rounded-2xl border border-[#e6e0d2] bg-[#faf8f3] p-3.5 space-y-2.5">
          <div className="text-xs font-bold text-[#2d3e37]">
            点下面麻将牌拼出你的胡牌（已选 {tiles.length}/14 张）：
          </div>
          {keyboardRows.map(({ label, range: [start, end] }) => (
            <div key={label} className="flex items-center gap-2">
              <span className="w-4 text-[11px] font-bold text-[#6c7c75] shrink-0">{label}</span>
              <div className="flex-1 grid grid-cols-9 gap-1 sm:flex sm:flex-wrap sm:gap-1.5">
                {Array.from({ length: end - start }, (_, i) => {
                  const id = start + i;
                  const disabled = tiles.length >= 14 || counts[id] >= 4;
                  return (
                    <div key={id} className={disabled ? 'opacity-30' : ''}>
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
      </div>

      {/* 4-Player Table Score Ledger */}
      <TableLedger rulePack={rulePack} latestResult={result} isDemoHand={isDemoHand} onToast={onToast} />

      {/* Compact Quick Reference Card (Collapsible so it doesn't crowd the screen) */}
      <details className="bg-white border border-[#e4dfd3] rounded-2xl p-4 shadow-xs text-xs text-[#31423b]">
        <summary className="font-bold text-sm text-[#182620] cursor-pointer flex items-center gap-2 select-none">
          <Trophy className="w-4 h-4 text-amber-500" />
          {isSichuan ? '展开查看：四川血战常用番型速查表' : '展开查看：广东麻将买马方位速查表（按庄家数）'}
        </summary>
        {isSichuan ? (
          <div className="mt-3 p-3 rounded-xl bg-[#f9f6ef] border border-[#e6e0d2] space-y-1">
            <div><strong>0 番（1倍）</strong>：素胡 / 平胡（缺门即可胡）</div>
            <div><strong>1 番（2倍）</strong>：对对胡（大对子）、每多 1 根 +1 番</div>
            <div><strong>2 番（4倍）</strong>：清一色、暗七对、全带幺九</div>
            <div><strong>3 番（8倍）</strong>：清对、龙七对（七对带 1 根）、将对（全 2/5/8 对对胡）</div>
            <div><strong>4 番（16倍）</strong>：清七对、清带幺、清龙七对（5 番 32 倍）</div>
          </div>
        ) : (
          <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
              <div className="font-bold text-emerald-900">东家（庄）中马</div>
              <div className="font-mono mt-0.5 text-emerald-800">1·5·9·东·红中</div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#f9f6ef] border border-[#e6e0d2]">
              <div className="font-bold">南家（下家）中马</div>
              <div className="font-mono mt-0.5">2·6·南·发财</div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#f9f6ef] border border-[#e6e0d2]">
              <div className="font-bold">西家（对家）中马</div>
              <div className="font-mono mt-0.5">3·7·西·白板</div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#f9f6ef] border border-[#e6e0d2]">
              <div className="font-bold">北家（上家）中马</div>
              <div className="font-mono mt-0.5">4·8·北</div>
            </div>
          </div>
        )}
      </details>
    </div>
  );
}
