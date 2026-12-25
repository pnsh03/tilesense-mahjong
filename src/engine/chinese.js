import {
  isHonor,
  isTerminal,
  isYaochuu,
  rankOf,
  suitOf,
  tileCode,
  tileName,
  tileShortLabel,
  totalTiles,
} from './tiles.js';
import {
  calcKokushiShanten,
  calcRegularShanten,
  decomposeRegularHand,
  isKokushiComplete,
} from './shanten.js';
import { classifyWaits } from './analyzer.js';

const SUIT_LIST = ['m', 'p', 's'];
const SUIT_LABELS_ZH = { m: '万', p: '筒', s: '条(索)' };
const SUIT_LABELS_EN = { m: 'Man (Characters)', p: 'Pin (Dots)', s: 'Sou (Bamboos)' };

/**
 * Chinese Mahjong (Sichuan & Guangdong) Seven Pairs shanten.
 * KEY RULE DIFFERENCE vs Japanese Riichi:
 * Four identical tiles (a "Gen" / 龙) COUNT AS TWO PAIRS (豪华七对 / 龙七对)!
 */
export function calcChineseChiitoiShanten(counts) {
  let pairs = 0;
  for (let i = 0; i < 34; i++) {
    pairs += Math.floor(counts[i] / 2);
  }
  return 6 - pairs;
}

export function isChineseChiitoiComplete(counts) {
  let pairs = 0;
  for (let i = 0; i < 34; i++) {
    if (counts[i] % 2 !== 0) return false;
    pairs += counts[i] / 2;
  }
  return pairs === 7;
}

export function countGen(counts) {
  let g = 0;
  for (let i = 0; i < 34; i++) {
    if (counts[i] === 4) g++;
  }
  return g;
}

function hasAnyTileInSuit(counts, suit) {
  const base = suit === 'm' ? 0 : suit === 'p' ? 9 : 18;
  for (let r = 0; r < 9; r++) {
    if (counts[base + r] > 0) return true;
  }
  return false;
}

function countSuitTiles(counts, suit) {
  const base = suit === 'm' ? 0 : suit === 'p' ? 9 : 18;
  let total = 0;
  for (let r = 0; r < 9; r++) total += counts[base + r];
  return total;
}

/**
 * Count how many suits (m/p/s) are present in a hand.
 */
export function presentNumberSuits(counts) {
  return SUIT_LIST.filter((s) => hasAnyTileInSuit(counts, s));
}

/**
 * Sichuan Shanten (108 tiles, voidSuit excluded from valid wins).
 * If tiles remain in voidSuit, each remaining void tile adds +1 penalty because
 * you cannot win until every void-suit tile is discarded.
 */
export function calcSichuanShanten(counts, voidSuit = null) {
  const work = counts.slice();
  // Strip honors if any accidentally passed
  for (let i = 27; i < 34; i++) work[i] = 0;

  let voidCount = 0;
  if (voidSuit && SUIT_LIST.includes(voidSuit)) {
    const base = voidSuit === 'm' ? 0 : voidSuit === 'p' ? 9 : 18;
    for (let r = 0; r < 9; r++) {
      voidCount += work[base + r];
      work[base + r] = 0;
    }
  }

  // Regular shanten on remaining non-void tiles: note `calcRegularShanten` works
  // accurately on partial hands because missing void tiles simply don't form melds/taatsu.
  const regular = calcRegularShanten(work, 0);
  const chiitoi = calcChineseChiitoiShanten(work);
  const shanten = Math.min(regular, chiitoi);

  // For a 14-tile hand (mod 3 === 2), an immediate discard gives floor (voidCount - 1).
  // For a 13-tile hand (mod 3 === 1), you must draw+discard v times, so floor is voidCount!
  const total = totalTiles(counts);
  const voidFloor = total % 3 === 2 ? voidCount - 1 : voidCount;
  const effectiveShanten = voidCount > 0 ? Math.max(shanten, voidFloor) : shanten;
  const mode = chiitoi < regular ? 'chiitoitsu' : 'regular';
  return { shanten: effectiveShanten, regular, chiitoitsu: chiitoi, voidCount, mode };
}

export function isSichuanWinningHand(counts, voidSuit = null) {
  for (let i = 27; i < 34; i++) {
    if (counts[i] > 0) return false;
  }
  for (let i = 0; i < 27; i++) {
    if (counts[i] > 4) return false;
  }
  const suits = presentNumberSuits(counts);
  if (suits.length >= 3) return false; // 花猪 (must lack at least 1 suit!)
  if (voidSuit && hasAnyTileInSuit(counts, voidSuit)) return false;

  if (isChineseChiitoiComplete(counts)) return true;
  return decomposeRegularHand(counts).length > 0;
}

/**
 * Sichuan Opening Dingque (定缺) Deterministic Advisor.
 * Evaluates declaring 缺万 / 缺筒 / 缺条 on any 14-tile Sichuan hand.
 */
export function analyzeSichuanDingque(counts14) {
  const options = SUIT_LIST.map((suit) => {
    const voidCount = countSuitTiles(counts14, suit);
    const analysis = analyzeSichuanHand14(counts14, suit);
    const best = analysis.candidates[0];
    return {
      suit,
      labelZh: `缺${SUIT_LABELS_ZH[suit]}`,
      labelEn: `Void ${SUIT_LABELS_EN[suit]}`,
      voidCount,
      bestDiscard: best.discard,
      bestDiscardCode: best.discardCode,
      bestShanten: best.shanten,
      bestUkeire: best.ukeireTotal,
    };
  });

  options.sort((a, b) => {
    if (a.bestShanten !== b.bestShanten) return a.bestShanten - b.bestShanten;
    if (a.voidCount !== b.voidCount) return a.voidCount - b.voidCount;
    return b.bestUkeire - a.bestUkeire;
  });

  return {
    recommendedSuit: options[0].suit,
    options,
  };
}

