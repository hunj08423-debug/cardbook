/* ============================================================================
   bible-journey / ambient-mods / word-tracer.js
   ----------------------------------------------------------------------------
   거점 장 전용 고대 원어 필사 위젯 (<canvas>)
   - <canvas> 내부에는 오직 고대 원어(무모음 히브리·아람 자모 / 파피루스 대문자 그리스어) 획 가이드와
     사용자의 갈대펜(kalamos) 필사 궤적만 렌더링하며, 어떠한 설명·지명·시간 텍스트도 그리지 않음.
   - 음역·획 방향·감각적 어원 해설은 반드시 하단 독립 슬롯(<div class="ambient-caption">)에만 출력.
   - IntersectionObserver 연동 일시정지(setPaused) 지원.
   ============================================================================ */

export class WordTracerWidget {
  constructor(items, options = {}) {
    this.items = Array.isArray(items) ? items : [];
    this.activeIndex = 0;
    this.strokes = [];
    this.currentStroke = null;
    this.isDrawing = false;
    this.paused = false;
    this.rafId = 0;
    this.dirty = true;
    this.options = options;

    this.root = document.createElement("div");
    this.root.className = "ambient-widget-card ambient-word-widget";
    this._buildDom();
    this._bindEvents();
    this._schedulePaint();
  }

  _buildDom() {
    this.toolbar = document.createElement("div");
    this.toolbar.className = "ambient-widget-toolbar";

    const kicker = document.createElement("span");
    kicker.className = "ambient-widget-kicker";
    kicker.textContent = "고대 원어 손끝 필사";
    this.toolbar.appendChild(kicker);

    const actions = document.createElement("div");
    actions.className = "ambient-mode-pills";

    this.wordBtns = this.items.map((item, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ambient-pill-btn";
      btn.textContent = item.transliteration.split("·")[0].trim();
      btn.setAttribute("aria-pressed", String(idx === this.activeIndex));
      btn.addEventListener("click", () => {
        this.activeIndex = idx;
        this.strokes = [];
        this.wordBtns.forEach((b, i) => b.setAttribute("aria-pressed", String(i === idx)));
        this._updateCaption();
        this.dirty = true;
        this._schedulePaint();
      });
      actions.appendChild(btn);
      return btn;
    });

    this.clearBtn = document.createElement("button");
    this.clearBtn.type = "button";
    this.clearBtn.className = "ambient-pill-btn";
    this.clearBtn.textContent = "획 지우기";
    this.clearBtn.addEventListener("click", () => {
      this.strokes = [];
      this.dirty = true;
      this._schedulePaint();
    });
    actions.appendChild(this.clearBtn);

    this.toolbar.appendChild(actions);

    this.canvas = document.createElement("canvas");
    this.canvas.className = "ambient-word-canvas";
    this.canvas.setAttribute("aria-label", "고대 원어 획 가이드 필사 캔버스");

    // 독립 하단 캡션 슬롯 (모든 설명 텍스트는 이곳에만 출력)
    this.captionEl = document.createElement("div");
    this.captionEl.className = "ambient-caption";

    this.root.appendChild(this.toolbar);
    this.root.appendChild(this.canvas);
    this.root.appendChild(this.captionEl);

    this._updateCaption();
  }

  _updateCaption() {
    const item = this.items[this.activeIndex];
    if (!item) return;
    this.captionEl.innerHTML = "";

    const meta = document.createElement("span");
    meta.className = "ambient-caption-meta";
    const dirLabel = item.writing_direction === "rtl" ? "우→좌(←) 갈대펜 필사" : "좌→우(→) 파피루스 대문자 필사";
    meta.textContent = `${item.language} · ${item.transliteration} · ${dirLabel}`;

    const body = document.createElement("div");
    const strong = document.createElement("strong");
    strong.textContent = item.script;
    const text = document.createTextNode(` ${item.sensory_etymology || item.sensory_meaning || ""} ${item.stroke_direction || ""}`);
    body.appendChild(strong);
    body.appendChild(text);

    this.captionEl.appendChild(meta);
    this.captionEl.appendChild(body);
  }

  _getPoint(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  }

