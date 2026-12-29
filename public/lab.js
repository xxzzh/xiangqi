// v1.6.0 Internal Benchmark Lab: Exhaustive Variation Tree Explorer, AI Arena Tracker,
// Screenshot/Photo Board Classifier, Physical Camera Move Differential Detector & Voice TTS.
(function (root) {
  const rules = typeof module !== 'undefined' && module.exports ? require('./rules') : root;
  const treeMod = typeof module !== 'undefined' && module.exports ? require('./tree') : root;
  const { XiangqiRules, START_FEN, redScore, boardToFEN, validateCustomPosition, PIECE_CHARS, isRed } = rules;
  const { GameTree } = treeMod;

  const MAX_PIECE_COUNTS = { K: 1, A: 2, B: 2, N: 2, R: 2, C: 2, P: 5, k: 1, a: 2, b: 2, n: 2, r: 2, c: 2, p: 5 };
  const RED_ADVISOR_SQ = new Set(['9,3', '9,5', '8,4', '7,3', '7,5']);
  const BLACK_ADVISOR_SQ = new Set(['0,3', '0,5', '1,4', '2,3', '2,5']);
  const RED_BISHOP_SQ = new Set(['9,2', '9,6', '7,0', '7,4', '7,8', '5,2', '5,6']);
  const BLACK_BISHOP_SQ = new Set(['0,2', '0,6', '2,0', '2,4', '2,8', '4,2', '4,6']);

  // ===== 1. Exhaustive Variation Tree Explorer =====
  function formatEvalNote(line, turn) {
    if (!line) return '';
    const v = redScore(line, turn);
    const scoreStr = line.scoreType === 'mate'
      ? (v > 0 ? `红杀${Math.abs(v)}` : `黑杀${Math.abs(v)}`)
      : `红${v >= 0 ? '+' : ''}${(v / 100).toFixed(2)}`;
    return `[${scoreStr} d${line.depth || 0}]`;
  }

  function selectExploreCandidates(lines, turn, { width = 3, maxDropCp = 0 } = {}) {
    if (!Array.isArray(lines) || !lines.length) return [];
    const sorted = [...lines].sort((a, b) => (a.multipv || 1) - (b.multipv || 1));
    const top = sorted[0];
    const toMoverCp = l => {
      if (l.scoreType === 'mate') return l.score > 0 ? 10000 - l.score : -10000 - l.score;
      return l.score;
    };
    const bestCp = toMoverCp(top);
    const chosen = [];
    const seen = new Set();
    for (const line of sorted) {
      const uci = line.pv?.[0];
      if (!uci || seen.has(uci)) continue;
      if (chosen.length > 0 && maxDropCp > 0) {
        const drop = bestCp - toMoverCp(line);
        if (drop > maxDropCp) continue;
      }
      seen.add(uci);
      chosen.push({
        uci,
        redValue: redScore(line, turn),
        scoreType: line.scoreType,
        depth: line.depth || 0,
        note: formatEvalNote(line, turn)
      });
      if (chosen.length >= Math.max(1, Math.min(5, width))) break;
    }
    return chosen;
  }

  function createExploreSession({ rootFen = START_FEN, title = '变招穷尽测评树', width = 2, depth = 3, maxDropCp = 180, ms = 300, maxNodes = 60 } = {}) {
    const cleanWidth = Math.max(1, Math.min(5, Number(width) || 2));
    const cleanDepth = Math.max(1, Math.min(6, Number(depth) || 3));
    const cleanDrop = Math.max(0, Math.min(1000, Number(maxDropCp) || 0));
    const cleanMs = [300, 500, 1500].includes(Number(ms)) ? Number(ms) : 300;
    const cleanMax = Math.max(5, Math.min(120, Number(maxNodes) || 60));
    const tree = new GameTree(rootFen, title);
    return {
      tree,
      width: cleanWidth,
      depth: cleanDepth,
      maxDropCp: cleanDrop,
      ms: cleanMs,
      maxNodes: cleanMax,
      queue: [{ nodeId: tree.rootId, depth: 0 }],
      analyzedPositions: 0,
      startedAt: Date.now(),
      finishedAt: null,
      stopped: false,
      requestId: null
    };
  }

  function buildExploreReport(session) {
    const tree = session.tree;
    const leaves = Object.values(tree.nodes).filter(n => n.id !== tree.rootId && n.children.length === 0);
    const leafSummaries = leaves.map(leaf => {
      const path = tree.getPath(leaf.id).slice(1);
      return {
        nodeId: leaf.id,
        fen: leaf.fen,
        lastMove: leaf.uci,
        line: path.map(n => n.name).join(' → '),
        ucis: path.map(n => n.uci),
        comment: leaf.comment || ''
      };
    });
    return {
      title: tree.title,
      rootFen: tree.rootFen,
      config: { width: session.width, depth: session.depth, maxDropCp: session.maxDropCp, ms: session.ms },
      stats: {
        analyzedPositions: session.analyzedPositions,
        totalNodes: tree.countNodes(),
        totalBranches: tree.countBranches(),
        leafCount: leaves.length,
        durationMs: (session.finishedAt || Date.now()) - session.startedAt
      },
      leaves: leafSummaries,
      pgn: tree.toPGN()
    };
  }

  // ===== 2. AI vs AI Arena Match Tracker =====
  function createArenaState({ redStrength = 'advanced', blackStrength = 'casual', totalGames = 3, paceMs = 450, fromCurrent = false, rootFen = START_FEN, initialMoves = [] } = {}) {
    return {
      redStrength,
      blackStrength,
      totalGames: Math.max(1, Math.min(10, Number(totalGames) || 1)),
      paceMs: Math.max(200, Math.min(2000, Number(paceMs) || 450)),
      fromCurrent: Boolean(fromCurrent),
      baseFen: rootFen,
      baseMoves: [...initialMoves],
      currentGame: 1,
      paused: false,
      over: false,
      games: []
    };
  }

  function recordArenaGame(arena, { result, plies, reason }) {
    if (!arena) return null;
    const entry = {
      index: arena.games.length + 1,
      result: ['red', 'black', 'draw'].includes(result) ? result : 'draw',
      plies: Math.max(0, Number(plies) || 0),
      reason: String(reason || '')
    };
    arena.games.push(entry);
    return summarizeArena(arena);
  }

  function summarizeArena(arena) {
    const games = arena?.games || [];
    const redWins = games.filter(g => g.result === 'red').length;
    const blackWins = games.filter(g => g.result === 'black').length;
    const draws = games.filter(g => g.result === 'draw').length;
    const avgPlies = games.length ? Math.round(games.reduce((s, g) => s + g.plies, 0) / games.length) : 0;
    return { completed: games.length, total: arena?.totalGames || 0, redWins, blackWins, draws, avgPlies };
  }

  // ===== 3. Screenshot / Photo Grid Bounds & Piece Classification =====
  function detectGridBounds(luma, width, height) {
    if (!luma || width < 30 || height < 30) {
      return { x0: Math.round(width * 0.08), y0: Math.round(height * 0.08), x1: Math.round(width * 0.92), y1: Math.round(height * 0.92) };
    }
    const rowEnergy = new Float64Array(height);
    const colEnergy = new Float64Array(width);
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = y * width + x;
        const gx = Math.abs(luma[idx + 1] - luma[idx - 1]);
        const gy = Math.abs(luma[idx + width] - luma[idx - width]);
        rowEnergy[y] += gy;
        colEnergy[x] += gx;
      }
    }
    const findEdge = (arr, len, fromStart) => {
      let maxVal = 0;
      for (let i = 2; i < len - 2; i++) if (arr[i] > maxVal) maxVal = arr[i];
      if (maxVal <= 0) return fromStart ? Math.round(len * 0.08) : Math.round(len * 0.92);
      const thresh = maxVal * 0.35;
      const limit = Math.floor(len * 0.35);
      if (fromStart) {
        for (let i = 2; i < limit; i++) if (arr[i] >= thresh) return i;
        return Math.round(len * 0.08);
      }
      for (let i = len - 3; i > len - limit; i--) if (arr[i] >= thresh) return i;
      return Math.round(len * 0.92);
    };
    const x0 = findEdge(colEnergy, width, true);
    const x1 = findEdge(colEnergy, width, false);
    const y0 = findEdge(rowEnergy, height, true);
    const y1 = findEdge(rowEnergy, height, false);
    if (x1 - x0 < width * 0.35 || y1 - y0 < height * 0.35) {
      return { x0: Math.round(width * 0.08), y0: Math.round(height * 0.08), x1: Math.round(width * 0.92), y1: Math.round(height * 0.92) };
    }
    return { x0, y0, x1, y1 };
  }

  function legalPieceTypesForSquare(row, col, red) {
    const key = `${row},${col}`;
    const types = ['R', 'N', 'C'];
    if (red) {
      if (row >= 7 && row <= 9 && col >= 3 && col <= 5) types.push('K');
      if (RED_ADVISOR_SQ.has(key)) types.push('A');
      if (RED_BISHOP_SQ.has(key)) types.push('B');
      if (row <= 4 || ((row === 5 || row === 6) && col % 2 === 0)) types.push('P');
    } else {
      if (row >= 0 && row <= 2 && col >= 3 && col <= 5) types.push('k');
      if (BLACK_ADVISOR_SQ.has(key)) types.push('a');
      if (BLACK_BISHOP_SQ.has(key)) types.push('b');
      if (row >= 5 || ((row === 3 || row === 4) && col % 2 === 0)) types.push('p');
    }
    return red ? types : types.map(t => t.toLowerCase());
  }

  // Prior table for typical standard/midgame Xiangqi piece positions when template scores tie.
  function squarePrior(row, col, piece) {
    const upper = piece.toUpperCase();
    const red = isRed(piece);
    if (upper === 'K') return (red ? row === 9 : row === 0) && col === 4 ? 0.65 : 0.45;
    if (upper === 'A') return (red ? RED_ADVISOR_SQ : BLACK_ADVISOR_SQ).has(`${row},${col}`) ? 0.48 : -1;
    if (upper === 'B') return (red ? RED_BISHOP_SQ : BLACK_BISHOP_SQ).has(`${row},${col}`) ? 0.46 : -1;
    if (upper === 'P') {
      if (red && row === 6 && col % 2 === 0) return 0.42;
      if (!red && row === 3 && col % 2 === 0) return 0.42;
      return 0.2;
    }
    if (upper === 'C' && ((red && row === 7 && (col === 1 || col === 7)) || (!red && row === 2 && (col === 1 || col === 7)))) return 0.44;
    if (upper === 'N' && ((red && row === 9 && (col === 1 || col === 7)) || (!red && row === 0 && (col === 1 || col === 7)))) return 0.44;
    if (upper === 'R' && ((red && row === 9 && (col === 0 || col === 8)) || (!red && row === 0 && (col === 0 || col === 8)))) return 0.44;
    return 0.15;
  }

  function classifyBoardCells(samples, turn = 'w') {
    const board = Array.from({ length: 10 }, () => Array(9).fill(null));
    const counts = {};
    const lowConfidence = [];
    const occupied = (samples || [])
      .filter(s => s && Number.isFinite(s.occupiedScore) && s.occupiedScore >= (s.threshold ?? 0.36))
      .sort((a, b) => b.occupiedScore - a.occupiedScore)
      .slice(0, 32);

    // Ensure palace kings are assigned first when candidates exist in each palace.
    const ordered = [...occupied].sort((a, b) => {
      const aPal = ((a.row <= 2 || a.row >= 7) && a.col >= 3 && a.col <= 5) ? 1 : 0;
      const bPal = ((b.row <= 2 || b.row >= 7) && b.col >= 3 && b.col <= 5) ? 1 : 0;
      return bPal - aPal || b.occupiedScore - a.occupiedScore;
    });

    for (const cell of ordered) {
      const red = cell.redness >= (cell.redThreshold ?? 18);
      const candidates = legalPieceTypesForSquare(cell.row, cell.col, red)
        .filter(p => (counts[p] || 0) < MAX_PIECE_COUNTS[p]);
      if (!candidates.length) continue;

      let bestPiece = candidates[0];
      let bestScore = -Infinity;
      let secondScore = -Infinity;

      for (const p of candidates) {
        const tmpl = cell.templateScores?.[p] ?? cell.templateScores?.[p.toUpperCase()] ?? 0;
        const score = tmpl * 0.72 + squarePrior(cell.row, cell.col, p) * 0.28;
        if (score > bestScore) {
          secondScore = bestScore;
          bestScore = score;
          bestPiece = p;
        } else if (score > secondScore) {
          secondScore = score;
        }
      }

      board[cell.row][cell.col] = bestPiece;
      counts[bestPiece] = (counts[bestPiece] || 0) + 1;
      if (bestScore - secondScore < 0.08 || cell.occupiedScore < 0.5) {
        lowConfidence.push({ row: cell.row, col: cell.col, piece: bestPiece });
      }
    }

    // Guarantee both kings exist on default palace squares if missed by lighting/crop so user gets an editable starting FEN.
    if (!counts.K) {
      board[9][4] = 'K';
      lowConfidence.push({ row: 9, col: 4, piece: 'K', inferred: true });
    }
    if (!counts.k) {
      board[0][4] = 'k';
      lowConfidence.push({ row: 0, col: 4, piece: 'k', inferred: true });
    }

    const fen = boardToFEN(board, turn === 'b' ? 'b' : 'w');
    const validation = validateCustomPosition(fen);
    return { board, fen, pieceCount: occupied.length, lowConfidence, validation };
  }

  // ===== 4. Physical Camera Board Differential Move Detector =====
  function cellVisualDelta(a, b) {
    if (!a || !b) return 0;
    const dr = Math.abs((a.r || 0) - (b.r || 0));
    const dg = Math.abs((a.g || 0) - (b.g || 0));
    const db = Math.abs((a.b || 0) - (b.b || 0));
    const de = Math.abs((a.edge || 0) - (b.edge || 0));
    return (dr + dg + db) / 3 + de * 0.65;
  }

  function detectPhysicalMove(prevCells, nextCells, fen, { minCellDelta = 14, minMargin = 1.2 } = {}) {
    if (!Array.isArray(prevCells) || !Array.isArray(nextCells) || prevCells.length < 90 || nextCells.length < 90) {
      return { ok: false, reason: '样本点数不足 90 个交叉点' };
    }
    const deltas = Array.from({ length: 10 }, () => Array(9).fill(0));
    let totalDelta = 0;
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 9; c++) {
        const idx = r * 9 + c;
        const d = cellVisualDelta(prevCells[idx], nextCells[idx]);
        deltas[r][c] = d;
        totalDelta += d;
      }
    }

    const game = new XiangqiRules(fen);
    const legal = game.legalMoves();
    if (!legal.length) return { ok: false, reason: '当前局面无合法着法' };

    let best = null;
    let secondScore = 0;

    for (const uci of legal) {
      const fc = uci.charCodeAt(0) - 97, fr = 9 - Number(uci[1]);
      const tc = uci.charCodeAt(2) - 97, tr = 9 - Number(uci[3]);
      const dFrom = deltas[fr][fc];
      const dTo = deltas[tr][tc];
      const otherMean = (totalDelta - dFrom - dTo) / 88;
      const score = Math.min(dFrom, dTo) * 0.7 + (dFrom + dTo) * 0.5 - otherMean * 1.4;
      if (!best || score > best.score) {
        if (best) secondScore = Math.max(secondScore, best.score);
        best = { uci, score, dFrom, dTo, otherMean };
      } else if (score > secondScore) {
        secondScore = score;
      }
    }

    if (!best || Math.min(best.dFrom, best.dTo) < minCellDelta) {
      return { ok: false, reason: '未检测到明显的棋子移动变化（请确认走子完毕且手已离开棋盘）' };
    }
    const margin = secondScore > 0 ? best.score / secondScore : 99;
    if (margin < minMargin) {
      return { ok: false, reason: '画面变化不够明确（可能受光线晃动干扰），请重新采样或手动确认' };
    }
    return {
      ok: true,
      uci: best.uci,
      name: game.notation(best.uci),
      confidence: Math.min(0.99, Number((Math.min(best.dFrom, best.dTo) / 45).toFixed(2))),
      margin: Number(margin.toFixed(2)),
      dFrom: Number(best.dFrom.toFixed(1)),
      dTo: Number(best.dTo.toFixed(1))
    };
  }

  // ===== 5. Chinese Voice Move Announcer =====
  function formatMoveSpeech(sideLabel, moveName, isCheck = false) {
    const spaced = String(moveName || '').replace(/([1-9])/g, ' $1 ');
    return `${sideLabel}，${spaced}${isCheck ? '，将军！' : ''}`.replace(/\s+/g, ' ').trim();
  }

  function speakMoveZh(text) {
    try {
      if (typeof window === 'undefined' || !window.speechSynthesis || typeof SpeechSynthesisUtterance === 'undefined') return false;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'zh-CN';
      utter.rate = 1.05;
      window.speechSynthesis.speak(utter);
      return true;
    } catch {
      return false;
    }
  }

  // ===== 6. Mini Xiangqi Board SVG Thumbnail Renderer =====
  function renderMiniBoardSVG(fen, lastMoveUci = null) {
    const g = new XiangqiRules(fen);
    const padX = 14, padY = 14, cell = 19;
    const width = padX * 2 + cell * 8;
    const height = padY * 2 + cell * 9;
    const px = c => padX + c * cell;
    const py = r => padY + r * cell;
    const parts = [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`,
      `<rect x="0" y="0" width="${width}" height="${height}" rx="8" fill="#f4e4c4" stroke="#cbb58b" stroke-width="1.5"/>`,
      `<rect x="${padX - 3}" y="${padY - 3}" width="${cell * 8 + 6}" height="${cell * 9 + 6}" fill="none" stroke="#8a6c45" stroke-width="1.2"/>`
    ];
    for (let r = 0; r < 10; r++) {
      parts.push(`<line x1="${px(0)}" y1="${py(r)}" x2="${px(8)}" y2="${py(r)}" stroke="#9c7e54" stroke-width="0.9"/>`);
    }
    for (let c = 0; c < 9; c++) {
      if (c === 0 || c === 8) {
        parts.push(`<line x1="${px(c)}" y1="${py(0)}" x2="${px(c)}" y2="${py(9)}" stroke="#9c7e54" stroke-width="0.9"/>`);
      } else {
        parts.push(`<line x1="${px(c)}" y1="${py(0)}" x2="${px(c)}" y2="${py(4)}" stroke="#9c7e54" stroke-width="0.9"/>`);
        parts.push(`<line x1="${px(c)}" y1="${py(5)}" x2="${px(c)}" y2="${py(9)}" stroke="#9c7e54" stroke-width="0.9"/>`);
      }
    }
    // Palaces
    parts.push(`<line x1="${px(3)}" y1="${py(0)}" x2="${px(5)}" y2="${py(2)}" stroke="#9c7e54" stroke-width="0.8"/>`);
    parts.push(`<line x1="${px(5)}" y1="${py(0)}" x2="${px(3)}" y2="${py(2)}" stroke="#9c7e54" stroke-width="0.8"/>`);
    parts.push(`<line x1="${px(3)}" y1="${py(7)}" x2="${px(5)}" y2="${py(9)}" stroke="#9c7e54" stroke-width="0.8"/>`);
    parts.push(`<line x1="${px(5)}" y1="${py(7)}" x2="${px(3)}" y2="${py(9)}" stroke="#9c7e54" stroke-width="0.8"/>`);
    // River text
    parts.push(`<text x="${px(2)}" y="${py(4.5) + 3.5}" text-anchor="middle" font-size="8.5" fill="#8b6f47" font-family="SimSun,serif">楚河</text>`);
    parts.push(`<text x="${px(6)}" y="${py(4.5) + 3.5}" text-anchor="middle" font-size="8.5" fill="#8b6f47" font-family="SimSun,serif">汉界</text>`);

    // Last move highlight & arrow
    let fromSq = null, toSq = null;
    if (typeof lastMoveUci === 'string' && /^[a-i][0-9][a-i][0-9]$/.test(lastMoveUci)) {
      const fc = lastMoveUci.charCodeAt(0) - 97, fr = 9 - Number(lastMoveUci[1]);
      const tc = lastMoveUci.charCodeAt(2) - 97, tr = 9 - Number(lastMoveUci[3]);
      fromSq = [fr, fc];
      toSq = [tr, tc];
      parts.push(`<circle cx="${px(fc)}" cy="${py(fr)}" r="4.2" fill="rgba(185,145,83,0.45)" stroke="#b99153" stroke-width="1"/>`);
      parts.push(`<line x1="${px(fc)}" y1="${py(fr)}" x2="${px(tc)}" y2="${py(tr)}" stroke="#b99153" stroke-width="2.2" stroke-linecap="round" opacity="0.82"/>`);
    }

    // Pieces
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 9; c++) {
        const piece = g.board[r][c];
        if (!piece) continue;
        const red = isRed(piece);
        const isDest = toSq && toSq[0] === r && toSq[1] === c;
        const cx = px(c), cy = py(r);
        parts.push(`<circle cx="${cx}" cy="${cy}" r="8.2" fill="#fdf8ea" stroke="${isDest ? '#d48a1f' : red ? '#ae4a3c' : '#2c423d'}" stroke-width="${isDest ? '1.8' : '1.1'}"/>`);
        parts.push(`<text x="${cx}" y="${cy + 3.4}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${red ? '#b13a2d' : '#1f332f'}" font-family="SimSun,Noto Serif SC,serif">${PIECE_CHARS[piece] || piece}</text>`);
      }
    }
    parts.push('</svg>');
    return parts.join('');
  }

  const api = {
    formatEvalNote,
    selectExploreCandidates,
    createExploreSession,
    buildExploreReport,
    createArenaState,
    recordArenaGame,
    summarizeArena,
    detectGridBounds,
    legalPieceTypesForSquare,
    classifyBoardCells,
    cellVisualDelta,
    detectPhysicalMove,
    formatMoveSpeech,
    speakMoveZh,
    renderMiniBoardSVG
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else Object.assign(root, api);
})(globalThis);
