import test from 'node:test';
import assert from 'node:assert/strict';

import { parseHand, formatHand, codeToTileId } from '../src/engine/tiles.js';
import {
  calcShanten,
  calcChiitoitsuShanten,
  calcKokushiShanten,
  isWinningHand,
} from '../src/engine/shanten.js';
import { analyzeHand14 } from '../src/engine/analyzer.js';
import { findExactWaits, CHINITSU_PRESETS, generateChinitsuPuzzle } from '../src/engine/chinitsu.js';
import { scoreClosedHand } from '../src/engine/scorer.js';
import { WWYD_PUZZLES } from '../src/engine/puzzles.js';
import { buildDeterministicExplanation } from '../src/engine/explainer.js';

test('parseHand parses Tenhou notation, red fives, and rejects invalid input', () => {
  const ok = parseHand('123m406p789s1122z');
  assert.equal(ok.error, null);
  assert.equal(ok.tiles.length, 13);
  assert.equal(ok.redFives, 1);
  assert.equal(formatHand(ok.counts), '123m456p789s1122z');

  const tooMany = parseHand('11111m234p567s89s');
  assert.ok(tooMany.error);

  const badHonor = parseHand('8z123m456p789s112z');
  assert.ok(badHonor.error);
});

test('calcShanten handles Agari, Tenpai, Iishanten, Chiitoitsu 4-of-a-kind, and Kokushi', () => {
  // Complete regular hand -> -1
  assert.equal(calcShanten(parseHand('123m456p789s234p55s').counts).shanten, -1);
  assert.equal(isWinningHand(parseHand('123m456p789s234p55s').counts), true);

  // Tenpai 13 tiles -> 0
  assert.equal(calcShanten(parseHand('123m456p789s23p55s').counts).shanten, 0);

  // Chiitoitsu: 4 of a kind is NOT 2 pairs in Riichi!
  assert.equal(calcChiitoitsuShanten(parseHand('1111m22m33p44p55s6s').counts), 2);
  // Real 7-pairs Tenpai -> 0
  assert.equal(calcChiitoitsuShanten(parseHand('112233m445566p7s').counts), 0);
  // Real 7-pairs complete -> -1
  assert.equal(calcChiitoitsuShanten(parseHand('112233m445566p77s').counts), -1);

  // Kokushi 13-wait Tenpai -> 0
  assert.equal(calcKokushiShanten(parseHand('19m19p19s1234567z').counts), 0);
  // Kokushi complete -> -1
  assert.equal(calcKokushiShanten(parseHand('19m19p19s12345677z').counts), -1);
});

