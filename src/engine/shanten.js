import { YAOCHUU_INDICES } from './tiles.js';

/**
 * Exact suit-level (melds, taatsu) Pareto table for 9 ranks of one suit.
 * Returns an array `best[m] = maxTaatsu` for m = 0..4 (-1 if unreachable).
 */
const suitMemo = new Map();

function suitKey(arr) {
  let key = 0;
  for (let i = 0; i < 9; i++) {
    key = key * 5 + arr[i];
  }
  return key;
}

function solveSuitBestTaatsu(arr) {
  const key = suitKey(arr);
  const cached = suitMemo.get(key);
  if (cached) return cached;

  const best = [-1, -1, -1, -1, -1];

  function dfs(idx, melds, taatsu) {
    while (idx < 9 && arr[idx] === 0) idx++;
    if (idx >= 9) {
      if (melds <= 4 && taatsu > best[melds]) {
        best[melds] = taatsu;
      }
      return;
    }

    // 1. Triplet (Koutsu)
    if (arr[idx] >= 3) {
      arr[idx] -= 3;
      dfs(idx, melds + 1, taatsu);
      arr[idx] += 3;
    }

    // 2. Sequence (Shuntsu)
    if (idx <= 6 && arr[idx] >= 1 && arr[idx + 1] >= 1 && arr[idx + 2] >= 1) {
      arr[idx]--;
      arr[idx + 1]--;
      arr[idx + 2]--;
      dfs(idx, melds + 1, taatsu);
      arr[idx]++;
      arr[idx + 1]++;
      arr[idx + 2]++;
    }

    // 3. Pair as taatsu
    if (arr[idx] >= 2) {
      arr[idx] -= 2;
      dfs(idx, melds, taatsu + 1);
      arr[idx] += 2;
    }

    // 4. Adjacent proto-sequence (Ryanmen / Penchan)
    if (idx <= 7 && arr[idx] >= 1 && arr[idx + 1] >= 1) {
      arr[idx]--;
      arr[idx + 1]--;
      dfs(idx, melds, taatsu + 1);
      arr[idx]++;
      arr[idx + 1]++;
    }

    // 5. Gapped proto-sequence (Kanchan)
    if (idx <= 6 && arr[idx] >= 1 && arr[idx + 2] >= 1) {
      arr[idx]--;
      arr[idx + 2]--;
      dfs(idx, melds, taatsu + 1);
      arr[idx]++;
      arr[idx + 2]++;
    }

    // 6. Skip all remaining copies at idx (treat as isolated)
    const saved = arr[idx];
    arr[idx] = 0;
    dfs(idx + 1, melds, taatsu);
    arr[idx] = saved;
  }

  const copy = arr.slice();
  dfs(0, 0, 0);
  suitMemo.set(key, best);
  return best;
}

function combineDistributions(distA, distB) {
  const res = [-1, -1, -1, -1, -1];
  for (let m1 = 0; m1 <= 4; m1++) {
    if (distA[m1] < 0) continue;
    for (let m2 = 0; m1 + m2 <= 4; m2++) {
      if (distB[m2] < 0) continue;
      const t = distA[m1] + distB[m2];
      if (t > res[m1 + m2]) res[m1 + m2] = t;
    }
  }
  return res;
}

function evaluateNoPairDistribution(counts) {
  const mDist = solveSuitBestTaatsu(counts.slice(0, 9));
  const pDist = solveSuitBestTaatsu(counts.slice(9, 18));
  const sDist = solveSuitBestTaatsu(counts.slice(18, 27));

  let honorMelds = 0;
  let honorTaatsu = 0;
  for (let i = 27; i < 34; i++) {
    if (counts[i] >= 3) honorMelds++;
    else if (counts[i] === 2) honorTaatsu++;
  }
  const zDist = [-1, -1, -1, -1, -1];
  if (honorMelds <= 4) zDist[honorMelds] = honorTaatsu;

  return combineDistributions(combineDistributions(mDist, pDist), combineDistributions(sDist, zDist));
}

function bestShantenFromDist(dist, hasPair, openMelds = 0) {
  const maxMelds = 4 - openMelds;
  let minShanten = 8;
  for (let m = 0; m <= maxMelds; m++) {
    if (dist[m] < 0) continue;
    const effectiveTaatsu = Math.min(dist[m], maxMelds - m);
    const totalMelds = m + openMelds;
    const sh = 8 - 2 * totalMelds - effectiveTaatsu - (hasPair ? 1 : 0);
    if (sh < minShanten) minShanten = sh;
  }
  return minShanten;
}

/**
 * Exact Regular (4 melds + 1 pair) Shanten.
 * Returns -1 for winning (complete 14-tile hand), 0 for Tenpai, 1 for Iishanten, etc.
 */
export function calcRegularShanten(counts, openMelds = 0) {
  const work = counts.slice();

  // Case 1: No pair chosen yet
  let best = bestShantenFromDist(evaluateNoPairDistribution(work), false, openMelds);

  // Case 2: Try every possible pair
  for (let i = 0; i < 34; i++) {
    if (work[i] >= 2) {
      work[i] -= 2;
      const sh = bestShantenFromDist(evaluateNoPairDistribution(work), true, openMelds);
      if (sh < best) best = sh;
      work[i] += 2;
    }
  }

  return best;
}

