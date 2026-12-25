/**
 * Deterministic Minimum-Settlement & Gentle Table Awards for 4-Player Mahjong.
 * Zero floating-point error, guarantees <= N-1 settlements (at most 3 for 4 players).
 */
export function verifyZeroSum(totals) {
  const sum = (totals || []).reduce((acc, v) => acc + (Number(v) || 0), 0);
  return { balanced: sum === 0, sum };
}

export function calcMinimumTransfers(players, totals) {
  const creditors = [];
  const debtors = [];

  for (let i = 0; i < players.length; i++) {
    const val = Number(totals[i]) || 0;
    const name = players[i] || `玩家${i + 1}`;
    if (val > 0) creditors.push({ idx: i, name, amount: val });
    else if (val < 0) debtors.push({ idx: i, name, amount: -val });
  }

  // Sort largest first to minimize split settlements
  creditors.sort((a, b) => b.amount - a.amount);
  debtors.sort((a, b) => b.amount - a.amount);

  const transfers = [];
  let ci = 0;
  let di = 0;

  while (ci < creditors.length && di < debtors.length) {
    const c = creditors[ci];
    const d = debtors[di];
    const pay = Math.min(c.amount, d.amount);
    if (pay > 0) {
      transfers.push({
        fromIdx: d.idx,
        fromName: d.name,
        toIdx: c.idx,
        toName: c.name,
        amount: pay,
      });
    }
    c.amount -= pay;
    d.amount -= pay;
    if (c.amount === 0) ci++;
    if (d.amount === 0) di++;
  }

  return transfers;
}

/**
 * Compute gentle, friendly party awards from round history & totals.
 */
export function calcTableAwards(players, rounds, totals) {
  if (!rounds || rounds.length === 0) return [];
  const awards = [];
  const safeName = (i) => players[i] || `玩家${i + 1}`;

  // 1. 本场雀神 (Biggest winner)
  let maxScore = 0;
  let mvpIdx = -1;
  for (let i = 0; i < 4; i++) {
    if (totals[i] > maxScore) {
      maxScore = totals[i];
      mvpIdx = i;
    }
  }
  if (mvpIdx >= 0) {
    awards.push({
      id: 'mvp',
      emoji: '',
      title: '本场雀神',
      player: safeName(mvpIdx),
      detail: `净胜 +${maxScore} 分`,
    });
  }

  // 2. 自摸王 (Most Tsumo wins)
  const tsumoCounts = [0, 0, 0, 0];
  const dealInCounts = [0, 0, 0, 0];
  const horseTotals = [0, 0, 0, 0];

  for (const r of rounds) {
    const entryType = r.type || 'hu';
    if (entryType === 'hu') {
      if (r.isTsumo && r.winnerIdx >= 0 && r.winnerIdx < 4) {
        tsumoCounts[r.winnerIdx]++;
      }
      if (!r.isTsumo && r.loserIdx >= 0 && r.loserIdx < 4) {
        dealInCounts[r.loserIdx]++;
      }
      if (r.horse > 0 && r.winnerIdx >= 0 && r.winnerIdx < 4) {
        horseTotals[r.winnerIdx] += r.horse;
      }
    }
  }

  const maxTsumo = Math.max(...tsumoCounts);
  if (maxTsumo > 0) {
    const idx = tsumoCounts.indexOf(maxTsumo);
    awards.push({
      id: 'tsumo_king',
      emoji: '',
      title: '自摸王',
      player: safeName(idx),
      detail: `自摸 ${maxTsumo} 把`,
    });
  }

  // 3. 最佳气氛组 (gentle alternative to 慈善家/点炮王)
  const maxDealIn = Math.max(...dealInCounts);
  if (maxDealIn > 0) {
    const idx = dealInCounts.indexOf(maxDealIn);
    awards.push({
      id: 'dealin_king',
      emoji: '',
      title: '最佳气氛组',
      player: safeName(idx),
      detail: `送牌助攻 ${maxDealIn} 次`,
    });
  } else {
    let minScore = 0;
    let donorIdx = -1;
    for (let i = 0; i < 4; i++) {
      if (totals[i] < minScore) {
        minScore = totals[i];
        donorIdx = i;
      }
    }
    if (donorIdx >= 0) {
      awards.push({
        id: 'donor',
        emoji: '',
        title: '最佳气氛组',
        player: safeName(donorIdx),
        detail: `净积分 ${minScore} 分`,
      });
    }
  }

  // 4. 买马锦鲤 (if Guangdong horses were hit)
  const maxHorse = Math.max(...horseTotals);
  if (maxHorse > 0) {
    const idx = horseTotals.indexOf(maxHorse);
    awards.push({
      id: 'horse_lucky',
      emoji: '',
      title: '买马锦鲤',
      player: safeName(idx),
      detail: `累计中 ${maxHorse} 匹马`,
    });
  }

  return awards;
}
