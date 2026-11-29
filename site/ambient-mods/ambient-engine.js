/* ============================================================================
   bible-journey / ambient-mods / ambient-engine.js
   ----------------------------------------------------------------------------
   비침습 보조효과 중앙 오케스트레이터
   1) 다층 읽기 뷰 연동: '영화로 보기'(수제 이야기) 및 '깊이 읽기'(원문 두루마리), '아이와 함께'
      모두에서 상단 시대 공기 루프 배너(불투명도 0.18~0.25)와 저채도 종이 색온도 작동.
   2) 권역 연속성 유지: 장(Chapter) 이동 시 실효 루프 ID(파일 존재 시 ambient_id, 미존재 시
      fallback_pilot_id)가 직전 장과 같으면 <video> 및 Web Audio 노드를 재로딩하지 않고 유지.
   3) 15개 거점 장(milestones) 하단 여백에만 원어 필사기·고대 천문 슬라이더 마운트.
   4) 하드웨어·청각 보호: IntersectionObserver 화면 밖 즉시 일시정지, 동시 활성 미디어 최대 1개,
      prefers-reduced-motion 정적 .webp 포스터 대체, Web Audio 기본 음소거 + 1.5초 페이드인.
   ============================================================================ */

import { ProceduralAmbientAudio } from "./ambient-audio.js";
import { WordTracerWidget } from "./word-tracer.js";
import { SundialSkyWidget } from "./sundial-sky.js";

export class JourneyAmbientEngine {
  constructor(baseUrl) {
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.mapData = null;
    this.lexById = new Map();
    this.skyData = null;
    this.skySceneById = new Map();
    this.ruleByChapterKey = new Map();
    this.milestoneByChapterKey = new Map();
    this.availableMediaCache = new Map();

    this.audio = new ProceduralAmbientAudio();
    this.reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    this.currentChapterKey = null;
    this.currentLoopId = null;
    this.readingMode = "cinema_view"; // "cinema_view" | "deep_read" | "with_kids"
    this.kidsModePinned = false;
    this.videoIntersecting = true;

    this.bannerSlot = null;
    this.videoEl = null;
    this.posterImg = null;
    this.bannerCaptionEl = null;
    this.audioBtn = null;
    this.audioBtnLabel = null;
    this.modeBtnMap = new Map();

    this.milestoneContainer = null;
    this.mountedWidgets = [];
    this.io = null;
    this.domObserver = null;
  }

  async init() {
    const [mapRes, lexRes, skyRes] = await Promise.all([
      fetch(`${this.baseUrl}/data/journey-ambient-map.json`),
      fetch(`${this.baseUrl}/data/lexicon-trace.json`),
      fetch(`${this.baseUrl}/data/ancient-sky.json`)
    ]);
    if (!mapRes.ok || !lexRes.ok || !skyRes.ok) {
      throw new Error("ambient-mods JSON 데이터를 불러오지 못했습니다.");
    }

    this.mapData = await mapRes.json();
    const lexJson = await lexRes.json();
    this.skyData = await skyRes.json();

    // 1차 파일럿 4종은 로컬 변환 완료 에셋으로 즉시 등록
    for (const pid of this.mapData.pilot_spaces || []) {
      this.availableMediaCache.set(pid, true);
    }

    for (const item of lexJson.items || []) {
      this.lexById.set(item.id, item);
      for (const alias of item.aliases || []) {
        this.lexById.set(alias, item);
      }
    }

    for (const sc of this.skyData.milestone_sky_scenes || []) {
      this.skySceneById.set(sc.id, sc);
    }

    // 66권 1,189장 O(1) 조회 인덱스 구성 (NAM <-> NAH 양방향 지원)
    const aliases = this.mapData.book_code_aliases || {};
    for (const rule of this.mapData.range_rules || []) {
      for (const span of rule.canonical_span || []) {
        const codes = new Set([span.book, ...(span.book_aliases || [])]);
        for (const [fromCode, toCode] of Object.entries(aliases)) {
          if (toCode === span.book) codes.add(fromCode);
        }
        for (let ch = span.ch_start; ch <= span.ch_end; ch++) {
          for (const c of codes) {
            this.ruleByChapterKey.set(`${c}.${ch}`, rule);
          }
        }
      }
    }

    for (const ms of this.mapData.milestones || []) {
      this.milestoneByChapterKey.set(`${ms.book}.${ms.chapter}`, ms);
    }

    this._setupIntersectionObserver();
    this._mountPersistentBanner();
    this._bindGlobalListeners();
    await this.refreshFromLocation();
  }

