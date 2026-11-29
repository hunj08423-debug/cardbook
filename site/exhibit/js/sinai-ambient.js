/**
 * sinai-ambient.js (v2 — 4K WebGL 3D Celestial Sphere Renderer)
 * Replaces flat 2D CSS image rotation with real-time 3D spherical astrophotographic projection:
 *   1. Full `devicePixelRatio` (4K Retina ready) WebGL fragment shader computing per-pixel 3D view rays
 *      at `HFOV = 72°`, rotated around Mount Sinai's tilted Celestial Pole (`φ = 28.54° N`) by Hour Angle `HA(t)`,
 *      sampling NASA SVS #4851 `nasa_starmap_equirect.webp` (`8192x4096` POT texture with `4096x2048` fallback).
 *   2. Initial `t = 0` alignment (`AZ = 196°`, `LST0 = 20.35h`, `PITCH = 22.5°`) places the Sagittarius-Scutum-Cygnus
 *      Milky Way arch sweeping diagonally from top-left down into the central Sinai saddle & acacia canopy.
 *   3. Subpixel 4K high-frequency star-core sharpening + physical Beer-Lambert horizon atmospheric extinction
 *      (`airmass = 1.0 / max(sin(alt), 0.05)`) dissolving smoothly into `sinai_airglow_base.webp`.
 *   4. Automatic fallback to stereographic 2D NASA disc ONLY if WebGL is unavailable.
 *   5. Preserves 48x48px UI controls (`300s` / `120s` / `15s` / `Pause`, `Artwork` <-> `Catalog 0.28`),
 *      `prefers-reduced-motion`, `IntersectionObserver`, and zero SVG internal text nodes.
 */
