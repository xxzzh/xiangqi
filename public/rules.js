// Movement rules adapted from vinybnb/xiangqi (MIT). See THIRD_PARTY.md.
(function(root) {
const ROWS=10, COLS=9;
const START_FEN = 'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR w - - 0 1';

// Piece names in Chinese characters
const PIECE_CHARS = {
  'K': '帥', 'A': '仕', 'B': '相', 'N': '馬', 'R': '車', 'C': '炮', 'P': '兵',
  'k': '將', 'a': '士', 'b': '象', 'n': '馬', 'r': '車', 'c': '炮', 'p': '卒'
};

// Piece colors
function isRed(piece) { return piece >= 'A' && piece <= 'Z'; }
function isGreen(piece) { return piece >= 'a' && piece <= 'z'; }

class XiangqiRules {
  constructor(fen=START_FEN) { this.parseFEN(fen); }
  parseFEN(fen) {
    if (typeof fen !== 'string' || /[\r\n]/.test(fen)) throw new Error('局面格式不正确');
    const parts = fen.split(' ');
    const rows = parts[0].split('/');
    if (rows.length !== 10 || !['w','b'].includes(parts[1]) ||
        rows.some(row => !/^[rnbakcpRNBAKCP1-9]+$/.test(row) || [...row].reduce((n,c)=>n+(/\d/.test(c)?Number(c):1),0)!==9) ||
        [...parts[0]].filter(c=>c==='K').length!==1 || [...parts[0]].filter(c=>c==='k').length!==1) {
      throw new Error('FEN 必须为 10 行、每行 9 路，并各有一个将帅');
    }
    this.board = [];

    for (let r = 0; r < ROWS; r++) {
      this.board[r] = [];
      let col = 0;
      for (const ch of rows[r]) {
        if (ch >= '1' && ch <= '9') {
          for (let i = 0; i < parseInt(ch); i++) {
            this.board[r][col++] = null;
          }
        } else {
          this.board[r][col++] = ch;
        }
      }
    }

    this.turn = parts.length > 1 ? parts[1] : 'w';
  }

  toFEN() {
    let fen = '';
    for (let r = 0; r < ROWS; r++) {
      let empty = 0;
      for (let c = 0; c < COLS; c++) {
        if (this.board[r][c]) {
          if (empty > 0) { fen += empty; empty = 0; }
          fen += this.board[r][c];
        } else {
          empty++;
        }
      }
      if (empty > 0) fen += empty;
      if (r < ROWS - 1) fen += '/';
    }
    return fen + ' ' + this.turn + ' - - 0 1';
  }

  getValidMoves(row, col) {
    const piece = this.board[row][col];
    if (!piece) return [];

    const type = piece.toUpperCase();
    let moves = [];

    switch (type) {
      case 'K': moves = this.getKingMoves(row, col, piece); break;
      case 'A': moves = this.getAdvisorMoves(row, col, piece); break;
      case 'B': moves = this.getBishopMoves(row, col, piece); break;
      case 'N': moves = this.getKnightMoves(row, col, piece); break;
      case 'R': moves = this.getRookMoves(row, col, piece); break;
      case 'C': moves = this.getCannonMoves(row, col, piece); break;
      case 'P': moves = this.getPawnMoves(row, col, piece); break;
    }

    // Filter out moves that leave king in check
    return moves.filter(([r, c]) => {
      const captured = this.board[r][c];
      this.board[r][c] = piece;
      this.board[row][col] = null;
      const inCheck = this.isKingExposed(piece);
      this.board[row][col] = piece;
      this.board[r][c] = captured;
      return !inCheck;
    });
  }

  isEnemy(piece, target) {
    if (!target) return false;
    return isRed(piece) !== isRed(target);
  }

  canMoveTo(piece, row, col) {
    if (row < 0 || row > 9 || col < 0 || col > 8) return false;
    const target = this.board[row][col];
    if (!target) return true;
    return this.isEnemy(piece, target);
  }

  getKingMoves(row, col, piece) {
    const moves = [];
    const red = isRed(piece);
    const minR = red ? 7 : 0;
    const maxR = red ? 9 : 2;
    const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]];

    for (const [dr, dc] of dirs) {
      const nr = row + dr;
      const nc = col + dc;
      if (nr >= minR && nr <= maxR && nc >= 3 && nc <= 5) {
        if (this.canMoveTo(piece, nr, nc)) {
          moves.push([nr, nc]);
        }
      }
    }

    // Flying general rule - can "capture" opposing king across open file
    const dir = red ? -1 : 1;
    let r = row + dir;
    while (r >= 0 && r <= 9) {
      const target = this.board[r][col];
      if (target) {
        if (target.toUpperCase() === 'K' && this.isEnemy(piece, target)) {
          moves.push([r, col]);
        }
        break;
      }
      r += dir;
    }

    return moves;
  }

  getAdvisorMoves(row, col, piece) {
    const moves = [];
    const red = isRed(piece);
    const minR = red ? 7 : 0;
    const maxR = red ? 9 : 2;
    const dirs = [[1, 1], [1, -1], [-1, 1], [-1, -1]];

    for (const [dr, dc] of dirs) {
      const nr = row + dr;
      const nc = col + dc;
      if (nr >= minR && nr <= maxR && nc >= 3 && nc <= 5) {
        if (this.canMoveTo(piece, nr, nc)) {
          moves.push([nr, nc]);
        }
      }
    }
    return moves;
  }

  getBishopMoves(row, col, piece) {
    const moves = [];
    const red = isRed(piece);
    const minR = red ? 5 : 0;
    const maxR = red ? 9 : 4;
    const dirs = [[2, 2], [2, -2], [-2, 2], [-2, -2]];

    for (const [dr, dc] of dirs) {
      const nr = row + dr;
      const nc = col + dc;
      // Check blocking piece (elephant eye)
      const blockR = row + dr / 2;
      const blockC = col + dc / 2;
      if (nr >= minR && nr <= maxR && nc >= 0 && nc <= 8) {
        if (!this.board[blockR][blockC] && this.canMoveTo(piece, nr, nc)) {
          moves.push([nr, nc]);
        }
      }
    }
    return moves;
  }

  getKnightMoves(row, col, piece) {
    const moves = [];
    const knightMoves = [
      [-2, -1, -1, 0], [-2, 1, -1, 0],
      [2, -1, 1, 0], [2, 1, 1, 0],
      [-1, -2, 0, -1], [-1, 2, 0, 1],
      [1, -2, 0, -1], [1, 2, 0, 1]
    ];

    for (const [dr, dc, blockR, blockC] of knightMoves) {
      const nr = row + dr;
      const nc = col + dc;
      // Check hobbling leg
      if (!this.board[row + blockR]?.[col + blockC] && this.canMoveTo(piece, nr, nc)) {
        moves.push([nr, nc]);
      }
    }
    return moves;
  }

  getRookMoves(row, col, piece) {
    const moves = [];
    const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]];

    for (const [dr, dc] of dirs) {
      let nr = row + dr;
      let nc = col + dc;
      while (nr >= 0 && nr <= 9 && nc >= 0 && nc <= 8) {
        const target = this.board[nr][nc];
        if (!target) {
          moves.push([nr, nc]);
        } else {
          if (this.isEnemy(piece, target)) {
            moves.push([nr, nc]);
          }
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
    return moves;
  }

  getCannonMoves(row, col, piece) {
    const moves = [];
    const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]];

    for (const [dr, dc] of dirs) {
      let nr = row + dr;
      let nc = col + dc;
      let jumped = false;

      while (nr >= 0 && nr <= 9 && nc >= 0 && nc <= 8) {
        const target = this.board[nr][nc];
        if (!jumped) {
          if (!target) {
            moves.push([nr, nc]);
          } else {
            jumped = true;
          }
        } else {
          if (target) {
            if (this.isEnemy(piece, target)) {
              moves.push([nr, nc]);
            }
            break;
          }
        }
        nr += dr;
        nc += dc;
      }
    }
    return moves;
  }

  getPawnMoves(row, col, piece) {
    const moves = [];
    const red = isRed(piece);

    if (red) {
      // Red pawns move up (decreasing row)
      if (row > 0 && this.canMoveTo(piece, row - 1, col)) moves.push([row - 1, col]);
      // After crossing river (row <= 4), can move sideways
      if (row <= 4) {
        if (col > 0 && this.canMoveTo(piece, row, col - 1)) moves.push([row, col - 1]);
        if (col < 8 && this.canMoveTo(piece, row, col + 1)) moves.push([row, col + 1]);
      }
    } else {
      // Green pawns move down (increasing row)
      if (row < 9 && this.canMoveTo(piece, row + 1, col)) moves.push([row + 1, col]);
      // After crossing river (row >= 5), can move sideways
      if (row >= 5) {
        if (col > 0 && this.canMoveTo(piece, row, col - 1)) moves.push([row, col - 1]);
        if (col < 8 && this.canMoveTo(piece, row, col + 1)) moves.push([row, col + 1]);
      }
    }
    return moves;
  }

  // Flying General check
  isKingExposed(movedPiece) {
    // Find both kings
    let redKing = null, greenKing = null;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (this.board[r][c] === 'K') redKing = [r, c];
        if (this.board[r][c] === 'k') greenKing = [r, c];
      }
    }

    if (isRed(movedPiece) ? !redKing : !greenKing) return true;
    if (!redKing || !greenKing) return false;

    // Check if kings face each other
    if (redKing[1] === greenKing[1]) {
      let blocked = false;
      const minR = Math.min(redKing[0], greenKing[0]);
      const maxR = Math.max(redKing[0], greenKing[0]);
      for (let r = minR + 1; r < maxR; r++) {
        if (this.board[r][redKing[1]]) { blocked = true; break; }
      }
      if (!blocked) return true;
    }

    // Check if current side's king is in check
    const myKing = isRed(movedPiece) ? redKing : greenKing;
    return this.isUnderAttack(myKing[0], myKing[1], movedPiece);
  }

  isUnderAttack(row, col, friendlyPiece) {
    // Check all enemy pieces to see if they attack this square
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const piece = this.board[r][c];
        if (!piece || !this.isEnemy(friendlyPiece, piece)) continue;

        const type = piece.toUpperCase();
        switch (type) {
          case 'R': {
            if (this.canRookAttack(r, c, row, col)) return true;
            break;
          }
          case 'C': {
            if (this.canCannonAttack(r, c, row, col)) return true;
            break;
          }
          case 'N': {
            if (this.canKnightAttack(r, c, row, col)) return true;
            break;
          }
          case 'P': {
            if (this.canPawnAttack(r, c, row, col, piece)) return true;
            break;
          }
          case 'K': {
            // Flying General
            if (c === col) {
              let blocked = false;
              const minR2 = Math.min(r, row);
              const maxR2 = Math.max(r, row);
              for (let k = minR2 + 1; k < maxR2; k++) {
                if (this.board[k][c]) { blocked = true; break; }
              }
              if (!blocked) return true;
            }
            break;
          }
        }
      }
    }
    return false;
  }

  canRookAttack(r1, c1, r2, c2) {
    if (r1 !== r2 && c1 !== c2) return false;
    if (r1 === r2) {
      const min = Math.min(c1, c2);
      const max = Math.max(c1, c2);
      for (let c = min + 1; c < max; c++) {
        if (this.board[r1][c]) return false;
      }
    } else {
      const min = Math.min(r1, r2);
      const max = Math.max(r1, r2);
      for (let r = min + 1; r < max; r++) {
        if (this.board[r][c1]) return false;
      }
    }
    return true;
  }

  canCannonAttack(r1, c1, r2, c2) {
    if (r1 !== r2 && c1 !== c2) return false;
    let count = 0;
    if (r1 === r2) {
      const min = Math.min(c1, c2);
      const max = Math.max(c1, c2);
      for (let c = min + 1; c < max; c++) {
        if (this.board[r1][c]) count++;
      }
    } else {
      const min = Math.min(r1, r2);
      const max = Math.max(r1, r2);
      for (let r = min + 1; r < max; r++) {
        if (this.board[r][c1]) count++;
      }
    }
    return count === 1;
  }

  canKnightAttack(r1, c1, r2, c2) {
    const dr = r2 - r1;
    const dc = c2 - c1;
    const knightAttacks = [
      [-2, -1, -1, 0], [-2, 1, -1, 0],
      [2, -1, 1, 0], [2, 1, 1, 0],
      [-1, -2, 0, -1], [-1, 2, 0, 1],
      [1, -2, 0, -1], [1, 2, 0, 1]
    ];
    for (const [mr, mc, blockR, blockC] of knightAttacks) {
      if (dr === mr && dc === mc) {
        return !this.board[r1 + blockR]?.[c1 + blockC];
      }
    }
    return false;
  }

  canPawnAttack(r1, c1, r2, c2, pawn) {
    const dr = r2 - r1;
    const dc = c2 - c1;
    const red = isRed(pawn);

    if (red) {
      if (dr === -1 && dc === 0) return true;
      if (r1 <= 4 && dr === 0 && Math.abs(dc) === 1) return true;
    } else {
      if (dr === 1 && dc === 0) return true;
      if (r1 >= 5 && dr === 0 && Math.abs(dc) === 1) return true;
    }
    return false;
  }

}
const coordinates = uci => {
  if (!/^[a-i][0-9][a-i][0-9]$/.test(uci)) throw new Error('着法须为 a0a1 这样的坐标');
  return [9-Number(uci[1]),uci.charCodeAt(0)-97,9-Number(uci[3]),uci.charCodeAt(2)-97];
};
const toUCI = (r,c,nr,nc) => String.fromCharCode(97+c)+(9-r)+String.fromCharCode(97+nc)+(9-nr);
const positionKey = fen => fen.split(' ').slice(0,2).join(' ');
XiangqiRules.prototype.legalMoves = function() {
  const result=[];
  for(let r=0;r<10;r++) for(let c=0;c<9;c++) {
    const p=this.board[r][c];
    if(p && isRed(p)===(this.turn==='w')) for(const [nr,nc] of this.getValidMoves(r,c)) result.push(toUCI(r,c,nr,nc));
  }
  return result;
};
XiangqiRules.prototype.play = function(uci) {
  const [r,c,nr,nc]=coordinates(uci), p=this.board[r][c];
  if(!p || isRed(p)!==(this.turn==='w') || !this.getValidMoves(r,c).some(([a,b])=>a===nr&&b===nc)) throw new Error('非法着法：'+uci);
  const move={uci, from:[r,c], to:[nr,nc], piece:p, captured:this.board[nr][nc], fen:this.toFEN(), name:this.notation(uci)};
  this.board[nr][nc]=p; this.board[r][c]=null; this.turn=this.turn==='w'?'b':'w';
  return move;
};
XiangqiRules.prototype.notation = function(uci) {
  const [r,c,nr,nc]=coordinates(uci), p=this.board[r][c];
  if(!p) return uci;
  const red=isRed(p), nums=red?'零一二三四五六七八九':'0123456789';
  const names={K:'帅',k:'将',R:'车',r:'车',N:'马',n:'马',B:'相',b:'象',A:'仕',a:'士',C:'炮',c:'炮',P:'兵',p:'卒'};
  const same=this.board.map((row,i)=>row[c]===p?i:-1).filter(i=>i>=0).sort((a,b)=>red?a-b:b-a);
  let lead=names[p]+nums[red?9-c:c+1];
  if(same.length===2) lead=(same[0]===r?'前':'后')+names[p];
  else if(same.length===3) lead=['前','中','后'][same.indexOf(r)]+names[p];
  else if(same.length>3) lead=nums[same.indexOf(r)+1]+names[p];
  const action=nr===r?'平':(red?nr<r:nr>r)?'进':'退';
  const end=nr===r || 'NBA'.includes(p.toUpperCase()) ? (red?9-nc:nc+1):Math.abs(nr-r);
  return lead+action+nums[end];
};
const normalizeNotation = s => s
  .replace(/[車俥馬傌砲包帥將後進]/g, c => ({ '車': '车', '俥': '车', '馬': '马', '傌': '马', '砲': '炮', '包': '炮', '帥': '帅', '將': '将', '後': '后', '進': '进' }[c]))
  .replace(/[一二三四五六七八九]/g, c => '123456789'['一二三四五六七八九'.indexOf(c)])
  .replace(/[１-９]/g, c => String(c.charCodeAt(0) - 0xff10));
