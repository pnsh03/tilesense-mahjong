import React, { useState, useEffect, useMemo } from 'react';
import { calcMinimumTransfers, calcTableAwards } from '../engine/settlement.js';
import { copyText } from '../utils/copyText.js';

const DEFAULT_PLAYERS = ['东家', '南家', '西家', '北家'];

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
    const sum = [0, 0, 0, 0];
    for (const r of rounds) {
      for (let i = 0; i < 4; i++) sum[i] += r.deltas[i] || 0;
    }
    return sum;
  }, [rounds]);

  const transfers = useMemo(() => calcMinimumTransfers(players, totals), [players, totals]);
  const awards = useMemo(() => calcTableAwards(players, rounds, totals), [players, rounds, totals]);

  function updateName(idx, val) {
    setPlayers((prev) => prev.map((p, i) => (i === idx ? val : p)));
  }

  function recordCurrentHand() {
    if (!latestResult?.valid || recordCooldown) return;
    const deltas = [0, 0, 0, 0];
    let payerCount = 1;
    if (latestResult.isTsumo) {
      const payers =
        rulePack === 'sichuan'
          ? [0, 1, 2, 3].filter((i) => i !== winnerIdx && activePayers[i])
          : [0, 1, 2, 3].filter((i) => i !== winnerIdx);
      if (payers.length === 0) {
        onToast?.('请至少勾选 1 位付钱玩家', 'error');
        return;
      }
      payerCount = payers.length;
      for (const i of payers) {
        deltas[i] -= latestResult.perPayer;
      }
      deltas[winnerIdx] += latestResult.perPayer * payerCount;
    } else {
      const actualLoser = loserIdx === winnerIdx ? (winnerIdx + 1) % 4 : loserIdx;
      deltas[actualLoser] -= latestResult.perPayer;
      deltas[winnerIdx] += latestResult.perPayer;
    }

    const entry = {
      id: Date.now(),
      rule: rulePack === 'sichuan' ? '川麻' : '广麻',
      winnerIdx,
      loserIdx: latestResult.isTsumo ? -1 : loserIdx === winnerIdx ? (winnerIdx + 1) % 4 : loserIdx,
      isTsumo: latestResult.isTsumo,
      payerCount,
      fan: latestResult.effectiveFan,
      perPayer: latestResult.perPayer,
      horse: latestResult.horseHitCount || 0,
      deltas,
    };
    setRounds((prev) => [entry, ...prev]);
    setRecordCooldown(true);
    setTimeout(() => setRecordCooldown(false), 1200);
    onToast?.(`已记第 ${rounds.length + 1} 局`, 'success');
  }

  function copyScoreboard() {
    const title = rulePack === 'sichuan' ? '川麻血战' : '广东麻将';
    const lines = [
      `【${title} 结账单 · 共 ${rounds.length} 局】`,
      ...players.map((p, i) => `${p || DEFAULT_PLAYERS[i]}：${totals[i] >= 0 ? `+${totals[i]}` : totals[i]} 分`),
    ];

    if (transfers.length > 0) {
      lines.push('', `转账方案（共 ${transfers.length} 笔）：`);
      for (const t of transfers) {
        lines.push(`${t.fromName} -> ${t.toName}：${t.amount} 分`);
      }
    } else if (rounds.length > 0) {
      lines.push('', '四家打平，不用转账。');
    }

    if (awards.length > 0) {
      lines.push('', '本场榜单：');
      for (const a of awards) {
        lines.push(`${a.title}：${a.player}（${a.detail}）`);
      }
    }

    copyText(lines.join('\n')).then((ok) => {
      if (ok) {
        onToast?.('结账单已复制，直接发群里', 'success');
      } else {
        onToast?.('复制失败，请截图发群', 'error');
      }
    });
  }

  return (
    <section className="bg-white border border-[#e7e9ec] rounded-xl overflow-hidden">
      {/* Header Row */}
      <div className="px-3.5 py-2.5 border-b border-[#f0f2f4] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-[13px] text-[#191919]">四人记账</span>
          {rounds.length > 0 && (
            <span className="text-[11px] text-[#888888] tabular-nums">已记 {rounds.length} 局</span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowCheckout((v) => !v)}
            disabled={rounds.length === 0}
            className="px-2.5 py-1 rounded-md text-xs font-semibold bg-[#155e43] text-white disabled:opacity-35 cursor-pointer"
          >
            {showCheckout ? '收起总账' : '算总账'}
          </button>
          <button
            type="button"
            onClick={copyScoreboard}
            disabled={rounds.length === 0}
            className="px-2.5 py-1 rounded-md text-xs font-medium bg-[#f4f5f7] text-[#333333] disabled:opacity-35 cursor-pointer"
          >
            发群里
          </button>
          <button
            type="button"
            onClick={() => setRounds((prev) => prev.slice(1))}
            disabled={rounds.length === 0}
            className="px-2 py-1 rounded-md text-xs text-[#666666] hover:bg-[#f4f5f7] disabled:opacity-35 cursor-pointer"
          >
            撤销
          </button>
          <button
            type="button"
            onClick={() => {
              setRounds([]);
              setShowCheckout(false);
            }}
            disabled={rounds.length === 0}
            className="px-2 py-1 rounded-md text-xs text-[#d93025] hover:bg-[#fef2f2] disabled:opacity-35 cursor-pointer"
          >
            清零
          </button>
        </div>
      </div>

      {/* 4-Player Balance Grid */}
      <div className="grid grid-cols-4 divide-x divide-[#f0f2f4] border-b border-[#f0f2f4]">
        {players.map((name, idx) => (
          <div key={idx} className="px-2.5 py-3 text-center">
            <input
              type="text"
              value={name}
              onChange={(e) => updateName(idx, e.target.value)}
              className="w-full text-center text-xs font-medium text-[#555555] bg-transparent outline-none focus:text-[#191919] truncate"
            />
            <div
              className={`text-lg font-bold tabular-nums mt-1 ${
                totals[idx] > 0
                  ? 'text-[#155e43]'
                  : totals[idx] < 0
                    ? 'text-[#d93025]'
                    : 'text-[#888888]'
              }`}
            >
              {totals[idx] > 0 ? `+${totals[idx]}` : totals[idx]}
            </div>
          </div>
        ))}
      </div>

      {/* Record Bar */}
      {latestResult?.valid && (
        <div className="px-3.5 py-2.5 bg-[#fafafa] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1">
              <span className="text-[#666666]">胡牌</span>
              <select
                value={winnerIdx}
                onChange={(e) => setWinnerIdx(Number(e.target.value))}
                className="px-2 py-1 rounded-md bg-white border border-[#dcdfe6] font-medium outline-none cursor-pointer"
              >
                {players.map((p, i) => (
                  <option key={i} value={i}>
                    {p || DEFAULT_PLAYERS[i]}
                  </option>
                ))}
              </select>
            </label>

            {!latestResult.isTsumo && (
              <label className="inline-flex items-center gap-1">
                <span className="text-[#666666]">点炮</span>
                <select
                  value={loserIdx === winnerIdx ? (winnerIdx + 1) % 4 : loserIdx}
                  onChange={(e) => setLoserIdx(Number(e.target.value))}
                  className="px-2 py-1 rounded-md bg-white border border-[#dcdfe6] font-medium outline-none cursor-pointer"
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
              <div className="flex items-center gap-1">
                <span className="text-[#666666]">付钱</span>
                {players.map((p, i) =>
                  i === winnerIdx ? null : (
                    <button
                      key={i}
                      type="button"
                      onClick={() =>
                        setActivePayers((prev) => prev.map((v, idx) => (idx === i ? !v : v)))
                      }
                      className={`px-1.5 py-0.5 rounded border text-[11px] cursor-pointer ${
                        activePayers[i]
                          ? 'bg-[#eaf5f0] border-[#a7d7c5] text-[#155e43] font-medium'
                          : 'bg-white border-[#e0e3e7] text-[#aaaaaa] line-through'
                      }`}
                    >
                      {p || DEFAULT_PLAYERS[i]}
                    </button>
                  )
                )}
              </div>
            )}

            {isDemoHand && <span className="text-[11px] text-[#999999]">示例牌</span>}
          </div>

          <button
            type="button"
            disabled={recordCooldown}
            onClick={recordCurrentHand}
            className="px-3.5 py-1.5 rounded-lg bg-[#155e43] hover:bg-[#104c36] disabled:bg-[#5b9b83] text-white font-semibold tabular-nums cursor-pointer"
          >
            {recordCooldown
              ? `已记 #${rounds.length}`
              : `记一笔 +${
                  latestResult.isTsumo
                    ? latestResult.perPayer *
                      (rulePack === 'sichuan'
                        ? [0, 1, 2, 3].filter((i) => i !== winnerIdx && activePayers[i]).length
                        : 3)
                    : latestResult.perPayer
                }`}
          </button>
        </div>
      )}

      {/* Checkout Receipt */}
      {showCheckout && rounds.length > 0 && (
        <div className="px-3.5 py-3.5 bg-[#f7fbf9] border-t border-[#e5efe9] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-semibold text-[#155e43]">
              结账单 · 共 {rounds.length} 局{transfers.length > 0 ? `（只需转 ${transfers.length} 笔）` : ''}
            </div>
            <button
              type="button"
              onClick={copyScoreboard}
              className="px-2.5 py-1 rounded-md bg-[#155e43] text-white text-xs font-medium cursor-pointer"
            >
              复制发群里
            </button>
          </div>

          {transfers.length === 0 ? (
            <div className="text-xs text-[#666666]">四家刚好打平，不用转账。</div>
          ) : (
            <div className="bg-white rounded-lg border border-[#dce6e0] divide-y divide-[#eef3f0]">
              {transfers.map((t, idx) => (
                <div key={idx} className="px-3 py-2 flex items-center justify-between text-xs">
                  <span className="text-[#333333]">
                    <strong className="text-[#d93025]">{t.fromName}</strong>
                    <span className="mx-1.5 text-[#999999]">→</span>
                    <strong className="text-[#155e43]">{t.toName}</strong>
                  </span>
                  <span className="font-bold tabular-nums text-[#191919]">{t.amount} 分</span>
                </div>
              ))}
            </div>
          )}

          {awards.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {awards.map((a) => (
                <span
                  key={a.id}
                  className="px-2 py-1 rounded-md bg-white border border-[#e2e8e4] text-[11px] text-[#444444]"
                >
                  <strong className="text-[#155e43]">{a.title}</strong> · {a.player}（{a.detail}）
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Compact Recent Rounds */}
      {rounds.length > 0 && (
        <div className="border-t border-[#f0f2f4] divide-y divide-[#f5f6f7] text-xs">
          {rounds.slice(0, 6).map((r, i) => (
            <div key={r.id} className="px-3.5 py-2 flex items-center justify-between gap-2">
              <div className="text-[#333333] truncate">
                <span className="text-[#999999] tabular-nums mr-1.5">#{rounds.length - i}</span>
                <strong>{players[r.winnerIdx] || DEFAULT_PLAYERS[r.winnerIdx]}</strong>{' '}
                {r.isTsumo ? '自摸' : `胡 ${players[r.loserIdx] || DEFAULT_PLAYERS[r.loserIdx]}`}
                <span className="text-[#888888] ml-1.5">
                  {r.fan}番{r.horse ? ` · 中${r.horse}马` : ''}
                </span>
              </div>
              <span className="font-semibold tabular-nums text-[#155e43] shrink-0">
                +{r.isTsumo ? r.perPayer * (r.payerCount ?? 3) : r.perPayer}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
