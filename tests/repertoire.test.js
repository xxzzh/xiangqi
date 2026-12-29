const { test } = require('node:test');
const assert = require('node:assert/strict');
const { START_FEN } = require('../public/rules');
const { DAY_MS, createRepertoireCard, validateRepertoireCard, scheduleSM2, dueRepertoireCards } = require('../public/repertoire');

test('repertoire card creation and validation enforce legal Xiangqi moves', () => {
  const card = createRepertoireCard({
    title: '中炮对屏风马',
    side: 'w',
    fen: START_FEN,
    moves: ['h2e2', 'h9g7', 'h0g2', 'i9h9'],
    note: '主力先手武器'
  }, 1000);
  assert.equal(card.reps, 0);
  assert.equal(card.ease, 2.5);
  assert.equal(card.dueAt, 1000);

  const validated = validateRepertoireCard({ ...card, ease: 9.9, intervalDays: 5 });
  assert.equal(validated.ease, 3.5);
  assert.equal(validated.intervalDays, 5);

  assert.throws(() => createRepertoireCard({ title: '空路线', moves: [] }));
  assert.throws(() => createRepertoireCard({ title: '非法招', moves: ['a0a9'] }));
});

test('SM-2 scheduler expands intervals on recall and resets on failure', () => {
  const base = createRepertoireCard({ title: '顺炮', side: 'w', moves: ['h2e2', 'h7e7'] }, 0);
  const r1 = scheduleSM2(base, 5, 100);
  assert.equal(r1.reps, 1);
  assert.equal(r1.intervalDays, 1);
  assert.equal(r1.dueAt, 100 + DAY_MS);

  const r2 = scheduleSM2(r1, 5, r1.dueAt);
  assert.equal(r2.reps, 2);
  assert.equal(r2.intervalDays, 6);

  const r3 = scheduleSM2(r2, 5, r2.dueAt);
  assert.equal(r3.reps, 3);
  assert(r3.intervalDays >= 15);

  const failed = scheduleSM2(r2, 2, r2.dueAt);
  assert.equal(failed.reps, 0);
  assert.equal(failed.intervalDays, 1);

  const dueNow = dueRepertoireCards([r3, failed], r2.dueAt + DAY_MS);
  assert.equal(dueNow.length, 1);
  assert.equal(dueNow[0].reps, 0);
});