function parseRecord(text) {
  if(typeof text!=='string'||text.length>200000) throw new Error('棋谱为空或过大（上限 200KB）');
  const fenMatch=text.match(/\[FEN\s+"([^"\r\n]+)"\]/i);
  const titleMatch=text.match(/\[Event\s+"([^"\r\n]*)"\]/i);
  const fen=fenMatch?fenMatch[1]:START_FEN;
  const game=new XiangqiRules(fen);
  for(let r=0;r<10;r++) for(let c=0;c<9;c++) {
    const p=game.board[r][c]; if(!p) continue;
    if(p.toUpperCase()==='K' && (c<3||c>5||(isRed(p)?r<7:r>2))) throw new Error('将帅必须位于各自九宫内');
  }
  if(game.isKingExposed(game.turn==='w'?'k':'K')) throw new Error('初始局面非法：非轮走方正被将军或将帅照面');
  const body=text.replace(/\[[^\]\r\n]*\]/g,' ').replace(/;[^\r\n]*/g,' ');
  // PGN mainline only; skip nested variations and capture {comments} per ply.
  let level=0, inComment=false, commentBuf='', clean='', hasVariations=false;
  const commentStore=[];
  for(const ch of body) {
    if(inComment) {
      if(ch==='}') {
        inComment=false;
        if(!level) {
          const idx=commentStore.length;
          commentStore.push(commentBuf.trim().slice(0,300));
          clean+=` __CMT_${idx}__ `;
        }
        commentBuf='';
      } else {
        commentBuf+=ch;
      }
      continue;
    }
    if(ch==='{') { inComment=true; commentBuf=''; continue; }
    if(ch==='('){level++;hasVariations=true;}
    else if(ch===')'){if(--level<0)throw new Error('棋谱变着括号不匹配');}
    else if(!level)clean+=ch;
  }
  if(level) throw new Error('棋谱变着括号不匹配');
  const tokens=clean.replace(/\d+\.(?:\.\.)?/g,' ').replace(/\$\d+/g,' ').replace(/[!?！？,，]/g,' ').trim().split(/\s+/).filter(Boolean);
  const moves=[], notes={};
  for(const token of tokens) {
    const cmtMatch=token.match(/^__CMT_(\d+)__$/);
    if(cmtMatch) {
      const note=commentStore[Number(cmtMatch[1])];
      if(note && moves.length>0) notes[moves.length]=notes[moves.length]?`${notes[moves.length]} ${note}`:note;
      continue;
    }
    if(['*','1-0','0-1','1/2-1/2'].includes(token)) continue;
    if(moves.length>=600) throw new Error('单条棋谱最多支持 600 手');
    let uci=token.toLowerCase();
    if(!/^[a-i][0-9][a-i][0-9]$/.test(uci)) {
      const candidates=game.legalMoves().filter(m=>normalizeNotation(game.notation(m))===normalizeNotation(token));
      if(candidates.length!==1) throw new Error(`第 ${moves.length+1} 手无法识别或不合法：${token}。支持空格分隔的中文着法或坐标 PGN。`);
      uci=candidates[0];
    }
    game.play(uci); moves.push(uci);
  }
  if(!moves.length) throw new Error('棋谱中没有着法');
  return {title:titleMatch?.[1]||'导入的棋谱',fen,moves,notes,hasVariations};
}
function redScore(line,turn) { return line.score*(turn==='w'?1:-1); }
const LEGAL_RED_ADVISORS = new Set(['7,3','7,5','8,4','9,3','9,5']);
const LEGAL_BLACK_ADVISORS = new Set(['0,3','0,5','1,4','2,3','2,5']);
const LEGAL_RED_BISHOPS = new Set(['5,2','5,6','7,0','7,4','7,8','9,2','9,6']);
const LEGAL_BLACK_BISHOPS = new Set(['0,2','0,6','2,0','2,4','2,8','4,2','4,6']);
const PIECE_LIMITS = { K:1, k:1, A:2, a:2, B:2, b:2, R:2, r:2, N:2, n:2, C:2, c:2, P:5, p:5 };

