import test from 'node:test';
import assert from 'node:assert/strict';

import { parseHand } from '../src/engine/tiles.js';
import {
  calcChineseChiitoiShanten,
  calcSichuanShanten,
  analyzeSichuanDingque,
  analyzeSichuanHand14,
  analyzeGuangdongHand14,
  isSichuanWinningHand,
  isGuangdongWinningHand,
  scoreSichuanHand,
  scoreGuangdongHand,
  buildChineseExplanation,
} from '../src/engine/chinese.js';
import { findExactWaits } from '../src/engine/chinitsu.js';
import { SICHUAN_PUZZLES, GUANGDONG_PUZZLES } from '../src/engine/cnPuzzles.js';

test('Chinese Chiitoitsu allows 4-of-a-kind as 2 pairs (龙七对 / 豪华七对)', () => {
  const h = parseHand('111122m3344p5566s');
  assert.equal(calcChineseChiitoiShanten(h.counts), -1);
});

test('Chinitsu findExactWaits recognizes Chinese 龙七对 / 豪华七对 quad-pair waits', () => {
  // 1111223344555m + 5m => 11112233445555m (清双龙七对!)
  const h = parseHand('1111223344555m');
  const waits = findExactWaits(h.counts);
  assert.ok(waits.some((w) => w.code === '5m'), '5m must be recognized as valid 龙七对 wait');
});

test('Sichuan shanten & ukeire regression: 13-tile hand holding void tile is NOT Tenpai and has non-zero ukeire', () => {
  // 123456789m 222p 39s (void s): cutting 3s leaves 13 tiles with 1 void tile (9s) -> 1-shanten, NOT 0-shanten!
  const h = parseHand('123456789m222p39s');
  const res = analyzeSichuanHand14(h.counts, 's');
  assert.equal(res.candidates[0].shanten, 1);
  assert.ok(res.candidates[0].ukeireTotal > 0, 'Must have positive ukeire instead of collapsing to 0');

  // Opening 3-suit hand Dingque must report non-zero ukeire!
  const openHand = parseHand('1234m12345p12345s');
  const dq = analyzeSichuanDingque(openHand.counts);
  assert.ok(dq.options[0].bestUkeire > 0, 'Dingque ukeire must not collapse to 0');
  assert.equal(calcSichuanShanten(parseHand('123456789m222p9s').counts, 's').shanten, 1);
});

test('Sichuan Dingque Advisor recommends voiding the fewest/weakest suit', () => {
  const h = parseHand('23456m23456p78p39s');
  const dq = analyzeSichuanDingque(h.counts);
  assert.equal(dq.recommendedSuit, 's');
  assert.equal(dq.options[0].voidCount, 2);
});

test('Sichuan scorer handles Hua Zhu, open melds, 金钩钓 gate, 杠上开花 auto-tsumo, and 龙七对', () => {
  // Hua Zhu rejected
  assert.equal(scoreSichuanHand(parseHand('123m456p789s234p55s').counts).valid, false);
  // Honors rejected
  assert.equal(scoreSichuanHand(parseHand('123m456m789m234p11z').counts).valid, false);

  // 清龙七对 (Qingyise 2 + Qidui 2 + 1 handGen = 5 Fan; extraGen NOT added to closed 7 pairs!)
  const qingLong7 = parseHand('11112233445566m');
  const s1 = scoreSichuanHand(qingLong7.counts, { isTsumo: false, extraGen: 2, maxFan: 6, baseStake: 1 });
  assert.equal(s1.valid, true);
  assert.equal(s1.rawFan, 5);

  // Open meld disables Seven Pairs -> 11112233445566m falls back to regular 清一色+1根 (3 Fan, NOT 5 Fan!)
  const sOpen = scoreSichuanHand(qingLong7.counts, { hasOpenMeld: true, isTsumo: false, maxFan: 6 });
  assert.equal(sOpen.valid, true);
  assert.equal(sOpen.rawFan, 3);
  // Pure non-regular Seven Pairs with hasOpenMeld=true is rejected
  assert.equal(scoreSichuanHand(parseHand('1133557799m2244p').counts, { hasOpenMeld: true }).valid, false);

  // 金钩钓 NOT awarded on sequence hand
  const seqHand = parseHand('123m456m789m234p55p');
  const sSeq = scoreSichuanHand(seqHand.counts, { isJinGou: true });
  assert.equal(sSeq.rawFan, 0);

  // 杠上开花 automatically implies Tsumo
  const sGang = scoreSichuanHand(seqHand.counts, { isTsumo: false, isGangKai: true });
  assert.equal(sGang.isTsumo, true);
});