function detectSichuanTraits(counts13, shObj) {
  const hintsZh = [];
  const hintsEn = [];
  const suits = presentNumberSuits(counts13);
  const gens = countGen(counts13);

  if (suits.length === 1) {
    hintsZh.push('清一色（2番/4倍）');
    hintsEn.push('Full Flush (Chinitsu, 4x)');
  }
  if (shObj.chiitoitsu <= shObj.regular && shObj.chiitoitsu <= 1) {
    if (gens > 0) {
      hintsZh.push(`龙七对路线（${gens}根，8倍起）`);
      hintsEn.push(`Dragon 7 Pairs route (${gens} Gen, 8x+)`);
    } else {
      hintsZh.push('七对路线（2番/4倍）');
      hintsEn.push('7 Pairs route (4x)');
    }
  } else if (gens > 0) {
    hintsZh.push(`自带 ${gens} 根（+${gens}番）`);
    hintsEn.push(`${gens} Gen (+${gens} Fan)`);
  }

  // Check All 2/5/8 (将对) tendency
  let all258 = true;
  let pairOrTriCount = 0;
  for (let i = 0; i < 27; i++) {
    if (counts13[i] === 0) continue;
    const r = rankOf(i);
    if (r !== 2 && r !== 5 && r !== 8) all258 = false;
    if (counts13[i] >= 2) pairOrTriCount++;
  }
  if (all258 && pairOrTriCount >= 4) {
    hintsZh.push('将对潜力（3番/8倍）');
    hintsEn.push('2/5/8 Triplets potential (8x)');
  } else if (pairOrTriCount >= 5) {
    hintsZh.push('对对胡/大对子潜力（1番/2倍）');
    hintsEn.push('All Triplets potential (2x)');
  }

  return { hintsZh, hintsEn };
}

/**
 * Deterministic 14-tile Discard Analyzer for Sichuan Bloody Mahjong (108 tiles + Dingque).
 */
export function analyzeSichuanHand14(counts14, voidSuit = null) {
  const n = totalTiles(counts14);
  if (n !== 14) throw new Error(`Expected 14 tiles, received ${n}`);

  // Auto-pick recommended void suit if not specified
  let activeVoid = voidSuit;
  if (!activeVoid || !SUIT_LIST.includes(activeVoid)) {
    const suitCounts = SUIT_LIST.map((s) => ({ s, c: countSuitTiles(counts14, s) })).sort(
      (a, b) => a.c - b.c
    );
    activeVoid = suitCounts[0].s;
  }

  const voidTilesPresent = countSuitTiles(counts14, activeVoid);
  const baseShanten = calcSichuanShanten(counts14, activeVoid);
  const candidates = [];

  for (let d = 0; d < 27; d++) {
    if (counts14[d] === 0) continue;
    const isVoidTile = suitOf(d) === activeVoid;
    // In real Sichuan Mahjong, if you still hold void-suit tiles, you should prioritize cutting them
    const counts13 = counts14.slice();
    counts13[d]--;

    const shObj = calcSichuanShanten(counts13, activeVoid);
    const ukeireTiles = [];
    let ukeireTotal = 0;

    for (let draw = 0; draw < 27; draw++) {
      if (suitOf(draw) === activeVoid) continue; // Drawing void suit never helps!
      const remaining = Math.max(0, 4 - counts14[draw]);
      if (remaining === 0) continue;

      counts13[draw]++;
      const improved =
        shObj.shanten === 0 && shObj.voidCount === 0
          ? isSichuanWinningHand(counts13, activeVoid)
          : calcSichuanShanten(counts13, activeVoid).shanten < shObj.shanten;
      counts13[draw]--;

      if (improved) {
        ukeireTiles.push({ tile: draw, code: tileCode(draw), remaining });
        ukeireTotal += remaining;
      }
    }

    const waitInfo =
      shObj.shanten === 0 && shObj.voidCount === 0
        ? classifyWaits(
            counts13,
            ukeireTiles.map((u) => u.tile)
          )
        : null;

    const traits = detectSichuanTraits(counts13, shObj);
    if (voidTilesPresent > 0 && isVoidTile) {
      traits.hintsZh.unshift(`优先打缺门（${SUIT_LABELS_ZH[activeVoid]}）`);
      traits.hintsEn.unshift(`Discard void suit (${activeVoid}) first`);
    } else if (voidTilesPresent > 0 && !isVoidTile) {
      traits.hintsZh.unshift(`手中还有缺门牌，未打完易成花猪`);
      traits.hintsEn.unshift(`Still holding void suit tiles!`);
    }

    candidates.push({
      discard: d,
      discardCode: tileCode(d),
      shanten: shObj.shanten,
      shantenMode: shObj.mode,
      ukeireTiles,
      ukeireTypes: ukeireTiles.length,
      ukeireTotal,
      waitInfo,
      isVoidDiscard: isVoidTile,
      mustCutVoidViolation: voidTilesPresent > 0 && !isVoidTile,
      ...traits,
    });
  }

  candidates.sort((a, b) => {
    // Enforce Sichuan rule: cut void-suit tiles first if present
    if (a.mustCutVoidViolation !== b.mustCutVoidViolation) {
      return a.mustCutVoidViolation ? 1 : -1;
    }
    if (a.shanten !== b.shanten) return a.shanten - b.shanten;
    if (b.ukeireTotal !== a.ukeireTotal) return b.ukeireTotal - a.ukeireTotal;
    const qa = a.waitInfo?.quality ?? 0;
    const qb = b.waitInfo?.quality ?? 0;
    if (qb !== qa) return qb - qa;
    return a.discard - b.discard;
  });

  const best = candidates[0];
  for (const c of candidates) {
    c.isOptimal =
      !c.mustCutVoidViolation &&
      c.shanten === best.shanten &&
      c.ukeireTotal === best.ukeireTotal;
    c.ukeireDelta =
      !c.mustCutVoidViolation && c.shanten === best.shanten
        ? c.ukeireTotal - best.ukeireTotal
        : null;
  }

  return {
    rule: 'sichuan',
    voidSuit: activeVoid,
    baseShanten: baseShanten.shanten,
    bestShanten: best.shanten,
    bestUkeire: best.ukeireTotal,
    optimalDiscards: candidates.filter((c) => c.isOptimal).map((c) => c.discard),
    candidates,
  };
}

/**
 * Deterministic 14-tile Discard Analyzer for Guangdong Mahjong (136 tiles, Regular + 7 Pairs + Kokushi).
 */
export function calcGuangdongShanten(counts) {
  const regular = calcRegularShanten(counts, 0);
  const chiitoi = calcChineseChiitoiShanten(counts);
  const kokushi = calcKokushiShanten(counts);
  const shanten = Math.min(regular, chiitoi, kokushi);
  let mode = 'regular';
  if (shanten === chiitoi && chiitoi < regular && chiitoi <= kokushi) mode = 'chiitoitsu';
  else if (shanten === kokushi && kokushi < regular && kokushi < chiitoi) mode = 'kokushi';
  return { shanten, regular, chiitoitsu: chiitoi, kokushi, mode };
}

