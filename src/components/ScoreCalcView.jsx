import React, { useState, useMemo } from 'react';
import { Calculator, Trash2, Sparkles, CheckCircle2, AlertCircle } from 'lucide-react';
import MahjongTile from './MahjongTile.jsx';
import { parseHand, formatHand, codeToTileId, tileName } from '../engine/tiles.js';
import { scoreClosedHand } from '../engine/scorer.js';

const SCORE_PRESETS = [
  {
    id: 'pinfu-tsumo',
    labelEn: 'Pinfu Tsumo (20 Fu)',
    labelZh: '平和自摸（20符经典）',
    hand: '123m456p789s234p55s',
    win: '2p',
    opts: { isTsumo: true, isDealer: false, isRiichi: true, isIppatsu: false, dora: 1, seatWind: 28, roundWind: 27 },
  },
  {
    id: 'ryanpeikou',
    labelEn: 'Ryanpeikou Mangan',
    labelZh: '两杯口满贯',
    hand: '223344m556677p88s',
    win: '2m',
    opts: { isTsumo: false, isDealer: false, isRiichi: false, isIppatsu: false, dora: 0, seatWind: 28, roundWind: 27 },
  },
  {
    id: 'chiitoitsu',
    labelEn: 'Chiitoitsu (25 Fu)',
    labelZh: '七对子（25符不进位）',
    hand: '1122m3344p5566s77z',
    win: '7z',
    opts: { isTsumo: false, isDealer: false, isRiichi: true, isIppatsu: false, dora: 1, seatWind: 28, roundWind: 27 },
  },
  {
    id: 'kokushi',
    labelEn: 'Kokushi Yakuman',
    labelZh: '国士无双（役满）',
    hand: '19m19p19s12345677z',
    win: '7z',
    opts: { isTsumo: false, isDealer: true, isRiichi: false, isIppatsu: false, dora: 0, seatWind: 27, roundWind: 27 },
  },
];

const WINDS = [
  { id: 27, en: 'East (1z)', zh: '东' },
  { id: 28, en: 'South (2z)', zh: '南' },
  { id: 29, en: 'West (3z)', zh: '西' },
  { id: 30, en: 'North (4z)', zh: '北' },
];