  async _resolvePlayableLoopId(ambientId, fallbackPilotId) {
    if (ambientId) {
      if (this.availableMediaCache.has(ambientId)) {
        if (this.availableMediaCache.get(ambientId)) return ambientId;
      } else {
        try {
          const res = await fetch(`${this.baseUrl}/media/${ambientId}.webm`, { method: "HEAD" });
          const exists = res.ok;
          this.availableMediaCache.set(ambientId, exists);
          if (exists) return ambientId;
        } catch (_) {
          this.availableMediaCache.set(ambientId, false);
        }
      }
    }
    return fallbackPilotId || "amb_galilee_dawn";
  }

  _setupIntersectionObserver() {
    this.io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target === this.videoEl) {
            this.videoIntersecting = entry.isIntersecting;
            if (!entry.isIntersecting) {
              this.videoEl.pause();
            } else {
              this._enforceMediaPlaybackPolicy();
            }
          } else if (entry.target._ambientWidgetRef) {
            entry.target._ambientWidgetRef.setPaused(!entry.isIntersecting);
          }
        }
      },
      { threshold: 0.05 }
    );
  }

  _mountPersistentBanner() {
    const sheet = document.querySelector("#scrollStage .scroll-sheet") || document.querySelector(".scroll-sheet");
    if (!sheet || this.bannerSlot) return;

    this.bannerSlot = document.createElement("section");
    this.bannerSlot.className = "ambient-banner-slot";
    this.bannerSlot.setAttribute("aria-label", "고대 시대 공기 앰비언트 배너");
    this.bannerSlot.hidden = true;

    const mediaStage = document.createElement("div");
    mediaStage.className = "ambient-media-stage";

    this.videoEl = document.createElement("video");
    this.videoEl.className = "ambient-loop-video";
    this.videoEl.muted = true;
    this.videoEl.defaultMuted = true;
    this.videoEl.loop = true;
    this.videoEl.playsInline = true;
    this.videoEl.preload = "metadata";
    this.videoEl.setAttribute("muted", "");
    this.videoEl.setAttribute("playsinline", "");

    this.posterImg = document.createElement("img");
    this.posterImg.className = "ambient-poster-fallback";
    this.posterImg.alt = "";
    this.posterImg.decoding = "async";
    this.posterImg.hidden = !this.reducedMotionQuery.matches;

    mediaStage.appendChild(this.videoEl);
    mediaStage.appendChild(this.posterImg);

    const controlBar = document.createElement("div");
    controlBar.className = "ambient-banner-bar";

    const modeGroup = document.createElement("div");
    modeGroup.className = "ambient-mode-pills";
    modeGroup.setAttribute("role", "group");
    modeGroup.setAttribute("aria-label", "다층 읽기 모드");

    const modeDefs = [
      { id: "cinema_view", label: "영화로 보기" },
      { id: "deep_read", label: "깊이 읽기" },
      { id: "with_kids", label: "아이와 함께" }
    ];
    for (const md of modeDefs) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ambient-pill-btn";
      btn.dataset.ambientReadingMode = md.id;
      btn.textContent = md.label;
      btn.setAttribute("aria-pressed", String(md.id === this.readingMode));
      btn.addEventListener("click", () => this.selectReadingMode(md.id, true));
      modeGroup.appendChild(btn);
      this.modeBtnMap.set(md.id, btn);
    }

    this.audioBtn = document.createElement("button");
    this.audioBtn.type = "button";
    this.audioBtn.className = "ambient-pill-btn ambient-audio-toggle";
    this.audioBtn.setAttribute("aria-pressed", "false");
    const dot = document.createElement("span");
    dot.className = "ambient-audio-dot";
    dot.setAttribute("aria-hidden", "true");
    this.audioBtnLabel = document.createElement("span");
    this.audioBtnLabel.textContent = "시대 바람·물결 소리 켜기";
    this.audioBtn.appendChild(dot);
    this.audioBtn.appendChild(this.audioBtnLabel);

    this.audioBtn.addEventListener("click", async () => {
      const active = await this.audio.toggleByUserGesture();
      this.audioBtn.setAttribute("aria-pressed", String(active));
      this.audioBtnLabel.textContent = active ? "시대 바람·물결 흐르는 중" : "시대 바람·물결 소리 켜기";
    });

    controlBar.appendChild(modeGroup);
    controlBar.appendChild(this.audioBtn);

    // 비디오 외부에 완전히 분리된 독립 캡션 슬롯
    this.bannerCaptionEl = document.createElement("div");
    this.bannerCaptionEl.className = "ambient-caption";

    this.bannerSlot.appendChild(mediaStage);
    this.bannerSlot.appendChild(controlBar);
    this.bannerSlot.appendChild(this.bannerCaptionEl);

    // .scroll-sheet-head 바로 아래(#scrollReadingBody 바깥)에 고정하여 장 이동 시에도 <video> 파괴 방지
    const readingBody = sheet.querySelector("#scrollReadingBody");
    const modeRow = sheet.querySelector("#scrollModeRow");
    if (modeRow) {
      sheet.insertBefore(this.bannerSlot, modeRow);
    } else if (readingBody) {
      sheet.insertBefore(this.bannerSlot, readingBody);
    } else {
      sheet.prepend(this.bannerSlot);
    }

    this.io.observe(this.videoEl);
  }

  _bindGlobalListeners() {
    window.addEventListener("hashchange", () => this.refreshFromLocation());
    window.addEventListener("popstate", () => this.refreshFromLocation());

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        this.videoEl?.pause();
        this.audio.setTemporarilyPaused(true);
        this.mountedWidgets.forEach((w) => w.setPaused(true));
      } else {
        this._enforceMediaPlaybackPolicy();
        this.audio.setTemporarilyPaused(false);
        this.mountedWidgets.forEach((w) => w.setPaused(false));
      }
    });

    this.reducedMotionQuery.addEventListener?.("change", () => {
      this._enforceMediaPlaybackPolicy();
    });

    // 호스트의 기존 읽기 탭('수제 이야기' / '원문 두루마리' 또는 외부 다층 읽기 탭) 클릭 감지
    document.addEventListener("click", (e) => {
      const storyTab = e.target.closest("[data-scroll-tab], [data-reading-mode], [data-tab]");
      if (storyTab && !storyTab.dataset.ambientReadingMode) {
        const val = (
          storyTab.dataset.scrollTab ||
          storyTab.dataset.readingMode ||
          storyTab.dataset.tab ||
          storyTab.textContent ||
          ""
        ).trim();
        if (val === "story" || val === "cinema_view" || val.includes("영화로 보기") || val.includes("수제 이야기")) {
          this.kidsModePinned = false;
          this.selectReadingMode("cinema_view", false);
        } else if (val === "verses" || val === "deep_read" || val.includes("깊이 읽기") || val.includes("원문")) {
          this.kidsModePinned = false;
          this.selectReadingMode("deep_read", false);
        } else if (val === "with_kids" || val === "kids" || val.includes("아이와 함께")) {
          this.kidsModePinned = true;
          this.selectReadingMode("with_kids", false);
        }
        requestAnimationFrame(() => this._remountMilestonesIfNeeded());
      }
    });

    // app.js가 비동기 fetch 후 #scrollReadingBody를 다시 그릴 때 거점 위젯이 지워지지 않도록 감시
    const readingBody = document.getElementById("scrollReadingBody");
    if (readingBody) {
      this.domObserver = new MutationObserver(() => {
        if (!this.currentChapterKey) return;
        this._syncReadingModeFromHostDom();
        if (this.milestoneByChapterKey.has(this.currentChapterKey)) {
          if (!readingBody.querySelector(".ambient-milestone-margin")) {
            this._mountMilestoneWidgets(this.milestoneByChapterKey.get(this.currentChapterKey));
          }
        }
      });
      this.domObserver.observe(readingBody, { childList: true });
    }
  }

  _syncReadingModeFromHostDom() {
    if (this.kidsModePinned) return;
    const storyBtn = document.querySelector("#scrollModeRow [data-scroll-tab='story'][aria-pressed='true']");
    const versesBtn = document.querySelector("#scrollModeRow [data-scroll-tab='verses'][aria-pressed='true']");
    if (storyBtn) {
      this._setReadingModeUI("cinema_view");
    } else if (versesBtn || document.querySelector("#scrollReadingBody .scroll-verse-item")) {
      this._setReadingModeUI("deep_read");
    }
  }

  _setReadingModeUI(mode) {
    this.readingMode = mode;
    for (const [id, btn] of this.modeBtnMap.entries()) {
      btn.setAttribute("aria-pressed", String(id === mode));
    }
    const policy = (this.mapData?.reading_mode_policy || {})[mode] || {};
    const opacity = Math.max(0.18, Math.min(0.25, Number(policy.ambient_banner_opacity) || 0.21));
    const sheet = document.querySelector("#scrollStage .scroll-sheet") || document.querySelector(".scroll-sheet");
    sheet?.style.setProperty("--amb-banner-opacity", String(opacity));
  }

  selectReadingMode(mode, bridgeToHostTab = false) {
    this.kidsModePinned = mode === "with_kids";
    this._setReadingModeUI(mode);

    if (bridgeToHostTab) {
      if (mode === "cinema_view") {
        const hostStory = document.querySelector("#scrollModeRow [data-scroll-tab='story']");
        if (hostStory && hostStory.getAttribute("aria-pressed") !== "true") hostStory.click();
      } else if (mode === "deep_read") {
        const hostVerses = document.querySelector("#scrollModeRow [data-scroll-tab='verses']");
        if (hostVerses && hostVerses.getAttribute("aria-pressed") !== "true") hostVerses.click();
      }
    }
    this._remountMilestonesIfNeeded();
  }

  _parseActiveBookChapter() {
    const rawHash = decodeURIComponent((location.hash || "").replace(/^#/, ""));
    if (rawHash.startsWith("book/")) {
      const parts = rawHash.split("/");
      const rawCode = (parts[1] || "").toUpperCase();
      const ch = Math.max(1, parseInt(parts[2] || "1", 10) || 1);
      const normCode = (this.mapData?.book_code_aliases || {})[rawCode] || rawCode;
      return { book: normCode, chapter: ch };
    }

    const params = new URLSearchParams(location.search || "");
    const passage = params.get("passage");
    if (passage) {
      const m = passage.trim().match(/^([1-4]?[A-Za-z]+)[.:](\d{1,3})/);
      if (m) {
        const rawCode = m[1].toUpperCase();
        const normCode = (this.mapData?.book_code_aliases || {})[rawCode] || rawCode;
        return { book: normCode, chapter: Math.max(1, parseInt(m[2], 10) || 1) };
      }
    }
    return null;
  }

  async refreshFromLocation() {
    const parsed = this._parseActiveBookChapter();
    const sheet = document.querySelector("#scrollStage .scroll-sheet") || document.querySelector(".scroll-sheet");

    if (!parsed) {
      // 로비(#home)나 풀스크린 3D 여정(#journey/*)에서는 기존 뷰를 100% 보존하고 보조 레이어를 대기 전환
      this.currentChapterKey = null;
      if (this.bannerSlot) this.bannerSlot.hidden = true;
      if (sheet) sheet.removeAttribute("data-ambient-active");
      this.videoEl?.pause();
      this.audio.setTemporarilyPaused(true);
      this._clearMilestoneWidgets();
      return;
    }

    const chapterKey = `${parsed.book}.${parsed.chapter}`;
    const rule = this.ruleByChapterKey.get(chapterKey);
    if (!rule) {
      // 제2경전(DC) 등 66권 외 문서 진입 시
      this.currentChapterKey = null;
      if (this.bannerSlot) this.bannerSlot.hidden = true;
      if (sheet) sheet.removeAttribute("data-ambient-active");
      this.videoEl?.pause();
      this._clearMilestoneWidgets();
      return;
    }

    const milestone = this.milestoneByChapterKey.get(chapterKey) || null;
    this.currentChapterKey = chapterKey;

    const desiredAmbientId = milestone?.ambient_override_id || rule.ambient_id;
    const desiredFallbackId = milestone?.fallback_pilot_id || rule.fallback_pilot_id;
    const effectiveLoopId = await this._resolvePlayableLoopId(desiredAmbientId, desiredFallbackId);

    // 1) 저채도 WCAG AAA 종이 색온도 적용 ('영화로 보기', '깊이 읽기', '아이와 함께' 모두 작동)
    this._applyPaperPalette(sheet, rule.paper_tone_mode);
    this._syncReadingModeFromHostDom();
    this._setReadingModeUI(this.readingMode);

    // 2) 상단 시대 공기 루프 배너 갱신 (동일 루프 ID 시 <video> 무재로딩 연속 재생!)
    if (this.bannerSlot) {
      this.bannerSlot.hidden = false;
      this._updateLoopBannerMedia(effectiveLoopId);
      this._updateBannerCaption(rule, milestone);
    }

    // 3) 절차적 환경음 권역 동기화 (동일 루프/프리셋 시 무재로딩 연속 유지)
    this.audio.syncRegion(effectiveLoopId, rule.audio_preset);
    this.audio.setTemporarilyPaused(false);

    // 4) 15개 거점 장 하단 여백 전용 위젯 마운트
    if (milestone) {
      this._mountMilestoneWidgets(milestone);
    } else {
      this._clearMilestoneWidgets();
    }
  }

  _applyPaperPalette(sheet, toneMode, customColors = null) {
    if (!sheet) return;
    const pal = (this.mapData?.paper_tone_palettes || {})[toneMode] || this.mapData.paper_tone_palettes.limestone_ivory;
    const bg = customColors?.paper_bg_hex || pal.paper_bg_hex;
    const ink = customColors?.ink_text_hex || pal.ink_text_hex;

    // 순검정(#000000) 사용 원천 차단 가드
    if (bg.toUpperCase() === "#000000" || ink.toUpperCase() === "#000000") return;

    sheet.setAttribute("data-ambient-active", "true");
    sheet.setAttribute("data-paper-tone", toneMode);
    sheet.style.setProperty("--amb-paper-bg", bg);
    sheet.style.setProperty("--amb-ink-text", ink);
    sheet.style.setProperty("--amb-surface-elevated", pal.surface_elevated_hex);
    sheet.style.setProperty("--amb-ink-muted", pal.ink_muted_hex);
    sheet.style.setProperty("--amb-border-subtle", pal.border_subtle_hex);
    sheet.style.setProperty("--amb-accent-ink", pal.accent_ink_hex);
  }

  _updateLoopBannerMedia(effectiveLoopId) {
    if (!this.videoEl || !this.posterImg) return;
    const webmUrl = `${this.baseUrl}/media/${effectiveLoopId}.webm`;
    const webpUrl = `${this.baseUrl}/media/${effectiveLoopId}.webp`;

    // 핵심 가드레일 [3.2]: 직전 장과 재생할 루프 ID가 같으면 <video>.src 재할당 및 .load() 완전 생략!
    if (this.currentLoopId !== effectiveLoopId || this.videoEl.dataset.loopId !== effectiveLoopId) {
      this.currentLoopId = effectiveLoopId;
      this.videoEl.dataset.loopId = effectiveLoopId;
      this.videoEl.poster = webpUrl;
      this.videoEl.src = webmUrl;
      this.posterImg.src = webpUrl;
    }

    this._enforceMediaPlaybackPolicy();
  }

  _enforceMediaPlaybackPolicy() {
    if (!this.videoEl || !this.posterImg) return;
    const reduceMotion = this.reducedMotionQuery.matches;

    // 동시 활성 미디어 최대 1개 제한: 문서 내 다른 <video> 요소가 있으면 모두 일시정지
    document.querySelectorAll("video").forEach((v) => {
      if (v !== this.videoEl && !v.paused) {
        v.pause();
      }
    });

    if (reduceMotion) {
      this.videoEl.pause();
      this.videoEl.hidden = true;
      this.posterImg.hidden = false;
      return;
    }

    this.posterImg.hidden = true;
    this.videoEl.hidden = false;

    const scrollStage = document.getElementById("scrollStage");
    const stageVisible = scrollStage ? !scrollStage.hidden : true;

    if (!document.hidden && stageVisible && this.videoIntersecting && this.currentChapterKey) {
      this.videoEl.play().catch(() => {
        // 자동재생 제한 시 정적 포스터 노출
        this.posterImg.hidden = false;
      });
    } else {
      this.videoEl.pause();
    }
  }

  _updateBannerCaption(rule, milestone) {
    if (!this.bannerCaptionEl) return;
    this.bannerCaptionEl.innerHTML = "";
    const text = milestone?.caption_ko || rule.caption_ko || "";
    this.bannerCaptionEl.textContent = text;
  }

  _clearMilestoneWidgets() {
    for (const w of this.mountedWidgets) {
      if (w.observeTarget) this.io?.unobserve(w.observeTarget);
      w.destroy();
    }
    this.mountedWidgets = [];
    if (this.milestoneContainer) {
      this.milestoneContainer.remove();
      this.milestoneContainer = null;
    }
  }

  _remountMilestonesIfNeeded() {
    if (!this.currentChapterKey) return;
    const ms = this.milestoneByChapterKey.get(this.currentChapterKey);
    if (ms) this._mountMilestoneWidgets(ms);
  }

  _mountMilestoneWidgets(milestone) {
    this._clearMilestoneWidgets();
    const readingBody = document.getElementById("scrollReadingBody");
    if (!readingBody || !milestone) return;

    const container = document.createElement("section");
    container.className = "ambient-milestone-margin";
    container.dataset.milestoneId = milestone.milestone_id;
    container.setAttribute("aria-label", "거점 장 고대 원어·천문 탐색 여백");

    const lexItems = [];
    const skyScenes = [];
    for (const itemId of milestone.widget_item_ids || []) {
      if (this.lexById.has(itemId)) lexItems.push(this.lexById.get(itemId));
      if (this.skySceneById.has(itemId)) skyScenes.push(this.skySceneById.get(itemId));
    }

    // '아이와 함께' 모드에서는 손끝 원어 필사기를 최상단에 우선 배치
    const mountLexFirst = this.readingMode === "with_kids" || milestone.widget_type !== "ancient_sky";

    const mountLex = () => {
      if (!lexItems.length) return;
      const tracer = new WordTracerWidget(lexItems);
      tracer.canvas._ambientWidgetRef = tracer;
      tracer.observeTarget = tracer.canvas;
      this.io?.observe(tracer.canvas);
      container.appendChild(tracer.root);
      this.mountedWidgets.push(tracer);
    };

    const mountSky = () => {
      for (const sc of skyScenes) {
        const sheet = document.querySelector("#scrollStage .scroll-sheet") || document.querySelector(".scroll-sheet");
        const rule = this.ruleByChapterKey.get(this.currentChapterKey);
        const skyWidget = new SundialSkyWidget(sc, this.skyData, {
          onTimeSlotChange: (slotTemp) => {
            if (sheet && rule) {
              this._applyPaperPalette(sheet, rule.paper_tone_mode, slotTemp);
            }
          }
        });
        skyWidget.svg._ambientWidgetRef = skyWidget;
        skyWidget.observeTarget = skyWidget.svg;
        this.io?.observe(skyWidget.svg);
        container.appendChild(skyWidget.root);
        this.mountedWidgets.push(skyWidget);
      }
    };

    if (mountLexFirst) {
      mountLex();
      mountSky();
    } else {
      mountSky();
      mountLex();
    }

    if (this.mountedWidgets.length) {
      readingBody.appendChild(container);
      this.milestoneContainer = container;
    }
  }
}
