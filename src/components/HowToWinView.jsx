import React, { useState, useEffect } from 'react';
import MahjongTile from './MahjongTile.jsx';
import { parseHand, tileShortLabel } from '../engine/tiles.js';
import { SICHUAN_RULE_CATALOG, GUANGDONG_RULE_CATALOG } from '../engine/chinese.js';
import { copyText } from '../utils/copyText.js';
import { trackEvent } from '../utils/diagnostics.js';

const INLINE_TERMS = {
  定缺: '开局选定一门打光，中途不可更改。',
  碰: '手里有对子，拿别人打出的第 3 张凑刻子。',
  杠: '凑齐 4 张一样的牌，川麻每杠算 1 根加番。',
  听牌: '手牌 13 张，只差最后 1 张就能胡牌。',
  查大叫: '流局时没听牌的人赔给已听牌的人。',
  花猪: '川麻流局手里还剩缺门牌，要赔最大分。',
  买马: '广麻胡牌后按马牌中几匹额外加分。',
};

export const HOW_TO_WIN_QUIZZES = {
  sichuan: [
    {
      id: 'sc-q1',
      prompt: '这副牌手里只有万和筒（已缺条），能胡吗？',
      hand: '123m456m789m234p55p',
      canWin: true,
      explain: '能胡！满足 4 组顺子 + 1 对将（五筒），且已缺条，是最标准的川麻平胡（底番 1 倍）。',
    },
    {
      id: 'sc-q2',
      prompt: '这副牌有 4 组顺子 + 1 对将，但在川麻里能胡吗？',
      hand: '123m456p789s234p55s',
      canWin: false,
      explain: '不能胡！万、筒、条三门齐全（花猪），川麻铁律是开局定缺一门且缺门必须打光才能胡。',
    },
    {
      id: 'sc-q3',
      prompt: '这副牌已缺条，仔细看右边筒子，能胡吗？',
      hand: '123m456m789m235p88p',
      canWin: false,
      explain: '不能胡！二筒、三筒、五筒不连号，凑不成顺子也不是刻子（把五筒换成一筒或四筒才能胡）。',
    },
  ],
  guangdong: [
    {
      id: 'gd-q1',
      prompt: '这副牌有字牌刻子（三个东）+ 三组数字顺子 + 一对二万，广麻能胡吗？',
      hand: '123m456p789s111z22m',
      canWin: true,
      explain: '能胡！广麻不要求缺门；字牌（东南西北中发白）可以做刻子或将，不能组顺子，这副刚好胡鸡胡。',
    },
    {
      id: 'gd-q2',
      prompt: '仔细看这 14 张牌，能直接胡吗？',
      hand: '123m456p789s235p88p',
      canWin: false,
      explain: '不能胡！二筒、三筒、五筒没组成顺子，把五筒换成一筒或四筒才凑齐 4 组面子 + 1 对将。',
    },
    {
      id: 'gd-q3',
      prompt: '1/9 万筒条 + 东南西北中发白全齐，加一对红中，广麻能胡吗？',
      hand: '19m19p19s12345677z',
      canWin: true,
      explain: '能胡！这是广麻特殊爆棚牌型「十三幺」，13 种幺九字牌各一张加任意一张成对即可直接胡。',
    },
  ],
};

function TermTip({ term, activeTerm, onToggle }) {
  const open = activeTerm === term;
  return (
    <span className="relative inline-flex items-center">
      <span>{term}</span>
      <button
        type="button"
        onClick={() => onToggle(open ? '' : term)}
        aria-label={`解释${term}`}
        className="ml-0.5 inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-[#e8f0ec] text-[#155e43] text-[10px] font-bold cursor-pointer"
      >
        ?
      </button>
    </span>
  );
}

