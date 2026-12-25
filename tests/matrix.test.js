import test from 'node:test';
import assert from 'node:assert/strict';

import { parseHand } from '../src/engine/tiles.js';
import {
  scoreSichuanHand,
  scoreGuangdongHand,
  analyzeHandWaits13,
  analyzeNonWinning14,
  SICHUAN_RULE_CATALOG,
  GUANGDONG_RULE_CATALOG,
} from '../src/engine/chinese.js';
import { verifyZeroSum, calcMinimumTransfers } from '../src/engine/settlement.js';

// 1. Catalog <-> Engine Parity (12 Sichuan + 8 Guangdong = 20 cases)
for (const p of SICHUAN_RULE_CATALOG.patterns) {
  test(`Sichuan catalog parity [${p.id}]: ${p.name}`, () => {
    const parsed = parseHand(p.hand);
    assert.equal(parsed.error, null, `Parse error on ${p.id}`);
    assert.equal(parsed.tiles.length, 14, `${p.id} must have 14 tiles`);
    const res = scoreSichuanHand(parsed.counts, p.opts);
    assert.equal(res.valid, true, `${p.id} must be a valid winning hand`);
    assert.equal(res.rawFan, p.fan, `${p.id} rawFan mismatch: got ${res.rawFan}, expected ${p.fan}`);
  });
}

for (const p of GUANGDONG_RULE_CATALOG.patterns) {
  test(`Guangdong catalog parity [${p.id}]: ${p.name}`, () => {
    const parsed = parseHand(p.hand);
    assert.equal(parsed.error, null, `Parse error on ${p.id}`);
    assert.equal(parsed.tiles.length, 14, `${p.id} must have 14 tiles`);
    const res = scoreGuangdongHand(parsed.counts, p.opts);
    assert.equal(res.valid, true, `${p.id} must be a valid winning hand`);
    assert.equal(res.rawFan, p.fan, `${p.id} rawFan mismatch: got ${res.rawFan}, expected ${p.fan}`);
  });
}

// 2. Sichuan Scoring Matrix: Fan x Tsumo/Ron x Mode x ExtraGen x MaxFan (18 cases)
const SICHUAN_MATRIX = [
  ['平胡点炮 底番1倍', '123m456m789m234p55p', { isTsumo: false, baseStake: 1, maxFan: 4 }, 0, 1, 1, false],
  ['平胡自摸加番 1番2倍', '123m456m789m234p55p', { isTsumo: true, tsumoMode: 'jiafan', baseStake: 1, maxFan: 4 }, 1, 2, 6, false],
  ['平胡自摸加底 0番+1底', '123m456m789m234p55p', { isTsumo: true, tsumoMode: 'jiadi', baseStake: 2, maxFan: 4 }, 0, 4, 12, false],
  ['对对胡点炮 1番2倍', '111m333m666m444p99p', { isTsumo: false, baseStake: 1, maxFan: 4 }, 1, 2, 2, false],
  ['对对胡+1杠根 2番4倍', '111m333m666m444p99p', { isTsumo: false, extraGen: 1, baseStake: 1, maxFan: 4 }, 2, 4, 4, false],
  ['对对胡+金钩钓 2番4倍', '111m333m666m444p99p', { isTsumo: false, hasOpenMeld: true, isJinGou: true, baseStake: 1, maxFan: 4 }, 2, 4, 4, false],
  ['清一色点炮 2番4倍', '123m456m789m234m88m', { isTsumo: false, baseStake: 1, maxFan: 4 }, 2, 4, 4, false],
  ['清一色+海底捞月 3番8倍', '123m456m789m234m88m', { isTsumo: false, isHaiDi: true, baseStake: 1, maxFan: 4 }, 3, 8, 8, false],
  ['清一色+杠上花+自摸加番 4番16倍', '123m456m789m234m88m', { isTsumo: true, tsumoMode: 'jiafan', isGangKai: true, baseStake: 1, maxFan: 4 }, 4, 16, 48, false],
  ['清一色+杠上花 3番封顶触发', '123m456m789m234m88m', { isTsumo: true, tsumoMode: 'jiafan', isGangKai: true, baseStake: 1, maxFan: 3 }, 3, 8, 24, true],
  ['清七对点炮 4番16倍', '11m22m33m44m66m77m99m', { isTsumo: false, baseStake: 1, maxFan: 4 }, 4, 16, 16, false],
  ['清七对自摸加番 4番封顶', '11m22m33m44m66m77m99m', { isTsumo: true, tsumoMode: 'jiafan', baseStake: 1, maxFan: 4 }, 4, 16, 48, true],
  ['清七对自摸加番 不封顶5番32倍', '11m22m33m44m66m77m99m', { isTsumo: true, tsumoMode: 'jiafan', baseStake: 1, maxFan: 0 }, 5, 32, 96, false],
  ['清龙七对自摸 5番封顶32倍', '1111m22m33m44m55m66m', { isTsumo: true, tsumoMode: 'jiafan', baseStake: 1, maxFan: 5 }, 5, 32, 96, true],
  ['清龙七对自摸 不封顶6番64倍', '1111m22m33m44m55m66m', { isTsumo: true, tsumoMode: 'jiafan', baseStake: 1, maxFan: 0 }, 6, 64, 192, false],
  ['将对258点炮 3番8倍', '222m555m888m222p55p', { isTsumo: false, baseStake: 2, maxFan: 4 }, 3, 16, 16, false],
  ['全带幺九点炮 2番4倍', '123m789m111p789p99p', { isTsumo: false, baseStake: 1, maxFan: 4 }, 2, 4, 4, false],
  ['清带幺点炮 4番16倍', '123m123m123m789m99m', { isTsumo: false, baseStake: 1, maxFan: 4 }, 4, 16, 16, false],
];

