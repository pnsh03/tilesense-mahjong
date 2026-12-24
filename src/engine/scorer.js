import {
  GREEN_INDICES,
  isHonor,
  isSimple,
  isTerminal,
  isYaochuu,
  rankOf,
  suitOf,
  tileCode,
  totalTiles,
} from './tiles.js';
import {
  decomposeRegularHand,
  isChiitoitsuComplete,
  isKokushiComplete,
} from './shanten.js';

function ceil100(n) {
  return Math.ceil(n / 100) * 100;
}

function getLimitLabel(han, fu, isYakuman) {
  if (isYakuman) return { en: 'Yakuman', zh: '役满', base: 8000 };
  if (han >= 13) return { en: 'Kazoe Yakuman', zh: '累计役满', base: 8000 };
  if (han >= 11) return { en: 'Sanbaiman', zh: '三倍满', base: 6000 };
  if (han >= 8) return { en: 'Baiman', zh: '倍满', base: 4000 };
  if (han >= 6) return { en: 'Haneman', zh: '跳满', base: 3000 };
  if (han >= 5 || (han === 4 && fu >= 40) || (han === 3 && fu >= 70)) {
    return { en: 'Mangan', zh: '满贯', base: 2000 };
  }
  return { en: '', zh: '', base: fu * Math.pow(2, han + 2) };
}

function computePayments(han, fu, isDealer, isTsumo, yakumanMult = 0) {
  const isYakuman = yakumanMult > 0;
  const limit = getLimitLabel(han, fu, isYakuman);
  const base = isYakuman ? 8000 * yakumanMult : limit.base;

  if (isTsumo) {
    if (isDealer) {
      const each = ceil100(base * 2);
      return {
        limitEn: limit.en,
        limitZh: limit.zh,
        total: each * 3,
        displayEn: `${each.toLocaleString()} all (${(each * 3).toLocaleString()} total)`,
        displayZh: `每家 ${each.toLocaleString()} 点（共 ${(each * 3).toLocaleString()} 点）`,
      };
    }
    const nonDealerPay = ceil100(base);
    const dealerPay = ceil100(base * 2);
    const total = nonDealerPay * 2 + dealerPay;
    return {
      limitEn: limit.en,
      limitZh: limit.zh,
      total,
      displayEn: `${nonDealerPay.toLocaleString()} / ${dealerPay.toLocaleString()} (${total.toLocaleString()} total)`,
      displayZh: `闲家 ${nonDealerPay.toLocaleString()} / 亲家 ${dealerPay.toLocaleString()}（共 ${total.toLocaleString()} 点）`,
    };
  }

  const ronPay = ceil100(base * (isDealer ? 6 : 4));
  return {
    limitEn: limit.en,
    limitZh: limit.zh,
    total: ronPay,
    displayEn: `${ronPay.toLocaleString()} Ron`,
    displayZh: `荣和 ${ronPay.toLocaleString()} 点`,
  };
}

