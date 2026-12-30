// SVG board adapted from vinybnb/xiangqi (MIT), enhanced with file coordinates and tactical arrows.
const SVG_NS = 'http://www.w3.org/2000/svg';

// Board dimensions
const COLS = 9;
const ROWS = 10;
const CELL = 56;
const MARGIN_X = 32;
const MARGIN_Y = 50;
const BOARD_WIDTH = 512;
const BOARD_HEIGHT = 604;
const PIECE_R = 24;
const RED_FILES = ['九', '八', '七', '六', '五', '四', '三', '二', '一'];
const BLACK_FILES = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

class XiangqiBoard extends XiangqiRules {
  constructor(svgEl = document.getElementById('board-svg')) {
    super();
    this.flipped = false;
    this.svgEl = svgEl;
    this.userMarks = [];
    this.userArrows = [];
    this.drawBoard();
    this.drawPieces();
  }
  viewCol(col) { return this.flipped ? (8 - col) : col; }
  viewRow(row) { return this.flipped ? (9 - row) : row; }
  viewX(col) { return MARGIN_X + this.viewCol(col) * CELL; }
  viewY(row) { return MARGIN_Y + this.viewRow(row) * CELL; }

  drawBoard() {
    const svg = this.svgEl;
    svg.setAttribute('viewBox', `0 0 ${BOARD_WIDTH} ${BOARD_HEIGHT}`);
    svg.innerHTML = '';

    // Background
    svg.appendChild(this.createSVG('rect', {
      x: 0, y: 0, width: BOARD_WIDTH, height: BOARD_HEIGHT,
      fill: '#f5e6c8',
      rx: 12
    }));

    // File coordinates along top & bottom edges (always match standard Chinese notation)
    const coordGroup = this.createSVG('g', {
      'font-family': "'Noto Serif SC', 'Microsoft YaHei', serif",
      'font-size': '12',
      'font-weight': '600',
      'text-anchor': 'middle',
      'pointer-events': 'none'
    });
    const topY = 23;
    const bottomY = BOARD_HEIGHT - 12;
    for (let c = 0; c < COLS; c++) {
      const x = this.viewX(c);
      const redText = this.createSVG('text', {
        x, y: this.flipped ? topY : bottomY,
        fill: '#a54033',
        opacity: 0.85
      });
      redText.textContent = RED_FILES[c];
      coordGroup.appendChild(redText);

      const blackText = this.createSVG('text', {
        x, y: this.flipped ? bottomY : topY,
        fill: '#4c5f58',
        opacity: 0.85
      });
      blackText.textContent = BLACK_FILES[c];
      coordGroup.appendChild(blackText);
    }
    svg.appendChild(coordGroup);

    // Outer border
    svg.appendChild(this.createSVG('rect', {
      x: MARGIN_X - 16, y: MARGIN_Y - 14,
      width: CELL * 8 + 32, height: CELL * 9 + 28,
      fill: 'none', stroke: '#6b4f2f', 'stroke-width': 3,
      rx: 4
    }));

    // Inner border
    svg.appendChild(this.createSVG('rect', {
      x: MARGIN_X - 10, y: MARGIN_Y - 8,
      width: CELL * 8 + 20, height: CELL * 9 + 16,
      fill: 'none', stroke: '#6b4f2f', 'stroke-width': 1.5,
      rx: 2
    }));

    // Grid lines
    const linesGroup = this.createSVG('g', { stroke: '#6b4f2f', 'stroke-width': 1.2 });
    svg.appendChild(linesGroup);

    for (let r = 0; r < ROWS; r++) {
      linesGroup.appendChild(this.createSVG('line', {
        x1: MARGIN_X, y1: MARGIN_Y + r * CELL,
        x2: MARGIN_X + 8 * CELL, y2: MARGIN_Y + r * CELL
      }));
    }

    for (let c = 0; c < COLS; c++) {
      if (c === 0 || c === 8) {
        linesGroup.appendChild(this.createSVG('line', {
          x1: MARGIN_X + c * CELL, y1: MARGIN_Y,
          x2: MARGIN_X + c * CELL, y2: MARGIN_Y + 9 * CELL
        }));
      } else {
        linesGroup.appendChild(this.createSVG('line', {
          x1: MARGIN_X + c * CELL, y1: MARGIN_Y,
          x2: MARGIN_X + c * CELL, y2: MARGIN_Y + 4 * CELL
        }));
        linesGroup.appendChild(this.createSVG('line', {
          x1: MARGIN_X + c * CELL, y1: MARGIN_Y + 5 * CELL,
          x2: MARGIN_X + c * CELL, y2: MARGIN_Y + 9 * CELL
        }));
      }
    }

    // Palace diagonals - top & bottom
    linesGroup.appendChild(this.createSVG('line', { x1: MARGIN_X + 3 * CELL, y1: MARGIN_Y, x2: MARGIN_X + 5 * CELL, y2: MARGIN_Y + 2 * CELL }));
    linesGroup.appendChild(this.createSVG('line', { x1: MARGIN_X + 5 * CELL, y1: MARGIN_Y, x2: MARGIN_X + 3 * CELL, y2: MARGIN_Y + 2 * CELL }));
    linesGroup.appendChild(this.createSVG('line', { x1: MARGIN_X + 3 * CELL, y1: MARGIN_Y + 7 * CELL, x2: MARGIN_X + 5 * CELL, y2: MARGIN_Y + 9 * CELL }));
    linesGroup.appendChild(this.createSVG('line', { x1: MARGIN_X + 5 * CELL, y1: MARGIN_Y + 7 * CELL, x2: MARGIN_X + 3 * CELL, y2: MARGIN_Y + 9 * CELL }));

    // River banner
    const riverY = MARGIN_Y + 4.5 * CELL;
    svg.appendChild(this.createSVG('rect', {
      x: MARGIN_X + CELL * 0.5, y: riverY - 16,
      width: CELL * 7, height: 32,
      fill: '#f5e6c8', opacity: 0.9
    }));

    const leftText = this.flipped ? '漢界' : '楚河';
    const rightText = this.flipped ? '楚河' : '漢界';
    for (const [offset, label] of [[2, leftText], [6, rightText]]) {
      const riverText = this.createSVG('text', {
        x: MARGIN_X + CELL * offset, y: riverY + 6,
        'font-family': "'Noto Serif SC', serif",
        'font-size': '22',
        'font-weight': '600',
        fill: '#8b7355',
        'text-anchor': 'middle',
        'letter-spacing': '12'
      });
      riverText.textContent = label;
      svg.appendChild(riverText);
    }

    // Position markers
    const markerPositions = [
      [2, 1], [2, 7], [7, 1], [7, 7],
      [3, 0], [3, 2], [3, 4], [3, 6], [3, 8],
      [6, 0], [6, 2], [6, 4], [6, 6], [6, 8]
    ];
    const markersGroup = this.createSVG('g', { stroke: '#8b7355', 'stroke-width': 1 });
    svg.appendChild(markersGroup);
    for (const [r, c] of markerPositions) {
      this.drawPositionMarker(markersGroup, this.viewCol(c), this.viewRow(r));
    }

    // Layers
    this.highlightGroup = this.createSVG('g', { id: 'highlights' });
    svg.appendChild(this.highlightGroup);

    this.arrowGroup = this.createSVG('g', { id: 'arrows' });
    svg.appendChild(this.arrowGroup);

    // Arrowhead markers
    const defs = this.createSVG('defs', {});
    const markers = [
      ['arrowhead-red-best', 'rgba(220, 50, 40, 0.9)'],
      ['arrowhead-red-alt', 'rgba(220, 50, 40, 0.55)'],
      ['arrowhead-green-best', 'rgba(38, 77, 70, 0.9)'],
      ['arrowhead-green-alt', 'rgba(38, 77, 70, 0.55)'],
      ['arrowhead-preview', 'rgba(185, 145, 83, 0.92)'],
      ['arrowhead-user-teal', 'rgba(49, 95, 81, 0.86)'],
      ['arrowhead-user-red', 'rgba(192, 57, 43, 0.86)'],
      ['arrowhead-user-gold', 'rgba(185, 145, 83, 0.9)']
    ];
    for (const [id, fill] of markers) {
      const marker = this.createSVG('marker', { id, markerWidth: 6, markerHeight: 5, refX: 5, refY: 2.5, orient: 'auto' });
      marker.appendChild(this.createSVG('polygon', { points: '0 0, 6 2.5, 0 5', fill }));
      defs.appendChild(marker);
    }
    svg.appendChild(defs);

    // Pieces layer
    this.piecesGroup = this.createSVG('g', { id: 'pieces' });
    svg.appendChild(this.piecesGroup);

    // Mate radar X-ray overlay layer
    this.radarGroup = this.createSVG('g', { id: 'mate-radar-layer', 'pointer-events': 'none' });
    svg.appendChild(this.radarGroup);

    // User right-click marks & custom study arrows layer
    this.userMarkGroup = this.createSVG('g', { id: 'user-annotations', 'pointer-events': 'none' });
    svg.appendChild(this.userMarkGroup);
    this.renderUserAnnotations();
  }