for (const [label, hand, opts, expEffFan, expPerPayer, expTotal, expCapped] of SICHUAN_MATRIX) {
  test(`Sichuan matrix: ${label}`, () => {
    const res = scoreSichuanHand(parseHand(hand).counts, opts);
    assert.equal(res.valid, true);
    assert.equal(res.effectiveFan, expEffFan);
    assert.equal(res.perPayer, expPerPayer);
    assert.equal(res.totalWin, expTotal);
    assert.equal(res.capped, expCapped);
  });
}

// 3. Guangdong Scoring & Buy-Horse Matrix (12 cases)
const GUANGDONG_MATRIX = [
  ['鸡胡无马 0番1分', '123m456p789s111z22m', { isTsumo: false, baseStake: 1, maxFan: 8, horseHitCount: 0 }, 0, 1, 1],
  ['鸡胡自摸中2马(线性×3)', '123m456p789s111z22m', { isTsumo: true, baseStake: 1, maxFan: 8, horseHitCount: 2, horseMode: 'per_horse_double' }, 0, 3, 9],
  ['鸡胡自摸中2马(加底+2)', '123m456p789s111z22m', { isTsumo: true, baseStake: 2, maxFan: 8, horseHitCount: 2, horseMode: 'add_base' }, 0, 6, 18],
  ['平胡无字将 1番2分', '123m456p789s234m88p', { isTsumo: false, baseStake: 1, maxFan: 8, horseHitCount: 0 }, 1, 2, 2],
  ['红中+发财双刻子 2番4分', '123m456p666z777z22m', { isTsumo: false, baseStake: 1, maxFan: 8, horseHitCount: 0 }, 2, 4, 4],
  ['小三元 4番16分', '123m456p666z777z55z', { isTsumo: false, baseStake: 1, maxFan: 8, horseHitCount: 0 }, 4, 16, 16],
  ['大三元 爆棚8番', '123m555z666z777z22m', { isTsumo: false, baseStake: 1, maxFan: 8, horseHitCount: 0 }, 8, 256, 256],
  ['大三元 6番封顶64分', '123m555z666z777z22m', { isTsumo: false, baseStake: 1, maxFan: 6, horseHitCount: 0 }, 6, 64, 64],
  ['混一色+碰碰胡 4番16分', '111m333m555m111z22z', { isTsumo: false, baseStake: 1, maxFan: 8, horseHitCount: 0 }, 4, 16, 16],
  ['清一色平胡 5番32分', '123m456m789m234m88m', { isTsumo: false, baseStake: 1, maxFan: 8, horseHitCount: 0 }, 5, 32, 32],
  ['清一色平胡中1马(×2)底2', '123m456m789m234m88m', { isTsumo: true, baseStake: 2, maxFan: 8, horseHitCount: 1, horseMode: 'per_horse_double' }, 5, 128, 384],
  ['字一色爆棚 8番', '111z222z333z555z77z', { isTsumo: false, baseStake: 1, maxFan: 8, horseHitCount: 0 }, 8, 256, 256],
];

