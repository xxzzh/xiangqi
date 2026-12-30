const express = require('express');
const { WebSocketServer } = require('ws');
const { spawn } = require('node:child_process');
const path = require('node:path');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const { createHash } = require('node:crypto');
const version = require('./package.json').version;
const instanceId = createHash('sha256').update(fs.realpathSync(__dirname).replace(/[\\/]+$/, '').toLowerCase()).digest('hex').slice(0, 16);
const { XiangqiRules, START_FEN, validateCustomPosition } = require('./public/rules');
const { validateStudyEntry } = require('./public/study');
const { OPENING_COURSES } = require('./public/lessons');
const { TACTICAL_DRILLS } = require('./public/drills');
const { PRACTICAL_ENDGAMES } = require('./public/endgames');
const { validateRepertoireCard } = require('./public/repertoire');
const { MASTER_GAMES } = require('./public/masters');
const ENGINE_PATH = process.env.ENGINE_PATH || path.join(__dirname, 'engine', process.platform === 'win32' ? 'Pikafish-Windows-x86-64-universal.exe' : 'pikafish');
const NNUE_PATH = process.env.NNUE_PATH || path.join(__dirname, 'engine', 'pikafish.nnue');
const STUDY_DATA_PATH = process.env.STUDY_DATA_PATH || path.join(__dirname, 'data', 'study-data.json');

