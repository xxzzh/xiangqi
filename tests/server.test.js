const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xiangqi-study-api-'));
process.env.STUDY_DATA_PATH = path.join(tempDir, 'study-data.json');

const { startServer, stopServer, sanitizeStudyData, readStudyData, writeStudyData, validateRequest, getLanAddresses, resolveBindHost } = require('../server');
const { XiangqiRules, START_FEN } = require('../public/rules');
const { createStudyEntry } = require('../public/study');

let started = false;
after(async () => {
  if (started) await stopServer();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

test('validateRequest accepts 300ms batch review and rejects invalid times', () => {
  const req = validateRequest({ id: 7, fen: START_FEN, moves: ['h2e2'], ms: 300 });
  assert.equal(req.ms, 300);
  assert.throws(() => validateRequest({ id: 7, fen: START_FEN, moves: [], ms: 100 }));
});

test('study data persistence sanitizes and roundtrips mistakes, courses and drills', () => {
  const g = new XiangqiRules();
  const move = { ...g.play('b0c2'), source: 'human' };
  const entry = createStudyEntry({
    rootFen: START_FEN,
    history: [move],
    evaluations: [
      { value: 20, type: 'cp', done: true, bestMove: 'h2e2' },
      { value: -200, type: 'cp', done: true }
    ]
  }, 0);
  entry.streak = 2;
  entry.mastered = true;

  const saved = writeStudyData({
    mistakes: [entry, { bad: true }],
    courseProgress: { cannon: { completions: 3, completedAt: 1000 }, unknown: { completions: 9 } },
    drillProgress: { 'white-face': { solved: true, attempts: 1, solvedAt: 2000 }, fake: { solved: true, attempts: 1 } },
    endgameProgress: { 'rook-vs-king': { solved: true, bestMoves: 5, attempts: 2, solvedAt: 3000 }, fake: { solved: true } },
    gameRecords: [{ id: 'g-1', playedAt: 4000, mode: 'engine', aiStrength: 'casual', handicap: 'none', humanSide: 'w', result: 'win', accuracy: 88, mistakes: 1, moves: 34, weakPhase: 'middlegame' }],
    dailyActivity: { date: '2026-12-29', mistakesPracticed: 2, drillsSolved: 1, endgamesSolved: 1, gamesPlayed: 1 },
    customPositions: [
      { id: 'pos-1', title: '单车残局', fen: '4k4/9/9/9/9/9/9/1R7/9/3K5 w - - 0 1', note: '白脸将', createdAt: 5000 },
      { id: 'pos-bad', title: '非法摆局', fen: '4k4/9/3p5/9/9/9/9/9/9/3K5 w - - 0 1', createdAt: 5001 }
    ],
    repertoire: [
      { id: 'rep-1', title: '中炮主力', side: 'w', fen: START_FEN, moves: ['h2e2', 'h9g7'], reps: 2, intervalDays: 6, ease: 2.6, dueAt: 9000, createdAt: 6000 },
      { id: 'rep-bad', title: '非法武器', side: 'w', fen: START_FEN, moves: ['a0a9'] }
    ],
    rushStats: { bestScore: 14, bestStreak: 9, totalRuns: 3 },
    masterProgress: { 'master-cannon-river': { bestScore: 92, attempts: 2, completedAt: 7000 }, fake: { bestScore: 100, attempts: 1 } }
  }, process.env.STUDY_DATA_PATH);

  assert.equal(saved.mistakes.length, 1);
  assert.equal(saved.mistakes[0].mastered, true);
  assert.equal(saved.courseProgress.cannon.completions, 3);
  assert.equal(saved.courseProgress.unknown, undefined);
  assert.equal(saved.drillProgress['white-face'].solved, true);
  assert.equal(saved.drillProgress.fake, undefined);
  assert.equal(saved.endgameProgress['rook-vs-king'].bestMoves, 5);
  assert.equal(saved.endgameProgress.fake, undefined);
  assert.equal(saved.gameRecords.length, 1);
  assert.equal(saved.dailyActivity.gamesPlayed, 1);
  assert.equal(saved.customPositions.length, 1);
  assert.equal(saved.customPositions[0].id, 'pos-1');
  assert.equal(saved.repertoire.length, 1);
  assert.equal(saved.repertoire[0].reps, 2);
  assert.equal(saved.rushStats.bestScore, 14);
  assert.equal(saved.masterProgress['master-cannon-river'].bestScore, 92);
  assert.equal(saved.masterProgress.fake, undefined);

  const loaded = readStudyData(process.env.STUDY_DATA_PATH);
  assert.equal(loaded.mistakes.length, 1);
  assert.equal(loaded.drillProgress['white-face'].solved, true);
  assert.throws(() => sanitizeStudyData(null));
});

test('HTTP /api/study-data serves, saves, and rejects cross-origin writes', async () => {
  const port = await startServer(0);
  started = true;
  const base = `http://127.0.0.1:${port}`;

  const health = await (await fetch(`${base}/api/health`)).json();
  assert.equal(health.ok, true);

  const putRes = await fetch(`${base}/api/study-data`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Origin: base },
    body: JSON.stringify({
      mistakes: [],
      courseProgress: { pawn: { completions: 2, completedAt: 1234 } },
      drillProgress: { 'horse-cannon': { solved: true, attempts: 1, solvedAt: 5678 } }
    })
  });
  assert.equal(putRes.status, 200);

  const getBody = await (await fetch(`${base}/api/study-data`)).json();
  assert.equal(getBody.ok, true);
  assert.equal(getBody.data.courseProgress.pawn.completions, 2);
  assert.equal(getBody.data.drillProgress['horse-cannon'].solved, true);

  const crossOrigin = await fetch(`${base}/api/study-data`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Origin: 'http://evil.example' },
    body: JSON.stringify({ mistakes: [], courseProgress: {}, drillProgress: {} })
  });
  assert.equal(crossOrigin.status, 403);

  const netRes = await (await fetch(`${base}/api/network-info`)).json();
  assert.equal(netRes.ok, true);
  assert.equal(netRes.port, port);
  assert.equal(typeof netRes.lanEnabled, 'boolean');
  assert(Array.isArray(netRes.lanUrls));
  assert(Array.isArray(getLanAddresses()));
  assert.equal(resolveBindHost('0.0.0.0'), '0.0.0.0');

  const netCross = await fetch(`${base}/api/network-info`, { headers: { Origin: 'http://evil.example' } });
  assert.equal(netCross.status, 403);
});