test('Chinitsu Nine Gates (1112345678999m) has ALL 9 exact waits', () => {
  const parsed = parseHand('1112345678999m');
  const waits = findExactWaits(parsed.counts);
  assert.equal(waits.length, 9);
  assert.deepEqual(
    waits.map((w) => w.code),
    ['1m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '9m']
  );
  // Every wait has at least one decomposition
  for (const w of waits) {
    assert.ok(w.decompositions.length >= 1);
  }
});

test('Impossible 5th-tile wait is excluded from findExactWaits', () => {
  // 1111m 234p 567s 789s -> only 1m would complete pair, but 4 copies already in hand!
  const parsed = parseHand('1111m234p567s789s');
  const waits = findExactWaits(parsed.counts);
  assert.equal(waits.length, 0);
});

test('Every CHINITSU_PRESETS hand is 13 tiles and guaranteed Tenpai', () => {
  for (const p of CHINITSU_PRESETS) {
    const parsed = parseHand(p.notation);
    assert.equal(parsed.error, null, `Preset ${p.id} parse error`);
    assert.equal(parsed.tiles.length, 13, `Preset ${p.id} must have 13 tiles`);
    const waits = findExactWaits(parsed.counts);
    assert.ok(waits.length >= 2, `Preset ${p.id} should have >=2 waits, got ${waits.length}`);
  }
});

test('generateChinitsuPuzzle generates valid 13-tile hands for easy/medium/hard', () => {
  for (const tier of ['easy', 'medium', 'hard']) {
    const g = generateChinitsuPuzzle(tier, 'p');
    assert.equal(parseHand(g.notation).tiles.length, 13);
    assert.ok(g.waits.length >= 2);
  }
});

test('analyzeHand14 accurately ranks discards and computes exact ukeire', () => {
  // 123m 23456p 789s 55s + 7z -> cutting 7z gives Sanmenchan Tenpai waiting on 1p, 4p, 7p!
  const parsed = parseHand('123m456p789s23p55s7z');
  const res = analyzeHand14(parsed.counts);
  assert.equal(res.bestShanten, 0);
  assert.equal(res.candidates[0].discardCode, '7z');
  assert.deepEqual(
    res.candidates[0].ukeireTiles.map((u) => u.code),
    ['1p', '4p', '7p']
  );
  // 1p has 4 left, 4p has 3 left (one 4p is in 456p), 7p has 4 left => total 11 tiles!
  assert.equal(res.candidates[0].ukeireTotal, 11);
});

test('Every curated WWYD_PUZZLES hand is valid 14 tiles and produces clean analysis + explanation', () => {
  for (const p of WWYD_PUZZLES) {
    const parsed = parseHand(p.hand);
    assert.equal(parsed.error, null, `WWYD ${p.id} parse error: ${parsed.error}`);
    assert.equal(parsed.tiles.length, 14, `WWYD ${p.id} must have 14 tiles, got ${parsed.tiles.length}`);
    const analysis = analyzeHand14(parsed.counts);
    assert.ok(analysis.candidates.length >= 4);
    const expEn = buildDeterministicExplanation({ analysis, chosenDiscard: analysis.candidates[0].discard, lang: 'en' });
    const expZh = buildDeterministicExplanation({ analysis, chosenDiscard: analysis.candidates[0].discard, lang: 'zh' });
    assert.ok(expEn.length > 50 && expZh.length > 50);
  }
});

test('scoreClosedHand calculates exact Han, Fu, and Points for classic Riichi hands', () => {
  // 1. Pinfu + Tsumo (Non-dealer): 20 Fu, 2 Han -> 400 / 700 (1500 total)
  const h1 = parseHand('123m456p789s234p55s');
  const s1 = scoreClosedHand(h1.counts, codeToTileId('2p'), {
    isTsumo: true,
    isDealer: false,
    isRiichi: false,
    seatWind: 27,
    roundWind: 27,
    dora: 0,
  });
  assert.equal(s1.valid, true);
  assert.equal(s1.han, 2); // Tsumo + Pinfu
  assert.equal(s1.fu, 20);
  assert.equal(s1.payments.total, 1500);

  // 2. Pinfu Ron (Non-dealer): 30 Fu, 1 Han -> 1000
  const s2 = scoreClosedHand(h1.counts, codeToTileId('2p'), {
    isTsumo: false,
    isDealer: false,
    isRiichi: false,
    seatWind: 27,
    roundWind: 27,
    dora: 0,
  });
  assert.equal(s2.valid, true);
  assert.equal(s2.han, 1);
  assert.equal(s2.fu, 30);
  assert.equal(s2.payments.total, 1000);

  // 3. Chiitoitsu Ron (Non-dealer): 25 Fu, 2 Han -> 1600
  const h3 = parseHand('1122m3344p5566s77z');
  const s3 = scoreClosedHand(h3.counts, codeToTileId('7z'), {
    isTsumo: false,
    isDealer: false,
    isRiichi: false,
    dora: 0,
  });
  assert.equal(s3.valid, true);
  assert.equal(s3.han, 2);
  assert.equal(s3.fu, 25);
  assert.equal(s3.payments.total, 1600);

  // 4. Ryanpeikou beats Chiitoitsu (Taka-me-dori!)
  // 223344m 556677p 88s (Tanyao + Ryanpeikou = 4 Han; if Ron + Pinfu = 5 Han Mangan 8000!)
  const h4 = parseHand('223344m556677p88s');
  const s4 = scoreClosedHand(h4.counts, codeToTileId('2m'), {
    isTsumo: false,
    isDealer: false,
    isRiichi: false,
    dora: 0,
  });
  assert.equal(s4.valid, true);
  assert.ok(s4.yaku.some((y) => y.id === 'ryanpeikou'));
  assert.equal(s4.han, 5); // Tanyao(1) + Pinfu(1) + Ryanpeikou(3)
  assert.equal(s4.payments.total, 8000); // Non-dealer Mangan

  // 5. Kokushi Musou Yakuman (Dealer Ron -> 48,000)
  const h5 = parseHand('19m19p19s12345677z');
  const s5 = scoreClosedHand(h5.counts, codeToTileId('7z'), {
    isTsumo: false,
    isDealer: true,
    isRiichi: false,
  });
  assert.equal(s5.valid, true);
  assert.equal(s5.isYakuman, true);
  assert.equal(s5.payments.total, 48000);

  // 6. Yakunashi (No Yaku) is properly rejected!
  // 123m 456p 789s 111m 55s Ron on 5s (Tanki, no Riichi, no Tsumo, no Tanyao, no Pinfu)
  const h6 = parseHand('111123m456p789s55s');
  const s6 = scoreClosedHand(h6.counts, codeToTileId('5s'), {
    isTsumo: false,
    isDealer: false,
    isRiichi: false,
  });
  assert.equal(s6.valid, false);
});