function checkYakuman(counts, decomp, winTile, opts) {
  const yakuman = [];
  if (decomp.type === 'kokushi') {
    yakuman.push({
      id: 'kokushi',
      en: 'Kokushi Musou (Thirteen Orphans)',
      zh: '国士无双',
      han: 13,
      mult: 1,
    });
    return yakuman;
  }

  if (decomp.type === 'regular') {
    const { pair, melds } = decomp;
    const allTiles = [pair, pair, ...melds.flatMap((m) => m.tiles)];

    // Closed triplets count (Suuankou)
    const closedTriplets = melds.filter((m) => m.type === 'tri' && !m.openByRon).length;
    if (closedTriplets === 4) {
      yakuman.push({
        id: 'suuankou',
        en: 'Suuankou (Four Concealed Triplets)',
        zh: '四暗刻',
        han: 13,
        mult: 1,
      });
    }

    // Daisangen (Big Three Dragons)
    const dragonTriplets = melds.filter((m) => m.type === 'tri' && m.tiles[0] >= 31).length;
    if (dragonTriplets === 3) {
      yakuman.push({
        id: 'daisangen',
        en: 'Daisangen (Big Three Dragons)',
        zh: '大三元',
        han: 13,
        mult: 1,
      });
    }

    // Wind Yakuman (Shousuushii / Daisuushii)
    const windTriplets = melds.filter((m) => m.type === 'tri' && m.tiles[0] >= 27 && m.tiles[0] <= 30).length;
    const windPair = pair >= 27 && pair <= 30;
    if (windTriplets === 4) {
      yakuman.push({ id: 'daisuushii', en: 'Daisuushii (Big Four Winds)', zh: '大四喜', han: 13, mult: 1 });
    } else if (windTriplets === 3 && windPair) {
      yakuman.push({ id: 'shousuushii', en: 'Shousuushii (Little Four Winds)', zh: '小四喜', han: 13, mult: 1 });
    }

    // Tsuuiisou (All Honors)
    if (allTiles.every((t) => isHonor(t))) {
      yakuman.push({ id: 'tsuuiisou', en: 'Tsuuiisou (All Honors)', zh: '字一色', han: 13, mult: 1 });
    }

    // Chinroutou (All Terminals)
    if (allTiles.every((t) => isTerminal(t))) {
      yakuman.push({ id: 'chinroutou', en: 'Chinroutou (All Terminals)', zh: '清老头', han: 13, mult: 1 });
    }

    // Ryuuiisou (All Green)
    if (allTiles.every((t) => GREEN_INDICES.has(t))) {
      yakuman.push({ id: 'ryuuiisou', en: 'Ryuuiisou (All Green)', zh: '绿一色', han: 13, mult: 1 });
    }

    // Chuuren Poutou (Nine Gates)
    const suits = new Set(allTiles.map((t) => suitOf(t)));
    if (suits.size === 1 && !suits.has('z')) {
      const base = Math.floor(allTiles[0] / 9) * 9;
      const req = [3, 1, 1, 1, 1, 1, 1, 1, 3];
      let ok = true;
      for (let r = 0; r < 9; r++) {
        if (counts[base + r] < req[r]) ok = false;
      }
      if (ok) {
        yakuman.push({ id: 'chuuren', en: 'Chuuren Poutou (Nine Gates)', zh: '九莲宝灯', han: 13, mult: 1 });
      }
    }
  }

  return yakuman;
}

