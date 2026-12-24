import { formatHand, parseHand, tileCode } from './tiles.js';
import { decomposeRegularHand, isChiitoitsuComplete, isWinningHand } from './shanten.js';
import { isChineseChiitoiComplete } from './chinese.js';

/**
 * Given a 13-tile hand (counts13), return ALL exact winning wait tiles
 * along with human-readable winning hand decompositions for each wait.
 * `allowQuadPairs` = true (default for Sichuan/Guangdong) treats 4-of-a-kind as 2 pairs (龙七对/豪华七对).
 */
export function findExactWaits(counts13, { allowQuadPairs = true } = {}) {
  const waits = [];

  for (let t = 0; t < 34; t++) {
    if (counts13[t] >= 4) continue; // Cannot draw a 5th copy
    const hand14 = counts13.slice();
    hand14[t]++;
    const chiitoiWin = allowQuadPairs
      ? isChineseChiitoiComplete(hand14)
      : isChiitoitsuComplete(hand14);
    if (!isWinningHand(hand14) && !chiitoiWin) continue;

    const decomps = decomposeRegularHand(hand14).map((d) => ({
      type: 'regular',
      pair: d.pair,
      melds: d.melds,
      summary: [
        ...d.melds.map((m) => formatHand(m.tiles)),
        `${tileCode(d.pair).slice(0, 1)}${tileCode(d.pair)}`,
      ].join(' + '),
    }));

    if (chiitoiWin) {
      const hasQuad = hand14.some((c) => c === 4);
      decomps.push({
        type: 'chiitoitsu',
        summary: hasQuad ? '龙七对 / 豪华七对（含四张同牌）' : '七对子（7 对）',
      });
    }

    waits.push({
      tile: t,
      code: tileCode(t),
      remaining: 4 - counts13[t],
      decompositions: decomps,
    });
  }

  return waits;
}

/**
 * Curated iconic Chinitsu (Pure Flush / 清一色) training hands across 3 tiers.
 * Every hand is 13 tiles; waits are computed deterministically at runtime (never hardcoded guesses!).
 */
export const CHINITSU_PRESETS = [
  // Easy (2-3 waits)
  { id: 'c1', tier: 'easy', notation: '1112345677899m', noteEn: 'Classic 3-sided end shape (3 waits)', noteZh: '经典端牌三面听（3面）' },
  { id: 'c3', tier: 'easy', notation: '1233455677889m', noteEn: 'Classic 2-5-8 Sanmenchan (3 waits)', noteZh: '经典 2-5-8 三面张（3面）' },
  { id: 'c5', tier: 'easy', notation: '3344556677899s', noteEn: 'Twin sequences 2-5-8 wait (3 waits)', noteZh: '双顺延伸 2-5-8 三面听（3面）' },
  { id: 'c7', tier: 'easy', notation: '1122334566789p', noteEn: 'Iipeikou + 3-6-9 bridge (3 waits)', noteZh: '一杯口衔接 3-6-9 听（3面）' },
  { id: 'c12', tier: 'easy', notation: '2223456667899p', noteEn: 'Double triplet trap (only 2 waits!)', noteZh: '双暗刻陷阱（仅 2 面听！）' },

  // Medium (4-5 waits)
  { id: 'c2', tier: 'medium', notation: '2344567778999m', noteEn: 'Linked triplet & sequences (5 waits)', noteZh: '刻子顺子复合型（5面）' },
  { id: 'c13', tier: 'medium', notation: '2233445566789s', noteEn: 'Double-connected ladder (4 waits)', noteZh: '连续对子楼梯型（4面）' },
  { id: 'c14', tier: 'medium', notation: '1112234567888m', noteEn: 'Symmetric double-triplet shape (4 waits)', noteZh: '对称双暗刻清一色（4面）' },
  { id: 'c15', tier: 'medium', notation: '2223345677889s', noteEn: 'Shifting pair multi-wait (5 waits)', noteZh: '雀头移动型五面听（5面）' },

  // Hard (6-9 waits)
  { id: 'c4', tier: 'hard', notation: '2223456677889p', noteEn: '6-sided multi-wait trap (6 waits)', noteZh: '六面张超级陷阱（6面）' },
  { id: 'c8', tier: 'hard', notation: '2223445566789s', noteEn: 'Dense middle cluster (6 waits)', noteZh: '中张密集六面听（6面）' },
  { id: 'c11', tier: 'hard', notation: '1112345678999m', noteEn: 'Chuuren Poutou (Nine Gates — 9 waits!)', noteZh: '纯正九莲宝灯（九面听！）' },
];

/**
 * Randomly generate a guaranteed-valid 13-tile Chinitsu Tenpai hand for the requested tier.
 * Uses pure deterministic construction (4 melds + 1 pair minus 1 tile) + exact wait verification.
 */
export function generateChinitsuPuzzle(tier = 'medium', suit = 'm') {
  const base = suit === 'p' ? 9 : suit === 's' ? 18 : 0;
  const targetRange =
    tier === 'easy' ? [2, 3] : tier === 'medium' ? [4, 5] : [6, 9];

  for (let attempt = 0; attempt < 250; attempt++) {
    const counts = new Array(34).fill(0);
    let ok = true;

    // Pick 4 melds in the single suit
    for (let m = 0; m < 4; m++) {
      const isTri = Math.random() < 0.38;
      if (isTri) {
        const r = Math.floor(Math.random() * 9);
        if (counts[base + r] + 3 <= 4) {
          counts[base + r] += 3;
        } else {
          ok = false;
          break;
        }
      } else {
        const r = Math.floor(Math.random() * 7);
        if (
          counts[base + r] < 4 &&
          counts[base + r + 1] < 4 &&
          counts[base + r + 2] < 4
        ) {
          counts[base + r]++;
          counts[base + r + 1]++;
          counts[base + r + 2]++;
        } else {
          ok = false;
          break;
        }
      }
    }
    if (!ok) continue;

    // Pick 1 pair
    const pairCandidates = [];
    for (let r = 0; r < 9; r++) {
      if (counts[base + r] + 2 <= 4) pairCandidates.push(r);
    }
    if (pairCandidates.length === 0) continue;
    const pr = pairCandidates[Math.floor(Math.random() * pairCandidates.length)];
    counts[base + pr] += 2;

    // Remove 1 random existing tile to make a 13-tile Tenpai hand
    const existing = [];
    for (let r = 0; r < 9; r++) {
      if (counts[base + r] > 0) existing.push(base + r);
    }
    const removed = existing[Math.floor(Math.random() * existing.length)];
    counts[removed]--;

    const waits = findExactWaits(counts);
    if (waits.length >= targetRange[0] && waits.length <= targetRange[1]) {
      return {
        suit,
        tier,
        notation: formatHand(counts),
        counts,
        waits,
      };
    }
  }

  // Guaranteed fallback from verified presets
  const matching = CHINITSU_PRESETS.filter((p) => {
    const parsed = parseHand(p.notation);
    const w = findExactWaits(parsed.counts);
    return w.length >= targetRange[0] && w.length <= targetRange[1];
  });
  const pick = matching[Math.floor(Math.random() * matching.length)] || CHINITSU_PRESETS[0];
  const parsed = parseHand(pick.notation);
  return {
    suit: pick.notation.slice(-1),
    tier,
    notation: pick.notation,
    counts: parsed.counts,
    waits: findExactWaits(parsed.counts),
  };
}