function boardToFEN(board, turn = 'w') {
  let fen = '';
  for (let r = 0; r < ROWS; r++) {
    let empty = 0;
    for (let c = 0; c < COLS; c++) {
      const p = board[r]?.[c];
      if (p) { if (empty > 0) { fen += empty; empty = 0; } fen += p; }
      else empty++;
    }
    if (empty > 0) fen += empty;
    if (r < ROWS - 1) fen += '/';
  }
  return `${fen} ${turn === 'b' ? 'b' : 'w'} - - 0 1`;
}

function validateCustomPosition(boardOrFen, turn = 'w') {
  let fen;
  if (typeof boardOrFen === 'string') {
    fen = boardOrFen.trim();
  } else if (Array.isArray(boardOrFen) && boardOrFen.length === 10) {
    fen = boardToFEN(boardOrFen, turn);
  } else {
    return { ok: false, error: '棋盘数据格式不正确' };
  }
  let game;
  try {
    game = new XiangqiRules(fen);
  } catch (e) {
    return { ok: false, error: e.message };
  }
  const counts = {};
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      const p = game.board[r][c];
      if (!p) continue;
      counts[p] = (counts[p] || 0) + 1;
      if (counts[p] > (PIECE_LIMITS[p] || 0)) {
        return { ok: false, error: `${isRed(p) ? '红' : '黑'}方「${PIECE_CHARS[p]}」数量超过上限（最多 ${PIECE_LIMITS[p]} 枚）` };
      }
      const key = `${r},${c}`;
      if (p === 'K' && (r < 7 || c < 3 || c > 5)) return { ok: false, error: '红帅必须位于下方九宫内' };
      if (p === 'k' && (r > 2 || c < 3 || c > 5)) return { ok: false, error: '黑将必须位于上方九宫内' };
      if (p === 'A' && !LEGAL_RED_ADVISORS.has(key)) return { ok: false, error: '红仕只能放在下方九宫斜格位置' };
      if (p === 'a' && !LEGAL_BLACK_ADVISORS.has(key)) return { ok: false, error: '黑士只能放在上方九宫斜格位置' };
      if (p === 'B' && !LEGAL_RED_BISHOPS.has(key)) return { ok: false, error: '红相只能放在本方合法田字位' };
      if (p === 'b' && !LEGAL_BLACK_BISHOPS.has(key)) return { ok: false, error: '黑象只能放在本方合法田字位' };
      if (p === 'P' && (r > 6 || (r >= 5 && c % 2 !== 0))) return { ok: false, error: '红兵未过河时不能退回后方或偏离兵位' };
      if (p === 'p' && (r < 3 || (r <= 4 && c % 2 !== 0))) return { ok: false, error: '黑卒未过河时不能退回后方或偏离卒位' };
    }
  }
  if (game.isKingExposed(game.turn === 'w' ? 'k' : 'K')) {
    return { ok: false, error: '局面非法：非轮走方正处于被将军状态，或将帅直接照面' };
  }
  const warning = game.legalMoves().length === 0 ? '注意：当前轮走方已无合法着法（终局局面）。' : null;
  return { ok: true, fen: game.toFEN(), warning };
}
const HANDICAP_PRESETS = {
  none: { id: 'none', label: '标准对弈 · 双方全子', description: '完整子力对弈。' },
  ai_pawns: { id: 'ai_pawns', label: 'AI 让三七兵 · 轻度让子', description: 'AI 少 3 路和 7 路两枚兵/卒，微调难度。' },
  knight: { id: 'knight', label: 'AI 让左马 · 攻防练手', description: 'AI 少一匹马，适合练习出子与进攻配合。' },
  two_knights: { id: 'two_knights', label: 'AI 让双马 · 新手破局', description: 'AI 少双马，专注建立攻势与收官杀法。' },
  rook: { id: 'rook', label: 'AI 让一车 · 优势转化', description: 'AI 少一辆车，重点练习大优局面的稳健转化。' },
  human_knight: { id: 'human_knight', label: '我让左马 · 挑战 AI', description: '我方少一匹马，锤炼逆境防守与反击计算。' },
  human_rook: { id: 'human_rook', label: '我让一车 · 极限挑战', description: '我方少一辆车，高强度锻炼子力效率。' },
  both_pawns: { id: 'both_pawns', label: '双方互让四兵（留中兵）', description: '双方各让边兵与三七兵、保留中兵防照面，开局立刻通畅对攻。' },
  both_two_rooks: { id: 'both_two_rooks', label: '双方互让双车 · 马炮实战', description: '双方均无大车，专注马炮兵中残局精巧配合。' },
  both_two_knights: { id: 'both_two_knights', label: '双方互让双马 · 车炮对攻', description: '双方均无马，演练车炮远程攻杀与牵制。' },
  both_two_cannons: { id: 'both_two_cannons', label: '双方互让双炮 · 车马协同', description: '双方均无炮，强化车马冷兵器近身联攻。' },
  custom: { id: 'custom', label: '自定义单方 / 双方让子…', description: '自由勾选红方或黑方开盘让掉任意非将帅棋子（含兵/卒）。' }
};

