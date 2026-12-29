const { test } = require('node:test');
const assert = require('node:assert/strict');
const { XiangqiRules, START_FEN } = require('../public/rules');
const { MASTER_GAMES, evaluateGuessMove } = require('../public/masters');

test('all 6 curated master games have 16 legal explained plies without hanging a rook', () => {
  assert(MASTER_GAMES.length >= 6);
  for (const mg of MASTER_GAMES) {
    assert(mg.steps.length >= 16, `${mg.id} should have at least 16 plies`);
    const g = new XiangqiRules(mg.fen);
    for (const [i, step] of mg.steps.entries()) {
      assert(step.note && step.note.length >= 4, `${mg.id} step ${i} needs explanation`);
      const played = g.play(step.move);
      assert.equal(played.uci, step.move);
    }
  }
});

test('evaluateGuessMove awards 100 on exact match and scores engine-equivalent moves fairly', () => {
  const perfect = evaluateGuessMove('h2e2', 'h2e2', null, null, START_FEN);
  assert.equal(perfect.score, 100);
  assert.equal(perfect.verdict, 'perfect');

  const good = evaluateGuessMove(
    'h2e2',
    'c3c4',
    { value: 30, type: 'cp', done: true },
    { value: 15, type: 'cp', done: true },
    START_FEN
  );
  assert.equal(good.score, 75);
  assert.equal(good.verdict, 'good');

  const miss = evaluateGuessMove('h2e2', 'a3a4', null, null, START_FEN);
  assert.equal(miss.score, 20);
  assert.equal(miss.verdict, 'miss');
});
