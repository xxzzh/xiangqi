const { test } = require('node:test');
const assert = require('node:assert/strict');
const { XiangqiRules } = require('../public/rules');
const { TACTICAL_DRILLS, verifyDrillMove } = require('../public/drills');

test('all tactical drills have legal non-check initial FENs and end in checkmate', () => {
  assert(TACTICAL_DRILLS.length >= 10);
  for (const drill of TACTICAL_DRILLS) {
    const game = new XiangqiRules(drill.fen);
    assert.equal(game.turn, 'w', `${drill.id} should be red to move`);
    assert.equal(game.isKingExposed('k'), false, `${drill.id} starts with black in check`);
    assert.equal(game.isKingExposed('K'), false, `${drill.id} starts with red in check`);
    const passCheck = new XiangqiRules(drill.fen);
    passCheck.turn = 'b';
    assert(passCheck.legalMoves().length > 0, `${drill.id} must not already be stalemate if red passes`);

    const played = [];
    for (let i = 0; i < drill.solution.length; i++) {
      const move = drill.solution[i];
      if (i % 2 === 0) {
        const res = verifyDrillMove(drill, played, move);
        if (i === drill.solution.length - 1) assert.equal(res.status, 'solved', `${drill.id} final move must solve`);
        else {
          assert.equal(res.status, 'continue', `${drill.id} step ${i} must continue`);
          assert.equal(res.reply, drill.solution[i + 1]);
        }
      } else {
        const legalReplies = game.legalMoves();
        assert.deepEqual(legalReplies, [move], `${drill.id} step ${i} should have unique forced reply`);
      }
      game.play(move);
      played.push(move);
    }
    assert.equal(game.legalMoves().length, 0, `${drill.id} must end in checkmate`);
  }
});

test('verifyDrillMove rejects non-winning moves cleanly', () => {
  const drill = TACTICAL_DRILLS.find(d => d.id === 'white-face');
  const res = verifyDrillMove(drill, [], 'i8i7');
  assert.equal(res.status, 'wrong');
});