function scoreRegularInterpretation(counts, pair, melds, waitType, winMeldIndex, opts) {
  const { isTsumo, isDealer, isRiichi, isIppatsu, seatWind, roundWind, dora } = opts;
  const enrichedMelds = melds.map((m, idx) => ({
    ...m,
    openByRon: !isTsumo && idx === winMeldIndex && m.type === 'tri',
  }));

  const yakumanList = checkYakuman(counts, { type: 'regular', pair, melds: enrichedMelds }, opts.winTile, opts);
  if (yakumanList.length > 0) {
    const mult = yakumanList.reduce((s, y) => s + y.mult, 0);
    const payments = computePayments(13 * mult, 0, isDealer, isTsumo, mult);
    return {
      valid: true,
      isYakuman: true,
      yaku: yakumanList,
      han: 13 * mult,
      dora: 0,
      fu: 0,
      fuItems: [{ en: 'Yakuman (Fu not needed)', zh: '役满（无需算符）', fu: 0 }],
      decompText: [
        ...enrichedMelds.map((m) => m.tiles.map(tileCode).join('')),
        `${tileCode(pair)}+${tileCode(pair)}`,
      ].join(' | '),
      pair,
      melds: enrichedMelds,
      waitType,
      payments,
    };
  }

  const allTiles = [pair, pair, ...enrichedMelds.flatMap((m) => m.tiles)];
  const seqs = enrichedMelds.filter((m) => m.type === 'seq');
  const tris = enrichedMelds.filter((m) => m.type === 'tri');
  const yaku = [];

  if (isRiichi) {
    yaku.push({ id: 'riichi', en: 'Riichi (Ready hand declaration)', zh: '立直', han: 1 });
    if (isIppatsu) {
      yaku.push({ id: 'ippatsu', en: 'Ippatsu (One-shot win)', zh: '一发', han: 1 });
    }
  }
  if (isTsumo) {
    yaku.push({ id: 'tsumo', en: 'Menzen Tsumo (Fully Concealed Self-draw)', zh: '门前清自摸和', han: 1 });
  }

  // Tanyao (All Simples)
  if (allTiles.every((t) => isSimple(t))) {
    yaku.push({ id: 'tanyao', en: 'Tanyao (All Simples, 2–8 only)', zh: '断幺九', han: 1 });
  }

  // Pinfu (4 sequences + valueless pair + ryanmen wait)
  const isValuedPair =
    pair >= 31 || pair === seatWind || pair === roundWind;
  const isPinfu = seqs.length === 4 && !isValuedPair && waitType === 'ryanmen';
  if (isPinfu) {
    yaku.push({ id: 'pinfu', en: 'Pinfu (All sequences, valueless pair, two-sided wait)', zh: '平和', han: 1 });
  }

  // Iipeikou / Ryanpeikou
  const seqCounts = new Map();
  for (const s of seqs) {
    const k = s.tiles.join(',');
    seqCounts.set(k, (seqCounts.get(k) || 0) + 1);
  }
  let identicalSeqPairs = 0;
  for (const cnt of seqCounts.values()) {
    identicalSeqPairs += Math.floor(cnt / 2);
  }
  if (identicalSeqPairs === 2) {
    yaku.push({ id: 'ryanpeikou', en: 'Ryanpeikou (Twice Pure Double Sequence)', zh: '两杯口', han: 3 });
  } else if (identicalSeqPairs === 1) {
    yaku.push({ id: 'iipeikou', en: 'Iipeikou (Pure Double Sequence)', zh: '一杯口', han: 1 });
  }

  // Yakuhai (Dragons & Seat/Round Wind)
  for (const t of tris) {
    const id = t.tiles[0];
    if (id === 31) yaku.push({ id: 'haku', en: 'Yakuhai: White Dragon (Haku)', zh: '役牌：白', han: 1 });
    if (id === 32) yaku.push({ id: 'hatsu', en: 'Yakuhai: Green Dragon (Hatsu)', zh: '役牌：发', han: 1 });
    if (id === 33) yaku.push({ id: 'chun', en: 'Yakuhai: Red Dragon (Chun)', zh: '役牌：中', han: 1 });
    if (id === seatWind) yaku.push({ id: 'seat_wind', en: 'Yakuhai: Seat Wind', zh: '役牌：自风', han: 1 });
    if (id === roundWind) yaku.push({ id: 'round_wind', en: 'Yakuhai: Round Wind', zh: '役牌：场风', han: 1 });
  }

  // Sanshoku Doujun (Mixed Triple Sequence)
  for (let r = 0; r <= 6; r++) {
    const hasM = seqs.some((s) => s.tiles[0] === r);
    const hasP = seqs.some((s) => s.tiles[0] === 9 + r);
    const hasS = seqs.some((s) => s.tiles[0] === 18 + r);
    if (hasM && hasP && hasS) {
      yaku.push({ id: 'sanshoku', en: 'Sanshoku Doujun (Mixed Triple Sequence)', zh: '三色同顺', han: 2 });
      break;
    }
  }

  // Sanshoku Doukou (Triple Triplets)
  for (let r = 0; r <= 8; r++) {
    const hasM = tris.some((t) => t.tiles[0] === r);
    const hasP = tris.some((t) => t.tiles[0] === 9 + r);
    const hasS = tris.some((t) => t.tiles[0] === 18 + r);
    if (hasM && hasP && hasS) {
      yaku.push({ id: 'sanshoku_doukou', en: 'Sanshoku Doukou (Triple Triplets)', zh: '三色同刻', han: 2 });
      break;
    }
  }

  // Ittsuu (Pure Straight 123-456-789 in one suit)
  for (const base of [0, 9, 18]) {
    const has123 = seqs.some((s) => s.tiles[0] === base);
    const has456 = seqs.some((s) => s.tiles[0] === base + 3);
    const has789 = seqs.some((s) => s.tiles[0] === base + 6);
    if (has123 && has456 && has789) {
      yaku.push({ id: 'ittsuu', en: 'Ittsuu (Pure Straight 1–9)', zh: '一气通贯', han: 2 });
      break;
    }
  }

  // Toitoi & Sanankou
  if (tris.length === 4) {
    yaku.push({ id: 'toitoi', en: 'Toitoi (All Triplets)', zh: '对对和', han: 2 });
  }
  const closedTris = tris.filter((t) => !t.openByRon).length;
  if (closedTris === 3) {
    yaku.push({ id: 'sanankou', en: 'Sanankou (Three Concealed Triplets)', zh: '三暗刻', han: 2 });
  }

  // Shousangen (Little Three Dragons)
  const dragonTris = tris.filter((t) => t.tiles[0] >= 31).length;
  if (dragonTris === 2 && pair >= 31) {
    yaku.push({ id: 'shousangen', en: 'Shousangen (Little Three Dragons)', zh: '小三元', han: 2 });
  }

  // Honroutou / Junchan / Chanta
  const allYaochuu = allTiles.every((t) => isYaochuu(t));
  const everyGroupHasYaochuu =
    isYaochuu(pair) && enrichedMelds.every((m) => m.tiles.some((t) => isYaochuu(t)));
  const hasAnyHonor = allTiles.some((t) => isHonor(t));

  if (allYaochuu) {
    yaku.push({ id: 'honroutou', en: 'Honroutou (All Terminals & Honors)', zh: '混老头', han: 2 });
  } else if (everyGroupHasYaochuu && seqs.length > 0) {
    if (!hasAnyHonor) {
      yaku.push({ id: 'junchan', en: 'Junchan (Terminal in Every Set)', zh: '纯全带幺九', han: 3 });
    } else {
      yaku.push({ id: 'chanta', en: 'Chanta (Terminal/Honor in Every Set)', zh: '混全带幺九', han: 2 });
    }
  }

  // Chinitsu / Honitsu
  const numberSuits = new Set(allTiles.filter((t) => !isHonor(t)).map((t) => suitOf(t)));
  if (numberSuits.size === 1) {
    if (!hasAnyHonor) {
      yaku.push({ id: 'chinitsu', en: 'Chinitsu (Full Flush)', zh: '清一色', han: 6 });
    } else {
      yaku.push({ id: 'honitsu', en: 'Honitsu (Half Flush)', zh: '混一色', han: 3 });
    }
  }

  // Must have at least 1 Yaku (Dora alone cannot win!)
  if (yaku.length === 0) {
    return { valid: false, reasonEn: 'No Yaku (Yakunashi)', reasonZh: '无役（不能和牌）' };
  }

  const doraCount = Math.max(0, Number(dora) || 0);
  if (doraCount > 0) {
    yaku.push({ id: 'dora', en: `Dora ×${doraCount}`, zh: `宝牌 ×${doraCount}`, han: doraCount });
  }

  const totalHan = yaku.reduce((s, y) => s + y.han, 0);

  // Exact Fu calculation with transparent itemized breakdown
  const fuItems = [];
  let finalFu = 30;

  if (isPinfu && isTsumo) {
    fuItems.push({ en: 'Pinfu + Tsumo fixed rule', zh: '平和自摸固定 20 符', fu: 20 });
    finalFu = 20;
  } else if (isPinfu && !isTsumo) {
    fuItems.push({ en: 'Base Fu (Fuutei)', zh: '底符（副底）', fu: 20 });
    fuItems.push({ en: 'Closed Ron bonus (Menzen-kafu)', zh: '门前清荣和加符', fu: 10 });
    finalFu = 30;
  } else {
    let rawFu = 20;
    fuItems.push({ en: 'Base Fu (Fuutei)', zh: '底符（副底）', fu: 20 });

    if (!isTsumo) {
      rawFu += 10;
      fuItems.push({ en: 'Closed Ron bonus (Menzen-kafu)', zh: '门前清荣和加符', fu: 10 });
    } else {
      rawFu += 2;
      fuItems.push({ en: 'Tsumo bonus (non-Pinfu)', zh: '非平和自摸加符', fu: 2 });
    }

    // Pair Fu
    if (pair >= 31) {
      rawFu += 2;
      fuItems.push({ en: `Dragon pair (${tileCode(pair)})`, zh: `三元牌雀头 (${tileCode(pair)})`, fu: 2 });
    } else {
      let pairWindFu = 0;
      if (pair === seatWind) pairWindFu += 2;
      if (pair === roundWind) pairWindFu += 2;
      if (pairWindFu > 0) {
        rawFu += pairWindFu;
        fuItems.push({
          en: pairWindFu === 4 ? 'Double Wind pair (Seat + Round)' : 'Value Wind pair',
          zh: pairWindFu === 4 ? '连风雀头（自风+场风）' : '役风雀头',
          fu: pairWindFu,
        });
      }
    }

    // Wait Fu
    if (waitType === 'kanchan' || waitType === 'penchan' || waitType === 'tanki') {
      rawFu += 2;
      const waitLabelEn =
        waitType === 'kanchan'
          ? 'Kanchan (Middle wait)'
          : waitType === 'penchan'
            ? 'Penchan (Edge wait)'
            : 'Tanki (Pair wait)';
      const waitLabelZh =
        waitType === 'kanchan' ? '嵌张听牌' : waitType === 'penchan' ? '边张听牌' : '单骑听牌';
      fuItems.push({ en: waitLabelEn, zh: waitLabelZh, fu: 2 });
    }

    // Meld Fu (Triplets)
    for (const m of enrichedMelds) {
      if (m.type !== 'tri') continue;
      const t = m.tiles[0];
      const terminalOrHonor = isYaochuu(t);
      const isClosed = !m.openByRon;
      const add = isClosed ? (terminalOrHonor ? 8 : 4) : (terminalOrHonor ? 4 : 2);
      rawFu += add;
      fuItems.push({
        en: `${isClosed ? 'Closed' : 'Ron-completed (Open)'} ${terminalOrHonor ? 'Terminal/Honor' : 'Simple'} Triplet (${tileCode(t)})`,
        zh: `${isClosed ? '暗刻' : '荣和明刻'} · ${terminalOrHonor ? '幺九字牌' : '中张'} (${tileCode(t)})`,
        fu: add,
      });
    }

    finalFu = Math.ceil(rawFu / 10) * 10;
    if (finalFu !== rawFu) {
      fuItems.push({
        en: `Round up ${rawFu} → ${finalFu} Fu`,
        zh: `进位取整：${rawFu} 符 → ${finalFu} 符`,
        fu: finalFu - rawFu,
        isRounding: true,
      });
    }
  }

  const payments = computePayments(totalHan, finalFu, isDealer, isTsumo, 0);

  return {
    valid: true,
    isYakuman: false,
    yaku,
    han: totalHan,
    dora: doraCount,
    fu: finalFu,
    fuItems,
    decompText: [
      ...enrichedMelds.map((m) => m.tiles.map(tileCode).join('')),
      `${tileCode(pair)}${tileCode(pair)}`,
    ].join(' | '),
    pair,
    melds: enrichedMelds,
    waitType,
    payments,
  };
}