const HANDICAP_SLOTS = {
  w: [
    { id: 'r_left', label: '九路车', pos: [9, 0] },
    { id: 'n_left', label: '八路马', pos: [9, 1] },
    { id: 'c_left', label: '八路炮', pos: [7, 1] },
    { id: 'b_left', label: '七路相', pos: [9, 2] },
    { id: 'a_left', label: '六路仕', pos: [9, 3] },
    { id: 'a_right', label: '四路仕', pos: [9, 5] },
    { id: 'b_right', label: '三路相', pos: [9, 6] },
    { id: 'c_right', label: '二路炮', pos: [7, 7] },
    { id: 'n_right', label: '二路马', pos: [9, 7] },
    { id: 'r_right', label: '一路车', pos: [9, 8] },
    { id: 'p_9', label: '九路兵', pos: [6, 0] },
    { id: 'p_7', label: '七路兵', pos: [6, 2] },
    { id: 'p_5', label: '五路中兵', pos: [6, 4] },
    { id: 'p_3', label: '三路兵', pos: [6, 6] },
    { id: 'p_1', label: '一路兵', pos: [6, 8] }
  ],
  b: [
    { id: 'r_left', label: '1路车', pos: [0, 0] },
    { id: 'n_left', label: '2路马', pos: [0, 1] },
    { id: 'c_left', label: '2路炮', pos: [2, 1] },
    { id: 'b_left', label: '3路象', pos: [0, 2] },
    { id: 'a_left', label: '4路士', pos: [0, 3] },
    { id: 'a_right', label: '6路士', pos: [0, 5] },
    { id: 'b_right', label: '7路象', pos: [0, 6] },
    { id: 'c_right', label: '8路炮', pos: [2, 7] },
    { id: 'n_right', label: '8路马', pos: [0, 7] },
    { id: 'r_right', label: '9路车', pos: [0, 8] },
    { id: 'p_1', label: '1路卒', pos: [3, 0] },
    { id: 'p_3', label: '3路卒', pos: [3, 2] },
    { id: 'p_5', label: '5路中卒', pos: [3, 4] },
    { id: 'p_7', label: '7路卒', pos: [3, 6] },
    { id: 'p_9', label: '9路卒', pos: [3, 8] }
  ]
};

