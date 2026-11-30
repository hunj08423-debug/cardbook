/* -*- coding: utf-8 -*-
 * A4 Veo Loop Video & Low-Power / Reduced-Motion 4-Layer Safety Utility
 * 1) Enforces muted, playsinline, loop, preload="metadata" & poster fallback binding
 * 2) Catches iOS Low Power Mode & In-App WebView (KakaoTalk/Instagram) play() rejections
 *    (NotAllowedError / AbortError / media error) -> hides <video> cleanly with zero broken
 *    play button overlay while preserving static poster / artwork
 * 3) IntersectionObserver + visibilitychange -> pauses off-screen videos immediately & resumes on re-entry
 * 4) @media (prefers-reduced-motion: reduce) -> freezes autoplay videos & loop animations onto static frame
 */
/* 검수 전 안내 창(review-notice.js)도 함께 불러와요 · 2026-11-30 */
(function () { try {
  if (window.__cbReviewNotice || document.querySelector('script[data-review-notice]')) return;
  var me = document.currentScript; if (!me || !me.src) return;
  var s = document.createElement('script');
  s.src = new URL('../review-notice.js?v=1', me.src).href;
  s.setAttribute('data-review-notice', '');
  (document.head || document.documentElement).appendChild(s);
} catch (e) {} })();
(function () {
  "use strict";

  if (window.A4MotionVideoGuard) return;

  var mq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  var reduced = !!(mq && mq.matches);
  var managedVideos = [];
  var io = null;

  function syncRootMotionAttr() {
    if (reduced) {
      document.documentElement.setAttribute("data-a4-reduced-motion", "1");
    } else {
      document.documentElement.removeAttribute("data-a4-reduced-motion");
    }
  }

  function injectGuardStyles() {
    if (document.getElementById("a4-motion-video-guard-css")) return;
    var st = document.createElement("style");
    st.id = "a4-motion-video-guard-css";
    st.textContent = [
      "video.a4-video-managed{max-width:100%;}",
      "video::-webkit-media-controls-start-playback-button{display:none!important;-webkit-appearance:none;}",
      "video.a4-video-fallback-hidden{display:none!important;opacity:0!important;visibility:hidden!important;pointer-events:none!important;}",
      "img.a4-video-poster-fallback{display:block;width:100%;height:100%;max-width:100%;object-fit:cover;}"
    ].join("\n");
    (document.head || document.documentElement).appendChild(st);
  }

  function ensurePosterFallback(video, showFallback) {
    var poster = video.getAttribute("poster") || video.getAttribute("data-poster") || "";
    var existing = video._a4PosterImg || null;
    if (!poster) {
      var parent = video.parentElement;
      if (parent) {
        var sibImg = parent.querySelector("img[data-veo-poster], img.veo-poster");
        if (sibImg && sibImg.getAttribute("src")) {
          poster = sibImg.getAttribute("src");
          video.setAttribute("poster", poster);
        }
      }
    }
    if (!poster) return;
    if (showFallback) {
      if (!existing && video.parentNode) {
        var img = document.createElement("img");
        img.className = "a4-video-poster-fallback";
        img.src = poster;
        img.alt = video.getAttribute("aria-label") || video.getAttribute("title") || "";
        img.decoding = "async";
        var cs = window.getComputedStyle ? window.getComputedStyle(video) : null;
        if (cs) {
          if (cs.objectFit) img.style.objectFit = cs.objectFit;
          if (cs.objectPosition) img.style.objectPosition = cs.objectPosition;
          if (cs.borderRadius) img.style.borderRadius = cs.borderRadius;
          if (cs.aspectRatio && cs.aspectRatio !== "auto") img.style.aspectRatio = cs.aspectRatio;
        }
        video.parentNode.insertBefore(img, video);
        video._a4PosterImg = img;
      } else if (existing) {
        existing.hidden = false;
      }
    } else if (existing) {
      existing.hidden = true;
    }
  }

  function engageSilentFallback(video, reason) {
    if (!video) return;
    try { video.pause(); } catch (e) {}
    video.setAttribute("data-a4-fallback", reason || "blocked");
    ensurePosterFallback(video, true);
    video.classList.add("a4-video-fallback-hidden");
  }

  function safePlay(video) {
    if (!video || reduced || document.hidden) return;
    if (video.getAttribute("data-a4-failed") === "1") return;
    if (video.getAttribute("data-a4-inview") === "0") return;
    video.classList.remove("a4-video-fallback-hidden");
    ensurePosterFallback(video, false);
    try {
      var p = video.play();
      if (p && typeof p.catch === "function") {
        p.catch(function (err) {
          var name = (err && err.name) ? err.name : "AutoplayRejected";
          if (name === "NotAllowedError" || name === "NotSupportedError" || name === "AbortError") {
            if (name !== "AbortError" || video.paused) {
              video.setAttribute("data-a4-failed", name === "AbortError" ? "0" : "1");
              engageSilentFallback(video, name);
            }
          } else {
            video.setAttribute("data-a4-failed", "1");
            engageSilentFallback(video, name);
          }
        });
      }
    } catch (e) {
      video.setAttribute("data-a4-failed", "1");
      engageSilentFallback(video, "PlayException");
    }
  }

  function ensureObserver() {
    if (io || typeof IntersectionObserver === "undefined") return io;
    io = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        var entry = entries[i];
        var v = entry.target;
        var visible = entry.isIntersecting && entry.intersectionRatio > 0;
        v.setAttribute("data-a4-inview", visible ? "1" : "0");
        if (!visible) {
          try { v.pause(); } catch (e) {}
        } else if (!reduced && !document.hidden && v.getAttribute("data-a4-failed") !== "1") {
          if (v.hasAttribute("autoplay") || v.getAttribute("data-a4-loop") === "1") {
            safePlay(v);
          }
        }
      }
    }, { threshold: [0, 0.05] });
    return io;
  }

  function upgradeVideo(video) {
    if (!video || video._a4Upgraded) return;
    video._a4Upgraded = true;
    video.classList.add("a4-video-managed");

    // 1) Enforce required safe attributes
    video.muted = true;
    video.defaultMuted = true;
    video.setAttribute("muted", "");
    video.playsInline = true;
    video.setAttribute("playsinline", "");
    video.setAttribute("webkit-playsinline", "");
    video.loop = true;
    video.setAttribute("loop", "");
    var preload = (video.getAttribute("preload") || "").toLowerCase();
    if (!preload || preload === "auto") {
      video.setAttribute("preload", "metadata");
    }
    if (!video.hasAttribute("data-allow-controls")) {
      video.controls = false;
      video.removeAttribute("controls");
      video.setAttribute("disablepictureinpicture", "");
    }
    if (video.hasAttribute("autoplay") || !video.paused) {
      video.setAttribute("data-a4-loop", "1");
    }

    ensurePosterFallback(video, false);

    // 2) Error & rejection listeners -> hide broken video, show clean poster
    var onMediaErr = function () {
      video.setAttribute("data-a4-failed", "1");
      engageSilentFallback(video, "MediaError");
    };
    video.addEventListener("error", onMediaErr);
    var sources = video.querySelectorAll("source");
    for (var s = 0; s < sources.length; s++) {
      sources[s].addEventListener("error", onMediaErr);
    }

    managedVideos.push(video);

    // 3) Viewport IntersectionObserver
    var obs = ensureObserver();
    if (obs) obs.observe(video);

    // 4) Reduced motion or initial autoplay check
    if (reduced) {
      engageSilentFallback(video, "ReducedMotion");
    } else if (video.hasAttribute("autoplay")) {
      safePlay(video);
    }
  }

  function scanAll(root) {
    var scope = root && root.querySelectorAll ? root : document;
    var vids = scope.querySelectorAll("video");
    for (var i = 0; i < vids.length; i++) {
      upgradeVideo(vids[i]);
    }
  }

  function pauseAll() {
    for (var i = 0; i < managedVideos.length; i++) {
      try { managedVideos[i].pause(); } catch (e) {}
    }
  }

  function applyReducedMotionChange(isRed) {
    reduced = !!isRed;
    syncRootMotionAttr();
    for (var i = 0; i < managedVideos.length; i++) {
      var v = managedVideos[i];
      if (reduced) {
        engageSilentFallback(v, "ReducedMotion");
      } else if (v.getAttribute("data-a4-failed") !== "1" && v.getAttribute("data-a4-inview") !== "0") {
        if (v.hasAttribute("autoplay") || v.getAttribute("data-a4-loop") === "1") {
          safePlay(v);
        }
      }
    }
    if (reduced && document.getAnimations) {
      try {
        var anims = document.getAnimations();
        for (var j = 0; j < anims.length; j++) {
          anims[j].pause();
        }
      } catch (e) {}
    }
  }

  function boot() {
    syncRootMotionAttr();
    injectGuardStyles();
    scanAll(document);

    if (typeof MutationObserver !== "undefined" && document.body) {
      var mo = new MutationObserver(function (muts) {
        for (var i = 0; i < muts.length; i++) {
          var added = muts[i].addedNodes;
          for (var j = 0; j < added.length; j++) {
            var n = added[j];
            if (!n || n.nodeType !== 1) continue;
            if (n.tagName === "VIDEO") upgradeVideo(n);
            else if (n.querySelectorAll) scanAll(n);
          }
        }
      });
      mo.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (mq) {
    var onMq = function (e) { applyReducedMotionChange(e.matches); };
    if (mq.addEventListener) mq.addEventListener("change", onMq);
    else if (mq.addListener) mq.addListener(onMq);
  }

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      pauseAll();
    } else if (!reduced) {
      for (var i = 0; i < managedVideos.length; i++) {
        var v = managedVideos[i];
        if (v.getAttribute("data-a4-inview") !== "0" && v.getAttribute("data-a4-failed") !== "1") {
          if (v.hasAttribute("autoplay") || v.getAttribute("data-a4-loop") === "1") safePlay(v);
        }
      }
    }
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

  window.A4MotionVideoGuard = {
    upgradeVideo: upgradeVideo,
    scanAll: scanAll,
    pauseAll: pauseAll,
    isReducedMotion: function () { return reduced; }
  };
})();