export function isGuangdongWinningHand(counts) {
  for (let i = 0; i < 34; i++) {
    if (counts[i] > 4) return false;
  }
  if (isKokushiComplete(counts)) return true;
  if (isChineseChiitoiComplete(counts)) return true;
  return decomposeRegularHand(counts).length > 0;
}

function detectGuangdongTraits(counts13, shObj) {
  const hintsZh = [];
  const hintsEn = [];
  const suits = presentNumberSuits(counts13);
  let hasHonors = false;
  let pairOrTri = 0;
  for (let i = 0; i < 34; i++) {
    if (i >= 27 && counts13[i] > 0) hasHonors = true;
    if (counts13[i] >= 2) pairOrTri++;
  }

  if (suits.length === 1 && !hasHonors) {
    hintsZh.push('清一色（4番）');
    hintsEn.push('Full Flush (4 Fan)');
  } else if (suits.length === 1 && hasHonors) {
    hintsZh.push('混一色（2番）');
    hintsEn.push('Half Flush (2 Fan)');
  }
  if (shObj.chiitoitsu <= shObj.regular && shObj.chiitoitsu <= 1) {
    const g = countGen(counts13);
    hintsZh.push(g > 0 ? `豪华七小对路线（${g}个四张）` : '七小对路线（4番）');
    hintsEn.push(g > 0 ? 'Luxury 7 Pairs route' : '7 Pairs route (4 Fan)');
  }
  if (shObj.kokushi <= 2) {
    hintsZh.push('十三幺路线（爆棚）');
    hintsEn.push('Thirteen Orphans route (Limit)');
  }
  if (pairOrTri >= 5) {
    hintsZh.push('碰碰胡潜力（2番）');
    hintsEn.push('All Triplets potential (2 Fan)');
  }
  return { hintsZh, hintsEn };
}

export function analyzeGuangdongHand14(counts14) {
  const n = totalTiles(counts14);
  if (n !== 14) throw new Error(`Expected 14 tiles, received ${n}`);

  const baseShanten = calcGuangdongShanten(counts14);
  const candidates = [];

  for (let d = 0; d < 34; d++) {
    if (counts14[d] === 0) continue;
    const counts13 = counts14.slice();
    counts13[d]--;
    const shObj = calcGuangdongShanten(counts13);
    const ukeireTiles = [];
    let ukeireTotal = 0;

    for (let draw = 0; draw < 34; draw++) {
      const remaining = Math.max(0, 4 - counts14[draw]);
      if (remaining === 0) continue;

      counts13[draw]++;
      const improved =
        shObj.shanten === 0
          ? isGuangdongWinningHand(counts13)
          : calcGuangdongShanten(counts13).shanten < shObj.shanten;
      counts13[draw]--;

      if (improved) {
        ukeireTiles.push({ tile: draw, code: tileCode(draw), remaining });
        ukeireTotal += remaining;
      }
    }

    const waitInfo =
      shObj.shanten === 0
        ? classifyWaits(
            counts13,
            ukeireTiles.map((u) => u.tile)
          )
        : null;

    const traits = detectGuangdongTraits(counts13, shObj);

    candidates.push({
      discard: d,
      discardCode: tileCode(d),
      shanten: shObj.shanten,
      shantenMode: shObj.mode,
      ukeireTiles,
      ukeireTypes: ukeireTiles.length,
      ukeireTotal,
      waitInfo,
      ...traits,
    });
  }

  candidates.sort((a, b) => {
    if (a.shanten !== b.shanten) return a.shanten - b.shanten;
    if (b.ukeireTotal !== a.ukeireTotal) return b.ukeireTotal - a.ukeireTotal;
    const qa = a.waitInfo?.quality ?? 0;
    const qb = b.waitInfo?.quality ?? 0;
    if (qb !== qa) return qb - qa;
    return a.discard - b.discard;
  });

  const best = candidates[0];
  for (const c of candidates) {
    c.isOptimal = c.shanten === best.shanten && c.ukeireTotal === best.ukeireTotal;
    c.ukeireDelta = c.shanten === best.shanten ? c.ukeireTotal - best.ukeireTotal : null;
  }

  return {
    rule: 'guangdong',
    baseShanten: baseShanten.shanten,
    bestShanten: best.shanten,
    bestUkeire: best.ukeireTotal,
    optimalDiscards: candidates.filter((c) => c.isOptimal).map((c) => c.discard),
    candidates,
  };
}

/**
 * Exact Sichuan Bloody Mahjong Scorer (成都血战到底标准算番).
 * Fan -> Multiplier = 2^fan (capped at maxFan, e.g. 3番8倍 / 4番16倍 / 5番32倍).
 */