  drawPositionMarker(parent, col, row) {
    const cx = MARGIN_X + col * CELL;
    const cy = MARGIN_Y + row * CELL;
    const s = 5, g = 3;
    const drawL = (px, py, dx, dy) => {
      parent.appendChild(this.createSVG('line', { x1: px, y1: py, x2: px + dx * s, y2: py }));
      parent.appendChild(this.createSVG('line', { x1: px, y1: py, x2: px, y2: py + dy * s }));
    };
    if (col > 0) { drawL(cx - g, cy - g, -1, -1); drawL(cx - g, cy + g, -1, 1); }
    if (col < 8) { drawL(cx + g, cy - g, 1, -1); drawL(cx + g, cy + g, 1, 1); }
  }

  drawPieces() {
    this.piecesGroup.innerHTML = '';
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const piece = this.board[r][c];
        if (piece) this.drawPiece(c, r, piece);
      }
    }
  }

  drawPiece(col, row, piece) {
    const cx = this.viewX(col);
    const cy = this.viewY(row);
    const red = isRed(piece);
    const color = red ? '#c0392b' : '#253b3a';
    const bgColor = red ? '#fdf6f0' : '#f6f2e6';
    const borderColor = red ? '#a52f23' : '#253b3a';

    const g = this.createSVG('g', {
      class: 'piece',
      'data-row': row,
      'data-col': col,
      cursor: 'pointer',
      transform: `translate(${cx}, ${cy})`
    });

    g.appendChild(this.createSVG('circle', { cx: 1, cy: 2, r: PIECE_R, fill: 'rgba(0,0,0,0.15)' }));
    g.appendChild(this.createSVG('circle', { cx: 0, cy: 0, r: PIECE_R, fill: bgColor, stroke: borderColor, 'stroke-width': 2 }));
    g.appendChild(this.createSVG('circle', { cx: 0, cy: 0, r: PIECE_R - 4, fill: 'none', stroke: borderColor, 'stroke-width': 1, opacity: 0.5 }));

    const text = this.createSVG('text', {
      x: 0, y: 7,
      'font-family': "'Noto Serif SC', serif",
      'font-size': '22',
      'font-weight': '700',
      fill: color,
      'text-anchor': 'middle',
      'pointer-events': 'none'
    });
    text.textContent = PIECE_CHARS[piece];
    g.appendChild(text);
    this.piecesGroup.appendChild(g);
  }

  selectSquare(row, col) {
    this.selectedSquare = [row, col];
    this.validMoves = this.getValidMoves(row, col);
    this.drawHighlights();
  }

  clearSelection() {
    this.selectedSquare = null;
    this.validMoves = [];
    this.highlightGroup.innerHTML = '';
  }

  drawHighlights() {
    this.highlightGroup.innerHTML = '';
    if (!this.selectedSquare) return;

    const [sr, sc] = this.selectedSquare;
    this.highlightGroup.appendChild(this.createSVG('circle', {
      cx: this.viewX(sc), cy: this.viewY(sr), r: PIECE_R + 3,
      fill: 'none', stroke: '#d4a04a', 'stroke-width': 3, opacity: 0.9
    }));

    for (const [r, c] of this.validMoves) {
      const cx = this.viewX(c);
      const cy = this.viewY(r);
      if (this.board[r][c]) {
        this.highlightGroup.appendChild(this.createSVG('circle', {
          cx, cy, r: PIECE_R + 3,
          fill: 'none', stroke: '#e74c3c', 'stroke-width': 3, 'stroke-dasharray': '6,3', opacity: 0.85
        }));
      } else {
        this.highlightGroup.appendChild(this.createSVG('circle', {
          cx, cy, r: 6, fill: 'rgba(212, 160, 74, 0.55)'
        }));
      }
    }
  }

  drawCheckHighlight(side) {
    const target = side === 'w' ? 'K' : 'k';
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (this.board[r][c] === target) {
          this.highlightGroup.appendChild(this.createSVG('circle', {
            cx: this.viewX(c), cy: this.viewY(r), r: PIECE_R + 5,
            fill: 'rgba(220, 50, 40, 0.14)',
            stroke: '#d63b2f',
            'stroke-width': 2.5
          }));
          return;
        }
      }
    }
  }

  drawLastMoveHighlight(fromR, fromC, toR, toC) {
    const fromCx = this.viewX(fromC);
    const fromCy = this.viewY(fromR);
    const toCx = this.viewX(toC);
    const toCy = this.viewY(toR);

    this.highlightGroup.appendChild(this.createSVG('rect', {
      x: fromCx - CELL / 2 + 2, y: fromCy - CELL / 2 + 2,
      width: CELL - 4, height: CELL - 4,
      fill: 'rgba(212, 160, 74, 0.16)',
      stroke: 'rgba(212, 160, 74, 0.35)',
      'stroke-width': 1.5, rx: 4
    }));

    this.highlightGroup.appendChild(this.createSVG('rect', {
      x: toCx - CELL / 2 + 2, y: toCy - CELL / 2 + 2,
      width: CELL - 4, height: CELL - 4,
      fill: 'rgba(212, 160, 74, 0.24)',
      stroke: 'rgba(212, 160, 74, 0.58)',
      'stroke-width': 1.5, rx: 4
    }));
  }

  drawArrow(uciMove, isBest, variant = 'normal') {
    if (!uciMove || uciMove.length < 4) return;
    const cols = 'abcdefghi';
    const fromC = cols.indexOf(uciMove[0]);
    const fromR = 9 - parseInt(uciMove[1], 10);
    const toC = cols.indexOf(uciMove[2]);
    const toR = 9 - parseInt(uciMove[3], 10);

    const x1 = this.viewX(fromC);
    const y1 = this.viewY(fromR);
    const x2 = this.viewX(toC);
    const y2 = this.viewY(toR);

    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (!len) return;
    const shorten = PIECE_R - 2;

    const sx = x1 + (dx / len) * shorten;
    const sy = y1 + (dy / len) * shorten;
    const ex = x2 - (dx / len) * shorten;
    const ey = y2 - (dy / len) * shorten;

    let stroke, markerId;
    if (variant === 'preview') {
      stroke = 'rgba(185, 145, 83, 0.92)';
      markerId = 'arrowhead-preview';
    } else {
      const isRedTurn = this.turn === 'w';
      const sideColor = isRedTurn ? 'red' : 'green';
      const bestColor = isRedTurn ? 'rgba(220, 50, 40, 0.9)' : 'rgba(38, 77, 70, 0.9)';
      const altColor = isRedTurn ? 'rgba(220, 50, 40, 0.5)' : 'rgba(38, 77, 70, 0.5)';
      stroke = isBest ? bestColor : altColor;
      markerId = `arrowhead-${sideColor}-${isBest ? 'best' : 'alt'}`;
    }

    this.arrowGroup.appendChild(this.createSVG('line', {
      x1: sx, y1: sy, x2: ex, y2: ey,
      stroke,
      'stroke-width': isBest || variant === 'preview' ? 7 : 5,
      'stroke-linecap': 'round',
      'marker-end': `url(#${markerId})`,
      class: variant === 'preview' ? 'preview-arrow' : isBest ? 'best-arrow' : 'temp-arrow',
      opacity: 1
    }));
  }

  drawMateRadarOverlay(radar, level = 0) {
    if (!this.radarGroup) return;
    this.radarGroup.replaceChildren();
    if (!radar || level <= 0) return;

    // Level >= 1: Highlight sealed & open escape squares around enemy king
    for (const [r, c] of radar.sealedSquares || []) {
      const cx = this.viewX(c), cy = this.viewY(r);
      this.radarGroup.appendChild(this.createSVG('circle', {
        cx, cy, r: 14,
        fill: 'rgba(192, 57, 43, 0.16)',
        stroke: '#c0392b',
        'stroke-width': 2,
        'stroke-dasharray': '4 3'
      }));
      const t = this.createSVG('text', {
        x: cx, y: cy + 4, 'text-anchor': 'middle', 'font-size': '11', 'font-weight': '700', fill: '#a93226'
      });
      t.textContent = '封';
      this.radarGroup.appendChild(t);
    }
    for (const [r, c] of radar.escapeSquares || []) {
      const cx = this.viewX(c), cy = this.viewY(r);
      this.radarGroup.appendChild(this.createSVG('circle', {
        cx, cy, r: 16,
        fill: 'rgba(217, 140, 26, 0.22)',
        stroke: '#d48a1f',
        'stroke-width': 2.5,
        'stroke-dasharray': '5 3'
      }));
      const t = this.createSVG('text', {
        x: cx, y: cy + 4, 'text-anchor': 'middle', 'font-size': '10', 'font-weight': '700', fill: '#8c5308'
      });
      t.textContent = '缺口';
      this.radarGroup.appendChild(t);
    }

    // Level >= 2: Highlight ONLY the key attacking piece (without giving away its destination!)
    if (level >= 2 && radar.keyPiece) {
      const cx = this.viewX(radar.keyPiece.col), cy = this.viewY(radar.keyPiece.row);
      this.radarGroup.appendChild(this.createSVG('circle', {
        cx, cy, r: PIECE_R + 6,
        fill: 'rgba(49, 95, 81, 0.15)',
        stroke: '#1f8a65',
        'stroke-width': 3.5
      }));
      const tag = this.createSVG('text', {
        x: cx, y: cy - PIECE_R - 8, 'text-anchor': 'middle', 'font-size': '11', 'font-weight': '700', fill: '#196f51'
      });
      tag.textContent = '发动子';
      this.radarGroup.appendChild(tag);
    }
  }

  toggleUserMark(r, c, color = 'teal') {
    const idx = this.userMarks.findIndex(m => m.r === r && m.c === c);
    if (idx >= 0) {
      if (this.userMarks[idx].color === color) this.userMarks.splice(idx, 1);
      else this.userMarks[idx].color = color;
    } else {
      this.userMarks.push({ r, c, color });
    }
    this.renderUserAnnotations();
  }

  toggleUserArrow(fromR, fromC, toR, toC, color = 'teal') {
    const idx = this.userArrows.findIndex(a => a.fromR === fromR && a.fromC === fromC && a.toR === toR && a.toC === toC);
    if (idx >= 0) {
      if (this.userArrows[idx].color === color) this.userArrows.splice(idx, 1);
      else this.userArrows[idx].color = color;
    } else {
      this.userArrows.push({ fromR, fromC, toR, toC, color });
    }
    this.renderUserAnnotations();
  }

  clearUserAnnotations() {
    if (!this.userMarks.length && !this.userArrows.length) return;
    this.userMarks = [];
    this.userArrows = [];
    this.renderUserAnnotations();
  }

  renderUserAnnotations() {
    if (!this.userMarkGroup) return;
    this.userMarkGroup.replaceChildren();
    const palette = {
      teal: { stroke: 'rgba(49, 95, 81, 0.86)', fill: 'rgba(49, 95, 81, 0.14)', marker: 'arrowhead-user-teal' },
      red: { stroke: 'rgba(192, 57, 43, 0.86)', fill: 'rgba(192, 57, 43, 0.14)', marker: 'arrowhead-user-red' },
      gold: { stroke: 'rgba(185, 145, 83, 0.9)', fill: 'rgba(185, 145, 83, 0.16)', marker: 'arrowhead-user-gold' }
    };
    for (const m of this.userMarks) {
      const style = palette[m.color] || palette.teal;
      this.userMarkGroup.appendChild(this.createSVG('circle', {
        cx: this.viewX(m.c), cy: this.viewY(m.r), r: PIECE_R + 2,
        fill: style.fill, stroke: style.stroke, 'stroke-width': 3
      }));
    }
    for (const a of this.userArrows) {
      const style = palette[a.color] || palette.teal;
      const x1 = this.viewX(a.fromC), y1 = this.viewY(a.fromR);
      const x2 = this.viewX(a.toC), y2 = this.viewY(a.toR);
      const dx = x2 - x1, dy = y2 - y1, len = Math.sqrt(dx * dx + dy * dy);
      if (!len) continue;
      const shorten = PIECE_R - 4;
      this.userMarkGroup.appendChild(this.createSVG('line', {
        x1: x1 + (dx / len) * shorten, y1: y1 + (dy / len) * shorten,
        x2: x2 - (dx / len) * shorten, y2: y2 - (dy / len) * shorten,
        stroke: style.stroke, 'stroke-width': 6, 'stroke-linecap': 'round',
        'marker-end': `url(#${style.marker})`
      }));
    }
  }

  createSVG(tag, attrs) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [key, val] of Object.entries(attrs)) {
      el.setAttribute(key, val);
    }
    return el;
  }
}
