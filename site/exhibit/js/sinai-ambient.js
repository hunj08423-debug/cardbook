/**
 * sinai-ambient.js (v3.1, 2026-11-30)
 * 시나이 광야의 밤하늘을 WebGL로 그려요.
 *   1. 별: 예일 밝은 별 목록 5판(BSC5)의 별 9,000여 개를 '점'으로 하나하나 찍어요.
 *      화면 크기와 상관없이 별이 또렷해요. 밝기(등급)와 색(표면 온도)은 목록 값을 따라요.
 *   2. 은하수: NASA SVS #4851 별 지도에서 별을 지우고 부드럽게 만든 그림(sinai_milkyway_diffuse.webp)을
 *      은은하게만 깔아요.
 *   3. 산: 앞에 겹치는 sinai_terrain.webp 는 SRTM 실측 지형으로, 이 파일과 같은 자리·같은 카메라
 *      (라하 평원 북쪽, 남동 150°, 위로 20°, 가로 시야 72°)에서 그린 그림이에요. 카메라 값을 바꾸면
 *      산 그림도 다시 그려야 해요.
 *   4. 첫 장면은 은하수 가운데(궁수자리)가 산 위로 떠오른 하늘이에요. 시나이(북위 28.57°) 하늘 그대로
 *      5분에 한 바퀴씩 천천히 돌아요(실제로는 하루에 한 바퀴).
 *   5. 지평선 쪽 하늘빛과 별 흐려짐은 고도에 따라 계산해요. 산 그림의 먼 능선 빛도 같은 식으로 맞췄어요.
 *   6. WebGL을 못 쓰는 기기에서는 예전 둥근 하늘 그림(sinai_sky_wheel.webp)이 돌아가요.
 */
