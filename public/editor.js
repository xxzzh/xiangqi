// Visual Xiangqi Board Editor for custom endgames, tactics, and FEN analysis.
class XiangqiEditor {
  constructor(trainer) {
    this.trainer = trainer;
    this.svgEl = document.getElementById('editor-svg');
    if (!this.svgEl) return;
    this.boardView = new XiangqiBoard(this.svgEl);
    this.selectedPiece = 'R'; // piece char or 'erase'
    this.turn = 'w';
    this.bind();
    this.loadFen(START_FEN);
  }

  bind() {
    this.svgEl.addEventListener('click', e => this.handleBoardClick(e, false));
    this.svgEl.addEventListener('contextmenu', e => {
      e.preventDefault();
      this.handleBoardClick(e, true);
    });

    const palette = document.getElementById('editor-palette');
    if (palette) {
      palette.addEventListener('click', e => {
        const btn = e.target.closest('[data-piece]');
        if (!btn) return;
        this.selectedPiece = btn.dataset.piece;
        this.renderPalette();
      });
    }

    const byId = id => document.getElementById(id);
    if (byId('btn-editor-start')) byId('btn-editor-start').onclick = () => this.loadFen(START_FEN);
    if (byId('btn-editor-kings')) byId('btn-editor-kings').onclick = () => this.loadFen('4k4/9/9/9/9/9/9/9/9/4K4 w - - 0 1');
    if (byId('btn-editor-clear')) byId('btn-editor-clear').onclick = () => this.clearBoard();
    if (byId('editor-turn')) {
      byId('editor-turn').onchange = () => {
        this.turn = byId('editor-turn').value === 'b' ? 'b' : 'w';
        this.syncStatus();
      };
    }
    if (byId('editor-fen')) {
      byId('editor-fen').onchange = () => {
        const val = byId('editor-fen').value.trim();
        if (val) this.loadFen(val, false);
      };
    }
    if (byId('btn-editor-copy-fen')) {
      byId('btn-editor-copy-fen').onclick = () => {
        const fen = boardToFEN(this.boardView.board, this.turn);
        navigator.clipboard?.writeText(fen).then(
          () => this.trainer.toast('已复制当前 FEN 到剪贴板。'),
          () => this.trainer.toast('当前 FEN 已显示在输入框中，可手动复制。')
        );
      };
    }
    if (byId('btn-editor-analyze')) byId('btn-editor-analyze').onclick = () => this.launch('free');
    if (byId('btn-editor-spar')) byId('btn-editor-spar').onclick = () => this.launch('engine');
    if (byId('btn-editor-save')) byId('btn-editor-save').onclick = () => this.saveCustomPosition();
  }

  open(initialFen = null) {
    this.loadFen(initialFen || this.trainer.toFEN() || START_FEN);
    this.renderPalette();
    this.renderSavedList();
    document.getElementById('editor-dialog')?.showModal();
  }

  loadFen(fen, updateInput = true) {
    try {
      const g = new XiangqiRules(fen);
      this.boardView.board = g.board.map(row => [...row]);
      this.turn = g.turn;
      if (document.getElementById('editor-turn')) document.getElementById('editor-turn').value = this.turn;
      this.boardView.drawPieces();
      this.syncStatus(updateInput);
    } catch (err) {
      const st = document.getElementById('editor-status');
      if (st) { st.className = 'editor-status error'; st.textContent = 'FEN 格式有误：' + err.message; }
    }
  }

  clearBoard() {
    this.boardView.board = Array.from({ length: 10 }, () => Array(9).fill(null));
    this.boardView.drawPieces();
    this.syncStatus();
  }

  handleBoardClick(e, eraseOnly) {
    const rect = this.svgEl.getBoundingClientRect();
    const col = Math.round(((e.clientX - rect.left) * BOARD_WIDTH / rect.width - MARGIN_X) / CELL);
    const row = Math.round(((e.clientY - rect.top) * BOARD_HEIGHT / rect.height - MARGIN_Y) / CELL);
    if (row < 0 || row > 9 || col < 0 || col > 8) return;

    const current = this.boardView.board[row][col];
    if (eraseOnly || this.selectedPiece === 'erase') {
      this.boardView.board[row][col] = null;
    } else if (current === this.selectedPiece) {
      this.boardView.board[row][col] = null;
    } else {
      // If placing a King, move existing King of same color to avoid duplicate Kings.
      if (this.selectedPiece === 'K' || this.selectedPiece === 'k') {
        for (let r = 0; r < 10; r++) {
          for (let c = 0; c < 9; c++) {
            if (this.boardView.board[r][c] === this.selectedPiece) this.boardView.board[r][c] = null;
          }
        }
      }
      this.boardView.board[row][col] = this.selectedPiece;
    }
    this.boardView.drawPieces();
    this.syncStatus();
  }