export function scoreSichuanHand(counts14, options = {}) {
  const n = totalTiles(counts14);
  if (n !== 14) {
    return { valid: false, reasonZh: `需要 14 张手牌（当前 ${n} 张）`, reasonEn: `Need 14 tiles (got ${n})` };
  }
  for (let i = 27; i < 34; i++) {
    if (counts14[i] > 0) {
      return {
        valid: false,
        reasonZh: '四川麻将只有万、筒、条（108 张），不含东南西北中发白！',
        reasonEn: 'Sichuan Mahjong uses 108 suit tiles only (no honors).',
      };
    }
  }
  const suits = presentNumberSuits(counts14);
  if (suits.length >= 3) {
    return {
      valid: false,
      reasonZh: '三门齐（花猪）！四川麻将必须打缺一门（最多只剩 2 个花色）才能胡牌。',
      reasonEn: 'All 3 suits present (Hua Zhu) — Sichuan rules require voiding at least 1 suit.',
    };
  }

  const {
    isTsumo = false,
    tsumoMode = 'jiafan', // 'jiafan' (+1番) | 'jiadi' (+1底)
    hasOpenMeld = false,
    extraGen = 0, // extra kongs/exposed gens
    isGangKai = false,
    isHaiDi = false,
    isJinGou = false,
    baseStake = 1,
    maxFan = 4, // 0 = uncapped, 3=8倍, 4=16倍, 5=32倍
  } = options;

  const effectiveTsumo = isTsumo || isGangKai;
  const handGen = countGen(counts14);
  const totalGen = handGen + Math.max(0, Number(extraGen) || 0);
  const isQing = suits.length === 1;
  const results = [];

  // 1. Seven Pairs (七对 / 龙七对 — strictly closed, uses handGen only!)
  if (!hasOpenMeld && isChineseChiitoiComplete(counts14)) {
    const items = [];
    items.push({ zh: '七对（暗七对）', en: 'Seven Pairs', fan: 2 });
    if (isQing) items.push({ zh: '清一色', en: 'Full Flush', fan: 2 });
    if (handGen > 0) {
      items.push({
        zh: `龙七对 / 手牌根 ×${handGen}`,
        en: `Dragon 7 Pairs (Gen ×${handGen})`,
        fan: handGen,
      });
    }
    const pairGroups = [];
    for (let i = 0; i < 34; i++) {
      for (let k = 0; k < counts14[i] / 2; k++) pairGroups.push([i, i]);
    }
    results.push({
      decompText: '七对牌型（7 对）',
      groups: pairGroups,
      items,
    });
  }

  // 2. Regular 4 melds + 1 pair
  const decomps = decomposeRegularHand(counts14);
  for (const d of decomps) {
    const items = [];
    const tris = d.melds.filter((m) => m.type === 'tri');
    const allTiles = [d.pair, d.pair, ...d.melds.flatMap((m) => m.tiles)];
    const isDuiDui = tris.length === 4;
    const isJiangDui = isDuiDui && allTiles.every((t) => [2, 5, 8].includes(rankOf(t)));
    const isDaiYao =
      isTerminal(d.pair) && d.melds.every((m) => m.tiles.some((t) => isTerminal(t)));

    if (isJiangDui) {
      items.push({ zh: '将对（全 2/5/8 对对胡）', en: '2/5/8 All Triplets (Jiangdui)', fan: 3 });
    } else if (isDuiDui) {
      items.push({ zh: '对对胡（大对子）', en: 'All Triplets (Duiduihu)', fan: 1 });
    }

    if (isQing) {
      items.push({ zh: '清一色', en: 'Full Flush', fan: 2 });
    }
    if (isDaiYao && !isJiangDui) {
      items.push({ zh: '全带幺九', en: 'Terminal in Every Set', fan: 2 });
    }
    // 金钩钓 requires 对对胡 (Sichuan has no Chi, so 4 exposed melds must be pongs/kongs)
    if (isJinGou && isDuiDui) {
      items.push({ zh: '金钩钓（单钓将）', en: 'Golden Hook (Single Wait)', fan: 1 });
    }
    if (totalGen > 0) {
      items.push({ zh: `根 ×${totalGen}（四张同牌/杠）`, en: `Gen ×${totalGen}`, fan: totalGen });
    }
    if (items.length === 0) {
      items.push({ zh: '素胡 / 平胡（基础牌型）', en: 'Basic Hand (Pinghu)', fan: 0 });
    }

    results.push({
      decompText: [
        ...d.melds.map((m) => m.tiles.map(tileCode).join('')),
        `${tileCode(d.pair)}${tileCode(d.pair)}`,
      ].join(' | '),
      groups: [...d.melds.map((m) => m.tiles), [d.pair, d.pair]],
      items,
    });
  }

  if (results.length === 0) {
    return {
      valid: false,
      reasonZh: hasOpenMeld
        ? '已开启「有碰/杠副露」，不能算七对子；当前 14 张牌未凑齐 4 面子 + 1 雀头。'
        : '当前 14 张牌不是合法和牌（需凑齐 4 面子+1 雀头，或七对/龙七对）。',
      reasonEn: 'Not a complete 14-tile winning hand.',
    };
  }

  // Add situational bonuses (Tsumo / GangKai / HaiDi) and pick highest score
  const scored = results.map((r) => {
    const items = [...r.items];
    let extraBase = 0;
    if (effectiveTsumo) {
      if (tsumoMode === 'jiafan') {
        items.push({ zh: '自摸加番', en: 'Self-Draw (+1 Fan)', fan: 1 });
      } else {
        extraBase = baseStake;
        items.push({ zh: `自摸加底 (+${baseStake} 底)`, en: `Self-Draw (+${baseStake} base)`, fan: 0 });
      }
    }
    if (isGangKai) items.push({ zh: '杠上开花', en: 'After Kong', fan: 1 });
    if (isHaiDi) items.push({ zh: '海底捞月', en: 'Last Tile Win', fan: 1 });

    const rawFan = items.reduce((s, it) => s + it.fan, 0);
    const effectiveFan = maxFan > 0 ? Math.min(rawFan, maxFan) : rawFan;
    const multiplier = Math.pow(2, effectiveFan);
    const perPayer = multiplier * baseStake + extraBase;
    const totalWin = effectiveTsumo ? perPayer * 3 : perPayer;

    return {
      valid: true,
      rule: 'sichuan',
      items,
      rawFan,
      effectiveFan,
      capped: maxFan > 0 && rawFan > maxFan,
      maxFan,
      multiplier,
      handGen,
      totalGen,
      perPayer,
      totalWin,
      isTsumo: effectiveTsumo,
      decompText: r.decompText,
      groups: r.groups,
    };
  });

  scored.sort((a, b) => b.totalWin - a.totalWin || b.rawFan - a.rawFan);
  return scored[0];
}

/**
 * Exact Guangdong Mahjong Scorer (广东鸡平胡/推倒胡 + 买马计算).
 */
