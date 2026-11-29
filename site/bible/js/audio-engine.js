/* ============================================================================
   별과 모닥불 사이 · 실물 어쿠스틱 Web Audio 공간 음향 엔진 (audio-engine.js)
   ----------------------------------------------------------------------------
   - OscillatorNode 전자 합성음 0% (완전 배제)
   - 100% 실제 현장 녹음 음원(장작·숯불, 바람과 나뭇잎, 호숫가 물결, 밤 귀뚜라미,
     물 따르는 소리, 실제 하프·류트 현악기 녹음) + BiquadFilter 공간 저역통과 필터 +
     ConvolverNode 자연 협곡 잔향(Impulse Response)으로 입체 청각 공간 구현
   ============================================================================ */

const PENTATONIC_RATIOS = [0.75, 0.84375, 1.0, 1.125, 1.25, 1.5, 1.6875, 2.0];

export class AcousticAudioEngine {
  constructor() {
    this.ctx = null;
    this.manifest = null;
    this.buffers = new Map();
    this.loadingPromises = new Map();
    this.enabled = false;
    this.currentPreset = "lobby";
    this.masterGain = null;
    this.reverbNode = null;
    this.reverbGain = null;

    // 환경음 루프 채널 상태
    this.loops = new Map(); // key -> { source, gain, filter, targetGain }
    this.shadeFactor = 0; // 0 = 뜨거운 뙤약볕 거친 바람, 1 = 서늘한 상수리나무 그늘 잎사귀 소리
    this.fireBoost = 0;   // 0 = 잔불, 1 = 숨결로 지핀 활활 타는 숯불
  }

  async loadManifest(manifestData) {
    this.manifest = (manifestData && manifestData.audio) || {};
  }

  _ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.88;
      this.masterGain.connect(this.ctx.destination);

