import React, { useState, useEffect, useMemo } from 'react';
import { Users, PlusCircle, RotateCcw, Copy, Undo2, ArrowRight, Receipt, Award } from 'lucide-react';
import { calcMinimumTransfers, calcTableAwards } from '../engine/settlement.js';
import { copyText } from '../utils/copyText.js';

const DEFAULT_PLAYERS = ['东家（我）', '南家（下家）', '西家（对家）', '北家（上家）'];

export default function TableLedger({ rulePack, latestResult, isDemoHand = false, onToast }) {
  const storageKey = `ts_ledger_rounds_${rulePack}`;
  const [players, setPlayers] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('ts_ledger_players') || 'null');
      return Array.isArray(saved) && saved.length === 4 ? saved : DEFAULT_PLAYERS;
    } catch {
      return DEFAULT_PLAYERS;
    }
  });

  const [rounds, setRounds] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  // Switch round history cleanly per rule pack (never mix Sichuan & Guangdong rounds!)
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
      setRounds(Array.isArray(saved) ? saved : []);
    } catch {
      setRounds([]);
    }
    setShowCheckout(false);
  }, [storageKey]);

  const [winnerIdx, setWinnerIdx] = useState(0);
  const [loserIdx, setLoserIdx] = useState(1);
  // In Sichuan Bloody (血战到底), already-won players exit, so subsequent Tsumo may only charge 2 or 1 active players!
  const [activePayers, setActivePayers] = useState([true, true, true, true]);
  const [showCheckout, setShowCheckout] = useState(false);
  const [recordCooldown, setRecordCooldown] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem('ts_ledger_players', JSON.stringify(players));
    } catch {
      // ignore
    }
  }, [players]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(rounds));
    } catch {
      // ignore
    }
  }, [rounds, storageKey]);

  const totals = useMemo(() => {
    const t = [0, 0, 0, 0];
    for (const r of rounds) {
      for (let i = 0; i < 4; i++) t[i] += r.deltas[i];
    }
    return t;
  }, [rounds]);

  const transfers = useMemo(() => calcMinimumTransfers(players, totals), [players, totals]);
  const awards = useMemo(() => calcTableAwards(players, rounds, totals), [players, rounds, totals]);

  function updateName(idx, name) {
    setPlayers((prev) => prev.map((p, i) => (i === idx ? name : p)));
  }

  function recordCurrentHand() {
    if (!latestResult?.valid || recordCooldown) return;
    const deltas = [0, 0, 0, 0];
    let payerCount = 0;

    if (latestResult.isTsumo) {
      for (let i = 0; i < 4; i++) {
        if (i === winnerIdx) continue;
        // In Sichuan Blood Battle, skip already-exited players; in Guangdong, all 3 others pay
        if (rulePack === 'sichuan' && !activePayers[i]) continue;
        deltas[i] = -latestResult.perPayer;
        payerCount++;
      }
      if (payerCount === 0) {
        onToast?.('请至少勾选 1 位在场未胡的付钱玩家', 'error');
        return;
      }
      deltas[winnerIdx] = latestResult.perPayer * payerCount;
    } else {
      const actualLoser = loserIdx === winnerIdx ? (winnerIdx + 1) % 4 : loserIdx;
      deltas[winnerIdx] = latestResult.perPayer;
      deltas[actualLoser] = -latestResult.perPayer;
      payerCount = 1;
    }

    const summary = latestResult.items.map((it) => it.zh).join(' + ');
    const nextRound = {
      id: Date.now(),
      rule: rulePack === 'sichuan' ? '川麻' : '广麻',
      winnerIdx,
      loserIdx: latestResult.isTsumo ? -1 : loserIdx === winnerIdx ? (winnerIdx + 1) % 4 : loserIdx,
      isTsumo: latestResult.isTsumo,
      payerCount,
      fan: latestResult.effectiveFan,
      perPayer: latestResult.perPayer,
      horse: latestResult.horseHitCount || 0,
      summary,
      deltas,
    };
    setRounds((prev) => [nextRound, ...prev].slice(0, 50));
    setRecordCooldown(true);
    setTimeout(() => setRecordCooldown(false), 1500);
    onToast?.(`已记入第 #${rounds.length + 1} 局！`, 'success');
  }

  function copyScoreboard() {
    const title = rulePack === 'sichuan' ? '四川血战' : '广东麻将';
    const lines = [
      `🀄【牌感教练 · ${title}散场战报】（共 ${rounds.length} 局）`,
      '',
      '📊 最终总分：',
      ...players.map((p, i) => `• ${p || DEFAULT_PLAYERS[i]}：${totals[i] >= 0 ? `+${totals[i]}` : totals[i]} 分`),
    ];

    if (transfers.length > 0) {
      lines.push('', '💸 最省事转账方案（只需转 ' + transfers.length + ' 笔）：');
      for (const t of transfers) {
        lines.push(`• ${t.fromName} ➜ 给 ${t.toName} 转 ${t.amount} 分`);
      }
    }

    if (awards.length > 0) {
      lines.push('', '🏅 本场趣味榜单：');
      for (const a of awards) {
        lines.push(`• ${a.emoji} ${a.title}：${a.player}（${a.detail}）`);
      }
    }

    copyText(lines.join('\n')).then((ok) => {
      if (ok) {
        onToast?.('已复制散场结账战报（含转账方案 + 趣味称号），直接发微信群！', 'success');
      } else {
        onToast?.('复制失败，请截图发群', 'error');
      }
    });
  }

  return (
    <div className="bg-white border border-[#e4dfd3] rounded-3xl p-4 sm:p-6 shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="w-5 h-5 text-emerald-700" />
          <div>
            <h3 className="font-bold text-sm sm:text-base text-[#182620]">
              4 人牌桌计分账本 & 散场智能结账
            </h3>
            <p className="text-[11px] text-[#64746d]">
              上面算完胡牌点「记入本局」，打完点「散场结账」自动算最少转账次数 + 颁雀神/慈善家称号。
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowCheckout((v) => !v)}
            disabled={rounds.length === 0}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-400 hover:bg-amber-300 text-[#14231c] disabled:opacity-40 cursor-pointer"
          >
            <Receipt className="w-3.5 h-3.5" />
            {showCheckout ? '收起结账单' : '散场结账'}
          </button>
          <button
            type="button"
            onClick={copyScoreboard}
            disabled={rounds.length === 0}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 disabled:opacity-40 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            复制微信战报
          </button>
          <button
            type="button"
            onClick={() => setRounds((prev) => prev.slice(1))}
            disabled={rounds.length === 0}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-[#dfd8c8] hover:bg-[#f4f0e6] disabled:opacity-40 cursor-pointer"
            title="撤销上一局"
          >
            <Undo2 className="w-3.5 h-3.5" />
            撤销
          </button>
          <button
            type="button"
            onClick={() => {
              setRounds([]);
              setShowCheckout(false);
            }}
            disabled={rounds.length === 0}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-[#dfd8c8] hover:bg-rose-50 hover:text-rose-700 disabled:opacity-40 cursor-pointer"
            title="清零重开"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            清零
          </button>
        </div>
      </div>

      {/* 4 Player Score Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {players.map((name, idx) => (
          <div
            key={idx}
            className={`rounded-xl p-3 border ${
              totals[idx] > 0
                ? 'bg-emerald-50/70 border-emerald-200'
                : totals[idx] < 0
                  ? 'bg-rose-50/50 border-rose-200'
                  : 'bg-[#faf8f3] border-[#e6e0d2]'
            }`}
          >
            <input
              type="text"
              value={name}
              onChange={(e) => updateName(idx, e.target.value)}
              className="w-full text-xs font-bold text-[#22322b] bg-transparent border-b border-dashed border-[#d4cdbd] pb-1 outline-none focus:border-emerald-700"
            />
            <div
              className={`text-xl font-extrabold font-mono mt-1.5 ${
                totals[idx] > 0 ? 'text-emerald-700' : totals[idx] < 0 ? 'text-rose-600' : 'text-[#5a6a63]'
              }`}
            >
              {totals[idx] > 0 ? `+${totals[idx]}` : totals[idx]}
            </div>
          </div>
        ))}
      </div>

      {/* Quick Record Bar */}
      {latestResult?.valid && (
        <div className="rounded-xl bg-[#f9f6ef] border border-[#e3dccb] p-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5">
              <span className="font-semibold text-[#475850]">胡牌者：</span>
              <select
                value={winnerIdx}
                onChange={(e) => setWinnerIdx(Number(e.target.value))}
                className="px-2 py-1 rounded-lg bg-white border border-[#d9d2c2] font-bold outline-none cursor-pointer"
              >
                {players.map((p, i) => (
                  <option key={i} value={i}>
                    {p || DEFAULT_PLAYERS[i]}
                  </option>
                ))}
              </select>
            </label>

            {!latestResult.isTsumo && (
              <label className="flex items-center gap-1.5">
                <span className="font-semibold text-[#475850]">点炮者：</span>
                <select
                  value={loserIdx === winnerIdx ? (winnerIdx + 1) % 4 : loserIdx}
                  onChange={(e) => setLoserIdx(Number(e.target.value))}
                  className="px-2 py-1 rounded-lg bg-white border border-[#d9d2c2] font-bold outline-none cursor-pointer"
                >
                  {players.map((p, i) =>
                    i === winnerIdx ? null : (
                      <option key={i} value={i}>
                        {p || DEFAULT_PLAYERS[i]}
                      </option>
                    )
                  )}
                </select>
              </label>
            )}

            {latestResult.isTsumo && rulePack === 'sichuan' && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-[#475850]">付钱在场家（血战已胡可取消勾选）：</span>
                {players.map((p, i) =>
                  i === winnerIdx ? null : (
                    <button
                      key={i}
                      type="button"
                      onClick={() =>
                        setActivePayers((prev) => prev.map((v, idx) => (idx === i ? !v : v)))
                      }
                      className={`px-2 py-0.5 rounded-md border font-semibold cursor-pointer ${
                        activePayers[i]
                          ? 'bg-emerald-100 border-emerald-400 text-emerald-900'
                          : 'bg-slate-100 border-slate-300 text-slate-400 line-through'
                      }`}
                    >
                      {p || DEFAULT_PLAYERS[i]}
                    </button>
                  )
                )}
              </div>
            )}

            <span className="text-[#5d6e67]">
              {isDemoHand ? '（当前为示例牌型，可点记账试用）' : ''}
            </span>
          </div>

          <button
            type="button"
            disabled={recordCooldown}
            onClick={recordCurrentHand}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0c3b2e] hover:bg-[#12503f] disabled:bg-emerald-700 text-white font-bold cursor-pointer disabled:cursor-default"
          >
            <PlusCircle className="w-4 h-4 text-amber-300" />
            {recordCooldown
              ? `✓ 已记入 #${rounds.length}`
              : `记入本局（+${
                  latestResult.isTsumo
                    ? latestResult.perPayer *
                      (rulePack === 'sichuan'
                        ? [0, 1, 2, 3].filter((i) => i !== winnerIdx && activePayers[i]).length
                        : 3)
                    : latestResult.perPayer
                }）`}
          </button>
        </div>
      )}

      {/* Smart Minimum-Transfer Checkout & Fun Awards Panel */}
      {showCheckout && rounds.length > 0 && (
        <div className="rounded-2xl bg-gradient-to-br from-[#0e4233] to-[#0a2f25] text-[#f6f3eb] p-4 sm:p-5 space-y-4 shadow-md border border-[#1a5c49]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                散场智能结账单 · 共 {rounds.length} 局
              </div>
              <h4 className="text-base sm:text-lg font-extrabold mt-0.5">
                最省事转账方案（只需转 {transfers.length} 笔，全部结清）
              </h4>
            </div>
            <button
              type="button"
              onClick={copyScoreboard}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#11231c] text-xs font-bold cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              一键复制发微信群
            </button>
          </div>

          {transfers.length === 0 ? (
            <div className="text-xs text-emerald-100/85 bg-black/20 rounded-xl p-3">
              四家正好打平，无需转账！
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {transfers.map((t, idx) => (
                <div
                  key={idx}
                  className="rounded-xl bg-white/10 border border-white/15 px-3.5 py-3 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    <span className="text-rose-200">{t.fromName}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span className="text-emerald-200">{t.toName}</span>
                  </div>
                  <span className="font-mono text-base font-extrabold text-amber-300">
                    {t.amount} 分
                  </span>
                </div>
              ))}
            </div>
          )}

          {awards.length > 0 && (
            <div className="pt-2 border-t border-white/15 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-200">
                <Award className="w-4 h-4 text-amber-300" />
                本场趣味颁奖
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {awards.map((a) => (
                  <div key={a.id} className="rounded-xl bg-black/25 border border-white/10 p-2.5 text-xs">
                    <div className="font-bold text-amber-300">
                      {a.emoji} {a.title}
                    </div>
                    <div className="font-bold text-white mt-0.5">{a.player}</div>
                    <div className="text-[11px] text-emerald-100/75">{a.detail}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Recent Rounds Log */}
      {rounds.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-[#4a5a53]">本场流水记录（最近 {Math.min(rounds.length, 6)} 局）</div>
          <div className="divide-y divide-[#f0ece1] border border-[#eae4d6] rounded-xl overflow-hidden text-xs">
            {rounds.slice(0, 6).map((r, i) => (
              <div key={r.id} className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 bg-[#fcfbf8]">
                <div>
                  <span className="font-mono text-[#7c8a83] mr-2">#{rounds.length - i}</span>
                  <strong className="text-[#0c3b2e]">{players[r.winnerIdx]}</strong>{' '}
                  {r.isTsumo ? '自摸' : `胡 ${players[r.loserIdx]}`}
                  <span className="text-[#5e6e67] ml-1.5">
                    ({r.rule} · {r.fan}番{r.horse ? ` · 中${r.horse}马` : ''})
                  </span>
                </div>
                <span className="font-mono font-bold text-emerald-700">
                  +{r.isTsumo ? r.perPayer * (r.payerCount ?? 3) : r.perPayer} 分
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