export function scoreGuangdongHand(counts14, options = {}) {
  const n = totalTiles(counts14);
  if (n !== 14) {
    return { valid: false, reasonZh: `需要 14 张手牌（当前 ${n} 张）`, reasonEn: `Need 14 tiles (got ${n})` };
  }

  const {
    isTsumo = true,
    hasOpenMeld = false,
    baseStake = 1,
    maxFan = 8, // 爆棚封顶番数（常见 6 番或 8 番）
    horseHitCount = 0, // 中马匹数（0~6）
    horseMode = 'per_horse_double', // 'add_base' (+1底/马) | 'per_horse_double' (+1倍原分/马，即中N马=总分×(1+N))
  } = options;

  const suits = presentNumberSuits(counts14);
  const allTilesAll = [];
  for (let i = 0; i < 34; i++) {
    for (let k = 0; k < counts14[i]; k++) allTilesAll.push(i);
  }
  const hasHonors = allTilesAll.some((t) => isHonor(t));
  const isQing = suits.length === 1 && !hasHonors;
  const isHun = suits.length === 1 && hasHonors;
  const isAllHonors = allTilesAll.every((t) => isHonor(t));
  const isAllTerminals = allTilesAll.every((t) => isTerminal(t));
  const isAllYaochuu = allTilesAll.every((t) => isYaochuu(t));

  const results = [];

  // 1. 十三幺 (must be closed)
  if (!hasOpenMeld && isKokushiComplete(counts14)) {
    const all14 = [];
    for (let i = 0; i < 34; i++) {
      for (let k = 0; k < counts14[i]; k++) all14.push(i);
    }
    results.push({
      decompText: '十三幺（国士无双）',
      groups: [all14],
      items: [{ zh: '十三幺（爆棚）', en: 'Thirteen Orphans (Limit)', fan: maxFan }],
    });
  }

  // 2. 七小对 / 豪华七小对 (must be closed)
  if (!hasOpenMeld && isChineseChiitoiComplete(counts14)) {
    const g = countGen(counts14);
    const items = [];
    items.push({
      zh: g > 0 ? `豪华七小对（含 ${g} 个四张）` : '七小对',
      en: g > 0 ? `Luxury 7 Pairs (${g} quads)` : 'Seven Pairs',
      fan: 4 + g * 2,
    });
    if (isQing) items.push({ zh: '清一色', en: 'Full Flush', fan: 4 });
    else if (isHun) items.push({ zh: '混一色', en: 'Half Flush', fan: 2 });
    if (isAllHonors) items.push({ zh: '字一色（爆棚）', en: 'All Honors', fan: maxFan });
    const pairGroups = [];
    for (let i = 0; i < 34; i++) {
      for (let k = 0; k < counts14[i] / 2; k++) pairGroups.push([i, i]);
    }
    results.push({ decompText: '七小对（7 对）', groups: pairGroups, items });
  }

  // 3. Regular 4 melds + 1 pair
  const decomps = decomposeRegularHand(counts14);
  for (const d of decomps) {
    const items = [];
    const seqs = d.melds.filter((m) => m.type === 'seq');
    const tris = d.melds.filter((m) => m.type === 'tri');
    const dragonTris = tris.filter((m) => m.tiles[0] >= 31).length;
    const windTris = tris.filter((m) => m.tiles[0] >= 27 && m.tiles[0] <= 30).length;
    const isDragonPair = d.pair >= 31;
    const isWindPair = d.pair >= 27 && d.pair <= 30;

    if (isAllHonors) {
      items.push({ zh: '字一色（爆棚）', en: 'All Honors (Limit)', fan: maxFan });
    } else if (isAllTerminals) {
      items.push({ zh: '清老头（爆棚）', en: 'All Terminals (Limit)', fan: maxFan });
    } else if (windTris === 4) {
      items.push({ zh: '大四喜（爆棚）', en: 'Big Four Winds (Limit)', fan: maxFan });
    } else if (dragonTris === 3) {
      items.push({ zh: '大三元（爆棚）', en: 'Big Three Dragons (Limit)', fan: maxFan });
    } else {
      if (windTris === 3 && isWindPair) {
        items.push({ zh: '小四喜', en: 'Little Four Winds', fan: 6 });
      }
      if (dragonTris === 2 && isDragonPair) {
        items.push({ zh: '小三元', en: 'Little Three Dragons', fan: 4 });
      } else if (dragonTris > 0) {
        items.push({
          zh: `三元牌刻子（中/发/白 ×${dragonTris}）`,
          en: `Dragon Triplet ×${dragonTris}`,
          fan: dragonTris,
        });
      }
      if (isQing) items.push({ zh: '清一色', en: 'Full Flush', fan: 4 });
      else if (isHun) items.push({ zh: '混一色', en: 'Half Flush', fan: 2 });

      if (isAllYaochuu) {
        items.push({ zh: '混幺九', en: 'All Terminals & Honors', fan: 4 });
      } else if (tris.length === 4) {
        items.push({ zh: '碰碰胡', en: 'All Triplets', fan: 2 });
      } else if (seqs.length === 4 && !isHonor(d.pair)) {
        items.push({ zh: '平胡（全顺子无字将）', en: 'All Sequences (Pinghu)', fan: 1 });
      }
    }

    if (items.length === 0) {
      items.push({ zh: '鸡胡（基础胡）', en: 'Chicken Hand (Base)', fan: 0 });
    }

    results.push({
      decompText: [
        ...d.melds.map((m) => m.tiles.map(tileCode).join('')),
        `${tileCode(d.pair)}${tileCode(d.pair)}`,
      ].join(' | '),
      groups: [...d.melds.map((m) => m.tiles), [d.pair, d.pair]],
      items,
    });
  }

  if (results.length === 0) {
    return {
      valid: false,
      reasonZh: hasOpenMeld
        ? '已开启「有碰/杠/吃副露」，不能算七小对或十三幺；当前 14 张未凑齐 4 面子 + 1 雀头。'
        : '当前 14 张牌不是合法和牌（需凑齐 4 面子+1 雀头、七小对或十三幺）。',
      reasonEn: 'Not a complete winning hand.',
    };
  }

  const scored = results.map((r) => {
    const rawFan = r.items.reduce((s, it) => s + it.fan, 0);
    const effectiveFan = Math.min(rawFan, maxFan);
    const baseMult = Math.pow(2, effectiveFan);
    const singleHandScore = baseMult * baseStake;
    const horseMult =
      horseMode === 'per_horse_double' ? 1 + Math.max(0, Number(horseHitCount) || 0) : 1;
    const horseFlatAdd =
      horseMode === 'add_base' ? Math.max(0, Number(horseHitCount) || 0) * baseStake : 0;

    const perPayer = singleHandScore * horseMult + horseFlatAdd;
    const totalWin = isTsumo ? perPayer * 3 : perPayer;

    return {
      valid: true,
      rule: 'guangdong',
      items: r.items,
      rawFan,
      effectiveFan,
      capped: rawFan > maxFan,
      maxFan,
      multiplier: baseMult,
      horseHitCount: Math.max(0, Number(horseHitCount) || 0),
      perPayer,
      totalWin,
      isTsumo,
      decompText: r.decompText,
      groups: r.groups,
    };
  });

  scored.sort((a, b) => b.totalWin - a.totalWin || b.rawFan - a.rawFan);
  return scored[0];
}

/**
 * Deterministic human-language coach explanation for Sichuan & Guangdong Mahjong.
 */
