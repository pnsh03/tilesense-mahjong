import test from 'node:test';
import assert from 'node:assert/strict';
import { calcMinimumTransfers, calcTableAwards } from '../src/engine/settlement.js';

test('calcMinimumTransfers settles 4-player balances in at most 3 exact transfers', () => {
  const players = ['东家', '南家', '西家', '北家'];
  const totals = [48, -12, 16, -52]; // sum === 0
  const transfers = calcMinimumTransfers(players, totals);

  assert.ok(transfers.length <= 3);
  // Verify exact conservation of money
  const net = [0, 0, 0, 0];
  for (const t of transfers) {
    net[t.fromIdx] -= t.amount;
    net[t.toIdx] += t.amount;
  }
  assert.deepEqual(net, totals);
});

test('calcMinimumTransfers handles clean 2-winner 2-loser exact match in 2 transfers', () => {
  const players = ['A', 'B', 'C', 'D'];
  const totals = [30, -30, 10, -10];
  const transfers = calcMinimumTransfers(players, totals);
  assert.equal(transfers.length, 2);
  assert.equal(transfers[0].fromName, 'B');
  assert.equal(transfers[0].toName, 'A');
  assert.equal(transfers[0].amount, 30);
});

test('calcTableAwards assigns MVP, Tsumo King, Charity King, and Horse Lucky awards', () => {
  const players = ['阿明', '阿杰', '阿强', '阿豪'];
  const rounds = [
    { winnerIdx: 0, loserIdx: -1, isTsumo: true, horse: 2, deltas: [48, -16, -16, -16] },
    { winnerIdx: 0, loserIdx: 2, isTsumo: false, horse: 0, deltas: [16, 0, -16, 0] },
  ];
  const totals = [64, -16, -32, -16];
  const awards = calcTableAwards(players, rounds, totals);

  assert.ok(awards.some((a) => a.id === 'mvp' && a.player === '阿明'));
  assert.ok(awards.some((a) => a.id === 'tsumo_king' && a.player === '阿明'));
  assert.ok(awards.some((a) => a.id === 'dealin_king' && a.player === '阿强'));
  assert.ok(awards.some((a) => a.id === 'horse_lucky' && a.player === '阿明'));
});
