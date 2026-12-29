// XQF (v1-v18) binary parser & Multi-Variation PGN tree parser -> GameTree.
(function (root) {
  const rules = typeof module !== 'undefined' && module.exports ? require('./rules') : root;
  const treeMod = typeof module !== 'undefined' && module.exports ? require('./tree') : root;
  const { XiangqiRules, START_FEN, toUCI, boardToFEN, isRed } = rules;
  const { GameTree } = treeMod;

  const XQF_PIECES = [
    'R', 'N', 'B', 'A', 'K', 'A', 'B', 'N', 'R', 'C', 'C', 'P', 'P', 'P', 'P', 'P',
    'r', 'n', 'b', 'a', 'k', 'a', 'b', 'n', 'r', 'c', 'c', 'p', 'p', 'p', 'p', 'p'
  ];
  const XQF_COPYRIGHT = '[(C) Copyright Mr. Dong Shiwei.]';

  function decodeChineseBytes(bytes) {
    if (!bytes || !bytes.length) return '';
    let end = bytes.length;
    while (end > 0 && bytes[end - 1] === 0) end--;
    const slice = bytes.subarray ? bytes.subarray(0, end) : Uint8Array.from(bytes.slice(0, end));
    if (!slice.length) return '';
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(slice).replace(/\0/g, '').trim();
    } catch {
      try { return new TextDecoder('gb18030').decode(slice).replace(/\0/g, '').trim(); }
      catch { return new TextDecoder('utf-8').decode(slice).replace(/\0/g, '').trim(); }
    }
  }

  function polyKey(bKey, mult) {
    return ((((((bKey * bKey * 3 + 9) * 3 + 8) * 2 + 1) * 3 + 8) & 0xFFFFFFFF) * mult) & 0xFF;
  }

  function parseXQF(input) {
    const raw = input instanceof Uint8Array ? input : new Uint8Array(input);
    if (raw.length < 1028 || raw[0] !== 0x58 || raw[1] !== 0x51) {
      throw new Error('不是有效的 XQF 棋谱文件（缺少 XQ 文件头）');
    }
    const ver = raw[0x02];
    const keyMask = raw[0x03];
    const keyOrA = raw[0x08], keyOrB = raw[0x09], keyOrC = raw[0x0A], keyOrD = raw[0x0B];
    const headKeysSum = raw[0x0C], headKeyXY = raw[0x0D], headKeyXYf = raw[0x0E], headKeyXYt = raw[0x0F];

    let keyXY = 0, keyXYf = 0, keyXYt = 0, keyRmkSize = 0;
    const f32Keys = new Uint8Array(32);

    if (ver >= 11) {
      keyXY = polyKey(headKeyXY, headKeyXY);
      keyXYf = polyKey(headKeyXYf, keyXY);
      keyXYt = polyKey(headKeyXYt, keyXYf);
      const wKey = (headKeysSum * 256 + headKeyXY) & 0xFFFF;
      keyRmkSize = ((wKey % 32000) + 767) & 0xFFFF;
      const fKeyBytes = [
        (headKeysSum & keyMask) | keyOrA,
        (headKeyXY & keyMask) | keyOrB,
        (headKeyXYf & keyMask) | keyOrC,
        (headKeyXYt & keyMask) | keyOrD
      ];
      for (let i = 0; i < 32; i++) {
        f32Keys[i] = XQF_COPYRIGHT.charCodeAt(i) & fKeyBytes[i % 4];
      }
    }

    // Decrypt data section (offset >= 1024) for v12+
    const data = new Uint8Array(raw.length);
    data.set(raw);
    if (ver >= 12) {
      for (let i = 1024; i < data.length; i++) {
        data[i] = (data[i] - f32Keys[i % 32]) & 0xFF;
      }
    }

    // Parse initial 32-piece board from header 0x10..0x2F
    const qizi = new Uint8Array(32);
    for (let i = 0; i < 32; i++) {
      if (ver >= 12) {
        const idx = (i + keyXY + 1) % 32;
        qizi[idx] = (raw[0x10 + i] - keyXY) & 0xFF;
      } else {
        qizi[i] = (raw[0x10 + i] - keyXY) & 0xFF;
      }
    }

    const codeA = raw[0x40];
    let rootFen = START_FEN;
    const whoPlay = raw[0x32] === 1 ? 'b' : 'w';

    if (codeA >= 2) {
      const board = Array.from({ length: 10 }, () => Array(9).fill(null));
      let hasK = false, hask = false;
      for (let i = 0; i < 32; i++) {
        const pos = qizi[i];
        if (pos >= 90) continue;
        const col = Math.floor(pos / 10);
        const y = pos % 10;
        const row = 9 - y;
        if (row >= 0 && row < 10 && col >= 0 && col < 9) {
          board[row][col] = XQF_PIECES[i];
          if (XQF_PIECES[i] === 'K') hasK = true;
          if (XQF_PIECES[i] === 'k') hask = true;
        }
      }
      if (hasK && hask) rootFen = boardToFEN(board, whoPlay);
    } else if (whoPlay === 'b') {
      rootFen = START_FEN.replace(' w ', ' b ');
    }

    const titleLen = Math.min(63, raw[0x50] || 0);
    const title = decodeChineseBytes(raw.subarray(0x51, 0x51 + titleLen)) || 'XQF 导入棋谱';
    const tree = new GameTree(rootFen, title);

    let offset = 1024;
    const readUint32 = () => {
      if (offset + 4 > data.length) return 0;
      const v = (data[offset] | (data[offset + 1] << 8) | (data[offset + 2] << 16) | (data[offset + 3] << 24)) >>> 0;
      offset += 4;
      return v;
    };

    const readNode = (parentId, isRoot) => {
      if (offset + 4 > data.length) return;
      const rawFrom = data[offset++];
      const rawTo = data[offset++];
      const tag = data[offset++];
      offset++; // reserved / score byte

      let hasChild = false, hasRight = false, hasRemark = false;
      if (ver <= 10) {
        hasChild = (tag & 0xF0) !== 0;
        hasRight = (tag & 0x0F) !== 0;
        hasRemark = true;
      } else {
        hasChild = (tag & 0x80) !== 0;
        hasRight = (tag & 0x40) !== 0;
        hasRemark = (tag & 0x20) !== 0;
      }

      let comment = '';
      if (hasRemark && offset + 4 <= data.length) {
        const rawSize = readUint32();
        const rmkSize = ver <= 10 ? rawSize : ((rawSize - keyRmkSize) >>> 0);
        if (rmkSize > 0 && rmkSize < 65536 && offset + rmkSize <= data.length) {
          comment = decodeChineseBytes(data.subarray(offset, offset + rmkSize));
          offset += rmkSize;
        }
      }

      let thisNodeId = parentId;
      if (isRoot) {
        if (comment) tree.nodes[tree.rootId].comment = comment.slice(0, 500);
      } else {
        const fPos = (rawFrom - 24 - keyXYf) & 0xFF;
        const tPos = (rawTo - 32 - keyXYt) & 0xFF;
        const fc = Math.floor(fPos / 10), fr = 9 - (fPos % 10);
        const tc = Math.floor(tPos / 10), tr = 9 - (tPos % 10);
        if (fr >= 0 && fr < 10 && fc >= 0 && fc < 9 && tr >= 0 && tr < 10 && tc >= 0 && tc < 9) {
          const uci = toUCI(fr, fc, tr, tc);
          try {
            const added = tree.addMove(parentId, uci, comment);
            thisNodeId = added.id;
          } catch {
            // Skip malformed branch move without aborting remaining tree.
          }
        }
      }

      if (hasChild && tree.countNodes() < 2000) readNode(thisNodeId, false);
      if (!isRoot && hasRight && tree.countNodes() < 2000) readNode(parentId, false);
    };

    readNode(tree.rootId, true);
    if (tree.countNodes() === 0) throw new Error('XQF 棋谱中未解析出有效着法');
    return tree;
  }

  // Helper to build a minimal valid XQF v10 buffer (useful for testing & exporting)
  function buildSimpleXQF(title, rootFen, moves, comments = {}) {
    const encoder = new TextEncoder();
    const header = new Uint8Array(1024);
    header[0] = 0x58; header[1] = 0x51; // 'XQ'
    header[2] = 10; // v10 unencrypted
    header[0x32] = rootFen.split(' ')[1] === 'b' ? 1 : 0;
    header[0x40] = 0; // standard opening
    const titleBytes = encoder.encode(title).slice(0, 60);
    header[0x50] = titleBytes.length;
    header.set(titleBytes, 0x51);

    const chunks = [header];
    const pushNode = (fromUci, toUci, hasChild, hasRight, commentText) => {
      const cBytes = commentText ? encoder.encode(commentText) : new Uint8Array(0);
      const buf = new Uint8Array(8 + cBytes.length);
      if (fromUci !== null && toUci !== null) {
        const fc = fromUci.charCodeAt(0) - 97, fy = Number(fromUci[1]);
        const tc = toUci.charCodeAt(0) - 97, ty = Number(toUci[1]);
        buf[0] = fc * 10 + fy + 24;
        buf[1] = tc * 10 + ty + 32;
      }
      buf[2] = (hasChild ? 0xF0 : 0) | (hasRight ? 0x0F : 0);
      buf[3] = 0;
      const len = cBytes.length;
      buf[4] = len & 0xFF; buf[5] = (len >> 8) & 0xFF; buf[6] = (len >> 16) & 0xFF; buf[7] = (len >> 24) & 0xFF;
      if (len) buf.set(cBytes, 8);
      chunks.push(buf);
    };

    pushNode(null, null, moves.length > 0, false, comments[0] || '');
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      pushNode(m.slice(0, 2), m.slice(2, 4), i < moves.length - 1, false, comments[i + 1] || '');
    }
    const total = chunks.reduce((s, c) => s + c.length, 0);
    const out = new Uint8Array(total);
    let pos = 0;
    for (const c of chunks) { out.set(c, pos); pos += c.length; }
    return out;
  }

  const normalizeNotation = s => s
    .replace(/[車俥馬傌砲包帥將後進]/g, c => ({ '車': '车', '俥': '车', '馬': '马', '傌': '马', '砲': '炮', '包': '炮', '帥': '帅', '將': '将', '後': '后', '進': '进' }[c]))
    .replace(/[一二三四五六七八九]/g, c => '123456789'['一二三四五六七八九'.indexOf(c)])
    .replace(/[１-９]/g, c => String(c.charCodeAt(0) - 0xff10));

  function parsePGNTree(text) {
    if (typeof text !== 'string' || text.length > 200000) throw new Error('棋谱为空或过大（上限 200KB）');
    const fenMatch = text.match(/\[FEN\s+"([^"\r\n]+)"\]/i);
    const titleMatch = text.match(/\[Event\s+"([^"\r\n]*)"\]/i);
    const fen = fenMatch ? fenMatch[1] : START_FEN;
    const initGame = new XiangqiRules(fen);
    if (initGame.isKingExposed(initGame.turn === 'w' ? 'k' : 'K')) {
      throw new Error('初始局面非法：非轮走方正被将军或将帅照面');
    }

    const tree = new GameTree(fen, titleMatch?.[1] || '导入的棋谱');
    const body = text.replace(/\[[^\]\r\n]*\]/g, ' ').replace(/;[^\r\n]*/g, ' ');

    // Tokenize into '(', ')', '{comment}', or move tokens
    const tokens = [];
    let i = 0;
    while (i < body.length) {
      const ch = body[i];
      if (/\s/.test(ch)) { i++; continue; }
      if (ch === '(' || ch === ')') { tokens.push({ type: ch }); i++; continue; }
      if (ch === '{') {
        const end = body.indexOf('}', i + 1);
        if (end < 0) throw new Error('棋谱注释花括号未闭合');
        tokens.push({ type: 'comment', value: body.slice(i + 1, end).trim() });
        i = end + 1;
        continue;
      }
      let j = i;
      while (j < body.length && !/[\s(){}]/.test(body[j])) j++;
      const raw = body.slice(i, j).replace(/^\d+\.(?:\.\.)?/, '').replace(/[!?！？,，]/g, '');
      if (raw && !/^\$\d+$/.test(raw) && !['*', '1-0', '0-1', '1/2-1/2'].includes(raw)) {
        tokens.push({ type: 'move', value: raw });
      }
      i = j;
    }

    const stack = [];
    let currentId = tree.rootId;
    let lastParentId = tree.rootId;

    for (const tok of tokens) {
      if (tok.type === '(') {
        stack.push({ currentId, lastParentId });
        currentId = lastParentId; // branch off the parent of the previous move
      } else if (tok.type === ')') {
        if (!stack.length) throw new Error('棋谱变着括号不匹配');
        const prev = stack.pop();
        currentId = prev.currentId;
        lastParentId = prev.lastParentId;
      } else if (tok.type === 'comment') {
        const node = tree.getNode(currentId);
        if (node && tok.value) node.comment = node.comment ? `${node.comment} ${tok.value}` : tok.value.slice(0, 500);
      } else if (tok.type === 'move') {
        if (tree.countNodes() >= 2000) throw new Error('棋谱变着节点过多（上限 2000）');
        const parentNode = tree.getNode(currentId);
        const g = new XiangqiRules(parentNode.fen);
        let uci = tok.value.toLowerCase();
        if (!/^[a-i][0-9][a-i][0-9]$/.test(uci)) {
          const candidates = g.legalMoves().filter(m => normalizeNotation(g.notation(m)) === normalizeNotation(tok.value));
          if (candidates.length !== 1) throw new Error(`着法无法识别或不合法：${tok.value}`);
          uci = candidates[0];
        }
        lastParentId = currentId;
        const added = tree.addMove(currentId, uci);
        currentId = added.id;
      }
    }
    if (stack.length) throw new Error('棋谱变着括号不匹配');
    if (tree.countNodes() === 0) throw new Error('棋谱中没有着法');
    return tree;
  }

  const api = { parseXQF, buildSimpleXQF, parsePGNTree };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else Object.assign(root, api);
})(globalThis);
