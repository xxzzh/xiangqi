const { test } = require('node:test');
const assert = require('node:assert/strict');
const { START_FEN } = require('../public/rules');
const {
  selectExploreCandidates,
  createExploreSession,
  buildExploreReport,
  createArenaState,
  recordArenaGame,
  summarizeArena,
  detectGridBounds,
  classifyBoardCells,
  detectPhysicalMove,
  formatMoveSpeech,
  renderMiniBoardSVG
} = require('../public/lab');

test('selectExploreCandidates respects width and pruning drop threshold cleanly', () => {
  const lines = [
    { multipv: 1, scoreType: 'cp', score: 45, depth: 12, pv: ['h2e2'] },
    { multipv: 2, scoreType: 'cp', score: 20, depth: 12, pv: ['c3c4'] },
    { multipv: 3, scoreType: 'cp', score: -180, depth: 12, pv: ['a3a4'] }
  ];
  const pruned = selectExploreCandidates(lines, 'w', { width: 3, maxDropCp: 150 });
  assert.equal(pruned.length, 2);
  assert.deepEqual(pruned.map(c => c.uci), ['h2e2', 'c3c4']);
  assert.match(pruned[0].note, /红\+0\.45/);

  const unpruned = selectExploreCandidates(lines, 'w', { width: 3, maxDropCp: 0 });
  assert.equal(unpruned.length, 3);
});

test('createExploreSession and buildExploreReport summarize multi-branch tree and PGN', () => {
  const sess = createExploreSession({ rootFen: START_FEN, width: 2, depth: 2, maxDropCp: 0 });
  const n1 = sess.tree.addMove(sess.tree.rootId, 'h2e2', '[红+0.35 d12]');
  const n2 = sess.tree.addMove(sess.tree.rootId, 'c3c4', '[红+0.22 d12]');
  sess.tree.addMove(n1.id, 'h9g7', '[红+0.30 d12]');
  sess.tree.addMove(n2.id, 'b7c7', '[红+0.18 d12]');
  sess.analyzedPositions = 3;
  sess.finishedAt = sess.startedAt + 950;

  const report = buildExploreReport(sess);
  assert.equal(report.stats.totalNodes, 4);
  assert.equal(report.stats.totalBranches, 1);
  assert.equal(report.leaves.length, 2);
  assert(report.leaves[0].fen && report.leaves[0].nodeId && report.leaves[0].lastMove);
  assert.match(report.pgn, /h2e2/);
  assert.match(report.pgn, /c3c4/);

  const svg = renderMiniBoardSVG(report.leaves[0].fen, report.leaves[0].lastMove);
  assert.match(svg, /^<svg /);
  assert.match(svg, /楚河/);
  assert.match(svg, /帥/);
  assert.match(svg, /將/);
});

test('AI arena tracker aggregates multi-game results and averages', () => {
  const arena = createArenaState({ redStrength: 'master', blackStrength: 'casual', totalGames: 3 });
  recordArenaGame(arena, { result: 'red', plies: 40, reason: '红方获胜' });
  recordArenaGame(arena, { result: 'draw', plies: 80, reason: '重复局面' });
  const sum = summarizeArena(arena);
  assert.equal(sum.completed, 2);
  assert.equal(sum.redWins, 1);
  assert.equal(sum.draws, 1);
  assert.equal(sum.avgPlies, 60);
});

test('detectGridBounds locates sharp rectangular board borders from luma buffer', () => {
  const w = 100, h = 100;
  const luma = new Uint8Array(w * h).fill(230);
  for (let y = 12; y <= 88; y++) {
    for (let x = 14; x <= 86; x++) {
      if (x === 14 || x === 86 || y === 12 || y === 88) luma[y * w + x] = 30;
    }
  }
  const b = detectGridBounds(luma, w, h);
  assert(Math.abs(b.x0 - 14) <= 2);
  assert(Math.abs(b.x1 - 86) <= 2);
  assert(Math.abs(b.y0 - 12) <= 2);
  assert(Math.abs(b.y1 - 88) <= 2);
});

test('classifyBoardCells maps 90 intersection samples into a valid Xiangqi FEN', () => {
  const samples = [];
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      samples.push({ row: r, col: c, occupiedScore: 0.05, redness: 0 });
    }
  }
  // Place Red King (9,3), Black King (0,4), Red Rook (9,0) (non-facing kings)
  const setCell = (r, c, redness, tmpl) => {
    samples[r * 9 + c] = { row: r, col: c, occupiedScore: 0.85, redness, templateScores: tmpl };
  };
  setCell(9, 3, 48, { K: 0.9, A: 0.2, R: 0.1 });
  setCell(0, 4, 4, { k: 0.9, a: 0.2, r: 0.1 });
  setCell(9, 0, 45, { R: 0.92, N: 0.2, C: 0.1 });

  const result = classifyBoardCells(samples, 'w');
  assert.equal(result.board[9][3], 'K');
  assert.equal(result.board[0][4], 'k');
  assert.equal(result.board[9][0], 'R');
  assert.equal(result.validation.ok, true);
});

test('detectPhysicalMove identifies a real physical move via 90-point frame differential + legal move rules', () => {
  const base = Array.from({ length: 90 }, () => ({ r: 210, g: 190, b: 155, edge: 10 }));
  const next = base.map(c => ({ r: c.r + 1, g: c.g - 1, b: c.b, edge: c.edge + 0.5 }));
  // Simulate Red Cannon moving h2e2: from (row=7, col=7) -> to (row=7, col=4)
  next[7 * 9 + 7] = { r: 235, g: 218, b: 185, edge: 2 };
  next[7 * 9 + 4] = { r: 165, g: 70, b: 60, edge: 38 };

  const res = detectPhysicalMove(base, next, START_FEN);
  assert.equal(res.ok, true);
  assert.equal(res.uci, 'h2e2');
  assert.equal(res.name, '炮二平五');
  assert(res.confidence >= 0.5);

  // Unchanged frame with slight noise must NOT trigger a move
  const quiet = base.map(c => ({ r: c.r + 2, g: c.g + 1, b: c.b - 1, edge: c.edge + 1 }));
  assert.equal(detectPhysicalMove(base, quiet, START_FEN).ok, false);
});

test('formatMoveSpeech formats natural Chinese TTS announcement', () => {
  assert.equal(formatMoveSpeech('黑方', '马8进7', false), '黑方，马 8 进 7');
  assert.equal(formatMoveSpeech('红方', '炮二平五', true), '红方，炮二平五，将军！');
});
