/* ============================================================================
   bible-journey / ambient-mods / ambient-audio.js
   ----------------------------------------------------------------------------
   Web Audio 절차적(Procedural) 바람·물결·등잔 환경음 엔진
   - 기본 음소거(muted = true) 엄격 강제
   - 사용자 토글 클릭 시에만 정확히 1.5초(FADE_IN_SEC = 1.5) 페이드인
   - 장 이동 시 동일 오디오 프리셋/루프 ID이면 노드를 재생성하지 않고 연속 유지
   ============================================================================ */

const FADE_IN_SEC = 1.5;
const FADE_OUT_SEC = 0.35;

const PRESET_PROFILES = {
  water_lap_dawn:       { filterType: "bandpass", freq: 420,  q: 1.4, lfoHz: 0.16, lfoDepth: 150, gain: 0.14 },
  river_reed_hush:      { filterType: "bandpass", freq: 520,  q: 1.8, lfoHz: 0.13, lfoDepth: 170, gain: 0.13 },
  delta_water_whisper:  { filterType: "lowpass",  freq: 460,  q: 1.1, lfoHz: 0.14, lfoDepth: 120, gain: 0.13 },
  sea_swell_low:        { filterType: "lowpass",  freq: 290,  q: 1.2, lfoHz: 0.11, lfoDepth: 130, gain: 0.16 },
  dry_grass_breeze:     { filterType: "bandpass", freq: 780,  q: 2.2, lfoHz: 0.19, lfoDepth: 260, gain: 0.11 },
  terrace_barley_breeze:{ filterType: "bandpass", freq: 720,  q: 2.0, lfoHz: 0.17, lfoDepth: 230, gain: 0.11 },
  mountain_cedar_hush:  { filterType: "bandpass", freq: 580,  q: 1.9, lfoHz: 0.12, lfoDepth: 180, gain: 0.12 },
  high_desert_stillness:{ filterType: "lowpass",  freq: 240,  q: 0.9, lfoHz: 0.08, lfoDepth: 75,  gain: 0.11 },
  hearth_wick_whisper:  { filterType: "lowpass",  freq: 340,  q: 0.8, lfoHz: 0.22, lfoDepth: 95,  gain: 0.12 },
  courtyard_stone_echo: { filterType: "bandpass", freq: 480,  q: 1.6, lfoHz: 0.10, lfoDepth: 110, gain: 0.11 }
};

export class ProceduralAmbientAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.noiseBuffer = null;
    this.activeChain = null;
    this.muted = true; // 기본 음소거 강제
    this.suspendedByVisibility = false;
    this.currentSignature = null;
    this.currentPreset = "water_lap_dawn";
  }

  isMuted() {
    return this.muted;
  }

  _ensureGraph() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0001;
      this.masterGain.connect(this.ctx.destination);
      this.noiseBuffer = this._createBrownianPinkBuffer(this.ctx, 6.0);
    }
    return this.ctx;
  }

  _createBrownianPinkBuffer(ctx, durationSec) {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = ctx.createBuffer(2, length, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const out = buffer.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, last = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + white * 0.099046;
        b1 = 0.96300 * b1 + white * 0.2965164;
        b2 = 0.57000 * b2 + white * 1.0526913;
        const pink = (b0 + b1 + b2 + white * 0.1848) * 0.08;
        last = last * 0.82 + pink * 0.18;
        // 루프 경계 클릭 방지를 위한 양끝 미세 크로스페이드 엔벨로프
        const edgeSamples = Math.floor(sampleRate * 0.08);
        let env = 1.0;
        if (i < edgeSamples) env = i / edgeSamples;
        else if (i > length - edgeSamples) env = (length - i) / edgeSamples;
        out[i] = last * env * 1.8;
      }
    }
    return buffer;
  }

  _startOrMorphChain(presetName) {
    const ctx = this._ensureGraph();
    if (!ctx || !this.noiseBuffer) return;
    const prof = PRESET_PROFILES[presetName] || PRESET_PROFILES.water_lap_dawn;
    const now = ctx.currentTime;

    if (!this.activeChain) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = prof.filterType;
      filter.frequency.setValueAtTime(prof.freq, now);
      filter.Q.setValueAtTime(prof.q, now);

      const lfo = ctx.createOscillator();
      lfo.type = "sine";
      lfo.frequency.setValueAtTime(prof.lfoHz, now);

      const lfoGain = ctx.createGain();
      lfoGain.gain.setValueAtTime(prof.lfoDepth, now);

      const trimGain = ctx.createGain();
      trimGain.gain.setValueAtTime(prof.gain, now);

      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      src.connect(filter);
      filter.connect(trimGain);
      trimGain.connect(this.masterGain);

      src.start(now);
      lfo.start(now);

      this.activeChain = { src, filter, lfo, lfoGain, trimGain };
      return;
    }

    // 체인이 이미 살아 있으면 재로딩 없이 파라미터만 부드럽게 보간
    const { filter, lfo, lfoGain, trimGain } = this.activeChain;
    if (filter.type !== prof.filterType) {
      filter.type = prof.filterType;
    }
    filter.frequency.setTargetAtTime(prof.freq, now, 0.6);
    filter.Q.setTargetAtTime(prof.q, now, 0.6);
    lfo.frequency.setTargetAtTime(prof.lfoHz, now, 0.6);
    lfoGain.gain.setTargetAtTime(prof.lfoDepth, now, 0.6);
    trimGain.gain.setTargetAtTime(prof.gain, now, 0.6);
  }

  /**
   * 권역/장 전환 시 호출.
   * 직전 장과 재생 루프 ID(loopId)가 동일하면 오디오 노드를 전혀 재초기화하지 않고 연속 유지합니다.
   */
  syncRegion(loopId, presetName) {
    const nextPreset = presetName || "water_lap_dawn";
    const sig = `${loopId}::${nextPreset}`;
    this.currentPreset = nextPreset;

    if (this.currentSignature === sig && this.activeChain) {
      return; // 동일 권역 연속성 유지 (재로딩 0회)
    }
    this.currentSignature = sig;

    if (!this.muted && this.ctx) {
      this._startOrMorphChain(nextPreset);
    }
  }

  /**
   * 사용자의 명시적 토글 클릭 시에만 호출됩니다.
   * 켤 때는 정확히 1.5초 동안 부드럽게 페이드인합니다.
   */
  async toggleByUserGesture() {
    if (this.muted) {
      const ctx = this._ensureGraph();
      if (!ctx) return false;
      if (ctx.state === "suspended") {
        await ctx.resume().catch(() => {});
      }
      this._startOrMorphChain(this.currentPreset);
      this.muted = false;
      this.suspendedByVisibility = false;

      const now = ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(0.0001, now);
      this.masterGain.gain.linearRampToValueAtTime(1.0, now + FADE_IN_SEC);
      return true;
    } else {
      this.mute();
      return false;
    }
  }

  mute() {
    this.muted = true;
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
    this.masterGain.gain.linearRampToValueAtTime(0.0001, now + FADE_OUT_SEC);
  }

  setTemporarilyPaused(paused) {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    if (paused) {
      this.suspendedByVisibility = true;
      this.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.25);
    } else if (this.suspendedByVisibility) {
      this.suspendedByVisibility = false;
      this.masterGain.gain.setValueAtTime(0.0001, now);
      this.masterGain.gain.linearRampToValueAtTime(1.0, now + FADE_IN_SEC);
    }
  }
}