function slotsForPreset(preset, humanSide = 'w') {
  const aiSide = humanSide === 'w' ? 'b' : 'w';
  const mySide = humanSide === 'b' ? 'b' : 'w';
  const out = { w: [], b: [] };
  if (preset === 'ai_pawns') out[aiSide] = ['p_3', 'p_7'];
  else if (preset === 'knight') out[aiSide] = ['n_left'];
  else if (preset === 'two_knights') out[aiSide] = ['n_left', 'n_right'];
  else if (preset === 'rook') out[aiSide] = ['r_left'];
  else if (preset === 'human_knight') out[mySide] = ['n_left'];
  else if (preset === 'human_rook') out[mySide] = ['r_left'];
  else if (preset === 'both_pawns') { out.w = ['p_9', 'p_7', 'p_3', 'p_1']; out.b = ['p_1', 'p_3', 'p_7', 'p_9']; }
  else if (preset === 'both_two_rooks') { out.w = ['r_left', 'r_right']; out.b = ['r_left', 'r_right']; }
  else if (preset === 'both_two_knights') { out.w = ['n_left', 'n_right']; out.b = ['n_left', 'n_right']; }
  else if (preset === 'both_two_cannons') { out.w = ['c_left', 'c_right']; out.b = ['c_left', 'c_right']; }
  return out;
}

