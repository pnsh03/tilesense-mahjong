import React, { useState, useMemo, useEffect } from 'react';
import {
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Share2,
  ChevronRight,
  ChevronLeft,
  Flame,
  Loader2,
  Send,
  Lock,
} from 'lucide-react';
import MahjongTile from './MahjongTile.jsx';
import CoachText from './CoachText.jsx';
import { FeatureGuideStrip } from './HelpGuide.jsx';
import { WWYD_PUZZLES, getDailyPuzzle } from '../engine/puzzles.js';
import { SICHUAN_PUZZLES, GUANGDONG_PUZZLES } from '../engine/cnPuzzles.js';
import { parseHand, formatHand, codeToTileId, tileName, tileShortLabel } from '../engine/tiles.js';
import { analyzeHand14 } from '../engine/analyzer.js';
import { buildDeterministicExplanation } from '../engine/explainer.js';
import {
  analyzeSichuanHand14,
  analyzeGuangdongHand14,
  buildChineseExplanation,
} from '../engine/chinese.js';

const SUIT_ZH = { m: '万', p: '筒', s: '条(索)' };

function shantenText(sh, lang, rulePack) {
  if (sh === -1) return lang === 'zh' ? '已胡牌' : 'Agari';
  if (sh === 0) {
    if (lang === 'zh') return rulePack === 'sichuan' ? '下叫 (听牌)' : '听牌 (0向听)';
    return 'Tenpai (0-sh)';
  }
  return lang === 'zh' ? `${sh} 向听` : `${sh}-shanten`;
}

