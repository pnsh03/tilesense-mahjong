import {
  isHonor,
  isSimple,
  isYaochuu,
  rankOf,
  suitOf,
  tileCode,
  totalTiles,
} from './tiles.js';
import { calcShanten, decomposeRegularHand, isWinningHand } from './shanten.js';

/**
 * Classify wait shape(s) for a 13-tile Tenpai hand.
 */
export function classifyWaits(counts13, waitTiles) {
  if (!waitTiles || waitTiles.length === 0) return { labelEn: 'No wait', labelZh: '无有效听牌', quality: 0 };
  if (waitTiles.length >= 3) {
    return {
      labelEn: `${waitTiles.length}-sided Multi-Wait`,
      labelZh: `${waitTiles.length}面多面听`,
      quality: 4,
    };
  }

  const shapes = new Set();
  for (const w of waitTiles) {
    const next = counts13.slice();
    next[w]++;
    const decomps = decomposeRegularHand(next);
    for (const d of decomps) {
      if (d.pair === w) {
        shapes.add('tanki');
      }
      for (const m of d.melds) {
        if (!m.tiles.includes(w)) continue;
        if (m.type === 'tri') {
          shapes.add('shanpon');
        } else {
          const [a, b, c] = m.tiles;
          if (w === b) shapes.add('kanchan');
          else if ((w === c && rankOf(a) === 1) || (w === a && rankOf(c) === 9)) shapes.add('penchan');
          else shapes.add('ryanmen');
        }
      }
    }
  }

  if (shapes.has('ryanmen')) return { labelEn: 'Ryanmen (Two-sided)', labelZh: '两面听（好型）', quality: 3 };
  if (shapes.has('shanpon')) return { labelEn: 'Shanpon (Dual-pair)', labelZh: '双碰听', quality: 2 };
  if (shapes.has('kanchan')) return { labelEn: 'Kanchan (Closed/Middle)', labelZh: '嵌张听（愚型）', quality: 1 };
  if (shapes.has('penchan')) return { labelEn: 'Penchan (Edge)', labelZh: '边张听（愚型）', quality: 1 };
  if (shapes.has('tanki')) return { labelEn: 'Tanki (Pair wait)', labelZh: '单骑听', quality: 1 };
  return { labelEn: 'Special Wait', labelZh: '特殊听牌', quality: 2 };
}

/**
 * Detect deterministic Yaku / strategic traits for a 13-tile post-discard hand.
 */
function detectStrategicHints(counts13, shantenObj) {
  const hintsEn = [];
  const hintsZh = [];

  let allSimples = true;
  let suitSet = new Set();
  let hasHonors = false;
  let honorPairsOrMore = 0;

  for (let i = 0; i < 34; i++) {
    if (counts13[i] === 0) continue;
    if (!isSimple(i)) allSimples = false;
    if (isHonor(i)) {
      hasHonors = true;
      if (counts13[i] >= 2) honorPairsOrMore++;
    } else {
      suitSet.add(suitOf(i));
    }
  }

  if (allSimples) {
    hintsEn.push('Tanyao (All Simples) intact');
    hintsZh.push('保留断幺九（可副露速和）');
  }
  if (suitSet.size === 1 && !hasHonors) {
    hintsEn.push('Chinitsu (Full Flush, 6 Han closed)');
    hintsZh.push('清一色构型（门清 6 番）');
  } else if (suitSet.size === 1 && hasHonors) {
    hintsEn.push('Honitsu (Half Flush, 3 Han closed)');
    hintsZh.push('混一色构型（门清 3 番）');
  }
  if (shantenObj.chiitoitsu <= shantenObj.regular && shantenObj.chiitoitsu <= 1) {
    hintsEn.push('Chiitoitsu (7 Pairs) route viable');
    hintsZh.push('七对子路线可行');
  }
  if (shantenObj.kokushi <= 2) {
    hintsEn.push('Kokushi (13 Orphans) route viable');
    hintsZh.push('国士无双路线可行');
  }
  if (!hasHonors && !allSimples && honorPairsOrMore === 0 && shantenObj.regular <= 1) {
    // Check if Pinfu-like (no triplets)
    let hasTriplet = false;
    for (let i = 0; i < 34; i++) {
      if (counts13[i] >= 3) hasTriplet = true;
    }
    if (!hasTriplet) {
      hintsEn.push('Pinfu-friendly shape');
      hintsZh.push('平和友好牌型');
    }
  }

  return { hintsEn, hintsZh };
}

/**
 * Deterministic 14-tile Discard & Tile Efficiency Analyzer.
 * Computes exact shanten, exact ukeire tiles, remaining copy counts, and strategic hints
 * for every unique candidate discard in a 14-tile hand.
 */
export function analyzeHand14(counts14, visibleCounts = null) {
  const n = totalTiles(counts14);
  if (n !== 14) {
    throw new Error(`Expected 14 tiles, received ${n}`);
  }

  const baseShanten = calcShanten(counts14);
  const isComplete = isWinningHand(counts14);
  const candidates = [];

  for (let d = 0; d < 34; d++) {
    if (counts14[d] === 0) continue;

    const counts13 = counts14.slice();
    counts13[d]--;
    const shObj = calcShanten(counts13);
    const ukeireTiles = [];
    let ukeireTotal = 0;

    for (let draw = 0; draw < 34; draw++) {
      const seen = counts14[draw] + (visibleCounts ? visibleCounts[draw] : 0);
      const remaining = Math.max(0, 4 - seen);
      if (remaining === 0) continue;

      counts13[draw]++;
      const improved =
        shObj.shanten === 0
          ? isWinningHand(counts13)
          : calcShanten(counts13).shanten < shObj.shanten;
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

    const traits = detectStrategicHints(counts13, shObj);

    candidates.push({
      discard: d,
      discardCode: tileCode(d),
      shanten: shObj.shanten,
      shantenMode: shObj.mode,
      ukeireTiles,
      ukeireTypes: ukeireTiles.length,
      ukeireTotal,
      waitInfo,
      isBackstep: shObj.shanten > baseShanten.shanten,
      ...traits,
    });
  }

  candidates.sort((a, b) => {
    if (a.shanten !== b.shanten) return a.shanten - b.shanten;
    if (b.ukeireTotal !== a.ukeireTotal) return b.ukeireTotal - a.ukeireTotal;
    const qa = a.waitInfo?.quality ?? 0;
    const qb = b.waitInfo?.quality ?? 0;
    if (qb !== qa) return qb - qa;
    if (b.ukeireTypes !== a.ukeireTypes) return b.ukeireTypes - a.ukeireTypes;
    return a.discard - b.discard;
  });

  const best = candidates[0];
  for (const c of candidates) {
    c.isOptimal = c.shanten === best.shanten && c.ukeireTotal === best.ukeireTotal;
    c.ukeireDelta = c.shanten === best.shanten ? c.ukeireTotal - best.ukeireTotal : null;
  }

  return {
    baseShanten: baseShanten.shanten,
    baseMode: baseShanten.mode,
    isComplete,
    bestShanten: best.shanten,
    bestUkeire: best.ukeireTotal,
    optimalDiscards: candidates.filter((c) => c.isOptimal).map((c) => c.discard),
    candidates,
  };
}