function scoreChiitoitsu(counts, opts) {
  const { isTsumo, isDealer, isRiichi, isIppatsu, dora } = opts;
  const allTiles = [];
  for (let i = 0; i < 34; i++) {
    for (let k = 0; k < counts[i]; k++) allTiles.push(i);
  }
  const yaku = [{ id: 'chiitoitsu', en: 'Chiitoitsu (Seven Pairs)', zh: '七对子', han: 2 }];

  if (isRiichi) {
    yaku.push({ id: 'riichi', en: 'Riichi', zh: '立直', han: 1 });
    if (isIppatsu) yaku.push({ id: 'ippatsu', en: 'Ippatsu', zh: '一发', han: 1 });
  }
  if (isTsumo) yaku.push({ id: 'tsumo', en: 'Menzen Tsumo', zh: '门前清自摸和', han: 1 });
  if (allTiles.every((t) => isSimple(t))) yaku.push({ id: 'tanyao', en: 'Tanyao (All Simples)', zh: '断幺九', han: 1 });
  if (allTiles.every((t) => isYaochuu(t))) yaku.push({ id: 'honroutou', en: 'Honroutou (All Terminals & Honors)', zh: '混老头', han: 2 });

  const hasHonor = allTiles.some((t) => isHonor(t));
  const suits = new Set(allTiles.filter((t) => !isHonor(t)).map((t) => suitOf(t)));
  if (suits.size === 1) {
    if (!hasHonor) yaku.push({ id: 'chinitsu', en: 'Chinitsu (Full Flush)', zh: '清一色', han: 6 });
    else yaku.push({ id: 'honitsu', en: 'Honitsu (Half Flush)', zh: '混一色', han: 3 });
  }

  const doraCount = Math.max(0, Number(dora) || 0);
  if (doraCount > 0) yaku.push({ id: 'dora', en: `Dora ×${doraCount}`, zh: `宝牌 ×${doraCount}`, han: doraCount });

  const totalHan = yaku.reduce((s, y) => s + y.han, 0);
  const fu = 25;
  const payments = computePayments(totalHan, fu, isDealer, isTsumo, 0);

  return {
    valid: true,
    isYakuman: false,
    yaku,
    han: totalHan,
    dora: doraCount,
    fu,
    fuItems: [{ en: 'Chiitoitsu fixed 25 Fu (never rounds up)', zh: '七对子固定 25 符（不进位）', fu: 25 }],
    decompText: 'Chiitoitsu (7 Pairs / 七对子)',
    waitType: 'tanki',
    payments,
  };
}

