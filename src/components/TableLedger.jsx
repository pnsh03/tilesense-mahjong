import React, { useState, useEffect, useMemo, useRef } from 'react';
import { calcMinimumTransfers, calcTableAwards, verifyZeroSum } from '../engine/settlement.js';
import { copyText } from '../utils/copyText.js';
import { trackEvent } from '../utils/diagnostics.js';

const DEFAULT_PLAYERS = ['东家', '南家', '西家', '北家'];
const QUICK_SCORES = [1, 2, 4, 8, 16, 32];
const GANG_SCORES = [1, 2, 4];

export default function TableLedger({
  rulePack,
  pendingCalcResult = null,
  onClearPending,
  onToast,
}) {
  const isSichuan = rulePack === 'sichuan';
  const storageKey = `ts_ledger_rounds_${rulePack}`;
  const stateKey = `ts_ledger_meta_${rulePack}`;

  const [players, setPlayers] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('ts_ledger_players') || 'null');
      return Array.isArray(saved) && saved.length === 4 ? saved : DEFAULT_PLAYERS;
    } catch {
      return DEFAULT_PLAYERS;
    }
  });

  const [entries, setEntries] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  const [meta, setMeta] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(stateKey) || 'null');
      if (saved && Number.isInteger(saved.roundNo) && Array.isArray(saved.exited)) {
        return saved;
      }
    } catch {
      // ignore
    }
    return { roundNo: 1, exited: [false, false, false, false] };
  });

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
      setEntries(Array.isArray(saved) ? saved : []);
    } catch {
      setEntries([]);
    }
    try {
      const savedMeta = JSON.parse(localStorage.getItem(stateKey) || 'null');
      setMeta(
        savedMeta && Number.isInteger(savedMeta.roundNo) && Array.isArray(savedMeta.exited)
          ? savedMeta
          : { roundNo: 1, exited: [false, false, false, false] }
      );
    } catch {
      setMeta({ roundNo: 1, exited: [false, false, false, false] });
    }
    setShowCheckout(false);
  }, [storageKey, stateKey]);

  useEffect(() => {
    try {
      localStorage.setItem('ts_ledger_players', JSON.stringify(players));
    } catch {
      // ignore
    }
  }, [players]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(entries));
    } catch {
      // ignore
    }
  }, [entries, storageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(stateKey, JSON.stringify(meta));
    } catch {
      // ignore
    }
  }, [meta, stateKey]);

  // Quick-record form state
  const [entryMode, setEntryMode] = useState('hu'); // 'hu' | 'gang' | 'liuju'
  const [winnerIdx, setWinnerIdx] = useState(0);
  const [loserIdx, setLoserIdx] = useState(1);
  const [isTsumo, setIsTsumo] = useState(true);
  const [gangType, setGangType] = useState('an'); // 'an' (暗杠/补杠-在场各家付) | 'ming' (明杠-点杠者付)
  const [liujuLabel, setLiujuLabel] = useState('查大叫'); // '查大叫' | '查花猪' | '退税'
  const [scoreAmount, setScoreAmount] = useState(2);
  const [noteLabel, setNoteLabel] = useState('');
  const [horseCount, setHorseCount] = useState(0);
  const [showCheckout, setShowCheckout] = useState(false);
  const [showAllLog, setShowAllLog] = useState(false);
  const [showAwards, setShowAwards] = useState(true);
  const [recordCooldown, setRecordCooldown] = useState(false);
  const interactionStartRef = useRef(null);

  // Sync incoming calculation result from ③ 算番
  useEffect(() => {
    if (!pendingCalcResult?.valid) return;
    setEntryMode('hu');
    setIsTsumo(Boolean(pendingCalcResult.isTsumo));
    setScoreAmount(pendingCalcResult.perPayer || 1);
    setHorseCount(pendingCalcResult.horseHitCount || 0);
    setNoteLabel(
      `${pendingCalcResult.effectiveFan === 0 ? '底番' : `${pendingCalcResult.effectiveFan}番`}`
    );
    interactionStartRef.current = Date.now();
  }, [pendingCalcResult]);

  function markStart() {
    if (!interactionStartRef.current) {
      interactionStartRef.current = Date.now();
    }
  }

  const totals = useMemo(() => {
    const sum = [0, 0, 0, 0];
    for (const r of entries) {
      for (let i = 0; i < 4; i++) sum[i] += r.deltas[i] || 0;
    }
    return sum;
  }, [entries]);

  const zeroCheck = useMemo(() => verifyZeroSum(totals), [totals]);
  const transfers = useMemo(() => calcMinimumTransfers(players, totals), [players, totals]);
  const awards = useMemo(() => calcTableAwards(players, entries, totals), [players, entries, totals]);

  function safePlayer(i) {
    return players[i] || DEFAULT_PLAYERS[i];
  }

  function updateName(idx, val) {
    setPlayers((prev) => prev.map((p, i) => (i === idx ? val : p)));
  }

  function toggleExited(idx) {
    setMeta((prev) => ({
      ...prev,
      exited: prev.exited.map((v, i) => (i === idx ? !v : v)),
    }));
  }

  function startNextRound() {
    setMeta((prev) => ({
      roundNo: prev.roundNo + 1,
      exited: [false, false, false, false],
    }));
    onToast?.(`已开启第 ${meta.roundNo + 1} 局（四家均在场）`, 'success');
  }

  const activePayerList = useMemo(() => {
    return [0, 1, 2, 3].filter((i) => i !== winnerIdx && (!isSichuan || !meta.exited[i]));
  }, [winnerIdx, isSichuan, meta.exited]);

  function handleRecord() {
    if (recordCooldown) return;
    const amt = Math.max(1, Math.round(Number(scoreAmount) || 0));
    if (!amt) {
      onToast?.('请输入大于 0 的分值', 'error');
      return;
    }

    const deltas = [0, 0, 0, 0];
    const actualLoser = loserIdx === winnerIdx ? (winnerIdx + 1) % 4 : loserIdx;
    let desc = '';
    let isMultiPay = false;
    let payerCount = 1;

    if (entryMode === 'hu') {
      if (isTsumo) {
        if (activePayerList.length === 0) {
          onToast?.('桌上已无付分玩家，请点「开启下一局」或取消已下桌标记', 'error');
          return;
        }
        isMultiPay = true;
        payerCount = activePayerList.length;
        for (const p of activePayerList) deltas[p] -= amt;
        deltas[winnerIdx] += amt * payerCount;
        desc = `自摸${noteLabel ? ` · ${noteLabel}` : ''}${horseCount ? ` · 中${horseCount}马` : ''}`;
      } else {
        deltas[actualLoser] -= amt;
        deltas[winnerIdx] += amt;
        desc = `胡 ${safePlayer(actualLoser)}${noteLabel ? ` · ${noteLabel}` : ''}${horseCount ? ` · 中${horseCount}马` : ''}`;
      }
    } else if (entryMode === 'gang') {
      if (gangType === 'an') {
        if (activePayerList.length === 0) {
          onToast?.('请至少保留 1 位在场付分玩家', 'error');
          return;
        }
        isMultiPay = true;
        payerCount = activePayerList.length;
        for (const p of activePayerList) deltas[p] -= amt;
        deltas[winnerIdx] += amt * payerCount;
        desc = `暗杠/补杠（${payerCount}家付）`;
      } else {
        deltas[actualLoser] -= amt;
        deltas[winnerIdx] += amt;
        desc = `明杠（${safePlayer(actualLoser)}点杠）`;
      }
    } else {
      // 流局结算：查大叫 / 查花猪 / 退税
      deltas[actualLoser] -= amt;
      deltas[winnerIdx] += amt;
      desc = `${liujuLabel}（${safePlayer(actualLoser)}赔）`;
    }

    const entry = {
      id: Date.now() + Math.floor(Math.random() * 1000),
      roundNo: meta.roundNo,
      type: entryMode,
      rule: isSichuan ? '川麻' : '广麻',
      winnerIdx,
      loserIdx: isMultiPay ? -1 : actualLoser,
      isTsumo: entryMode === 'hu' && isTsumo,
      payerCount,
      perPayer: amt,
      horse: entryMode === 'hu' ? horseCount : 0,
      desc,
      deltas,
    };

    setEntries((prev) => [entry, ...prev]);

    // Sichuan Blood-Battle: auto-mark winner as 已胡下桌 after a Hu entry!
    if (isSichuan && entryMode === 'hu') {
      setMeta((prev) => ({
        ...prev,
        exited: prev.exited.map((v, i) => (i === winnerIdx ? true : v)),
      }));
    }

    const durationMs = interactionStartRef.current
      ? Math.min(60000, Date.now() - interactionStartRef.current)
      : null;
    interactionStartRef.current = null;
    trackEvent('ledger_record', { type: entryMode, durationMs });

    onClearPending?.();
    setNoteLabel('');
    setHorseCount(0);
    setRecordCooldown(true);
    setTimeout(() => setRecordCooldown(false), 900);
    onToast?.(`已记入第 ${meta.roundNo} 局`, 'success');
  }

  function deleteEntry(id) {
    setEntries((prev) => prev.filter((e) => e.id !== id));
    onToast?.('已删除该笔记录', 'info');
  }

  function copyScoreboard() {
    const title = isSichuan ? '川麻血战' : '广东麻将';
    const lines = [
      `【${title} 牌局结算单 · 共 ${entries.length} 笔】`,
      ...players.map((p, i) => `${p || DEFAULT_PLAYERS[i]}：${totals[i] >= 0 ? `+${totals[i]}` : totals[i]} 分`),
    ];

    if (transfers.length > 0) {
      lines.push('', `最简结算方案（共 ${transfers.length} 笔）：`);
      for (const t of transfers) {
        lines.push(`${t.fromName} 给 ${t.toName}：${t.amount} 分`);
      }
    } else if (entries.length > 0) {
      lines.push('', '四家刚好打平，无需结算。');
    }

    if (showAwards && awards.length > 0) {
      lines.push('', '本场趣味榜单：');
      for (const a of awards) {
        lines.push(`${a.title}：${a.player}（${a.detail}）`);
      }
    }

    copyText(lines.join('\n')).then((ok) => {
      onToast?.(ok ? '结算单已复制，直接发微信群' : '复制失败，请截图发群', ok ? 'success' : 'error');
    });
  }

  const previewWinTotal =
    (entryMode === 'hu' && isTsumo) || (entryMode === 'gang' && gangType === 'an')
      ? Math.max(1, Number(scoreAmount) || 0) * activePayerList.length
      : Math.max(1, Number(scoreAmount) || 0);

  const visibleEntries = showAllLog ? entries : entries.slice(0, 5);

  return (
    <div className="space-y-3">
      {/* Main Ledger Card */}
      <section className="bg-white border border-[#e7e9ec] rounded-xl overflow-hidden">
        {/* Top Bar */}
        <div className="px-3.5 py-2.5 border-b border-[#f0f2f4] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-[13px] text-[#191919]">
              四人记账 · 第 {meta.roundNo} 局
            </span>
            {entries.length > 0 && (
              <span className="text-[11px] text-[#888888] tabular-nums">共 {entries.length} 笔</span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowCheckout((v) => !v)}
              disabled={entries.length === 0}
              className="px-2.5 py-1 rounded-md text-xs font-semibold bg-[#155e43] text-white disabled:opacity-35 cursor-pointer"
            >
              {showCheckout ? '收起总账' : '算总账'}
            </button>
            <button
              type="button"
              onClick={copyScoreboard}
              disabled={entries.length === 0}
              className="px-2.5 py-1 rounded-md text-xs font-medium bg-[#f4f5f7] text-[#333333] disabled:opacity-35 cursor-pointer"
            >
              发群里
            </button>
            <button
              type="button"
              onClick={() => setEntries((prev) => prev.slice(1))}
              disabled={entries.length === 0}
              className="px-2 py-1 rounded-md text-xs text-[#666666] hover:bg-[#f4f5f7] disabled:opacity-35 cursor-pointer"
            >
              撤销
            </button>
            <button
              type="button"
              onClick={() => {
                setEntries([]);
                setMeta({ roundNo: 1, exited: [false, false, false, false] });
                setShowCheckout(false);
                onToast?.('账本已清零，开启新一场', 'info');
              }}
              disabled={entries.length === 0 && meta.roundNo === 1}
              className="px-2 py-1 rounded-md text-xs text-[#d93025] hover:bg-[#fef2f2] disabled:opacity-35 cursor-pointer"
            >
              新开一场
            </button>
          </div>
        </div>

        {/* Zero-Sum Check Alert */}
        {!zeroCheck.balanced && (
          <div className="px-3.5 py-2 bg-[#fef2f2] border-b border-[#fee2e2] text-xs font-semibold text-[#b91c1c]">
            账目不平（四家合计 {zeroCheck.sum} 分），请核对下方流水！
          </div>
        )}

        {/* 4-Player Balance Grid */}
        <div className="grid grid-cols-4 divide-x divide-[#f0f2f4] border-b border-[#f0f2f4]">
          {players.map((name, idx) => (
            <div key={idx} className="px-2 py-3 text-center space-y-1">
              <input
                type="text"
                value={name}
                onChange={(e) => updateName(idx, e.target.value)}
                aria-label={`玩家${idx + 1}昵称`}
                className="w-full text-center text-xs font-medium text-[#555555] bg-transparent outline-none focus:text-[#191919] truncate"
              />
              <div
                className={`text-lg font-bold tabular-nums ${
                  totals[idx] > 0
                    ? 'text-[#155e43]'
                    : totals[idx] < 0
                      ? 'text-[#d93025]'
                      : 'text-[#888888]'
                }`}
              >
                {totals[idx] > 0 ? `+${totals[idx]}` : totals[idx]}
              </div>
              {isSichuan && (
                <button
                  type="button"
                  onClick={() => toggleExited(idx)}
                  className={`px-1.5 py-0.5 rounded text-[10px] cursor-pointer ${
                    meta.exited[idx]
                      ? 'bg-[#f0f2f4] text-[#999999] line-through'
                      : 'bg-[#eef6f2] text-[#155e43]'
                  }`}
                >
                  {meta.exited[idx] ? '已胡下桌' : '在场'}
                </button>
              )}
            </div>
          ))}
        </div>

        {/* Sichuan Round Advance Bar */}
        {isSichuan && (
          <div className="px-3.5 py-2 bg-[#fafafa] border-b border-[#f0f2f4] flex items-center justify-between gap-2 text-[11px] text-[#666666]">
            <span>血战同局可连记多笔，胡家自动标「已胡下桌」</span>
            <button
              type="button"
              onClick={startNextRound}
              className="px-2.5 py-1 rounded-md bg-white border border-[#dcdfe6] text-[#191919] font-semibold hover:border-[#155e43] shrink-0 cursor-pointer"
            >
              结束本局 → 开第 {meta.roundNo + 1} 局
            </button>
          </div>
        )}

        {/* Pending Calc Banner */}
        {pendingCalcResult?.valid && (
          <div className="px-3.5 py-2 bg-[#f7fbf9] border-b border-[#dce8e2] flex items-center justify-between gap-2 text-xs text-[#155e43]">
            <span>
              已从算番带入：<strong>{pendingCalcResult.effectiveFan === 0 ? '底番' : `${pendingCalcResult.effectiveFan}番`}</strong> ·{' '}
              {pendingCalcResult.isTsumo ? `自摸每家 ${pendingCalcResult.perPayer} 分` : `点炮 ${pendingCalcResult.perPayer} 分`}
            </span>
            <button
              type="button"
              onClick={onClearPending}
              className="text-[11px] text-[#888888] cursor-pointer"
            >
              清除
            </button>
          </div>
        )}

        {/* Manual Quick-Record Panel (<= 5s per entry) */}
        <div className="p-3.5 space-y-3 text-xs" onPointerDown={markStart}>
          {/* Entry Type Tabs */}
          <div className="flex items-center gap-1.5">
            {[
              { id: 'hu', label: '记胡牌' },
              { id: 'gang', label: '记杠分' },
              ...(isSichuan ? [{ id: 'liuju', label: '流局查叫/花猪' }] : []),
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setEntryMode(m.id);
                  if (m.id === 'gang' && scoreAmount > 4) setScoreAmount(1);
                }}
                className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                  entryMode === m.id
                    ? 'bg-[#155e43] text-white'
                    : 'bg-[#f4f5f7] text-[#555555] hover:text-[#191919]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Mode-Specific Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {entryMode === 'hu' && (
              <div className="inline-flex rounded-lg bg-[#f0f2f4] p-0.5">
                <button
                  type="button"
                  onClick={() => setIsTsumo(true)}
                  className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                    isTsumo ? 'bg-white text-[#155e43] shadow-2xs' : 'text-[#666666]'
                  }`}
                >
                  自摸
                </button>
                <button
                  type="button"
                  onClick={() => setIsTsumo(false)}
                  className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                    !isTsumo ? 'bg-white text-[#155e43] shadow-2xs' : 'text-[#666666]'
                  }`}
                >
                  点炮
                </button>
              </div>
            )}

            {entryMode === 'gang' && (
              <div className="inline-flex rounded-lg bg-[#f0f2f4] p-0.5">
                <button
                  type="button"
                  onClick={() => setGangType('an')}
                  className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                    gangType === 'an' ? 'bg-white text-[#155e43] shadow-2xs' : 'text-[#666666]'
                  }`}
                >
                  暗杠/补杠(在场付)
                </button>
                <button
                  type="button"
                  onClick={() => setGangType('ming')}
                  className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                    gangType === 'ming' ? 'bg-white text-[#155e43] shadow-2xs' : 'text-[#666666]'
                  }`}
                >
                  明杠(点杠者付)
                </button>
              </div>
            )}

            {entryMode === 'liuju' && (
              <div className="inline-flex rounded-lg bg-[#f0f2f4] p-0.5">
                {['查大叫', '查花猪', '退税'].map((lbl) => (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => setLiujuLabel(lbl)}
                    className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                      liujuLabel === lbl ? 'bg-white text-[#155e43] shadow-2xs' : 'text-[#666666]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            )}

            <label className="inline-flex items-center gap-1">
              <span className="text-[#666666]">
                {entryMode === 'hu' ? '胡牌' : entryMode === 'gang' ? '开杠' : '收分'}
              </span>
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

            {((entryMode === 'hu' && !isTsumo) ||
              (entryMode === 'gang' && gangType === 'ming') ||
              entryMode === 'liuju') && (
              <label className="inline-flex items-center gap-1">
                <span className="text-[#666666]">
                  {entryMode === 'hu' ? '点炮者' : entryMode === 'gang' ? '点杠者' : '赔分者'}
                </span>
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
          </div>

          {/* Score Quick Pills + Input + Submit */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[#666666]">
                {(entryMode === 'hu' && isTsumo) || (entryMode === 'gang' && gangType === 'an')
                  ? `每家付(${activePayerList.length}家)`
                  : entryMode === 'hu'
                    ? '点炮者付'
                    : entryMode === 'gang'
                      ? '点杠者付'
                      : '赔付分值'}
              </span>
              {(entryMode === 'gang' ? GANG_SCORES : QUICK_SCORES).map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setScoreAmount(val)}
                  className={`px-2 py-1 rounded-md tabular-nums font-semibold cursor-pointer ${
                    Number(scoreAmount) === val
                      ? 'bg-[#eef6f2] text-[#155e43] border border-[#9fd0bc]'
                      : 'bg-[#f4f5f7] text-[#444444]'
                  }`}
                >
                  {val}
                </button>
              ))}
              <input
                type="number"
                min="1"
                max="10000"
                value={scoreAmount}
                onChange={(e) => setScoreAmount(e.target.value)}
                className="w-14 px-2 py-1 rounded-md border border-[#dcdfe6] text-right font-semibold tabular-nums outline-none focus:border-[#155e43]"
              />
            </div>

            <button
              type="button"
              disabled={recordCooldown}
              onClick={handleRecord}
              className="px-4 py-2 rounded-lg bg-[#155e43] hover:bg-[#104c36] disabled:bg-[#5b9b83] text-white font-semibold tabular-nums cursor-pointer shrink-0"
            >
              {recordCooldown ? `已记 #${entries.length}` : `记一笔 +${previewWinTotal}`}
            </button>
          </div>
        </div>

        {/* Checkout Receipt */}
        {showCheckout && entries.length > 0 && (
          <div className="px-3.5 py-3.5 bg-[#f7fbf9] border-t border-[#e5efe9] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold text-[#155e43]">
                散场结算单 · 共 {entries.length} 笔
                {transfers.length > 0 ? `（最简 ${transfers.length} 笔结清）` : ''}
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
              <div className="text-xs text-[#666666]">四家刚好打平，无需结算。</div>
            ) : (
              <div className="bg-white rounded-lg border border-[#dce6e0] divide-y divide-[#eef3f0]">
                {transfers.map((t, idx) => (
                  <div key={idx} className="px-3 py-2 flex items-center justify-between text-xs">
                    <span className="text-[#333333]">
                      <strong className="text-[#d93025]">{t.fromName}</strong>
                      <span className="mx-1.5 text-[#999999]">给</span>
                      <strong className="text-[#155e43]">{t.toName}</strong>
                    </span>
                    <span className="font-bold tabular-nums text-[#191919]">{t.amount} 分</span>
                  </div>
                ))}
              </div>
            )}

            {awards.length > 0 && (
              <div className="space-y-1.5">
                <label className="inline-flex items-center gap-1.5 text-[11px] text-[#666666] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showAwards}
                    onChange={(e) => setShowAwards(e.target.checked)}
                  />
                  附带本场趣味榜单
                </label>
                {showAwards && (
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
          </div>
        )}

        {/* Expandable Full History with Single-Entry Delete */}
        {entries.length > 0 && (
          <div className="border-t border-[#f0f2f4]">
            <div className="px-3.5 py-2 bg-[#fafafa] flex items-center justify-between text-[11px] text-[#666666]">
              <span>本场流水（共 {entries.length} 笔）</span>
              {entries.length > 5 && (
                <button
                  type="button"
                  onClick={() => setShowAllLog((v) => !v)}
                  className="text-[#155e43] font-medium cursor-pointer"
                >
                  {showAllLog ? '收起流水' : `展开全部 ${entries.length} 笔`}
                </button>
              )}
            </div>
            <div className="divide-y divide-[#f5f6f7] text-xs">
              {visibleEntries.map((r, i) => (
                <div key={r.id} className="px-3.5 py-2 flex items-center justify-between gap-2">
                  <div className="text-[#333333] truncate">
                    <span className="text-[#999999] tabular-nums mr-1.5">
                      第{r.roundNo || 1}局#{entries.length - i}
                    </span>
                    <strong>{safePlayer(r.winnerIdx)}</strong>{' '}
                    <span className="text-[#555555]">{r.desc || (r.isTsumo ? '自摸' : `胡 ${safePlayer(r.loserIdx)}`)}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-semibold tabular-nums text-[#155e43]">
                      +{r.deltas[r.winnerIdx] || r.perPayer}
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteEntry(r.id)}
                      className="text-[11px] text-[#999999] hover:text-[#d93025] cursor-pointer"
                    >
                      删
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <div className="px-1 text-[11px] text-[#888888] leading-relaxed">
        说明：账本保存在本机浏览器中（苹果手机超过 7 天未打开可能会被系统清理，打完记得点「发群里」留档）。
      </div>
    </div>
  );
}