  renderPalette() {
    const palette = document.getElementById('editor-palette');
    if (!palette) return;
    for (const btn of palette.querySelectorAll('[data-piece]')) {
      btn.classList.toggle('active', btn.dataset.piece === this.selectedPiece);
    }
  }

  syncStatus(updateInput = true) {
    const fen = boardToFEN(this.boardView.board, this.turn);
    if (updateInput && document.getElementById('editor-fen')) {
      document.getElementById('editor-fen').value = fen;
    }
    const check = validateCustomPosition(this.boardView.board, this.turn);
    const st = document.getElementById('editor-status');
    if (st) {
      if (check.ok) {
        st.className = 'editor-status ok';
        st.textContent = check.warning ? `✅ 局面合法（${check.warning}）` : '✅ 局面合法，可用于皮卡鱼拆棋、实战或收藏。';
      } else {
        st.className = 'editor-status error';
        st.textContent = `❌ ${check.error}`;
      }
    }
    for (const id of ['btn-editor-analyze', 'btn-editor-spar', 'btn-editor-save']) {
      const btn = document.getElementById(id);
      if (btn) btn.disabled = !check.ok;
    }
    return check;
  }

  launch(mode) {
    const check = this.syncStatus(false);
    if (!check.ok) return;
    document.getElementById('editor-dialog')?.close();
    this.trainer.startCustomPosition(check.fen, mode, document.getElementById('editor-title')?.value.trim() || '');
  }

  saveCustomPosition() {
    const check = this.syncStatus(false);
    if (!check.ok) return;
    const titleEl = document.getElementById('editor-title');
    const noteEl = document.getElementById('editor-note');
    const title = titleEl?.value.trim() || `自定义局面 ${new Date().toLocaleDateString('zh-CN')}`;
    const note = noteEl?.value.trim() || '';
    this.trainer.addCustomPosition({ title, fen: check.fen, note });
    if (titleEl) titleEl.value = '';
    if (noteEl) noteEl.value = '';
    this.renderSavedList();
  }

  renderSavedList() {
    const list = document.getElementById('custom-positions-list');
    if (!list) return;
    list.replaceChildren();
    const items = this.trainer.customPositions || [];
    if (!items.length) {
      const p = document.createElement('p');
      p.className = 'subtle';
      p.textContent = '还没有收藏自定义摆局。把书上或视频里看到的残局摆出来点“存为自定义习题”即可长期保存。';
      list.appendChild(p);
      return;
    }
    for (const item of items) {
      const row = document.createElement('article');
      row.className = 'mistake-item';
      const head = document.createElement('div');
      head.className = 'mistake-item-head';
      const title = document.createElement('strong');
      title.textContent = item.title;
      const side = document.createElement('span');
      side.className = 'status-tag mastered';
      side.textContent = item.fen.split(' ')[1] === 'b' ? '黑先' : '红先';
      head.append(title, side);

      const note = document.createElement('p');
      note.className = 'subtle';
      note.textContent = item.note || item.fen;

      const actions = document.createElement('div');
      actions.className = 'mistake-actions';
      const btnFree = document.createElement('button');
      btnFree.className = 'button primary small-btn';
      btnFree.type = 'button';
      btnFree.textContent = '🔍 拆棋';
      btnFree.onclick = () => { document.getElementById('editor-dialog')?.close(); this.trainer.startCustomPosition(item.fen, 'free', item.title); };

      const btnSpar = document.createElement('button');
      btnSpar.className = 'button small-btn';
      btnSpar.type = 'button';
      btnSpar.textContent = '⚔ 实战';
      btnSpar.onclick = () => { document.getElementById('editor-dialog')?.close(); this.trainer.startCustomPosition(item.fen, 'engine', item.title); };

      const btnLoad = document.createElement('button');
      btnLoad.className = 'text-button';
      btnLoad.type = 'button';
      btnLoad.textContent = '载入编辑';
      btnLoad.onclick = () => this.loadFen(item.fen);

      const btnDel = document.createElement('button');
      btnDel.className = 'text-button';
      btnDel.type = 'button';
      btnDel.textContent = '删除';
      btnDel.onclick = () => { this.trainer.removeCustomPosition(item.id); this.renderSavedList(); };

      actions.append(btnFree, btnSpar, btnLoad, btnDel);
      row.append(head, note, actions);
      list.appendChild(row);
    }
  }
}
