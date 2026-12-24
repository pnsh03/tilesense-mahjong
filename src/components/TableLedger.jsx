import React, { useState, useEffect } from 'react';
import { Users, PlusCircle, RotateCcw, Copy, Undo2 } from 'lucide-react';

const DEFAULT_PLAYERS = ['东家（我）', '南家（下家）', '西家（对家）', '北家（上家）'];

export default function TableLedger({ rulePack, latestResult, onToast }) {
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
      const saved = JSON.parse(localStorage.getItem('ts_ledger_rounds') || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  const [winnerIdx, setWinnerIdx] = useState(0);
  const [loserIdx, setLoserIdx] = useState(1);

  useEffect(() => {
    try {
      localStorage.setItem('ts_ledger_players', JSON.stringify(players));
    } catch {
      // ignore
    }
  }, [players]);

  useEffect(() => {
    try {
      localStorage.setItem('ts_ledger_rounds', JSON.stringify(rounds));
    } catch {
      // ignore
    }
  }, [rounds]);

  const totals = [0, 0, 0, 0];
  for (const r of rounds) {
    for (let i = 0; i < 4; i++) totals[i] += r.deltas[i];
  }

  function updateName(idx, name) {
    setPlayers((prev) => prev.map((p, i) => (i === idx ? name : p)));
  }

  function recordCurrentHand() {
    if (!latestResult?.valid) return;
    const deltas = [0, 0, 0, 0];
    if (latestResult.isTsumo) {
      for (let i = 0; i < 4; i++) {
        if (i === winnerIdx) deltas[i] = latestResult.perPayer * 3;
        else deltas[i] = -latestResult.perPayer;
      }
    } else {
      const actualLoser = loserIdx === winnerIdx ? (winnerIdx + 1) % 4 : loserIdx;
      deltas[winnerIdx] = latestResult.perPayer;
      deltas[actualLoser] = -latestResult.perPayer;
    }

    const summary = latestResult.items.map((it) => it.zh).join(' + ');
    const nextRound = {
      id: Date.now(),
      rule: rulePack === 'sichuan' ? '川麻' : '广麻',
      winnerIdx,
      loserIdx: latestResult.isTsumo ? -1 : loserIdx === winnerIdx ? (winnerIdx + 1) % 4 : loserIdx,
      isTsumo: latestResult.isTsumo,
      fan: latestResult.effectiveFan,
      perPayer: latestResult.perPayer,
      horse: latestResult.horseHitCount || 0,
      summary,
      deltas,
    };
    setRounds((prev) => [nextRound, ...prev].slice(0, 50));
    onToast?.('已记入 4 人牌桌账本！', 'success');
  }

  function copyScoreboard() {
    const title = rulePack === 'sichuan' ? '四川血战' : '广东麻将';
    const lines = [
      `【TileSense ${title} · 4人牌局战报】（共 ${rounds.length} 局）`,
      ...players.map((p, i) => `• ${p || DEFAULT_PLAYERS[i]}：${totals[i] >= 0 ? `+${totals[i]}` : totals[i]} 分`),
    ];
    if (rounds[0]) {
      const r = rounds[0];
      lines.push(
        `最近一局：${players[r.winnerIdx]} ${r.isTsumo ? '自摸' : `胡 ${players[r.loserIdx]}`}（${r.fan}番${r.horse ? ` · 中${r.horse}马` : ''}，${r.isTsumo ? `三家各付${r.perPayer}` : `付${r.perPayer}`}）`
      );
    }
    navigator.clipboard?.writeText(lines.join('\n')).then(
      () => onToast?.('已复制 4 人微信战报，直接发群里结算！', 'success'),
      () => onToast?.('复制失败', 'error')
    );
  }

  return (
    <div className="bg-white border border-[#e4dfd3] rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="w-5 h-5 text-emerald-700" />
          <div>
            <h3 className="font-bold text-sm sm:text-base text-[#182620]">
              4 人牌桌实时计分账本（线下搓麻将 / 四人实测记账用）
            </h3>
            <p className="text-[11px] text-[#64746d]">
              上面算完胡牌番数和买马，点一下“记入本局”自动算清 4 家总账，还能一键发微信群战报。
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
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
            onClick={() => setRounds([])}
            disabled={rounds.length === 0}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-[#dfd8c8] hover:bg-rose-50 hover:text-rose-700 disabled:opacity-40 cursor-pointer"
            title="清零重开"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            清零
          </button>
        </div>
      </div>

      {/* 4 Player Score Cards (Editable Names) */}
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

      {/* Quick Record Bar tied to current calculator result */}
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

            <span className="text-[#5d6e67]">
              （将按上方结果记账：{latestResult.isTsumo ? `三家各付 ${latestResult.perPayer}` : `点炮付 ${latestResult.perPayer}`}）
            </span>
          </div>

          <button
            type="button"
            onClick={recordCurrentHand}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0c3b2e] hover:bg-[#12503f] text-white font-bold cursor-pointer"
          >
            <PlusCircle className="w-4 h-4 text-amber-300" />
            记入本局（+{latestResult.totalWin}）
          </button>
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
                  +{r.isTsumo ? r.perPayer * 3 : r.perPayer} 分
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
