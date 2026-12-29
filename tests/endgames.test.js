const { test } = require('node:test');
const assert = require('node:assert/strict');
const { XiangqiRules } = require('../public/rules');
const { PRACTICAL_ENDGAMES } = require('../public/endgames');

test('all 10 practical endgames have valid non-check starting positions with tips', () => {
  assert(PRACTICAL_ENDGAMES.length >= 10);
  const ids = new Set();
  for (const eg of PRACTICAL_ENDGAMES) {
    assert(!ids.has(eg.id), `duplicate endgame id ${eg.id}`);
    ids.add(eg.id);
    assert(eg.title && eg.category && eg.difficulty && eg.goal && eg.tip);
    assert(Number.isInteger(eg.targetRounds) && eg.targetRounds >= 8);
    const g = new XiangqiRules(eg.fen);
    assert.equal(g.turn, 'w', `${eg.id} must be red to move`);
    assert.equal(g.isKingExposed('K'), false, `${eg.id} red starts in check`);
    assert.equal(g.isKingExposed('k'), false, `${eg.id} black starts in check`);
    assert(g.legalMoves().length > 0, `${eg.id} must have legal moves`);
  }
});