(function () {
  "use strict";

  var DEFAULT_PERIOD_SEC = 300;
  var SINAI_LAT_DEG = 28.54; // Mount Sinai / Jebel Musa latitude (28.54° N)
  var HFOV_DEG = 72.0;       // Wide-angle astrophotography horizontal FOV matching sinai_original.jpg
  var CAM_AZ_DEG = 176.0;    // Facing SSE-South so Galactic Core sits in central saddle & Milky Way arches to top-left
  var CAM_PITCH_DEG = 24.0;  // Upward camera tilt placing horizon ridge near y ~ 0.70H
  var INITIAL_LST_RAD = (17.50 / 24.0) * Math.PI * 2.0; // Initial Local Sidereal Time at t = 0

  var VERTEX_SHADER_SRC = [
    "attribute vec2 a_pos;",
    "varying vec2 v_uv;",
    "void main() {",
    "  v_uv = a_pos * 0.5 + 0.5;",
    "  gl_Position = vec4(a_pos, 0.0, 1.0);",
    "}"
  ].join("\n");

  var FRAGMENT_SHADER_SRC = [
    "precision highp float;",
    "varying vec2 v_uv;",
    "uniform sampler2D u_starmap;",
    "uniform sampler2D u_airglow;",
    "uniform vec2 u_texel;",
    "uniform float u_aspect;",
    "uniform float u_ha;",
    "uniform float u_sinLat;",
    "uniform float u_cosLat;",
    "uniform vec3 u_camRight;",
    "uniform vec3 u_camUp;",
    "uniform vec3 u_camFwd;",
    "uniform float u_tanHalfHFOV;",
    "",
    "const float PI = 3.141592653589793;",
    "const float TWO_PI = 6.283185307179586;",
    "",
    "vec2 rayToStarmapUV(vec3 worldDir, float lst) {",
    "  // Transform Sinai Horizon (East, Up, North) -> Equatorial (MeridianEq, EastEq, NCP)",
    "  float sinDec = clamp(worldDir.y * u_sinLat + worldDir.z * u_cosLat, -1.0, 1.0);",
    "  float dec = asin(sinDec);",
    "  float xEq = worldDir.y * u_cosLat - worldDir.z * u_sinLat;",
    "  float yEq = worldDir.x;",
    "  float ra = lst + atan(yEq, xEq);",
    "  // NASA SVS #4851 convention: centered at 0h RA (u = 0.5), RA increases to the left",
    "  float u = fract(0.5 - ra / TWO_PI);",
    "  float v = clamp(0.5 - dec / PI, 0.0004, 0.9996);",
    "  return vec2(u, v);",
    "}",
    "",
    "void main() {",
    "  // Screen coordinates nx, ny in [-1, 1]; v_uv.y = 0 bottom, 1 top",
    "  float nx = (v_uv.x - 0.5) * 2.0;",
    "  float ny = (v_uv.y - 0.5) * 2.0;",
    "  float tanHalfVFOV = u_tanHalfHFOV / max(u_aspect, 0.2);",
    "",
    "  vec3 camRay = normalize(vec3(nx * u_tanHalfHFOV, ny * tanHalfVFOV, 1.0));",
    "  vec3 worldDir = normalize(",
    "    camRay.x * u_camRight + camRay.y * u_camUp + camRay.z * u_camFwd",
    "  );",
    "",
    "  vec2 uvStar = rayToStarmapUV(worldDir, u_ha);",
    "  vec3 starCenter = texture2D(u_starmap, uvStar).rgb;",
    "",
    "  // 4K subpixel bright-star pinpoint sharpening (unsharp high-pass on bright stellar cores)",
    "  // Handle seam-safe horizontal offset via fract() and clamped vertical offset",
    "  vec3 sE = texture2D(u_starmap, vec2(fract(uvStar.x + u_texel.x), uvStar.y)).rgb;",
    "  vec3 sW = texture2D(u_starmap, vec2(fract(uvStar.x - u_texel.x), uvStar.y)).rgb;",
    "  vec3 sN = texture2D(u_starmap, vec2(uvStar.x, clamp(uvStar.y - u_texel.y, 0.0004, 0.9996))).rgb;",
    "  vec3 sS = texture2D(u_starmap, vec2(uvStar.x, clamp(uvStar.y + u_texel.y, 0.0004, 0.9996))).rgb;",
    "  vec3 localAvg = 0.25 * (sE + sW + sN + sS);",
    "  vec3 highFreq = max(starCenter - localAvg, vec3(0.0));",
    "  float starLum = dot(starCenter, vec3(0.299, 0.587, 0.114));",
    "  float brightCore = smoothstep(0.20, 0.82, starLum);",
    "  vec3 crispCelestial = starCenter + highFreq * (0.95 + 1.15 * brightCore) + starCenter * (0.28 * brightCore * brightCore);",
    "",
    "  // Sample stationary Sinai desert atmospheric airglow (top of image is t = 0)",
    "  vec2 uvAir = vec2(v_uv.x, 1.0 - v_uv.y);",
    "  vec3 airglow = texture2D(u_airglow, uvAir).rgb;",
    "",
    "  // Physical horizon atmospheric extinction: airmass = 1.0 / max(sin(alt_eff), 0.05)",
    "  // Offset by distant mountain horizon elevation (~0.105 rad ~ 6 deg) so airmass rises",
    "  // steeply right above the central ridge (y ~ 0.70H) and left granite peaks",
    "  float sinAltEff = (worldDir.y - 0.105) / 0.895;",
    "  float airmass = 1.0 / max(sinAltEff, 0.05);",
    "  // Wavelength-dependent Rayleigh + aerosol extinction (blue attenuates faster near horizon)",
    "  vec3 extCoeff = vec3(0.115, 0.142, 0.178);",
    "  vec3 transmittance = exp(-extCoeff * (airmass - 1.0));",
    "  // Extra smooth horizon fade where sinAltEff approaches <= 0.05 so zero stars pop at ridge",
    "  float horizonSoft = smoothstep(0.015, 0.16, sinAltEff);",
    "  vec3 attenuatedSky = crispCelestial * transmittance * horizonSoft;",
    "",
    "  // Subtract cosmic floor before screen-fusing with stationary Sinai desert airglow",
    "  vec3 skySignal = max(attenuatedSky - vec3(0.012, 0.022, 0.038), vec3(0.0)) * 1.08;",
    "  vec3 finalColor = 1.0 - (1.0 - airglow) * (1.0 - clamp(skySignal, 0.0, 1.0));",
    "",
    "  gl_FragColor = vec4(clamp(finalColor, 0.0, 1.0), 1.0);",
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
    var vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    var fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    var prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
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
      img.crossOrigin = "anonymous";
      img.decoding = "async";
      img.onload = function () {
        resolve(img);
      };
      img.onerror = function () {
        reject(new Error("Failed to load texture: " + src));
      };
      img.src = src;
    });
  }

  function createWebGLSkyRenderer(canvas, widgetEl) {
    var gl =
      canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" }) ||
      canvas.getContext("experimental-webgl", { alpha: false, antialias: false, depth: false, stencil: false });

    if (!gl) {
      return null;
    }

    var prog = createProgram(gl, VERTEX_SHADER_SRC, FRAGMENT_SHADER_SRC);
    gl.useProgram(prog);

    // Fullscreen triangle-strip quad [-1, 1]^2
    var quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW
    );

    var aPosLoc = gl.getAttribLocation(prog, "a_pos");
    gl.enableVertexAttribArray(aPosLoc);
    gl.vertexAttribPointer(aPosLoc, 2, gl.FLOAT, false, 0, 0);

    var locs = {
      starmap: gl.getUniformLocation(prog, "u_starmap"),
      airglow: gl.getUniformLocation(prog, "u_airglow"),
      texel: gl.getUniformLocation(prog, "u_texel"),
      aspect: gl.getUniformLocation(prog, "u_aspect"),
      ha: gl.getUniformLocation(prog, "u_ha"),
      sinLat: gl.getUniformLocation(prog, "u_sinLat"),
      cosLat: gl.getUniformLocation(prog, "u_cosLat"),
      camRight: gl.getUniformLocation(prog, "u_camRight"),
      camUp: gl.getUniformLocation(prog, "u_camUp"),
      camFwd: gl.getUniformLocation(prog, "u_camFwd"),
      tanHalfHFOV: gl.getUniformLocation(prog, "u_tanHalfHFOV")
    };

    // Precompute static Sinai camera & astronomical uniforms
    var latRad = (SINAI_LAT_DEG * Math.PI) / 180.0;
    var azRad = (CAM_AZ_DEG * Math.PI) / 180.0;
    var pitchRad = (CAM_PITCH_DEG * Math.PI) / 180.0;
    var tanHalfHFOV = Math.tan(((HFOV_DEG * Math.PI) / 180.0) * 0.5);

    var sinAz = Math.sin(azRad), cosAz = Math.cos(azRad);
    var sinP = Math.sin(pitchRad), cosP = Math.cos(pitchRad);

    gl.uniform1f(locs.sinLat, Math.sin(latRad));
    gl.uniform1f(locs.cosLat, Math.cos(latRad));
    gl.uniform3f(locs.camRight, cosAz, 0.0, -sinAz);
    gl.uniform3f(locs.camUp, -sinAz * sinP, cosP, -cosAz * sinP);
    gl.uniform3f(locs.camFwd, sinAz * cosP, sinP, cosAz * cosP);
    gl.uniform1f(locs.tanHalfHFOV, tanHalfHFOV);
    gl.uniform1i(locs.starmap, 0);
    gl.uniform1i(locs.airglow, 1);

    var starmapTex = null;
    var airglowTex = null;
    var ready = false;
    var currentAspect = 1376.0 / 768.0;

    function resizeCanvas() {
      var rect = canvas.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;
      var dpr = Math.min(window.devicePixelRatio || 1, 3);
      var targetW = Math.max(2, Math.round(rect.width * dpr));
      var targetH = Math.max(2, Math.round(rect.height * dpr));
      var maxDim = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) || 4096;
      targetW = Math.min(targetW, maxDim);
      targetH = Math.min(targetH, maxDim);

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      currentAspect = rect.width / rect.height;
      gl.viewport(0, 0, canvas.width, canvas.height);
    }

    function uploadTexture(unit, img, repeatS) {
      var tex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeatS ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      return tex;
    }

    var maxTexSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096;
    var primaryStarmapUrl =
      maxTexSize >= 8192
        ? "assets/nasa_starmap_equirect.webp"
        : "assets/nasa_starmap_equirect_4k.webp";

    var starmapPromise = loadImagePromise(primaryStarmapUrl).catch(function () {
      return loadImagePromise("assets/nasa_starmap_equirect_4k.webp");
    });
    var airglowPromise = loadImagePromise("assets/sinai_airglow_base.webp");

    var onReadyCallback = null;

    Promise.all([starmapPromise, airglowPromise])
      .then(function (imgs) {
        var starImg = imgs[0];
        var airImg = imgs[1];
        var isPOT =
          (starImg.naturalWidth & (starImg.naturalWidth - 1)) === 0 &&
          (starImg.naturalHeight & (starImg.naturalHeight - 1)) === 0;

        starmapTex = uploadTexture(0, starImg, isPOT);
        airglowTex = uploadTexture(1, airImg, false);

        gl.useProgram(prog);
        gl.uniform2f(locs.texel, 1.0 / starImg.naturalWidth, 1.0 / starImg.naturalHeight);

        resizeCanvas();
        ready = true;
        widgetEl.classList.add("webgl-ready");
        if (typeof onReadyCallback === "function") {
          onReadyCallback();
        }
      })
      .catch(function () {
        widgetEl.classList.remove("webgl-ready");
        widgetEl.classList.add("webgl-fallback");
      });

    function renderAtPhase(phaseRad) {
      if (!ready) return;
      gl.useProgram(prog);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, starmapTex);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, airglowTex);
      gl.uniform1f(locs.aspect, currentAspect);
      gl.uniform1f(locs.ha, INITIAL_LST_RAD + phaseRad);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    return {
      isReady: function () {
        return ready;
      },
      onReady: function (cb) {
        onReadyCallback = cb;
      },
      resize: resizeCanvas,
      render: renderAtPhase
    };
  }

  function initSinaiModule(widgetEl) {
    if (!widgetEl) return null;

    var canvas = widgetEl.querySelector(".amb-sinai-webgl-canvas");
    var wheelEl = widgetEl.querySelector(".amb-sinai-sky-wheel");
    var statusReadout = document.getElementById("sinai-status-readout");
    var modeReadout = document.getElementById("sinai-mode-readout");
    var dockEl = document.getElementById("sinai-control-dock");
    var dockToggleBtn = document.getElementById("sinai-dock-toggle");
    var speedButtons = document.querySelectorAll("[data-sinai-speed]");
    var modeButtons = document.querySelectorAll("[data-sinai-mode]");

    var reducedMotionQuery = window.matchMedia
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : { matches: false };

    var state = {
      targetSpeedSec: DEFAULT_PERIOD_SEC, // 300 | 120 | 15
      userPaused: Boolean(reducedMotionQuery.matches),
      userOverrodeReducedMotion: false,
      inViewport: true,
      pageVisible: !document.hidden,
      mode: "artwork",
      phaseRad: 0.0,
      lastTimeMs: null,
      rafId: 0
    };

    var webglRenderer = null;
    try {
      if (canvas) {
        webglRenderer = createWebGLSkyRenderer(canvas, widgetEl);
      }
    } catch (_err) {
      webglRenderer = null;
    }

    if (!webglRenderer) {
      widgetEl.classList.add("webgl-fallback");
    }

    function isEffectivelyPaused() {
      return (
        state.userPaused ||
        !state.inViewport ||
        !state.pageVisible ||
        (reducedMotionQuery.matches && !state.userOverrodeReducedMotion)
      );
    }

    function tick(nowMs) {
      state.rafId = 0;
      if (isEffectivelyPaused()) {
        state.lastTimeMs = null;
        return;
      }

      if (state.lastTimeMs !== null) {
        var dtSec = Math.min(0.25, Math.max(0.0, (nowMs - state.lastTimeMs) * 0.001));
        var omega = (Math.PI * 2.0) / state.targetSpeedSec;
        state.phaseRad = (state.phaseRad + omega * dtSec) % (Math.PI * 2.0);
      }
      state.lastTimeMs = nowMs;

      if (webglRenderer && webglRenderer.isReady()) {
        webglRenderer.render(state.phaseRad);
      }

      state.rafId = window.requestAnimationFrame(tick);
    }

    function syncFallbackWheel() {
      if (!wheelEl || typeof wheelEl.getAnimations !== "function") return;
      var anims = wheelEl.getAnimations();
      if (!anims || !anims.length) return;
      var anim = anims[0];
      var rate = DEFAULT_PERIOD_SEC / state.targetSpeedSec;
      if (typeof anim.updatePlaybackRate === "function") {
        anim.updatePlaybackRate(rate);
      } else {
        anim.playbackRate = rate;
      }
      if (isEffectivelyPaused()) {
        anim.pause();
      } else {
        anim.play();
      }
    }

    function syncPlayback() {
      var paused = isEffectivelyPaused();
      widgetEl.classList.toggle("is-paused", paused);

      if (webglRenderer) {
        if (webglRenderer.isReady()) {
          webglRenderer.render(state.phaseRad);
        }
        if (!paused && !state.rafId) {
          state.lastTimeMs = null;
          state.rafId = window.requestAnimationFrame(tick);
        } else if (paused && state.rafId) {
          window.cancelAnimationFrame(state.rafId);
          state.rafId = 0;
          state.lastTimeMs = null;
        }
      } else {
        syncFallbackWheel();
      }

      if (statusReadout) {
        if (reducedMotionQuery.matches && !state.userOverrodeReducedMotion && state.userPaused) {
          statusReadout.textContent = "모션감소 정지";
        } else if (!state.inViewport) {
          statusReadout.textContent = "화면이탈 자동정지";
        } else if (state.userPaused) {
          statusReadout.textContent = "일시정지됨";
        } else {
          statusReadout.textContent = state.targetSpeedSec + "s / 1회전";
        }
      }

      speedButtons.forEach(function (btn) {
        var val = btn.getAttribute("data-sinai-speed");
        var active = state.userPaused ? val === "pause" : Number(val) === state.targetSpeedSec;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
      });
    }

    if (webglRenderer) {
      webglRenderer.onReady(function () {
        webglRenderer.render(state.phaseRad);
        syncPlayback();
      });

      if ("ResizeObserver" in window) {
        var ro = new ResizeObserver(function () {
          webglRenderer.resize();
          if (webglRenderer.isReady()) {
            webglRenderer.render(state.phaseRad);
          }
        });
        ro.observe(canvas);
      } else {
        window.addEventListener("resize", function () {
          webglRenderer.resize();
          if (webglRenderer.isReady()) {
            webglRenderer.render(state.phaseRad);
          }
        });
      }
    }

    function setSpeed(speedSpec, fromUserTap) {
      if (fromUserTap && reducedMotionQuery.matches) {
        state.userOverrodeReducedMotion = speedSpec !== "pause";
      }
      if (speedSpec === "pause") {
        state.userPaused = true;
      } else {
        var sec = Number(speedSpec);
        if (sec > 0) {
          state.targetSpeedSec = sec;
          state.userPaused = false;
        }
      }
      syncPlayback();
    }

    function setMode(mode) {
      var nextMode = mode === "catalog" ? "catalog" : "artwork";
      state.mode = nextMode;
      document.body.classList.toggle("mode-artwork", nextMode === "artwork");
      document.body.classList.toggle("mode-catalog", nextMode === "catalog");

      if (modeReadout) {
        modeReadout.textContent = nextMode === "catalog" ? "도록 헤더 (0.28)" : "원화 100%";
      }

      modeButtons.forEach(function (btn) {
        var active = btn.getAttribute("data-sinai-mode") === nextMode;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
      });
    }

    speedButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        setSpeed(btn.getAttribute("data-sinai-speed"), true);
      });
    });

    modeButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        setMode(btn.getAttribute("data-sinai-mode"));
      });
    });

    if (dockToggleBtn && dockEl) {
      dockToggleBtn.addEventListener("click", function () {
        var collapsed = dockEl.classList.toggle("is-collapsed");
        dockToggleBtn.setAttribute("aria-expanded", collapsed ? "false" : "true");
      });
    }

    var onReducedMotionChange = function (e) {
      state.userOverrodeReducedMotion = false;
      state.userPaused = Boolean(e.matches);
      syncPlayback();
    };
    if (typeof reducedMotionQuery.addEventListener === "function") {
      reducedMotionQuery.addEventListener("change", onReducedMotionChange);
    } else if (typeof reducedMotionQuery.addListener === "function") {
      reducedMotionQuery.addListener(onReducedMotionChange);
    }

    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.target === widgetEl) {
              state.inViewport = entry.isIntersecting && entry.intersectionRatio > 0.01;
              syncPlayback();
            }
          });
        },
        { threshold: [0, 0.02, 0.1] }
      );
      io.observe(widgetEl);
    }

    document.addEventListener("visibilitychange", function () {
      state.pageVisible = !document.hidden;
      syncPlayback();
    });

    syncPlayback();

    return {
      setSpeed: function (s) {
        setSpeed(s, true);
      },
      setMode: setMode,
      pause: function () {
        setSpeed("pause", true);
      },
      resume: function () {
        setSpeed(state.targetSpeedSec, true);
      }
    };
  }

  function boot() {
    var widget = document.querySelector('[data-amb-module="amb_sinai_night_sky"]');
    if (widget) {
      window.ambSinaiInstance = initSinaiModule(widget);
    }
  }

  window.AmbSinaiNightSky = {
    init: initSinaiModule
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