function parseInfo(line) {
  const score = line.match(/\bscore (cp|mate) (-?\d+)/), pv = line.match(/\bpv (.+)$/);
  if (!score || !pv || /\b(lowerbound|upperbound)\b/.test(line)) return null;
  const value = name => Number(line.match(new RegExp(`\\b${name} (\\d+)`))?.[1] || 0);
  return { scoreType: score[1], score: Number(score[2]), pv: pv[1].trim().split(/\s+/), depth: value('depth'), multipv: value('multipv') || 1, time: value('time') };
}
class PikafishEngine {
  constructor(emit) { this.emit = emit; this.active = null; this.pending = null; this.ready = false; this.closed = false; }
  start() {
    return new Promise((resolve, reject) => {
      this.resolveStart = resolve; this.rejectStart = reject;
      this.startTimer = setTimeout(() => this.fail(new Error('引擎启动超时，请检查 engine 中的文件')), 15000);
      this.process = spawn(ENGINE_PATH, [], { cwd: path.dirname(ENGINE_PATH), windowsHide: true });
      let buffer = '';
      this.process.stdout.on('data', data => {
        buffer += data.toString(); const lines = buffer.split('\n'); buffer = lines.pop();
        for (const line of lines) this.onLine(line.trim());
      });
      this.process.stderr.on('data', () => {});
      this.process.on('error', error => this.fail(error));
      this.process.on('exit', code => { if (!this.closed) this.fail(new Error(`引擎已退出（${code}），刷新页面可重试`)); });
      this.process.stdin.on('error', error => { if (!this.closed) this.fail(error); });
      this.send('uci');
    });
  }
  send(command) { if (this.process?.stdin.writable && !this.closed) this.process.stdin.write(command + '\n'); }
  onLine(line) {
    if (line === 'uciok') {
      this.send(`setoption name EvalFile value ${NNUE_PATH}`);
      this.send('setoption name Threads value 2'); this.send('setoption name Hash value 64'); this.send('setoption name MultiPV value 5'); this.send('isready');
    } else if (line === 'readyok' && !this.ready) {
      clearTimeout(this.startTimer); this.ready = true; this.resolveStart?.(); this.resolveStart = null; this.rejectStart = null; this.pump();
    } else if (line.startsWith('info ') && this.active) {
      const info = parseInfo(line);
      if (info) { this.active.lines[info.multipv] = info; if (!this.active.cancelled) this.emitResult(false); }
    } else if (line.startsWith('bestmove ') && this.active) {
      clearTimeout(this.searchTimer);
      if (!this.active.cancelled) this.emitResult(true, line.split(/\s+/)[1]);
      this.active = null; this.pump();
    }
  }
  emitResult(done, bestmove) {
    // Keep evaluation live without rebuilding the browser's candidate list for every UCI line.
    const now=Date.now();
    if(!done&&this.active.lastEmission&&now-this.active.lastEmission<100)return;
    this.active.lastEmission=now;
    this.emit({ type: 'analysis', id: this.active.id, fen: this.active.currentFen, done, data: { bestmove, lines: Object.values(this.active.lines).sort((a,b) => a.multipv-b.multipv) } });
  }
  submit(request) {
    this.pending = request;
    if (this.active) { this.active.cancelled = true; this.send('stop'); } else this.pump();
  }
  pump() {
    if (!this.ready || this.closed || this.active || !this.pending) return;
    this.active = { ...this.pending, lines: {} }; this.pending = null;
    const { fen, moves, ms } = this.active;
    this.send(`position fen ${fen}${moves.length ? ' moves ' + moves.join(' ') : ''}`); this.send(`go movetime ${ms}`);
    this.searchTimer = setTimeout(() => this.fail(new Error('引擎计算超时，刷新页面重试')), ms + 8000);
  }
  cancel() { this.pending = null; if (this.active) { this.active.cancelled = true; this.send('stop'); } }
  fail(error) {
    if (this.closed) return;
    this.rejectStart?.(error); this.rejectStart = null;
    this.emit({ type: 'error', message: error.message }); this.quit();
  }
  quit() {
    if (this.closed) return;
    this.send('quit'); this.closed = true; this.ready = false;
    clearTimeout(this.startTimer); clearTimeout(this.searchTimer); this.process?.kill();
  }
}
function validateRequest(msg) {
  if (!Number.isSafeInteger(msg.id) || !Array.isArray(msg.moves) || msg.moves.length > 600 || ![300,500,1500,3000].includes(msg.ms)) throw new Error('分析请求参数不正确');
  const fen = msg.fen || START_FEN, game = new XiangqiRules(fen);
  for (const move of msg.moves) game.play(move);
  return { id: msg.id, fen, moves: msg.moves, ms: msg.ms, currentFen: game.toFEN() };
}
function sanitizeStudyData(payload) {
  if (!payload || typeof payload !== 'object') throw new Error('学习数据格式不正确');
  const mistakes = [];
  if (Array.isArray(payload.mistakes)) {
    for (const item of payload.mistakes.slice(0, 100)) {
      try {
        const clean = validateStudyEntry(item);
        if (!mistakes.some(m => m.id === clean.id)) mistakes.push(clean);
      } catch { /* Ignore corrupted single item while preserving valid entries. */ }
    }
  }
  const courseProgress = {};
  if (payload.courseProgress && typeof payload.courseProgress === 'object') {
    for (const course of OPENING_COURSES) {
      const item = payload.courseProgress[course.id];
      if (Number.isSafeInteger(item?.completions) && item.completions > 0 && item.completions <= 100000) {
        courseProgress[course.id] = { completions: item.completions, completedAt: Number.isFinite(item.completedAt) ? item.completedAt : null };
      }
    }
  }
  const drillProgress = {};
  if (payload.drillProgress && typeof payload.drillProgress === 'object') {
    for (const drill of TACTICAL_DRILLS) {
      const item = payload.drillProgress[drill.id];
      if (item && typeof item === 'object') {
        const attempts = Number.isSafeInteger(item.attempts) && item.attempts >= 0 ? Math.min(item.attempts, 100000) : 0;
        const solved = item.solved === true;
        if (solved || attempts > 0) {
          drillProgress[drill.id] = { solved, attempts, solvedAt: Number.isFinite(item.solvedAt) ? item.solvedAt : null };
        }
      }
    }
  }
  const endgameProgress = {};
  if (payload.endgameProgress && typeof payload.endgameProgress === 'object') {
    for (const eg of PRACTICAL_ENDGAMES) {
      const item = payload.endgameProgress[eg.id];
      if (item && typeof item === 'object') {
        const attempts = Number.isSafeInteger(item.attempts) && item.attempts >= 0 ? Math.min(item.attempts, 100000) : 0;
        const solved = item.solved === true;
        const bestMoves = Number.isSafeInteger(item.bestMoves) && item.bestMoves > 0 && item.bestMoves <= 500 ? item.bestMoves : null;
        if (solved || attempts > 0) {
          endgameProgress[eg.id] = { solved, attempts, bestMoves, solvedAt: Number.isFinite(item.solvedAt) ? item.solvedAt : null };
        }
      }
    }
  }
  const gameRecords = [];
  if (Array.isArray(payload.gameRecords)) {
    for (const rec of payload.gameRecords.slice(0, 30)) {
      if (!rec || typeof rec.id !== 'string' || rec.id.length > 120) continue;
      if (gameRecords.some(r => r.id === rec.id)) continue;
      gameRecords.push({
        id: rec.id,
        playedAt: Number.isFinite(rec.playedAt) ? rec.playedAt : Date.now(),
        mode: ['engine', 'book', 'free'].includes(rec.mode) ? rec.mode : 'engine',
        aiStrength: ['novice', 'casual', 'advanced', 'master'].includes(rec.aiStrength) ? rec.aiStrength : 'casual',
        handicap: ['none', 'ai_pawns', 'knight', 'two_knights', 'rook', 'human_knight', 'human_rook', 'both_pawns', 'both_two_rooks', 'both_two_knights', 'both_two_cannons', 'custom'].includes(rec.handicap) ? rec.handicap : 'none',
        humanSide: rec.humanSide === 'b' ? 'b' : 'w',
        result: ['win', 'loss', 'draw'].includes(rec.result) ? rec.result : 'draw',
        accuracy: Number.isFinite(rec.accuracy) && rec.accuracy >= 0 && rec.accuracy <= 100 ? Math.round(rec.accuracy) : null,
        mistakes: Number.isSafeInteger(rec.mistakes) && rec.mistakes >= 0 ? Math.min(rec.mistakes, 600) : 0,
        moves: Number.isSafeInteger(rec.moves) && rec.moves >= 0 ? Math.min(rec.moves, 600) : 0,
        weakPhase: ['opening', 'middlegame', 'endgame'].includes(rec.weakPhase) ? rec.weakPhase : null
      });
    }
  }
  let dailyActivity = null;
  if (payload.dailyActivity && typeof payload.dailyActivity === 'object' && /^\d{4}-\d{2}-\d{2}$/.test(payload.dailyActivity.date || '')) {
    const clamp = v => Number.isSafeInteger(v) && v >= 0 ? Math.min(v, 1000) : 0;
    dailyActivity = {
      date: payload.dailyActivity.date,
      mistakesPracticed: clamp(payload.dailyActivity.mistakesPracticed),
      drillsSolved: clamp(payload.dailyActivity.drillsSolved),
      endgamesSolved: clamp(payload.dailyActivity.endgamesSolved),
      gamesPlayed: clamp(payload.dailyActivity.gamesPlayed)
    };
  }
  const customPositions = [];
  if (Array.isArray(payload.customPositions)) {
    for (const item of payload.customPositions.slice(0, 60)) {
      if (!item || typeof item.id !== 'string' || item.id.length > 120) continue;
      if (customPositions.some(p => p.id === item.id)) continue;
      const check = validateCustomPosition(item.fen);
      if (!check.ok) continue;
      customPositions.push({
        id: item.id,
        title: String(item.title || '自定义局面').trim().slice(0, 80) || '自定义局面',
        fen: check.fen,
        note: String(item.note || '').trim().slice(0, 300),
        createdAt: Number.isFinite(item.createdAt) ? item.createdAt : Date.now()
      });
    }
  }
  const repertoire = [];
  if (Array.isArray(payload.repertoire)) {
    for (const item of payload.repertoire.slice(0, 80)) {
      try {
        const clean = validateRepertoireCard(item);
        if (!repertoire.some(r => r.id === clean.id)) repertoire.push(clean);
      } catch { /* Ignore corrupted repertoire card while preserving valid entries. */ }
    }
  }
  const clampInt = (v, max = 100000) => Number.isSafeInteger(v) && v >= 0 ? Math.min(v, max) : 0;
  const rushStats = {
    bestScore: clampInt(payload.rushStats?.bestScore, 1000),
    bestStreak: clampInt(payload.rushStats?.bestStreak, 1000),
    totalRuns: clampInt(payload.rushStats?.totalRuns, 100000)
  };
  const masterProgress = {};
  if (payload.masterProgress && typeof payload.masterProgress === 'object') {
    for (const mg of MASTER_GAMES) {
      const item = payload.masterProgress[mg.id];
      if (item && typeof item === 'object') {
        const attempts = clampInt(item.attempts, 100000);
        const bestScore = clampInt(item.bestScore, 100);
        if (attempts > 0 || bestScore > 0) {
          masterProgress[mg.id] = { bestScore, attempts, completedAt: Number.isFinite(item.completedAt) ? item.completedAt : null };
        }
      }
    }
  }
  return { mistakes, courseProgress, drillProgress, endgameProgress, gameRecords, dailyActivity, customPositions, repertoire, rushStats, masterProgress, updatedAt: Date.now() };
}
function readStudyData(filePath = STUDY_DATA_PATH) {
  const empty = { mistakes: [], courseProgress: {}, drillProgress: {}, endgameProgress: {}, gameRecords: [], dailyActivity: null, customPositions: [], repertoire: [], rushStats: { bestScore: 0, bestStreak: 0, totalRuns: 0 }, masterProgress: {}, updatedAt: null };
  try {
    if (!fs.existsSync(filePath)) return empty;
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return sanitizeStudyData(raw);
  } catch {
    return empty;
  }
}
function writeStudyData(payload, filePath = STUDY_DATA_PATH) {
  const clean = sanitizeStudyData(payload);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(clean, null, 2) + '\n', 'utf8');
  fs.renameSync(tempPath, filePath);
  return clean;
}
function getLanAddresses() {
  const result = [];
  const nets = os.networkInterfaces();
  for (const list of Object.values(nets || {})) {
    for (const info of list || []) {
      if (info && info.family === 'IPv4' && !info.internal && !result.includes(info.address)) {
        result.push(info.address);
      }
    }
  }
  return result.sort();
}
function resolveBindHost(overrideHost) {
  if (overrideHost) return overrideHost;
  if (process.env.HOST) return process.env.HOST;
  if (process.argv.includes('--lan') || process.env.LAN_MODE === '1') return '0.0.0.0';
  return '127.0.0.1';
}
let boundHost = resolveBindHost();
function isSameOrigin(req) {
  if (!req.headers.origin) return true;
  return req.headers.origin === `http://${req.headers.host}` || req.headers.origin === `https://${req.headers.host}`;
}
const app = express(); app.disable('x-powered-by');
app.use(express.json({ limit: '512kb' }));
app.get('/api/health', (_req,res) => res.json({ app: 'xiangqi-study', ok: true, version, instanceId, engineInstalled: fs.existsSync(ENGINE_PATH) && fs.existsSync(NNUE_PATH), lanEnabled: boundHost === '0.0.0.0' || boundHost === '::' }));
app.get('/api/network-info', (req, res) => {
  if (!isSameOrigin(req)) return res.status(403).json({ ok: false, message: '拒绝跨站请求' });
  const actualPort = server.address()?.port || Number(process.env.PORT || 3000);
  const lanEnabled = boundHost === '0.0.0.0' || boundHost === '::';
  const lanUrls = lanEnabled ? getLanAddresses().map(ip => `http://${ip}:${actualPort}`) : [];
  res.json({ ok: true, host: boundHost, port: actualPort, lanEnabled, localUrl: `http://127.0.0.1:${actualPort}`, lanUrls });
});
app.get('/api/study-data', (req, res) => {
  if (!isSameOrigin(req)) return res.status(403).json({ ok: false, message: '拒绝跨站请求' });
  res.json({ ok: true, data: readStudyData() });
});
app.put('/api/study-data', (req, res) => {
  if (!isSameOrigin(req)) return res.status(403).json({ ok: false, message: '拒绝跨站请求' });
  try {
    const saved = writeStudyData(req.body);
    res.json({ ok: true, data: saved });
  } catch (error) {
    res.status(400).json({ ok: false, message: error.message });
  }
});
app.use(express.static(process.env.PUBLIC_PATH || path.join(__dirname, 'public')));
const server = http.createServer(app), engines = new Set();
const wss = new WebSocketServer({ server, maxPayload: 32768, verifyClient: ({req}) => isSameOrigin(req) });
wss.on('connection', ws => {
  const emit = message => { if (ws.readyState === 1) ws.send(JSON.stringify(message)); };
  if (engines.size >= 4) { emit({type:'error',message:'最多同时打开 4 个棋盘，请关闭多余页面'}); ws.close(); return; }
  const engine = new PikafishEngine(emit); engines.add(engine); emit({type:'status',ready:false});
  engine.start().then(() => { if (ws.readyState === 1) emit({type:'status',ready:true}); else engine.quit(); }).catch(() => {});
  ws.on('message', data => {
    try {
      const msg = JSON.parse(data.toString());
      if (msg.type === 'cancel') { engine.cancel(); return; }
      if (msg.type !== 'analyze') throw new Error('未知请求');
      if (!engine.ready) throw new Error('引擎尚未就绪，请稍后重试或刷新页面');
      engine.submit(validateRequest(msg));
    } catch(error) { emit({type:'error',message:error.message}); }
  });
  ws.on('error', () => {}); ws.on('close', () => { engine.quit(); engines.delete(engine); });
});
async function startServer(port = Number(process.env.PORT || 3000), host = resolveBindHost()) {
  boundHost = host;
  return new Promise((resolve,reject) => {
    server.once('error',reject);
    server.listen(port, host, () => {
      const actual = server.address().port;
      console.log(`象棋研习室：http://127.0.0.1:${actual}`);
      if (host === '0.0.0.0' || host === '::') {
        for (const ip of getLanAddresses()) console.log(`局域网手机访问：http://${ip}:${actual}`);
      }
      resolve(actual);
    });
  });
}
function stopEngine() { for(const engine of engines) engine.quit(); }
async function stopServer() { stopEngine(); for(const client of wss.clients) client.terminate(); await new Promise(resolve => server.close(resolve)); }
module.exports = { startServer, stopServer, stopEngine, PikafishEngine, parseInfo, validateRequest, sanitizeStudyData, readStudyData, writeStudyData, getLanAddresses, resolveBindHost };
if (require.main === module) startServer().catch(error => { console.error(error.message); process.exitCode=1; });
for(const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>{stopEngine();process.exit();});