export function buildChineseExplanation({ analysis, chosenDiscard, lang = 'zh' }) {
  const best = analysis.candidates[0];
  const chosen = analysis.candidates.find((c) => c.discard === chosenDiscard) || best;
  const bestName = tileName(best.discard, lang);
  const chosenName = tileName(chosen.discard, lang);
  const bestList = best.ukeireTiles
    .map((u) => `${tileShortLabel(u.tile, lang)}(${u.remaining})`)
    .join(lang === 'zh' ? '、' : ', ');

  const ruleLabel =
    analysis.rule === 'sichuan'
      ? lang === 'zh'
        ? `四川血战（定缺：${SUIT_LABELS_ZH[analysis.voidSuit]}）`
        : `Sichuan Bloody (Void: ${analysis.voidSuit})`
      : lang === 'zh'
        ? '广东麻将（鸡平胡/推倒胡）'
        : 'Guangdong Mahjong';

  if (lang === 'en') {
    return [
      chosen.isOptimal
        ? `Great choice! Discarding **${chosenName}** is optimal under ${ruleLabel}.`
        : `Discarding **${chosenName}** (${chosen.ukeireTotal} useful tiles) is behind the optimal cut **${bestName}** (${best.ukeireTotal} useful tiles).`,
      '',
      `1. **Verified Engine Math**:`,
      `   - Best cut: **${bestName}** → ${best.shanten === 0 ? 'Tenpai (Ready)' : `${best.shanten}-shanten`}, **${best.ukeireTotal} tiles (${best.ukeireTypes} types)**.`,
      `   - Useful draws: ${bestList || 'Clear void suit first'}.`,
      best.hintsEn?.length ? `   - Strategy note: ${best.hintsEn.join('; ')}.` : '',
    ]
      .filter(Boolean)
      .join('\n');
  }

  const lines = [];
  if (chosen.mustCutVoidViolation) {
    lines.push(
      `⚠️ **血战铁律提醒**：你已经定缺【${SUIT_LABELS_ZH[analysis.voidSuit]}】，手里还有缺门牌时必须先打缺门【**${bestName}**】，切【${chosenName}】会拖慢下叫甚至查花猪！`
    );
  } else if (chosen.isOptimal) {
    lines.push(`漂亮！切【**${chosenName}**】正是 ${ruleLabel} 下的纯数学最优解！`);
  } else if (chosen.shanten > best.shanten) {
    lines.push(
      `切【**${chosenName}**】属于退向听（变为 ${chosen.shanten} 向听），而切【**${bestName}**】可以保持 ${best.shanten === 0 ? '直接下叫（听牌）' : `${best.shanten} 向听`}。`
    );
  } else {
    lines.push(
      `切【**${chosenName}**】留有 ${chosen.ukeireTotal} 枚进张，比最优打法【**切 ${bestName}**】（${best.ukeireTotal} 枚）少了 **${best.ukeireTotal - chosen.ukeireTotal} 枚**有效进张。`
    );
  }

  lines.push(
    '',
    `1. **确定性引擎实算（零幻觉）**：`,
    `   - 最优打法：**切 ${bestName}** → ${best.shanten === 0 ? '直接下叫（听牌）' : `${best.shanten} 向听`}，共 **${best.ukeireTypes} 种 ${best.ukeireTotal} 枚**有效进张${best.waitInfo ? `（${best.waitInfo.labelZh}）` : ''}。`,
    `   - 有效进张明细：${bestList || '先打清缺门牌'}。`
  );

  if (best.hintsZh?.length) {
    lines.push(`   - 牌型与番型提示：**${best.hintsZh.join(' · ')}**。`);
  }

  lines.push(
    '',
    `2. **实战打法心法**：`,
    analysis.rule === 'sichuan'
      ? '   - 四川血战讲究“快下叫、防花猪、做清一色/龙七对翻倍”：前期优先清缺门留两面连张；若两家已胡或自己手牌自带根/清一色胚胎，可适度放弃几枚进张博 4 倍～16 倍大牌。'
      : '   - 广东麻将（推倒胡/鸡平胡）重速度与混一色/清一色/碰碰胡：如果离混一色只差 1～2 张，或者桌上字牌已碰出，可果断拆杂门追求翻倍。'
  );

  return lines.join('\n');
}

/**
 * Analyze a 13-tile hand for live wait detection (used in ③ 算番 before a 14th tile is picked).
 * Returns exact waits + remaining count estimated purely from the player's own 13 tiles.
 */
export function analyzeHandWaits13(counts13, rulePack = 'sichuan', options = {}) {
  const n = totalTiles(counts13);
  if (n !== 13) {
    return { status: 'incomplete', tileCount: n, waits: [], totalRemaining: 0 };
  }

  const isSichuan = rulePack === 'sichuan';
  const { voidSuit = null, hasOpenMeld = false } = options;

  if (isSichuan) {
    for (let i = 27; i < 34; i++) {
      if (counts13[i] > 0) {
        return {
          status: 'invalid',
          reasonZh: '川麻 108 张不含字牌（东南西北中发白）',
          waits: [],
          totalRemaining: 0,
        };
      }
    }

    const suits = presentNumberSuits(counts13);
    if (suits.length >= 3) {
      return {
        status: 'huazhu',
        shanten: 1,
        reasonZh: '手里三门齐（花猪），必须先打光缺门才能听牌',
        waits: [],
        totalRemaining: 0,
      };
    }

    if (voidSuit && hasAnyTileInSuit(counts13, voidSuit)) {
      const shObj = calcSichuanShanten(counts13, voidSuit);
      return {
        status: 'has_void',
        shanten: shObj.shanten,
        reasonZh: `手里还有缺门牌（${SUIT_LABELS_ZH[voidSuit]}），打光后才能听牌`,
        waits: [],
        totalRemaining: 0,
      };
    }

    const allowedSuits =
      suits.length === 2 ? new Set(suits) : new Set(SUIT_LIST.filter((s) => s !== voidSuit));
    const waits = [];
    let totalRemaining = 0;

    for (let t = 0; t < 27; t++) {
      if (!allowedSuits.has(suitOf(t))) continue;
      if (counts13[t] >= 4) continue;
      counts13[t]++;
      const wins = hasOpenMeld
        ? decomposeRegularHand(counts13).length > 0 && presentNumberSuits(counts13).length <= 2
        : isSichuanWinningHand(counts13, voidSuit);
      counts13[t]--;
      if (wins) {
        const remaining = 4 - counts13[t];
        waits.push({ tile: t, code: tileCode(t), label: tileShortLabel(t, 'zh'), remaining });
        totalRemaining += remaining;
      }
    }

    if (waits.length > 0) {
      return {
        status: 'tenpai',
        shanten: 0,
        waits,
        totalRemaining,
        estimateNote: '按自己手牌估算（未扣他家已出牌）',
      };
    }

    const effectiveVoid = voidSuit || SUIT_LIST.find((s) => !suits.includes(s)) || 'm';
    const shObj = calcSichuanShanten(counts13, effectiveVoid);
    return {
      status: 'not_tenpai',
      shanten: Math.max(1, shObj.shanten),
      waits: [],
      totalRemaining: 0,
    };
  }

  // Guangdong (136 tiles)
  const waits = [];
  let totalRemaining = 0;
  for (let t = 0; t < 34; t++) {
    if (counts13[t] >= 4) continue;
    counts13[t]++;
    const wins = hasOpenMeld
      ? decomposeRegularHand(counts13).length > 0
      : isGuangdongWinningHand(counts13);
    counts13[t]--;
    if (wins) {
      const remaining = 4 - counts13[t];
      waits.push({ tile: t, code: tileCode(t), label: tileShortLabel(t, 'zh'), remaining });
      totalRemaining += remaining;
    }
  }

  if (waits.length > 0) {
    return {
      status: 'tenpai',
      shanten: 0,
      waits,
      totalRemaining,
      estimateNote: '按自己手牌估算（未扣他家已出牌）',
    };
  }

  const shObj = calcGuangdongShanten(counts13);
  return {
    status: 'not_tenpai',
    shanten: Math.max(1, shObj.shanten),
    waits: [],
    totalRemaining: 0,
  };
}