export default function HowToWinView({
  rulePack,
  showCodes,
  onTryInCalc,
  onGoTab,
  onToast,
}) {
  const isSichuan = rulePack === 'sichuan';
  const catalog = isSichuan ? SICHUAN_RULE_CATALOG : GUANGDONG_RULE_CATALOG;
  const quizzes = HOW_TO_WIN_QUIZZES[rulePack] || HOW_TO_WIN_QUIZZES.sichuan;

  const [activeTerm, setActiveTerm] = useState('');
  const [pickedTileNote, setPickedTileNote] = useState('');
  const [answers, setAnswers] = useState({});

  useEffect(() => {
    trackEvent('enter_how_to_win', rulePack);
  }, [rulePack]);

  useEffect(() => {
    setAnswers({});
    setActiveTerm('');
  }, [rulePack]);

  const answeredCount = Object.keys(answers).length;
  const correctCount = quizzes.filter((q) => answers[q.id] === q.canWin).length;
  const allDone = answeredCount === quizzes.length;

  function handleAnswer(quiz, choice) {
    if (answers[quiz.id] !== undefined) return;
    const next = { ...answers, [quiz.id]: choice };
    setAnswers(next);
    if (Object.keys(next).length === quizzes.length) {
      const score = quizzes.filter((q) => next[q.id] === q.canWin).length;
      trackEvent('quiz_finish', { rule: rulePack, score });
    }
  }

  function copyReportCard() {
    const region = isSichuan ? '四川血战' : '广东麻将';
    const text = `【牌感入门小测成绩单】\n玩法：${region}\n成绩：${correctCount} / ${quizzes.length} 题答对\n已掌握：胡牌公式（4组+1对）${
      isSichuan ? '、开局定缺铁律、花猪避坑' : '、字牌刻子规则、基础胡牌'
    }`;
    copyText(text).then((ok) => {
      onToast?.(ok ? '入门成绩单已复制' : '复制失败，可直接截图', ok ? 'success' : 'error');
    });
  }

  const formulaGroups = [
    { label: '顺子', tiles: [0, 1, 2] },
    { label: '顺子', tiles: [3, 4, 5] },
    { label: '刻子', tiles: [13, 13, 13] },
    { label: '刻子', tiles: [17, 17, 17] },
    { label: '1对将', tiles: [16, 16] },
  ];

  const tileRows = isSichuan
    ? [
        { name: '万', range: [0, 9] },
        { name: '筒(饼)', range: [9, 18] },
        { name: '条(索)', range: [18, 27] },
      ]
    : [
        { name: '万', range: [0, 9] },
        { name: '筒(饼)', range: [9, 18] },
        { name: '条(索)', range: [18, 27] },
        { name: '字牌', range: [27, 34] },
      ];

  const flowSteps = isSichuan
    ? ['1. 开局定缺', '2. 摸一张打一张', '3. 碰 / 杠', '4. 有人胡牌', '5. 血战继续 / 查叫花猪']
    : ['1. 定庄 / 发牌', '2. 摸一张打一张', '3. 吃 / 碰 / 杠', '4. 推倒胡 / 平胡', '5. 买马算分'];

  return (
    <div className="space-y-3">
      {/* 1. Region Rule Card */}
      <section className="bg-white border border-[#e7e9ec] rounded-xl p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#191919]">
            {isSichuan ? '四川血战麻将入门' : '广东麻将入门（内测基础口径）'}
          </h2>
          <span className="text-[11px] text-[#777777]">3分钟认胡 · 2分钟懂一局</span>
        </div>

        <div className="flex flex-wrap gap-1.5 text-[11px]">
          {isSichuan ? (
            <>
              <span className="px-2 py-0.5 rounded bg-[#eef6f2] text-[#155e43] font-medium">108张无字牌</span>
              <span className="px-2 py-0.5 rounded bg-[#eef6f2] text-[#155e43] font-medium">开局必缺一门</span>
              <span className="px-2 py-0.5 rounded bg-[#eef6f2] text-[#155e43] font-medium">只碰杠不能吃</span>
            </>
          ) : (
            <>
              <span className="px-2 py-0.5 rounded bg-[#eef6f2] text-[#155e43] font-medium">136张含字(无花)</span>
              <span className="px-2 py-0.5 rounded bg-[#eef6f2] text-[#155e43] font-medium">可吃可碰可杠</span>
              <span className="px-2 py-0.5 rounded bg-[#eef6f2] text-[#155e43] font-medium">胡后买马算分</span>
            </>
          )}
        </div>

        {activeTerm && INLINE_TERMS[activeTerm] && (
          <div className="px-2.5 py-2 rounded-lg bg-[#f7fbf9] border border-[#dce8e2] flex items-center justify-between gap-2 text-xs text-[#2b3a33]">
            <span>
              <strong className="text-[#155e43]">{activeTerm}：</strong>
              {INLINE_TERMS[activeTerm]}
            </span>
            <button
              type="button"
              onClick={() => setActiveTerm('')}
              className="text-[11px] text-[#888888] shrink-0 cursor-pointer"
            >
              收起
            </button>
          </div>
        )}
      </section>

      {/* 2. Core Winning Formula (30s Visual) */}
      <section className="bg-white border border-[#e7e9ec] rounded-xl p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[13px] font-bold text-[#191919]">手牌摆成什么样才算胡？</h3>
          <span className="text-[11px] font-semibold text-[#155e43]">核心公式：4组 + 1对 = 14张</span>
        </div>

        <div className="rounded-lg bg-[#165b42] p-2.5 space-y-2">
          <div className="flex flex-wrap items-end justify-center gap-2">
            {formulaGroups.map((g, gi) => (
              <div key={gi} className="flex flex-col items-center gap-1">
                <div className="inline-flex items-center gap-0.5 bg-black/20 p-1 rounded-md">
                  {g.tiles.map((tid, ti) => (
                    <MahjongTile key={`${gi}-${ti}`} tileId={tid} size="xs" showCode={showCodes} />
                  ))}
                </div>
                <span className="text-[10px] text-white/85">{g.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="text-xs text-[#444444] space-y-1 leading-relaxed">
          <div>
            <strong>顺子</strong>：同花色连续 3 张（如一二三万）；<strong>刻子</strong>：3 张一样的牌（如三个五筒）；<strong>对子将</strong>：2 张一样的牌。
          </div>
          <div>
            <strong>特殊胡法</strong>：不碰不杠凑齐 <strong>7 个对子（七对）</strong>也能胡
            {!isSichuan && '；广麻还支持「十三幺」'}。
          </div>
        </div>

        {/* Collapsible Tile Names Reference */}
        <details className="pt-2 border-t border-[#f0f2f4] text-xs">
          <summary className="font-medium text-[#155e43] cursor-pointer select-none">
            零基础先认牌面（万 / 筒=饼 / 条=索{!isSichuan ? ' / 字牌' : ''}）
          </summary>
          <div className="mt-2.5 space-y-2">
            {pickedTileNote && (
              <div className="px-2.5 py-1.5 rounded bg-[#f4f5f7] text-[#191919] font-medium">
                你点的是：{pickedTileNote}
              </div>
            )}
            {tileRows.map(({ name, range: [start, end] }) => (
              <div key={name} className="flex items-center gap-1.5">
                <span className="w-11 text-[11px] text-[#666666] shrink-0">{name}</span>
                <div className="flex-1 grid grid-cols-9 gap-1 sm:flex sm:flex-wrap sm:gap-1">
                  {Array.from({ length: end - start }, (_, i) => {
                    const id = start + i;
                    return (
                      <MahjongTile
                        key={id}
                        tileId={id}
                        size="xs"
                        fluid
                        showCode={showCodes}
                        onClick={() => setPickedTileNote(tileShortLabel(id, 'zh'))}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
            {!isSichuan && (
              <p className="text-[11px] text-[#666666]">
                提示：字牌（东南西北中发白）只能做刻子或将，不能组成顺子。
              </p>
            )}
          </div>
        </details>
      </section>

      {/* 3. How One Round Flows (5 Steps + Dingque Rule) */}
      <section className="bg-white border border-[#e7e9ec] rounded-xl p-3.5 space-y-2.5">
        <h3 className="text-[13px] font-bold text-[#191919]">一局怎么打？（5 步走完）</h3>

        <div className="flex flex-wrap gap-1.5">
          {flowSteps.map((step, i) => (
            <div key={i} className="inline-flex items-center gap-1.5 text-xs">
              <span className="px-2 py-1 rounded-md bg-[#f4f5f7] text-[#191919] font-medium">
                {step}
              </span>
              {i < flowSteps.length - 1 && <span className="text-[#bbbbbb]">→</span>}
            </div>
          ))}
        </div>

        {isSichuan ? (
          <div className="rounded-lg bg-[#fffbeb] border border-[#fde68a] p-2.5 text-xs text-[#78350f] leading-relaxed space-y-1">
            <div className="font-semibold">
              30 秒懂<TermTip term="定缺" activeTerm={activeTerm} onToggle={setActiveTerm} />（川麻最核心铁律）
            </div>
            <div>
              开局看手里 13 张牌，挑<strong>张数最少、最散的一门</strong>定为缺门。<strong>定缺开局一次性选定，本局中途不可更改；手里缺门没打光不能胡牌</strong>，流局还剩缺门要赔
              <TermTip term="花猪" activeTerm={activeTerm} onToggle={setActiveTerm} />。
            </div>
            <div className="text-[#92400e]">
              小提示：过程中可<TermTip term="碰" activeTerm={activeTerm} onToggle={setActiveTerm} />/
              <TermTip term="杠" activeTerm={activeTerm} onToggle={setActiveTerm} />，有人胡牌后剩下人继续打（血战到底），摸完牌没
              <TermTip term="听牌" activeTerm={activeTerm} onToggle={setActiveTerm} />要
              <TermTip term="查大叫" activeTerm={activeTerm} onToggle={setActiveTerm} />。
            </div>
          </div>
        ) : (
          <div className="rounded-lg bg-[#f7fbf9] border border-[#dce8e2] p-2.5 text-xs text-[#33443c] leading-relaxed">
            广麻 136 张无花牌（无需补花）。定庄发牌后正常摸打，可吃/<TermTip term="碰" activeTerm={activeTerm} onToggle={setActiveTerm} />/
            <TermTip term="杠" activeTerm={activeTerm} onToggle={setActiveTerm} />，谁先胡牌本局就结束，接着进行
            <TermTip term="买马" activeTerm={activeTerm} onToggle={setActiveTerm} />算分。
          </div>
        )}

        <div className="flex items-center justify-between pt-1 text-xs">
          <button
            type="button"
            onClick={() => onGoTab('score')}
            className="text-[#155e43] font-semibold hover:underline cursor-pointer"
          >
            胡了怎么算分？→ 去③算番
          </button>
          <button
            type="button"
            onClick={() => onGoTab('practice')}
            className="text-[#555555] hover:text-[#191919] cursor-pointer"
          >
            想练手感？→ 去②练出牌
          </button>
        </div>
      </section>

      {/* 4. Interactive 3-Question Mini-Quiz */}
      <section className="bg-white border border-[#e7e9ec] rounded-xl p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[13px] font-bold text-[#191919]">动手测一测：这 3 副牌能胡吗？</h3>
          <span className="text-[11px] text-[#666666] tabular-nums">
            已答 {answeredCount}/{quizzes.length}
          </span>
        </div>

        <div className="space-y-3">
          {quizzes.map((q, idx) => {
            const parsed = parseHand(q.hand);
            const picked = answers[q.id];
            const isAnswered = picked !== undefined;
            const isRight = picked === q.canWin;

            return (
              <div key={q.id} className="rounded-lg border border-[#ebedf0] p-3 space-y-2.5 bg-[#fafafa]">
                <div className="text-xs font-medium text-[#191919]">
                  第 {idx + 1} 题：{q.prompt}
                </div>

                <div className="rounded-md bg-[#165b42] p-2">
                  <div className="grid grid-cols-7 gap-1 sm:flex sm:flex-wrap sm:justify-center sm:gap-1">
                    {parsed.tiles.map((tid, ti) => (
                      <MahjongTile key={`${q.id}-${ti}`} tileId={tid} size="xs" fluid showCode={showCodes} />
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isAnswered}
                    onClick={() => handleAnswer(q, true)}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      isAnswered && q.canWin
                        ? 'bg-[#155e43] text-white border-[#155e43]'
                        : isAnswered && picked === true && !q.canWin
                          ? 'bg-[#d93025] text-white border-[#d93025]'
                          : 'bg-white text-[#191919] border-[#dcdfe6] hover:border-[#155e43]'
                    }`}
                  >
                    能胡
                  </button>
                  <button
                    type="button"
                    disabled={isAnswered}
                    onClick={() => handleAnswer(q, false)}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      isAnswered && !q.canWin
                        ? 'bg-[#155e43] text-white border-[#155e43]'
                        : isAnswered && picked === false && q.canWin
                          ? 'bg-[#d93025] text-white border-[#d93025]'
                          : 'bg-white text-[#191919] border-[#dcdfe6] hover:border-[#155e43]'
                    }`}
                  >
                    不能胡
                  </button>
                </div>

                {isAnswered && (
                  <div
                    className={`text-xs rounded-md px-2.5 py-2 leading-relaxed ${
                      isRight
                        ? 'bg-[#eef6f2] text-[#155e43]'
                        : 'bg-[#fef2f2] text-[#b91c1c]'
                    }`}
                  >
                    <strong>{isRight ? '答对了：' : '再看一眼：'}</strong>
                    {q.explain}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {allDone && (
          <div className="rounded-lg bg-[#f7fbf9] border border-[#cde3d7] p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <div className="font-bold text-[#155e43]">
                入门小测完成：{correctCount} / {quizzes.length} 题答对
              </div>
              <div className="text-[#5b6b64] mt-0.5">
                {correctCount >= 2 ? '已经看懂基本胡牌规则，可以直接去练出牌或算番。' : '建议再看一眼上面的胡牌公式，点重测巩固一下。'}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAnswers({})}
                className="px-2.5 py-1.5 rounded-md border border-[#dcdfe6] bg-white text-[#555555] cursor-pointer"
              >
                重测
              </button>
              <button
                type="button"
                onClick={copyReportCard}
                className="px-3 py-1.5 rounded-md bg-[#155e43] text-white font-semibold cursor-pointer"
              >
                复制成绩单
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 5. Pattern Gallery (100% synced with Engine Catalog) */}
      <section className="bg-white border border-[#e7e9ec] rounded-xl p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[13px] font-bold text-[#191919]">
            {isSichuan ? '川麻常见胡牌牌型图鉴' : '广麻常见胡牌牌型图鉴'}
          </h3>
          <span className="text-[11px] text-[#888888]">点任意牌型可带去算番</span>
        </div>

        <div className="space-y-2.5">
          {catalog.patterns.map((p) => {
            const parsed = parseHand(p.hand);
            return (
              <div
                key={p.id}
                className="rounded-lg border border-[#ebedf0] p-2.5 space-y-2 bg-[#fcfcfd]"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-[#191919]">{p.name}</span>
                    <span className="px-1.5 py-0.5 rounded bg-[#eef6f2] text-[#155e43] text-[11px] font-semibold">
                      {p.fanLabel}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onTryInCalc(p.hand, p.opts)}
                    className="text-[11px] font-semibold text-[#155e43] hover:underline shrink-0 cursor-pointer"
                  >
                    去算番试算 →
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-0.5 sm:flex sm:flex-wrap sm:gap-1 bg-[#165b42] p-1.5 rounded-md">
                  {parsed.tiles.map((tid, ti) => (
                    <MahjongTile key={`${p.id}-${ti}`} tileId={tid} size="xs" fluid showCode={showCodes} />
                  ))}
                </div>

                <div className="text-[11px] text-[#555555]">{p.desc}</div>
              </div>
            );
          })}
        </div>

        {/* Modifier Reference (aligned with ③ calculator toggles) */}
        <div className="pt-2 border-t border-[#f0f2f4] space-y-1.5">
          <div className="text-xs font-semibold text-[#191919]">算番里常见加番与规则项</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] text-[#555555]">
            {catalog.modifiers.map((m) => (
              <div key={m.id} className="p-2 rounded-md bg-[#f7f8fa] border border-[#ebedf0]">
                <strong className="text-[#191919]">{m.name}：</strong>
                {m.desc}
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