export default function ScoreCalcView({ lang, showCodes }) {
  const [tiles, setTiles] = useState(() => parseHand(SCORE_PRESETS[0].hand).tiles);
  const [notationInput, setNotationInput] = useState(SCORE_PRESETS[0].hand);
  const [winTile, setWinTile] = useState(() => codeToTileId(SCORE_PRESETS[0].win));
  const [opts, setOpts] = useState(SCORE_PRESETS[0].opts);
  const [parseError, setParseError] = useState('');

  const counts = useMemo(() => {
    const c = new Array(34).fill(0);
    for (const t of tiles) c[t]++;
    return c;
  }, [tiles]);

  const effectiveWinTile = tiles.includes(winTile) ? winTile : tiles[tiles.length - 1] ?? -1;

  const result = useMemo(() => {
    if (tiles.length !== 14 || effectiveWinTile < 0) return null;
    return scoreClosedHand(counts, effectiveWinTile, opts);
  }, [counts, tiles.length, effectiveWinTile, opts]);

  function applyNotation(str) {
    setNotationInput(str);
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
    if (p.tiles.length > 0 && !p.tiles.includes(winTile)) {
      setWinTile(p.tiles[p.tiles.length - 1]);
    }
  }

  function addTile(id) {
    if (tiles.length >= 14) return;
    if (counts[id] >= 4) return;
    const next = [...tiles, id].sort((a, b) => a - b);
    setTiles(next);
    setNotationInput(formatHand(next));
    setParseError('');
    setWinTile(id);
  }

  function removeTileAt(idx) {
    const next = tiles.filter((_, i) => i !== idx);
    setTiles(next);
    setNotationInput(formatHand(next));
    setParseError('');
  }

  function loadPreset(preset) {
    const p = parseHand(preset.hand);
    setTiles(p.tiles);
    setNotationInput(preset.hand);
    setWinTile(codeToTileId(preset.win));
    setOpts(preset.opts);
    setParseError('');
  }

  return (
    <div className="space-y-6">
      {/* Presets & Notation Input */}
      <div className="bg-white border border-[#e4dfd3] rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calculator className="w-5 h-5 text-emerald-700" />
            <h2 className="font-bold text-base sm:text-lg text-[#182620]">
              {lang === 'zh' ? '门清日麻算番 & 算符透明拆解器' : 'Closed-Hand Han & Fu Step-by-Step Calculator'}
            </h2>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SCORE_PRESETS.map((p) => (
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

        {/* Notation bar */}
        <div className="flex flex-wrap gap-2 items-center">
          <input
            type="text"
            value={notationInput}
            onChange={(e) => applyNotation(e.target.value)}
            placeholder="e.g. 123m456p789s234p55s"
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

        {/* Current 14-Tile Hand (Click to set winning tile; right-click or X to remove) */}
        <div className="rounded-2xl bg-[#0e4233] p-4 text-white">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-100/85 mb-3">
            <span>
              {lang === 'zh'
                ? `当前手牌 (${tiles.length}/14)：点击任意牌设为【和了牌】(金框)，再次点击可移除`
                : `Your Hand (${tiles.length}/14): Click a tile to mark as WINNING tile (gold), click again to remove`}
            </span>
            {effectiveWinTile >= 0 && (
              <span className="text-amber-300 font-semibold">
                {lang === 'zh' ? '和了牌' : 'Winning Tile'}: {tileName(effectiveWinTile, lang)}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-end justify-center gap-1.5 min-h-[72px]">
            {tiles.length === 0 ? (
              <span className="text-xs text-emerald-200/60 self-center">
                {lang === 'zh' ? '请从下方牌盘点选 14 张牌，或直接点击上方示例牌型' : 'Pick 14 tiles below or click a preset above'}
              </span>
            ) : (
              tiles.map((id, idx) => {
                const isWin = id === effectiveWinTile && tiles.lastIndexOf(effectiveWinTile) === idx;
                return (
                  <MahjongTile
                    key={`${id}-${idx}`}
                    tileId={id}
                    size="sm"
                    showCode={showCodes}
                    highlight={isWin ? 'win' : ''}
                    badge={isWin ? (lang === 'zh' ? '和' : 'WIN') : null}
                    onClick={() => {
                      if (isWin) removeTileAt(idx);
                      else setWinTile(id);
                    }}
                  />
                );
              })
            )}
          </div>
        </div>

        {/* Context Toggles */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
          <button
            type="button"
            onClick={() => setOpts((o) => ({ ...o, isTsumo: !o.isTsumo }))}
            className={`px-3 py-2 rounded-xl font-semibold border cursor-pointer ${
              opts.isTsumo
                ? 'bg-emerald-700 text-white border-emerald-700'
                : 'bg-[#f8f5ee] text-[#33443c] border-[#dfd8c8]'
            }`}
          >
            {opts.isTsumo ? (lang === 'zh' ? '和牌：自摸' : 'Win: Tsumo') : lang === 'zh' ? '和牌：荣和' : 'Win: Ron'}
          </button>

          <button
            type="button"
            onClick={() => setOpts((o) => ({ ...o, isDealer: !o.isDealer }))}
            className={`px-3 py-2 rounded-xl font-semibold border cursor-pointer ${
              opts.isDealer
                ? 'bg-amber-500 text-white border-amber-500'
                : 'bg-[#f8f5ee] text-[#33443c] border-[#dfd8c8]'
            }`}
          >
            {opts.isDealer ? (lang === 'zh' ? '身份：亲家(庄)' : 'Role: Dealer') : lang === 'zh' ? '身份：闲家' : 'Role: Non-Dealer'}
          </button>

          <button
            type="button"
            onClick={() => setOpts((o) => ({ ...o, isRiichi: !o.isRiichi, isIppatsu: !o.isRiichi ? o.isIppatsu : false }))}
            className={`px-3 py-2 rounded-xl font-semibold border cursor-pointer ${
              opts.isRiichi
                ? 'bg-[#0c3b2e] text-amber-300 border-[#0c3b2e]'
                : 'bg-[#f8f5ee] text-[#33443c] border-[#dfd8c8]'
            }`}
          >
            {lang === 'zh' ? `立直：${opts.isRiichi ? '是' : '否'}` : `Riichi: ${opts.isRiichi ? 'ON' : 'OFF'}`}
          </button>

          <label className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#f8f5ee] border border-[#dfd8c8]">
            <span className="text-[#4a5a53]">{lang === 'zh' ? '自风' : 'Seat'}</span>
            <select
              value={opts.seatWind}
              onChange={(e) => setOpts((o) => ({ ...o, seatWind: Number(e.target.value) }))}
              className="bg-transparent font-bold outline-none cursor-pointer"
            >
              {WINDS.map((w) => (
                <option key={w.id} value={w.id}>
                  {lang === 'zh' ? w.zh : w.en}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#f8f5ee] border border-[#dfd8c8]">
            <span className="text-[#4a5a53]">{lang === 'zh' ? '场风' : 'Round'}</span>
            <select
              value={opts.roundWind}
              onChange={(e) => setOpts((o) => ({ ...o, roundWind: Number(e.target.value) }))}
              className="bg-transparent font-bold outline-none cursor-pointer"
            >
              {WINDS.map((w) => (
                <option key={w.id} value={w.id}>
                  {lang === 'zh' ? w.zh : w.en}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#f8f5ee] border border-[#dfd8c8]">
            <span className="text-[#4a5a53]">{lang === 'zh' ? '宝牌数' : 'Dora'}</span>
            <input
              type="number"
              min="0"
              max="12"
              value={opts.dora}
              onChange={(e) => setOpts((o) => ({ ...o, dora: Math.max(0, Number(e.target.value) || 0) }))}
              className="w-12 text-right font-bold bg-transparent outline-none"
            />
          </label>
        </div>

        {/* Visual Tile Picker */}
        <details className="rounded-xl border border-[#e6e0d2] bg-[#faf8f3] p-3">
          <summary className="text-xs font-semibold text-[#2d3e37] cursor-pointer select-none">
            {lang === 'zh' ? '展开可视化选牌键盘（点击添加手牌）' : 'Open Visual Tile Keyboard (click to add tiles)'}
          </summary>
          <div className="mt-3 space-y-2">
            {[
              [0, 9],
              [9, 18],
              [18, 27],
              [27, 34],
            ].map(([start, end]) => (
              <div key={start} className="flex flex-wrap gap-1.5">
                {Array.from({ length: end - start }, (_, i) => {
                  const id = start + i;
                  const disabled = tiles.length >= 14 || counts[id] >= 4;
                  return (
                    <div key={id} className={disabled ? 'opacity-35' : ''}>
                      <MahjongTile
                        tileId={id}
                        size="xs"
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

      {/* Deterministic Score Result */}
      {result && (
        result.valid ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Summary Banner + Yaku List */}
            <div className="lg:col-span-7 bg-white border border-[#e4dfd3] rounded-2xl p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#ece7da]">
                <div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                      {result.isYakuman
                        ? lang === 'zh'
                          ? '役满和牌'
                          : 'YAKUMAN'
                        : `${result.han} ${lang === 'zh' ? '番' : 'Han'} · ${result.fu} ${lang === 'zh' ? '符' : 'Fu'}`}
                    </span>
                    {(result.payments.limitEn || result.payments.limitZh) && (
                      <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-900">
                        {lang === 'zh' ? result.payments.limitZh : result.payments.limitEn}
                      </span>
                    )}
                  </div>
                  <div className="text-2xl sm:text-3xl font-extrabold text-[#0c3b2e] mt-1">
                    {lang === 'zh' ? result.payments.displayZh : result.payments.displayEn}
                  </div>
                </div>
                <div className="text-right text-xs text-[#64746d]">
                  <div>{lang === 'zh' ? '最高点拆解（高点法）' : 'Optimal Breakdown (Taka-me-dori)'}</div>
                  <div className="font-mono font-semibold text-[#23332c] mt-0.5">{result.decompText}</div>
                </div>
              </div>

              <div>
                <h3 className="font-bold text-sm text-[#182620] mb-2.5 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  {lang === 'zh' ? '成立役种清单' : 'Triggered Yaku Breakdown'}
                </h3>
                <div className="divide-y divide-[#f0ece1] border border-[#eae4d6] rounded-xl overflow-hidden">
                  {result.yaku.map((y, idx) => (
                    <div key={`${y.id}-${idx}`} className="px-3.5 py-2.5 flex items-center justify-between text-sm bg-[#fcfbf8]">
                      <span className="font-medium text-[#1c2a24]">{lang === 'zh' ? y.zh : y.en}</span>
                      <span className="font-mono font-bold text-emerald-700">
                        +{y.han} {lang === 'zh' ? '番' : 'Han'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Step-by-Step Fu Math Table */}
            <div className="lg:col-span-5 bg-white border border-[#e4dfd3] rounded-2xl p-5 shadow-xs space-y-3">
              <h3 className="font-bold text-sm text-[#182620]">
                {lang === 'zh' ? '为什么是这个符数？（逐项算符明细）' : 'Why This Exact Fu? (Itemized Math)'}
              </h3>
              <p className="text-xs text-[#62726b]">
                {lang === 'zh'
                  ? '欧美与中文新手最头疼的“符数黑盒”，这里每 2 符都给你算得明明白白：'
                  : 'No more Fu mystery — every single point of Fu is itemized below:'}
              </p>

              <div className="divide-y divide-[#f0ece1] border border-[#eae4d6] rounded-xl overflow-hidden">
                {result.fuItems.map((item, idx) => (
                  <div
                    key={idx}
                    className={`px-3.5 py-2.5 flex items-center justify-between text-xs ${
                      item.isRounding ? 'bg-amber-50/70 font-semibold text-amber-950' : 'bg-[#fcfbf8]'
                    }`}
                  >
                    <span>{lang === 'zh' ? item.zh : item.en}</span>
                    <span className="font-mono font-bold text-[#0c3b2e]">
                      {item.isRounding ? `+${item.fu}` : `${item.fu} Fu`}
                    </span>
                  </div>
                ))}
                <div className="px-3.5 py-3 flex items-center justify-between text-sm font-bold bg-[#0c3b2e] text-white">
                  <span>{lang === 'zh' ? '最终计分符数' : 'Final Scoring Fu'}</span>
                  <span className="font-mono text-amber-300">
                    {result.isYakuman ? '—' : `${result.fu} Fu`}
                  </span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-amber-50 border border-amber-300 p-4 flex items-start gap-3 text-amber-950">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-sm font-medium">
              {lang === 'zh' ? result.reasonZh : result.reasonEn}
            </div>
          </div>
        )
      )}
    </div>
  );
}