/**
 * Analyze a 14-tile hand that is NOT yet winning (shows how many swaps from tenpai + tenpai cuts).
 */
export function analyzeNonWinning14(counts14, rulePack = 'sichuan', options = {}) {
  const n = totalTiles(counts14);
  if (n !== 14) return null;

  if (rulePack === 'sichuan') {
    for (let i = 27; i < 34; i++) {
      if (counts14[i] > 0) return null;
    }
    const suits = presentNumberSuits(counts14);
    if (suits.length >= 3) {
      const dq = analyzeSichuanDingque(counts14);
      const rec = dq.options[0];
      return {
        status: 'huazhu',
        recommendedVoid: dq.recommendedSuit,
        recommendedVoidLabel: rec.labelZh,
        bestDiscard: rec.bestDiscard,
        bestDiscardLabel: tileShortLabel(rec.bestDiscard, 'zh'),
        shanten: Math.max(1, rec.bestShanten),
        tenpaiCuts: [],
      };
    }
    const effectiveVoid = options.voidSuit || SUIT_LIST.find((s) => !suits.includes(s)) || 'm';
    const analysis = analyzeSichuanHand14(counts14, effectiveVoid);
    const tenpaiCuts = analysis.candidates
      .filter((c) => c.shanten === 0 && !c.mustCutVoidViolation && c.ukeireTotal > 0)
      .slice(0, 3)
      .map((c) => ({
        discard: c.discard,
        label: tileShortLabel(c.discard, 'zh'),
        waits: c.ukeireTiles.map((u) => ({
          tile: u.tile,
          label: tileShortLabel(u.tile, 'zh'),
          remaining: u.remaining,
        })),
        totalRemaining: c.ukeireTotal,
      }));
    return {
      status: tenpaiCuts.length > 0 ? 'one_cut_to_tenpai' : 'not_tenpai',
      shanten: analysis.bestShanten,
      tenpaiCuts,
      estimateNote: '按自己手牌估算（未扣他家已出牌）',
    };
  }

  const analysis = analyzeGuangdongHand14(counts14);
  const tenpaiCuts = analysis.candidates
    .filter((c) => c.shanten === 0 && c.ukeireTotal > 0)
    .slice(0, 3)
    .map((c) => ({
      discard: c.discard,
      label: tileShortLabel(c.discard, 'zh'),
      waits: c.ukeireTiles.map((u) => ({
        tile: u.tile,
        label: tileShortLabel(u.tile, 'zh'),
        remaining: u.remaining,
      })),
      totalRemaining: c.ukeireTotal,
    }));
  return {
    status: tenpaiCuts.length > 0 ? 'one_cut_to_tenpai' : 'not_tenpai',
    shanten: analysis.bestShanten,
    tenpaiCuts,
    estimateNote: '按自己手牌估算（未扣他家已出牌）',
  };
}

/**
 * Canonical rule catalogs — shared by ① 怎么胡 gallery/reference AND unit-tested against ③ scorer!
 */
