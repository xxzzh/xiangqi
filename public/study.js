// Facts, move assessments, sparring opponent selection, review summaries, and mistake records.
(function (root) {
  const rules = typeof module !== 'undefined' && module.exports ? require('./rules') : root;
  const { XiangqiRules, isRed, coordinates } = rules;

  const SPARRING_STRENGTHS = {
    novice: { id: 'novice', label: '入门陪练 · 温和让招', hint: '允许一定失误，留出进攻机会；教练评分仍为全力标准。' },
    casual: { id: 'casual', label: '业余陪练 · 适度施压', hint: '惩罚明显漏着，有来有回，适合日常涨棋。' },
    advanced: { id: 'advanced', label: '进阶陪练 · 接近全力', hint: '走法犀利并保留开局变化，适合强化计算。' },
    master: { id: 'master', label: '全力皮卡鱼 · 大师强度', hint: '始终采用引擎当前搜索的首选着法。' }
  };

  function moveFacts(fen, uci) {
    const game = new XiangqiRules(fen);
    const side = game.turn;
    const escapingCheck = game.isKingExposed(side === 'w' ? 'K' : 'k');
    const move = game.play(uci);
    const facts = [];
    if (escapingCheck) facts.push('这一步解除了将军。');
    if (move.captured) {
      facts.push(`吃掉${isRed(move.captured) ? '红' : '黑'}方的${rules.PIECE_CHARS[move.captured]}。`);
    }
    if (game.isKingExposed(game.turn === 'w' ? 'K' : 'k')) facts.push('这一步向对方将军。');
    if (move.piece.toUpperCase() === 'P' && (side === 'w' ? move.from[0] === 5 && move.to[0] === 4 : move.from[0] === 4 && move.to[0] === 5)) {
      facts.push('兵卒已过河，之后可以向前或横走。');
    }
    const attackers = game.legalMoves().filter(uciMove => {
      const [, , row, col] = coordinates(uciMove);
      return row === move.to[0] && col === move.to[1];
    });
    if (attackers.length) {
      const names = attackers.slice(0, 2).map(m => game.notation(m));
      facts.push(`对方可用${names.join('或')}直接吃到刚走的子；是否应吃还需结合后续交换。`);
    }
    if (!facts.length) facts.push('这一步没有直接吃子或将军。留意下一手的出子、攻防与对方威胁。');
    return facts;
  }

  function moveAssessment(move, before, after) {
    if (!before?.done || !after?.done || !Number.isFinite(before.value) || !Number.isFinite(after.value)) {
      return { label: '待评估', kind: 'pending', loss: null, collect: false };
    }
    if (before.bestMove === move.uci) return { label: '引擎首选', kind: 'good', loss: 0, collect: false };
    const sign = isRed(move.piece) ? 1 : -1;
    const beforeMover = before.value * sign;
    const afterMover = after.value * sign;
    if (before.type !== 'cp' || after.type !== 'cp') {
      const missedMate = before.type === 'mate' && beforeMover > 0 && !(after.type === 'mate' && afterMover > 0);
      if (missedMate) {
        return { label: '漏看杀棋', kind: 'mistake', loss: null, collect: Boolean(before.bestMove), reason: 'missed-mate' };
      }
      const blunderedMate = after.type === 'mate' && afterMover < 0 && !(before.type === 'mate' && beforeMover < 0);
      if (blunderedMate) {
        return { label: '走出被杀', kind: 'mistake', loss: null, collect: Boolean(before.bestMove), reason: 'blundered-mate' };
      }
      return { label: '核对杀棋变化', kind: 'neutral', loss: null, collect: false };
    }
    const loss = Math.max(0, beforeMover - afterMover);
    return {
      label: loss >= 150 ? '值得重算' : loss >= 50 ? '可以改进' : '局势基本保持',
      kind: loss >= 150 ? 'mistake' : loss >= 50 ? 'inaccuracy' : 'good',
      loss,
      collect: loss >= 150 && Boolean(before.bestMove)
    };
  }

  function evaluateMistakeAttempt(entry, playedUci, afterEval) {
    if (!entry || !playedUci) return { status: 'pending', passed: false, message: '等待走子评估…' };
    const before = entry.before;
    if (before?.bestMove && playedUci === before.bestMove) {
      return { status: 'passed', passed: true, message: '过关！你找到了当时的引擎首选着法。' };
    }
    if (!before?.done || !afterEval?.done) {
      if (playedUci === entry.move) {
        return { status: 'retry', passed: false, message: '这一手和当初的错招相同，建议退回再换个思路。' };
      }
      return { status: 'pending', passed: false, message: '正在计算这步重练走法的效果…' };
    }
    const game = new XiangqiRules(entry.rootFen);
    for (const m of entry.moves) game.play(m);
    const piece = game.play(playedUci).piece;
    const assessment = moveAssessment({ uci: playedUci, piece }, before, afterEval);
    if (playedUci === entry.move && assessment.kind === 'mistake') {
      return { status: 'retry', passed: false, message: '再次走出了原错招，先看下对方威胁或对照推荐再试。' };
    }
    if (assessment.kind === 'good' && (assessment.loss === null || assessment.loss <= 45)) {
      return { status: 'passed', passed: true, message: '过关！这一手稳住了局面，明显优于原来的错招。' };
    }
    if (assessment.kind === 'inaccuracy') {
      return { status: 'retry', passed: false, message: `有所改进，但仍有约 ${(assessment.loss / 100).toFixed(2)} 损失，试试能否找到更精确的一手。` };
    }
    return { status: 'retry', passed: false, message: `${assessment.label}：这一步仍不理想，建议点“悔棋重练”再找一手。` };
  }

  function pickSparringMove(lines, bestmove, strength = 'master', rng = Math.random) {
    const valid = Array.isArray(lines)
      ? lines.filter(l => l && l.pv?.[0] && l.pv[0] !== '(none)' && l.pv[0] !== '0000').sort((a, b) => a.multipv - b.multipv)
      : [];
    const topMove = valid[0]?.pv?.[0] || (bestmove && bestmove !== '(none)' && bestmove !== '0000' ? bestmove : null);
    if (!topMove) return null;
    if (strength === 'master' || !SPARRING_STRENGTHS[strength] || valid.length <= 1) return topMove;

    const top = valid[0];
    const topIsWinMate = top.scoreType === 'mate' && top.score > 0;
    const topIsLossMate = top.scoreType === 'mate' && top.score < 0;
    const safe = valid.filter(l => topIsLossMate || !(l.scoreType === 'mate' && l.score < 0));
    const pool = safe.length ? safe : [top];

    const pick = list => list[Math.min(list.length - 1, Math.floor(rng() * list.length))].pv[0];

    if (topIsWinMate) {
      if (strength === 'advanced') return top.pv[0];
      if (strength === 'casual' && top.score <= 2) return top.pv[0];
      if (strength === 'novice' && top.score <= 1) return top.pv[0];
      const gentler = pool.slice(1).filter(l => !(l.scoreType === 'mate' && l.score < 0));
      return gentler.length ? pick(gentler) : top.pv[0];
    }

    if (strength === 'advanced') {
      const close = pool.filter((l, i) => i === 0 || (top.scoreType === 'cp' && l.scoreType === 'cp' && top.score - l.score <= 45));
      if (close.length > 1 && rng() < 0.35) return pick(close.slice(1));
      return top.pv[0];
    }

    if (strength === 'casual') {
      const band = pool.slice(1).filter(l => top.scoreType === 'cp' && l.scoreType === 'cp' && top.score - l.score >= 25 && top.score - l.score <= 135);
      if (band.length && rng() < 0.7) return pick(band);
      const mild = pool.filter((l, i) => i > 0 && top.scoreType === 'cp' && l.scoreType === 'cp' && top.score - l.score <= 150);
      if (mild.length && rng() < 0.55) return pick(mild);
      return top.pv[0];
    }

    // novice: prefer human-like 70-260cp inaccuracies without walking into instant mate.
    const noviceBand = pool.slice(1).filter(l => top.scoreType === 'cp' && l.scoreType === 'cp' && top.score - l.score >= 70 && top.score - l.score <= 260);
    if (noviceBand.length) return pick(noviceBand);
    const moderate = pool.slice(1).filter(l => top.scoreType === 'cp' && l.scoreType === 'cp' && top.score - l.score <= 320);
    if (moderate.length) return moderate[moderate.length - 1].pv[0];
    return pool.length > 1 ? pool[pool.length - 1].pv[0] : top.pv[0];
  }

  function summarizeGameReview(history, evaluations) {
    const empty = () => ({ total: 0, best: 0, good: 0, inaccuracy: 0, mistake: 0, lossSum: 0, cpCount: 0, accuracy: null });
    const stats = { w: empty(), b: empty() };
    const turningPoints = [];
    for (let i = 0; i < history.length; i++) {
      const move = history[i];
      const assessment = moveAssessment(move, evaluations[i], evaluations[i + 1]);
      if (assessment.kind === 'pending') continue;
      const side = isRed(move.piece) ? 'w' : 'b';
      const bucket = stats[side];
      bucket.total++;
      if (assessment.label === '引擎首选') bucket.best++;
      if (assessment.kind === 'good') bucket.good++;
      else if (assessment.kind === 'inaccuracy') bucket.inaccuracy++;
      else if (assessment.kind === 'mistake') bucket.mistake++;
      if (Number.isFinite(assessment.loss)) {
        bucket.lossSum += assessment.loss;
        bucket.cpCount++;
      }
      if (assessment.kind === 'mistake' || assessment.kind === 'inaccuracy') {
        turningPoints.push({
          ply: i + 1,
          index: i,
          side,
          name: move.name,
          label: assessment.label,
          kind: assessment.kind,
          loss: assessment.loss,
          severity: assessment.reason ? 1000 : (assessment.loss ?? 0)
        });
      }
    }
    for (const side of ['w', 'b']) {
      const b = stats[side];
      if (b.total > 0) {
        const avgLoss = b.cpCount > 0 ? b.lossSum / b.cpCount : (b.mistake * 200) / b.total;
        b.accuracy = Math.max(5, Math.min(100, Math.round(100 * Math.exp(-avgLoss / 220))));
      }
    }
    turningPoints.sort((a, b) => b.severity - a.severity || a.ply - b.ply);
    return { stats, turningPoints: turningPoints.slice(0, 5), analyzedCount: stats.w.total + stats.b.total, totalMoves: history.length };
  }

  function cleanEvaluation(value) {
    if (!value || !Number.isFinite(value.value) || Math.abs(value.value) > 1000000 || !['cp', 'mate'].includes(value.type)) return null;
    return {
      value: value.value, type: value.type, depth: Number.isInteger(value.depth) ? value.depth : 0,
      done: value.done === true,
      bestMove: typeof value.bestMove === 'string' && /^[a-i][0-9][a-i][0-9]$/.test(value.bestMove) ? value.bestMove : null,
      pv: Array.isArray(value.pv) ? value.pv.filter(m => typeof m === 'string' && /^[a-i][0-9][a-i][0-9]$/.test(m)).slice(0, 8) : []
    };
  }

  function createStudyEntry(session, index, manual = false, now = Date.now()) {
    const move = session.history[index];
    if (!move) return null;
    const before = cleanEvaluation(session.evaluations[index]);
    const after = cleanEvaluation(session.evaluations[index + 1]);
    const assessment = moveAssessment(move, before, after);
    if (!manual && (move.source !== 'human' || !assessment.collect)) return null;
    const moves = session.history.slice(0, index).map(m => m.uci);
    return {
      id: JSON.stringify([session.rootFen, moves, move.uci]), rootFen: session.rootFen, moves,
      move: move.uci, name: move.name, before, after, loss: assessment.loss,
      reason: assessment.reason || null,
      manual, createdAt: now, attempts: 0, streak: 0, mastered: false, lastPracticedAt: null
    };
  }

  function validateStudyEntry(entry) {
    if (!entry || !Array.isArray(entry.moves) || entry.moves.length > 599) throw new Error('错题记录不正确');
    const game = new XiangqiRules(entry.rootFen);
    for (const move of entry.moves) game.play(move);
    const actual = game.play(entry.move);
    return {
      id: JSON.stringify([entry.rootFen, entry.moves, entry.move]), rootFen: entry.rootFen, moves: [...entry.moves],
      move: actual.uci, name: actual.name, before: cleanEvaluation(entry.before), after: cleanEvaluation(entry.after),
      loss: Number.isFinite(entry.loss) && entry.loss >= 0 ? entry.loss : null,
      reason: ['missed-mate', 'blundered-mate'].includes(entry.reason) ? entry.reason : null,
      manual: entry.manual === true, createdAt: Number.isFinite(entry.createdAt) ? entry.createdAt : Date.now(),
      attempts: Number.isSafeInteger(entry.attempts) && entry.attempts >= 0 ? entry.attempts : 0,
      streak: Number.isSafeInteger(entry.streak) && entry.streak >= 0 ? entry.streak : 0,
      mastered: entry.mastered === true,
      lastPracticedAt: Number.isFinite(entry.lastPracticedAt) ? entry.lastPracticedAt : null
    };
  }

  function addStudyEntry(entries, entry) {
    const previous = entries.find(item => item.id === entry.id);
    if (previous) return entries.map(item => item.id === entry.id && entry.manual ? { ...item, manual: true } : item);
    return [entry, ...entries].slice(0, 100);
  }

  function shouldTriggerBlunderBrake(move, before, after) {
    if (!move || move.source !== 'human') return { trigger: false };
    const assessment = moveAssessment(move, before, after);
    if (assessment.reason === 'blundered-mate') {
      return {
        trigger: true,
        label: assessment.label,
        loss: null,
        reason: assessment.reason,
        message: `刚才的 ${move.name} 会让对方走出杀棋！趁 AI 还没反击，先退回这一步重新防守吧。`
      };
    }
    if (assessment.reason === 'missed-mate') {
      return {
        trigger: true,
        label: assessment.label,
        loss: null,
        reason: assessment.reason,
        message: `刚才的 ${move.name} 错失了己方必杀良机！要不要退回这一步把杀招算出来？`
      };
    }
    if (assessment.loss !== null && assessment.loss >= 180) {
      return {
        trigger: true,
        label: assessment.label,
        loss: assessment.loss,
        reason: 'large-loss',
        message: `刚才的 ${move.name} 损失较大（约 ${(assessment.loss / 100).toFixed(2)} 分）。趁 AI 还没出手，要不要退回再想一手？`
      };
    }
    return { trigger: false };
  }

  function detectWeakPhase(history, evaluations, humanSide = 'w') {
    const counts = { opening: 0, middlegame: 0, endgame: 0 };
    const labels = { opening: '开局阶段（前8回合）', middlegame: '中盘搏杀（9-22回合）', endgame: '残局收官（23回合后）' };
    for (let i = 0; i < (history?.length || 0); i++) {
      const move = history[i];
      if (!move || (isRed(move.piece) ? 'w' : 'b') !== humanSide) continue;
      const assessment = moveAssessment(move, evaluations?.[i], evaluations?.[i + 1]);
      if (assessment.kind !== 'mistake' && assessment.kind !== 'inaccuracy') continue;
      const weight = assessment.kind === 'mistake' ? 2 : 1;
      if (i < 16) counts.opening += weight;
      else if (i < 44) counts.middlegame += weight;
      else counts.endgame += weight;
    }
    const ranked = Object.entries(counts).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
    const weakest = ranked[0]?.[0] || null;
    return { weakest, label: weakest ? labels[weakest] : '暂未发现明显短板', counts };
  }

  function buildTrainingPlan({
    mistakes = [],
    drillProgress = {},
    endgameProgress = {},
    gameRecords = [],
    aiStrength = 'casual',
    dailyActivity = null,
    totalDrills = 19,
    totalEndgames = 10,
    today = new Date().toISOString().slice(0, 10)
  } = {}) {
    const act = dailyActivity && dailyActivity.date === today
      ? dailyActivity
      : { date: today, mistakesPracticed: 0, drillsSolved: 0, endgamesSolved: 0, gamesPlayed: 0 };

    const unmastered = mistakes.filter(m => !m.mastered).length;
    const drillsSolvedTotal = Object.values(drillProgress).filter(v => v?.solved).length;
    const endgamesSolvedTotal = Object.values(endgameProgress).filter(v => v?.solved).length;

    const tasks = [
      {
        id: 'mistakes',
        title: unmastered ? `复习 2 道待攻克错题（当前剩余 ${unmastered} 道）` : '错题本已清空，继续保持！',
        done: unmastered === 0 || act.mistakesPracticed >= Math.min(2, unmastered),
        progressText: unmastered === 0 ? '已完成' : `${Math.min(act.mistakesPracticed, Math.min(2, unmastered))} / ${Math.min(2, unmastered)}`,
        action: 'mistakes'
      },
      {
        id: 'special',
        title: '完成 1 道杀法/战术题或 1 局实用残局',
        done: (act.drillsSolved + act.endgamesSolved) >= 1,
        progressText: `${Math.min(1, act.drillsSolved + act.endgamesSolved)} / 1`,
        action: drillsSolvedTotal < totalDrills ? 'drill' : 'endgame'
      },
      {
        id: 'sparring',
        title: '完成 1 局梯度 AI 陪练并全盘复盘',
        done: act.gamesPlayed >= 1,
        progressText: `${Math.min(1, act.gamesPlayed)} / 1`,
        action: 'sparring'
      }
    ];

    const recent = [...gameRecords].slice(0, 10);
    const accList = recent.map(g => g.accuracy).filter(v => Number.isFinite(v));
    const avgAccuracy = accList.length ? Math.round(accList.reduce((a, b) => a + b, 0) / accList.length) : null;
    const wins = recent.filter(g => g.result === 'win').length;
    const losses = recent.filter(g => g.result === 'loss').length;
    const draws = recent.filter(g => g.result === 'draw').length;

    const phaseCounts = { opening: 0, middlegame: 0, endgame: 0 };
    for (const g of recent) {
      if (g.weakPhase && phaseCounts[g.weakPhase] !== undefined) phaseCounts[g.weakPhase]++;
    }
    const phaseLabels = { opening: '开局阶段（建议多看8大开局与变招）', middlegame: '中盘战术（建议多刷中盘得子题）', endgame: '残局收官（建议重点练实用残局）' };
    const topPhase = Object.entries(phaseCounts).filter(([, c]) => c > 0).sort((a, b) => b[1] - a[1])[0]?.[0] || null;

    const tiers = ['novice', 'casual', 'advanced', 'master'];
    const tierIndex = Math.max(0, tiers.indexOf(aiStrength));
    const atTier = recent.filter(g => g.aiStrength === aiStrength).slice(0, 3);
    const tierAccs = atTier.map(g => g.accuracy).filter(v => Number.isFinite(v));
    const tierAvgAcc = tierAccs.length ? tierAccs.reduce((a, b) => a + b, 0) / tierAccs.length : null;
    const tierWins = atTier.filter(g => g.result === 'win').length;
    const tierLosses = atTier.filter(g => g.result === 'loss').length;

    let strengthAdvice = { type: 'keep', nextStrength: aiStrength, message: '保持当前陪练棋力稳步积累，每局结束后记得点“全盘复盘”。' };
    if (tierIndex < tiers.length - 1 && (tierWins >= 2 || (atTier.length >= 2 && tierAvgAcc !== null && tierAvgAcc >= 80))) {
      const next = tiers[tierIndex + 1];
      strengthAdvice = {
        type: 'upgrade',
        nextStrength: next,
        message: `近期在「${SPARRING_STRENGTHS[aiStrength].label.split(' · ')[0]}」表现稳健，建议升档到「${SPARRING_STRENGTHS[next].label.split(' · ')[0]}」加速涨棋！`
      };
    } else if (tierIndex > 0 && tierLosses >= 2 && tierAvgAcc !== null && tierAvgAcc < 55) {
      const prev = tiers[tierIndex - 1];
      strengthAdvice = {
        type: 'stepdown',
        nextStrength: prev,
        message: `近期对局压力较大，建议先切回「${SPARRING_STRENGTHS[prev].label.split(' · ')[0]}」或开启“AI 让左马”巩固中残局信心。`
      };
    }

    return {
      tasks,
      completedTasks: tasks.filter(t => t.done).length,
      totalTasks: tasks.length,
      summary: {
        unmasteredMistakes: unmastered,
        drillsSolved: drillsSolvedTotal,
        totalDrills,
        endgamesSolved: endgamesSolvedTotal,
        totalEndgames,
        recentGamesCount: recent.length,
        avgAccuracy,
        wins,
        losses,
        draws,
        weakPhase: topPhase,
        weakPhaseAdvice: topPhase ? phaseLabels[topPhase] : '暂无足够对局样本，完成 2 局全盘复盘后自动诊断弱点。'
      },
      strengthAdvice
    };
  }

  const TIME_CONTROLS = {
    none: { id: 'none', label: '不限时 · 慢棋精思', baseSec: 0, incSec: 0 },
    '600+5': { id: '600+5', label: '慢棋 · 10分钟 + 5秒', baseSec: 600, incSec: 5 },
    '300+3': { id: '300+3', label: '快棋 · 5分钟 + 3秒', baseSec: 300, incSec: 3 },
    '180+2': { id: '180+2', label: '超快 · 3分钟 + 2秒', baseSec: 180, incSec: 2 }
  };

  function detectPositionMotifs(fen, uci) {
    const game = new XiangqiRules(fen);
    const moverSide = game.turn;
    const move = game.play(uci);
    const moverRed = moverSide === 'w';
    const [toR, toC] = move.to;
    const movedType = move.piece.toUpperCase();
    const motifs = [];
    const add = (tag, detail, tone = 'info') => {
      if (!motifs.some(m => m.tag === tag)) motifs.push({ tag, detail, tone });
    };

    const oppKingChar = moverRed ? 'k' : 'K';
    let oppKing = null;
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 9; c++) {
        if (game.board[r][c] === oppKingChar) oppKing = [r, c];
      }
    }

    const givingCheck = game.isKingExposed(oppKingChar);

    // Inspect squares attacked by the moved piece from its new square.
    const nextMovesFromTo = game.getValidMoves(toR, toC);
    const attackedMajorEnemy = [];
    for (const [nr, nc] of nextMovesFromTo) {
      const target = game.board[nr][nc];
      if (target && isRed(target) !== moverRed && 'RNC'.includes(target.toUpperCase())) {
        // Check if target is defended by any enemy piece.
        const probe = new XiangqiRules(game.toFEN());
        probe.board[nr][nc] = moverRed ? 'P' : 'p'; // pretend mover stands there to see if opponent can recapture
        const defended = probe.isUnderAttack(nr, nc, probe.board[nr][nc]);
        attackedMajorEnemy.push({ piece: target, r: nr, c: nc, defended });
      }
    }

    if (givingCheck && attackedMajorEnemy.some(t => !t.defended)) {
      add('将军抽子', '将军的同时瞄准对方无根大子，具备抽吃威力。', 'good');
    } else if (attackedMajorEnemy.length >= 2) {
      add('一子双攻', '一步棋同时威胁对方两枚大子（捉双）。', 'good');
    } else if (attackedMajorEnemy.some(t => !t.defended)) {
      const t = attackedMajorEnemy.find(x => !x.defended);
      add('捉无根大子', `直接威胁对方无根保护的${rules.PIECE_CHARS[t.piece]}。`, 'good');
    }

    // Hollow cannon (空头炮): mover's cannon on same file/rank as oppKing with 0 pieces in between.
    if (oppKing && movedType === 'C') {
      if (toC === oppKing[1]) {
        const minR = Math.min(toR, oppKing[0]), maxR = Math.max(toR, oppKing[0]);
        let between = 0;
        for (let r = minR + 1; r < maxR; r++) if (game.board[r][toC]) between++;
        if (between === 0) add('空头炮势', '炮直对敌将且中间无子，极具中路绝杀威慑。', 'good');
      }
    }

    // Classic horse tactical squares (卧槽马 / 挂角马 / 钓鱼马).
    if (movedType === 'N') {
      const crouchRow = moverRed ? 1 : 8;
      const hookRow = moverRed ? 2 : 7;
      if (toR === crouchRow && (toC === 2 || toC === 6)) add('卧槽马', '红/黑马占据卧槽要害，兼具将军与抽子威胁。', 'good');
      else if (toR === hookRow && (toC === 3 || toC === 5)) add('挂角马', '马占九宫角位，封锁将门并配合车炮攻杀。', 'good');
      else if (toR === hookRow && (toC === 2 || toC === 6)) add('钓鱼马', '占据钓鱼马要点，严密封锁对方将帅出路。', 'good');
    }

    // Rook river control / cross-river pressure.
    if (movedType === 'R') {
      if (moverRed ? toR === 3 : toR === 6) add('过河车压制', '车深入对方兵卒林线，直接压迫马路与中腹。', 'info');
      else if (moverRed ? toR === 5 : toR === 4) add('巡河车控局', '车占河口要道，攻守兼备且便于横向调动。', 'info');
    }

    // Pin detection: check if an enemy piece between moved R/C and oppKing is now pinned.
    if (oppKing && (movedType === 'R' || movedType === 'C') && (toR === oppKing[0] || toC === oppKing[1])) {
      const betweenCoords = [];
      if (toR === oppKing[0]) {
        const minC = Math.min(toC, oppKing[1]), maxC = Math.max(toC, oppKing[1]);
        for (let c = minC + 1; c < maxC; c++) if (game.board[toR][c]) betweenCoords.push([toR, c]);
      } else {
        const minR = Math.min(toR, oppKing[0]), maxR = Math.max(toR, oppKing[0]);
        for (let r = minR + 1; r < maxR; r++) if (game.board[r][toC]) betweenCoords.push([r, toC]);
      }
      if (movedType === 'R' && betweenCoords.length === 1) {
        const [br, bc] = betweenCoords[0];
        const bp = game.board[br][bc];
        if (bp && isRed(bp) !== moverRed) add('直线牵制', `车将对方${rules.PIECE_CHARS[bp]}钉死在将帅线路上，使其无法轻动。`, 'good');
      } else if (movedType === 'C' && betweenCoords.length === 2) {
        const enemyBetween = betweenCoords.map(([br, bc]) => game.board[br][bc]).filter(p => p && isRed(p) !== moverRed);
        if (enemyBetween.length) add('炮线牵制', '隔子形成炮线牵制，对方中间子力移动会暴露将门。', 'good');
      }
    }

    // Capture trade vs hanging own piece.
    const opponentCapturers = game.legalMoves().filter(m => {
      const [, , r, c] = coordinates(m);
      return r === toR && c === toC;
    });
    if (move.captured && 'RNC'.includes(move.captured.toUpperCase()) && opponentCapturers.length) {
      add('兑子交换', `与对方围绕${rules.PIECE_CHARS[move.captured]}展开交换，注意后续子力结构。`, 'info');
    } else if (!move.captured && 'RNC'.includes(movedType) && opponentCapturers.length) {
      // Check if moved piece is undefended
      const checkDef = new XiangqiRules(game.toFEN());
      checkDef.board[toR][toC] = moverRed ? 'p' : 'P';
      const myDefended = checkDef.isUnderAttack(toR, toC, checkDef.board[toR][toC]);
      if (!myDefended) add('无根涉险', `刚走的${rules.PIECE_CHARS[move.piece]}缺乏保护且在对方射程内，警惕白丢大子！`, 'warn');
    }

    return motifs.slice(0, 4);
  }

  function computeSkillProfile({
    gameRecords = [],
    mistakes = [],
    drillProgress = {},
    endgameProgress = {},
    courseProgress = {},
    totalCourses = 8,
    totalDrills = 19,
    totalEndgames = 10
  } = {}) {
    const clamp = v => Math.max(10, Math.min(100, Math.round(v)));
    const recent = [...gameRecords].slice(0, 15);
    const accList = recent.map(g => g.accuracy).filter(v => Number.isFinite(v));
    const avgAcc = accList.length ? accList.reduce((a, b) => a + b, 0) / accList.length : 60;

    const coursesDone = Object.values(courseProgress).filter(v => (v?.completions || 0) > 0).length;
    const drillsDone = Object.values(drillProgress).filter(v => v?.solved).length;
    const endgamesDone = Object.values(endgameProgress).filter(v => v?.solved).length;
    const masteredMistakes = mistakes.filter(m => m.mastered).length;
    const mistakeMasteryRate = mistakes.length ? masteredMistakes / mistakes.length : 0.7;

    const phasePenalties = { opening: 0, middlegame: 0, endgame: 0 };
    for (const g of recent) {
      if (g.weakPhase && phasePenalties[g.weakPhase] !== undefined) phasePenalties[g.weakPhase]++;
    }

    const tierBonus = { novice: 0, casual: 15, advanced: 30, master: 45 };
    let combatRaw = 35;
    if (recent.length) {
      const pts = recent.reduce((sum, g) => sum + (g.result === 'win' ? 1 : g.result === 'draw' ? 0.5 : 0.15) * (55 + (tierBonus[g.aiStrength] || 0)), 0);
      combatRaw = pts / recent.length;
    }

    const axes = [
      { key: 'opening', label: '开局布局', score: clamp(32 + (coursesDone / Math.max(1, totalCourses)) * 56 - phasePenalties.opening * 5) },
      { key: 'tactics', label: '中盘战术', score: clamp(28 + (drillsDone / Math.max(1, totalDrills)) * 62 - phasePenalties.middlegame * 5) },
      { key: 'endgame', label: '残局收官', score: clamp(26 + (endgamesDone / Math.max(1, totalEndgames)) * 64 - phasePenalties.endgame * 5) },
      { key: 'accuracy', label: '计算精准', score: clamp(avgAcc) },
      { key: 'defense', label: '防守稳健', score: clamp(35 + mistakeMasteryRate * 35 + (avgAcc - 50) * 0.5) },
      { key: 'combat', label: '实战战力', score: clamp(combatRaw) }
    ];

    const composite = axes.reduce((s, a) => s + a.score, 0) / axes.length;
    const elo = Math.round(1050 + composite * 10.5);
    const ranks = [
      [1150, '新手入门'],
      [1260, '业余 1 级'],
      [1360, '业余 2 级'],
      [1460, '业余 3 级'],
      [1560, '业余 4 级'],
      [1660, '业余 5 级'],
      [1760, '业余 6 级'],
      [1860, '业余 7 级'],
      [1960, '业余初段'],
      [9999, '业余二段+']
    ];
    const rank = ranks.find(([cap]) => elo < cap)?.[1] || '业余初段';
    return { elo, rank, composite: Math.round(composite), axes };
  }

  const api = {
    SPARRING_STRENGTHS,
    TIME_CONTROLS,
    moveFacts,
    moveAssessment,
    evaluateMistakeAttempt,
    pickSparringMove,
    summarizeGameReview,
    shouldTriggerBlunderBrake,
    detectWeakPhase,
    detectPositionMotifs,
    buildTrainingPlan,
    computeSkillProfile,
    cleanEvaluation,
    createStudyEntry,
    validateStudyEntry,
    addStudyEntry
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else Object.assign(root, api);
})(globalThis);
