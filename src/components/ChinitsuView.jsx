import React, { useState, useMemo } from 'react';
import { RefreshCw, CheckCircle2, XCircle, Eye, Layers } from 'lucide-react';
import MahjongTile from './MahjongTile.jsx';
import { FeatureGuideStrip } from './HelpGuide.jsx';
import { CHINITSU_PRESETS, findExactWaits, generateChinitsuPuzzle } from '../engine/chinitsu.js';
import { parseHand, tileShortLabel } from '../engine/tiles.js';

export default function ChinitsuView({ lang, showCodes, onOpenGlossary }) {
  const [tier, setTier] = useState('easy');
  const [suit, setSuit] = useState('m');
  const [puzzle, setPuzzle] = useState(() => {
    const first = CHINITSU_PRESETS[0];
    const parsed = parseHand(first.notation);
    return {
      notation: first.notation,
      suit: first.notation.slice(-1),
      tier: first.tier,
      noteEn: first.noteEn,
      noteZh: first.noteZh,
      counts: parsed.counts,
      waits: findExactWaits(parsed.counts),
    };
  });

  const [selectedWaits, setSelectedWaits] = useState(new Set());
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState({ total: 0, perfect: 0 });

  const parsed = useMemo(() => parseHand(puzzle.notation), [puzzle.notation]);
  const suitBase = puzzle.suit === 'p' ? 9 : puzzle.suit === 's' ? 18 : 0;
  const trueWaitSet = useMemo(() => new Set(puzzle.waits.map((w) => w.tile)), [puzzle.waits]);

  function loadRandom(nextTier = tier, nextSuit = suit) {
    const g = generateChinitsuPuzzle(nextTier, nextSuit);
    setPuzzle({
      ...g,
      noteEn: `Generated ${nextTier} pure-flush drill (${g.waits.length} exact waits)`,
      noteZh: `随机生成清一色训练题（精准 ${g.waits.length} 面听）`,
    });
    setSelectedWaits(new Set());
    setSubmitted(false);
  }

  function loadPreset(preset) {
    const p = parseHand(preset.notation);
    setSuit(preset.notation.slice(-1));
    setTier(preset.tier);
    setPuzzle({
      notation: preset.notation,
      suit: preset.notation.slice(-1),
      tier: preset.tier,
      noteEn: preset.noteEn,
      noteZh: preset.noteZh,
      counts: p.counts,
      waits: findExactWaits(p.counts),
    });
    setSelectedWaits(new Set());
    setSubmitted(false);
  }

  function togglePick(tileId) {
    if (submitted) return;
    setSelectedWaits((prev) => {
      const next = new Set(prev);
      if (next.has(tileId)) next.delete(tileId);
      else next.add(tileId);
      return next;
    });
  }

  function handleCheck() {
    setSubmitted(true);
    const isPerfect =
      selectedWaits.size === trueWaitSet.size &&
      [...trueWaitSet].every((t) => selectedWaits.has(t));
    setScore((prev) => ({
      total: prev.total + 1,
      perfect: prev.perfect + (isPerfect ? 1 : 0),
    }));
  }

  const isPerfect =
    submitted &&
    selectedWaits.size === trueWaitSet.size &&
    [...trueWaitSet].every((t) => selectedWaits.has(t));

  return (
    <div className="space-y-5">
      <FeatureGuideStrip
        title="怎么玩「清一色多面听」训练？"
        steps={[
          '绿色牌桌上是一手已经听牌的 13 张同花色手牌',
          '在下方 1～9 中点选「所有」摸来就能胡的牌（多面听往往能胡 3～9 种牌，可多选！）',
          '点黄色「提交核对」，系统会用绿/黄/红框标出对、漏、错，并列出每张听牌的完整拆解',
        ]}
        tip="入门建议先从「入门 (2–3面)」练起，熟悉后再挑战下方的经典必背牌型（如九莲宝灯九面听）。"
        onOpenGlossary={onOpenGlossary}
      />

      {/* Controls Bar */}
      <div className="bg-white border border-[#e4dfd3] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[#5a6a63]">
            {lang === 'zh' ? '难度：' : 'Tier:'}
          </span>
          {[
            ['easy', lang === 'zh' ? '入门 (2–3面)' : 'Easy (2–3 waits)'],
            ['medium', lang === 'zh' ? '进阶 (4–5面)' : 'Medium (4–5 waits)'],
            ['hard', lang === 'zh' ? '地狱 (6–9面)' : 'Hard (6–9 waits)'],
          ].map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setTier(k);
                loadRandom(k, suit);
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition ${
                tier === k ? 'bg-emerald-700 text-white' : 'bg-[#f4f0e6] text-[#4b5a53] hover:bg-[#eae4d6]'
              }`}
            >
              {label}
            </button>
          ))}

          <span className="text-xs font-semibold text-[#5a6a63] ml-2">
            {lang === 'zh' ? '花色：' : 'Suit:'}
          </span>
          {[
            ['m', lang === 'zh' ? '万 (m)' : 'Man (m)'],
            ['p', lang === 'zh' ? '筒 (p)' : 'Pin (p)'],
            ['s', lang === 'zh' ? '索 (s)' : 'Sou (s)'],
          ].map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setSuit(k);
                loadRandom(tier, k);
              }}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer border ${
                suit === k
                  ? 'bg-[#0c3b2e] text-white border-[#0c3b2e]'
                  : 'bg-white text-[#4b5a53] border-[#ddd6c6] hover:bg-[#f4f0e6]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-[#54645d]">
            {lang === 'zh' ? '全对' : 'Perfect'}:{' '}
            <strong className="text-emerald-700">
              {score.perfect}/{score.total}
            </strong>
          </span>
          <button
            type="button"
            onClick={() => loadRandom(tier, suit)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-[#0c3b2e] hover:bg-[#12503f] text-white cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {lang === 'zh' ? '随机新题' : 'New Random Hand'}
          </button>
        </div>
      </div>

      {/* 13-Tile Chinitsu Tabletop */}
      <div className="rounded-3xl bg-gradient-to-b from-[#0e4233] to-[#0a2f25] p-5 sm:p-7 text-[#f6f3eb] shadow-lg border border-[#195947]">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-xl font-bold">
              {lang === 'zh' ? '清一色多面听训练（13 张听牌）' : 'Chinitsu Multi-Wait Drill (13-Tile Tenpai)'}
            </h2>
            <p className="text-xs sm:text-sm text-emerald-100/80 mt-0.5">
              {lang === 'zh' ? puzzle.noteZh : puzzle.noteEn}
            </p>
          </div>
          <span className="font-mono text-xs px-2.5 py-1 rounded-lg bg-black/25 text-emerald-200 border border-white/10">
            {puzzle.notation}
          </span>
        </div>

        {/* The 13-tile hand */}
        <div className="bg-black/20 rounded-2xl p-3 sm:p-5 border border-white/10 mb-5">
          <div className="grid grid-cols-7 gap-1 sm:flex sm:flex-wrap sm:items-center sm:justify-center sm:gap-2">
            {parsed.tiles.map((tileId, idx) => (
              <MahjongTile key={`${tileId}-${idx}`} tileId={tileId} size="md" fluid showCode={showCodes} />
            ))}
          </div>
        </div>

        {/* Click 1-9 to select all winning waits */}
        <div className="bg-white/5 rounded-2xl p-4 border border-white/10">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <span className="text-xs font-medium text-emerald-100">
              {submitted
                ? lang === 'zh'
                  ? '判题结果：绿框 = 选对，黄框 = 漏选的真听牌，红框 = 误选（诈和）'
                  : 'Graded: Green = Correct hit, Amber = Missed wait, Red = False pick'
                : lang === 'zh'
                  ? '点击下方 1–9 中所有能让你【和牌】的听牌（可多选）：'
                  : 'Select ALL tiles (1–9) that complete this winning hand:'}
            </span>
            {!submitted && (
              <span className="text-xs text-amber-300 font-semibold">
                {lang === 'zh' ? `已选 ${selectedWaits.size} 张` : `${selectedWaits.size} selected`}
              </span>
            )}
          </div>

          <div className="grid grid-cols-9 gap-1 sm:flex sm:flex-wrap sm:items-center sm:justify-center sm:gap-2.5">
            {Array.from({ length: 9 }, (_, r) => {
              const id = suitBase + r;
              const isSelected = selectedWaits.has(id);
              const isTrue = trueWaitSet.has(id);
              let hl = '';
              if (submitted) {
                if (isSelected && isTrue) hl = 'optimal';
                else if (!isSelected && isTrue) hl = 'missed';
                else if (isSelected && !isTrue) hl = 'wrong';
              }
              return (
                <MahjongTile
                  key={id}
                  tileId={id}
                  size="sm"
                  fluid
                  showCode={showCodes}
                  selected={!submitted && isSelected}
                  highlight={hl}
                  disabled={submitted}
                  onClick={() => togglePick(id)}
                />
              );
            })}
          </div>

          <div className="mt-5 flex flex-wrap justify-center gap-3">
            {!submitted ? (
              <button
                type="button"
                disabled={selectedWaits.size === 0}
                onClick={handleCheck}
                className="px-6 py-2.5 rounded-xl text-sm font-bold bg-amber-400 hover:bg-amber-300 text-[#182620] disabled:opacity-40 cursor-pointer shadow"
              >
                {lang === 'zh' ? '提交核对全部听牌' : 'Check My Waits'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => loadRandom(tier, suit)}
                className="px-6 py-2.5 rounded-xl text-sm font-bold bg-emerald-400 hover:bg-emerald-300 text-[#0c261e] cursor-pointer shadow"
              >
                {lang === 'zh' ? '再来一题 →' : 'Next Multi-Wait →'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Graded Decomposition Breakdown */}
      {submitted && (
        <div className="bg-white border border-[#e4dfd3] rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-3">
            {isPerfect ? (
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
            ) : (
              <XCircle className="w-6 h-6 text-amber-600 shrink-0" />
            )}
            <div>
              <h3 className="font-bold text-base text-[#182620]">
                {isPerfect
                  ? lang === 'zh'
                    ? `全部精准找出！这手牌共有 ${puzzle.waits.length} 面听。`
                    : `Perfect! You found all ${puzzle.waits.length} exact winning waits.`
                  : lang === 'zh'
                    ? `这手牌的真实听牌共 ${puzzle.waits.length} 张（请对照下方拆解学会看牌型）`
                    : `This hand actually has ${puzzle.waits.length} exact waits — inspect every winning breakdown below:`}
              </h3>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {puzzle.waits.map((w) => {
              const hit = selectedWaits.has(w.tile);
              return (
                <div
                  key={w.tile}
                  className={`rounded-xl p-3.5 border ${
                    hit ? 'bg-emerald-50/60 border-emerald-200' : 'bg-amber-50/70 border-amber-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <MahjongTile tileId={w.tile} size="xs" showCode={showCodes} />
                      <div>
                        <div className="font-bold text-sm">
                          {tileShortLabel(w.tile, lang)}{' '}
                          <span className="text-xs font-normal text-[#61716a]">
                            ({lang === 'zh' ? `剩 ${w.remaining} 枚` : `${w.remaining} left`})
                          </span>
                        </div>
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                            hit ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-white'
                          }`}
                        >
                          {hit
                            ? lang === 'zh'
                              ? '你选对了'
                              : 'FOUND'
                            : lang === 'zh'
                              ? '漏选了'
                              : 'MISSED'}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="text-xs text-[#31423b] space-y-1 font-mono bg-white/80 rounded-lg p-2 border border-[#e5dfd2]">
                    {w.decompositions.slice(0, 2).map((d, idx) => (
                      <div key={idx} className="flex items-center gap-1.5">
                        <Layers className="w-3 h-3 text-emerald-700 shrink-0" />
                        <span>{d.summary}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Curated Classic Presets Shelf */}
      <div className="bg-white border border-[#e4dfd3] rounded-2xl p-4 shadow-xs">
        <div className="flex items-center gap-2 mb-3">
          <Eye className="w-4 h-4 text-emerald-700" />
          <h4 className="font-bold text-sm text-[#182620]">
            {lang === 'zh' ? '经典必背清一色题库（含九莲宝灯）' : 'Iconic Chinitsu Shapes Library (incl. Nine Gates)'}
          </h4>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {CHINITSU_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => loadPreset(p)}
              className={`text-left px-3 py-2.5 rounded-xl border text-xs transition cursor-pointer ${
                puzzle.notation === p.notation
                  ? 'bg-emerald-50 border-emerald-500 text-emerald-950'
                  : 'bg-[#faf8f3] border-[#e7e1d4] hover:bg-[#f2ede2] text-[#2c3c35]'
              }`}
            >
              <div className="font-mono font-bold text-[#0c3b2e]">{p.notation}</div>
              <div className="text-[11px] text-[#5e6e67] mt-0.5">
                {lang === 'zh' ? p.noteZh : p.noteEn}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