function buildHandicapFen({ redSlots = [], blackSlots = [], firstTurn = 'w' } = {}) {
  const game = new XiangqiRules(START_FEN);
  const safeRed = [...(redSlots || [])];
  let safeBlack = [...(blackSlots || [])];
  // Guard against flying generals: never remove both center pawns simultaneously.
  if (safeRed.includes('p_5') && safeBlack.includes('p_5')) {
    safeBlack = safeBlack.filter(id => id !== 'p_5');
  }
  const removeFor = (side, ids) => {
    const validMap = new Map(HANDICAP_SLOTS[side].map(s => [s.id, s.pos]));
    for (const id of ids) {
      const pos = validMap.get(id);
      if (pos) game.board[pos[0]][pos[1]] = null;
    }
  };
  removeFor('w', safeRed);
  removeFor('b', safeBlack);
  game.turn = firstTurn === 'b' ? 'b' : 'w';
  return game.toFEN();
}

function describeHandicap({ preset = 'none', humanSide = 'w', redSlots = [], blackSlots = [] } = {}) {
  const active = preset === 'custom'
    ? { w: redSlots || [], b: blackSlots || [] }
    : slotsForPreset(preset, humanSide);
  const labelOf = (side, ids) => {
    const map = new Map(HANDICAP_SLOTS[side].map(s => [s.id, s.label]));
    return (ids || []).map(id => map.get(id)).filter(Boolean);
  };
  const rList = labelOf('w', active.w);
  const bList = labelOf('b', active.b);
  if (!rList.length && !bList.length) return '标准全子开盘';
  const parts = [];
  if (rList.length) parts.push(`红让${rList.join('+')}`);
  if (bList.length) parts.push(`黑让${bList.join('+')}`);
  return parts.join(' · ');
}

function handicapFen(preset, humanSide = 'w', custom = null) {
  if (!preset || preset === 'none' || !HANDICAP_PRESETS[preset]) return START_FEN;
  if (preset === 'custom') {
    return buildHandicapFen({ redSlots: custom?.w || [], blackSlots: custom?.b || [] });
  }
  const slots = slotsForPreset(preset, humanSide);
  return buildHandicapFen({ redSlots: slots.w, blackSlots: slots.b });
}
const api={XiangqiRules,START_FEN,PIECE_CHARS,isRed,coordinates,toUCI,positionKey,parseRecord,redScore,boardToFEN,validateCustomPosition,HANDICAP_PRESETS,HANDICAP_SLOTS,slotsForPreset,buildHandicapFen,describeHandicap,handicapFen};
if(typeof module!=="undefined" && module.exports) module.exports=api;
else Object.assign(root,api);
})(globalThis);