      // 광야 바위 협곡과 석조 공간의 자연스러운 잔향 임펄스(ConvolverNode)
      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this._buildCanyonImpulse(2.8, 2.4);
      this.reverbGain = this.ctx.createGain();
      this.reverbGain.gain.value = 0.42;
      this.reverbNode.connect(this.reverbGain);
      this.reverbGain.connect(this.masterGain);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _buildCanyonImpulse(durationSec, decay) {
    const rate = this.ctx.sampleRate;
    const length = Math.floor(rate * durationSec);
    const impulse = this.ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let prev = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, decay);
        const raw = (Math.random() * 2 - 1) * env;
        // 고주파 거친 반사를 부드럽게 깎아 따뜻한 석회암 동굴·광야 잔향 형성
        prev = prev * 0.62 + raw * 0.38;
        data[i] = prev * 0.55;
      }
    }
    return impulse;
  }

  async _getBuffer(slug) {
    if (this.buffers.has(slug)) return this.buffers.get(slug);
    if (this.loadingPromises.has(slug)) return this.loadingPromises.get(slug);

    const meta = this.manifest && this.manifest[slug];
    if (!meta || !meta.file || !this.ctx) return null;

    const p = fetch(meta.file)
      .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(meta.file))))
      .then((arr) => this.ctx.decodeAudioData(arr))
      .then((buf) => {
        this.buffers.set(slug, buf);
        this.loadingPromises.delete(slug);
        return buf;
      })
      .catch(() => {
        this.loadingPromises.delete(slug);
        return null;
      });

    this.loadingPromises.set(slug, p);
    return p;
  }

  async toggle() {
    if (this.enabled) {
      this.disable();
      return false;
    }
    await this.enable();
    return true;
  }

  async enable() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    this.enabled = true;
    await this.setScenePreset(this.currentPreset);
  }

  disable() {
    this.enabled = false;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const [, entry] of this.loops) {
      try {
        entry.gain.gain.cancelScheduledValues(now);
        entry.gain.gain.setTargetAtTime(0.0001, now, 0.25);
      } catch (_) {}
    }
  }

  async _setLoop(slug, targetGain, filterFreq = 4500, filterType = "lowpass") {
    if (!this.ctx) return;
    let entry = this.loops.get(slug);

    if (!entry && targetGain > 0.001) {
      const buf = await this._getBuffer(slug);
      if (!buf || !this.ctx) return;

      const source = this.ctx.createBufferSource();
      source.buffer = buf;
      source.loop = true;
      // 긴 파일에서 자연스러운 시작 지점 오프셋
      if (buf.duration > 6) {
        source.loopStart = 0.4;
        source.loopEnd = Math.max(2.0, buf.duration - 0.4);
      }

      const filter = this.ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.value = filterFreq;
      filter.Q.value = 0.7;

      const gain = this.ctx.createGain();
      gain.gain.value = 0.0001;

      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      source.start(0);

      entry = { source, filter, gain, targetGain };
      this.loops.set(slug, entry);
    }

    if (entry) {
      entry.targetGain = targetGain;
      const now = this.ctx.currentTime;
      const actualGain = this.enabled ? targetGain : 0.0001;
      entry.gain.gain.cancelScheduledValues(now);
      entry.gain.gain.setTargetAtTime(Math.max(0.0001, actualGain), now, 0.65);
      entry.filter.frequency.cancelScheduledValues(now);
      entry.filter.frequency.setTargetAtTime(filterFreq, now, 0.65);
    }
  }

  /**
   * 장면별 입체 환경음 믹스 전환
   * - lobby / luke-1-2 : 타닥거리는 장작불 + 밤 귀뚜라미 + 부드러운 밤바람
   * - gen-18 (마므레)  : 거친 광야 열풍 -> 나무 그늘 진입 시 BiquadFilter로 서늘한 잎사귀 바람 전환
   * - ruth-1-2 (보리밭): 저녁 들판 바람과 보리 이삭 스치는 소리 + 풀벌레
   * - night-sky (별밤) : 깊은 광야 정적 속 밤바람 + 귀뚜라미 + 잔불
   * - john-21 (갈릴리) : 새벽 호숫가 자갈 물결 + 숯불 타닥거림
   * - epistle / scroll : 고요한 밤 호롱불 타닥임과 창밖 바람결
   */
  async setScenePreset(preset) {
    this.currentPreset = preset || "lobby";
    if (!this.enabled || !this.ctx) return;

    const mixes = {
      "lobby":        { fire_crackle: [0.34, 3400], desert_wind: [0.22, 1100], night_crickets: [0.20, 4200], lake_waves: [0, 1200] },
      "gen-18":       { fire_crackle: [0.06, 2000], desert_wind: [0.38, 2800], night_crickets: [0.04, 3000], lake_waves: [0, 1000] },
      "ruth-1-2":     { fire_crackle: [0.00, 1800], desert_wind: [0.34, 1900], night_crickets: [0.16, 3800], lake_waves: [0, 1000] },
      "night-sky":    { fire_crackle: [0.14, 2400], desert_wind: [0.20, 950],  night_crickets: [0.26, 4400], lake_waves: [0, 1000] },
      "luke-1-2":     { fire_crackle: [0.36, 3200], desert_wind: [0.24, 1050], night_crickets: [0.18, 3600], lake_waves: [0, 1000] },
      "john-21":      { fire_crackle: [0.18, 2600], desert_wind: [0.10, 900],  night_crickets: [0.00, 2000], lake_waves: [0.40, 2400] },
      "epistle":      { fire_crackle: [0.22, 2200], desert_wind: [0.26, 780],  night_crickets: [0.08, 2800], lake_waves: [0.12, 950] },
      "poetry":       { fire_crackle: [0.16, 2500], desert_wind: [0.18, 920],  night_crickets: [0.24, 4200], lake_waves: [0, 1000] },
      "journey":      { fire_crackle: [0.18, 2600], desert_wind: [0.28, 1500], night_crickets: [0.10, 3200], lake_waves: [0, 1000] }
    };

    const m = mixes[preset] || mixes.lobby;
    await Promise.all(
      Object.entries(m).map(([slug, [g, freq]]) => this._setLoop(slug, g, freq))
    );
  }

  /**
   * 마므레(창 18장) 카메라 전진 시:
   * 36°C 석회암 뙤약볕 거친 열풍(2800Hz) -> 상수리나무 그늘 아래 서늘한 잎사귀 바람(560Hz) 실시간 필터링
   */
  setMamreShadeProgress(t) {
    this.shadeFactor = Math.max(0, Math.min(1, t));
    if (!this.enabled || !this.ctx) return;
    const wind = this.loops.get("desert_wind");
    if (wind) {
      const now = this.ctx.currentTime;
      const cutoff = 2850 - this.shadeFactor * 2260; // 2850Hz -> 590Hz
      const gain = 0.38 - this.shadeFactor * 0.12;
      wind.filter.frequency.setTargetAtTime(cutoff, now, 0.2);
      wind.gain.gain.setTargetAtTime(gain, now, 0.2);
    }
  }

  /**
   * 새벽 갈릴리(요 21장) 숯불 숨결 불 지피기 반응:
   * 숯불 타닥거리는 실제 사운드 밀도와 밝기를 실시간 증폭
   */
  setCharcoalWarmth(warmth) {
    this.fireBoost = Math.max(0, Math.min(1, warmth));
    if (!this.enabled || !this.ctx) return;
    const fire = this.loops.get("fire_crackle");
    if (fire) {
      const now = this.ctx.currentTime;
      fire.gain.gain.setTargetAtTime(0.14 + this.fireBoost * 0.36, now, 0.18);
      fire.filter.frequency.setTargetAtTime(1800 + this.fireBoost * 2800, now, 0.18);
    }
  }

  /**
   * 보리밭(룻 1~2장) 손끝 바람 쓸기 반응: 바람 필터 개방으로 이삭 스치는 소리 연출
   */
  triggerWindGust(intensity = 0.7) {
    if (!this.enabled || !this.ctx) return;
    const wind = this.loops.get("desert_wind");
    if (!wind) return;
    const now = this.ctx.currentTime;
    const boostFreq = 1900 + Math.min(1, intensity) * 2200;
    wind.filter.frequency.cancelScheduledValues(now);
    wind.filter.frequency.setTargetAtTime(boostFreq, now, 0.08);
    wind.filter.frequency.setTargetAtTime(1650, now + 0.35, 0.55);
  }

  /**
   * 옹기 물병에서 찬 우물물 따르는 실제 녹음 원샷 재생 (사용자 터치 시 자동 활성화)
   */
  async playWaterPour() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const buf = await this._getBuffer("water_pour");
    if (!buf) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    const playDur = Math.min(buf.duration, 3.4);
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.52, now + 0.12);
    gain.gain.setValueAtTime(0.48, now + Math.max(0.2, playDur - 0.7));
    gain.gain.exponentialRampToValueAtTime(0.001, now + playDur);

    src.connect(gain);
    gain.connect(this.masterGain);
    gain.connect(this.reverbNode);
    src.start(now, 0, playDur + 0.05);
  }

  /**
   * 별자리 성좌 연결 / 봉인 해제 시 실제 어쿠스틱 하프·류트 녹음 배음 재생 (Convolver 공간 잔향 포함)
   */
  async playAcousticString(noteIndex = 0, useLute = false) {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const slug = useLute ? "lute_chord" : "harp_pluck";
    let buf = await this._getBuffer(slug);
    if (!buf) buf = await this._getBuffer("harp_pluck");
    if (!buf) return;

    const ratio = PENTATONIC_RATIOS[Math.abs(noteIndex) % PENTATONIC_RATIOS.length];
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = ratio;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 3800;

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    const maxDur = Math.min(buf.duration / ratio, 4.2);
    gain.gain.setValueAtTime(0.005, now);
    gain.gain.linearRampToValueAtTime(0.46, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + maxDur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    gain.connect(this.reverbNode);
    src.start(now, 0, Math.min(buf.duration, maxDur * ratio + 0.1));
  }
}