test('Guangdong scorer handles open melds, Dragon triplets (+1 fan), exact capped flag, 混一色, and 买马', () => {
  // Open hand 11223344556677p must NOT be scored as Seven Pairs!
  const openFlush = parseHand('11223344556677p');
  const gOpen = scoreGuangdongHand(openFlush.counts, { hasOpenMeld: true, isTsumo: false, maxFan: 8 });
  assert.equal(gOpen.valid, true);
  assert.equal(gOpen.rawFan, 5); // 清一色(4) + 平胡(1), NOT 清一色七小对(8)!

  // Single Red Dragon triplet gives +1 Fan
  const dragonTri = parseHand('123m456p789s777z22m');
  const gDrag = scoreGuangdongHand(dragonTri.counts, { isTsumo: false, maxFan: 8 });
  assert.equal(gDrag.valid, true);
  assert.equal(gDrag.rawFan, 1);

  // 混一色 + 碰碰胡 (2 + 2 = 4 Fan = 16x), Tsumo + 2 Horses (x3) => perPayer 48, total 144
  const hunPeng = parseHand('111333555m111z55z');
  const g1 = scoreGuangdongHand(hunPeng.counts, {
    isTsumo: true,
    baseStake: 1,
    maxFan: 8,
    horseHitCount: 2,
    horseMode: 'per_horse_double',
  });
  assert.equal(g1.valid, true);
  assert.equal(g1.rawFan, 4);
  assert.equal(g1.perPayer, 48);
  assert.equal(g1.totalWin, 144);

  // 十三幺 at maxFan=8 -> effectiveFan 8, capped=false (rawFan === maxFan)
  const kokushi = parseHand('19m19p19s12345677z');
  const g2 = scoreGuangdongHand(kokushi.counts, { isTsumo: false, maxFan: 8 });
  assert.equal(g2.valid, true);
  assert.equal(g2.effectiveFan, 8);
  assert.equal(g2.capped, false);
});

test('Every SICHUAN_PUZZLES and GUANGDONG_PUZZLES hand is valid 14 tiles and NOT already won', () => {
  for (const p of SICHUAN_PUZZLES) {
    const parsed = parseHand(p.hand);
    assert.equal(parsed.error, null, `Sichuan ${p.id} parse error`);
    assert.equal(parsed.tiles.length, 14, `Sichuan ${p.id} must have 14 tiles`);
    assert.equal(
      isSichuanWinningHand(parsed.counts, p.voidSuit),
      false,
      `Sichuan ${p.id} must NOT already be a winning hand!`
    );
    const analysis = analyzeSichuanHand14(parsed.counts, p.voidSuit);
    assert.ok(analysis.candidates.length >= 3);
    const exp = buildChineseExplanation({ analysis, chosenDiscard: analysis.candidates[0].discard, lang: 'zh' });
    assert.ok(exp.length > 40);
  }

  for (const p of GUANGDONG_PUZZLES) {
    const parsed = parseHand(p.hand);
    assert.equal(parsed.error, null, `Guangdong ${p.id} parse error`);
    assert.equal(parsed.tiles.length, 14, `Guangdong ${p.id} must have 14 tiles`);
    assert.equal(
      isGuangdongWinningHand(parsed.counts),
      false,
      `Guangdong ${p.id} must NOT already be a winning hand!`
    );
    const analysis = analyzeGuangdongHand14(parsed.counts);
    assert.ok(analysis.candidates.length >= 3);
    const exp = buildChineseExplanation({ analysis, chosenDiscard: analysis.candidates[0].discard, lang: 'zh' });
    assert.ok(exp.length > 40);
  }
});