/**
 * Score a closed 14-tile Riichi Mahjong hand deterministically using Taka-me-dori (highest score rule).
 */
export function scoreClosedHand(counts14, winTile, options = {}) {
  const n = totalTiles(counts14);
  if (n !== 14) {
    return { valid: false, reasonEn: `Need 14 tiles (got ${n})`, reasonZh: `需要 14 张牌（当前 ${n} 张）` };
  }
  if (winTile < 0 || winTile >= 34 || counts14[winTile] === 0) {
    return { valid: false, reasonEn: 'Winning tile must be in the 14-tile hand', reasonZh: '和了牌必须在 14 张手牌中' };
  }

  const opts = {
    isTsumo: Boolean(options.isTsumo),
    isDealer: Boolean(options.isDealer),
    isRiichi: Boolean(options.isRiichi),
    isIppatsu: Boolean(options.isIppatsu),
    seatWind: options.seatWind ?? 27, // 27 = East
    roundWind: options.roundWind ?? 27,
    dora: Number(options.dora) || 0,
    winTile,
  };

  const candidates = [];

  // 1. Kokushi
  if (isKokushiComplete(counts14)) {
    const payments = computePayments(13, 0, opts.isDealer, opts.isTsumo, 1);
    candidates.push({
      valid: true,
      isYakuman: true,
      yaku: [{ id: 'kokushi', en: 'Kokushi Musou (Thirteen Orphans)', zh: '国士无双', han: 13, mult: 1 }],
      han: 13,
      dora: 0,
      fu: 0,
      fuItems: [{ en: 'Yakuman (Fu not needed)', zh: '役满（无需算符）', fu: 0 }],
      decompText: 'Kokushi Musou / 国士无双',
      waitType: 'kokushi',
      payments,
    });
  }

  // 2. Chiitoitsu
  if (isChiitoitsuComplete(counts14)) {
    candidates.push(scoreChiitoitsu(counts14, opts));
  }

  // 3. All Regular decompositions x all valid winTile roles
  const decomps = decomposeRegularHand(counts14);
  for (const d of decomps) {
    if (d.pair === winTile) {
      candidates.push(scoreRegularInterpretation(counts14, d.pair, d.melds, 'tanki', -1, opts));
    }
    d.melds.forEach((m, idx) => {
      if (!m.tiles.includes(winTile)) return;
      if (m.type === 'tri') {
        candidates.push(scoreRegularInterpretation(counts14, d.pair, d.melds, 'shanpon', idx, opts));
      } else {
        const [a, b, c] = m.tiles;
        let wt = 'ryanmen';
        if (winTile === b) wt = 'kanchan';
        else if ((winTile === c && rankOf(a) === 1) || (winTile === a && rankOf(c) === 9)) wt = 'penchan';
        candidates.push(scoreRegularInterpretation(counts14, d.pair, d.melds, wt, idx, opts));
      }
    });
  }

  const validCandidates = candidates.filter((c) => c.valid);
  if (validCandidates.length === 0) {
    if (decomps.length > 0 || isChiitoitsuComplete(counts14)) {
      return {
        valid: false,
        reasonEn: 'Hand is complete, but has NO Yaku (Yakunashi). Enable Riichi, Tsumo, or form a Yaku like Tanyao/Pinfu/Yakuhai.',
        reasonZh: '牌型已胡但无役（Yakunashi）。请开启立直/自摸，或组成断幺九/平和/役牌等役种。',
      };
    }
    return {
      valid: false,
      reasonEn: 'Not a complete winning hand (check tile count and melds).',
      reasonZh: '当前 14 张牌不是合法的和牌牌型（请检查是否凑齐 4 面子 + 1 雀头或七对子）。',
    };
  }

  validCandidates.sort((a, b) => {
    if (b.payments.total !== a.payments.total) return b.payments.total - a.payments.total;
    if (b.han !== a.han) return b.han - a.han;
    return b.fu - a.fu;
  });

  return validCandidates[0];
}
