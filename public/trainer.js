const $ = id => document.getElementById(id);
const TRAINING_BOOKS = OPENING_COURSES.map(course => ({
  id: course.id,
  title: course.title,
  description: course.description,
  fen: course.fen,
  moves: course.moves
}));

class XiangqiTrainer extends XiangqiBoard {
  constructor() {
    super();
    this.rootFen = START_FEN;
    this.history = [];
    this.cursor = 0;
    this.evaluations = [];
    this.mode = 'engine';
    this.aiStrength = 'casual';
    this.handicap = 'none';
    this.customHandicap = { w: [], b: [] };
    this.humanSide = 'w';
    this.ms = 1500;
    this.paused = false;
    this.soundEnabled = true;
    this.requestId = 0;
    this.engineReady = false;
    this.gameOver = false;
    this.currentEval = null;
    this.lastData = null;
    this.books = [...TRAINING_BOOKS];
    this.book = this.books[0];
    this.mistakes = [];
    this.practiceReturn = null;
    this.activeMistakeId = null;
    this.mistakeFeedback = null;
    this.mistakeScoredPly = null;
    this.activeDrillId = null;
    this.drillStatus = null;
    this.drillMessage = '';
    this.drillHintShown = false;
    this.drillProgress = {};
    this.referenceIndex = null;
    this.hintsVisible = false;
    this.courseId = null;
    this.courseVariationId = null;
    this.courseFinished = false;
    this.courseDepartureSeen = false;
    this.courseProgress = {};
    this.lessonRevealKey = null;
    this.thinkingEnabled = true;
    this.thinkStop = null;
    this.thinkingAcknowledged = [];
    this.blunderBrakeEnabled = true;
    this.blunderStop = null;
    this.blunderBypassedKey = null;
    this.drillFilter = 'all';
    this.activeEndgameId = null;
    this.endgameTipShown = false;
    this.endgameSolvedThisRun = false;
    this.endgameProgress = {};
    this.gameRecords = [];
    this.dailyActivity = null;
    this.customPositions = [];
    this.moveNotes = {};
    this.timeControl = 'none';
    this.clockMs = { w: 0, b: 0 };
    this.clockTickTimer = null;
    this.clockLastTick = null;
    this.flaggedSide = null;
    this.rightDragStart = null;
    this.sessionId = 'g-' + Date.now();
    this.bookGuideArrow = true;
    this.demoSpeed = 1000;
    this.demoMode = null;
    this.demoPlaying = false;
    this.demoTimer = null;
    this.preview = null;
    this.batchReview = null;
    this.gameTree = null;
    this.treeNodeIds = [];
    this.repertoire = [];
    this.activeRepertoire = null;
    this.rushState = null;
    this.rushStats = { bestScore: 0, bestStreak: 0, totalRuns: 0 };
    this.guessState = null;
    this.masterProgress = {};
    this.guessSideChoice = 'w';
    this.exploreSession = null;
    this.lastExploreReport = null;
    this.arenaState = null;
    this.arenaTimer = null;
    this.physicalCameraActive = false;
    this.glossaryCategory = 'all';
    this.glossaryQuery = '';
    this.glossaryDemoArrow = null;
    this.leftTab = 'play';
    this.reviewTab = 'explain';
    this.focusMode = false;
    this._lastModeSig = 'none';
    this.glossaryDemoTimer = null;
    this.radarLevel = 0;

    this.loadCourseProgress();
    this.loadDrillProgress();
    this.loadEndgameProgress();
    this.loadGrowthData();
    this.loadCustomPositions();
    this.loadV15Data();
    this.loadMistakes();
    this.restore();
    if (typeof SoundFX !== 'undefined') SoundFX.enabled = this.soundEnabled;
    this.drawBoard();
    this.populateBooks();
    this.bind();
    this.editor = typeof XiangqiEditor === 'function' ? new XiangqiEditor(this) : null;
    this.vision = typeof XiangqiVisionController === 'function' ? new XiangqiVisionController(this) : null;
    this.render();
    this.connectEngine();
    this.syncStudyFromServer();
  }