export const SICHUAN_RULE_CATALOG = {
  patterns: [
    {
      id: 'pinghu',
      name: '平胡（底番 / 1倍）',
      fanLabel: '底番 · 1倍',
      fan: 0,
      desc: '缺一门，凑齐 4 组顺子/刻子 + 1 对将即可胡。',
      hand: '123m456m789m234p55p',
      opts: { isTsumo: false, hasOpenMeld: false, maxFan: 5 },
    },
    {
      id: 'duiduihu',
      name: '对对胡（大对子）',
      fanLabel: '1番 · 2倍',
      fan: 1,
      desc: '4 组全都是刻子（3 张一样），再加 1 对将。',
      hand: '111m333m666m444p99p',
      opts: { isTsumo: false, hasOpenMeld: false, maxFan: 5 },
    },
    {
      id: 'qingyise',
      name: '清一色',
      fanLabel: '2番 · 4倍',
      fan: 2,
      desc: '14 张全是一种花色（全万、全筒或全条）。',
      hand: '123m456m789m234m88m',
      opts: { isTsumo: false, hasOpenMeld: false, maxFan: 5 },
    },
    {
      id: 'qidui',
      name: '暗七对',
      fanLabel: '2番 · 4倍',
      fan: 2,
      desc: '不碰不杠，手牌刚好凑齐 7 个对子。',
      hand: '11m33m55m77m22p44p88p',
      opts: { isTsumo: false, hasOpenMeld: false, maxFan: 5 },
    },
    {
      id: 'daiyao',
      name: '全带幺九',
      fanLabel: '2番 · 4倍',
      fan: 2,
      desc: '每组面子和将牌里都带 1 或 9（如 123、789、111、99）。',
      hand: '123m789m111p789p99p',
      opts: { isTsumo: false, hasOpenMeld: false, maxFan: 5 },
    },
    {
      id: 'gen',
      name: '带根（四张同牌 / 杠）',
      fanLabel: '每根 +1番',
      fan: 1,
      desc: '手牌或碰杠凑齐 4 张一样的牌，每有 1 根多加 1 番。',
      hand: '111123m567m234p88p',
      opts: { isTsumo: false, hasOpenMeld: false, maxFan: 5 },
    },
    {
      id: 'longqidui',
      name: '龙七对（七对带 1 根）',
      fanLabel: '3番 · 8倍',
      fan: 3,
      desc: '暗七对里包含 4 张一样的牌（算 2 对 + 1 根）。',
      hand: '1111m33m55m22p44p88p',
      opts: { isTsumo: false, hasOpenMeld: false, maxFan: 5 },
    },
    {
      id: 'jiangdui',
      name: '将对（全 2/5/8 大对子）',
      fanLabel: '3番 · 8倍',
      fan: 3,
      desc: '14 张全部由 2、5、8 组成的对对胡。',
      hand: '222m555m888m222p55p',
      opts: { isTsumo: false, hasOpenMeld: false, maxFan: 5 },
    },
    {
      id: 'qingqidui',
      name: '清七对',
      fanLabel: '4番 · 16倍',
      fan: 4,
      desc: '清一色 + 暗七对叠加（2 + 2 = 4 番）。',
      hand: '11m22m33m44m66m77m99m',
      opts: { isTsumo: false, hasOpenMeld: false, maxFan: 5 },
    },
    {
      id: 'qinglongqidui',
      name: '清龙七对',
      fanLabel: '5番 · 32倍',
      fan: 5,
      desc: '清一色 + 暗七对 + 1 根叠加（2 + 2 + 1 = 5 番）。',
      hand: '1111m22m33m44m55m66m',
      opts: { isTsumo: false, hasOpenMeld: false, maxFan: 5 },
    },
    {
      id: 'jingoudiao',
      name: '金钩钓（单钓将）',
      fanLabel: '+1番（对对胡叠加）',
      fan: 2,
      desc: '4 组全碰/杠出去，手里只剩 1 张单钓胡将牌（1番对对胡 + 1番金钩钓 = 2番）。',
      hand: '111m333m666m444p99p',
      opts: { isTsumo: false, hasOpenMeld: true, isJinGou: true, maxFan: 5 },
    },
    {
      id: 'gangkai',
      name: '杠上开花',
      fanLabel: '+1番（自带自摸）',
      fan: 2,
      desc: '开杠补牌直接自摸胡牌（杠开 +1番，再叠加自摸加番/加底）。',
      hand: '123m456m789m234p55p',
      opts: { isTsumo: true, tsumoMode: 'jiafan', isGangKai: true, maxFan: 5 },
    },
  ],
  modifiers: [
    { id: 'tsumo', name: '自摸加番 / 加底', desc: '成都常见自摸 +1 番，也可在算番规则里切「自摸加 1 底」。' },
    { id: 'open_meld', name: '碰 / 杠副露', desc: '川麻只能碰和杠、不能吃；碰杠后不能算暗七对。' },
    { id: 'haidi', name: '海底捞月', desc: '摸牌墙最后一张自摸胡牌，+1 番。' },
    { id: 'max_fan', name: '封顶（3/4/5番/不封顶）', desc: '超出封顶番数按封顶倍率算分，默认 4 番（16倍）或 5 番（32倍）。' },
  ],
};

export const GUANGDONG_RULE_CATALOG = {
  patterns: [
    {
      id: 'jihu',
      name: '鸡胡（基础胡 / 1倍）',
      fanLabel: '0番 · 1倍',
      fan: 0,
      desc: '满足 4 组面子 + 1 对将即可胡（含字牌刻子或混搭顺刻）。',
      hand: '123m456p789s111z22m',
      opts: { isTsumo: false, hasOpenMeld: false, maxFan: 8, horseHitCount: 0 },
    },
    {
      id: 'pinghu_gd',
      name: '平胡（全顺子无字将）',
      fanLabel: '1番 · 2倍',
      fan: 1,
      desc: '4 组全为数字顺子，且将牌不是字牌。',
      hand: '123m456p789s234m88p',
      opts: { isTsumo: false, hasOpenMeld: false, maxFan: 8, horseHitCount: 0 },
    },
    {
      id: 'dragon_tri',
      name: '三元牌刻子（中/发/白）',
      fanLabel: '每组 +1番',
      fan: 1,
      desc: '手里有红中、发财或白板刻子，每有一组 +1 番。',
      hand: '123m456p789s777z22m',
      opts: { isTsumo: false, hasOpenMeld: false, maxFan: 8, horseHitCount: 0 },
    },
    {
      id: 'pengpenghu',
      name: '碰碰胡',
      fanLabel: '2番 · 4倍',
      fan: 2,
      desc: '4 组全为刻子（含风牌/字牌刻子）+ 1 对将。',
      hand: '111m333p555s222z88m',
      opts: { isTsumo: false, hasOpenMeld: false, maxFan: 8, horseHitCount: 0 },
    },
    {
      id: 'hunyise',
      name: '混一色',
      fanLabel: '2番 · 4倍',
      fan: 2,
      desc: '只有 1 种数字花色 + 字牌（东南西北中发白）。',
      hand: '123m456m789m111z22z',
      opts: { isTsumo: false, hasOpenMeld: false, maxFan: 8, horseHitCount: 0 },
    },
    {
      id: 'qingyise_gd',
      name: '清一色',
      fanLabel: '4番 · 16倍',
      fan: 4,
      desc: '14 张全为同一种数字花色，无字牌（纯顺子可再叠平胡 +1 番）。',
      hand: '111p234p567p789p22p',
      opts: { isTsumo: false, hasOpenMeld: false, maxFan: 8, horseHitCount: 0 },
    },
    {
      id: 'qixiaodui',
      name: '七小对 / 豪华七小对',
      fanLabel: '4番起（每4张 +2番）',
      fan: 6,
      desc: '门清 7 个对子（4番）；含 4 张同牌为豪华七小对，每组四张再 +2 番。',
      hand: '1111m33p55p77s22z55z',
      opts: { isTsumo: false, hasOpenMeld: false, maxFan: 8, horseHitCount: 0 },
    },
    {
      id: 'shisanyao',
      name: '十三幺（爆棚）',
      fanLabel: '封顶爆棚（8番）',
      fan: 8,
      desc: '1/9 万筒条 + 东南西北中发白各 1 张，加其中任意 1 张成对。',
      hand: '19m19p19s12345677z',
      opts: { isTsumo: false, hasOpenMeld: false, maxFan: 8, horseHitCount: 0 },
    },
  ],
  modifiers: [
    { id: 'horse', name: '买马（2 / 4 / 6 匹）', desc: '每中 1 马可按「线性 +1 倍（原分 × (1+中马数)）」或「每马 +1 底」结算。' },
    { id: 'open_meld_gd', name: '吃 / 碰 / 杠副露', desc: '广麻可吃可碰可杠；有副露时不可算七小对或十三幺。' },
    { id: 'max_fan_gd', name: '爆棚封顶（6番 / 8番）', desc: '大牌超出封顶番数时按爆棚封顶算分。' },
  ],
};