export default function WwydView({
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
  const deck = useMemo(() => {
    if (rulePack === 'sichuan') return SICHUAN_PUZZLES;
    if (rulePack === 'guangdong') return GUANGDONG_PUZZLES;
    return WWYD_PUZZLES;
  }, [rulePack]);

  const daily = useMemo(() => {
    if (rulePack === 'riichi') return getDailyPuzzle();
    const dayNumber = Math.floor(
      Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()) / 86400000
    );
    return deck[dayNumber % deck.length];
  }, [deck, rulePack]);

  const [tierFilter, setTierFilter] = useState('all');
  const [currentId, setCurrentId] = useState(daily.id);
  const [chosenDiscard, setChosenDiscard] = useState(null);
  const [aiReply, setAiReply] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [followUp, setFollowUp] = useState('');
  const [stats, setStats] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('ts_wwyd_stats') || '{"solved":0,"optimal":0}');
    } catch {
      return { solved: 0, optimal: 0 };
    }
  });

  useEffect(() => {
    setTierFilter('all');
    setCurrentId(daily.id);
    setChosenDiscard(null);
    setAiReply(null);
    setFollowUp('');
  }, [rulePack, daily.id]);

  const filteredPuzzles = useMemo(
    () => (tierFilter === 'all' ? deck : deck.filter((p) => p.tier === tierFilter)),
    [deck, tierFilter]
  );

  const puzzle = useMemo(
    () => deck.find((p) => p.id === currentId) || daily,
    [deck, currentId, daily]
  );

  const parsed = useMemo(() => parseHand(puzzle.hand), [puzzle.hand]);

  const analysis = useMemo(() => {
    if (rulePack === 'sichuan') return analyzeSichuanHand14(parsed.counts, puzzle.voidSuit);
    if (rulePack === 'guangdong') return analyzeGuangdongHand14(parsed.counts);
    return analyzeHand14(parsed.counts);
  }, [parsed.counts, rulePack, puzzle.voidSuit]);

  const doraTileId = useMemo(() => (puzzle.dora ? codeToTileId(puzzle.dora) : -1), [puzzle.dora]);

  const chosenCandidate = useMemo(
    () =>
      chosenDiscard !== null
        ? analysis.candidates.find((c) => c.discard === chosenDiscard)
        : null,
    [analysis, chosenDiscard]
  );

  const deterministicText = useMemo(() => {
    if (chosenDiscard === null) return '';
    if (rulePack === 'riichi') {
      return buildDeterministicExplanation({ analysis, chosenDiscard, lang });
    }
    return buildChineseExplanation({ analysis, chosenDiscard, lang });
  }, [analysis, chosenDiscard, lang, rulePack]);

  function selectPuzzle(id) {
    setCurrentId(id);
    setChosenDiscard(null);
    setAiReply(null);
    setFollowUp('');
  }

  function handleTileClick(tileId) {
    if (chosenDiscard !== null) return;
    setChosenDiscard(tileId);
    const cand = analysis.candidates.find((c) => c.discard === tileId);
    const nextStats = {
      solved: stats.solved + 1,
      optimal: stats.optimal + (cand?.isOptimal ? 1 : 0),
    };
    setStats(nextStats);
    try {
      localStorage.setItem('ts_wwyd_stats', JSON.stringify(nextStats));
    } catch {
      // ignore
    }
  }

  function stepPuzzle(delta) {
    const idx = filteredPuzzles.findIndex((p) => p.id === puzzle.id);
    const nextIdx = (idx + delta + filteredPuzzles.length) % filteredPuzzles.length;
    selectPuzzle(filteredPuzzles[nextIdx].id);
  }

  async function handleAskAiCoach(customFollowUp = '') {
    if (aiUsesLeft <= 0 && !apiConfig?.apiKey) {
      onOpenWaitlist('ai_limit');
      return;
    }

    setAiLoading(true);
    try {
      const top5 = analysis.candidates.slice(0, 5).map((c) => ({
        discard: c.discardCode,
        shanten: c.shanten,
        ukeireTotal: c.ukeireTotal,
        ukeireTiles: c.ukeireTiles.map((u) => `${u.code}(${u.remaining})`).join(', '),
        waitShape: c.waitInfo ? (lang === 'zh' ? c.waitInfo.labelZh : c.waitInfo.labelEn) : null,
        hints: lang === 'zh' ? c.hintsZh : c.hintsEn,
      }));

      const mathPayload = JSON.stringify(
        {
          rule: rulePack,
          voidSuit: puzzle.voidSuit || null,
          hand: formatHand(parsed.counts),
          userChosenDiscard: tileName(chosenDiscard, lang),
          optimalDiscards: analysis.optimalDiscards.map((id) => tileName(id, lang)),
          topCandidates: top5,
        },
        null,
        2
      );

      const res = await fetch('/api/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lang,
          rulePack,
          handNotation: formatHand(parsed.counts),
          context: lang === 'zh' ? puzzle.contextZh : puzzle.contextEn,
          deterministicText,
          mathPayload,
          followUp: customFollowUp,
          apiConfig,
        }),
      });
      const data = await res.json();
      setAiReply(data);
      if (!apiConfig?.apiKey) onConsumeAiUse();
      setFollowUp('');
    } catch (err) {
      setAiReply({ mode: 'deterministic', text: deterministicText });
      onToast(err.message, 'error');
    } finally {
      setAiLoading(false);
    }
  }

  function handleCopyShare() {
    const best = analysis.candidates[0];
    const chosen = chosenCandidate || best;
    const ruleTitle =
      rulePack === 'sichuan' ? '四川血战' : rulePack === 'guangdong' ? '广东麻将' : '日本立直';
    const text =
      lang === 'zh'
        ? `【TileSense ${ruleTitle}每日一题】${puzzle.titleZh}\n手牌：${formatHand(parsed.counts)}${puzzle.voidSuit ? `（定缺：${SUIT_ZH[puzzle.voidSuit]}）` : ''}\n我切了：${tileShortLabel(chosen.discard, 'zh')}（进张 ${chosen.ukeireTotal} 枚）\n最优解：切 ${tileShortLabel(best.discard, 'zh')}（${shantenText(best.shanten, 'zh', rulePack)}，${best.ukeireTotal} 枚进张）\n发给牌友测测手气和牌效 👇`
        : `TileSense ${rulePack.toUpperCase()} WWYD — ${puzzle.titleEn}\nHand: ${formatHand(parsed.counts)}\nMy cut: ${chosen.discardCode} (${chosen.ukeireTotal} ukeire)\nOptimal: ${best.discardCode} (${best.ukeireTotal} ukeire)`;
    navigator.clipboard?.writeText(text).then(
      () => onToast(lang === 'zh' ? '已复制分享文案，直接发微信群/小红书测牌友！' : 'Copied share snippet!', 'success'),
      () => onToast(lang === 'zh' ? '复制失败' : 'Clipboard unavailable', 'error')
    );
  }

  const accuracy = stats.solved > 0 ? Math.round((stats.optimal / stats.solved) * 100) : 0;

  return (
    <div className="space-y-5">
      <FeatureGuideStrip
        title={rulePack === 'sichuan' ? '怎么玩「血战实战刷题」？' : '怎么玩「广麻实战刷题」？'}
        steps={
          rulePack === 'sichuan'
            ? ['看清右上角红框的【本局定缺】花色', '直接点击绿色牌桌里的任意一张牌表示“打出它”', '下方立刻给出最优解对比、有效进张明细和教练人话讲解']
            : ['观察绿桌上的 14 张实战手牌', '直接点击你觉得最该打出去的那张牌', '下方立刻对比最优打法的听牌枚数、番型潜力和人话解释']
        }
        tip="提示：看不懂“几向听”“有效进张”或牌面小字母？点右侧「术语说明」1 分钟看懂。"
        onOpenGlossary={onOpenGlossary}
      />

      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#e4dfd3] rounded-2xl p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => selectPuzzle(daily.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
              puzzle.id === daily.id
                ? 'bg-[#0c3b2e] text-amber-300'
                : 'bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            {lang === 'zh' ? '今日推荐一题' : 'Daily WWYD'}
          </button>

          {[
            ['all', lang === 'zh' ? `全部 (${deck.length})` : `All (${deck.length})`],
            ['beginner', lang === 'zh' ? '入门' : 'Beginner'],
            ['intermediate', lang === 'zh' ? '进阶' : 'Intermediate'],
            ['advanced', lang === 'zh' ? '高难' : 'Advanced'],
          ].map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setTierFilter(k);
                const list = k === 'all' ? deck : deck.filter((p) => p.tier === k);
                if (list.length && !list.some((p) => p.id === puzzle.id)) {
                  selectPuzzle(list[0].id);
                }
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                tierFilter === k
                  ? 'bg-emerald-700 text-white'
                  : 'bg-[#f4f0e6] text-[#4b5a53] hover:bg-[#eae4d6]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-4 text-xs text-[#54645d]">
          <span>
            {lang === 'zh' ? '已刷' : 'Solved'}: <strong className="text-[#182620]">{stats.solved}</strong>
          </span>
          <span>
            {lang === 'zh' ? '最优命中' : 'Accuracy'}: <strong className="text-emerald-700">{accuracy}%</strong>
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => stepPuzzle(-1)}
              className="p-1.5 rounded-lg border border-[#dfd9ca] hover:bg-[#f4f0e6] cursor-pointer"
              title="Prev"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => stepPuzzle(1)}
              className="p-1.5 rounded-lg border border-[#dfd9ca] hover:bg-[#f4f0e6] cursor-pointer"
              title="Next"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Felt Tabletop Card */}
      <div className="rounded-3xl bg-gradient-to-b from-[#0e4233] to-[#0a2f25] p-5 sm:p-7 text-[#f6f3eb] shadow-lg border border-[#195947]">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
          <div>
            <div className="flex items-center gap-2 text-xs text-emerald-200/90 mb-1">
              <span className="px-2 py-0.5 rounded bg-white/10 font-mono uppercase">{puzzle.id}</span>
              <span>{lang === 'zh' ? puzzle.contextZh : puzzle.contextEn}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
              {lang === 'zh' ? puzzle.titleZh : puzzle.titleEn}
            </h2>
            <p className="text-xs sm:text-sm text-emerald-100/80 mt-1">
              {lang === 'zh' ? puzzle.tipZh : puzzle.tipEn}
            </p>
          </div>

          {rulePack === 'sichuan' && puzzle.voidSuit && (
            <div className="flex items-center gap-2 bg-rose-500/20 px-4 py-2.5 rounded-xl border border-rose-400/40">
              <span className="text-xs font-bold text-rose-200">本局定缺</span>
              <span className="text-lg font-extrabold text-white">缺{SUIT_ZH[puzzle.voidSuit]}</span>
            </div>
          )}

          {rulePack === 'riichi' && doraTileId >= 0 && (
            <div className="flex items-center gap-2.5 bg-black/25 px-3.5 py-2 rounded-xl border border-white/10">
              <span className="text-xs font-semibold text-amber-300 uppercase tracking-wider">
                {lang === 'zh' ? '宝牌' : 'Dora'}
              </span>
              <MahjongTile tileId={doraTileId} size="xs" showCode={showCodes} />
            </div>
          )}
        </div>

        {/* 14-Tile Interactive Rack */}
        <div className="bg-black/20 rounded-2xl p-4 sm:p-5 border border-white/10">
          <div className="text-xs text-emerald-200/80 mb-3 flex items-center justify-between">
            <span>
              {chosenDiscard === null
                ? lang === 'zh'
                  ? '点击下方 14 张手牌中的任意一张，选择你的切牌：'
                  : 'Click any tile from your 14-tile hand to choose your discard:'
                : lang === 'zh'
                  ? '已锁定选择（绿框 = 确定性最优解，红框 = 你的选择）'
                  : 'Result locked (Green = Math Optimal, Red = Your Choice)'}
            </span>
            <span className="font-mono text-[11px] text-emerald-300/70">{formatHand(parsed.counts)}</span>
          </div>

          <div className="grid grid-cols-7 gap-1 sm:flex sm:flex-wrap sm:items-end sm:justify-center sm:gap-2">
            {parsed.tiles.map((tileId, idx) => {
              let hl = '';
              if (chosenDiscard !== null) {
                if (analysis.optimalDiscards.includes(tileId)) hl = 'optimal';
                else if (tileId === chosenDiscard) hl = 'wrong';
              }
              return (
                <MahjongTile
                  key={`${tileId}-${idx}`}
                  tileId={tileId}
                  size="md"
                  fluid
                  showCode={showCodes}
                  highlight={hl}
                  disabled={chosenDiscard !== null}
                  onClick={() => handleTileClick(tileId)}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Verdict + Ranking + Grounded Coach */}
      {chosenCandidate && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-4">
            <div
              className={`rounded-2xl p-4 border flex flex-wrap items-center justify-between gap-3 ${
                chosenCandidate.isOptimal
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                  : 'bg-amber-50 border-amber-300 text-amber-950'
              }`}
            >
              <div className="flex items-start gap-3">
                {chosenCandidate.isOptimal ? (
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
                )}
                <div>
                  <h3 className="font-bold text-base">
                    {chosenCandidate.isOptimal
                      ? lang === 'zh'
                        ? `精准命中！切 ${tileName(chosenCandidate.discard, 'zh')} 是最优打法`
                        : `Spot on! Discarding ${tileName(chosenCandidate.discard, 'en')} is optimal.`
                      : lang === 'zh'
                        ? `切 ${tileName(chosenCandidate.discard, 'zh')} 非最优（推荐切 ${analysis.optimalDiscards.map((id) => tileShortLabel(id, 'zh')).join(' / ')}）`
                        : `Discarding ${tileName(chosenCandidate.discard, 'en')} loses efficiency (Best: ${analysis.optimalDiscards.map((id) => tileShortLabel(id, 'en')).join(' / ')})`}
                  </h3>
                  <p className="text-xs opacity-85 mt-0.5">
                    {lang === 'zh'
                      ? `你的切牌：${shantenText(chosenCandidate.shanten, 'zh', rulePack)} · ${chosenCandidate.ukeireTotal} 枚进张 ｜ 最优解：${shantenText(analysis.bestShanten, 'zh', rulePack)} · ${analysis.bestUkeire} 枚进张`
                      : `Your cut: ${shantenText(chosenCandidate.shanten, 'en', rulePack)} · ${chosenCandidate.ukeireTotal} tiles | Optimal: ${analysis.bestUkeire} tiles`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyShare}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-[#d6cfc0] hover:bg-[#f7f4ec] text-[#182620] cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  {lang === 'zh' ? '复制发牌友群' : 'Share Result'}
                </button>
                <button
                  type="button"
                  onClick={() => stepPuzzle(1)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#0c3b2e] hover:bg-[#12503f] text-white cursor-pointer"
                >
                  {lang === 'zh' ? '下一题' : 'Next Puzzle'}
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="bg-white border border-[#e4dfd3] rounded-2xl overflow-hidden shadow-xs">
              <div className="px-4 py-3 bg-[#f9f6ef] border-b border-[#e4dfd3] flex items-center justify-between">
                <h4 className="font-bold text-sm text-[#182620]">
                  {lang === 'zh' ? '全切牌选项确定性对比（按向听数 & 进张排序）' : 'Deterministic Discard Ranking'}
                </h4>
                <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                  {lang === 'zh' ? '100% 确定性实算' : '100% Verified Math'}
                </span>
              </div>

              <div className="divide-y divide-[#eee9dc]">
                {analysis.candidates.slice(0, 6).map((c, idx) => {
                  const isUser = c.discard === chosenDiscard;
                  return (
                    <div
                      key={c.discard}
                      className={`p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        c.isOptimal ? 'bg-emerald-50/45' : isUser ? 'bg-amber-50/60' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <span className="text-xs font-mono font-bold text-[#7c8a83] w-4">#{idx + 1}</span>
                        <MahjongTile tileId={c.discard} size="xs" showCode={showCodes} />
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-sm">{tileName(c.discard, lang)}</span>
                            {c.isOptimal && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-600 text-white">
                                {lang === 'zh' ? '最优' : 'BEST'}
                              </span>
                            )}
                            {isUser && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500 text-white">
                                {lang === 'zh' ? '你的选择' : 'YOU'}
                              </span>
                            )}
                            {c.mustCutVoidViolation && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-600 text-white">
                                未先打缺
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[#54645d] mt-0.5">
                            {shantenText(c.shanten, lang, rulePack)} ·{' '}
                            <strong className="text-[#182620]">{c.ukeireTotal}</strong>{' '}
                            {lang === 'zh' ? `枚 (${c.ukeireTypes}种)` : `tiles (${c.ukeireTypes} types)`}
                            {c.ukeireDelta !== null && c.ukeireDelta < 0 && (
                              <span className="text-rose-600 font-semibold ml-1.5">({c.ukeireDelta})</span>
                            )}
                          </div>
                          {c.waitInfo && (
                            <div className="text-[11px] text-emerald-700 font-medium mt-0.5">
                              {lang === 'zh' ? c.waitInfo.labelZh : c.waitInfo.labelEn}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1 sm:justify-end">
                        {c.ukeireTiles.slice(0, 9).map((u) => (
                          <div
                            key={u.tile}
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#f4f0e6] border border-[#e2dccd] text-[11px] font-mono text-[#23332c]"
                          >
                            <span>{tileShortLabel(u.tile, lang)}</span>
                            <span className="text-[10px] text-[#788780]">×{u.remaining}</span>
                          </div>
                        ))}
                        {c.ukeireTiles.length > 9 && (
                          <span className="text-[11px] text-[#6d7c75] self-center px-1">
                            +{c.ukeireTiles.length - 9}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-white border border-[#e4dfd3] rounded-2xl p-5 shadow-xs space-y-4 sticky top-24">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-[#0c3b2e] text-amber-300 flex items-center justify-center">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-[#182620]">
                      {lang === 'zh' ? '教练人话拆解（基于实算数据）' : 'Plain-Language Coach (Grounded)'}
                    </h4>
                    <p className="text-[11px] text-[#677770]">
                      {lang === 'zh' ? '绝不编造进张 · 只解释确定性数学' : 'Zero hallucinated math'}
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200">
                  {apiConfig?.apiKey
                    ? lang === 'zh'
                      ? '个人 AI Key 已连'
                      : 'Custom AI Active'
                    : lang === 'zh'
                      ? `免费 AI 追问余 ${aiUsesLeft} 次`
                      : `${aiUsesLeft} free asks`}
                </span>
              </div>

              <div className="rounded-xl bg-[#f9f6ef] border border-[#e6e0d2] p-4">
                <CoachText text={aiReply ? aiReply.text : deterministicText} />
              </div>

              <div className="space-y-2.5 pt-2 border-t border-[#ece7da]">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={followUp}
                    onChange={(e) => setFollowUp(e.target.value)}
                    placeholder={
                      lang === 'zh'
                        ? '追问教练：比如“这手能改做清一色/七对吗？”'
                        : 'Ask WHY: e.g. "Should I go for Full Flush?"'
                    }
                    className="flex-1 rounded-xl border border-[#dcd5c5] bg-[#fcfbf8] px-3 py-2 text-xs outline-none focus:border-emerald-700"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !aiLoading) handleAskAiCoach(followUp);
                    }}
                  />
                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={() => handleAskAiCoach(followUp)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#0c3b2e] hover:bg-[#12503f] text-white disabled:opacity-60 cursor-pointer shrink-0"
                  >
                    {aiLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : aiUsesLeft <= 0 && !apiConfig?.apiKey ? (
                      <Lock className="w-3.5 h-3.5 text-amber-300" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    {lang === 'zh' ? '深度讲解' : 'Explain'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenWaitlist('wwyd_pro')}
                  className="w-full py-2.5 px-3 rounded-xl text-xs font-semibold bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-200 transition cursor-pointer flex items-center justify-center gap-2"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                  {lang === 'zh'
                    ? '想要无限 AI 追问 + 错题本 + 线下牌局复盘？抢占早鸟名额'
                    : 'Want unlimited AI Coach + Mistake Book? Join Early Bird'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