for (const [label, hand, opts, expEffFan, expPerPayer, expTotal] of GUANGDONG_MATRIX) {
  test(`Guangdong matrix: ${label}`, () => {
    const res = scoreGuangdongHand(parseHand(hand).counts, opts);
    assert.equal(res.valid, true);
    assert.equal(res.effectiveFan, expEffFan);
    assert.equal(res.perPayer, expPerPayer);
    assert.equal(res.totalWin, expTotal);
  });
}

// 4. Live Wait Finder (13-tile & non-winning 14-tile) (10 cases)
test('Sichuan 13-tile tenpai finds exact ryanmen waits (1p/4p)', () => {
  const res = analyzeHandWaits13(parseHand('123456789m2355p').counts, 'sichuan');
  assert.equal(res.status, 'tenpai');
  assert.deepEqual(
    res.waits.map((w) => w.code),
    ['1p', '4p']
  );
  assert.equal(res.totalRemaining, 8);
});

test('Sichuan 13-tile rejects Hua Zhu (3 suits)', () => {
  const res = analyzeHandWaits13(parseHand('123m456p789s2355p').counts, 'sichuan');
  assert.equal(res.status, 'huazhu');
  assert.equal(res.waits.length, 0);
});

test('Sichuan 13-tile rejects honors', () => {
  const res = analyzeHandWaits13(parseHand('123456789m2311z').counts, 'sichuan');
  assert.equal(res.status, 'invalid');
});

test('Sichuan 13-tile recognizes 龙七对 wait', () => {
  const res = analyzeHandWaits13(parseHand('1111223344556m').counts, 'sichuan');
  assert.equal(res.status, 'tenpai');
  assert.ok(res.waits.some((w) => w.code === '6m'));
});

test('Sichuan 13-tile non-tenpai reports positive step distance', () => {
  const res = analyzeHandWaits13(parseHand('13579m2468p1357p').counts, 'sichuan');
  assert.equal(res.status, 'not_tenpai');
  assert.ok(res.shanten >= 1);
});

test('Guangdong 13-tile tenpai with honors works', () => {
  const res = analyzeHandWaits13(parseHand('123m456p789s777z2m').counts, 'guangdong');
  assert.equal(res.status, 'tenpai');
  assert.deepEqual(
    res.waits.map((w) => w.code),
    ['2m']
  );
  assert.equal(res.totalRemaining, 2);
});

test('Guangdong 13-tile Kokushi 13-way wait finds all 13 tiles', () => {
  const res = analyzeHandWaits13(parseHand('19m19p19s1234567z').counts, 'guangdong');
  assert.equal(res.status, 'tenpai');
  assert.equal(res.waits.length, 13);
});

test('Sichuan 14-tile non-winning finds immediate tenpai cut', () => {
  const res = analyzeNonWinning14(parseHand('123456789m23588p').counts, 'sichuan');
  assert.equal(res.status, 'one_cut_to_tenpai');
  assert.ok(res.tenpaiCuts.some((c) => c.label === '5筒'));
});