/**
 * Exact Chiitoitsu (Seven Pairs / 七对子) Shanten.
 * Note: 4 of a kind only counts as 1 pair (standard Japanese Riichi rule).
 */
export function calcChiitoitsuShanten(counts) {
  let pairs = 0;
  let uniqueTypes = 0;
  for (let i = 0; i < 34; i++) {
    if (counts[i] >= 1) uniqueTypes++;
    if (counts[i] >= 2) pairs++;
  }
  return 6 - pairs + Math.max(0, 7 - uniqueTypes);
}

/**
 * Exact Kokushi Musou (Thirteen Orphans / 国士无双) Shanten.
 */
export function calcKokushiShanten(counts) {
  let unique = 0;
  let hasPair = 0;
  for (const idx of YAOCHUU_INDICES) {
    if (counts[idx] >= 1) unique++;
    if (counts[idx] >= 2) hasPair = 1;
  }
  return 13 - unique - hasPair;
}

/**
 * Overall exact Shanten across Regular, Chiitoitsu, and Kokushi (for closed hands).
 */
export function calcShanten(counts, openMelds = 0) {
  const regular = calcRegularShanten(counts, openMelds);
  if (openMelds > 0) {
    return {
      shanten: regular,
      regular,
      chiitoitsu: 99,
      kokushi: 99,
      mode: 'regular',
    };
  }
  const chiitoitsu = calcChiitoitsuShanten(counts);
  const kokushi = calcKokushiShanten(counts);
  const shanten = Math.min(regular, chiitoitsu, kokushi);
  let mode = 'regular';
  if (shanten === chiitoitsu && chiitoitsu < regular && chiitoitsu <= kokushi) mode = 'chiitoitsu';
  else if (shanten === kokushi && kokushi < regular && kokushi < chiitoitsu) mode = 'kokushi';

  return { shanten, regular, chiitoitsu, kokushi, mode };
}

/**
 * Enumerate ALL exact complete decompositions of a 14-tile winning regular hand:
 * Each decomposition = { pair: tileId, melds: Array<{ type: 'seq'|'tri', tiles: [a,b,c] }> }
 */
export function decomposeRegularHand(counts) {
  const results = [];
  const seen = new Set();

  function solveMelds(work, startIdx, melds) {
    let idx = startIdx;
    while (idx < 34 && work[idx] === 0) idx++;
    if (idx >= 34) {
      if (melds.length === 4) {
        return [melds.slice()];
      }
      return [];
    }

    const found = [];

    // Try Triplet
    if (work[idx] >= 3) {
      work[idx] -= 3;
      melds.push({ type: 'tri', tiles: [idx, idx, idx] });
      found.push(...solveMelds(work, idx, melds));
      melds.pop();
      work[idx] += 3;
    }

    // Try Sequence (only within same suit, rank 1..7)
    if (idx < 27 && idx % 9 <= 6 && work[idx] >= 1 && work[idx + 1] >= 1 && work[idx + 2] >= 1) {
      work[idx]--;
      work[idx + 1]--;
      work[idx + 2]--;
      melds.push({ type: 'seq', tiles: [idx, idx + 1, idx + 2] });
      found.push(...solveMelds(work, idx, melds));
      melds.pop();
      work[idx]++;
      work[idx + 1]++;
      work[idx + 2]++;
    }

    return found;
  }

  const work = counts.slice();
  for (let p = 0; p < 34; p++) {
    if (work[p] >= 2) {
      work[p] -= 2;
      const meldSets = solveMelds(work, 0, []);
      for (const melds of meldSets) {
        const key = `${p}|${melds
          .map((m) => `${m.type}:${m.tiles.join(',')}`)
          .sort()
          .join(';')}`;
        if (!seen.has(key)) {
          seen.add(key);
          results.push({ type: 'regular', pair: p, melds });
        }
      }
      work[p] += 2;
    }
  }

  return results;
}

export function isChiitoitsuComplete(counts) {
  let pairs = 0;
  for (let i = 0; i < 34; i++) {
    if (counts[i] === 2) pairs++;
    else if (counts[i] !== 0) return false;
  }
  return pairs === 7;
}

export function isKokushiComplete(counts) {
  let pairCount = 0;
  let unique = 0;
  for (let i = 0; i < 34; i++) {
    const isY = YAOCHUU_INDICES.includes(i);
    if (!isY && counts[i] > 0) return false;
    if (isY) {
      if (counts[i] === 0) return false;
      unique++;
      if (counts[i] === 2) pairCount++;
      else if (counts[i] > 2) return false;
    }
  }
  return unique === 13 && pairCount === 1;
}

/**
 * Exact check whether a 14-tile closed hand is a valid winning hand (Agari).
 */
export function isWinningHand(counts) {
  for (let i = 0; i < 34; i++) {
    if (counts[i] > 4) return false;
  }
  if (isKokushiComplete(counts)) return true;
  if (isChiitoitsuComplete(counts)) return true;
  return decomposeRegularHand(counts).length > 0;
}