  _bindEvents() {
    this.onPointerDown = (e) => {
      if (this.paused) return;
      e.preventDefault();
      this.canvas.setPointerCapture?.(e.pointerId);
      this.isDrawing = true;
      const pt = this._getPoint(e);
      this.currentStroke = [pt];
      this.strokes.push(this.currentStroke);
      this.dirty = true;
      this._schedulePaint();
    };

    this.onPointerMove = (e) => {
      if (!this.isDrawing || !this.currentStroke || this.paused) return;
      e.preventDefault();
      const pt = this._getPoint(e);
      const last = this.currentStroke[this.currentStroke.length - 1];
      if (Math.hypot(pt.x - last.x, pt.y - last.y) >= 1.5) {
        this.currentStroke.push(pt);
        this.dirty = true;
        this._schedulePaint();
      }
    };

    this.onPointerUp = () => {
      this.isDrawing = false;
      this.currentStroke = null;
    };

    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    this.canvas.addEventListener("pointermove", this.onPointerMove);
    this.canvas.addEventListener("pointerup", this.onPointerUp);
    this.canvas.addEventListener("pointercancel", this.onPointerUp);

    this.resizeObserver = new ResizeObserver(() => {
      this.dirty = true;
      this._schedulePaint();
    });
    this.resizeObserver.observe(this.canvas);
  }

  _schedulePaint() {
    if (this.paused || this.rafId) return;
    this.rafId = requestAnimationFrame(() => {
      this.rafId = 0;
      if (this.dirty && !this.paused) {
        this.dirty = false;
        this._paintCanvas();
      }
    });
  }

  _paintCanvas() {
    const item = this.items[this.activeIndex];
    if (!item) return;

    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(260, Math.floor(rect.width || 560));
    const h = Math.max(120, Math.floor(rect.height || 168));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (this.canvas.width !== w * dpr || this.canvas.height !== h * dpr) {
      this.canvas.width = w * dpr;
      this.canvas.height = h * dpr;
    }

    const ctx = this.canvas.getContext("2d");
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    const styles = getComputedStyle(this.canvas);
    const inkHex = (styles.getPropertyValue("--amb-ink-text") || "#22201C").trim();
    const borderHex = (styles.getPropertyValue("--amb-border-subtle") || "#DCD5C6").trim();
    const accentHex = (styles.getPropertyValue("--amb-accent-ink") || "#5C4728").trim();

    // 1) 파피루스·석판 기준선 기하학 가이드 (문자 일절 없음)
    const topGuideY = Math.round(h * 0.27);
    const baseGuideY = Math.round(h * 0.74);
    ctx.strokeStyle = borderHex;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(28, topGuideY);
    ctx.lineTo(w - 28, topGuideY);
    ctx.moveTo(28, baseGuideY);
    ctx.lineTo(w - 28, baseGuideY);
    ctx.stroke();
    ctx.setLineDash([]);

    // 필사 시작점 방향 원형 마커 (우->좌이면 우측 상단, 좌->우이면 좌측 상단 점, 텍스트 제로)
    const startDotX = item.writing_direction === "rtl" ? w - 38 : 38;
    ctx.fillStyle = accentHex;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.arc(startDotX, topGuideY, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // 2) 오직 원어 획 가이드만 중앙에 연하게 렌더링 (설명·지명·시간 텍스트 0건)
    const fontSize = Math.min(Math.floor(h * 0.48), Math.floor((w - 80) / Math.max(2.6, item.script.length * 0.72)));
    ctx.font = `600 ${fontSize}px "Times New Roman", "Noto Serif Hebrew", "SBL Hebrew", Georgia, serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.direction = item.writing_direction === "rtl" ? "rtl" : "ltr";

    ctx.globalAlpha = 0.16;
    ctx.fillStyle = inkHex;
    ctx.fillText(item.script, w / 2, h * 0.52);

    ctx.globalAlpha = 0.30;
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 1.25;
    ctx.strokeText(item.script, w / 2, h * 0.52);

    // 3) 사용자의 갈대펜(kalamos) 필사 궤적 렌더링
    ctx.globalAlpha = 0.92;
    ctx.strokeStyle = inkHex;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    for (const stroke of this.strokes) {
      if (!stroke.length) continue;
      if (stroke.length === 1) {
        ctx.fillStyle = inkHex;
        ctx.beginPath();
        ctx.arc(stroke[0].x, stroke[0].y, 2.6, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      for (let i = 1; i < stroke.length; i++) {
        const p0 = stroke[i - 1];
        const p1 = stroke[i];
        const angle = Math.atan2(p1.y - p0.y, p1.x - p0.x);
        // 갈대펜 닙 각도(약 35°)에 따른 자연스러운 획 굵기 변화
        const nibFactor = Math.abs(Math.sin(angle - 0.62));
        ctx.lineWidth = 2.4 + nibFactor * 3.4;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  setPaused(paused) {
    this.paused = Boolean(paused);
    if (this.paused && this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    } else if (!this.paused) {
      this.dirty = true;
      this._schedulePaint();
    }
  }

  destroy() {
    this.setPaused(true);
    this.resizeObserver?.disconnect();
    this.root.remove();
  }
}