test('Sichuan 14-tile Hua Zhu returns Dingque recommendation', () => {
  const res = analyzeNonWinning14(parseHand('123m456p789s23588p').counts, 'sichuan');
  assert.equal(res.status, 'huazhu');
  assert.ok(['m', 'p', 's'].includes(res.recommendedVoid));
});

test('Guangdong 14-tile non-winning finds immediate tenpai cut', () => {
  const res = analyzeNonWinning14(parseHand('123m456p789s23588p').counts, 'guangdong');
  assert.equal(res.status, 'one_cut_to_tenpai');
  assert.ok(res.tenpaiCuts.length >= 1);
});

// 5. Phase 1A Multi-Hu Ledger & Zero-Sum Settlement Verification (4 cases)
test('verifyZeroSum detects balanced and imbalanced ledgers accurately', () => {
  assert.deepEqual(verifyZeroSum([32, -16, -8, -8]), { balanced: true, sum: 0 });
  assert.deepEqual(verifyZeroSum([32, -16, -8, 0]), { balanced: false, sum: 8 });
});

test('Sichuan Blood-Battle multi-hu + gang + liuju sequence stays strictly zero-sum', () => {
  const players = ['东家', '南家', '西家', '北家'];
  // Entry 1: 东家自摸每家4分 (3 payers) -> +12, -4, -4, -4 (东家下桌)
  // Entry 2: 南家自摸每家8分 (2 remaining payers: 西、北) -> 0, +16, -8, -8 (南家下桌)
  // Entry 3: 西家明杠北家2分 -> 0, 0, +2, -2
  // Entry 4: 北家流局查花猪赔西家16分 -> 0, 0, +16, -16
  const entries = [
    [12, -4, -4, -4],
    [0, 16, -8, -8],
    [0, 0, 2, -2],
    [0, 0, 16, -16],
  ];
  const totals = [0, 0, 0, 0];
  for (const d of entries) {
    for (let i = 0; i < 4; i++) totals[i] += d[i];
  }
  assert.equal(verifyZeroSum(totals).balanced, true);
  assert.deepEqual(totals, [12, 12, 6, -30]);

  const transfers = calcMinimumTransfers(players, totals);
  assert.equal(transfers.length, 3);
  const settled = [0, 0, 0, 0];
  for (const t of transfers) {
    settled[t.fromIdx] -= t.amount;
    settled[t.toIdx] += t.amount;
  }
  assert.deepEqual(settled, totals);
});

test('Quiz hands in ① 怎么胡 strictly match engine win validity (Sichuan 3 + Guangdong 3)', () => {
  assert.equal(scoreSichuanHand(parseHand('123m456m789m234p55p').counts).valid, true);
  assert.equal(scoreSichuanHand(parseHand('123m456p789s234p55s').counts).valid, false);
  assert.equal(scoreSichuanHand(parseHand('123m456m789m235p88p').counts).valid, false);

  assert.equal(scoreGuangdongHand(parseHand('123m456p789s111z22m').counts).valid, true);
  assert.equal(scoreGuangdongHand(parseHand('123m456p789s235p88p').counts).valid, false);
  assert.equal(scoreGuangdongHand(parseHand('19m19p19s12345677z').counts).valid, true);
});

test('Guangdong horseHitCount=0 with both modes produces identical base score', () => {
  const h = parseHand('123m456m789m111z22z').counts;
  const r1 = scoreGuangdongHand(h, { isTsumo: true, baseStake: 2, horseHitCount: 0, horseMode: 'per_horse_double' });
  const r2 = scoreGuangdongHand(h, { isTsumo: true, baseStake: 2, horseHitCount: 0, horseMode: 'add_base' });
  assert.equal(r1.perPayer, r2.perPayer);
  assert.equal(r1.totalWin, r2.totalWin);
});
