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

  const api = {
    SPARRING_STRENGTHS,
    moveFacts,
    moveAssessment,
    evaluateMistakeAttempt,
    pickSparringMove,
    summarizeGameReview,
    cleanEvaluation,
    createStudyEntry,
    validateStudyEntry,
    addStudyEntry
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else Object.assign(root, api);
})(globalThis);