  toast(text) {
    const el = $('toast');
    if (!el) return;
    el.textContent = text;
    el.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => { el.hidden = true; }, 4500);
  }

  playSound(kind) {
    if (!this.soundEnabled || typeof SoundFX === 'undefined') return;
    SoundFX[kind]?.();
  }

  populateBooks() {
    $('book-select').replaceChildren(...this.books.map(book => {
      const el = document.createElement('option');
      el.value = book.id;
      el.textContent = book.title;
      return el;
    }));
    $('book-select').value = this.book.id;
    this.describeBook();
    $('mode').value = this.mode;
    if ($('ai-strength')) $('ai-strength').value = this.aiStrength;
    if ($('handicap')) $('handicap').value = this.handicap;
    this.renderHandicapControls();
    this.updateStrengthHint();
    $('side').value = this.humanSide;
    $('think-time').value = String(this.ms);
    if ($('time-control')) $('time-control').value = this.timeControl;
    $('show-hints').checked = this.hintsVisible;
    $('critical-enabled').checked = this.thinkingEnabled;
    if ($('blunder-brake')) $('blunder-brake').checked = this.blunderBrakeEnabled;
    if ($('book-guide-arrow')) $('book-guide-arrow').checked = this.bookGuideArrow;
    if ($('demo-speed')) $('demo-speed').value = String(this.demoSpeed);
    this.renderSoundButton();
  }

  currentHandicapFen() {
    if (typeof handicapFen !== 'function') return START_FEN;
    return handicapFen(this.handicap, this.humanSide, this.customHandicap);
  }

  renderHandicapControls() {
    const box = $('custom-handicap-box');
    const summary = $('handicap-summary');
    if (summary && typeof describeHandicap === 'function') {
      summary.textContent = `开盘子力：${describeHandicap({
        preset: this.handicap,
        humanSide: this.humanSide,
        redSlots: this.customHandicap?.w,
        blackSlots: this.customHandicap?.b
      })}`;
    }
    if (!box) return;
    box.hidden = this.handicap !== 'custom';
    if (this.handicap !== 'custom' || typeof HANDICAP_SLOTS === 'undefined') return;
    const renderRow = (side, containerId) => {
      const wrap = $(containerId);
      if (!wrap) return;
      wrap.replaceChildren();
      const chosen = new Set(this.customHandicap?.[side] || []);
      for (const slot of HANDICAP_SLOTS[side]) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `handicap-chip ${side === 'b' ? 'black' : ''} ${chosen.has(slot.id) ? 'active' : ''}`;
        btn.textContent = slot.label;
        btn.title = chosen.has(slot.id) ? `点击恢复${slot.label}` : `点击开盘让掉${slot.label}`;
        btn.onclick = () => {
          const cur = this.customHandicap[side] || [];
          const otherSide = side === 'w' ? 'b' : 'w';
          const adding = !cur.includes(slot.id);
          if (adding && slot.id === 'p_5' && (this.customHandicap[otherSide] || []).includes('p_5')) {
            this.toast('为防将帅照面，红「五路中兵」与黑「5路中卒」不能同时让掉，请至少保留一枚。');
            return;
          }
          this.customHandicap[side] = adding ? [...cur, slot.id] : cur.filter(x => x !== slot.id);
          this.renderHandicapControls();
          if (!this.history.length && this.mode !== 'book') {
            this.rootFen = this.currentHandicapFen();
            this.parseFEN(this.rootFen);
            this.evaluations = [];
            this.currentEval = null;
            this.cancelAnalysis();
            this.render();
            this.requestAnalysis();
          }
          this.persist();
        };
        wrap.appendChild(btn);
      }
    };
    renderRow('w', 'handicap-red-chips');
    renderRow('b', 'handicap-black-chips');
  }

  updateStrengthHint() {
    const hintEl = $('strength-hint');
    if (!hintEl || typeof SPARRING_STRENGTHS === 'undefined') return;
    hintEl.textContent = SPARRING_STRENGTHS[this.aiStrength]?.hint || '';
  }

  renderSoundButton() {
    const btn = $('btn-sound');
    if (!btn) return;
    btn.textContent = this.soundEnabled ? '🔊 音效开' : '🔇 音效关';
    btn.setAttribute('aria-pressed', String(this.soundEnabled));
  }

  describeBook() {
    const book = this.books.find(b => b.id === $('book-select').value);
    const course = OPENING_COURSES.find(c => c.id === book?.id);
    const progress = this.courseProgress?.[book?.id];
    const varNote = course?.variations?.length ? `（含 ${course.variations.length} 条常见变招与应对）` : '';
    $('book-description').textContent = (book?.description || '导入的主线，可执红或执黑练习。') +
      varNote + (progress ? ` 已完成演练 ${progress.completions} 次。` : '');
    $('btn-course').disabled = !course;
  }

  bind() {
    this.svgEl.addEventListener('click', e => this.clickBoard(e));
    this.svgEl.addEventListener('contextmenu', e => e.preventDefault());
    this.svgEl.addEventListener('mousedown', e => {
      if (e.button !== 2) return;
      const pt = this.boardCoordsFromEvent(e);
      if (pt) this.rightDragStart = pt;
    });
    this.svgEl.addEventListener('mouseup', e => {
      if (e.button !== 2 || !this.rightDragStart) return;
      const end = this.boardCoordsFromEvent(e);
      const start = this.rightDragStart;
      this.rightDragStart = null;
      if (!end) return;
      const color = e.shiftKey ? 'red' : e.altKey ? 'gold' : 'teal';
      if (start.r === end.r && start.c === end.c) this.toggleUserMark?.(end.r, end.c, color);
      else this.toggleUserArrow?.(start.r, start.c, end.r, end.c, color);
    });
    if ($('btn-editor')) $('btn-editor').onclick = () => this.editor?.open();
    if ($('btn-glossary')) {
      $('btn-glossary').onclick = () => {
        this.renderGlossaryDialog();
        $('glossary-dialog')?.showModal();
      };
    }
    if ($('glossary-search')) {
      $('glossary-search').oninput = e => {
        this.glossaryQuery = e.target.value || '';
        this.renderGlossaryDialog();
      };
    }
    if ($('glossary-tabs')) {
      $('glossary-tabs').addEventListener('click', e => {
        const btn = e.target.closest('[data-glossary-cat]');
        if (!btn) return;
        this.glossaryCategory = btn.dataset.glossaryCat || 'all';
        this.renderGlossaryDialog();
      });
    }
    if ($('btn-lab')) {
      $('btn-lab').onclick = () => {
        $('lab-dialog')?.showModal();
        this.vision?.redrawPhoto();
        this.renderExploreUI();
        this.renderArenaHistory();
        this.refreshLanInfo();
      };
    }
    if ($('lab-tabs')) {
      $('lab-tabs').addEventListener('click', e => {
        const tab = e.target.closest('[data-lab-tab]');
        if (!tab) return;
        const target = tab.dataset.labTab;
        for (const btn of $('lab-tabs').querySelectorAll('[data-lab-tab]')) {
          btn.classList.toggle('active', btn.dataset.labTab === target);
        }
        for (const pane of $('lab-dialog')?.querySelectorAll('[data-lab-pane]') || []) {
          pane.hidden = pane.dataset.labPane !== target;
        }
        if (target === 'photo') this.vision?.redrawPhoto();
        if (target === 'mobile') this.refreshLanInfo();
      });
    }
    if ($('btn-explore-start')) $('btn-explore-start').onclick = () => this.startExploreTree();
    if ($('btn-explore-stop')) $('btn-explore-stop').onclick = () => this.finishExploreTree(true);
    if ($('btn-explore-load')) $('btn-explore-load').onclick = () => this.loadExploreIntoReader();
    if ($('btn-explore-pgn')) $('btn-explore-pgn').onclick = () => this.exportExplorePGN();
    if ($('btn-explore-json')) $('btn-explore-json').onclick = () => this.exportExploreJSON();
    if ($('btn-arena-start')) $('btn-arena-start').onclick = () => this.startArena();
    if ($('btn-arena-toggle')) $('btn-arena-toggle').onclick = () => this.toggleArenaPause();
    if ($('btn-arena-takeover')) $('btn-arena-takeover').onclick = () => this.takeoverFromArena();
    if ($('btn-arena-stop')) $('btn-arena-stop').onclick = () => this.stopArena();
    if ($('btn-cam-detect-quick')) $('btn-cam-detect-quick').onclick = () => this.vision?.detectAndCommitStep();
    if ($('btn-cam-stop-quick')) $('btn-cam-stop-quick').onclick = () => this.vision?.stopCamera();
    if ($('btn-repertoire')) $('btn-repertoire').onclick = () => { this.renderRepertoireDialog(); $('repertoire-dialog')?.showModal(); };
    if ($('btn-masters')) $('btn-masters').onclick = () => { this.renderMasterDialog(); $('master-dialog')?.showModal(); };
    if ($('btn-rush')) $('btn-rush').onclick = () => this.startRush();
    if ($('btn-rush-retry')) $('btn-rush-retry').onclick = () => this.startRush();
    if ($('btn-rush-exit')) $('btn-rush-exit').onclick = () => this.returnToSession();
    if ($('btn-guess-reveal')) $('btn-guess-reveal').onclick = () => this.revealGuessMasterMove();
    if ($('btn-guess-next')) $('btn-guess-next').onclick = () => this.startNextMasterGame();
    if ($('btn-guess-exit')) $('btn-guess-exit').onclick = () => this.returnToSession();
    if ($('btn-guess-current')) $('btn-guess-current').onclick = () => this.startGuessMaster('current', this.guessSideChoice);
    if ($('master-dialog')) {
      for (const radio of $('master-dialog').querySelectorAll?.('input[name="guess-side"]') || []) {
        radio.onchange = () => { if (radio.checked) this.guessSideChoice = radio.value === 'b' ? 'b' : 'w'; };
      }
    }
    if ($('btn-add-course-repertoire')) $('btn-add-course-repertoire').onclick = () => this.addCourseToRepertoire();
    if ($('btn-rep-start-due')) $('btn-rep-start-due').onclick = () => this.startNextDueRepertoire();
    if ($('btn-rep-save-current')) $('btn-rep-save-current').onclick = () => this.addCurrentGameToRepertoire();
    if ($('btn-rep-hint')) $('btn-rep-hint').onclick = () => this.showRepertoireHint();
    if ($('btn-rep-next')) $('btn-rep-next').onclick = () => this.startNextDueRepertoire(this.activeRepertoire?.cardId);
    if ($('btn-rep-exit')) $('btn-rep-exit').onclick = () => this.returnToSession();
    if ($('time-control')) {
      $('time-control').onchange = () => {
        this.timeControl = $('time-control').value;
        this.persist();
      };
    }
    if ($('move-note-input')) {
      $('move-note-input').oninput = () => {
        const i = this.coachIndex();
        if (i < 0) return;
        const val = $('move-note-input').value.trim().slice(0, 300);
        if (val) this.moveNotes[i + 1] = val;
        else delete this.moveNotes[i + 1];
        this.persist();
      };
    }
    $('btn-new').onclick = () => this.startNew(false);
    if ($('btn-demo-book')) $('btn-demo-book').onclick = () => this.startBookDemo(true);
    $('btn-book').onclick = () => this.startNew(true);
    $('btn-course').onclick = () => this.startNew(true, true);
    if ($('book-guide-arrow')) {
      $('book-guide-arrow').onchange = () => {
        this.bookGuideArrow = $('book-guide-arrow').checked;
        this.renderAnalysis();
        this.persist();
      };
    }
    if ($('btn-demo-toggle')) $('btn-demo-toggle').onclick = () => this.toggleDemoPlay();
    if ($('btn-demo-restart')) $('btn-demo-restart').onclick = () => this.restartDemo();
    if ($('btn-demo-practice')) $('btn-demo-practice').onclick = () => this.switchDemoToPractice();
    if ($('demo-speed')) {
      $('demo-speed').onchange = () => {
        this.demoSpeed = Number($('demo-speed').value) || 1000;
        if (this.demoPlaying) { clearTimeout(this.demoTimer); this.scheduleDemoTick(); }
        this.renderDemoBanner();
        this.persist();
      };
    }
    if ($('btn-replay-auto')) $('btn-replay-auto').onclick = () => this.toggleHistoryReplay();
    $('btn-undo').onclick = () => this.undoRound();
    $('btn-retry').onclick = () => this.retryLastHuman();
    $('btn-flip').onclick = () => { this.flipped = !this.flipped; this.drawBoard(); this.renderBoard(); this.renderAnalysis(); this.persist(); };
    $('btn-pause').onclick = () => { this.paused = !this.paused; this.cancelAnalysis(); this.render(); this.requestAnalysis(); };
    if ($('btn-focus-mode')) {
      $('btn-focus-mode').onclick = () => this.toggleFocusMode();
    }
    if (document.querySelectorAll) {
      for (const btn of document.querySelectorAll('[data-setup-tab]')) {
        btn.onclick = () => this.setLeftTab(btn.dataset.setupTab);
      }
      for (const btn of document.querySelectorAll('[data-review-tab]')) {
        btn.onclick = () => this.setReviewTab(btn.dataset.reviewTab);
      }
    }
    if ($('btn-sound')) {
      $('btn-sound').onclick = () => {
        this.soundEnabled = !this.soundEnabled;
        if (typeof SoundFX !== 'undefined') SoundFX.enabled = this.soundEnabled;
        this.renderSoundButton();
        if (this.soundEnabled) this.playSound('move');
        this.persist();
      };
    }

    $('mode').onchange = () => {
      this.mode = $('mode').value;
      if (this.mode !== 'book') { this.courseId = null; this.courseVariationId = null; }
      this.thinkStop = null;
      this.exitPreview(false);
      this.cancelAnalysis();
      this.render();
      this.requestAnalysis();
      this.persist();
    };
    if ($('ai-strength')) {
      $('ai-strength').onchange = () => {
        this.aiStrength = $('ai-strength').value;
        this.updateStrengthHint();
        this.render();
        this.persist();
      };
    }
    if ($('handicap')) {
      $('handicap').onchange = () => {
        this.handicap = $('handicap').value;
        this.renderHandicapControls();
        if (!this.history.length && this.mode !== 'book' && !this.activeDrillId && !this.activeEndgameId && !this.rushState && !this.guessState && !this.activeRepertoire && !this.arenaState) {
          this.rootFen = this.currentHandicapFen();
          this.parseFEN(this.rootFen);
          this.evaluations = [];
          this.currentEval = null;
          this.cancelAnalysis();
          this.render();
          this.requestAnalysis();
        }
        this.persist();
      };
    }
    if ($('btn-handicap-clear')) {
      $('btn-handicap-clear').onclick = () => {
        this.customHandicap = { w: [], b: [] };
        this.renderHandicapControls();
        if (!this.history.length && this.mode !== 'book') {
          this.rootFen = this.currentHandicapFen();
          this.parseFEN(this.rootFen);
          this.render();
          this.requestAnalysis();
        }
        this.persist();
      };
    }
    $('side').onchange = () => {
      this.humanSide = $('side').value;
      this.thinkStop = null;
      this.cancelAnalysis();
      this.renderHandicapControls();
      if (!this.history.length && this.mode !== 'book' && this.handicap !== 'none') {
        this.rootFen = this.currentHandicapFen();
        this.parseFEN(this.rootFen);
        this.evaluations = [];
        this.currentEval = null;
      }
      this.render();
      this.considerCritical();
      this.requestAnalysis();
      this.persist();
    };
    $('think-time').onchange = () => { this.ms = Number($('think-time').value); this.cancelAnalysis(); this.requestAnalysis(); this.persist(); };
    $('book-select').onchange = () => this.describeBook();
    $('show-hints').onchange = () => {
      this.hintsVisible = $('show-hints').checked;
      if (this.thinkStop) this.thinkStop.engineHints = this.hintsVisible;
      this.renderAnalysis();
      this.persist();
    };

    $('btn-first').onclick = () => this.review(0);
    $('btn-prev').onclick = () => this.review(this.cursor - 1);
    $('btn-next').onclick = () => this.review(this.cursor + 1);
    $('btn-last').onclick = () => this.review(this.history.length);
    $('btn-continue').onclick = () => this.truncate(this.cursor);
    $('btn-import').onclick = () => { $('import-error').textContent = ''; $('import-dialog').showModal(); };
    $('record-file').onchange = async e => {
      const file = e.target.files[0];
      if (!file) return;
      if (/\.xqf$/i.test(file.name)) {
        if (file.size > 512000) { $('import-error').textContent = 'XQF 文件太大（上限 512KB）。'; return; }
        try {
          if (typeof parseXQF !== 'function') throw new Error('XQF 解析模块未加载');
          const buf = await file.arrayBuffer();
          const tree = parseXQF(new Uint8Array(buf));
          if ((this.history.length || this.practiceReturn) &&
              !window.confirm('导入 XQF 会替换当前练习和暂存的原局。继续吗？')) return;
          $('import-dialog')?.close();
          this.loadImportedTree(tree);
        } catch (err) {
          $('import-error').textContent = err.message;
        }
        e.target.value = '';
        return;
      }
      if (file.size > 200000) { $('import-error').textContent = '文件太大，请使用小于 200KB 的单局文本棋谱。'; return; }
      $('record-text').value = await file.text();
    };
    $('btn-import-confirm').onclick = () => this.importRecord();
    $('btn-export').onclick = () => this.exportRecord();
    if ($('btn-batch-review')) $('btn-batch-review').onclick = () => this.toggleBatchReview();

    $('btn-save-mistake').onclick = () => this.saveCurrentMistake();
    $('btn-coach-reference').onclick = () => {
      const index = this.coachIndex();
      this.referenceIndex = this.referenceIndex === index ? null : index;
      this.renderCoach();
    };
    if ($('btn-preview-reference')) {
      $('btn-preview-reference').onclick = () => {
        const index = this.coachIndex();
        const m = this.history[index], before = this.evaluations[index];
        const seq = before?.pv?.length ? before.pv : before?.bestMove ? [before.bestMove] : [];
        if (m && seq.length) this.startPreview(m.fen, seq, '当时推荐变化');
      };
    }

    $('btn-mistakes').onclick = () => { this.renderMistakes(); $('mistake-dialog').showModal(); };
    if ($('btn-practice-unmastered')) {
      $('btn-practice-unmastered').onclick = () => this.practiceNextMistake();
    }
    if ($('btn-next-mistake')) {
      $('btn-next-mistake').onclick = () => this.practiceNextMistake(this.activeMistakeId);
    }
    $('btn-return-session').onclick = () => this.returnToSession();

    if ($('btn-drill-next')) $('btn-drill-next').onclick = () => this.startNextDrill();
    if ($('btn-drill-list')) $('btn-drill-list').onclick = () => { this.renderDrillDialog(); $('drill-dialog').showModal(); };
    if ($('drill-filters')) {
      $('drill-filters').addEventListener('click', e => {
        const btn = e.target.closest('.filter-tab');
        if (!btn) return;
        this.drillFilter = btn.dataset.filter || 'all';
        this.renderDrillDialog();
      });
    }
    if ($('btn-drill-radar')) {
      $('btn-drill-radar').onclick = () => {
        this.radarLevel = (this.radarLevel + 1) % 4;
        this.renderMateRadar();
        this.renderAnalysis();
      };
    }
    if ($('btn-radar-l1')) $('btn-radar-l1').onclick = () => { this.radarLevel = 1; this.renderMateRadar(); this.renderAnalysis(); };
    if ($('btn-radar-l2')) $('btn-radar-l2').onclick = () => { this.radarLevel = 2; this.renderMateRadar(); this.renderAnalysis(); };
    if ($('btn-radar-l3')) $('btn-radar-l3').onclick = () => { this.radarLevel = 3; this.renderMateRadar(); this.renderAnalysis(); };
    if ($('btn-radar-off')) $('btn-radar-off').onclick = () => { this.radarLevel = 0; this.renderMateRadar(); this.renderAnalysis(); };
    if ($('btn-drill-hint')) $('btn-drill-hint').onclick = () => { this.drillHintShown = !this.drillHintShown; this.renderDrillPanel(); };
    if ($('btn-drill-retry')) $('btn-drill-retry').onclick = () => { if (this.activeDrillId) this.startDrill(this.activeDrillId); };
    if ($('btn-drill-advance')) $('btn-drill-advance').onclick = () => this.startNextDrill(this.activeDrillId);

    if ($('btn-endgame-list')) $('btn-endgame-list').onclick = () => { this.renderEndgameDialog(); $('endgame-dialog').showModal(); };
    if ($('btn-endgame-next-unsolved')) $('btn-endgame-next-unsolved').onclick = () => this.startNextEndgame();
    if ($('btn-endgame-tip')) $('btn-endgame-tip').onclick = () => { this.endgameTipShown = !this.endgameTipShown; this.renderEndgamePanel(); };
    if ($('btn-endgame-retry')) $('btn-endgame-retry').onclick = () => { if (this.activeEndgameId) this.startEndgame(this.activeEndgameId); };
    if ($('btn-endgame-next')) $('btn-endgame-next').onclick = () => this.startNextEndgame(this.activeEndgameId);

    if ($('btn-growth')) $('btn-growth').onclick = () => { this.renderGrowthDialog(); $('growth-dialog').showModal(); };
    if ($('blunder-brake')) {
      $('blunder-brake').onchange = () => {
        this.blunderBrakeEnabled = $('blunder-brake').checked;
        if (!this.blunderBrakeEnabled) this.blunderStop = null;
        this.render();
        this.persist();
      };
    }
    if ($('btn-blunder-undo')) {
      $('btn-blunder-undo').onclick = () => {
        const target = Math.max(0, this.cursor - 1);
        this.blunderStop = null;
        this.truncate(target);
      };
    }
    if ($('btn-blunder-ref')) {
      $('btn-blunder-ref').onclick = () => {
        if (!this.blunderStop) return;
        this.referenceIndex = this.blunderStop.index;
        this.setReviewTab('explain');
        this.renderCoach();
      };
    }
    if ($('btn-blunder-continue')) {
      $('btn-blunder-continue').onclick = () => this.continuePastBlunder();
    }

    if ($('btn-preview-prev')) $('btn-preview-prev').onclick = () => this.stepPreview(-1);
    if ($('btn-preview-next')) $('btn-preview-next').onclick = () => this.stepPreview(1);
    if ($('btn-preview-exit')) $('btn-preview-exit').onclick = () => this.exitPreview();

    if ($('score-chart')) {
      $('score-chart').addEventListener('click', e => {
        if (!this.history.length) return;
        const rect = $('score-chart').getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 500;
        const ply = Math.max(0, Math.min(this.history.length, Math.round(((x - 5) / 490) * this.history.length)));
        this.review(ply);
      });
    }

    $('critical-enabled').onchange = () => {
      this.thinkingEnabled = $('critical-enabled').checked;
      this.thinkStop = null;
      this.render();
      this.considerCritical(this.lastData);
      this.persist();
    };
    $('btn-think-continue').onclick = () => this.releaseThinking();
    $('btn-think-hint').onclick = () => { if (this.thinkStop) { this.thinkStop.revealed = true; this.renderThinking(); this.persist(); } };
    $('btn-think-engine').onclick = () => {
      if (this.thinkStop) this.thinkStop.engineHints = true;
      this.hintsVisible = true;
      $('show-hints').checked = true;
      this.setReviewTab('engine');
      this.renderAnalysis();
      this.persist();
    };
    $('btn-course-demo').onclick = () => {
      const key = this.decisionKey();
      this.lessonRevealKey = this.lessonRevealKey === key ? null : key;
      this.renderCourse();
    };
    $('btn-course-rewind').onclick = () => {
      const state = this.courseState();
      if (state) { this.courseDepartureSeen = false; this.truncate(state.matched); }
    };
    if ($('btn-branch-mainline')) {
      $('btn-branch-mainline').onclick = () => this.returnToCourseMainline();
    }
    $('btn-course-finish').onclick = () => {
      this.stopDemo(false);
      this.courseId = null;
      this.courseVariationId = null;
      this.courseFinished = false;
      this.thinkStop = null;
      this.paused = false;
      this.mode = 'engine';
      $('mode').value = 'engine';
      this.render();
      this.requestAnalysis();
      this.persist();
    };

    window.addEventListener('beforeunload', () => this.persist());
    document.addEventListener('keydown', e => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName) ||
          $('import-dialog')?.open || $('mistake-dialog')?.open || $('drill-dialog')?.open ||
          $('endgame-dialog')?.open || $('growth-dialog')?.open || $('editor-dialog')?.open ||
          $('master-dialog')?.open || $('repertoire-dialog')?.open || $('lab-dialog')?.open || $('glossary-dialog')?.open) return;
      if (e.key === 'Escape' && this.preview) { e.preventDefault(); this.exitPreview(); return; }
      if (e.key === ' ' && this.demoMode) { e.preventDefault(); this.toggleDemoPlay(); return; }
      if (this.preview) {
        if (e.key === 'ArrowLeft') { e.preventDefault(); this.stepPreview(-1); }
        if (e.key === 'ArrowRight') { e.preventDefault(); this.stepPreview(1); }
        return;
      }
      if (e.key === 'ArrowLeft') { e.preventDefault(); this.review(this.cursor - 1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); this.review(this.cursor + 1); }
    });
  }

  clearSpecialModes(keepTree = false) {
    if (this.rushState?.timer) clearInterval(this.rushState.timer);
    clearTimeout(this.arenaTimer);
    this.arenaTimer = null;
    clearTimeout(this.glossaryDemoTimer);
    this.glossaryDemoTimer = null;
    this.glossaryDemoArrow = null;
    this.radarLevel = 0;
    this.arenaState = null;
    if (this.exploreSession && !this.exploreSession.finishedAt) this.exploreSession.stopped = true;
    this.exploreSession = null;
    this.rushState = null;
    this.guessState = null;
    this.activeRepertoire = null;
    this.activeMistakeId = null;
    this.mistakeFeedback = null;
    this.mistakeScoredPly = null;
    this.activeDrillId = null;
    this.drillStatus = null;
    this.drillMessage = '';
    this.drillHintShown = false;
    this.activeEndgameId = null;
    this.endgameTipShown = false;
    this.endgameSolvedThisRun = false;
    this.blunderStop = null;
    this.blunderBypassedKey = null;
    if (!keepTree) {
      this.gameTree = null;
      this.treeNodeIds = [];
    }
  }

  startNew(useBook, guided = false, skipConfirm = false) {
    if (!skipConfirm && (this.history.length || this.practiceReturn) &&
        !window.confirm('开始新局会替换当前练习和暂存的原局。需要保留时，请先导出本局棋谱。继续吗？')) return;
    this.stopDemo(false);
    this.stopBatchReview(false);
    this.exitPreview(false);
    this.cancelAnalysis();
    this.practiceReturn = null;
    this.clearSpecialModes(false);
    this.sessionId = 'g-' + Date.now();
    this.referenceIndex = null;

    if (useBook) {
      const selected = this.books.find(b => b.id === $('book-select')?.value);
      if (selected) this.book = selected;
      this.mode = 'book';
      if ($('mode')) $('mode').value = 'book';
    }
    this.courseId = guided && OPENING_COURSES.some(c => c.id === this.book.id) ? this.book.id : null;
    this.courseVariationId = null;
    this.courseFinished = false;
    this.courseDepartureSeen = false;
    this.thinkStop = null;
    this.thinkingAcknowledged = [];
    this.lessonRevealKey = null;

    if (this.mode === 'book') {
      this.rootFen = this.book.fen;
    } else {
      this.rootFen = this.currentHandicapFen();
    }

    this.history = [];
    this.cursor = 0;
    this.evaluations = [];
    this.moveNotes = {};
    this.currentEval = null;
    this.lastData = null;
    this.paused = false;
    this.clearUserAnnotations?.();
    this.resetClock();
    this.parseFEN(this.rootFen);
    this.render();
    this.requestAnalysis();
    this.persist();
  }

  boardCoordsFromEvent(e) {
    const rect = this.svgEl.getBoundingClientRect();
    let col = Math.round(((e.clientX - rect.left) * BOARD_WIDTH / rect.width - MARGIN_X) / CELL);
    let row = Math.round(((e.clientY - rect.top) * BOARD_HEIGHT / rect.height - MARGIN_Y) / CELL);
    if (this.flipped) { col = 8 - col; row = 9 - row; }
    if (row < 0 || row > 9 || col < 0 || col > 8) return null;
    return { r: row, c: col };
  }

  bookMove() {
    const state = this.courseState();
    if (state) {
      if (state.status !== 'following' || this.cursor >= state.activeMoves.length) return null;
      const move = state.activeMoves[this.cursor];
      return this.legalMoves().includes(move) ? move : null;
    }
    if (this.mode !== 'book' || positionKey(this.rootFen) !== positionKey(this.book.fen) || this.cursor >= this.book.moves.length) return null;
    if (this.history.slice(0, this.cursor).some((m, i) => m.uci !== this.book.moves[i])) return null;
    const move = this.book.moves[this.cursor];
    return this.legalMoves().includes(move) ? move : null;
  }

  bookMessage() {
    const cState = this.courseState();
    const branchLabel = cState?.variation ? `${this.book.title} · ${cState.variation.title}` : this.book.title;
    if (this.demoMode === 'book') {
      return this.demoPlaying
        ? `自动演示打谱中 · ${branchLabel} · 第 ${this.cursor} / ${this.history.length} 手（每 ${(this.demoSpeed / 1000).toFixed(this.demoSpeed % 1000 === 0 ? 0 : 1)} 秒走一步）`
        : this.cursor >= this.history.length
          ? `自动演示已完成 · ${branchLabel}。点“我来动手练”即可亲自上手演练。`
          : `演示已暂停 · ${branchLabel} · 第 ${this.cursor} / ${this.history.length} 手。可查看皮卡鱼评分或继续播放。`;
    }
    if (this.demoMode === 'replay') {
      return this.demoPlaying
        ? `正在自动回放本局 · 第 ${this.cursor} / ${this.history.length} 手`
        : `自动回放已暂停 · 第 ${this.cursor} / ${this.history.length} 手`;
    }
    if (this.arenaState) {
      const s = typeof summarizeArena === 'function' ? summarizeArena(this.arenaState) : { redWins: 0, blackWins: 0, draws: 0 };
      return this.arenaState.over
        ? `🤖 AI 自动对弈测评完成：红胜 ${s.redWins} · 黑胜 ${s.blackWins} · 和 ${s.draws}`
        : `🤖 AI 自动对弈中（第 ${this.arenaState.currentGame}/${this.arenaState.totalGames} 局）· 红胜 ${s.redWins} 黑胜 ${s.blackWins} 和 ${s.draws}`;
    }
    if (this.rushState) {
      return this.rushState.over
        ? `⚡ 3分钟战术冲刺结束 · 本局得分 ${this.rushState.score}（最高连击 ${this.rushState.bestRunStreak}）`
        : `⚡ 战术冲刺进行中 · 已连闯 ${this.rushState.score} 题 · 剩余生命 ${'♥'.repeat(this.rushState.lives)}`;
    }
    if (this.guessState) {
      return this.guessState.done
        ? `🎯 猜大师完成 · ${this.guessState.title} · 综合得分 ${this.guessAverageScore()} 分`
        : `🎯 猜大师下一手 · ${this.guessState.title} · 轮到你猜${this.guessState.side === 'w' ? '红方' : '黑方'}招法`;
    }
    if (this.activeRepertoire) {
      const card = this.repertoire.find(c => c.id === this.activeRepertoire.cardId);
      return this.activeRepertoire.done
        ? `📚 武器库抽考完成 · ${card?.title || ''}（SM-2 复习周期已更新）`
        : `📚 武器库抽考 · ${card?.title || ''} · 不看提示走出你的准备招法`;
    }
    if (this.activeEndgameId) {
      const eg = this.currentEndgame();
      return eg ? `实用残局 · ${eg.title} · 第 ${Math.ceil(this.cursor / 2)} / ${eg.targetRounds} 回合（皮卡鱼防守中）` : '实用残局陪练中';
    }
    if (this.activeDrillId) {
      const drill = this.currentDrill();
      return drill ? `杀法战术 · ${drill.title}` : '杀法战术训练中';
    }
    if (cState?.status === 'complete') return cState.variation ? `变招“${cState.variation.title}”演练完成！可切回主线或继续实战。` : '本课演练已完成。查看课程要点后，点“从这里继续实战”继续练习。';
    if (this.mode !== 'book') {
      const hDesc = this.handicap !== 'none' && typeof describeHandicap === 'function'
        ? ` · ${describeHandicap({ preset: this.handicap, humanSide: this.humanSide, redSlots: this.customHandicap?.w, blackSlots: this.customHandicap?.b })}`
        : '';
      if (this.mode === 'free') return `自由分析${hDesc}：你可以操作双方；每次落子后自动重新评估。`;
      const label = typeof SPARRING_STRENGTHS !== 'undefined' ? SPARRING_STRENGTHS[this.aiStrength]?.label : '皮卡鱼陪练';
      return `${label || '引擎陪练'}${hDesc} · 教练评分始终使用全力标准。`;
    }
    if (cState?.variation && cState.status === 'following') {
      return `变招跟练中 · ${cState.variation.title} · 第 ${this.cursor + 1} / ${cState.activeMoves.length} 手`;
    }
    if (positionKey(this.rootFen) !== positionKey(this.book.fen) ||
        this.history.slice(0, Math.min(this.cursor, this.book.moves.length)).some((m, i) => m.uci !== this.book.moves[i])) {
      return '已偏离所选棋谱，皮卡鱼接手应招。可悔棋返回原谱。';
    }
    if (this.cursor >= this.book.moves.length) return '这条棋谱已练完，接下来由皮卡鱼继续陪练。';
    return `跟谱中 · ${this.book.title} · 第 ${this.cursor + 1} / ${this.book.moves.length} 手`;
  }

  clickBoard(e) {
    if (this.preview) { this.toast('当前处于变化推演模式，点“退出推演”返回实战。'); return; }
    if (this.demoMode) {
      if (this.demoPlaying) this.toggleDemoPlay();
      this.toast('当前处于自动演示模式，点“我来动手练”即可亲自走棋。');
      return;
    }
    if (this.batchReview) { this.toast('正在全盘复盘，请稍候或先取消复盘。'); return; }
    if (this.arenaState && !this.arenaState.over) { this.toast('AI 自动对弈进行中，可点右侧“暂停由我接管”。'); return; }
    if (this.exploreSession && !this.exploreSession.finishedAt) { this.toast('变招穷尽测评运行中，请先停止或等待完成。'); return; }
    if (this.blunderStop) { this.toast('教练已暂停，请先在右侧选择退回重想或继续下。'); return; }
    if (this.gameOver || this.thinkStop || this.cursor !== this.history.length) return;
    if (this.rushState && (this.rushState.over || this.turn !== 'w')) return;
    if (this.guessState && (this.guessState.done || this.turn !== this.guessState.side)) return;
    if (this.activeRepertoire && (this.activeRepertoire.done || this.turn !== this.activeRepertoire.side)) return;
    if (this.activeDrillId && (this.drillStatus === 'solved' || this.turn !== 'w')) return;
    if (!this.activeDrillId && !this.rushState && !this.guessState && !this.activeRepertoire && this.mode !== 'free' && (this.paused || this.turn !== this.humanSide)) return;

    const rect = this.svgEl.getBoundingClientRect();
    let col = Math.round(((e.clientX - rect.left) * BOARD_WIDTH / rect.width - MARGIN_X) / CELL);
    let row = Math.round(((e.clientY - rect.top) * BOARD_HEIGHT / rect.height - MARGIN_Y) / CELL);
    if (this.flipped) { col = 8 - col; row = 9 - row; }
    if (row < 0 || row > 9 || col < 0 || col > 8) return;

    const piece = this.board[row][col];
    if (this.selectedSquare) {
      const [r, c] = this.selectedSquare;
      if (r === row && c === col) { this.clearSelection(); return; }
      if (this.validMoves.some(([a, b]) => a === row && b === col)) {
        const uci = toUCI(r, c, row, col);
        if (this.rushState) this.handleRushMove(uci);
        else if (this.guessState) this.handleGuessMove(uci);
        else if (this.activeRepertoire) this.handleRepertoireMove(uci);
        else if (this.activeDrillId) this.handleDrillMove(uci);
        else this.commit(uci, 'human');
        return;
      }
    }
    this.clearSelection();
    if (piece && isRed(piece) === (this.turn === 'w')) this.selectSquare(row, col);
    else this.clearUserAnnotations?.();
  }

  commit(uci, source) {
    if (this.cursor !== this.history.length) return;
    if (source === 'human' && this.thinkStop) { this.toast('先完成思考停点，再继续落子。'); return; }
    try {
      const move = this.play(uci);
      move.source = source;
      this.clearUserAnnotations?.();
      this.radarLevel = 0;
      this.cancelAnalysis();
      this.history.push(move);
      this.cursor++;
      this.lastData = null;
      this.currentEval = null;

      if (this.timeControl !== 'none' && typeof TIME_CONTROLS !== 'undefined' && TIME_CONTROLS[this.timeControl]) {
        const movedSide = isRed(move.piece) ? 'w' : 'b';
        this.clockMs[movedSide] += TIME_CONTROLS[this.timeControl].incSec * 1000;
      }

      const checked = this.isKingExposed(this.turn === 'w' ? 'K' : 'k');
      this.playSound(checked ? 'check' : move.captured ? 'capture' : 'move');
      if (source === 'engine' && this.physicalCameraActive && this.vision) {
        this.vision.announceAiMove(move, checked);
      }

      if (this.courseId && !this.courseVariationId) {
        const autoState = this.courseState();
        if (autoState?.variation) {
          this.courseVariationId = autoState.variation.id;
          this.toast(`已识别常见变招：${autoState.variation.title}`);
        }
      }

      if (source === 'human' && this.activeMistakeId) {
        const entry = this.mistakes.find(m => m.id === this.activeMistakeId);
        if (entry && this.cursor === entry.moves.length + 1) {
          entry.attempts++;
          entry.lastPracticedAt = Date.now();
          this.mistakeScoredPly = null;
          if (typeof evaluateMistakeAttempt === 'function') {
            const verdict = evaluateMistakeAttempt(entry, uci, null);
            this.mistakeFeedback = verdict;
            if (verdict.status === 'passed') this.recordMistakeOutcome(entry, true);
          }
          this.bumpDailyActivity?.('mistakesPracticed');
          this.saveMistakes();
        }
      }

      this.render();
      this.considerCritical();
      this.persist();
      if (!this.gameOver && !this.activeDrillId) this.requestAnalysis();
    } catch (error) {
      this.toast(error.message);
    }
  }

  recordMistakeOutcome(entry, passed) {
    if (this.mistakeScoredPly === this.cursor) return;
    this.mistakeScoredPly = this.cursor;
    if (passed) {
      entry.streak = (entry.streak || 0) + 1;
      if (entry.streak >= 2) entry.mastered = true;
      this.playSound('success');
    } else {
      entry.streak = 0;
      this.playSound('wrong');
    }
    this.saveMistakes();
  }

  setPosition(index) {
    this.parseFEN(this.rootFen);
    for (const move of this.history.slice(0, index)) this.play(move.uci);
    this.cursor = index;
    this.currentEval = this.evaluations[index] || null;
    this.lastData = null;
  }

  review(index) {
    if (index < 0 || index > this.history.length) return;
    this.clearUserAnnotations?.();
    this.radarLevel = 0;
    this.stopDemo(Boolean(this.demoMode));
    this.stopBatchReview(false);
    this.exitPreview(false);
    this.thinkStop = null;
    this.blunderStop = null;
    this.blunderBypassedKey = null;
    this.lessonRevealKey = null;
    this.cancelAnalysis();
    this.paused = true;
    this.setPosition(index);
    this.render();
    if (!this.gameOver && !this.activeDrillId) this.requestAnalysis();
  }

  undoRound() {
    if (this.activeDrillId) { this.startDrill(this.activeDrillId); return; }
    if (!this.history.length) return;
    let index = this.cursor;
    if (this.mode === 'free') index = Math.max(0, index - 1);
    else { do { index--; } while (index > 0 && isRed(this.history[index].piece) !== (this.humanSide === 'w')); }
    index = Math.max(0, index);
    this.truncate(index);
  }

  retryLastHuman() {
    if (this.activeDrillId) { this.startDrill(this.activeDrillId); return; }
    for (let i = this.cursor - 1; i >= 0; i--) {
      if (this.history[i].source === 'human') { this.truncate(i); return; }
    }
  }

  truncate(index) {
    this.stopDemo(false);
    this.stopBatchReview(false);
    this.exitPreview(false);
    this.thinkStop = null;
    this.blunderStop = null;
    this.blunderBypassedKey = null;
    this.lessonRevealKey = null;
    this.mistakeFeedback = null;
    this.mistakeScoredPly = null;
    this.cancelAnalysis();
    this.setPosition(index);
    this.history = this.history.slice(0, index);
    this.evaluations = this.evaluations.slice(0, index + 1);
    for (const k of Object.keys(this.moveNotes || {})) { if (Number(k) > index) delete this.moveNotes[k]; }
    this.flaggedSide = null;
    this.clearUserAnnotations?.();
    this.radarLevel = 0;
    this.paused = false;
    this.render();
    this.considerCritical();
    if (!this.activeDrillId) this.requestAnalysis();
    this.persist();
  }

  cancelAnalysis() {
    this.requestId++;
    clearTimeout(this.replyTimer);
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ type: 'cancel' }));
  }

  connectEngine() {
    this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
    this.ws.onmessage = e => {
      const msg = JSON.parse(e.data);
      if (msg.type === 'status') {
        this.engineReady = msg.ready;
        $('engine-status').textContent = msg.ready ? '● 皮卡鱼已就绪' : '正在加载皮卡鱼…';
        if (msg.ready && !this.activeDrillId) this.requestAnalysis();
      } else if (msg.type === 'analysis') {
        this.onAnalysis(msg);
      } else if (msg.type === 'error') {
        $('engine-status').textContent = '引擎异常';
        $('eval-depth').textContent = '分析失败';
        if (this.batchReview) this.stopBatchReview(true);
        this.toast(msg.message);
      }
    };
    this.ws.onclose = () => {
      this.engineReady = false;
      this.cancelAnalysis();
      if (this.batchReview) this.stopBatchReview(false);
      $('engine-status').textContent = '连接已断开，正在重连…';
      setTimeout(() => this.connectEngine(), 3000);
    };
    this.ws.onerror = () => { $('engine-status').textContent = '无法连接本地引擎'; };
  }

  requestAnalysis() {
    if (!this.engineReady || this.ws?.readyState !== WebSocket.OPEN || this.gameOver || this.batchReview || this.activeDrillId || this.rushState || this.activeRepertoire || this.demoPlaying || (this.exploreSession && !this.exploreSession.finishedAt)) return;
    if (this.arenaState && (this.arenaState.paused || this.arenaState.over)) return;
    const id = ++this.requestId;
    $('eval-depth').textContent = '正在计算当前局面…';
    $('engine-status').textContent = '● 皮卡鱼计算中';
    this.ws.send(JSON.stringify({
      type: 'analyze',
      id,
      fen: this.rootFen,
      moves: this.history.slice(0, this.cursor).map(m => m.uci),
      ms: this.arenaState ? Math.min(this.ms, 500) : this.ms
    }));
  }

  onAnalysis(msg) {
    if (this.exploreSession && !this.exploreSession.finishedAt && msg.id === this.exploreSession.requestId) {
      this.onExploreAnalysis(msg);
      return;
    }
    if (this.batchReview && msg.id === this.batchReview.requestId) {
      this.onBatchAnalysis(msg);
      return;
    }
    if (msg.id !== this.requestId || msg.fen !== this.toFEN()) return;
    const line = msg.data.lines.find(l => l.multipv === 1);
    this.lastData = msg.data;
    if (line) {
      this.currentEval = {
        value: redScore(line, this.turn),
        type: line.scoreType,
        depth: line.depth,
        done: msg.done,
        bestMove: msg.data.bestmove || line.pv?.[0] || null,
        pv: (line.pv || []).slice(0, 8)
      };
      this.renderEvaluation();
      this.renderAnalysis();
      this.renderMateRadar?.();
    }
    if (!msg.done) return;

    $('engine-status').textContent = '● 皮卡鱼已就绪';
    if (line) {
      this.evaluations[this.cursor] = this.currentEval;
      if (this.activeMistakeId && typeof evaluateMistakeAttempt === 'function') {
        const entry = this.mistakes.find(m => m.id === this.activeMistakeId);
        if (entry && this.cursor === entry.moves.length + 1 && this.history[this.cursor - 1]?.source === 'human') {
          const verdict = evaluateMistakeAttempt(entry, this.history[this.cursor - 1].uci, this.currentEval);
          this.mistakeFeedback = verdict;
          if (verdict.status === 'passed' || verdict.status === 'retry') {
            this.recordMistakeOutcome(entry, verdict.status === 'passed');
          }
        }
      }
      this.captureMistakes();
      this.renderCoach();
      this.renderChart();
      this.renderHistory();
      this.persist();
    }
    this.considerCritical(msg.data);

    if (this.arenaState && !this.arenaState.paused && !this.arenaState.over && this.cursor === this.history.length && !this.gameOver) {
      this.scheduleArenaMove(msg.id, msg.fen, msg.data);
      return;
    }

    if (this.paused || this.thinkStop || this.blunderStop || this.mode === 'free' || this.activeDrillId ||
        this.turn === this.humanSide || this.cursor !== this.history.length || this.gameOver) return;

    if (this.blunderBrakeEnabled && !this.activeEndgameId && !this.demoMode && this.cursor > 0 && typeof shouldTriggerBlunderBrake === 'function') {
      const lastMove = this.history[this.cursor - 1];
      const beforeEval = this.evaluations[this.cursor - 1];
      const key = `${this.cursor}|${lastMove.uci}`;
      if (this.blunderBypassedKey !== key) {
        const brake = shouldTriggerBlunderBrake(lastMove, beforeEval, this.currentEval);
        if (brake.trigger) {
          this.blunderStop = { key, label: brake.label, message: brake.message, index: this.cursor - 1 };
          this.playSound('wrong');
          this.render();
          return;
        }
      }
    }

    this.scheduleAiReply(msg.id, msg.fen, msg.data);
  }

  scheduleAiReply(reqId, fen, data) {
    const bookMove = this.bookMove();
    const strength = this.activeEndgameId ? (this.aiStrength === 'master' ? 'master' : 'advanced') : this.aiStrength;
    const engineMove = typeof pickSparringMove === 'function'
      ? pickSparringMove(data.lines, data.bestmove, strength)
      : data.bestmove;
    const move = bookMove || engineMove;
    if (!move || move === '(none)' || move === '0000') {
      this.paused = true;
      this.render();
      this.toast('引擎没有给出可走着法，请检查终局或重复局面。');
      return;
    }
    this.replyTimer = setTimeout(() => {
      if (reqId === this.requestId && !this.paused && !this.blunderStop && fen === this.toFEN()) {
        this.commit(move, bookMove ? 'book' : 'engine');
      }
    }, 320);
  }

  continuePastBlunder() {
    if (!this.blunderStop) return;
    this.blunderBypassedKey = this.blunderStop.key;
    this.blunderStop = null;
    this.render();
    if (this.lastData && !this.gameOver && !this.paused && this.turn !== this.humanSide) {
      this.scheduleAiReply(this.requestId, this.toFEN(), this.lastData);
    } else {
      this.requestAnalysis();
    }
  }

  // ===== Book Auto-Demo & Game Auto-Replay =====
  startBookDemo(confirmReplace = true) {
    if (confirmReplace && !this.demoMode && (this.history.length || this.practiceReturn) &&
        !window.confirm('开始自动演示会替换当前练习和暂存的原局。需要保留时，请先导出本局棋谱。继续吗？')) return;
    const selectedId = $('book-select')?.value;
    if (selectedId) {
      const found = this.books.find(b => b.id === selectedId);
      if (found) this.book = found;
    }
    this.stopDemo(false);
    this.stopBatchReview(false);
    this.exitPreview(false);
    this.cancelAnalysis();

    this.practiceReturn = null;
    this.clearSpecialModes(this.book?.id === 'custom' && Boolean(this.gameTree));
    this.referenceIndex = null;
    this.mode = 'book';
    if ($('mode')) $('mode').value = 'book';
    this.courseId = OPENING_COURSES.some(c => c.id === this.book.id) ? this.book.id : null;
    this.courseVariationId = null;
    this.courseFinished = false;
    this.courseDepartureSeen = false;
    this.thinkStop = null;
    this.thinkingAcknowledged = [];
    this.lessonRevealKey = null;

    this.rootFen = this.book.fen;
    const g = new XiangqiRules(this.rootFen);
    this.history = this.book.moves.map(uci => ({ ...g.play(uci), source: 'book' }));
    this.cursor = 0;
    this.evaluations = [];
    this.currentEval = null;
    this.lastData = null;
    this.paused = true;
    this.parseFEN(this.rootFen);

    this.demoMode = 'book';
    this.demoPlaying = true;
    this.render();
    this.persist();
    this.scheduleDemoTick();
  }

  toggleHistoryReplay() {
    if (!this.history.length) { this.toast('当前棋谱为空，暂无可回放着法。'); return; }
    if (this.demoMode === 'replay' && this.demoPlaying) {
      this.toggleDemoPlay();
      return;
    }
    this.stopBatchReview(false);
    this.exitPreview(false);
    this.cancelAnalysis();
    this.thinkStop = null;
    this.paused = true;
    if (this.cursor >= this.history.length) this.setPosition(0);
    this.demoMode = 'replay';
    this.demoPlaying = true;
    this.render();
    this.scheduleDemoTick();
  }

  scheduleDemoTick() {
    clearTimeout(this.demoTimer);
    if (!this.demoPlaying || !this.demoMode) return;
    if (this.cursor >= this.history.length) {
      this.demoPlaying = false;
      this.render();
      if (!this.gameOver && !this.activeDrillId) this.requestAnalysis();
      return;
    }
    this.demoTimer = setTimeout(() => this.advanceDemo(), this.demoSpeed);
  }

  advanceDemo() {
    if (!this.demoPlaying || !this.demoMode) return;
    if (this.cursor >= this.history.length) {
      this.demoPlaying = false;
      this.render();
      if (!this.gameOver && !this.activeDrillId) this.requestAnalysis();
      return;
    }
    const nextMove = this.history[this.cursor];
    this.setPosition(this.cursor + 1);
    const checked = this.isKingExposed(this.turn === 'w' ? 'K' : 'k');
    this.playSound(checked ? 'check' : nextMove?.captured ? 'capture' : 'move');
    if (this.cursor >= this.history.length) {
      this.demoPlaying = false;
      this.playSound('success');
      this.render();
      if (!this.gameOver && !this.activeDrillId) this.requestAnalysis();
      return;
    }
    this.render();
    this.scheduleDemoTick();
  }

  toggleDemoPlay() {
    if (!this.demoMode) return;
    if (this.demoPlaying) {
      clearTimeout(this.demoTimer);
      this.demoPlaying = false;
      this.render();
      if (!this.gameOver && !this.activeDrillId) this.requestAnalysis();
    } else {
      if (this.cursor >= this.history.length) this.setPosition(0);
      this.cancelAnalysis();
      this.paused = true;
      this.demoPlaying = true;
      this.render();
      this.scheduleDemoTick();
    }
  }

  restartDemo() {
    if (!this.demoMode) return;
    clearTimeout(this.demoTimer);
    this.cancelAnalysis();
    this.setPosition(0);
    this.paused = true;
    this.demoPlaying = true;
    this.render();
    this.scheduleDemoTick();
  }

  switchDemoToPractice() {
    if (this.courseId && this.courseVariationId) {
      this.practiceVariation(this.courseVariationId);
      return;
    }
    const isCourse = OPENING_COURSES.some(c => c.id === this.book.id);
    if ($('book-select')) $('book-select').value = this.book.id;
    this.stopDemo(false);
    this.startNew(true, isCourse, true);
    this.toast(isCourse ? '已切换为带讲解动手跟练，金色箭头会提示原谱走法。' : '已切换为动手跟谱练习，金色箭头会提示原谱走法。');
  }

  demoVariation(variationId) {
    const course = OPENING_COURSES.find(c => c.id === (this.courseId || this.book?.id));
    if (!course) return;
    const branch = courseBranch(course, variationId);
    if (!branch.variation) return;
    this.stopDemo(false);
    this.stopBatchReview(false);
    this.exitPreview(false);
    this.cancelAnalysis();

    this.practiceReturn = null;
    this.clearSpecialModes(this.book?.id === 'custom' && Boolean(this.gameTree));
    this.referenceIndex = null;
    this.book = this.books.find(b => b.id === course.id) || this.book;
    if ($('book-select')) $('book-select').value = course.id;
    this.mode = 'book';
    if ($('mode')) $('mode').value = 'book';
    this.courseId = course.id;
    this.courseVariationId = branch.variation.id;
    this.courseFinished = false;
    this.courseDepartureSeen = false;
    this.thinkStop = null;
    this.blunderStop = null;
    this.blunderBypassedKey = null;
    this.lessonRevealKey = null;

    this.rootFen = course.fen;
    const g = new XiangqiRules(this.rootFen);
    this.history = branch.moves.map(uci => ({ ...g.play(uci), source: 'book' }));
    this.evaluations = [];
    this.currentEval = null;
    this.lastData = null;
    this.paused = true;
    this.setPosition(branch.variation.atPly);

    this.demoMode = 'book';
    this.demoPlaying = true;
    this.render();
    this.persist();
    this.scheduleDemoTick();
  }

  practiceVariation(variationId) {
    const course = OPENING_COURSES.find(c => c.id === (this.courseId || this.book?.id));
    if (!course) return;
    const branch = courseBranch(course, variationId);
    if (!branch.variation) return;
    this.stopDemo(false);
    this.stopBatchReview(false);
    this.exitPreview(false);
    this.cancelAnalysis();

    this.practiceReturn = null;
    this.clearSpecialModes(this.book?.id === 'custom' && Boolean(this.gameTree));
    this.referenceIndex = null;
    this.book = this.books.find(b => b.id === course.id) || this.book;
    if ($('book-select')) $('book-select').value = course.id;
    this.mode = 'book';
    if ($('mode')) $('mode').value = 'book';
    this.courseId = course.id;
    this.courseVariationId = branch.variation.id;
    this.courseFinished = false;
    this.courseDepartureSeen = false;
    this.thinkStop = null;
    this.thinkingAcknowledged = [];
    this.lessonRevealKey = null;

    this.rootFen = course.fen;
    const isHumanFork = (branch.variation.atPly % 2 === 0) === (this.humanSide === 'w');
    const startPly = isHumanFork ? branch.variation.atPly : Math.min(branch.moves.length, branch.variation.atPly + 1);
    const g = new XiangqiRules(this.rootFen);
    this.history = branch.moves.slice(0, startPly).map(uci => ({ ...g.play(uci), source: 'book' }));
    this.evaluations = [];
    this.currentEval = null;
    this.lastData = null;
    this.paused = false;
    this.setPosition(startPly);

    this.render();
    this.requestAnalysis();
    this.persist();
    this.toast(`进入变招演练：${branch.variation.title}，金色箭头提示推荐应对。`);
  }

  returnToCourseMainline() {
    if (!this.courseId) return;
    const wasDemo = this.demoMode === 'book';
    this.courseVariationId = null;
    if (wasDemo) this.startBookDemo(false);
    else this.startNew(true, true, true);
  }

  stopDemo(keepMode = false) {
    clearTimeout(this.demoTimer);
    this.demoTimer = null;
    this.demoPlaying = false;
    if (!keepMode) this.demoMode = null;
  }

  renderDemoBanner() {
    const banner = $('demo-banner');
    const replayBtn = $('btn-replay-auto');
    if (replayBtn) {
      replayBtn.textContent = this.demoMode === 'replay' && this.demoPlaying ? '⏸ 暂停回放' : '▶ 自动回放';
      replayBtn.disabled = !this.history.length || Boolean(this.activeDrillId) || Boolean(this.batchReview);
    }
    if (!banner) return;
    banner.hidden = !this.demoMode;
    if (!this.demoMode) return;

    const total = this.history.length;
    const step = this.cursor;
    const statusText = this.demoPlaying ? '自动演示中' : step >= total ? '演示已完成' : '演示已暂停';
    const cState = this.courseState();
    const title = this.demoMode === 'book'
      ? (cState?.variation ? `${this.book.title} · ${cState.variation.title}` : this.book.title)
      : '本局自动回放';
    $('demo-label').textContent = `${statusText} · ${title}（第 ${step} / ${total} 手）`;

    let note = `每隔 ${(this.demoSpeed / 1000).toFixed(this.demoSpeed % 1000 === 0 ? 0 : 1)} 秒自动走出红黑双方下一步（按空格可暂停/继续）。`;
    const rationaleBox = $('demo-rationale');
    if (rationaleBox) { rationaleBox.replaceChildren(); rationaleBox.hidden = true; }
    if (step > 0) {
      const m = this.history[step - 1];
      const who = isRed(m.piece) ? '红方' : '黑方';
      const lessonStep = this.demoMode === 'book' ? cState?.activeSteps?.[step - 1] : null;
      note = lessonStep ? `第 ${step} 手 · ${who} ${m.name}（${lessonStep.title}）` : `第 ${step} 手 · ${who} ${m.name}`;
      if (rationaleBox && typeof explainMoveRationale === 'function') {
        try {
          const rat = explainMoveRationale(m.fen, m.uci, { lessonStep });
          this.fillRationaleBox(rationaleBox, rat);
        } catch {}
      }
    } else if (this.demoMode === 'book') {
      note = `准备从第 1 手开始自动演示（共 ${total} 手），每步自动解读“为啥走这里 / 为啥不吃子 / 有何好处”。`;
    }
    $('demo-step-note').textContent = note;
    $('btn-demo-toggle').textContent = this.demoPlaying ? '⏸ 暂停' : step >= total ? '▶ 再演一遍' : '▶ 继续演示';
    if ($('demo-speed')) $('demo-speed').value = String(this.demoSpeed);
    if ($('btn-demo-practice')) $('btn-demo-practice').hidden = this.demoMode !== 'book';
  }

  // ===== Batch Post-Game Review =====
  toggleBatchReview() {
    this.stopDemo(false);
    if (this.batchReview) {
      this.stopBatchReview(true);
      this.toast('已取消全盘复盘。');
      return;
    }
    if (!this.history.length) { this.toast('当前还没有着法，先下几步或导入棋谱后再复盘。'); return; }
    if (!this.engineReady || this.ws?.readyState !== WebSocket.OPEN) { this.toast('皮卡鱼引擎尚未就绪，请稍候再试。'); return; }
    const missing = [];
    for (let i = 0; i <= this.history.length; i++) {
      if (!this.evaluations[i]?.done) missing.push(i);
    }
    if (!missing.length) {
      this.renderChart();
      this.toast('本局所有局面都已完成分析，可点击局势曲线或下方失误点查看。');
      return;
    }
    this.exitPreview(false);
    this.cancelAnalysis();
    this.paused = true;
    this.batchReview = { indices: missing, current: 0, requestId: null, savedCursor: this.cursor };
    this.renderBatchStatus();
    this.sendNextBatchPly();
  }

  sendNextBatchPly() {
    if (!this.batchReview || !this.engineReady || this.ws?.readyState !== WebSocket.OPEN) return;
    const idx = this.batchReview.indices[this.batchReview.current];
    const id = ++this.requestId;
    this.batchReview.requestId = id;
    $('engine-status').textContent = '● 全盘复盘分析中';
    this.renderBatchStatus();
    this.ws.send(JSON.stringify({
      type: 'analyze',
      id,
      fen: this.rootFen,
      moves: this.history.slice(0, idx).map(m => m.uci),
      ms: 300
    }));
  }

  onBatchAnalysis(msg) {
    if (!msg.done || !this.batchReview) return;
    const idx = this.batchReview.indices[this.batchReview.current];
    const line = msg.data.lines.find(l => l.multipv === 1);
    if (line) {
      const turn = msg.fen.split(' ')[1];
      this.evaluations[idx] = {
        value: redScore(line, turn),
        type: line.scoreType,
        depth: line.depth,
        done: true,
        bestMove: msg.data.bestmove || line.pv?.[0] || null,
        pv: (line.pv || []).slice(0, 8)
      };
    }
    this.batchReview.current++;
    this.renderChart();
    this.renderHistory();
    if (this.batchReview.current < this.batchReview.indices.length) {
      this.sendNextBatchPly();
      return;
    }
    const savedCursor = this.batchReview.savedCursor;
    this.batchReview = null;
    $('engine-status').textContent = '● 皮卡鱼已就绪';
    this.setPosition(savedCursor);
    this.captureMistakes();
    this.recordCurrentGame?.();
    this.render();
    this.persist();
    this.playSound('success');
    this.toast('全盘复盘完成！已生成局势报告并更新成长记录与错题本。');
  }

  stopBatchReview(reRender = true) {
    if (!this.batchReview) return;
    const savedCursor = this.batchReview.savedCursor;
    this.batchReview = null;
    this.cancelAnalysis();
    this.setPosition(savedCursor);
    if (reRender) this.render();
  }

  renderBatchStatus() {
    const btn = $('btn-batch-review');
    const status = $('batch-review-status');
    if (btn) {
      btn.textContent = this.batchReview ? '停止复盘' : '全盘复盘';
      btn.disabled = !this.history.length || Boolean(this.activeDrillId);
    }
    if (status) {
      status.hidden = !this.batchReview;
      if (this.batchReview) {
        status.textContent = `正在快速分析整局：第 ${this.batchReview.current + 1} / ${this.batchReview.indices.length} 个局面…`;
      }
    }
  }

  // ===== Interactive Variation Preview =====
  startPreview(baseFen, moves, label = '推荐变化') {
    if (!baseFen || !Array.isArray(moves) || !moves.length) return;
    this.stopDemo(Boolean(this.demoMode));
    this.preview = { baseFen, moves: moves.slice(0, 8), step: 1, label };
    this.render();
  }

  stepPreview(delta) {
    if (!this.preview) return;
    const next = Math.max(0, Math.min(this.preview.moves.length, this.preview.step + delta));
    if (next === this.preview.step) return;
    this.preview.step = next;
    this.playSound('move');
    this.render();
  }

  exitPreview(reRender = true) {
    if (!this.preview) return;
    this.preview = null;
    if (reRender) this.render();
  }

  renderPreviewBanner() {
    const banner = $('preview-banner');
    const frame = document.querySelector('.board-frame');
    if (frame) frame.classList.toggle('preview-active', Boolean(this.preview));
    if (!banner) return;
    banner.hidden = !this.preview;
    if (!this.preview) return;
    const g = new XiangqiRules(this.preview.baseFen);
    const names = [];
    for (const uci of this.preview.moves) {
      try { const name = g.notation(uci); g.play(uci); names.push(name); } catch { break; }
    }
    const currentMove = this.preview.step > 0 ? names[this.preview.step - 1] : '起始局面';
    $('preview-label').textContent = `${this.preview.label} · 第 ${this.preview.step}/${names.length} 步（${currentMove}）`;
    $('btn-preview-prev').disabled = this.preview.step <= 0;
    $('btn-preview-next').disabled = this.preview.step >= names.length;
  }

  // ===== Tactical Checkmate Drills =====
  currentDrill() {
    if (!this.activeDrillId || typeof TACTICAL_DRILLS === 'undefined') return null;
    return TACTICAL_DRILLS.find(d => d.id === this.activeDrillId) || null;
  }

  loadDrillProgress() {
    if (typeof TACTICAL_DRILLS === 'undefined') return;
    try {
      const saved = JSON.parse(localStorage.getItem('xiangqi-drills-v1'));
      for (const drill of TACTICAL_DRILLS) {
        const item = saved?.[drill.id];
        if (item && typeof item === 'object') {
          const attempts = Number.isSafeInteger(item.attempts) && item.attempts >= 0 ? item.attempts : 0;
          if (item.solved || attempts > 0) {
            this.drillProgress[drill.id] = { solved: item.solved === true, attempts, solvedAt: Number.isFinite(item.solvedAt) ? item.solvedAt : null };
          }
        }
      }
    } catch {}
  }

  saveDrillProgress() {
    try { localStorage.setItem('xiangqi-drills-v1', JSON.stringify(this.drillProgress)); } catch {}
    this.scheduleServerSync();
  }

  startNextDrill(excludeId = null) {
    if (typeof TACTICAL_DRILLS === 'undefined' || !TACTICAL_DRILLS.length) return;
    const unsolved = TACTICAL_DRILLS.find(d => d.id !== excludeId && !this.drillProgress[d.id]?.solved);
    const currentIdx = excludeId ? TACTICAL_DRILLS.findIndex(d => d.id === excludeId) : -1;
    const next = unsolved || TACTICAL_DRILLS[(currentIdx + 1) % TACTICAL_DRILLS.length];
    this.startDrill(next.id);
  }

  startDrill(drillId) {
    if (typeof TACTICAL_DRILLS === 'undefined') return;
    const drill = TACTICAL_DRILLS.find(d => d.id === drillId);
    if (!drill) return;
    this.stopDemo(false);
    this.stopBatchReview(false);
    this.exitPreview(false);
    this.cancelAnalysis();
    const saved = this.practiceReturn || this.sessionData();
    this.clearSpecialModes(false);
    this.practiceReturn = saved;
    this.activeDrillId = drill.id;
    this.drillStatus = 'active';
    this.drillMessage = drill.goal;
    this.drillHintShown = false;
    this.courseId = null;
    this.thinkStop = null;
    this.referenceIndex = null;
    this.mode = 'free';
    this.humanSide = 'w';
    this.rootFen = drill.fen;
    this.history = [];
    this.cursor = 0;
    this.evaluations = [];
    this.currentEval = null;
    this.lastData = null;
    this.paused = false;
    this.parseFEN(drill.fen);
    if ($('drill-dialog')?.open) $('drill-dialog').close();
    this.render();
    this.persist();
  }

  handleDrillMove(uci) {
    const drill = this.currentDrill();
    if (!drill || typeof verifyDrillMove !== 'function') return;
    const playedUcis = this.history.map(m => m.uci);
    const result = verifyDrillMove(drill, playedUcis, uci);
    this.radarLevel = 0;
    const move = this.play(uci);
    move.source = 'human';
    this.history.push(move);
    this.cursor++;

    const progress = this.drillProgress[drill.id] || { solved: false, attempts: 0, solvedAt: null };
    if (result.status === 'solved') {
      progress.attempts++;
      progress.solved = true;
      progress.solvedAt = Date.now();
      this.drillProgress[drill.id] = progress;
      this.drillStatus = 'solved';
      this.drillMessage = result.message;
      this.bumpDailyActivity?.('drillsSolved');
      this.saveDrillProgress();
      this.playSound('success');
      this.render();
      this.persist();
    } else if (result.status === 'continue') {
      this.drillStatus = 'active';
      this.drillMessage = result.message;
      this.playSound('check');
      this.render();
      if (result.reply) {
        this.replyTimer = setTimeout(() => {
          if (this.activeDrillId !== drill.id) return;
          const replyMove = this.play(result.reply);
          replyMove.source = 'book';
          this.history.push(replyMove);
          this.cursor++;
          this.playSound(replyMove.captured ? 'capture' : 'move');
          this.render();
        }, 320);
      }
    } else {
      progress.attempts++;
      this.drillProgress[drill.id] = progress;
      this.drillStatus = 'wrong';
      this.drillMessage = result.message;
      this.saveDrillProgress();
      this.playSound('wrong');
      this.render();
    }
  }

  renderDrillSummary() {
    const pill = $('drill-progress-pill');
    if (!pill || typeof TACTICAL_DRILLS === 'undefined') return;
    const solved = TACTICAL_DRILLS.filter(d => this.drillProgress[d.id]?.solved).length;
    pill.textContent = `${solved} / ${TACTICAL_DRILLS.length}`;
  }

  renderDrillPanel() {
    const panel = $('drill-panel');
    if (!panel) return;
    const drill = this.currentDrill();
    panel.hidden = !drill;
    if (!drill) return;
    $('drill-title').textContent = drill.title;
    $('drill-badge').textContent = `${drill.difficulty} · ${drill.movesToMate}步杀`;
    $('drill-goal').textContent = drill.goal;
    const fb = $('drill-feedback');
    fb.textContent = this.drillMessage || drill.goal;
    fb.className = `drill-feedback ${this.drillStatus === 'solved' ? 'solved' : this.drillStatus === 'wrong' ? 'wrong' : ''}`;
    const hintBox = $('drill-hint-box');
    hintBox.hidden = !this.drillHintShown;
    if (this.drillHintShown) {
      const g = new XiangqiRules(drill.fen);
      const firstMoveName = g.notation(drill.solution[0]);
      hintBox.textContent = `思路提示：${drill.hint}（第一步参考：${firstMoveName}）`;
    }
    $('btn-drill-hint').textContent = this.drillHintShown ? '收起提示' : '看思路提示';
  }

  renderDrillDialog() {
    const list = $('drill-list');
    if (!list || typeof TACTICAL_DRILLS === 'undefined') return;
    if ($('drill-filters')) {
      for (const btn of $('drill-filters').querySelectorAll('.filter-tab')) {
        btn.classList.toggle('active', (btn.dataset.filter || 'all') === this.drillFilter);
      }
    }
    list.replaceChildren();
    const filtered = this.drillFilter === 'all'
      ? TACTICAL_DRILLS
      : TACTICAL_DRILLS.filter(d => d.category === this.drillFilter);
    for (const drill of filtered) {
      const progress = this.drillProgress[drill.id];
      const item = document.createElement('article');
      item.className = 'mistake-item';
      const head = document.createElement('div');
      head.className = 'mistake-item-head';
      const title = document.createElement('strong');
      title.textContent = drill.title;
      const tag = document.createElement('span');
      tag.className = `status-tag ${progress?.solved ? 'mastered' : ''}`;
      tag.textContent = progress?.solved ? '已通关' : `${drill.difficulty} · ${drill.type === 'tactic' ? '中盘得子' : `${drill.movesToMate}步杀`}`;
      head.append(title, tag);

      const desc = document.createElement('p');
      desc.className = 'subtle';
      desc.textContent = `${drill.category} · ${drill.goal}${progress?.attempts ? ` · 已尝试 ${progress.attempts} 次` : ''}`;

      const btn = document.createElement('button');
      btn.className = 'button primary';
      btn.textContent = progress?.solved ? '再次巩固' : '开始挑战';
      btn.onclick = () => this.startDrill(drill.id);

      item.append(head, desc, btn);
      list.appendChild(item);
    }
  }

  // ===== Practical Endgames (Pikafish Defense) =====
  currentEndgame() {
    if (!this.activeEndgameId || typeof PRACTICAL_ENDGAMES === 'undefined') return null;
    return PRACTICAL_ENDGAMES.find(e => e.id === this.activeEndgameId) || null;
  }

  loadEndgameProgress() {
    if (typeof PRACTICAL_ENDGAMES === 'undefined') return;
    try {
      const saved = JSON.parse(localStorage.getItem('xiangqi-endgames-v1'));
      for (const eg of PRACTICAL_ENDGAMES) {
        const item = saved?.[eg.id];
        if (item && typeof item === 'object') {
          const attempts = Number.isSafeInteger(item.attempts) && item.attempts >= 0 ? item.attempts : 0;
          const bestMoves = Number.isSafeInteger(item.bestMoves) && item.bestMoves > 0 ? item.bestMoves : null;
          if (item.solved || attempts > 0) {
            this.endgameProgress[eg.id] = { solved: item.solved === true, attempts, bestMoves, solvedAt: Number.isFinite(item.solvedAt) ? item.solvedAt : null };
          }
        }
      }
    } catch {}
  }

  saveEndgameProgress() {
    try { localStorage.setItem('xiangqi-endgames-v1', JSON.stringify(this.endgameProgress)); } catch {}
    this.scheduleServerSync();
  }

  startNextEndgame(excludeId = null) {
    if (typeof PRACTICAL_ENDGAMES === 'undefined' || !PRACTICAL_ENDGAMES.length) return;
    const unsolved = PRACTICAL_ENDGAMES.find(e => e.id !== excludeId && !this.endgameProgress[e.id]?.solved);
    const idx = excludeId ? PRACTICAL_ENDGAMES.findIndex(e => e.id === excludeId) : -1;
    const next = unsolved || PRACTICAL_ENDGAMES[(idx + 1) % PRACTICAL_ENDGAMES.length];
    this.startEndgame(next.id);
  }

  startEndgame(endgameId) {
    if (typeof PRACTICAL_ENDGAMES === 'undefined') return;
    const eg = PRACTICAL_ENDGAMES.find(e => e.id === endgameId);
    if (!eg) return;
    this.stopDemo(false);
    this.stopBatchReview(false);
    this.exitPreview(false);
    this.cancelAnalysis();

    const saved = this.practiceReturn || this.sessionData();
    this.clearSpecialModes(false);
    this.practiceReturn = saved;
    this.activeEndgameId = eg.id;
    this.endgameTipShown = false;
    this.endgameSolvedThisRun = false;
    this.blunderStop = null;
    this.courseId = null;
    this.courseVariationId = null;
    this.thinkStop = null;
    this.referenceIndex = null;

    const progress = this.endgameProgress[eg.id] || { solved: false, attempts: 0, bestMoves: null, solvedAt: null };
    progress.attempts++;
    this.endgameProgress[eg.id] = progress;
    this.saveEndgameProgress();

    this.mode = 'engine';
    this.humanSide = 'w';
    this.rootFen = eg.fen;
    this.history = [];
    this.cursor = 0;
    this.evaluations = [];
    this.currentEval = null;
    this.lastData = null;
    this.paused = false;
    this.parseFEN(eg.fen);
    if ($('endgame-dialog')?.open) $('endgame-dialog').close();
    this.render();
    this.requestAnalysis();
    this.persist();
  }

  syncEndgameCompletion(outcome) {
    if (!this.activeEndgameId || this.endgameSolvedThisRun || !outcome?.startsWith('红方获胜')) return;
    const eg = this.currentEndgame();
    if (!eg) return;
    this.endgameSolvedThisRun = true;
    const rounds = Math.max(1, Math.ceil(this.history.length / 2));
    const prev = this.endgameProgress[eg.id] || { solved: false, attempts: 1, bestMoves: null, solvedAt: null };
    this.endgameProgress[eg.id] = {
      solved: true,
      attempts: Math.max(1, prev.attempts),
      bestMoves: prev.bestMoves ? Math.min(prev.bestMoves, rounds) : rounds,
      solvedAt: Date.now()
    };
    this.bumpDailyActivity?.('endgamesSolved');
    this.saveEndgameProgress();
    this.playSound('success');
    this.toast(`恭喜通关实用残局「${eg.title}」（用时 ${rounds} 回合）！`);
  }

  renderEndgameSummary() {
    const el = $('endgame-progress-text');
    if (!el || typeof PRACTICAL_ENDGAMES === 'undefined') return;
    const solved = PRACTICAL_ENDGAMES.filter(e => this.endgameProgress[e.id]?.solved).length;
    el.textContent = `${solved} / ${PRACTICAL_ENDGAMES.length}`;
  }

  renderEndgamePanel() {
    const panel = $('endgame-panel');
    if (!panel) return;
    const eg = this.currentEndgame();
    panel.hidden = !eg;
    if (!eg) return;
    const rounds = Math.ceil(this.cursor / 2);
    $('endgame-title').textContent = eg.title;
    $('endgame-badge').textContent = `${eg.difficulty} · 目标 ${eg.targetRounds} 回合`;
    $('endgame-goal').textContent = eg.goal;
    const st = $('endgame-status');
    if (this.endgameSolvedThisRun) {
      st.textContent = `通关成功！共耗时 ${rounds} 回合击破皮卡鱼防线。`;
      st.className = 'drill-feedback solved';
    } else if (this.gameOver) {
      st.textContent = `${this.outcome()}。可点“重练本残局”再来一次。`;
      st.className = 'drill-feedback wrong';
    } else {
      st.textContent = `已走 ${rounds} / 目标 ${eg.targetRounds} 回合 · 皮卡鱼正在顽强防守`;
      st.className = 'drill-feedback';
    }
    const tipBox = $('endgame-tip-box');
    tipBox.hidden = !this.endgameTipShown;
    if (this.endgameTipShown) tipBox.textContent = `残局要领：${eg.tip}`;
    $('btn-endgame-tip').textContent = this.endgameTipShown ? '收起要领' : '看残局要领';
  }

  renderEndgameDialog() {
    const list = $('endgame-list');
    if (!list || typeof PRACTICAL_ENDGAMES === 'undefined') return;
    const solvedCount = PRACTICAL_ENDGAMES.filter(e => this.endgameProgress[e.id]?.solved).length;
    if ($('endgame-dialog-stats')) $('endgame-dialog-stats').textContent = `已通关 ${solvedCount} / ${PRACTICAL_ENDGAMES.length}`;
    list.replaceChildren();
    for (const eg of PRACTICAL_ENDGAMES) {
      const p = this.endgameProgress[eg.id];
      const item = document.createElement('article');
      item.className = 'mistake-item';
      const head = document.createElement('div');
      head.className = 'mistake-item-head';
      const title = document.createElement('strong');
      title.textContent = eg.title;
      const tag = document.createElement('span');
      tag.className = `status-tag ${p?.solved ? 'mastered' : ''}`;
      tag.textContent = p?.solved ? `已通关${p.bestMoves ? ` · 最佳${p.bestMoves}回合` : ''}` : `${eg.difficulty} · ${eg.category}`;
      head.append(title, tag);

      const desc = document.createElement('p');
      desc.className = 'subtle';
      desc.textContent = `${eg.goal}${p?.attempts ? `（已练习 ${p.attempts} 次）` : ''}`;

      const btn = document.createElement('button');
      btn.className = 'button primary';
      btn.textContent = p?.solved ? '再次巩固' : '挑战皮卡鱼防守';
      btn.onclick = () => this.startEndgame(eg.id);

      item.append(head, desc, btn);
      list.appendChild(item);
    }
  }

  // ===== Daily Training Plan & Growth Center =====
  todayKey() { return new Date().toISOString().slice(0, 10); }

  loadGrowthData() {
    try {
      const saved = JSON.parse(localStorage.getItem('xiangqi-growth-v1'));
      if (Array.isArray(saved?.gameRecords)) this.gameRecords = saved.gameRecords.slice(0, 30);
      if (saved?.dailyActivity && saved.dailyActivity.date === this.todayKey()) this.dailyActivity = saved.dailyActivity;
    } catch {}
  }

  saveGrowthData() {
    try {
      localStorage.setItem('xiangqi-growth-v1', JSON.stringify({
        gameRecords: this.gameRecords,
        dailyActivity: this.dailyActivity
      }));
    } catch {}
    this.scheduleServerSync();
  }

  bumpDailyActivity(field) {
    const today = this.todayKey();
    if (!this.dailyActivity || this.dailyActivity.date !== today) {
      this.dailyActivity = { date: today, mistakesPracticed: 0, drillsSolved: 0, endgamesSolved: 0, gamesPlayed: 0 };
    }
    if (typeof this.dailyActivity[field] === 'number') this.dailyActivity[field]++;
    this.saveGrowthData();
    this.renderGrowthBadge();
  }

  recordCurrentGame(outcomeText = '') {
    if (this.activeDrillId || this.activeEndgameId || this.rushState || this.guessState || this.activeRepertoire || this.arenaState || this.demoMode || this.history.length < 6) return;
    if (typeof summarizeGameReview !== 'function' || typeof detectWeakPhase !== 'function') return;
    const summary = summarizeGameReview(this.history, this.evaluations);
    const humanStats = summary.stats[this.humanSide];
    const phase = detectWeakPhase(this.history, this.evaluations, this.humanSide);
    let result = 'draw';
    if (outcomeText.startsWith('红方获胜')) result = this.humanSide === 'w' ? 'win' : 'loss';
    else if (outcomeText.startsWith('黑方获胜')) result = this.humanSide === 'b' ? 'win' : 'loss';
    else if (this.currentEval?.done && this.currentEval.type === 'cp') {
      const myScore = this.currentEval.value * (this.humanSide === 'w' ? 1 : -1);
      if (myScore >= 250) result = 'win';
      else if (myScore <= -250) result = 'loss';
    }

    const record = {
      id: this.sessionId || ('g-' + Date.now()),
      playedAt: Date.now(),
      mode: this.mode,
      aiStrength: this.aiStrength,
      handicap: this.handicap,
      customHandicap: this.customHandicap,
      humanSide: this.humanSide,
      result,
      accuracy: humanStats.accuracy,
      mistakes: humanStats.mistake,
      moves: this.history.length,
      weakPhase: phase.weakest
    };
    const exists = this.gameRecords.some(r => r.id === record.id);
    this.gameRecords = [record, ...this.gameRecords.filter(r => r.id !== record.id)].slice(0, 30);
    if (!exists) this.bumpDailyActivity('gamesPlayed');
    else this.saveGrowthData();
  }

  getTrainingPlan() {
    if (typeof buildTrainingPlan !== 'function') return null;
    return buildTrainingPlan({
      mistakes: this.mistakes,
      drillProgress: this.drillProgress,
      endgameProgress: this.endgameProgress,
      gameRecords: this.gameRecords,
      aiStrength: this.aiStrength,
      dailyActivity: this.dailyActivity,
      totalDrills: typeof TACTICAL_DRILLS !== 'undefined' ? TACTICAL_DRILLS.length : 19,
      totalEndgames: typeof PRACTICAL_ENDGAMES !== 'undefined' ? PRACTICAL_ENDGAMES.length : 10,
      today: this.todayKey()
    });
  }

  renderGrowthBadge() {
    const badge = $('growth-badge');
    if (!badge) return;
    const plan = this.getTrainingPlan();
    if (plan) badge.textContent = `${plan.completedTasks}/${plan.totalTasks}`;
  }

  renderGrowthDialog() {
    const container = $('growth-content');
    const plan = this.getTrainingPlan();
    if (!container || !plan) return;
    container.replaceChildren();

    // Section 0: 6-Axis Skill Radar & Amateur Rank
    if (typeof computeSkillProfile === 'function') {
      const profile = computeSkillProfile({
        gameRecords: this.gameRecords,
        mistakes: this.mistakes,
        drillProgress: this.drillProgress,
        endgameProgress: this.endgameProgress,
        courseProgress: this.courseProgress,
        totalCourses: OPENING_COURSES.length,
        totalDrills: typeof TACTICAL_DRILLS !== 'undefined' ? TACTICAL_DRILLS.length : 19,
        totalEndgames: typeof PRACTICAL_ENDGAMES !== 'undefined' ? PRACTICAL_ENDGAMES.length : 10
      });
      const sec0 = document.createElement('section');
      sec0.className = 'growth-section';
      const h0 = document.createElement('h3');
      h0.textContent = '六维能力雷达与模拟棋力评估';
      const wrap = document.createElement('div');
      wrap.className = 'radar-wrap';
      wrap.appendChild(this.buildRadarSVG(profile.axes));

      const rankCard = document.createElement('div');
      rankCard.className = 'rank-card';
      const rTitle = document.createElement('div');
      rTitle.className = 'rank-title';
      rTitle.textContent = profile.rank;
      const rElo = document.createElement('div');
      rElo.className = 'rank-elo';
      rElo.textContent = `估算棋力分 ${profile.elo} · 综合指数 ${profile.composite}/100`;
      const bars = document.createElement('div');
      bars.className = 'radar-bars';
      for (const ax of profile.axes) {
        const sp = document.createElement('span');
        sp.textContent = `${ax.label}：${ax.score}`;
        bars.appendChild(sp);
      }
      rankCard.append(rTitle, rElo, bars);
      wrap.appendChild(rankCard);
      sec0.append(h0, wrap);
      container.appendChild(sec0);
    }

    // Section 1: Today's 3-step checklist
    const sec1 = document.createElement('section');
    sec1.className = 'growth-section';
    const h1 = document.createElement('h3');
    h1.textContent = `今日 15 分钟涨棋打卡（已完成 ${plan.completedTasks} / ${plan.totalTasks}）`;
    const list = document.createElement('div');
    list.className = 'plan-list';
    for (const task of plan.tasks) {
      const row = document.createElement('div');
      row.className = `plan-item ${task.done ? 'done' : ''}`;
      const title = document.createElement('span');
      title.textContent = `${task.done ? '✅' : '⬜'} ${task.title}`;
      const right = document.createElement('div');
      right.className = 'plan-item-right';
      const prog = document.createElement('span');
      prog.className = 'micro';
      prog.textContent = task.progressText;
      right.appendChild(prog);
      if (!task.done) {
        const go = document.createElement('button');
        go.className = 'button primary small-btn';
        go.type = 'button';
        go.textContent = '去完成';
        go.onclick = () => {
          $('growth-dialog')?.close();
          if (task.action === 'mistakes') this.practiceNextMistake();
          else if (task.action === 'drill') this.startNextDrill();
          else if (task.action === 'endgame') this.startNextEndgame();
          else this.startNew(false);
        };
        right.appendChild(go);
      }
      row.append(title, right);
      list.appendChild(row);
    }
    sec1.append(h1, list);

    // Section 2: Strength advice & metrics
    const sec2 = document.createElement('section');
    sec2.className = 'growth-section';
    const h2 = document.createElement('h3');
    h2.textContent = '实力画像与 AI 陪练升档建议';
    const grid = document.createElement('div');
    grid.className = 'growth-stats-grid';
    const metrics = [
      [plan.summary.avgAccuracy === null ? '—' : `${plan.summary.avgAccuracy}%`, '近10局参考准确度'],
      [`${plan.summary.drillsSolved} / ${plan.summary.totalDrills}`, '杀法与中盘战术'],
      [`${plan.summary.endgamesSolved} / ${plan.summary.totalEndgames}`, '实用残局通关']
    ];
    for (const [val, label] of metrics) {
      const card = document.createElement('div');
      card.className = 'growth-metric';
      const st = document.createElement('strong');
      st.textContent = val;
      const sp = document.createElement('span');
      sp.textContent = label;
      card.append(st, sp);
      grid.appendChild(card);
    }
    const weakP = document.createElement('p');
    weakP.className = 'subtle';
    weakP.textContent = `阶段诊断：${plan.summary.weakPhaseAdvice}`;

    const advice = document.createElement('div');
    advice.className = `advice-box ${plan.strengthAdvice.type}`;
    const advText = document.createElement('span');
    advText.textContent = plan.strengthAdvice.message;
    advice.appendChild(advText);
    if (plan.strengthAdvice.type === 'upgrade' || plan.strengthAdvice.type === 'stepdown') {
      const btn = document.createElement('button');
      btn.className = 'button primary small-btn';
      btn.type = 'button';
      btn.textContent = `一键切换为「${SPARRING_STRENGTHS[plan.strengthAdvice.nextStrength].label.split(' · ')[0]}」`;
      btn.onclick = () => {
        this.aiStrength = plan.strengthAdvice.nextStrength;
        if ($('ai-strength')) $('ai-strength').value = this.aiStrength;
        this.updateStrengthHint();
        this.render();
        this.persist();
        $('growth-dialog')?.close();
        this.toast(`已调整 AI 陪练棋力为：${SPARRING_STRENGTHS[this.aiStrength].label}`);
      };
      advice.appendChild(btn);
    }
    sec2.append(h2, grid, weakP, advice);

    // Section 3: Recent sparring records
    const sec3 = document.createElement('section');
    sec3.className = 'growth-section';
    const h3 = document.createElement('h3');
    h3.textContent = `近期对局记录（近 ${plan.summary.recentGamesCount} 局 · ${plan.summary.wins}胜 ${plan.summary.losses}负 ${plan.summary.draws}和）`;
    sec3.appendChild(h3);
    if (!this.gameRecords.length) {
      const empty = document.createElement('p');
      empty.className = 'subtle';
      empty.textContent = '完成一局陪练或点“全盘复盘”后，这里会自动记录你的准确度走势和薄弱阶段。';
      sec3.appendChild(empty);
    } else {
      for (const rec of this.gameRecords.slice(0, 8)) {
        const row = document.createElement('div');
        row.className = 'record-row';
        const left = document.createElement('span');
        const tierLabel = SPARRING_STRENGTHS[rec.aiStrength]?.label.split(' · ')[0] || rec.aiStrength;
        left.textContent = `${new Date(rec.playedAt).toLocaleDateString('zh-CN')} · ${tierLabel} · ${rec.moves}手`;
        const right = document.createElement('span');
        const badge = document.createElement('span');
        badge.className = `record-badge ${rec.result}`;
        badge.textContent = rec.result === 'win' ? '胜' : rec.result === 'loss' ? '负' : '和';
        const acc = document.createElement('span');
        acc.textContent = ` 准确度 ${rec.accuracy === null ? '—' : rec.accuracy + '%'} · 大失误 ${rec.mistakes}`;
        right.append(badge, acc);
        row.append(left, right);
        sec3.appendChild(row);
      }
    }

    container.append(sec1, sec2, sec3);
  }

  currentMateRadarContext() {
    if (typeof analyzeMateRadar !== 'function' || this.gameOver || this.preview || this.demoMode || this.arenaState || this.rushState || this.guessState || this.activeRepertoire) {
      return null;
    }
    // 1. Inside checkmate/tactic drill (when not yet solved)
    if (this.activeDrillId && this.drillStatus !== 'solved') {
      const drill = this.currentDrill();
      if (!drill) return null;
      const stepIdx = this.history.length;
      const expected = drill.solution[stepIdx] || null;
      const radar = analyzeMateRadar(this.toFEN(), 'w', expected);
      return radar ? {
        mode: 'drill',
        title: drill.type === 'mate' ? `⚡ 杀招透视（${drill.movesToMate} 步杀）` : '⚡ 战术透视（先手得子）',
        badge: this.radarLevel === 0 ? '点下方逐层透视' : `透视第 ${this.radarLevel} 层`,
        radar,
        hintMove: expected
      } : null;
    }
    // 2. Live game / free analysis: Pikafish spots forced mate for the current mover!
    if (this.currentEval?.type === 'mate' && Number.isFinite(this.currentEval.value)) {
      const moverSign = this.turn === 'w' ? 1 : -1;
      const moverMate = this.currentEval.value * moverSign;
      const isHumanTurn = this.mode === 'free' || this.turn === this.humanSide;
      if (isHumanTurn && moverMate > 0 && moverMate <= 6) {
        const hintUci = this.currentEval.bestMove || this.currentEval.pv?.[0] || null;
        const radar = analyzeMateRadar(this.toFEN(), this.turn, hintUci);
        return radar ? {
          mode: 'live',
          title: `⚡ 发现杀招！你有 ${Math.abs(moverMate)} 步绝杀`,
          badge: `${this.turn === 'w' ? '红方' : '黑方'}必杀`,
          radar,
          hintMove: hintUci
        } : null;
      }
    }
    return null;
  }

  renderMateRadar() {
    const card = $('mate-radar-card');
    const ctx = this.currentMateRadarContext();
    this.drawMateRadarOverlay?.(ctx?.radar || null, ctx ? this.radarLevel : 0);
    if (!card) return;
    // In drill mode, show card once user clicks 🔭 杀招视觉透视 (or in live mode whenever forced mate is detected!)
    const visible = Boolean(ctx && (ctx.mode === 'live' || this.radarLevel > 0));
    card.hidden = !visible;
    if (!visible) return;

    if ($('mate-radar-title')) $('mate-radar-title').textContent = ctx.title;
    if ($('mate-radar-badge')) $('mate-radar-badge').textContent = ctx.badge;
    const list = $('mate-radar-signals');
    if (list) {
      list.replaceChildren();
      const showSignals = this.radarLevel >= 1 ? ctx.radar.signals : ctx.radar.signals.slice(0, 2);
      for (const s of showSignals) {
        const li = document.createElement('li');
        li.textContent = s;
        list.appendChild(li);
      }
      if (this.radarLevel >= 2 && ctx.radar.keyPiece) {
        const li = document.createElement('li');
        li.textContent = `发动进攻子提示：留意绿色高亮圈出的「${ctx.radar.keyPiece.name}」，试试它能往哪一格将军或封口！`;
        list.appendChild(li);
      }
    }
    for (const [lvl, id] of [[1, 'btn-radar-l1'], [2, 'btn-radar-l2'], [3, 'btn-radar-l3']]) {
      $(id)?.classList.toggle('active', this.radarLevel === lvl);
    }
    if ($('btn-radar-off')) $('btn-radar-off').hidden = this.radarLevel === 0;
  }

  renderBlunderCard() {
    const card = $('blunder-card');
    if (!card) return;
    card.hidden = !this.blunderStop;
    if (!this.blunderStop) return;
    $('blunder-tag').textContent = this.blunderStop.label || '大失误提醒';
    $('blunder-message').textContent = this.blunderStop.message;
  }

  buildRadarSVG(axes) {
    const svg = this.createSVG('svg', { viewBox: '0 0 220 200', class: 'radar-svg', role: 'img', 'aria-label': '六维能力雷达图' });
    const cx = 110, cy = 100, maxR = 68;
    const pt = (i, ratio) => {
      const ang = -Math.PI / 2 + (i * Math.PI * 2) / axes.length;
      return [cx + Math.cos(ang) * maxR * ratio, cy + Math.sin(ang) * maxR * ratio];
    };
    for (const level of [0.33, 0.66, 1]) {
      const pts = axes.map((_, i) => pt(i, level).map(v => v.toFixed(1)).join(',')).join(' ');
      svg.appendChild(this.createSVG('polygon', { points: pts, fill: 'none', stroke: '#d8dfd3', 'stroke-width': 1 }));
    }
    axes.forEach((ax, i) => {
      const [x, y] = pt(i, 1);
      svg.appendChild(this.createSVG('line', { x1: cx, y1: cy, x2: x.toFixed(1), y2: y.toFixed(1), stroke: '#d8dfd3', 'stroke-width': 1 }));
      const [lx, ly] = pt(i, 1.24);
      const text = this.createSVG('text', {
        x: lx.toFixed(1), y: (ly + 3).toFixed(1),
        'text-anchor': 'middle', 'font-size': '10', fill: '#4c5f56'
      });
      text.textContent = ax.label;
      svg.appendChild(text);
    });
    const dataPts = axes.map((ax, i) => pt(i, ax.score / 100).map(v => v.toFixed(1)).join(',')).join(' ');
    svg.appendChild(this.createSVG('polygon', { points: dataPts, fill: 'rgba(49, 95, 81, 0.24)', stroke: '#315f51', 'stroke-width': 2 }));
    axes.forEach((ax, i) => {
      const [x, y] = pt(i, ax.score / 100);
      svg.appendChild(this.createSVG('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: 3, fill: '#ae4a3c' }));
    });
    return svg;
  }

  // ===== Chess Clock =====
  resetClock() {
    clearInterval(this.clockTickTimer);
    this.clockTickTimer = null;
    this.clockLastTick = null;
    this.flaggedSide = null;
    const cfg = typeof TIME_CONTROLS !== 'undefined' ? TIME_CONTROLS[this.timeControl] : null;
    const base = cfg ? cfg.baseSec * 1000 : 0;
    this.clockMs = { w: base, b: base };
  }

  isClockRunning() {
    return this.timeControl !== 'none' && !this.gameOver && !this.paused && !this.thinkStop &&
      !this.blunderStop && !this.demoMode && !this.preview && !this.activeDrillId &&
      !this.activeEndgameId && !this.rushState && !this.guessState && !this.activeRepertoire &&
      this.mode !== 'free' && this.cursor === this.history.length &&
      this.clockMs.w > 0 && this.clockMs.b > 0;
  }

  syncClockTimer() {
    if (this.isClockRunning()) {
      if (!this.clockTickTimer) {
        this.clockLastTick = Date.now();
        this.clockTickTimer = setInterval(() => this.tickClock(), 250);
      }
    } else if (this.clockTickTimer) {
      clearInterval(this.clockTickTimer);
      this.clockTickTimer = null;
      this.clockLastTick = null;
    }
  }

  tickClock() {
    if (!this.isClockRunning()) { this.syncClockTimer(); return; }
    const now = Date.now();
    const delta = Math.max(0, now - (this.clockLastTick || now));
    this.clockLastTick = now;
    this.clockMs[this.turn] = Math.max(0, this.clockMs[this.turn] - delta);
    if (this.clockMs[this.turn] <= 0) {
      this.flaggedSide = this.turn;
      this.cancelAnalysis();
      this.syncClockTimer();
      this.playSound('wrong');
      this.render();
      this.persist();
      return;
    }
    this.renderClock();
  }

  formatClock(ms) {
    const totalSec = Math.ceil(Math.max(0, ms) / 1000);
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  }

  renderClock() {
    const bar = $('clock-bar');
    if (!bar) return;
    const show = this.timeControl !== 'none' && !this.activeDrillId && !this.activeEndgameId && !this.rushState && !this.guessState && !this.activeRepertoire && !this.demoMode;
    bar.hidden = !show;
    if (!show) return;
    $('clock-red-time').textContent = this.formatClock(this.clockMs.w);
    $('clock-black-time').textContent = this.formatClock(this.clockMs.b);
    if ($('clock-mode-tag')) $('clock-mode-tag').textContent = this.timeControl;
    const redBox = $('clock-red'), blackBox = $('clock-black');
    const running = this.isClockRunning();
    redBox?.classList.toggle('active', running && this.turn === 'w');
    blackBox?.classList.toggle('active', running && this.turn === 'b');
    redBox?.classList.toggle('low', this.clockMs.w > 0 && this.clockMs.w <= 30000);
    blackBox?.classList.toggle('low', this.clockMs.b > 0 && this.clockMs.b <= 30000);
  }

  // ===== Custom Positions Library =====
  loadCustomPositions() {
    try {
      const saved = JSON.parse(localStorage.getItem('xiangqi-custom-positions-v1'));
      if (!Array.isArray(saved)) return;
      this.customPositions = saved.filter(item => item?.id && item?.fen && validateCustomPosition(item.fen).ok).slice(0, 60);
    } catch {}
  }

  saveCustomPositions() {
    try { localStorage.setItem('xiangqi-custom-positions-v1', JSON.stringify(this.customPositions)); } catch {}
    this.scheduleServerSync();
  }

  addCustomPosition({ title, fen, note = '' }) {
    const check = validateCustomPosition(fen);
    if (!check.ok) { this.toast(check.error); return null; }
    const entry = {
      id: 'pos-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      title: String(title || '自定义局面').trim().slice(0, 80) || '自定义局面',
      fen: check.fen,
      note: String(note || '').trim().slice(0, 300),
      createdAt: Date.now()
    };
    this.customPositions = [entry, ...this.customPositions].slice(0, 60);
    this.saveCustomPositions();
    this.toast(`已收藏自定义摆局「${entry.title}」。`);
    return entry;
  }

  removeCustomPosition(id) {
    this.customPositions = this.customPositions.filter(p => p.id !== id);
    this.saveCustomPositions();
  }

  startCustomPosition(fen, mode = 'free', title = '') {
    const check = validateCustomPosition(fen);
    if (!check.ok) { this.toast(check.error); return; }
    this.stopDemo(false);
    this.stopBatchReview(false);
    this.exitPreview(false);
    this.cancelAnalysis();
    this.clearUserAnnotations?.();

    this.practiceReturn = null;
    this.clearSpecialModes(false);
    this.courseId = null;
    this.courseVariationId = null;
    this.thinkStop = null;
    this.referenceIndex = null;
    this.sessionId = 'g-' + Date.now();

    this.mode = mode === 'engine' ? 'engine' : 'free';
    if ($('mode')) $('mode').value = this.mode;
    this.humanSide = check.fen.split(' ')[1] === 'b' ? 'b' : 'w';
    if ($('side')) $('side').value = this.humanSide;
    this.hintsVisible = this.mode === 'free';
    if ($('show-hints')) $('show-hints').checked = this.hintsVisible;

    this.rootFen = check.fen;
    this.history = [];
    this.cursor = 0;
    this.evaluations = [];
    this.moveNotes = {};
    this.currentEval = null;
    this.lastData = null;
    this.paused = false;
    this.resetClock();
    this.parseFEN(check.fen);
    this.render();
    this.requestAnalysis();
    this.persist();
    this.toast(`已载入摆局${title ? `「${title}」` : ''}，开始${this.mode === 'free' ? '皮卡鱼自由拆棋' : 'AI 实战陪练'}。`);
  }

  // ===== Board & UI Rendering =====
  renderBoard() {
    this.clearSelection();
    this.arrowGroup.replaceChildren();
    if (this.preview) {
      const previewGame = new XiangqiRules(this.preview.baseFen);
      let lastMove = null;
      for (const uci of this.preview.moves.slice(0, this.preview.step)) {
        try { lastMove = previewGame.play(uci); } catch { break; }
      }
      const realBoard = this.board;
      this.board = previewGame.board;
      this.drawPieces();
      if (lastMove) this.drawLastMoveHighlight(...lastMove.from, ...lastMove.to);
      if (previewGame.isKingExposed(previewGame.turn === 'w' ? 'K' : 'k')) this.drawCheckHighlight(previewGame.turn);
      const nextUci = this.preview.moves[this.preview.step];
      if (nextUci) this.drawArrow(nextUci, true, 'preview');
      this.board = realBoard;
      return;
    }

    this.drawPieces();
    if (this.cursor) {
      const move = this.history[this.cursor - 1];
      this.drawLastMoveHighlight(...move.from, ...move.to);
    }
    if (!this.gameOver && this.isKingExposed(this.turn === 'w' ? 'K' : 'k')) {
      this.drawCheckHighlight(this.turn);
    }

    let targets = this.svgEl.querySelector('#board-targets');
    if (targets) targets.remove();
    targets = this.createSVG('g', { id: 'board-targets' });
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 9; c++) {
        const el = this.createSVG('rect', {
          x: this.viewX(c) - 22, y: this.viewY(r) - 22, width: 44, height: 44,
          fill: 'transparent', tabindex: 0, role: 'button',
          'aria-label': `${String.fromCharCode(97 + c)}${9 - r} ${this.board[r][c] ? PIECE_CHARS[this.board[r][c]] : '空位'}`
        });
        el.addEventListener('keydown', e => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            const rect = this.svgEl.getBoundingClientRect();
            this.clickBoard({
              clientX: rect.left + this.viewX(c) * rect.width / BOARD_WIDTH,
              clientY: rect.top + this.viewY(r) * rect.height / BOARD_HEIGHT
            });
          }
        });
        targets.appendChild(el);
      }
    }
    this.svgEl.appendChild(targets);
  }

  outcome() {
    if (this.flaggedSide) return this.flaggedSide === 'w' ? '黑方获胜 · 红方超时判负' : '红方获胜 · 黑方超时判负';
    if (!this.legalMoves().length) return this.turn === 'w' ? '黑方获胜 · 红方无合法着法' : '红方获胜 · 黑方无合法着法';
    const key = positionKey(this.toFEN());
    let count = positionKey(this.rootFen) === key ? 1 : 0;
    const g = new XiangqiRules(this.rootFen);
    for (const m of this.history.slice(0, this.cursor)) {
      g.play(m.uci);
      if (positionKey(g.toFEN()) === key) count++;
    }
    return count >= 3 ? '重复局面 · 练习暂停，请变招' : '';
  }

  render() {
    this.syncCourseCompletion();
    const outcome = this.outcome();
    this.gameOver = Boolean(outcome);
    if (this.gameOver) {
      this.syncEndgameCompletion?.(outcome);
      if (this.arenaState && !this.arenaState.over) this.onArenaGameFinished(outcome);
      else if (outcome.includes('获胜')) this.recordCurrentGame?.(outcome);
    }
    const inSpecial = Boolean(this.activeDrillId || this.rushState || this.guessState || this.activeRepertoire);
    $('position-label').textContent = this.rushState
      ? (this.rushState.over ? `⚡ 冲刺结束 · 得分 ${this.rushState.score}` : `⚡ 第 ${this.rushState.index + 1} 题 · ${this.currentRushDrill()?.title || '战术冲刺'}`)
      : this.guessState
        ? (this.guessState.done ? `🎯 猜招完成 · ${this.guessAverageScore()} 分` : `🎯 ${this.guessState.title}`)
        : this.activeRepertoire
          ? (this.activeRepertoire.done ? '📚 武器库路线抽考通关！' : `📚 ${this.currentRepertoireCard()?.title || '武器库抽考'}`)
          : this.activeEndgameId
            ? (this.endgameSolvedThisRun ? '残局通关！' : (this.currentEndgame()?.title || '实用残局'))
            : this.activeDrillId
              ? (this.drillStatus === 'solved' ? '挑战通关！' : (this.currentDrill()?.title || '杀法战术'))
              : (outcome || (this.cursor !== this.history.length ? '回看这一刻的选择' : this.cursor ? `第 ${Math.floor(this.cursor / 2) + 1} 回合 · ${this.turn === 'w' ? '红' : '黑'}方行棋` : '从第一步，开始积累'));
    $('session-label').textContent = this.arenaState ? 'AI自动对弈' : this.rushState ? '战术冲刺' : this.guessState ? '猜大师' : this.activeRepertoire ? '武器库抽考' : this.demoMode === 'book' ? '自动打谱' : this.demoMode === 'replay' ? '自动回放' : this.activeEndgameId ? '实用残局' : this.activeDrillId ? '杀法战术' : this.courseId ? '讲解课程' : this.mode === 'book' ? '棋谱陪练' : this.mode === 'free' ? '自由分析' : '引擎陪练';
    const checking = !this.gameOver && this.isKingExposed(this.turn === 'w' ? 'K' : 'k');
    $('turn-text').textContent = this.rushState ? (this.rushState.over ? '冲刺结束' : `剩 ${this.formatClock(this.rushState.remainSec * 1000)}`) : this.guessState ? (this.guessState.done ? '猜招完成' : `猜${this.guessState.side === 'w' ? '红方' : '黑方'}招`) : this.activeRepertoire ? (this.activeRepertoire.done ? '抽考完成' : '背招抽考') : this.blunderStop ? '教练刹车中' : this.demoPlaying ? '自动演示中' : this.preview ? '变化推演中' : this.gameOver ? '已结束' : this.thinkStop ? '思考停点' : this.paused ? '复盘 / 已暂停' : `${this.turn === 'w' ? '红' : '黑'}方${checking ? '被将军' : '走棋'}`;
    $('btn-pause').textContent = this.paused ? '继续陪练' : '暂停陪练';
    $('btn-pause').disabled = this.gameOver || Boolean(this.thinkStop) || Boolean(this.blunderStop) || inSpecial || Boolean(this.demoMode) || this.cursor !== this.history.length || this.courseState()?.status === 'complete';
    $('btn-undo').disabled = (this.cursor === 0 && !this.activeDrillId) || Boolean(this.demoMode) || Boolean(this.rushState) || Boolean(this.guessState) || Boolean(this.activeRepertoire);
    $('btn-retry').disabled = (!this.activeDrillId && !this.history.slice(0, this.cursor).some(m => m.source === 'human')) || Boolean(this.demoMode) || Boolean(this.rushState) || Boolean(this.guessState) || Boolean(this.activeRepertoire);
    $('btn-continue').hidden = this.cursor === this.history.length || inSpecial || Boolean(this.demoMode);
    $('book-status').textContent = this.bookMessage();

    $('practice-banner').hidden = !this.practiceReturn;
    if ($('btn-next-mistake')) {
      $('btn-next-mistake').hidden = !this.activeMistakeId || this.mistakes.length <= 1;
    }
    $('practice-label').textContent = this.rushState
      ? '⚡ 3 分钟战术冲刺中（原局已暂存）'
      : this.guessState
        ? `🎯 猜大师下一手 · ${this.guessState.title}（原局已暂存）`
        : this.activeRepertoire
          ? `📚 武器库记忆抽考 · ${this.currentRepertoireCard()?.title || ''}（原局已暂存）`
          : this.activeEndgameId
            ? `实用残局陪练 · ${this.currentEndgame()?.title || ''}（原局已暂存）`
            : this.activeDrillId
              ? `杀法战术训练 · ${this.currentDrill()?.title || ''}（原局已暂存）`
              : this.activeMistakeId
                ? '错题重练 · 先独立尝试，系统会自动判定是否过关'
                : '';

    this.renderDemoBanner();
    this.renderPreviewBanner();
    this.renderBoard();
    this.renderEvaluation();
    this.renderCoach();
    this.renderHistory();
    this.renderTreeBranches?.();
    this.renderAnalysis();
    this.renderChart();
    this.renderBatchStatus();
    this.renderMistakeSummary();
    this.renderDrillSummary();
    this.renderDrillPanel();
    this.renderRushSummary?.();
    this.renderRushPanel?.();
    this.renderArenaPanel?.();
    this.renderGuessPanel?.();
    this.renderRepertoireBadge?.();
    this.renderRepertoirePanel?.();
    this.renderEndgameSummary?.();
    this.renderEndgamePanel?.();
    this.renderBlunderCard?.();
    this.renderMateRadar?.();
    this.renderClock?.();
    this.syncClockTimer?.();
    this.renderGrowthBadge?.();
    this.renderCourse();
    this.renderThinking();
    this.renderWorkspaceTabs?.();
  }

  setLeftTab(tab) {
    if (!['play', 'drill', 'book'].includes(tab)) return;
    this.leftTab = tab;
    this.renderWorkspaceTabs();
  }

  setReviewTab(tab) {
    if (!['explain', 'mode', 'engine'].includes(tab)) return;
    this.reviewTab = tab;
    this.renderWorkspaceTabs();
  }

  toggleFocusMode(force = null) {
    this.focusMode = typeof force === 'boolean' ? force : !this.focusMode;
    this.renderWorkspaceTabs();
  }

  activeModeTabInfo() {
    if (this.arenaState) return { key: 'arena', label: '🤖 测评台' };
    if (this.physicalCameraActive) return { key: 'camera', label: '🎥 摄像头' };
    if (this.rushState) return { key: 'rush', label: '⚡ 冲刺' };
    if (this.guessState) return { key: 'guess', label: '🎯 猜大师' };
    if (this.activeRepertoire) return { key: 'rep', label: '📚 武器库' };
    if (this.activeEndgameId) return { key: 'endgame', label: '♟ 残局' };
    if (this.activeDrillId) return { key: 'drill', label: '⚔ 杀法题' };
    const cState = this.courseState();
    if (cState) {
      const vars = cState.course?.variations || [];
      return {
        key: `course:${this.courseId || ''}`,
        label: vars.length ? `🔀 变招(${vars.length})` : '📖 开局课'
      };
    }
    return null;
  }

  renderWorkspaceTabs() {
    const appEl = document.querySelector?.('.app');
    if (appEl) appEl.classList.toggle('focus-mode', Boolean(this.focusMode));
    const focusBtn = $('btn-focus-mode');
    if (focusBtn) {
      focusBtn.setAttribute('aria-pressed', this.focusMode ? 'true' : 'false');
      focusBtn.textContent = this.focusMode ? '✕ 退出专注' : '🎯 专注模式';
    }

    for (const key of ['play', 'drill', 'book']) {
      const active = this.leftTab === key;
      const btn = $(`tab-setup-${key}`);
      const pane = $(`setup-pane-${key}`);
      if (btn) {
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
      }
      if (pane) pane.hidden = !active;
    }

    const modeInfo = this.activeModeTabInfo();
    const modeSig = this.demoMode
      ? `demo:${this.demoMode}:${this.courseId || ''}:${this.courseVariationId || ''}`
      : (modeInfo ? modeInfo.key : 'none');

    if (modeSig !== this._lastModeSig) {
      this._lastModeSig = modeSig;
      if (this.demoMode) {
        this.reviewTab = 'explain';
      } else if (modeInfo) {
        this.reviewTab = 'mode';
      } else if (this.reviewTab === 'mode') {
        this.reviewTab = 'explain';
      }
    }
    if (!modeInfo && this.reviewTab === 'mode') this.reviewTab = 'explain';

    const explainBtn = $('tab-review-explain');
    if (explainBtn) explainBtn.textContent = this.demoMode ? '💡 为啥走这里' : '💡 招法解读';
    const modeBtn = $('tab-review-mode');
    if (modeBtn) {
      modeBtn.hidden = !modeInfo;
      if (modeInfo) modeBtn.textContent = modeInfo.label;
    }

    const coachPanel = $('coach-panel');
    if (coachPanel) coachPanel.hidden = Boolean(this.demoMode);

    for (const key of ['explain', 'mode', 'engine']) {
      const active = this.reviewTab === key && (key !== 'mode' || Boolean(modeInfo));
      const btn = $(`tab-review-${key}`);
      const pane = $(`review-pane-${key}`);
      if (btn) {
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
      }
      if (pane) pane.hidden = !active;
    }
  }

  scoreText(e, side = 1) {
    if (!e) return '—';
    const n = e.value * side;
    if (e.type === 'mate') return n > 0 ? `杀 ${Math.abs(n)}` : n < 0 ? `被杀 ${Math.abs(n)}` : '将死';
    return (n > 0 ? '+' : '') + (n / 100).toFixed(2);
  }

  renderEvaluation() {
    if (this.rushState || this.activeRepertoire || this.activeDrillId) {
      $('red-score').textContent = this.rushState ? `${this.rushState.score}分` : this.activeRepertoire ? '抽考' : '杀法';
      $('black-score').textContent = this.rushState ? '♥'.repeat(Math.max(0, this.rushState.lives)) : this.activeRepertoire ? 'SM-2' : '专项';
      $('eval-verdict').textContent = this.rushState ? (this.rushState.over ? '冲刺结束' : '快速计算战术杀招') : this.activeRepertoire ? (this.activeRepertoire.done ? '路线抽考完成' : '独立背出准备招法') : (this.drillStatus === 'solved' ? '杀棋成功' : '独立寻找绝杀');
      $('eval-fill').style.width = (this.drillStatus === 'solved' || this.activeRepertoire?.done) ? '100%' : '50%';
      $('eval-depth').textContent = '专项训练期间默认关闭引擎剧透';
      return;
    }
    if (this.gameOver) {
      const result = this.outcome(), redWin = result.startsWith('红方获胜'), blackWin = result.startsWith('黑方获胜');
      if (redWin || blackWin) {
        $('red-score').textContent = redWin ? '胜' : '负';
        $('black-score').textContent = blackWin ? '胜' : '负';
        $('eval-fill').style.width = redWin ? '100%' : '0%';
      } else {
        $('red-score').textContent = '—';
        $('black-score').textContent = '—';
        $('eval-fill').style.width = '50%';
      }
      $('eval-verdict').textContent = result;
      $('eval-depth').textContent = '练习已结束或暂停';
      return;
    }
    const e = this.currentEval;
    $('red-score').textContent = this.scoreText(e);
    $('black-score').textContent = this.scoreText(e, -1);
    const v = e?.value || 0;
    $('eval-verdict').textContent = !e ? '等待当前局面评分' : e.type === 'mate' ? (v > 0 ? '红方有杀棋' : v < 0 ? '黑方有杀棋' : '已到将死局面') : Math.abs(v) < 50 ? '局面接近均势' : (v > 0 ? '红方' : '黑方') + (Math.abs(v) < 200 ? '稍优' : '明显占优');
    $('eval-fill').style.width = (e ? (e.type === 'mate' ? (v > 0 ? 98 : 2) : 50 + 46 * Math.tanh(v / 400)) : 50) + '%';
    $('eval-depth').textContent = e ? `深度 ${e.depth} · ${e.done ? '本次计算完成' : '计算中'}` : '正在计算当前局面…';
  }

  renderAnalysis() {
    const el = $('analysis-lines');
    el.replaceChildren();
    if (!this.preview) this.arrowGroup.replaceChildren();
    const bookGuideMove = !this.demoMode && !this.preview && !this.thinkStop && !this.gameOver &&
      this.mode === 'book' && this.bookGuideArrow && this.turn === this.humanSide
      ? this.bookMove()
      : null;
    if (bookGuideMove) this.drawArrow(bookGuideMove, true, 'preview');
    if (this.glossaryDemoArrow) this.drawArrow(this.glossaryDemoArrow, true, 'preview');
    if (this.demoMode === 'book' && !this.preview && this.cursor < this.history.length && this.history[this.cursor]?.uci) {
      this.drawArrow(this.history[this.cursor].uci, true, 'preview');
    }
    const radarCtx = this.currentMateRadarContext?.();
    if (radarCtx && this.radarLevel >= 3 && radarCtx.hintMove) {
      this.drawArrow(radarCtx.hintMove, true, 'preview');
    }

    if (this.demoPlaying) {
      const p = document.createElement('p');
      p.className = 'subtle';
      p.textContent = '自动演示期间暂停引擎候选取样；随时按“暂停”即可查看当前局面的皮卡鱼分析。';
      el.appendChild(p);
      return;
    }
    if (this.activeRepertoire?.hintArrow) {
      this.drawArrow(this.activeRepertoire.hintArrow, true, 'preview');
    }
    if (this.activeDrillId || this.rushState || this.guessState || this.activeRepertoire) {
      const p = document.createElement('p');
      p.className = 'subtle';
      p.textContent = this.guessState
        ? '猜大师模式期间隐藏引擎候选，先独立猜出大师下一手！'
        : this.activeRepertoire
          ? '武器库记忆抽考期间隐藏引擎候选，如忘记招法可点上方“提示本步箭头”。'
          : '战术训练期间隐藏引擎候选，请独立计算杀招。';
      el.appendChild(p);
      return;
    }
    if (this.thinkStop && !this.thinkStop.engineHints) {
      const p = document.createElement('p');
      p.className = 'subtle';
      p.textContent = '已进入思考停点。先比较自己的候选走法，需要时再主动查看引擎建议。';
      el.appendChild(p);
      return;
    }
    if (!$('show-hints').checked) {
      const p = document.createElement('p');
      p.className = 'subtle';
      p.textContent = '提示已收起。评分仍会更新，先试着找出你的计划。';
      el.appendChild(p);
      return;
    }
    if (!this.lastData?.lines?.length) { el.textContent = '等待引擎给出候选走法…'; return; }

    const baseFen = this.toFEN();
    for (const [i, line] of this.lastData.lines.slice(0, 3).entries()) {
      const div = document.createElement('div');
      div.className = 'analysis-line';
      div.title = '点击在棋盘推演这条变化，悬停预览第一步箭头';
      const top = document.createElement('div');
      top.className = 'analysis-top';
      const g = new XiangqiRules(baseFen), names = [], validUcis = [];
      for (const m of (line.pv || []).slice(0, 5)) {
        try { const name = g.notation(m); g.play(m); names.push(name); validUcis.push(m); } catch { break; }
      }
      const name = document.createElement('span');
      name.textContent = `${i + 1}. ${names[0] || '—'}`;
      const score = document.createElement('span');
      score.textContent = '红 ' + this.scoreText({ value: redScore(line, this.turn), type: line.scoreType });
      top.append(name, score);

      const pv = document.createElement('div');
      pv.className = 'analysis-pv';
      pv.textContent = names.slice(1).join(' → ') || '单步候选';
      const hint = document.createElement('div');
      hint.className = 'analysis-pv-hint';
      hint.textContent = '点击在棋盘推演 ↗';
      div.append(top, pv, hint);

      div.onmouseenter = () => {
        if (this.preview || !validUcis[0]) return;
        this.arrowGroup.replaceChildren();
        this.drawArrow(validUcis[0], i === 0, 'preview');
      };
      div.onmouseleave = () => {
        if (this.preview) return;
        this.arrowGroup.replaceChildren();
        const first = this.lastData?.lines?.[0]?.pv?.[0];
        if (first) this.drawArrow(first, true);
      };
      div.onclick = () => { if (validUcis.length) this.startPreview(baseFen, validUcis, `候选第 ${i + 1} 线`); };

      el.appendChild(div);
      if (!this.preview && i === 0 && validUcis[0]) this.drawArrow(validUcis[0], true);
    }
  }

  lossAt(index) {
    const move = this.history[index];
    return move ? moveAssessment(move, this.evaluations[index], this.evaluations[index + 1]).loss : null;
  }

  coachIndex() {
    let i = this.cursor - 1;
    if (!this.paused && this.mode !== 'free') {
      for (let j = i; j >= 0; j--) if (this.history[j].source === 'human') { i = j; break; }
    }
    return i;
  }

  fillRationaleBox(container, rat) {
    if (!container || !rat) return;
    container.replaceChildren();
    const rows = [
      { label: '💡 为啥走这里：', text: rat.why, cls: '' },
      { label: rat.hasSkippedCapture ? '🛡 为啥不吃对方的棋：' : '🛡 吃子判断：', text: rat.whyNotCapture, cls: rat.hasSkippedCapture ? 'anti-greed' : '' },
      { label: '✨ 走这里的好处：', text: (rat.benefits || []).join(' '), cls: '' }
    ].filter(r => r.text);
    if (!rows.length) { container.hidden = true; return; }
    for (const r of rows) {
      const div = document.createElement('div');
      div.className = `rationale-row ${r.cls}`;
      const strong = document.createElement('strong');
      strong.textContent = r.label;
      div.append(strong, document.createTextNode(r.text));
      container.appendChild(div);
    }
    container.hidden = false;
  }

  renderCoach() {
    const el = $('coach-text'), i = this.coachIndex();
    $('btn-save-mistake').disabled = i < 0 || Boolean(this.activeDrillId);
    $('move-grade').hidden = i < 0 || Boolean(this.activeDrillId);
    $('move-facts').replaceChildren();
    if ($('coach-rationale')) { $('coach-rationale').replaceChildren(); $('coach-rationale').hidden = true; }
    if ($('move-motifs')) { $('move-motifs').replaceChildren(); $('move-motifs').hidden = true; }
    if ($('move-note-wrap')) $('move-note-wrap').hidden = i < 0 || Boolean(this.activeDrillId);
    if ($('move-note-input') && i >= 0) $('move-note-input').value = this.moveNotes[i + 1] || '';
    $('coach-reference').hidden = true;
    $('btn-coach-reference').disabled = true;
    $('btn-coach-reference').textContent = '对照当时推荐';
    if ($('btn-preview-reference')) $('btn-preview-reference').hidden = true;

    const verdictEl = $('mistake-verdict');
    if (verdictEl) {
      if (this.activeMistakeId && this.mistakeFeedback) {
        verdictEl.hidden = false;
        verdictEl.className = `mistake-verdict ${this.mistakeFeedback.status}`;
        verdictEl.textContent = this.mistakeFeedback.message;
      } else {
        verdictEl.hidden = true;
      }
    }

    if (i < 0) {
      el.textContent = '先独立选择一手。落子后会说明吃子、将军和直接威胁，并可收藏为错题重练。';
      return;
    }
    const m = this.history[i], a = this.evaluations[i], b = this.evaluations[i + 1];
    const assessment = moveAssessment(m, a, b);
    $('move-grade').textContent = assessment.label;
    $('move-grade').dataset.kind = assessment.kind;

    if ($('move-motifs') && typeof detectPositionMotifs === 'function') {
      try {
        const motifs = detectPositionMotifs(m.fen, m.uci);
        if (motifs.length) {
          $('move-motifs').hidden = false;
          for (const motif of motifs) {
            const chip = document.createElement('span');
            chip.className = `motif-chip ${motif.tone}`;
            chip.textContent = motif.tag;
            chip.title = motif.detail;
            $('move-motifs').appendChild(chip);
          }
        }
      } catch {}
    }

    if (!this.demoMode && $('coach-rationale') && typeof explainMoveRationale === 'function') {
      try {
        const cState = this.courseState();
        const lessonStep = cState?.activeSteps?.[i] || null;
        const rat = explainMoveRationale(m.fen, m.uci, { lessonStep });
        this.fillRationaleBox($('coach-rationale'), rat);
      } catch {}
    }

    try {
      for (const fact of moveFacts(m.fen, m.uci)) {
        const li = document.createElement('li');
        li.textContent = fact;
        $('move-facts').appendChild(li);
      }
    } catch {}

    const reference = [];
    if (a?.bestMove) {
      const g = new XiangqiRules(m.fen);
      for (const uci of (a.pv?.length ? a.pv : [a.bestMove]).slice(0, 5)) {
        try { const name = g.notation(uci); g.play(uci); reference.push(name); } catch { break; }
      }
    }
    $('btn-coach-reference').disabled = !reference.length;
    $('btn-coach-reference').textContent = this.referenceIndex === i ? '收起当时推荐' : '对照当时推荐';
    if ($('btn-preview-reference')) $('btn-preview-reference').hidden = !reference.length;
    if (reference.length && this.referenceIndex === i) {
      $('coach-reference').hidden = false;
      $('coach-reference').textContent = `当时推荐：${reference.join(' → ')}。点击“在棋盘推演”可逐步查看后续变化。`;
    }

    if (this.gameOver) { el.textContent = this.outcome() + '。可点“全盘复盘”回顾失误，或收藏关键一步。'; return; }
    if (!b) { el.textContent = `${m.name}。正在评估这一步；请等当前局面计算完成后再比较。`; return; }
    if (!a) { el.textContent = `${m.name} 后红方评分为 ${this.scoreText(b)}。走棋前的评分尚未完成，可点“全盘复盘”补齐。`; return; }

    const loss = this.lossAt(i), who = isRed(m.piece) ? '红方' : '黑方';
    if (assessment.reason === 'missed-mate') {
      el.textContent = `${who} ${m.name}：错失了己方必杀机会！已自动收录进错题本，建议点“在棋盘推演”核对杀招。`;
      return;
    }
    if (assessment.reason === 'blundered-mate') {
      el.textContent = `${who} ${m.name}：这一步让对方走出了杀棋！已自动收录进错题本，请退回重算防守。`;
      return;
    }
    if (loss === null) {
      el.textContent = `${m.name} 后，${b.type === 'mate' ? (b.value > 0 ? '红方出现杀棋' : '黑方出现杀棋') : '局面已离开原来的杀棋变化'}。打开提示，沿着变化核对攻防。`;
      return;
    }
    const detail = loss >= 150 ? '局势损失较大，值得退回这一步重算。' : loss >= 50 ? '局势有所下降，可以比较其他候选走法。' : '这一步基本保持了局势，继续观察对方的威胁。';
    el.textContent = `${who} ${m.name}：红方评分 ${this.scoreText(a)} → ${this.scoreText(b)}。${detail}（前后评分差仅供参考。）`;
  }

  renderHistory() {
    const list = $('move-list');
    list.replaceChildren();
    if (!this.history.length) {
      const p = document.createElement('p');
      p.className = 'subtle';
      p.textContent = '棋谱会随你的落子记录在这里。';
      list.appendChild(p);
    }
    let row, round = 0;
    this.history.forEach((m, i) => {
      const red = isRed(m.piece);
      if (red || !row) {
        row = document.createElement('div');
        row.className = 'move-row';
        const n = document.createElement('span');
        n.className = 'move-number';
        n.textContent = String(++round).padStart(2, '0');
        row.appendChild(n);
        if (!red) row.appendChild(document.createElement('span'));
        list.appendChild(row);
      }
      const btn = document.createElement('button');
      btn.className = `move-button ${red ? 'red' : ''} ${i + 1 === this.cursor ? 'active' : ''}`;
      btn.textContent = m.name;
      btn.title = `第 ${i + 1} 手 · ${m.source === 'book' ? '棋谱着法' : m.source === 'engine' ? '引擎着法' : m.source === 'record' ? '历史着法' : '你的着法'} · 点击复盘`;
      const assessment = moveAssessment(m, this.evaluations[i], this.evaluations[i + 1]);
      if (assessment.reason === 'missed-mate' || assessment.reason === 'blundered-mate') {
        const s = document.createElement('span');
        s.className = 'score-loss';
        s.textContent = assessment.label;
        btn.appendChild(s);
      } else if (assessment.loss >= 100) {
        const s = document.createElement('span');
        s.className = 'score-loss';
        s.textContent = `损失 ≈ ${(assessment.loss / 100).toFixed(2)}`;
        btn.appendChild(s);
      }
      btn.onclick = () => this.review(i + 1);
      row.appendChild(btn);
    });
    $('move-count').textContent = `${this.cursor} / ${this.history.length} 手`;
    $('btn-first').disabled = $('btn-prev').disabled = this.cursor === 0;
    $('btn-last').disabled = $('btn-next').disabled = this.cursor === this.history.length;
    if (this.cursor === this.history.length) list.scrollTop = list.scrollHeight;
  }

  renderChart() {
    const svg = $('score-chart');
    svg.replaceChildren(this.createSVG('line', { x1: 0, y1: 31, x2: 500, y2: 31, stroke: '#d9ded1', 'stroke-dasharray': '4 4' }));
    const n = Math.max(this.history.length, 1), points = [];
    this.evaluations.forEach((e, i) => {
      if (e) {
        const val = e.type === 'mate' ? (e.value > 0 ? 1000 : -1000) : e.value;
        points.push([i / n * 490 + 5, 31 - 26 * Math.tanh(val / 400), i]);
      }
    });
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      if (b[2] === a[2] + 1) {
        svg.appendChild(this.createSVG('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: '#69866b', 'stroke-width': 2 }));
      }
    }
    for (const [x, y, i] of points) {
      svg.appendChild(this.createSVG('circle', { cx: x, cy: y, r: i === this.cursor ? 4.5 : 2.5, fill: i === this.cursor ? '#ae4a3c' : '#69866b' }));
    }
    this.renderReviewSummary();
  }

  renderReviewSummary() {
    const box = $('review-summary');
    if (!box || typeof summarizeGameReview !== 'function') return;
    if (this.activeDrillId || this.history.length < 2) { box.hidden = true; return; }
    const summary = summarizeGameReview(this.history, this.evaluations);
    if (summary.analyzedCount < 2) { box.hidden = true; return; }

    box.hidden = false;
    box.replaceChildren();
    const grid = document.createElement('div');
    grid.className = 'review-summary-grid';
    for (const [side, label] of [['w', '红方参考表现'], ['b', '黑方参考表现']]) {
      const s = summary.stats[side];
      const card = document.createElement('div');
      card.className = 'review-stat';
      const strong = document.createElement('strong');
      strong.textContent = `${label}：${s.accuracy === null ? '—' : s.accuracy + '%'}`;
      const detail = document.createElement('span');
      detail.className = 'micro';
      detail.textContent = s.total ? `首选 ${s.best} · 可改进 ${s.inaccuracy} · 大失误 ${s.mistake}` : '暂无已评估着法';
      card.append(strong, detail);
      grid.appendChild(card);
    }
    box.appendChild(grid);

    if (summary.turningPoints.length) {
      const label = document.createElement('div');
      label.className = 'micro';
      label.textContent = '关键转折点（点击直接跳转复盘）：';
      const wrap = document.createElement('div');
      wrap.className = 'turning-points';
      for (const tp of summary.turningPoints) {
        const chip = document.createElement('button');
        chip.className = `turning-chip ${tp.kind === 'inaccuracy' ? 'inaccuracy' : ''}`;
        chip.textContent = `第${tp.ply}手 ${tp.name} · ${tp.loss !== null ? `-${(tp.loss / 100).toFixed(2)}` : tp.label}`;
        chip.onclick = () => this.review(tp.ply);
        wrap.appendChild(chip);
      }
      box.append(label, wrap);
    }
  }

  importRecord() {
    try {
      const rawText = $('record-text').value;
      if (typeof parsePGNTree === 'function') {
        const tree = parsePGNTree(rawText);
        if ((this.history.length || this.practiceReturn) &&
            !window.confirm('导入会替换当前练习和暂存的原局。需要保留时请先导出。继续吗？')) return;
        $('import-dialog')?.close();
        this.loadImportedTree(tree);
        return;
      }
      const parsed = parseRecord(rawText);
      if ((this.history.length || this.practiceReturn) &&
          !window.confirm('导入会替换当前练习和暂存的原局。需要保留时请先导出。继续吗？')) return;
      this.stopBatchReview(false);
      this.exitPreview(false);
      this.cancelAnalysis();
      this.book = { ...parsed, id: 'custom', description: `自选棋谱 · ${parsed.moves.length} 手${parsed.hasVariations ? ' · 已仅提取主线' : ''}` };
      this.practiceReturn = null;
      this.clearSpecialModes(false);
      this.referenceIndex = null;
      this.courseId = null;
      this.courseFinished = false;
      this.courseDepartureSeen = false;
      this.thinkStop = null;
      this.thinkingAcknowledged = [];
      this.lessonRevealKey = null;
      this.books = this.books.filter(b => b.id !== 'custom');
      this.books.push(this.book);
      this.populateBooks();
      $('book-select').value = 'custom';
      $('import-dialog').close();
      this.startBookDemo(false);
      this.moveNotes = parsed.notes ? { ...parsed.notes } : {};
      this.renderCoach();
      this.toast(parsed.hasVariations ? '已导入主线并开始自动演示（变着未导入）。' : '棋谱已导入，开始 1 秒/步自动演示；可随时暂停或切为动手跟练。');
    } catch (error) {
      $('import-error').textContent = error.message;
    }
  }

  exportRecord() {
    let pgnContent = '';
    if (this.gameTree && this.gameTree.countBranches() > 0) {
      for (const [plyKey, text] of Object.entries(this.moveNotes || {})) {
        const nodeId = this.treeNodeIds[Number(plyKey)];
        if (nodeId && this.gameTree.nodes[nodeId]) this.gameTree.nodes[nodeId].comment = text;
      }
      pgnContent = this.gameTree.toPGN();
    } else {
      const offset = this.rootFen.split(' ')[1] === 'b' ? 1 : 0;
      const movetext = this.history.map((m, i) => {
        const round = Math.floor((i + offset) / 2) + 1;
        const rawNote = this.moveNotes?.[i + 1];
        const noteText = rawNote ? ` {${rawNote.replace(/[{}]/g, '')}}` : '';
        return `${isRed(m.piece) ? round + '. ' : i === 0 ? round + '... ' : ''}${m.uci}${noteText}`;
      }).join(' ');
      const rows = ['[Event "象棋研习室练习"]', `[FEN "${this.rootFen}"]`, '[Result "*"]', '', movetext + ' *'];
      pgnContent = rows.join('\n');
    }
    const url = URL.createObjectURL(new Blob([pgnContent], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = '象棋研习室-' + new Date().toISOString().slice(0, 10) + '.pgn';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ===== Courses & Critical Checkpoints =====
  courseState() { return this.courseId && this.mode === 'book' ? coursePosition(this.courseId, this.rootFen, this.history, this.cursor, this.courseVariationId) : null; }
  decisionKey() { return decisionKey(this.toFEN(), this.cursor, this.humanSide); }

  loadCourseProgress() {
    try {
      const saved = JSON.parse(localStorage.getItem('xiangqi-courses-v1'));
      for (const course of OPENING_COURSES) {
        const item = saved?.[course.id];
        if (Number.isSafeInteger(item?.completions) && item.completions > 0 && item.completions <= 100000) {
          this.courseProgress[course.id] = { completions: item.completions, completedAt: Number.isFinite(item.completedAt) ? item.completedAt : null };
        }
      }
    } catch {}
  }

  syncCourseCompletion() {
    if (this.demoMode) return;
    const state = this.courseState();
    if (state?.status !== 'complete') return;
    this.paused = true;
    this.thinkStop = null;
    if (this.courseFinished) return;
    this.courseFinished = true;
    this.courseProgress[state.course.id] = { completions: (this.courseProgress[state.course.id]?.completions || 0) + 1, completedAt: Date.now() };
    try { localStorage.setItem('xiangqi-courses-v1', JSON.stringify(this.courseProgress)); } catch { this.toast('课程已完成；浏览器未能保存完成记录。'); }
    this.scheduleServerSync();
    this.describeBook();
  }

  considerCritical(analysis = null) {
    if (!this.thinkingEnabled || this.paused || this.gameOver || this.mode === 'free' || this.activeDrillId ||
        this.turn !== this.humanSide || this.cursor !== this.history.length || this.thinkStop) return false;
    const key = this.decisionKey();
    if ((this.thinkingAcknowledged || []).includes(key)) return false;
    const course = this.courseState();
    const stop = criticalPosition({
      fen: this.toFEN(),
      humanSide: this.humanSide,
      lastMove: this.history[this.cursor - 1],
      course,
      departureSeen: this.courseDepartureSeen,
      analysis
    });
    if (!stop) return false;
    this.thinkStop = { ...stop, key, revealed: false, engineHints: false };
    if (course?.status === 'deviated') this.courseDepartureSeen = true;
    this.hintsVisible = false;
    $('show-hints').checked = false;
    this.clearSelection();
    this.render();
    this.persist();
    return true;
  }

  releaseThinking() {
    if (!this.thinkStop) return;
    this.thinkingAcknowledged = [...(this.thinkingAcknowledged || []), this.thinkStop.key].slice(-100);
    this.thinkStop = null;
    if (this.cursor === this.history.length && this.courseState()?.status !== 'complete') this.paused = false;
    this.render();
    this.requestAnalysis();
    this.persist();
  }

  renderThinking() {
    const stop = this.thinkStop;
    $('thinking-card').hidden = !stop;
    document.querySelector('.board-frame')?.classList.toggle('thinking-locked', Boolean(stop));
    if (!stop) return;
    const reasons = stop.reasons.map(reason => { const li = document.createElement('li'); li.textContent = reason; return li; });
    $('thinking-reasons').replaceChildren(...reasons);
    $('thinking-question').textContent = stop.question;
    $('thinking-answer').hidden = !stop.revealed;
    $('thinking-answer').textContent = stop.answer;
    $('btn-think-hint').disabled = stop.revealed;
  }

  renderCourse() {
    const state = this.courseState();
    $('course-panel').hidden = !state;
    if (!state) return;
    const { course, variation, activeMoves, activeSteps, status } = state;
    $('course-title').textContent = course.title;
    $('course-progress').textContent = `${Math.min(this.cursor, activeMoves.length)} / ${activeMoves.length} 手`;

    const branchBar = $('course-branch-bar');
    if (branchBar) {
      branchBar.hidden = !variation;
      if (variation) {
        $('course-branch-title').textContent = variation.title;
        $('course-branch-compare').textContent = `变动对比：${variation.compare}`;
        $('course-branch-impact').textContent = `局面变化：${variation.impact}`;
        $('course-branch-counter').textContent = `应对思路：${variation.counterPlan}`;
      }
    }

    $('course-goal').textContent = this.humanSide === 'w' ? `你执红：${course.redGoal}` : `你执黑：${course.blackGoal}`;
    $('course-next').textContent = status === 'complete'
      ? (variation ? '本条变招演练已完成' : '本课演示已完成')
      : status === 'deviated'
        ? '已经变招，先重新判断双方威胁'
        : this.demoMode === 'book' && this.cursor > 0 && state.previous
          ? `第 ${this.cursor} 手 · ${this.history[this.cursor - 1].name}：${state.previous.title}`
          : `本步目标：${state.next.title}`;
    const recent = status === 'deviated' ? [] : activeSteps.slice(Math.max(0, this.cursor - 2), Math.min(this.cursor, activeSteps.length));
    $('course-why').textContent = status === 'complete'
      ? (variation ? `变招总结：${variation.counterPlan}` : course.summary)
      : status === 'deviated'
        ? '变招也可能是好棋。引擎会接手应招；你可以研究新局面，也可以退回课程主线。'
        : recent.length
          ? recent.map((note, i) => `${(this.cursor - recent.length + i) % 2 === 0 ? '红方' : '黑方'}：${note.why}`).join('\n')
          : '每走一步，先检查对方威胁，再完成出子目标。下方讲解会随双方落子更新。';
    $('course-caution').textContent = status === 'following' ? (state.previous?.avoid || '先理解目的，再逐步熟悉走法；对方不必照着这条示例主线应招。') : status === 'deviated' ? '可以继续研究变招，或返回偏离前的课程位置。返回会舍弃后续着法，需要保留时先导出。' : '完成演练不代表已经掌握全部变化；再对比下方其他变招，或从这里继续实战。';
    $('btn-course-demo').hidden = status !== 'following' || Boolean(this.demoMode);
    $('btn-course-rewind').hidden = status !== 'deviated' || Boolean(this.demoMode);
    $('btn-course-finish').hidden = status !== 'complete';
    if (this.demoMode === 'book' && status === 'complete') {
      $('btn-course-finish').textContent = '从最终局面和 AI 实战';
    } else {
      $('btn-course-finish').textContent = '从这里继续实战';
    }
    const reveal = status === 'following' && this.lessonRevealKey === this.decisionKey();
    $('course-demo').hidden = !reveal;
    $('btn-course-demo').textContent = reveal ? '收起本步示范' : '看本步示范';
    if (reveal) {
      const g = new XiangqiRules(this.toFEN());
      $('course-demo').textContent = `示范：${g.notation(state.next.move)}。${state.next.why}`;
    }

    const varSection = $('course-variations-section');
    const varList = $('course-variations-list');
    if (varSection && varList) {
      const variations = course.variations || [];
      varSection.hidden = !variations.length;
      varList.replaceChildren();
      for (const v of variations) {
        const isActive = variation?.id === v.id;
        const atFork = !isActive && (this.cursor === v.atPly || this.cursor === v.atPly + 1);
        const card = document.createElement('article');
        card.className = `variation-card ${isActive ? 'active' : ''} ${atFork ? 'at-fork' : ''}`;

        const head = document.createElement('div');
        head.className = 'variation-head';
        const title = document.createElement('strong');
        title.textContent = v.title;
        const tag = document.createElement('span');
        tag.className = `variation-tag ${isActive ? 'active' : atFork ? 'fork' : ''}`;
        tag.textContent = isActive ? '当前分支' : atFork ? `第${v.atPly + 1}手可分叉` : `第${v.atPly + 1}手分叉`;
        head.append(title, tag);

        const cmp = document.createElement('p');
        cmp.className = 'variation-copy';
        cmp.textContent = `变动：${v.compare}`;
        const counter = document.createElement('p');
        counter.className = 'variation-copy';
        counter.textContent = `应对：${v.counterPlan}`;

        const actions = document.createElement('div');
        actions.className = 'variation-actions';
        const btnDemo = document.createElement('button');
        btnDemo.className = 'button primary';
        btnDemo.type = 'button';
        btnDemo.textContent = '▶ 1秒演示此变招';
        btnDemo.onclick = () => this.demoVariation(v.id);

        const btnPractice = document.createElement('button');
        btnPractice.className = 'button';
        btnPractice.type = 'button';
        btnPractice.textContent = '✍ 动手练此变招';
        btnPractice.onclick = () => this.practiceVariation(v.id);

        actions.append(btnDemo, btnPractice);
        card.append(head, cmp, counter, actions);
        varList.appendChild(card);
      }
    }
  }

  // ===== Mistakes & Closed-Loop Review =====
  loadMistakes() {
    try {
      const saved = JSON.parse(localStorage.getItem('xiangqi-mistakes-v1'));
      if (!Array.isArray(saved)) return;
      for (const item of saved.slice(0, 100)) {
        try {
          const entry = validateStudyEntry(item);
          if (!this.mistakes.some(m => m.id === entry.id)) this.mistakes.push(entry);
        } catch {}
      }
    } catch {}
  }

  saveMistakes() {
    try { localStorage.setItem('xiangqi-mistakes-v1', JSON.stringify(this.mistakes)); }
    catch {
      if (!this.mistakeStorageWarning) {
        this.mistakeStorageWarning = true;
        this.toast('错题暂存于本次页面，浏览器未能写入本地存储。');
      }
    }
    this.scheduleServerSync();
  }

  captureMistakes() {
    let added = false;
    for (let i = 0; i < this.history.length; i++) {
      const entry = createStudyEntry(this, i);
      if (entry && !this.mistakes.some(item => item.id === entry.id)) {
        this.mistakes = addStudyEntry(this.mistakes, entry);
        added = true;
      }
    }
    if (added) { this.saveMistakes(); this.renderMistakeSummary(); }
  }

  saveCurrentMistake() {
    const entry = createStudyEntry(this, this.coachIndex(), true);
    if (!entry) return;
    const exists = this.mistakes.some(item => item.id === entry.id);
    this.mistakes = addStudyEntry(this.mistakes, entry);
    this.saveMistakes();
    this.renderMistakeSummary();
    this.toast(exists ? '这一步已在错题本中。' : '已收藏，打开“我的错题本”即可重练。');
  }

  renderMistakeSummary() {
    const unmastered = this.mistakes.filter(m => !m.mastered).length;
    $('mistake-count').textContent = String(this.mistakes.length);
    $('mistake-summary').textContent = this.mistakes.length
      ? `共 ${this.mistakes.length} 道错题（待攻克 ${unmastered} 道），换局换端口都不会丢失。`
      : '评分明显下降或漏杀/送杀的着法会自动收录，也可手动收藏任意一步。';
  }

  sortedMistakes() {
    return [...this.mistakes].sort((a, b) => {
      if (Boolean(a.mastered) !== Boolean(b.mastered)) return a.mastered ? 1 : -1;
      const sevA = a.reason ? 1000 : (a.loss || 0);
      const sevB = b.reason ? 1000 : (b.loss || 0);
      return sevB - sevA || (a.lastPracticedAt || 0) - (b.lastPracticedAt || 0);
    });
  }

  practiceNextMistake(excludeId = null) {
    const sorted = this.sortedMistakes();
    const candidate = sorted.find(m => m.id !== excludeId && !m.mastered) || sorted.find(m => m.id !== excludeId) || sorted[0];
    if (!candidate) { this.toast('目前没有错题可练。'); return; }
    this.practiceMistake(candidate.id);
  }

  renderMistakes() {
    const list = $('mistake-list');
    list.replaceChildren();
    const masteredCount = this.mistakes.filter(m => m.mastered).length;
    if ($('mistake-dialog-stats')) {
      $('mistake-dialog-stats').textContent = this.mistakes.length ? `已掌握 ${masteredCount} / ${this.mistakes.length}` : '';
    }
    if ($('btn-practice-unmastered')) {
      $('btn-practice-unmastered').disabled = !this.mistakes.length;
    }
    if (!this.mistakes.length) {
      const p = document.createElement('p');
      p.className = 'subtle';
      p.textContent = '还没有错题。下棋或全盘复盘会自动收录大失误与漏杀，也可手动收藏任意一步。';
      list.appendChild(p);
      return;
    }

    for (const entry of this.sortedMistakes()) {
      const item = document.createElement('article');
      item.className = 'mistake-item';
      const head = document.createElement('div');
      head.className = 'mistake-item-head';
      const title = document.createElement('strong');
      title.textContent = `第 ${entry.moves.length + 1} 手 · ${entry.name}`;
      const tag = document.createElement('span');
      tag.className = `status-tag ${entry.mastered ? 'mastered' : ''}`;
      tag.textContent = entry.mastered ? '已掌握' : entry.streak ? `连对 ${entry.streak} 次` : '待攻克';
      head.append(title, tag);

      const reasonLabel = entry.reason === 'missed-mate' ? '漏看杀棋' : entry.reason === 'blundered-mate' ? '走出被杀' : entry.manual ? '手动收藏' : '自动收录';
      const detail = document.createElement('p');
      detail.className = 'subtle';
      detail.textContent = `${reasonLabel}${entry.loss === null ? '' : ` · 评分损失 ${(entry.loss / 100).toFixed(2)}`} · 已练 ${entry.attempts} 次`;

      const actions = document.createElement('div');
      actions.className = 'mistake-actions';
      const practice = document.createElement('button');
      practice.className = 'button primary';
      practice.textContent = '重练这个局面';
      practice.onclick = () => this.practiceMistake(entry.id);

      const toggleMaster = document.createElement('button');
      toggleMaster.className = 'text-button';
      toggleMaster.textContent = entry.mastered ? '重新练习' : '标为已掌握';
      toggleMaster.onclick = () => {
        entry.mastered = !entry.mastered;
        if (!entry.mastered) entry.streak = 0;
        this.saveMistakes();
        this.renderMistakeSummary();
        this.renderMistakes();
      };

      const remove = document.createElement('button');
      remove.className = 'text-button';
      remove.textContent = '移出';
      remove.onclick = () => {
        this.mistakes = this.mistakes.filter(m => m.id !== entry.id);
        this.saveMistakes();
        this.renderMistakeSummary();
        this.renderMistakes();
      };
      actions.append(practice, toggleMaster, remove);
      item.append(head, detail, actions);
      list.appendChild(item);
    }
  }

  practiceMistake(id) {
    const entry = this.mistakes.find(m => m.id === id);
    if (!entry) return;
    const g = new XiangqiRules(entry.rootFen);
    for (const move of entry.moves) g.play(move);
    const saved = this.practiceReturn || this.sessionData();
    const evaluations = [];
    evaluations[entry.moves.length] = entry.before;
    this.stopDemo(false);
    this.stopBatchReview(false);
    this.exitPreview(false);
    this.cancelAnalysis();
    this.clearSpecialModes(false);
    this.reviewTab = 'explain';
    this.applySession({
      rootFen: entry.rootFen,
      moves: entry.moves.map(uci => ({ uci, source: 'record' })),
      evaluations,
      mode: 'engine',
      aiStrength: this.aiStrength,
      handicap: this.handicap,
      humanSide: g.turn,
      ms: this.ms,
      book: this.book,
      flipped: this.flipped,
      paused: false,
      hintsVisible: false,
      thinkingEnabled: this.thinkingEnabled,
      soundEnabled: this.soundEnabled
    });
    this.practiceReturn = saved;
    this.activeMistakeId = id;
    this.mistakeFeedback = null;
    this.mistakeScoredPly = null;
    this.referenceIndex = null;
    this.drawBoard();
    this.populateBooks();
    this.render();
    this.requestAnalysis();
    this.persist();
    $('mistake-dialog')?.close();
  }

  returnToSession() {
    if (!this.practiceReturn) return;
    try {
      this.stopDemo(false);
      this.stopBatchReview(false);
      this.exitPreview(false);
      this.cancelAnalysis();
      this.clearSpecialModes(false);
      this.applySession(this.practiceReturn);
      this.practiceReturn = null;
      this.activeMistakeId = null;
      this.mistakeFeedback = null;
      this.mistakeScoredPly = null;
      this.referenceIndex = null;
      this.drawBoard();
      this.populateBooks();
      this.render();
      this.requestAnalysis();
      this.persist();
    } catch (error) {
      this.toast('原局恢复失败：' + error.message);
    }
  }

  // ===== v1.5.0 Persistence =====
  loadV15Data() {
    try {
      const saved = JSON.parse(localStorage.getItem('xiangqi-v15-v1'));
      if (!saved || typeof saved !== 'object') return;
      if (Array.isArray(saved.repertoire) && typeof validateRepertoireCard === 'function') {
        for (const item of saved.repertoire.slice(0, 80)) {
          try {
            const clean = validateRepertoireCard(item);
            if (!this.repertoire.some(r => r.id === clean.id)) this.repertoire.push(clean);
          } catch {}
        }
      }
      if (saved.rushStats && typeof saved.rushStats === 'object') {
        this.rushStats = {
          bestScore: Number.isSafeInteger(saved.rushStats.bestScore) ? Math.max(0, saved.rushStats.bestScore) : 0,
          bestStreak: Number.isSafeInteger(saved.rushStats.bestStreak) ? Math.max(0, saved.rushStats.bestStreak) : 0,
          totalRuns: Number.isSafeInteger(saved.rushStats.totalRuns) ? Math.max(0, saved.rushStats.totalRuns) : 0
        };
      }
      if (saved.masterProgress && typeof saved.masterProgress === 'object') {
        this.masterProgress = { ...saved.masterProgress };
      }
    } catch {}
  }

  saveV15Data() {
    try {
      localStorage.setItem('xiangqi-v15-v1', JSON.stringify({
        repertoire: this.repertoire,
        rushStats: this.rushStats,
        masterProgress: this.masterProgress
      }));
    } catch {}
    this.scheduleServerSync();
  }

  // ===== Multi-Branch Variation Tree Reader (XQF & Multi-Variation PGN) =====
  loadImportedTree(tree) {
    if (!tree) return;
    this.stopDemo(false);
    this.stopBatchReview(false);
    this.exitPreview(false);
    this.cancelAnalysis();
    this.practiceReturn = null;
    this.clearSpecialModes(true);
    this.gameTree = tree;
    this.referenceIndex = null;
    this.courseId = null;
    this.courseVariationId = null;
    this.courseFinished = false;
    this.courseDepartureSeen = false;
    this.thinkStop = null;
    this.thinkingAcknowledged = [];
    this.lessonRevealKey = null;

    const line = tree.getActiveLine(tree.rootId);
    const branches = tree.countBranches();
    this.book = {
      id: 'custom',
      title: tree.title || '导入棋谱',
      description: `导入变着树 · 共 ${tree.countNodes()} 着法${branches ? ` · 含 ${branches} 条分支变着` : ''}`,
      fen: tree.rootFen,
      moves: line.map(n => n.uci)
    };
    this.books = this.books.filter(b => b.id !== 'custom');
    this.books.push(this.book);
    this.populateBooks();
    if ($('book-select')) $('book-select').value = 'custom';

    this.mode = 'book';
    if ($('mode')) $('mode').value = 'book';
    this.rootFen = tree.rootFen;
    this.treeNodeIds = [tree.rootId, ...line.map(n => n.id)];
    const g = new XiangqiRules(this.rootFen);
    this.history = line.map(n => ({ ...g.play(n.uci), source: 'book' }));
    this.moveNotes = {};
    line.forEach((n, idx) => { if (n.comment) this.moveNotes[idx + 1] = n.comment; });
    this.cursor = 0;
    this.evaluations = [];
    this.currentEval = null;
    this.lastData = null;
    this.paused = true;
    this.parseFEN(this.rootFen);
    this.demoMode = 'book';
    this.demoPlaying = true;
    this.render();
    this.persist();
    this.scheduleDemoTick();
    this.toast(`已导入「${this.book.title}」${branches ? `（含 ${branches} 条分支变着，可在右侧棋谱栏自由切换）` : ''}，开始自动演示。`);
  }

  switchTreeBranch(nodeId) {
    if (!this.gameTree || !this.gameTree.nodes[nodeId]) return;
    this.stopDemo(false);
    this.stopBatchReview(false);
    this.exitPreview(false);
    this.cancelAnalysis();
    const target = this.gameTree.goTo(nodeId);
    const line = this.gameTree.getActiveLine(nodeId);
    this.treeNodeIds = [this.gameTree.rootId, ...line.map(n => n.id)];
    const g = new XiangqiRules(this.gameTree.rootFen);
    this.history = line.map(n => ({ ...g.play(n.uci), source: 'book' }));
    this.moveNotes = {};
    line.forEach((n, idx) => { if (n.comment) this.moveNotes[idx + 1] = n.comment; });
    this.evaluations = [];
    this.currentEval = null;
    this.lastData = null;
    this.paused = true;
    this.setPosition(target.ply);
    this.render();
    if (!this.gameOver) this.requestAnalysis();
    this.persist();
  }

  renderTreeBranches() {
    const bar = $('tree-branch-bar');
    if (!bar) return;
    if (!this.gameTree || this.rushState || this.guessState || this.activeRepertoire || this.activeDrillId) {
      bar.hidden = true;
      return;
    }
    const curNodeId = this.treeNodeIds[this.cursor] || this.gameTree.rootId;
    const curNode = this.gameTree.getNode(curNodeId);
    const siblings = this.gameTree.getSiblings(curNodeId);
    const nextOpts = this.gameTree.getNextOptions(curNodeId);
    const totalBranches = this.gameTree.countBranches();
    const show = totalBranches > 0 || siblings.length > 1 || nextOpts.length > 1 || Boolean(curNode?.comment);
    bar.hidden = !show;
    if (!show) return;

    if ($('tree-branch-summary')) {
      $('tree-branch-summary').textContent = `🔀 变着树 · 共 ${this.gameTree.countNodes()} 着${totalBranches ? ` / ${totalBranches} 分支` : ''}`;
    }
    const pills = $('tree-branch-pills');
    if (pills) {
      pills.replaceChildren();
      if (siblings.length > 1) {
        siblings.forEach((sib, idx) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `branch-pill ${sib.id === curNodeId ? 'active' : ''}`;
          btn.textContent = `${idx === 0 ? '主线' : `变${idx}`}: ${sib.name}`;
          btn.onclick = () => this.switchTreeBranch(sib.id);
          pills.appendChild(btn);
        });
      }
      if (nextOpts.length > 1) {
        nextOpts.forEach((opt, idx) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'branch-pill next-opt';
          btn.textContent = `下步${idx === 0 ? '主' : `变${idx}`}: ${opt.name}`;
          btn.onclick = () => this.switchTreeBranch(opt.id);
          pills.appendChild(btn);
        });
      }
    }
    const commentEl = $('tree-branch-comment');
    if (commentEl) {
      commentEl.hidden = !curNode?.comment;
      if (curNode?.comment) commentEl.textContent = `棋谱注释：${curNode.comment}`;
    }
  }

  // ===== 3-Minute Puzzle Rush =====
  currentRushDrill() {
    if (!this.rushState || typeof TACTICAL_DRILLS === 'undefined') return null;
    return TACTICAL_DRILLS.find(d => d.id === this.rushState.drillId) || null;
  }

  startRush() {
    if (typeof TACTICAL_DRILLS === 'undefined' || !TACTICAL_DRILLS.length) return;
    this.stopDemo(false);
    this.stopBatchReview(false);
    this.exitPreview(false);
    this.cancelAnalysis();

    const saved = this.practiceReturn || this.sessionData();
    this.clearSpecialModes(false);
    this.practiceReturn = saved;
    this.courseId = null;
    this.courseVariationId = null;
    this.thinkStop = null;
    this.referenceIndex = null;

    const order = { '入门': 0, '初级': 1, '中级': 2 };
    const tiers = [[], [], []];
    for (const d of TACTICAL_DRILLS) tiers[order[d.difficulty] ?? 1].push(d.id);
    for (const arr of tiers) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
    }
    const queue = [...tiers[0], ...tiers[1], ...tiers[2]];

    this.rushState = {
      queue,
      index: 0,
      drillId: queue[0],
      score: 0,
      streak: 0,
      bestRunStreak: 0,
      lives: 3,
      remainSec: 180,
      over: false,
      lastMsg: '按难度递增连续闯关：3 分钟内答对越多越好，共 3 条生命！',
      timer: null
    };
    this.rushState.timer = setInterval(() => {
      if (!this.rushState || this.rushState.over) return;
      this.rushState.remainSec = Math.max(0, this.rushState.remainSec - 1);
      if (this.rushState.remainSec <= 0) this.finishRush('时间到！');
      else this.renderRushPanel();
    }, 1000);
    this.loadRushPuzzle();
  }

  loadRushPuzzle() {
    if (!this.rushState) return;
    const drillId = this.rushState.queue[this.rushState.index];
    const drill = TACTICAL_DRILLS.find(d => d.id === drillId);
    if (!drill) { this.finishRush('恭喜通关全部 36 道战术题！'); return; }
    this.rushState.drillId = drill.id;
    this.mode = 'free';
    this.humanSide = 'w';
    this.rootFen = drill.fen;
    this.history = [];
    this.cursor = 0;
    this.evaluations = [];
    this.currentEval = null;
    this.lastData = null;
    this.paused = false;
    this.parseFEN(drill.fen);
    this.render();
  }

  handleRushMove(uci) {
    if (!this.rushState || this.rushState.over) return;
    const drill = this.currentRushDrill();
    if (!drill || typeof verifyDrillMove !== 'function') return;
    const playedUcis = this.history.map(m => m.uci);
    const res = verifyDrillMove(drill, playedUcis, uci);
    const move = this.play(uci);
    move.source = 'human';
    this.history.push(move);
    this.cursor++;

    if (res.status === 'solved') {
      this.rushState.score++;
      this.rushState.streak++;
      this.rushState.bestRunStreak = Math.max(this.rushState.bestRunStreak, this.rushState.streak);
      this.rushState.lastMsg = `✅ 答对「${drill.title}」！连击 ${this.rushState.streak}，进入下一题…`;
      this.playSound('success');
      this.render();
      clearTimeout(this.replyTimer);
      this.replyTimer = setTimeout(() => {
        if (!this.rushState || this.rushState.over) return;
        this.rushState.index++;
        this.loadRushPuzzle();
      }, 420);
    } else if (res.status === 'continue') {
      this.rushState.lastMsg = '好棋！继续完成第二步收网！';
      this.playSound('check');
      this.render();
      if (res.reply) {
        clearTimeout(this.replyTimer);
        this.replyTimer = setTimeout(() => {
          if (!this.rushState || this.rushState.over || this.rushState.drillId !== drill.id) return;
          const rep = this.play(res.reply);
          rep.source = 'book';
          this.history.push(rep);
          this.cursor++;
          this.playSound(rep.captured ? 'capture' : 'move');
          this.render();
        }, 260);
      }
    } else {
      this.rushState.lives--;
      this.rushState.streak = 0;
      this.playSound('wrong');
      if (this.rushState.lives <= 0) {
        this.finishRush('3 条生命已用完！');
        return;
      }
      this.rushState.lastMsg = `❌ 错失「${drill.title}」（剩余 ${this.rushState.lives} 条生命），切下一题…`;
      this.render();
      clearTimeout(this.replyTimer);
      this.replyTimer = setTimeout(() => {
        if (!this.rushState || this.rushState.over) return;
        this.rushState.index++;
        this.loadRushPuzzle();
      }, 650);
    }
  }

  finishRush(reason = '冲刺结束') {
    if (!this.rushState || this.rushState.over) return;
    clearInterval(this.rushState.timer);
    this.rushState.timer = null;
    this.rushState.over = true;
    const isNewBest = this.rushState.score > this.rushStats.bestScore;
    this.rushStats.bestScore = Math.max(this.rushStats.bestScore, this.rushState.score);
    this.rushStats.bestStreak = Math.max(this.rushStats.bestStreak, this.rushState.bestRunStreak);
    this.rushStats.totalRuns++;
    this.rushState.lastMsg = `${reason} 本局得分 ${this.rushState.score}，最高连击 ${this.rushState.bestRunStreak}${isNewBest ? '（🎉 新纪录！）' : ''}。`;
    this.saveV15Data();
    this.render();
  }

  renderRushSummary() {
    const el = $('rush-best-text');
    if (el) el.textContent = String(this.rushStats.bestScore || 0);
  }

  renderRushPanel() {
    const panel = $('rush-panel');
    if (!panel) return;
    panel.hidden = !this.rushState;
    if (!this.rushState) return;
    if ($('rush-timer')) $('rush-timer').textContent = this.formatClock(this.rushState.remainSec * 1000);
    if ($('rush-hearts')) $('rush-hearts').textContent = '♥'.repeat(Math.max(0, this.rushState.lives)) + '♡'.repeat(Math.max(0, 3 - this.rushState.lives));
    if ($('rush-score-line')) $('rush-score-line').textContent = `得分 ${this.rushState.score} · 连击 ${this.rushState.streak} · 历史最高 ${this.rushStats.bestScore}`;
    const fb = $('rush-feedback');
    if (fb) {
      fb.textContent = this.rushState.lastMsg;
      fb.className = `drill-feedback ${this.rushState.over ? 'solved' : ''}`;
    }
  }

  // ===== Curated Master Games & Guess-the-Move =====
  guessAverageScore() {
    if (!this.guessState || !this.guessState.guesses) return 0;
    return Math.round(this.guessState.totalScore / this.guessState.guesses);
  }

  startGuessMaster(idOrCustom, side = 'w') {
    let source = null;
    if (idOrCustom === 'current') {
      if (!this.history.length) { this.toast('当前棋局没有着法，请先下几步或导入棋谱后再猜招。'); return; }
      source = {
        id: 'custom-guess',
        title: this.book?.title || '当前棋谱猜招',
        fen: this.rootFen,
        steps: this.history.map((m, i) => ({ move: m.uci, note: this.moveNotes?.[i + 1] || `棋谱原招：${m.name}` }))
      };
    } else if (typeof MASTER_GAMES !== 'undefined') {
      source = MASTER_GAMES.find(g => g.id === idOrCustom);
    }
    if (!source || !source.steps?.length) return;

    this.stopDemo(false);
    this.stopBatchReview(false);
    this.exitPreview(false);
    this.cancelAnalysis();

    const saved = this.practiceReturn || this.sessionData();
    this.clearSpecialModes(false);
    this.practiceReturn = saved;
    this.courseId = null;
    this.courseVariationId = null;
    this.thinkStop = null;
    this.referenceIndex = null;

    this.guessState = {
      id: source.id,
      title: source.title,
      side: side === 'b' ? 'b' : 'w',
      fen: source.fen,
      steps: source.steps,
      stepIndex: 0,
      totalScore: 0,
      guesses: 0,
      hits: 0,
      done: false,
      lastVerdict: `你执${side === 'b' ? '黑方' : '红方'}猜大师原招：请走一步你认为最强的着法！`,
      lastNote: ''
    };
    this.mode = 'free';
    this.humanSide = this.guessState.side;
    this.rootFen = source.fen;
    this.history = [];
    this.cursor = 0;
    this.evaluations = [];
    this.currentEval = null;
    this.lastData = null;
    this.paused = false;
    this.parseFEN(source.fen);
    if ($('master-dialog')?.open) $('master-dialog').close();
    this.render();
    this.autoAdvanceGuessOpponent();
  }

  startNextMasterGame() {
    if (typeof MASTER_GAMES === 'undefined' || !MASTER_GAMES.length) return;
    const idx = this.guessState ? MASTER_GAMES.findIndex(g => g.id === this.guessState.id) : -1;
    const next = MASTER_GAMES[(idx + 1) % MASTER_GAMES.length];
    this.startGuessMaster(next.id, this.guessState?.side || this.guessSideChoice);
  }

  autoAdvanceGuessOpponent() {
    if (!this.guessState || this.guessState.done) return;
    if (this.guessState.stepIndex >= this.guessState.steps.length) {
      this.finishGuessMaster();
      return;
    }
    if (this.turn === this.guessState.side) {
      this.requestAnalysis();
      return;
    }
    clearTimeout(this.replyTimer);
    this.replyTimer = setTimeout(() => {
      if (!this.guessState || this.guessState.done) return;
      const step = this.guessState.steps[this.guessState.stepIndex];
      if (!step) { this.finishGuessMaster(); return; }
      const move = this.play(step.move);
      move.source = 'book';
      this.history.push(move);
      this.cursor++;
      this.guessState.stepIndex++;
      this.playSound(move.captured ? 'capture' : 'move');
      this.render();
      this.autoAdvanceGuessOpponent();
    }, 320);
  }

  handleGuessMove(uci) {
    if (!this.guessState || this.guessState.done) return;
    const step = this.guessState.steps[this.guessState.stepIndex];
    if (!step) { this.finishGuessMaster(); return; }
    const fen = this.toFEN();
    const gPreview = new XiangqiRules(fen);
    const guessedName = gPreview.notation(uci);
    const masterName = gPreview.notation(step.move);
    const beforeEval = this.evaluations[this.cursor] || this.currentEval;
    const res = typeof evaluateGuessMove === 'function'
      ? evaluateGuessMove(step.move, uci, beforeEval, null, fen)
      : { score: uci === step.move ? 100 : 20, verdict: uci === step.move ? 'perfect' : 'miss', label: uci === step.move ? '🎯 命中大师原招！' : '看看大师的选择' };

    this.guessState.guesses++;
    this.guessState.totalScore += res.score;
    if (res.verdict === 'perfect') {
      this.guessState.hits++;
      this.playSound('success');
    } else {
      this.playSound('move');
    }

    const masterMove = this.play(step.move);
    masterMove.source = res.verdict === 'perfect' ? 'human' : 'book';
    this.history.push(masterMove);
    this.cursor++;
    this.guessState.stepIndex++;
    this.guessState.lastVerdict = res.verdict === 'perfect'
      ? `${res.label}（${masterName}）`
      : `你猜了 ${guessedName} · ${res.label}（大师原招：${masterName}）`;
    this.guessState.lastNote = `大师原招 ${masterName}：${step.note}`;
    this.render();
    this.autoAdvanceGuessOpponent();
  }

  revealGuessMasterMove() {
    if (!this.guessState || this.guessState.done) return;
    const step = this.guessState.steps[this.guessState.stepIndex];
    if (!step) return;
    const g = new XiangqiRules(this.toFEN());
    const name = g.notation(step.move);
    this.guessState.lastNote = `大师原招提示：${name} — ${step.note}`;
    this.renderGuessPanel();
  }

  finishGuessMaster() {
    if (!this.guessState || this.guessState.done) return;
    this.guessState.done = true;
    const avg = this.guessAverageScore();
    if (typeof MASTER_GAMES !== 'undefined' && MASTER_GAMES.some(g => g.id === this.guessState.id)) {
      const prev = this.masterProgress[this.guessState.id] || { bestScore: 0, attempts: 0, completedAt: null };
      this.masterProgress[this.guessState.id] = {
        bestScore: Math.max(prev.bestScore || 0, avg),
        attempts: (prev.attempts || 0) + 1,
        completedAt: Date.now()
      };
      this.saveV15Data();
    }
    this.guessState.lastVerdict = `🎉 名局猜招完成！综合得分 ${avg} 分（完美命中 ${this.guessState.hits} / ${this.guessState.guesses} 手）。`;
    this.playSound('success');
    this.render();
  }

  renderGuessPanel() {
    const panel = $('guess-panel');
    if (!panel) return;
    panel.hidden = !this.guessState;
    if (!this.guessState) return;
    const totalMine = this.guessState.steps.filter((_, i) => (i % 2 === 0 ? 'w' : 'b') === this.guessState.side).length;
    if ($('guess-title')) $('guess-title').textContent = this.guessState.title;
    if ($('guess-progress')) $('guess-progress').textContent = `${this.guessState.guesses} / ${totalMine} 手`;
    if ($('guess-score-line')) $('guess-score-line').textContent = `综合得分 ${this.guessAverageScore()} · 完美命中 ${this.guessState.hits} 手`;
    if ($('guess-feedback')) {
      $('guess-feedback').textContent = this.guessState.lastVerdict;
      $('guess-feedback').className = `drill-feedback ${this.guessState.done ? 'solved' : ''}`;
    }
    const noteEl = $('guess-master-note');
    if (noteEl) {
      noteEl.hidden = !this.guessState.lastNote;
      noteEl.textContent = this.guessState.lastNote;
    }
  }

  renderMasterDialog() {
    const list = $('master-list');
    if (!list || typeof MASTER_GAMES === 'undefined') return;
    if ($('btn-guess-current')) $('btn-guess-current').disabled = !this.history.length;
    list.replaceChildren();
    for (const mg of MASTER_GAMES) {
      const prog = this.masterProgress[mg.id];
      const item = document.createElement('article');
      item.className = 'mistake-item';
      const head = document.createElement('div');
      head.className = 'mistake-item-head';
      const title = document.createElement('strong');
      title.textContent = mg.title;
      const tag = document.createElement('span');
      tag.className = `status-tag ${prog?.bestScore >= 75 ? 'mastered' : ''}`;
      tag.textContent = prog ? `最高 ${prog.bestScore} 分 · 练过 ${prog.attempts} 次` : `${mg.tag} · ${mg.steps.length}手`;
      head.append(title, tag);

      const desc = document.createElement('p');
      desc.className = 'subtle';
      desc.textContent = mg.description;

      const btn = document.createElement('button');
      btn.className = 'button primary';
      btn.type = 'button';
      btn.textContent = '🎯 开始猜大师下一手';
      btn.onclick = () => this.startGuessMaster(mg.id, this.guessSideChoice);

      item.append(head, desc, btn);
      list.appendChild(item);
    }
  }

  // ===== Personal Opening Repertoire + SM-2 Spaced Repetition =====
  currentRepertoireCard() {
    if (!this.activeRepertoire) return null;
    return this.repertoire.find(c => c.id === this.activeRepertoire.cardId) || null;
  }

  addCourseToRepertoire() {
    if (typeof createRepertoireCard !== 'function') return;
    const state = this.courseState();
    if (!state) { this.toast('请先进入一门开局课程再加入武器库。'); return; }
    const title = state.variation ? `${state.course.title} · ${state.variation.title}` : state.course.title;
    const side = this.humanSide;
    const existing = this.repertoire.find(c => c.title === title && c.side === side);
    if (existing) { this.toast(`「${title}」（执${side === 'w' ? '红' : '黑'}）已在武器库中。`); return; }
    try {
      const card = createRepertoireCard({
        title,
        side,
        fen: state.course.fen,
        moves: state.activeMoves,
        note: state.variation ? state.variation.counterPlan : state.course.summary
      });
      this.repertoire = [card, ...this.repertoire].slice(0, 80);
      this.saveV15Data();
      this.renderRepertoireBadge();
      this.toast(`已加入个人武器库：「${title}」（执${side === 'w' ? '红' : '黑'}），随时可进行 SM-2 记忆抽考！`);
    } catch (err) {
      this.toast(err.message);
    }
  }

  addCurrentGameToRepertoire() {
    if (typeof createRepertoireCard !== 'function') return;
    if (this.history.length < 2) { this.toast('当前棋局着法不足 2 手，无法加入武器库。'); return; }
    try {
      const moves = this.history.slice(0, 24).map(m => m.uci);
      const title = `${this.book?.title || '实战开局'}（${moves.length}手）`;
      const card = createRepertoireCard({
        title,
        side: this.humanSide,
        fen: this.rootFen,
        moves,
        note: `自存路线 · 执${this.humanSide === 'w' ? '红' : '黑'}`
      });
      this.repertoire = [card, ...this.repertoire].slice(0, 80);
      this.saveV15Data();
      this.renderRepertoireBadge();
      this.renderRepertoireDialog();
      this.toast(`已将当前路线收藏到个人武器库！`);
    } catch (err) {
      this.toast(err.message);
    }
  }

  removeRepertoireCard(id) {
    this.repertoire = this.repertoire.filter(c => c.id !== id);
    this.saveV15Data();
    this.renderRepertoireBadge();
    this.renderRepertoireDialog();
  }

  startNextDueRepertoire(excludeId = null) {
    if (typeof dueRepertoireCards !== 'function') return;
    const due = dueRepertoireCards(this.repertoire).filter(c => c.id !== excludeId);
    const target = due[0] || this.repertoire.find(c => c.id !== excludeId) || this.repertoire[0];
    if (!target) {
      this.toast('武器库为空，请先在开局课点“★ 加入个人武器库”或收藏当前棋局。');
      return;
    }
    this.startRepertoireDrill(target.id);
  }

  startRepertoireDrill(cardId) {
    const card = this.repertoire.find(c => c.id === cardId);
    if (!card) return;
    this.stopDemo(false);
    this.stopBatchReview(false);
    this.exitPreview(false);
    this.cancelAnalysis();

    const saved = this.practiceReturn || this.sessionData();
    this.clearSpecialModes(false);
    this.practiceReturn = saved;
    this.courseId = null;
    this.courseVariationId = null;
    this.thinkStop = null;
    this.referenceIndex = null;

    this.activeRepertoire = {
      cardId: card.id,
      ply: 0,
      slips: 0,
      done: false,
      hintArrow: null,
      feedback: `请凭记忆走出执${card.side === 'w' ? '红方' : '黑方'}的准备招法（不提示直接背招）！`
    };
    this.mode = 'free';
    this.humanSide = card.side;
    this.rootFen = card.fen;
    this.history = [];
    this.cursor = 0;
    this.evaluations = [];
    this.currentEval = null;
    this.lastData = null;
    this.paused = false;
    this.parseFEN(card.fen);
    if ($('repertoire-dialog')?.open) $('repertoire-dialog').close();
    this.render();
    this.autoAdvanceRepertoireOpponent();
  }

  autoAdvanceRepertoireOpponent() {
    if (!this.activeRepertoire || this.activeRepertoire.done) return;
    const card = this.currentRepertoireCard();
    if (!card || this.activeRepertoire.ply >= card.moves.length) {
      this.finishRepertoireDrill();
      return;
    }
    if (this.turn === card.side) return;
    clearTimeout(this.replyTimer);
    this.replyTimer = setTimeout(() => {
      if (!this.activeRepertoire || this.activeRepertoire.done) return;
      const uci = card.moves[this.activeRepertoire.ply];
      if (!uci) { this.finishRepertoireDrill(); return; }
      const move = this.play(uci);
      move.source = 'book';
      this.history.push(move);
      this.cursor++;
      this.activeRepertoire.ply++;
      this.playSound(move.captured ? 'capture' : 'move');
      this.render();
      this.autoAdvanceRepertoireOpponent();
    }, 300);
  }

  handleRepertoireMove(uci) {
    if (!this.activeRepertoire || this.activeRepertoire.done) return;
    const card = this.currentRepertoireCard();
    if (!card) return;
    const expected = card.moves[this.activeRepertoire.ply];
    if (uci === expected) {
      const move = this.play(uci);
      move.source = 'human';
      this.history.push(move);
      this.cursor++;
      this.activeRepertoire.ply++;
      this.activeRepertoire.hintArrow = null;
      this.activeRepertoire.feedback = `✅ 记忆准确！走出 ${move.name}`;
      this.playSound('move');
      this.render();
      this.autoAdvanceRepertoireOpponent();
    } else {
      this.activeRepertoire.slips++;
      this.activeRepertoire.feedback = '❌ 和你武器库里的准备招法不同，再回忆一下（或点“提示本步箭头”）。';
      this.playSound('wrong');
      this.render();
    }
  }

  showRepertoireHint() {
    if (!this.activeRepertoire || this.activeRepertoire.done) return;
    const card = this.currentRepertoireCard();
    const expected = card?.moves[this.activeRepertoire.ply];
    if (!expected) return;
    this.activeRepertoire.slips++;
    this.activeRepertoire.hintArrow = expected;
    const g = new XiangqiRules(this.toFEN());
    this.activeRepertoire.feedback = `💡 提示：你的准备招法是 ${g.notation(expected)}（已在棋盘标出箭头）。`;
    this.render();
  }

  finishRepertoireDrill() {
    if (!this.activeRepertoire || this.activeRepertoire.done) return;
    const card = this.currentRepertoireCard();
    this.activeRepertoire.done = true;
    this.activeRepertoire.hintArrow = null;
    if (card && typeof scheduleSM2 === 'function') {
      const quality = this.activeRepertoire.slips === 0 ? 5 : this.activeRepertoire.slips === 1 ? 3 : 2;
      const updated = scheduleSM2(card, quality);
      this.repertoire = this.repertoire.map(c => c.id === card.id ? updated : c);
      this.saveV15Data();
      this.activeRepertoire.feedback = `🎉 路线抽考通关！（失误 ${this.activeRepertoire.slips} 次 · 下次 SM-2 复习：${updated.intervalDays} 天后）`;
    }
    this.playSound('success');
    this.render();
  }

  renderRepertoireBadge() {
    const badge = $('repertoire-due-badge');
    if (!badge) return;
    const dueCount = typeof dueRepertoireCards === 'function' ? dueRepertoireCards(this.repertoire).length : 0;
    badge.textContent = String(dueCount);
  }

  renderRepertoirePanel() {
    const panel = $('repertoire-panel');
    if (!panel) return;
    panel.hidden = !this.activeRepertoire;
    if (!this.activeRepertoire) return;
    const card = this.currentRepertoireCard();
    if ($('rep-title')) $('rep-title').textContent = card?.title || '武器库抽考';
    if ($('rep-progress')) $('rep-progress').textContent = `${this.activeRepertoire.ply} / ${card?.moves.length || 0} 手`;
    if ($('rep-feedback')) {
      $('rep-feedback').textContent = this.activeRepertoire.feedback;
      $('rep-feedback').className = `drill-feedback ${this.activeRepertoire.done ? 'solved' : ''}`;
    }
  }

  renderRepertoireDialog() {
    const list = $('repertoire-list');
    if (!list) return;
    const due = typeof dueRepertoireCards === 'function' ? dueRepertoireCards(this.repertoire) : [];
    if ($('rep-dialog-stats')) $('rep-dialog-stats').textContent = `共 ${this.repertoire.length} 条 · 今日到期 ${due.length} 条`;
    if ($('btn-rep-start-due')) $('btn-rep-start-due').disabled = !this.repertoire.length;
    if ($('btn-rep-save-current')) $('btn-rep-save-current').disabled = this.history.length < 2;
    list.replaceChildren();
    if (!this.repertoire.length) {
      const p = document.createElement('p');
      p.className = 'subtle';
      p.textContent = '还没有武器库路线。在开局课点“★ 加入个人武器库”或点上方“＋ 收藏当前棋局”，即可按 SM-2 遗忘曲线自动安排抽考。';
      list.appendChild(p);
      return;
    }
    const now = Date.now();
    for (const card of this.repertoire) {
      const isDue = (card.dueAt || 0) <= now;
      const item = document.createElement('article');
      item.className = 'mistake-item';
      const head = document.createElement('div');
      head.className = 'mistake-item-head';
      const title = document.createElement('strong');
      title.textContent = `${card.side === 'w' ? '红' : '黑'} · ${card.title}`;
      const tag = document.createElement('span');
      tag.className = `status-tag ${isDue ? '' : 'mastered'}`;
      tag.textContent = isDue ? '今日到期' : `${card.intervalDays} 天后复习`;
      head.append(title, tag);

      const desc = document.createElement('p');
      desc.className = 'subtle';
      desc.textContent = `${card.moves.length} 手 · 已背诵 ${card.reps} 轮${card.note ? ` · ${card.note}` : ''}`;

      const actions = document.createElement('div');
      actions.className = 'mistake-actions';
      const practice = document.createElement('button');
      practice.className = 'button primary';
      practice.type = 'button';
      practice.textContent = isDue ? '🧠 立即抽考' : '提前复习';
      practice.onclick = () => this.startRepertoireDrill(card.id);

      const del = document.createElement('button');
      del.className = 'text-button';
      del.type = 'button';
      del.textContent = '移除';
      del.onclick = () => this.removeRepertoireCard(card.id);

      actions.append(practice, del);
      item.append(head, desc, actions);
      list.appendChild(item);
    }
  }

  // ===== v1.6.0 Exhaustive Variation Tree Explorer =====
  startExploreTree(options = null) {
    if (typeof createExploreSession !== 'function') return;
    if (!this.engineReady || this.ws?.readyState !== WebSocket.OPEN) {
      this.toast('皮卡鱼引擎尚未就绪，请稍候再试。');
      return;
    }
    this.stopDemo(false);
    this.stopBatchReview(false);
    this.exitPreview(false);
    this.cancelAnalysis();

    const cfg = options || {
      width: Number($('explore-width')?.value) || 2,
      depth: Number($('explore-depth')?.value) || 3,
      maxDropCp: Number($('explore-prune')?.value) || 0,
      ms: Number($('explore-ms')?.value) || 300
    };
    this.exploreSession = createExploreSession({
      rootFen: this.toFEN(),
      title: `变招穷尽测评（宽${cfg.width}×深${cfg.depth}）`,
      width: cfg.width,
      depth: cfg.depth,
      maxDropCp: cfg.maxDropCp,
      ms: cfg.ms,
      maxNodes: 60
    });
    this.lastExploreReport = null;
    this.renderExploreUI();
    this.sendNextExploreNode();
  }

  sendNextExploreNode() {
    const sess = this.exploreSession;
    if (!sess || sess.stopped || sess.finishedAt) return;
    while (sess.queue.length) {
      const item = sess.queue.shift();
      if (item.depth >= sess.depth || sess.tree.countNodes() >= sess.maxNodes) continue;
      const node = sess.tree.getNode(item.nodeId);
      const g = new XiangqiRules(node.fen);
      if (!g.legalMoves().length) continue;
      sess.currentItem = item;
      const id = ++this.requestId;
      sess.requestId = id;
      $('engine-status').textContent = `● 穷尽测评中（已探 ${sess.tree.countNodes()} 着）`;
      this.renderExploreUI();
      this.ws.send(JSON.stringify({
        type: 'analyze',
        id,
        fen: node.fen,
        moves: [],
        ms: sess.ms
      }));
      return;
    }
    this.finishExploreTree(false);
  }

  onExploreAnalysis(msg) {
    const sess = this.exploreSession;
    if (!sess || !msg.done || sess.stopped || sess.finishedAt) return;
    const item = sess.currentItem;
    if (!item) return;
    sess.analyzedPositions++;
    const parentNode = sess.tree.getNode(item.nodeId);
    const turn = parentNode.fen.split(' ')[1];
    const candidates = selectExploreCandidates(msg.data.lines, turn, {
      width: sess.width,
      maxDropCp: sess.maxDropCp
    });
    for (const cand of candidates) {
      if (sess.tree.countNodes() >= sess.maxNodes) break;
      try {
        const added = sess.tree.addMove(parentNode.id, cand.uci, cand.note);
        if (item.depth + 1 < sess.depth) {
          sess.queue.push({ nodeId: added.id, depth: item.depth + 1 });
        }
      } catch {}
    }
    this.sendNextExploreNode();
  }

  finishExploreTree(stopped = false) {
    const sess = this.exploreSession;
    if (!sess || sess.finishedAt) return;
    sess.stopped = stopped;
    sess.finishedAt = Date.now();
    this.cancelAnalysis();
    if ($('engine-status')) $('engine-status').textContent = '● 皮卡鱼已就绪';
    this.lastExploreReport = buildExploreReport(sess);
    this.renderExploreUI();
    this.playSound('success');
  }

  loadExploreIntoReader(targetNodeId = null) {
    if (!this.exploreSession?.tree || this.exploreSession.tree.countNodes() === 0) return;
    $('lab-dialog')?.close();
    this.loadImportedTree(this.exploreSession.tree);
    if (targetNodeId && this.exploreSession.tree.nodes[targetNodeId]) {
      this.switchTreeBranch(targetNodeId);
    }
  }

  exportExplorePGN() {
    if (!this.lastExploreReport?.pgn) return;
    const url = URL.createObjectURL(new Blob([this.lastExploreReport.pgn], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `变招穷尽测评-${new Date().toISOString().slice(0, 10)}.pgn`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  exportExploreJSON() {
    if (!this.lastExploreReport) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(this.lastExploreReport, null, 2)], { type: 'application/json;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `变招穷尽报告-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  renderExploreUI() {
    const st = $('explore-status');
    const acts = $('explore-actions');
    const sum = $('explore-summary');
    const btnStart = $('btn-explore-start');
    const btnStop = $('btn-explore-stop');
    const sess = this.exploreSession;
    const running = Boolean(sess && !sess.finishedAt);
    if (btnStart) btnStart.disabled = running;
    if (btnStop) btnStop.disabled = !running;
    if (acts) acts.hidden = !this.lastExploreReport || !sess?.tree?.countNodes();
    if (st) {
      if (running) {
        st.textContent = `⏳ 正在穷尽展开：已分析 ${sess.analyzedPositions} 个局面，生成 ${sess.tree.countNodes()} 着（${sess.tree.countBranches()} 条分支），队列待探 ${sess.queue.length}…`;
        st.className = 'drill-feedback';
      } else if (this.lastExploreReport) {
        const s = this.lastExploreReport.stats;
        st.textContent = `✅ 测评完成（耗时 ${(s.durationMs / 1000).toFixed(1)}s）：共生成 ${s.totalNodes} 着、${s.totalBranches} 条分叉、${s.leafCount} 条终局变化线！`;
        st.className = 'drill-feedback solved';
      }
    }
    if (sum && this.lastExploreReport) {
      sum.replaceChildren();
      for (const [idx, leaf] of this.lastExploreReport.leaves.slice(0, 20).entries()) {
        const item = document.createElement('article');
        item.className = 'mistake-item explore-leaf-item';

        const info = document.createElement('div');
        info.className = 'explore-leaf-info';
        const head = document.createElement('div');
        head.className = 'explore-leaf-head';
        const badge = document.createElement('span');
        badge.className = 'variation-tag';
        badge.textContent = `变化 ${idx + 1}`;
        const scoreTag = document.createElement('span');
        scoreTag.className = 'explore-leaf-score';
        scoreTag.textContent = leaf.comment || '无终端评分';
        head.append(badge, scoreTag);

        const title = document.createElement('strong');
        title.className = 'explore-leaf-line';
        title.textContent = leaf.line;

        info.append(head, title);
        if (leaf.ucis?.length && typeof explainMoveRationale === 'function' && this.exploreSession?.tree) {
          try {
            const firstUci = leaf.ucis[0];
            const rat = explainMoveRationale(this.exploreSession.tree.rootFen, firstUci);
            const ratP = document.createElement('p');
            ratP.className = 'explore-leaf-rationale';
            ratP.textContent = `💡 ${rat.why}${rat.hasSkippedCapture ? ` ｜ 🛡 ${rat.whyNotCapture}` : ''}${rat.benefits?.[0] ? ` ｜ ✨ ${rat.benefits[0]}` : ''}`;
            info.appendChild(ratP);
          } catch {}
        }

        const openBtn = document.createElement('button');
        openBtn.type = 'button';
        openBtn.className = 'text-button explore-leaf-btn';
        openBtn.textContent = '在主棋盘查看此分支 ↗';
        openBtn.onclick = () => this.loadExploreIntoReader(leaf.nodeId);
        info.appendChild(openBtn);

        item.appendChild(info);

        if (leaf.fen && typeof renderMiniBoardSVG === 'function') {
          const thumbWrap = document.createElement('button');
          thumbWrap.type = 'button';
          thumbWrap.className = 'explore-leaf-thumb';
          thumbWrap.title = '点击在主棋盘定位到此局面（右键可保存局面图）';
          thumbWrap.onclick = () => this.loadExploreIntoReader(leaf.nodeId);
          const img = document.createElement('img');
          img.alt = `变化 ${idx + 1} 终局示意图：${leaf.line}`;
          img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(renderMiniBoardSVG(leaf.fen, leaf.lastMove));
          thumbWrap.appendChild(img);
          item.appendChild(thumbWrap);
        }

        sum.appendChild(item);
      }
    }
  }

  // ===== v1.6.0 Local AI vs AI Self-Play Arena =====
  startArena(options = null) {
    if (typeof createArenaState !== 'function') return;
    this.stopDemo(false);
    this.stopBatchReview(false);
    this.exitPreview(false);
    this.cancelAnalysis();

    const cfg = options || {
      redStrength: $('arena-red-tier')?.value || 'advanced',
      blackStrength: $('arena-black-tier')?.value || 'casual',
      totalGames: Number($('arena-rounds')?.value) || 1,
      paceMs: Number($('arena-pace')?.value) || 500,
      fromCurrent: Boolean($('arena-from-current')?.checked)
    };
    const baseFen = cfg.fromCurrent ? this.toFEN() : this.currentHandicapFen();
    const saved = this.practiceReturn || this.sessionData();
    this.clearSpecialModes(false);
    this.practiceReturn = saved;
    this.courseId = null;
    this.courseVariationId = null;
    this.thinkStop = null;
    this.arenaState = createArenaState({
      redStrength: cfg.redStrength,
      blackStrength: cfg.blackStrength,
      totalGames: cfg.totalGames,
      paceMs: cfg.paceMs,
      fromCurrent: cfg.fromCurrent,
      rootFen: baseFen
    });
    if ($('lab-dialog')?.open) $('lab-dialog').close();
    this.launchArenaGame();
  }

  launchArenaGame() {
    if (!this.arenaState || this.arenaState.over) return;
    this.cancelAnalysis();
    this.mode = 'free';
    this.rootFen = this.arenaState.baseFen;
    this.history = [];
    this.cursor = 0;
    this.evaluations = [];
    this.moveNotes = {};
    this.currentEval = null;
    this.lastData = null;
    this.paused = false;
    this.parseFEN(this.rootFen);
    this.render();
    this.requestAnalysis();
  }

  scheduleArenaMove(reqId, fen, data) {
    if (!this.arenaState || this.arenaState.paused || this.arenaState.over) return;
    const strength = this.turn === 'w' ? this.arenaState.redStrength : this.arenaState.blackStrength;
    const move = typeof pickSparringMove === 'function'
      ? pickSparringMove(data.lines, data.bestmove, strength)
      : data.bestmove;
    if (!move || move === '(none)' || move === '0000') {
      this.onArenaGameFinished('和棋 · 引擎无合法着法');
      return;
    }
    clearTimeout(this.arenaTimer);
    this.arenaTimer = setTimeout(() => {
      if (!this.arenaState || this.arenaState.paused || this.arenaState.over) return;
      if (reqId === this.requestId && fen === this.toFEN()) {
        this.commit(move, 'engine');
        if (this.history.length >= 200 && !this.gameOver) {
          this.onArenaGameFinished('和棋 · 达到 200 半回合测评上限');
        }
      }
    }, this.arenaState.paceMs);
  }

  onArenaGameFinished(outcome) {
    if (!this.arenaState || this.arenaState.over) return;
    const result = outcome.startsWith('红方获胜') ? 'red' : outcome.startsWith('黑方获胜') ? 'black' : 'draw';
    recordArenaGame(this.arenaState, { result, plies: this.history.length, reason: outcome });
    this.renderArenaHistory();
    if (this.arenaState.games.length >= this.arenaState.totalGames) {
      this.arenaState.over = true;
      this.cancelAnalysis();
      this.playSound('success');
      this.renderArenaPanel();
      return;
    }
    this.arenaState.currentGame++;
    clearTimeout(this.arenaTimer);
    this.arenaTimer = setTimeout(() => this.launchArenaGame(), 1200);
    this.renderArenaPanel();
  }

  toggleArenaPause() {
    if (!this.arenaState || this.arenaState.over) return;
    this.arenaState.paused = !this.arenaState.paused;
    if (this.arenaState.paused) {
      clearTimeout(this.arenaTimer);
      this.cancelAnalysis();
    } else {
      this.requestAnalysis();
    }
    this.renderArenaPanel();
  }

  takeoverFromArena() {
    if (!this.arenaState) return;
    clearTimeout(this.arenaTimer);
    this.arenaState = null;
    this.practiceReturn = null;
    this.mode = 'engine';
    if ($('mode')) $('mode').value = 'engine';
    this.humanSide = this.turn;
    if ($('side')) $('side').value = this.humanSide;
    this.paused = false;
    this.render();
    this.requestAnalysis();
    this.toast(`已暂停 AI 对弈，现在由你执${this.humanSide === 'w' ? '红方' : '黑方'}接管当前局面！`);
  }

  stopArena() {
    clearTimeout(this.arenaTimer);
    this.arenaState = null;
    if (this.practiceReturn) this.returnToSession();
    else { this.paused = true; this.render(); }
  }

  renderArenaPanel() {
    const panel = $('arena-panel');
    if (!panel) return;
    panel.hidden = !this.arenaState;
    if (!this.arenaState) return;
    const sum = summarizeArena(this.arenaState);
    const tierName = k => (typeof SPARRING_STRENGTHS !== 'undefined' ? SPARRING_STRENGTHS[k]?.label.split(' · ')[0] : k) || k;
    if ($('arena-title')) $('arena-title').textContent = `红(${tierName(this.arenaState.redStrength)}) vs 黑(${tierName(this.arenaState.blackStrength)})`;
    if ($('arena-progress')) $('arena-progress').textContent = `第 ${Math.min(this.arenaState.currentGame, this.arenaState.totalGames)} / ${this.arenaState.totalGames} 局`;
    if ($('arena-scoreboard')) $('arena-scoreboard').textContent = `红胜 ${sum.redWins} · 黑胜 ${sum.blackWins} · 和棋 ${sum.draws}${sum.avgPlies ? ` · 均 ${sum.avgPlies} 手` : ''}`;
    if ($('arena-status-text')) {
      $('arena-status-text').textContent = this.arenaState.over
        ? `🎉 全部 ${this.arenaState.totalGames} 局内部测评结束！`
        : this.arenaState.paused
          ? '已暂停自动对弈，可点击恢复或由你接管当前局面。'
          : `正在自动落子（当前第 ${this.history.length} 手）…`;
      $('arena-status-text').className = `drill-feedback ${this.arenaState.over ? 'solved' : ''}`;
    }
    if ($('btn-arena-toggle')) {
      $('btn-arena-toggle').textContent = this.arenaState.paused ? '▶ 继续对弈' : '⏸ 暂停对弈';
      $('btn-arena-toggle').disabled = this.arenaState.over;
    }
  }

  renderArenaHistory() {
    const box = $('arena-history');
    if (!box) return;
    box.replaceChildren();
    const games = this.arenaState?.games || [];
    if (!games.length) return;
    for (const g of games) {
      const row = document.createElement('div');
      row.className = 'record-row';
      row.textContent = `第 ${g.index} 局：${g.result === 'red' ? '红胜' : g.result === 'black' ? '黑胜' : '和棋'} · ${g.plies} 手（${g.reason}）`;
      box.appendChild(row);
    }
  }

  // ===== Glossary & Beginner Visual Guide =====
  renderGlossaryDialog() {
    const tabsEl = $('glossary-tabs');
    const listEl = $('glossary-list');
    if (!listEl || typeof XIANGQI_GLOSSARY === 'undefined') return;

    if (tabsEl && typeof GLOSSARY_CATEGORIES !== 'undefined') {
      tabsEl.replaceChildren();
      for (const cat of GLOSSARY_CATEGORIES) {
        const count = cat.id === 'all'
          ? XIANGQI_GLOSSARY.length
          : XIANGQI_GLOSSARY.filter(item => item.category === cat.id).length;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `filter-tab ${this.glossaryCategory === cat.id ? 'active' : ''}`;
        btn.dataset.glossaryCat = cat.id;
        btn.textContent = `${cat.label} (${count})`;
        tabsEl.appendChild(btn);
      }
    }

    const q = (this.glossaryQuery || '').trim().toLowerCase();
    const catLabelMap = Object.fromEntries((typeof GLOSSARY_CATEGORIES !== 'undefined' ? GLOSSARY_CATEGORIES : []).map(c => [c.id, c.label]));
    const items = XIANGQI_GLOSSARY.filter(item => {
      if (this.glossaryCategory !== 'all' && item.category !== this.glossaryCategory) return false;
      if (!q) return true;
      return `${item.term} ${item.alias || ''} ${item.summary} ${item.moveRule || ''} ${item.callExample || ''} ${item.tip || ''}`.toLowerCase().includes(q);
    });

    if ($('glossary-count')) $('glossary-count').textContent = `显示 ${items.length} / ${XIANGQI_GLOSSARY.length} 条`;
    listEl.replaceChildren();
    if (!items.length) {
      const p = document.createElement('p');
      p.className = 'subtle';
      p.textContent = '没有找到匹配的术语，换个关键词（如“卧槽”“屏风马”“平炮”“前车”）试试。';
      listEl.appendChild(p);
      return;
    }

    for (const item of items) {
      const card = document.createElement('article');
      card.className = 'mistake-item glossary-card';

      const info = document.createElement('div');
      info.className = 'glossary-card-info';
      const head = document.createElement('div');
      head.className = 'glossary-card-head';
      const title = document.createElement('strong');
      title.textContent = item.term;
      const tag = document.createElement('span');
      tag.className = 'variation-tag';
      tag.textContent = catLabelMap[item.category] || item.category;
      head.append(title, tag);
      if (item.alias) {
        const alias = document.createElement('span');
        alias.className = 'glossary-alias';
        alias.textContent = item.alias;
        head.appendChild(alias);
      }

      const summary = document.createElement('p');
      summary.className = 'glossary-summary';
      summary.textContent = item.summary;

      info.append(head, summary);
      if (item.moveRule) {
        const ruleP = document.createElement('p');
        ruleP.className = 'glossary-rule';
        ruleP.textContent = `✅ 规则允许：${item.moveRule}`;
        info.appendChild(ruleP);
      }
      if (item.callExample) {
        const callP = document.createElement('p');
        callP.className = 'glossary-call';
        callP.textContent = `🗣 双方步骤称呼：${item.callExample}`;
        info.appendChild(callP);
      }
      if (item.tip) {
        const tip = document.createElement('p');
        tip.className = 'glossary-tip';
        tip.textContent = `📌 要点：${item.tip}`;
        info.appendChild(tip);
      }

      const actions = document.createElement('div');
      actions.className = 'glossary-actions';
      if (item.courseId) {
        const btnCourse = document.createElement('button');
        btnCourse.type = 'button';
        btnCourse.className = 'button primary small-btn';
        btnCourse.textContent = '▶ 慢速演示此开局（2.5秒/步）';
        btnCourse.onclick = () => {
          $('glossary-dialog')?.close();
          this.demoSpeed = 2500;
          if ($('demo-speed')) $('demo-speed').value = '2500';
          if ($('book-select')) $('book-select').value = item.courseId;
          this.startBookDemo(false);
          this.toast('已按 2.5 秒/步新手慢速演示，每步先用金色箭头预告落点再走子（空格可随时暂停）。');
        };
        actions.appendChild(btnCourse);
      }
      if (item.drillId) {
        const btnDrill = document.createElement('button');
        btnDrill.type = 'button';
        btnDrill.className = 'button primary small-btn';
        btnDrill.textContent = '⚔ 立刻练这道杀法';
        btnDrill.onclick = () => {
          $('glossary-dialog')?.close();
          this.startDrill(item.drillId);
        };
        actions.appendChild(btnDrill);
      }
      if (item.demoFen) {
        const btnBoard = document.createElement('button');
        btnBoard.type = 'button';
        btnBoard.className = 'button small-btn';
        btnBoard.textContent = item.demoMove ? '♟ 搬到主棋盘慢速演示' : '♟ 搬到主棋盘试走';
        btnBoard.onclick = () => this.openGlossaryOnBoard(item);
        actions.appendChild(btnBoard);
      }
      info.appendChild(actions);
      card.appendChild(info);

      if (item.demoFen && typeof renderMiniBoardSVG === 'function') {
        const thumb = document.createElement('button');
        thumb.type = 'button';
        thumb.className = 'explore-leaf-thumb';
        thumb.title = '点击搬到主棋盘亲自试走（右键可保存图谱）';
        thumb.onclick = () => this.openGlossaryOnBoard(item);
        const img = document.createElement('img');
        img.alt = `${item.term} 象棋图谱`;
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(renderMiniBoardSVG(item.demoFen, item.demoMove));
        thumb.appendChild(img);
        card.appendChild(thumb);
      }

      listEl.appendChild(card);
    }
  }

  openGlossaryOnBoard(item) {
    if (!item?.demoFen) return;
    $('glossary-dialog')?.close();
    this.startCustomPosition(item.demoFen, 'free', item.term);
    if (item.demoMove && this.legalMoves().includes(item.demoMove)) {
      const moveName = this.notation(item.demoMove);
      this.glossaryDemoArrow = item.demoMove;
      this.renderAnalysis();
      this.toast(`术语演示「${item.term}」：先看棋盘金色箭头（准备走 ${moveName}），约 2 秒后自动落子…`);
      const targetFen = this.toFEN();
      clearTimeout(this.glossaryDemoTimer);
      this.glossaryDemoTimer = setTimeout(() => {
        this.glossaryDemoTimer = null;
        if (this.toFEN() !== targetFen || !this.glossaryDemoArrow) return;
        const uci = this.glossaryDemoArrow;
        this.glossaryDemoArrow = null;
        if (this.legalMoves().includes(uci)) {
          this.commit(uci, 'book');
          this.toast(`已演示「${item.term}」：${moveName}（高亮框标出了起止位置，右侧可查看三段讲解）`);
        }
      }, 1800);
    }
  }

  // ===== v1.6.0 LAN / Mobile Network Info =====
  async refreshLanInfo() {
    const box = $('lan-info-box');
    if (!box || typeof fetch !== 'function') return;
    try {
      const res = await fetch('/api/network-info');
      if (!res.ok) throw new Error('无法获取网络信息');
      const info = await res.json();
      box.replaceChildren();
      const head = document.createElement('strong');
      head.textContent = info.lanEnabled
        ? '✅ 局域网联动模式已开启（同一 Wi-Fi 下手机可直接访问）：'
        : '🔒 当前为仅本机模式（127.0.0.1），手机暂不可连入。';
      box.appendChild(head);
      if (info.lanEnabled && info.lanUrls?.length) {
        for (const url of info.lanUrls) {
          const row = document.createElement('div');
          row.className = 'lan-url-row';
          const code = document.createElement('code');
          code.textContent = url;
          const copyBtn = document.createElement('button');
          copyBtn.className = 'button small-btn';
          copyBtn.type = 'button';
          copyBtn.textContent = '复制网址';
          copyBtn.onclick = () => {
            navigator.clipboard?.writeText(url).then(() => this.toast(`已复制手机访问网址：${url}`)).catch(() => {});
          };
          row.append(code, copyBtn);
          box.appendChild(row);
        }
      } else {
        const p = document.createElement('p');
        p.className = 'micro';
        p.textContent = `本机访问地址：${info.localUrl}。如需手机访问，请关闭当前服务后双击项目根目录的“启动局域网模式.cmd”。`;
        box.appendChild(p);
      }
    } catch {
      box.textContent = '无法读取网络状态，请确认本地服务正常运行。';
    }
  }

  // ===== Persistence (localStorage + Local Server JSON Sync) =====
  async syncStudyFromServer() {
    if (typeof fetch !== 'function') return;
    try {
      const res = await fetch('/api/study-data');
      if (!res.ok) return;
      const body = await res.json();
      const remote = body?.data;
      if (!remote) return;

      let changed = false;
      if (Array.isArray(remote.mistakes)) {
        for (const item of remote.mistakes) {
          try {
            const clean = validateStudyEntry(item);
            const local = this.mistakes.find(m => m.id === clean.id);
            if (!local) {
              this.mistakes.push(clean);
              changed = true;
            } else if ((clean.attempts > local.attempts) || (clean.mastered && !local.mastered) || (clean.streak > (local.streak || 0))) {
              local.attempts = Math.max(local.attempts, clean.attempts);
              local.streak = Math.max(local.streak || 0, clean.streak || 0);
              local.mastered = Boolean(local.mastered || clean.mastered);
              local.manual = Boolean(local.manual || clean.manual);
              changed = true;
            }
          } catch {}
        }
        this.mistakes = this.mistakes.slice(0, 100);
      }
      if (remote.courseProgress && typeof remote.courseProgress === 'object') {
        for (const [id, item] of Object.entries(remote.courseProgress)) {
          if (!this.courseProgress[id] || item.completions > this.courseProgress[id].completions) {
            this.courseProgress[id] = item;
            changed = true;
          }
        }
      }
      if (remote.drillProgress && typeof remote.drillProgress === 'object') {
        for (const [id, item] of Object.entries(remote.drillProgress)) {
          const local = this.drillProgress[id];
          if (!local || (item.solved && !local.solved) || item.attempts > local.attempts) {
            this.drillProgress[id] = {
              solved: Boolean(local?.solved || item.solved),
              attempts: Math.max(local?.attempts || 0, item.attempts || 0),
              solvedAt: local?.solvedAt || item.solvedAt || null
            };
            changed = true;
          }
        }
      }
      if (remote.endgameProgress && typeof remote.endgameProgress === 'object') {
        for (const [id, item] of Object.entries(remote.endgameProgress)) {
          const local = this.endgameProgress[id];
          if (!local || (item.solved && !local.solved) || item.attempts > local.attempts) {
            this.endgameProgress[id] = {
              solved: Boolean(local?.solved || item.solved),
              attempts: Math.max(local?.attempts || 0, item.attempts || 0),
              bestMoves: local?.bestMoves && item.bestMoves ? Math.min(local.bestMoves, item.bestMoves) : (local?.bestMoves || item.bestMoves || null),
              solvedAt: local?.solvedAt || item.solvedAt || null
            };
            changed = true;
          }
        }
      }
      if (Array.isArray(remote.gameRecords)) {
        for (const rec of remote.gameRecords) {
          if (rec?.id && !this.gameRecords.some(r => r.id === rec.id)) {
            this.gameRecords.push(rec);
            changed = true;
          }
        }
        this.gameRecords = this.gameRecords.sort((a, b) => (b.playedAt || 0) - (a.playedAt || 0)).slice(0, 30);
      }
      if (remote.dailyActivity && remote.dailyActivity.date === this.todayKey()) {
        if (!this.dailyActivity || this.dailyActivity.date !== remote.dailyActivity.date) {
          this.dailyActivity = remote.dailyActivity;
          changed = true;
        } else {
          for (const k of ['mistakesPracticed', 'drillsSolved', 'endgamesSolved', 'gamesPlayed']) {
            if ((remote.dailyActivity[k] || 0) > (this.dailyActivity[k] || 0)) {
              this.dailyActivity[k] = remote.dailyActivity[k];
              changed = true;
            }
          }
        }
      }

      if (Array.isArray(remote.customPositions)) {
        for (const item of remote.customPositions) {
          if (item?.id && item?.fen && !this.customPositions.some(p => p.id === item.id) && validateCustomPosition(item.fen).ok) {
            this.customPositions.push(item);
            changed = true;
          }
        }
        this.customPositions = this.customPositions.slice(0, 60);
      }

      if (Array.isArray(remote.repertoire) && typeof validateRepertoireCard === 'function') {
        for (const item of remote.repertoire) {
          try {
            const clean = validateRepertoireCard(item);
            const local = this.repertoire.find(r => r.id === clean.id);
            if (!local) {
              this.repertoire.push(clean);
              changed = true;
            } else if ((clean.lastReviewedAt || 0) > (local.lastReviewedAt || 0)) {
              Object.assign(local, clean);
              changed = true;
            }
          } catch {}
        }
        this.repertoire = this.repertoire.slice(0, 80);
      }
      if (remote.rushStats && typeof remote.rushStats === 'object') {
        if ((remote.rushStats.bestScore || 0) > this.rushStats.bestScore) { this.rushStats.bestScore = remote.rushStats.bestScore; changed = true; }
        if ((remote.rushStats.bestStreak || 0) > this.rushStats.bestStreak) { this.rushStats.bestStreak = remote.rushStats.bestStreak; changed = true; }
        if ((remote.rushStats.totalRuns || 0) > this.rushStats.totalRuns) { this.rushStats.totalRuns = remote.rushStats.totalRuns; changed = true; }
      }
      if (remote.masterProgress && typeof remote.masterProgress === 'object') {
        for (const [id, item] of Object.entries(remote.masterProgress)) {
          const local = this.masterProgress[id];
          if (!local || (item.bestScore || 0) > (local.bestScore || 0) || (item.attempts || 0) > (local.attempts || 0)) {
            this.masterProgress[id] = {
              bestScore: Math.max(local?.bestScore || 0, item.bestScore || 0),
              attempts: Math.max(local?.attempts || 0, item.attempts || 0),
              completedAt: local?.completedAt || item.completedAt || null
            };
            changed = true;
          }
        }
      }

      if (changed) {
        try {
          localStorage.setItem('xiangqi-mistakes-v1', JSON.stringify(this.mistakes));
          localStorage.setItem('xiangqi-courses-v1', JSON.stringify(this.courseProgress));
          localStorage.setItem('xiangqi-drills-v1', JSON.stringify(this.drillProgress));
          localStorage.setItem('xiangqi-endgames-v1', JSON.stringify(this.endgameProgress));
          localStorage.setItem('xiangqi-growth-v1', JSON.stringify({ gameRecords: this.gameRecords, dailyActivity: this.dailyActivity }));
          localStorage.setItem('xiangqi-custom-positions-v1', JSON.stringify(this.customPositions));
          localStorage.setItem('xiangqi-v15-v1', JSON.stringify({ repertoire: this.repertoire, rushStats: this.rushStats, masterProgress: this.masterProgress }));
        } catch {}
        this.describeBook();
        this.renderMistakeSummary();
        this.renderDrillSummary();
        this.renderEndgameSummary();
        this.renderRushSummary();
        this.renderRepertoireBadge();
        this.renderGrowthBadge();
      }
      if (this.mistakes.length || Object.keys(this.courseProgress).length || Object.keys(this.drillProgress).length || Object.keys(this.endgameProgress).length || this.gameRecords.length || this.customPositions.length || this.repertoire.length || this.rushStats.totalRuns > 0 || Object.keys(this.masterProgress).length) {
        this.scheduleServerSync();
      }
    } catch {}
  }

  scheduleServerSync() {
    if (typeof fetch !== 'function') return;
    clearTimeout(this.serverSyncTimer);
    this.serverSyncTimer = setTimeout(() => {
      fetch('/api/study-data', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mistakes: this.mistakes,
          courseProgress: this.courseProgress,
          drillProgress: this.drillProgress,
          endgameProgress: this.endgameProgress,
          gameRecords: this.gameRecords,
          dailyActivity: this.dailyActivity,
          customPositions: this.customPositions,
          repertoire: this.repertoire,
          rushStats: this.rushStats,
          masterProgress: this.masterProgress
        })
      }).catch(() => {});
    }, 300);
  }

  sessionData() {
    return {
      rootFen: this.rootFen,
      moves: this.history.map(m => ({ uci: m.uci, source: m.source })),
      evaluations: this.evaluations,
      moveNotes: this.moveNotes,
      timeControl: this.timeControl,
      clockMs: this.clockMs,
      mode: this.mode,
      aiStrength: this.aiStrength,
      handicap: this.handicap,
      customHandicap: this.customHandicap,
      humanSide: this.humanSide,
      ms: this.ms,
      book: this.book,
      cursor: this.cursor,
      paused: this.paused,
      flipped: this.flipped,
      hintsVisible: this.hintsVisible,
      soundEnabled: this.soundEnabled,
      bookGuideArrow: this.bookGuideArrow,
      demoSpeed: this.demoSpeed,
      courseId: this.courseId,
      courseVariationId: this.courseVariationId,
      courseFinished: this.courseFinished,
      courseDepartureSeen: this.courseDepartureSeen,
      thinkingEnabled: this.thinkingEnabled,
      blunderBrakeEnabled: this.blunderBrakeEnabled,
      thinkStop: this.thinkStop,
      thinkingAcknowledged: this.thinkingAcknowledged
    };
  }

  persist() {
    try {
      localStorage.setItem('xiangqi-study-v1', JSON.stringify({
        ...this.sessionData(),
        practiceReturn: this.practiceReturn,
        activeMistakeId: this.activeMistakeId
      }));
    } catch {
      if (!this.storageWarning) {
        this.storageWarning = true;
        this.toast('浏览器未能保存进度，请导出棋谱备份。');
      }
    }
  }

  restore() {
    try {
      const data = JSON.parse(localStorage.getItem('xiangqi-study-v1'));
      if (!data) return;
      this.applySession(data);
      if (this.history.length) this.paused = true;
      if (data.practiceReturn && typeof data.activeMistakeId === 'string') {
        this.practiceReturn = data.practiceReturn;
        this.activeMistakeId = data.activeMistakeId;
      }
    } catch {
      try { localStorage.removeItem('xiangqi-study-v1'); } catch {}
      this.parseFEN(START_FEN);
    }
  }

  applySession(data) {
    if (!data || !Array.isArray(data.moves) || data.moves.length > 600) throw new Error('记录不正确');
    const g = new XiangqiRules(data.rootFen);
    const records = data.moves.map(m => ({ ...g.play(m.uci), source: ['human', 'engine', 'book'].includes(m.source) ? m.source : 'record' }));
    const book = data.book || this.books[0];
    if (!Array.isArray(book.moves) || book.moves.length > 600) throw new Error('训练棋谱不正确');
    const b = new XiangqiRules(book.fen);
    for (const move of book.moves) b.play(move);
    const cursor = Number.isInteger(data.cursor) && data.cursor >= 0 && data.cursor <= records.length ? data.cursor : records.length;
    const position = new XiangqiRules(data.rootFen);
    for (const move of records.slice(0, cursor)) position.play(move.uci);
    if (book.id === 'custom') {
      this.books = this.books.filter(bk => bk.id !== 'custom');
      this.books.push(book);
    }
    this.book = this.books.find(bk => bk.id === book.id) || this.books[0];
    this.rootFen = data.rootFen;
    this.history = records;
    this.cursor = cursor;
    this.board = position.board;
    this.turn = position.turn;
    this.evaluations = Array.isArray(data.evaluations) ? data.evaluations.slice(0, records.length + 1).map(cleanEvaluation) : [];
    this.moveNotes = {};
    if (data.moveNotes && typeof data.moveNotes === 'object') {
      for (const [k, v] of Object.entries(data.moveNotes)) {
        const ply = Number(k);
        if (Number.isInteger(ply) && ply >= 1 && ply <= records.length && typeof v === 'string' && v.trim()) {
          this.moveNotes[ply] = v.trim().slice(0, 300);
        }
      }
    }
    this.timeControl = typeof TIME_CONTROLS !== 'undefined' && TIME_CONTROLS[data.timeControl] ? data.timeControl : 'none';
    const baseClock = typeof TIME_CONTROLS !== 'undefined' && TIME_CONTROLS[this.timeControl] ? TIME_CONTROLS[this.timeControl].baseSec * 1000 : 0;
    this.clockMs = {
      w: Number.isFinite(data.clockMs?.w) && data.clockMs.w >= 0 ? data.clockMs.w : baseClock,
      b: Number.isFinite(data.clockMs?.b) && data.clockMs.b >= 0 ? data.clockMs.b : baseClock
    };
    this.flaggedSide = null;
    this.currentEval = this.evaluations[cursor] || null;
    this.lastData = null;
    this.mode = ['engine', 'book', 'free'].includes(data.mode) ? data.mode : 'engine';
    this.aiStrength = ['novice', 'casual', 'advanced', 'master'].includes(data.aiStrength) ? data.aiStrength : 'casual';
    this.handicap = typeof HANDICAP_PRESETS !== 'undefined' && HANDICAP_PRESETS[data.handicap] ? data.handicap : 'none';
    const validW = new Set((typeof HANDICAP_SLOTS !== 'undefined' ? HANDICAP_SLOTS.w : []).map(s => s.id));
    const validB = new Set((typeof HANDICAP_SLOTS !== 'undefined' ? HANDICAP_SLOTS.b : []).map(s => s.id));
    this.customHandicap = {
      w: Array.isArray(data.customHandicap?.w) ? data.customHandicap.w.filter(id => validW.has(id)) : [],
      b: Array.isArray(data.customHandicap?.b) ? data.customHandicap.b.filter(id => validB.has(id)) : []
    };
    this.humanSide = data.humanSide === 'b' ? 'b' : 'w';
    this.ms = [500, 1500, 3000].includes(data.ms) ? data.ms : 1500;
    this.paused = Boolean(data.paused);
    this.flipped = Boolean(data.flipped);
    this.hintsVisible = Boolean(data.hintsVisible);
    this.soundEnabled = data.soundEnabled !== false;
    this.bookGuideArrow = data.bookGuideArrow !== false;
    this.demoSpeed = [600, 1000, 2000, 2500, 3000].includes(data.demoSpeed) ? data.demoSpeed : 1000;
    this.courseId = this.mode === 'book' && OPENING_COURSES.some(c => c.id === data.courseId && c.id === this.book.id && positionKey(c.fen) === positionKey(data.rootFen)) ? data.courseId : null;
    const activeCourse = OPENING_COURSES.find(c => c.id === this.courseId);
    this.courseVariationId = activeCourse?.variations?.some(v => v.id === data.courseVariationId) ? data.courseVariationId : null;
    this.courseFinished = Boolean(data.courseFinished);
    this.courseDepartureSeen = Boolean(data.courseDepartureSeen);
    this.lessonRevealKey = null;
    this.thinkingEnabled = data.thinkingEnabled !== false;
    this.blunderBrakeEnabled = data.blunderBrakeEnabled !== false;
    this.thinkingAcknowledged = Array.isArray(data.thinkingAcknowledged) ? data.thinkingAcknowledged.filter(k => typeof k === 'string' && k.length < 300).slice(-100) : [];
    const stop = data.thinkStop;
    this.thinkStop = this.thinkingEnabled && stop?.key === this.decisionKey() && Array.isArray(stop.reasons) && typeof stop.question === 'string' && typeof stop.answer === 'string'
      ? { key: stop.key, reasons: stop.reasons.filter(s => typeof s === 'string').slice(0, 8), question: stop.question.slice(0, 500), answer: stop.answer.slice(0, 1000), revealed: Boolean(stop.revealed), engineHints: Boolean(stop.engineHints) }
      : null;
  }
}

window.addEventListener('DOMContentLoaded', () => { window.game = new XiangqiTrainer(); });
