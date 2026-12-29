// Browser Canvas Photo/Screenshot Recognizer & WebRTC Physical Board Camera Coach.
(function (root) {
  const GLYPHS = {
    K: '帥', A: '仕', B: '相', N: '馬', R: '車', C: '炮', P: '兵',
    k: '將', a: '士', b: '象', n: '馬', r: '車', c: '炮', p: '卒'
  };

  function bilinearPoint(corners, u, v) {
    const [tl, tr, br, bl] = corners;
    const x = (1 - u) * (1 - v) * tl.x + u * (1 - v) * tr.x + u * v * br.x + (1 - u) * v * bl.x;
    const y = (1 - u) * (1 - v) * tl.y + u * (1 - v) * tr.y + u * v * br.y + (1 - u) * v * bl.y;
    return { x, y };
  }

  function buildGlyphTemplates() {
    if (typeof document === 'undefined') return {};
    const size = 16;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return {};
    const templates = {};
    for (const [piece, ch] of Object.entries(GLYPHS)) {
      ctx.clearRect(0, 0, size, size);
      ctx.fillStyle = '#000';
      ctx.font = 'bold 13px "SimSun", "Noto Serif SC", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ch, size / 2, size / 2 + 0.5);
      const data = ctx.getImageData(0, 0, size, size).data;
      const vec = new Float32Array(size * size);
      let norm = 0;
      for (let i = 0; i < size * size; i++) {
        const v = data[i * 4 + 3] / 255;
        vec[i] = v;
        norm += v * v;
      }
      norm = Math.sqrt(norm) || 1;
      for (let i = 0; i < vec.length; i++) vec[i] /= norm;
      templates[piece] = vec;
    }
    return templates;
  }

  function extractCellFeatures(imageData, width, height, corners, templates = null) {
    const data = imageData.data;
    const stepX = Math.hypot(corners[1].x - corners[0].x, corners[1].y - corners[0].y) / 8;
    const stepY = Math.hypot(corners[3].x - corners[0].x, corners[3].y - corners[0].y) / 9;
    const radius = Math.max(5, Math.round(Math.min(stepX, stepY) * 0.34));
    const samples = [];

    // Estimate background color from river midpoint samples
    let bgR = 235, bgG = 215, bgB = 180;
    {
      let sr = 0, sg = 0, sb = 0, cnt = 0;
      for (let c = 1; c <= 7; c++) {
        const pt = bilinearPoint(corners, c / 8, 4.5 / 9);
        const ix = Math.max(0, Math.min(width - 1, Math.round(pt.x)));
        const iy = Math.max(0, Math.min(height - 1, Math.round(pt.y)));
        const off = (iy * width + ix) * 4;
        sr += data[off]; sg += data[off + 1]; sb += data[off + 2]; cnt++;
      }
      if (cnt) { bgR = sr / cnt; bgG = sg / cnt; bgB = sb / cnt; }
    }

    for (let row = 0; row < 10; row++) {
      for (let col = 0; col < 9; col++) {
        const pt = bilinearPoint(corners, col / 8, row / 9);
        const cx = Math.round(pt.x), cy = Math.round(pt.y);
        let sr = 0, sg = 0, sb = 0, sumEdge = 0, cnt = 0;
        let maxRedness = 0, sumRedness = 0, bgDiffSum = 0;
        let innerDark = 0, outerRingContrast = 0;

        for (let dy = -radius; dy <= radius; dy++) {
          const y = cy + dy;
          if (y < 1 || y >= height - 1) continue;
          for (let dx = -radius; dx <= radius; dx++) {
            const x = cx + dx;
            if (x < 1 || x >= width - 1) continue;
            const dist = Math.hypot(dx, dy);
            if (dist > radius) continue;
            const off = (y * width + x) * 4;
            const r = data[off], g = data[off + 1], b = data[off + 2];
            sr += r; sg += g; sb += b; cnt++;

            const luma = 0.299 * r + 0.587 * g + 0.114 * b;
            const offR = (y * width + x + 1) * 4;
            const offD = ((y + 1) * width + x) * 4;
            const lumaR = 0.299 * data[offR] + 0.587 * data[offR + 1] + 0.114 * data[offR + 2];
            const lumaD = 0.299 * data[offD] + 0.587 * data[offD + 1] + 0.114 * data[offD + 2];
            const edge = Math.abs(luma - lumaR) + Math.abs(luma - lumaD);
            sumEdge += edge;

            const redness = r - Math.max(g, b);
            if (redness > maxRedness) maxRedness = redness;
            if (redness > 18) sumRedness += redness;
            bgDiffSum += (Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB)) / 3;
            if (dist <= radius * 0.65 && luma < 155) innerDark++;
            if (dist >= radius * 0.72 && edge > 18) outerRingContrast++;
          }
        }
        const safeCnt = cnt || 1;
        const meanR = sr / safeCnt, meanG = sg / safeCnt, meanB = sb / safeCnt;
        const meanEdge = sumEdge / safeCnt;
        const meanBgDiff = bgDiffSum / safeCnt;
        const redness = Math.max(meanR - Math.max(meanG, meanB), maxRedness * 0.45, sumRedness / safeCnt * 1.4);
        const occupiedScore = Math.min(1, (meanEdge / 38) * 0.45 + (meanBgDiff / 52) * 0.35 + (innerDark / safeCnt) * 0.55 + (outerRingContrast / safeCnt) * 0.4);

        let templateScores = null;
        if (templates && occupiedScore >= 0.34) {
          const patch = new Float32Array(16 * 16);
          let pNorm = 0;
          const rIn = Math.max(4, Math.round(radius * 0.72));
          for (let py = 0; py < 16; py++) {
            const sy = Math.max(0, Math.min(height - 1, Math.round(cy - rIn + (py / 15) * (2 * rIn))));
            for (let px = 0; px < 16; px++) {
              const sx = Math.max(0, Math.min(width - 1, Math.round(cx - rIn + (px / 15) * (2 * rIn))));
              const off = (sy * width + sx) * 4;
              const luma = 0.299 * data[off] + 0.587 * data[off + 1] + 0.114 * data[off + 2];
              const ink = Math.max(0, (185 - luma) / 185);
              patch[py * 16 + px] = ink;
              pNorm += ink * ink;
            }
          }
          pNorm = Math.sqrt(pNorm) || 1;
          templateScores = {};
          for (const [piece, tmpl] of Object.entries(templates)) {
            let dot = 0;
            for (let i = 0; i < 256; i++) dot += (patch[i] / pNorm) * tmpl[i];
            templateScores[piece] = dot;
          }
        }

        samples.push({
          row, col,
          r: meanR, g: meanG, b: meanB,
          edge: meanEdge,
          redness,
          occupiedScore,
          templateScores
        });
      }
    }
    return samples;
  }

  function drawGridOverlay(ctx, corners, activeCorner = -1) {
    ctx.save();
    ctx.strokeStyle = 'rgba(28, 175, 118, 0.82)';
    ctx.lineWidth = 1.4;
    for (let r = 0; r < 10; r++) {
      const a = bilinearPoint(corners, 0, r / 9);
      const b = bilinearPoint(corners, 1, r / 9);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    for (let c = 0; c < 9; c++) {
      const a = bilinearPoint(corners, c / 8, 0);
      const b = bilinearPoint(corners, c / 8, 1);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    corners.forEach((pt, i) => {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, i === activeCorner ? 11 : 8, 0, Math.PI * 2);
      ctx.fillStyle = i === activeCorner ? '#d9483b' : '#b99153';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
    });
    ctx.restore();
  }

  function attachCornerDrag(canvas, getCorners, onChange) {
    let dragging = -1;
    const toCanvasPos = e => {
      const rect = canvas.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      return {
        x: ((clientX - rect.left) / rect.width) * canvas.width,
        y: ((clientY - rect.top) / rect.height) * canvas.height
      };
    };
    const onDown = e => {
      const pos = toCanvasPos(e);
      const corners = getCorners();
      let best = -1, bestDist = 26;
      corners.forEach((pt, i) => {
        const d = Math.hypot(pt.x - pos.x, pt.y - pos.y);
        if (d < bestDist) { bestDist = d; best = i; }
      });
      if (best >= 0) {
        dragging = best;
        e.preventDefault();
        onChange(dragging);
      }
    };
    const onMove = e => {
      if (dragging < 0) return;
      e.preventDefault();
      const pos = toCanvasPos(e);
      const corners = getCorners();
      corners[dragging] = {
        x: Math.max(4, Math.min(canvas.width - 4, pos.x)),
        y: Math.max(4, Math.min(canvas.height - 4, pos.y))
      };
      onChange(dragging);
    };
    const onUp = () => {
      if (dragging >= 0) { dragging = -1; onChange(-1); }
    };
    canvas.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    canvas.addEventListener('touchstart', onDown, { passive: false });
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onUp);
  }

  class XiangqiVisionController {
    constructor(trainer) {
      this.trainer = trainer;
      this.templates = null;
      this.photoImg = null;
      this.photoCorners = [
        { x: 40, y: 36 }, { x: 360, y: 36 }, { x: 360, y: 404 }, { x: 40, y: 404 }
      ];
      this.photoDrag = -1;
      this.lastPhotoResult = null;

      this.stream = null;
      this.video = null;
      this.camAnim = null;
      this.camWatchTimer = null;
      this.camCorners = [
        { x: 40, y: 36 }, { x: 360, y: 36 }, { x: 360, y: 404 }, { x: 40, y: 404 }
      ];
      this.camDrag = -1;
      this.baselineCells = null;
      this.autoWatch = false;
      this.voiceEnabled = true;
      this.awaitingPhysicalAiPlacement = false;
      this.pendingMoveCandidate = null;

      this.bind();
    }

    getTemplates() {
      if (!this.templates) this.templates = buildGlyphTemplates();
      return this.templates;
    }

    bind() {
      const photoCanvas = document.getElementById('photo-canvas');
      if (photoCanvas) {
        attachCornerDrag(photoCanvas, () => this.photoCorners, active => {
          this.photoDrag = active;
          this.redrawPhoto();
        });
      }
      const photoInput = document.getElementById('photo-file-input');
      if (photoInput) {
        photoInput.onchange = e => {
          const file = e.target.files?.[0];
          if (file) this.loadImageFile(file);
        };
      }
      const btnRecognize = document.getElementById('btn-photo-recognize');
      if (btnRecognize) btnRecognize.onclick = () => this.recognizePhoto();
      const btnToEditor = document.getElementById('btn-photo-to-editor');
      if (btnToEditor) btnToEditor.onclick = () => this.sendPhotoToEditor();
      const btnAutoBounds = document.getElementById('btn-photo-auto-bounds');
      if (btnAutoBounds) btnAutoBounds.onclick = () => this.autoAlignPhotoBounds();

      // Allow Ctrl+V paste screenshot when lab dialog is open
      document.addEventListener('paste', e => {
        if (!document.getElementById('lab-dialog')?.open) return;
        const items = e.clipboardData?.items || [];
        for (const item of items) {
          if (item.type?.startsWith('image/')) {
            const file = item.getAsFile();
            if (file) { this.loadImageFile(file); break; }
          }
        }
      });

      const camCanvas = document.getElementById('camera-canvas');
      if (camCanvas) {
        attachCornerDrag(camCanvas, () => this.camCorners, active => {
          this.camDrag = active;
        });
      }
      if (document.getElementById('btn-cam-start')) document.getElementById('btn-cam-start').onclick = () => this.startCamera();
      if (document.getElementById('btn-cam-stop')) document.getElementById('btn-cam-stop').onclick = () => this.stopCamera();
      if (document.getElementById('btn-cam-lock')) document.getElementById('btn-cam-lock').onclick = () => this.lockBaseline('已锁定当前实体棋盘基准画面，请走棋！');
      if (document.getElementById('btn-cam-detect')) document.getElementById('btn-cam-detect').onclick = () => this.detectAndCommitStep();
      if (document.getElementById('cam-auto-watch')) {
        document.getElementById('cam-auto-watch').onchange = e => {
          this.autoWatch = Boolean(e.target.checked);
          this.syncCameraWatcher();
        };
      }
      if (document.getElementById('cam-voice-enabled')) {
        document.getElementById('cam-voice-enabled').onchange = e => {
          this.voiceEnabled = Boolean(e.target.checked);
        };
      }
      if (document.getElementById('btn-cam-ai-placed')) {
        document.getElementById('btn-cam-ai-placed').onclick = () => {
          this.awaitingPhysicalAiPlacement = false;
          this.lockBaseline('已确认替 AI 摆好棋子并更新基准，轮到你走棋！');
          this.renderCameraPanel();
        };
      }
    }

    loadImageFile(file) {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        this.photoImg = img;
        this.autoAlignPhotoBounds();
        const st = document.getElementById('photo-status');
        if (st) st.textContent = '已载入图片并自动框选 9×10 格点。拖动四个角点精确对齐四角交叉点后，点“开始识别棋盘”。';
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        const st = document.getElementById('photo-status');
        if (st) st.textContent = '图片读取失败，请更换 JPG/PNG 截图或照片。';
      };
      img.src = url;
    }

    autoAlignPhotoBounds() {
      const canvas = document.getElementById('photo-canvas');
      if (!canvas || !this.photoImg) return;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const scale = Math.min(canvas.width / this.photoImg.width, canvas.height / this.photoImg.height);
      const dw = this.photoImg.width * scale, dh = this.photoImg.height * scale;
      const ox = (canvas.width - dw) / 2, oy = (canvas.height - dh) / 2;
      ctx.drawImage(this.photoImg, ox, oy, dw, dh);
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const luma = new Uint8Array(canvas.width * canvas.height);
      for (let i = 0; i < luma.length; i++) {
        luma[i] = Math.round(0.299 * imgData.data[i * 4] + 0.587 * imgData.data[i * 4 + 1] + 0.114 * imgData.data[i * 4 + 2]);
      }
      const b = detectGridBounds(luma, canvas.width, canvas.height);
      this.photoCorners = [
        { x: b.x0, y: b.y0 }, { x: b.x1, y: b.y0 }, { x: b.x1, y: b.y1 }, { x: b.x0, y: b.y1 }
      ];
      this.redrawPhoto();
    }

    redrawPhoto() {
      const canvas = document.getElementById('photo-canvas');
      if (!canvas) return;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.fillStyle = '#f2ede0';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      if (this.photoImg) {
        const scale = Math.min(canvas.width / this.photoImg.width, canvas.height / this.photoImg.height);
        const dw = this.photoImg.width * scale, dh = this.photoImg.height * scale;
        ctx.drawImage(this.photoImg, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
      } else {
        ctx.fillStyle = '#7b8278';
        ctx.font = '13px "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('上传棋书照片 / 截图，或按 Ctrl+V 直接粘贴图片', canvas.width / 2, canvas.height / 2);
      }
      drawGridOverlay(ctx, this.photoCorners, this.photoDrag);
    }

    recognizePhoto() {
      const canvas = document.getElementById('photo-canvas');
      const st = document.getElementById('photo-status');
      const fenOut = document.getElementById('photo-fen-output');
      const btnEd = document.getElementById('btn-photo-to-editor');
      if (!canvas || !this.photoImg) {
        if (st) st.textContent = '请先上传或粘贴一张棋盘截图/照片。';
        return;
      }
      // Draw clean image without overlay before sampling pixels
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.fillStyle = '#f2ede0';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const scale = Math.min(canvas.width / this.photoImg.width, canvas.height / this.photoImg.height);
      const dw = this.photoImg.width * scale, dh = this.photoImg.height * scale;
      ctx.drawImage(this.photoImg, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      this.redrawPhoto();

      const turn = document.getElementById('photo-turn')?.value === 'b' ? 'b' : 'w';
      const samples = extractCellFeatures(imgData, canvas.width, canvas.height, this.photoCorners, this.getTemplates());
      const res = classifyBoardCells(samples, turn);
      this.lastPhotoResult = res;
      if (fenOut) fenOut.value = res.fen;
      if (btnEd) btnEd.disabled = false;
      if (st) {
        st.textContent = `识别完成：检出 ${res.pieceCount} 枚棋子（${res.lowConfidence.length} 处低置信度建议核对）。点击“导入自由摆棋核对”可一键微调并拆棋！`;
      }
    }

    sendPhotoToEditor() {
      if (!this.lastPhotoResult?.fen) return;
      document.getElementById('lab-dialog')?.close();
      if (this.trainer.editor) {
        this.trainer.editor.open();
        this.trainer.editor.loadFEN(this.lastPhotoResult.fen);
        this.trainer.toast('已载入识别局面至自由摆棋，请快速核对红黑子力后点击“皮卡鱼拆棋”！');
      }
    }

    // ===== WebRTC Physical Board Camera Coach =====
    async startCamera() {
      const st = document.getElementById('camera-status');
      if (!navigator.mediaDevices?.getUserMedia) {
        if (st) st.textContent = '当前浏览器或非 HTTPS/localhost 环境下不支持摄像头权限（电脑 localhost 可直接开启）。';
        return;
      }
      try {
        this.stopCamera();
        try {
          this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 960 } }, audio: false });
        } catch {
          this.stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }
        this.video = document.createElement('video');
        this.video.srcObject = this.stream;
        this.video.playsInline = true;
        this.video.muted = true;
        await this.video.play();

        const loop = () => {
          if (!this.stream || !this.video) return;
          const canvas = document.getElementById('camera-canvas');
          if (canvas && this.video.readyState >= 2) {
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            ctx.drawImage(this.video, 0, 0, canvas.width, canvas.height);
            drawGridOverlay(ctx, this.camCorners, this.camDrag);
          }
          this.camAnim = requestAnimationFrame(loop);
        };
        loop();
        this.trainer.physicalCameraActive = true;
        this.renderCameraPanel();
        if (st) st.textContent = '摄像头已开启！请拖动四个角点对齐实体木棋盘，然后点击“锁定当前基准盘面”。';
      } catch (err) {
        if (st) st.textContent = '无法开启摄像头：' + (err.message || '请检查浏览器权限');
      }
    }

    stopCamera() {
      if (this.camAnim) cancelAnimationFrame(this.camAnim);
      this.camAnim = null;
      clearInterval(this.camWatchTimer);
      this.camWatchTimer = null;
      if (this.stream) {
        for (const track of this.stream.getTracks()) track.stop();
        this.stream = null;
      }
      this.video = null;
      this.baselineCells = null;
      this.awaitingPhysicalAiPlacement = false;
      this.pendingMoveCandidate = null;
      this.trainer.physicalCameraActive = false;
      this.renderCameraPanel();
      const st = document.getElementById('camera-status');
      if (st) st.textContent = '摄像头已关闭。';
    }

    sampleCurrentCameraFrame() {
      const canvas = document.getElementById('camera-canvas');
      if (!canvas || !this.video || this.video.readyState < 2) return null;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(this.video, 0, 0, canvas.width, canvas.height);
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      drawGridOverlay(ctx, this.camCorners, this.camDrag);
      return extractCellFeatures(imgData, canvas.width, canvas.height, this.camCorners, null);
    }

    lockBaseline(msg = '已锁定当前实体棋盘基准画面。') {
      const cells = this.sampleCurrentCameraFrame();
      const st = document.getElementById('camera-status');
      if (!cells) {
        if (st) st.textContent = '请先开启摄像头后再锁定基准。';
        return false;
      }
      this.baselineCells = cells;
      this.pendingMoveCandidate = null;
      if (st) st.textContent = msg;
      this.syncCameraWatcher();
      return true;
    }

    syncCameraWatcher() {
      clearInterval(this.camWatchTimer);
      this.camWatchTimer = null;
      if (!this.autoWatch || !this.stream || !this.baselineCells) return;
      this.camWatchTimer = setInterval(() => {
        if (!this.stream || !this.baselineCells || this.awaitingPhysicalAiPlacement) return;
        if (this.trainer.turn !== this.trainer.humanSide || this.trainer.gameOver) return;
        const cells = this.sampleCurrentCameraFrame();
        if (!cells) return;
        const res = detectPhysicalMove(this.baselineCells, cells, this.trainer.toFEN());
        if (res.ok) {
          if (this.pendingMoveCandidate === res.uci) {
            this.pendingMoveCandidate = null;
            this.applyDetectedPhysicalMove(res, cells);
          } else {
            this.pendingMoveCandidate = res.uci;
          }
        } else {
          this.pendingMoveCandidate = null;
        }
      }, 900);
    }

    detectAndCommitStep() {
      const st = document.getElementById('camera-status');
      if (!this.baselineCells) {
        if (st) st.textContent = '请先点“锁定当前基准盘面”记录走子前画面。';
        return;
      }
      if (this.awaitingPhysicalAiPlacement) {
        if (st) st.textContent = '请先在实体盘上替 AI 摆好应招，再点“已替 AI 摆好”。';
        return;
      }
      const cells = this.sampleCurrentCameraFrame();
      if (!cells) return;
      const res = detectPhysicalMove(this.baselineCells, cells, this.trainer.toFEN());
      if (!res.ok) {
        if (st) st.textContent = res.reason;
        return;
      }
      this.applyDetectedPhysicalMove(res, cells);
    }

    applyDetectedPhysicalMove(res, nextCells) {
      this.baselineCells = nextCells;
      const st = document.getElementById('camera-status');
      if (st) st.textContent = `✅ 识别到你的实体落子：${res.name}（置信度 ${Math.round(res.confidence * 100)}%），皮卡鱼正在应招…`;
      this.trainer.commit(res.uci, 'human');
    }

    announceAiMove(move, isCheck = false) {
      if (!this.stream) return;
      const sideLabel = isRed(move.piece) ? '红方' : '黑方';
      const speech = formatMoveSpeech(sideLabel, move.name, isCheck);
      if (this.voiceEnabled) speakMoveZh(speech);
      this.awaitingPhysicalAiPlacement = true;
      const st = document.getElementById('camera-status');
      if (st) st.textContent = `🔊 皮卡鱼应招：${sideLabel} ${move.name}${isCheck ? '（将军！）' : ''} — 请在实体棋盘摆好后点击“已替 AI 摆好”。`;
      this.renderCameraPanel();
    }

    renderCameraPanel() {
      const panel = document.getElementById('camera-coach-panel');
      if (!panel) return;
      panel.hidden = !this.stream;
      const msg = document.getElementById('camera-coach-msg');
      const btnPlaced = document.getElementById('btn-cam-ai-placed');
      if (btnPlaced) btnPlaced.hidden = !this.awaitingPhysicalAiPlacement;
      if (msg) {
        msg.textContent = this.awaitingPhysicalAiPlacement
          ? '🔊 皮卡鱼已报招！请在你的实体木棋盘上摆好 AI 这一步，再点下方按钮更新基准。'
          : this.baselineCells
            ? '🎥 实体棋盘摄像头监听中：走完一步后可点“识别这步”或开启自动稳定识别。'
            : '🎥 摄像头已开启，请在“实验室 → 实体棋盘陪练”中对齐四角并锁定基准。';
      }
    }
  }

  const api = { XiangqiVisionController, extractCellFeatures, bilinearPoint };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else Object.assign(root, api);
})(globalThis);
