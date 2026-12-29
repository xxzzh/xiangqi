// Personal Opening Repertoire with SM-2 Spaced Repetition Scheduler.
(function (root) {
  const rules = typeof module !== 'undefined' && module.exports ? require('./rules') : root;
  const { XiangqiRules, START_FEN } = rules;

  const DAY_MS = 24 * 60 * 60 * 1000;

  function createRepertoireCard({ id, title, side = 'w', fen = START_FEN, moves = [], note = '' }, now = Date.now()) {
    if (!Array.isArray(moves) || !moves.length || moves.length > 60) throw new Error('武器库路线需包含 1 至 60 手有效着法');
    const g = new XiangqiRules(fen);
    const cleanMoves = [];
    for (const uci of moves) {
      cleanMoves.push(g.play(uci).uci);
    }
    return {
      id: id || `rep-${now}-${Math.random().toString(36).slice(2, 6)}`,
      title: String(title || '自定义开局路线').trim().slice(0, 80) || '自定义开局路线',
      side: side === 'b' ? 'b' : 'w',
      fen: new XiangqiRules(fen).toFEN(),
      moves: cleanMoves,
      note: String(note || '').trim().slice(0, 300),
      ease: 2.5,
      intervalDays: 0,
      reps: 0,
      dueAt: now,
      lastReviewedAt: null,
      createdAt: now
    };
  }

  function validateRepertoireCard(card) {
    if (!card || typeof card !== 'object') throw new Error('武器库卡片格式错误');
    const base = createRepertoireCard(card, Number.isFinite(card.createdAt) ? card.createdAt : Date.now());
    return {
      ...base,
      ease: Number.isFinite(card.ease) ? Math.max(1.3, Math.min(3.5, Number(card.ease))) : 2.5,
      intervalDays: Number.isFinite(card.intervalDays) && card.intervalDays >= 0 ? Math.min(3650, Math.round(card.intervalDays)) : 0,
      reps: Number.isSafeInteger(card.reps) && card.reps >= 0 ? Math.min(1000, card.reps) : 0,
      dueAt: Number.isFinite(card.dueAt) ? card.dueAt : base.createdAt,
      lastReviewedAt: Number.isFinite(card.lastReviewedAt) ? card.lastReviewedAt : null
    };
  }

  // Standard SM-2 spaced repetition update. quality: 0..5 (5=perfect, 4=good, 3=with hint, <3=failed)
  function scheduleSM2(card, quality, now = Date.now()) {
    const q = Math.max(0, Math.min(5, Math.round(quality)));
    let ease = Number.isFinite(card.ease) ? card.ease : 2.5;
    let reps = Number.isSafeInteger(card.reps) ? card.reps : 0;
    let intervalDays = Number.isFinite(card.intervalDays) ? card.intervalDays : 0;

    if (q < 3) {
      reps = 0;
      intervalDays = 1;
    } else {
      if (reps === 0) intervalDays = 1;
      else if (reps === 1) intervalDays = 6;
      else intervalDays = Math.max(1, Math.round(intervalDays * ease));
      reps++;
    }

    ease = Math.max(1.3, Number((ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))).toFixed(2)));
    return {
      ...card,
      ease,
      reps,
      intervalDays,
      lastReviewedAt: now,
      dueAt: now + intervalDays * DAY_MS
    };
  }

  function dueRepertoireCards(cards, now = Date.now()) {
    return [...(cards || [])]
      .filter(c => (c.dueAt || 0) <= now)
      .sort((a, b) => (a.dueAt || 0) - (b.dueAt || 0));
  }

  const api = { DAY_MS, createRepertoireCard, validateRepertoireCard, scheduleSM2, dueRepertoireCards };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else Object.assign(root, api);
})(globalThis);