(function () {
  "use strict";

  /* 시험할 때만 window.AMB_SINAI_OPTS = { lst: 시간 } 으로 첫 하늘을 바꿔 볼 수 있어요 (공개 페이지에서는 쓰지 않아요) */
  var OPT = (typeof window !== "undefined" && window.AMB_SINAI_OPTS) || {};
  var DEFAULT_PERIOD_SEC = 300;
  var SINAI_LAT_DEG = 28.570;  // 라하 평원 북쪽 (제벨 무사 북북서 약 4 km)
  var SINAI_LON_DEG = 33.952;
  var HFOV_DEG = 72.0;         // 가로 시야각 — 산 그림(sinai_terrain.webp)과 같은 값이어야 해요
  var CAM_AZ_DEG = 150.0;      // 바라보는 방향 (북 0°, 동 90°, 남 180°) — 산 그림과 같은 값
  var CAM_PITCH_DEG = 20.0;    // 위로 든 각도 — 산 그림과 같은 값
  var START_LST_HOURS = OPT.lst != null ? OPT.lst : 15.5;    // 첫 장면: 은하수 가운데가 사프사파 봉우리 위로 떠오른 하늘
  var HORIZON_SIN = 0.0;       // 별과 은하수는 참 지평선까지 그리고, 산 그림이 앞을 가려요
  var STAR_URL = "assets/sinai_stars.json";
  var MILKY_URL = "assets/sinai_milkyway_diffuse.webp";

  /* 보는 날짜 밤 10시(UTC 20시) 시나이의 지방 항성시(라디안) */
  function tonightLstRad(now) {
    var d = now || new Date();
    var utcMs = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 20, 0, 0);
    var jd = utcMs / 86400000 + 2440587.5;
    var t = (jd - 2451545.0) / 36525.0;
    var gmst = 280.46061837 + 360.98564736629 * (jd - 2451545.0) + 0.000387933 * t * t - (t * t * t) / 38710000.0;
    var lst = (((gmst + SINAI_LON_DEG) % 360) + 360) % 360;
    return (lst * Math.PI) / 180.0;
  }

  /* 표면 온도(K) → 화면 색. 실제 눈에 보이는 별은 거의 흰빛이라 색을 많이 덜어 내요. */
  function tempToRgb(k) {
    var t = Math.max(1500, Math.min(30000, k)) / 100.0;
    var r, g, b;
    if (t <= 66) {
      r = 255;
      g = 99.4708025861 * Math.log(t) - 161.1195681661;
      b = t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
    } else {
      r = 329.698727446 * Math.pow(t - 60, -0.1332047592);
      g = 288.1221695283 * Math.pow(t - 60, -0.0755148492);
      b = 255;
    }
    var c = [r, g, b].map(function (v) { return Math.max(0, Math.min(255, v)) / 255; });
    var keep = 0.45; // 색 진하기 (0 = 흰색, 1 = 흑체 색 그대로)
    return c.map(function (v) { return 1 - keep + keep * v; });
  }

  var QUAD_VS = [
    "attribute vec2 a_pos;",
    "varying vec2 v_uv;",
    "void main() {",
    "  v_uv = a_pos * 0.5 + 0.5;",
    "  gl_Position = vec4(a_pos, 0.0, 1.0);",
    "}"
  ].join("\n");

  var SKY_FS = [
    "precision highp float;",
    "varying vec2 v_uv;",
    "uniform sampler2D u_milky;",
    "uniform float u_aspect;",
    "uniform float u_lst;",
    "uniform float u_sinLat;",
    "uniform float u_cosLat;",
    "uniform vec3 u_camRight;",
    "uniform vec3 u_camUp;",
    "uniform vec3 u_camFwd;",
    "uniform float u_tanHalfHFOV;",
    "uniform float u_milkyGain;",
    "uniform float u_horizonSin;",
    "const float PI = 3.141592653589793;",
    "const float TWO_PI = 6.283185307179586;",
    "// 밤하늘 바탕빛: 천정은 어둡고 지평선 쪽은 대기광 때문에 밝아요 (산 그림의 먼 능선 빛과 같은 식)",
    "vec3 skyGlow(float sinAlt) {",
    "  float a = degrees(asin(clamp(sinAlt, 0.0, 1.0)));",
    "  return vec3(14.0, 21.0, 34.0) / 255.0 + vec3(32.2, 25.9, 15.3) / 255.0 * exp(-a / 8.0) + vec3(31.8, 37.1, 42.7) / 255.0 * exp(-a / 30.0);",
    "}",
    "vec2 rayToStarmapUV(vec3 w) {",
    "  float sinDec = clamp(w.y * u_sinLat + w.z * u_cosLat, -1.0, 1.0);",
    "  float dec = asin(sinDec);",
    "  float xEq = w.y * u_cosLat - w.z * u_sinLat;",
    "  float yEq = w.x;",
    "  float ra = u_lst + atan(yEq, xEq);",
    "  return vec2(fract(0.5 - ra / TWO_PI), clamp(0.5 - dec / PI, 0.0004, 0.9996));",
    "}",
    "void main() {",
    "  float nx = (v_uv.x - 0.5) * 2.0;",
    "  float ny = (v_uv.y - 0.5) * 2.0;",
    "  float tanHalfVFOV = u_tanHalfHFOV / max(u_aspect, 0.2);",
    "  vec3 c = normalize(vec3(nx * u_tanHalfHFOV, ny * tanHalfVFOV, 1.0));",
    "  vec3 w = normalize(c.x * u_camRight + c.y * u_camUp + c.z * u_camFwd);",
    "  vec3 milky = texture2D(u_milky, rayToStarmapUV(w)).rgb;",
    "  // 별 지도의 바탕 밝기를 빼고, 은하수만 은은하게",
    "  vec3 band = max(milky - vec3(0.080, 0.090, 0.112), vec3(0.0));",
    "  band = pow(band, vec3(1.12)) * u_milkyGain;",
    "  float sinAltEff = (w.y - u_horizonSin) / (1.0 - u_horizonSin);",
    "  float airmass = 1.0 / max(sinAltEff, 0.05);",
    "  vec3 trans = exp(-vec3(0.115, 0.142, 0.178) * (airmass - 1.0));",
    "  float fade = smoothstep(0.0, 0.10, sinAltEff);",
    "  vec3 sky = band * trans * fade;",
    "  vec3 air = skyGlow(w.y);",
    "  vec3 col = 1.0 - (1.0 - air) * (1.0 - clamp(sky, 0.0, 1.0));",
    "  // 어두운 하늘에 계단 무늬(띠)가 생기지 않게 아주 작은 알갱이를 섞어요",
    "  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);",
    "  col += (n - 0.5) / 255.0;",
    "  gl_FragColor = vec4(col, 1.0);",
    "}"
  ].join("\n");

  var STAR_VS = [
    "attribute vec3 a_eq;",      // 적도 좌표 단위 벡터 (x: 적경 0h, y: 적경 6h, z: 천구 북극)
    "attribute float a_mag;",
    "attribute vec3 a_col;",
    "attribute float a_seed;",
    "uniform float u_lst;",
    "uniform float u_sinLat;",
    "uniform float u_cosLat;",
    "uniform vec3 u_camRight;",
    "uniform vec3 u_camUp;",
    "uniform vec3 u_camFwd;",
    "uniform float u_tanHalfHFOV;",
    "uniform float u_aspect;",
    "uniform float u_px;",
    "uniform float u_time;",
    "uniform float u_horizonSin;",
    "uniform float u_starGain;",
    "varying vec3 v_col;",
    "varying float v_int;",
    "varying float v_halo;",
    "void main() {",
    "  float c = cos(u_lst), s = sin(u_lst);",
    "  float xEq = a_eq.x * c + a_eq.y * s;",
    "  float yEq = -a_eq.x * s + a_eq.y * c;",
    "  float sd = a_eq.z;",
    "  vec3 w = vec3(yEq, xEq * u_cosLat + sd * u_sinLat, -xEq * u_sinLat + sd * u_cosLat);",
    "  vec3 cr = vec3(dot(w, u_camRight), dot(w, u_camUp), dot(w, u_camFwd));",
    "  float sinAltEff = (w.y - u_horizonSin) / (1.0 - u_horizonSin);",
    "  if (cr.z <= 0.02 || sinAltEff < -0.02) {",
    "    gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0;",
    "    v_col = vec3(0.0); v_int = 0.0; v_halo = 0.0; return;",
    "  }",
    "  float tanHalfVFOV = u_tanHalfHFOV / max(u_aspect, 0.2);",
    "  vec2 ndc = vec2(cr.x / cr.z / u_tanHalfHFOV, cr.y / cr.z / tanHalfVFOV);",
    "  // 등급 → 밝기: 눈이 느끼는 밝기에 가깝게 지수를 줄여요",
    "  float flux = pow(10.0, -0.4 * (a_mag - 1.0));",
    "  float airmass = 1.0 / max(sinAltEff, 0.05);",
    "  float ext = exp(-0.20 * (airmass - 1.0)) * smoothstep(0.0, 0.05, sinAltEff);",
    "  float low = 1.0 - clamp(sinAltEff * 3.0, 0.0, 1.0);",
    "  float tw = 1.0 + (0.05 + 0.20 * low) * sin(u_time * (1.3 + a_seed * 2.9) + a_seed * 61.0);",
    "  float b = pow(flux, 0.38) * ext * tw * u_starGain;",
    "  v_int = clamp(b, 0.0, 1.0);",
    "  v_halo = clamp(b - 1.0, 0.0, 2.5);",
    "  v_col = a_col;",
    "  gl_PointSize = clamp(2.6 + 1.8 * sqrt(max(b, 0.0)) + 3.0 * v_halo, 2.6, 12.0) * u_px;",
    "  gl_Position = vec4(ndc, 0.0, 1.0);",
    "}"
  ].join("\n");

  var STAR_FS = [
    "precision mediump float;",
    "varying vec3 v_col;",
    "varying float v_int;",
    "varying float v_halo;",
    "void main() {",
    "  vec2 p = gl_PointCoord * 2.0 - 1.0;",
    "  float r2 = dot(p, p);",
    "  if (r2 > 1.0) discard;",
    "  float core = exp(-r2 * 3.6);",
    "  float halo = exp(-r2 * 2.6) * 0.22 * v_halo;",
    "  float a = core * v_int + halo;",
    "  gl_FragColor = vec4(v_col * a, 1.0);",
    "}"
  ].join("\n");

  function compileShader(gl, type, source) {
    var shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      var info = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error("GLSL compile error: " + info);
    }
    return shader;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    var prog = gl.createProgram();
    gl.attachShader(prog, compileShader(gl, gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(prog, compileShader(gl, gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      var info = gl.getProgramInfoLog(prog);
      gl.deleteProgram(prog);
      throw new Error("WebGL program link error: " + info);
    }
    return prog;
  }

  function loadImagePromise(src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.decoding = "async";
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error("Failed to load texture: " + src)); };
      img.src = src;
    });
  }

  function loadStars(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error("star list " + r.status);
      return r.json();
    });
  }

  function createWebGLSkyRenderer(canvas, widgetEl) {
    var opts = { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" };
    var gl = canvas.getContext("webgl", opts) || canvas.getContext("experimental-webgl", opts);
    if (!gl) return null;

    var skyProg = createProgram(gl, QUAD_VS, SKY_FS);
    var starProg = createProgram(gl, STAR_VS, STAR_FS);

    var quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    function U(prog, names) {
      var o = {};
      names.forEach(function (n) { o[n] = gl.getUniformLocation(prog, "u_" + n); });
      return o;
    }
    var common = ["aspect", "lst", "sinLat", "cosLat", "camRight", "camUp", "camFwd", "tanHalfHFOV", "horizonSin"];
    var skyU = U(skyProg, common.concat(["milky", "milkyGain"]));
    var starU = U(starProg, common.concat(["px", "time", "starGain"]));
    var skyA = { pos: gl.getAttribLocation(skyProg, "a_pos") };
    var starA = {
      eq: gl.getAttribLocation(starProg, "a_eq"),
      mag: gl.getAttribLocation(starProg, "a_mag"),
      col: gl.getAttribLocation(starProg, "a_col"),
      seed: gl.getAttribLocation(starProg, "a_seed")
    };

    var latRad = (SINAI_LAT_DEG * Math.PI) / 180.0;
    var azRad = (CAM_AZ_DEG * Math.PI) / 180.0;
    var pitchRad = (CAM_PITCH_DEG * Math.PI) / 180.0;
    var sinAz = Math.sin(azRad), cosAz = Math.cos(azRad);
    var sinP = Math.sin(pitchRad), cosP = Math.cos(pitchRad);
    var cam = {
      right: [cosAz, 0.0, -sinAz],
      up: [-sinAz * sinP, cosP, -cosAz * sinP],
      fwd: [sinAz * cosP, sinP, cosAz * cosP]
    };
    var tanHalfHFOV = Math.tan(((HFOV_DEG * Math.PI) / 180.0) * 0.5);

    function setCommon(u) {
      gl.uniform1f(u.sinLat, Math.sin(latRad));
      gl.uniform1f(u.cosLat, Math.cos(latRad));
      gl.uniform3fv(u.camRight, cam.right);
      gl.uniform3fv(u.camUp, cam.up);
      gl.uniform3fv(u.camFwd, cam.fwd);
      gl.uniform1f(u.tanHalfHFOV, tanHalfHFOV);
      gl.uniform1f(u.horizonSin, HORIZON_SIN);
    }
    gl.useProgram(skyProg);
    setCommon(skyU);
    gl.uniform1i(skyU.milky, 0);
    gl.uniform1f(skyU.milkyGain, 0.72);
    gl.useProgram(starProg);
    setCommon(starU);
    gl.uniform1f(starU.starGain, 1.6);

    var milkyTex = null, starBuf = null, starCount = 0;
    var ready = false;
    var currentAspect = 1376.0 / 768.0;
    var lst0 = (START_LST_HOURS / 24.0) * Math.PI * 2.0;
    var t0 = performance.now();

    function resizeCanvas() {
      var rect = canvas.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;
      var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      var maxDim = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) || 4096;
      var w = Math.min(maxDim, Math.max(2, Math.round(rect.width * dpr)));
      var h = Math.min(maxDim, Math.max(2, Math.round(rect.height * dpr)));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      currentAspect = rect.width / rect.height;
      gl.viewport(0, 0, canvas.width, canvas.height);
    }

    function uploadTexture(unit, img, repeatS) {
      var tex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeatS ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      return tex;
    }

    function uploadStars(data) {
      var rows = data.d;
      var n = rows.length;
      var arr = new Float32Array(n * 8);
      for (var i = 0; i < n; i++) {
        var ra = rows[i][0], dec = rows[i][1], mag = rows[i][2], k = rows[i][3] * 100;
        var cd = Math.cos(dec);
        var rgb = tempToRgb(k || 5800);
        var o = i * 8;
        arr[o] = cd * Math.cos(ra);
        arr[o + 1] = cd * Math.sin(ra);
        arr[o + 2] = Math.sin(dec);
        arr[o + 3] = mag;
        arr[o + 4] = rgb[0];
        arr[o + 5] = rgb[1];
        arr[o + 6] = rgb[2];
        arr[o + 7] = ((i * 2654435761) % 1000) / 1000; // 반짝임 박자를 별마다 다르게
      }
      starBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, starBuf);
      gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
      starCount = n;
    }

    var onReadyCallback = null;
    Promise.all([loadImagePromise(MILKY_URL), loadStars(STAR_URL)])
      .then(function (res) {
        var mw = res[0];
        var pot = (mw.naturalWidth & (mw.naturalWidth - 1)) === 0 && (mw.naturalHeight & (mw.naturalHeight - 1)) === 0;
        milkyTex = uploadTexture(0, mw, pot);
        uploadStars(res[1]);
        resizeCanvas();
        ready = true;
        widgetEl.classList.add("webgl-ready");
        if (typeof onReadyCallback === "function") onReadyCallback();
      })
      .catch(function () {
        widgetEl.classList.remove("webgl-ready");
        widgetEl.classList.add("webgl-fallback");
      });

    function renderAtPhase(phaseRad) {
      if (!ready) return;
      var lst = lst0 + phaseRad;
      var px = Math.max(1.0, canvas.width / 1700.0);
      var time = (performance.now() - t0) * 0.001;

      // 1) 은하수와 지평선 빛
      gl.disable(gl.BLEND);
      gl.useProgram(skyProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.enableVertexAttribArray(skyA.pos);
      gl.vertexAttribPointer(skyA.pos, 2, gl.FLOAT, false, 0, 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, milkyTex);
      gl.uniform1f(skyU.aspect, currentAspect);
      gl.uniform1f(skyU.lst, lst);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disableVertexAttribArray(skyA.pos);

      // 2) 별 (빛을 더해 그려요)
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(starProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, starBuf);
      var stride = 8 * 4;
      gl.enableVertexAttribArray(starA.eq);
      gl.vertexAttribPointer(starA.eq, 3, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(starA.mag);
      gl.vertexAttribPointer(starA.mag, 1, gl.FLOAT, false, stride, 12);
      gl.enableVertexAttribArray(starA.col);
      gl.vertexAttribPointer(starA.col, 3, gl.FLOAT, false, stride, 16);
      gl.enableVertexAttribArray(starA.seed);
      gl.vertexAttribPointer(starA.seed, 1, gl.FLOAT, false, stride, 28);
      gl.uniform1f(starU.aspect, currentAspect);
      gl.uniform1f(starU.lst, lst);
      gl.uniform1f(starU.px, px);
      gl.uniform1f(starU.time, time);
      gl.drawArrays(gl.POINTS, 0, starCount);
      gl.disableVertexAttribArray(starA.eq);
      gl.disableVertexAttribArray(starA.mag);
      gl.disableVertexAttribArray(starA.col);
      gl.disableVertexAttribArray(starA.seed);
    }

    return {
      isReady: function () { return ready; },
      onReady: function (cb) { onReadyCallback = cb; },
      resize: resizeCanvas,
      render: renderAtPhase
    };
  }

  function initSinaiModule(widgetEl) {
    if (!widgetEl) return null;

    var canvas = widgetEl.querySelector(".amb-sinai-webgl-canvas");
    var wheelEl = widgetEl.querySelector(".amb-sinai-sky-wheel");
    var reducedMotionQuery = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };

    var state = {
      periodSec: DEFAULT_PERIOD_SEC,
      userPaused: false,
      inViewport: true,
      pageVisible: !document.hidden,
      phaseRad: 0.0,
      lastTimeMs: null,
      rafId: 0
    };

    var renderer = null;
    try {
      if (canvas) renderer = createWebGLSkyRenderer(canvas, widgetEl);
    } catch (_err) {
      renderer = null;
    }
    if (!renderer) widgetEl.classList.add("webgl-fallback");

    function rotating() {
      return !state.userPaused && !reducedMotionQuery.matches;
    }
    function active() {
      return state.inViewport && state.pageVisible;
    }

    function tick(nowMs) {
      state.rafId = 0;
      if (!active()) { state.lastTimeMs = null; return; }
      if (rotating() && state.lastTimeMs !== null) {
        var dt = Math.min(0.25, Math.max(0.0, (nowMs - state.lastTimeMs) * 0.001));
        state.phaseRad = (state.phaseRad + ((Math.PI * 2.0) / state.periodSec) * dt) % (Math.PI * 2.0);
      }
      state.lastTimeMs = nowMs;
      if (renderer && renderer.isReady()) renderer.render(state.phaseRad);
      // 별이 멈춰 있어도(움직임 줄이기 설정) 반짝임은 이어지게 계속 그려요
      state.rafId = window.requestAnimationFrame(tick);
    }

    function syncPlayback() {
      widgetEl.classList.toggle("is-paused", !rotating());
      if (renderer) {
        if (active() && !state.rafId) {
          state.lastTimeMs = null;
          state.rafId = window.requestAnimationFrame(tick);
        } else if (!active() && state.rafId) {
          window.cancelAnimationFrame(state.rafId);
          state.rafId = 0;
          state.lastTimeMs = null;
        }
      } else if (wheelEl && typeof wheelEl.getAnimations === "function") {
        var anims = wheelEl.getAnimations();
        if (anims && anims.length) {
          if (rotating() && active()) anims[0].play(); else anims[0].pause();
        }
      }
    }

    if (renderer) {
      renderer.onReady(function () {
        renderer.render(state.phaseRad);
        syncPlayback();
      });
      var onResize = function () {
        renderer.resize();
        if (renderer.isReady()) renderer.render(state.phaseRad);
      };
      if ("ResizeObserver" in window) new ResizeObserver(onResize).observe(canvas);
      else window.addEventListener("resize", onResize);
    }

    var onMotionChange = function () { syncPlayback(); };
    if (typeof reducedMotionQuery.addEventListener === "function") reducedMotionQuery.addEventListener("change", onMotionChange);
    else if (typeof reducedMotionQuery.addListener === "function") reducedMotionQuery.addListener(onMotionChange);

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.target === widgetEl) {
            state.inViewport = e.isIntersecting && e.intersectionRatio > 0.01;
            syncPlayback();
          }
        });
      }, { threshold: [0, 0.02, 0.1] }).observe(widgetEl);
    }
    document.addEventListener("visibilitychange", function () {
      state.pageVisible = !document.hidden;
      syncPlayback();
    });

    syncPlayback();

    return {
      pause: function () { state.userPaused = true; syncPlayback(); },
      resume: function () { state.userPaused = false; syncPlayback(); },
      setPeriod: function (sec) { if (sec > 0) state.periodSec = sec; },
      setPhase: function (rad) { state.phaseRad = rad; if (renderer && renderer.isReady()) renderer.render(rad); }
    };
  }

  function boot() {
    var widget = document.querySelector('[data-amb-module="amb_sinai_night_sky"]');
    if (widget) window.ambSinaiInstance = initSinaiModule(widget);
  }

  window.AmbSinaiNightSky = { init: initSinaiModule, tonightLstRad: tonightLstRad };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
