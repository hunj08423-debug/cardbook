/* ============================================================================
   bible-journey / ambient-mods / ambient-init.js
   ----------------------------------------------------------------------------
   비침습 단일 엔트리 부트스트래퍼
   - 기존 호스트 코드(site/js/app.js 등)를 단 1줄도 수정하지 않고 독립 마운트됩니다.
   ============================================================================ */

import { JourneyAmbientEngine } from "./ambient-engine.js";

function ensureStylesheet(baseUrl) {
  const href = `${baseUrl}/ambient.css`;
  const exists = Array.from(document.querySelectorAll('link[rel="stylesheet"]')).some(
    (el) => el.href && el.href.includes("ambient.css")
  );
  if (!exists) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    document.head.appendChild(link);
  }
}

async function bootAmbientModule() {
  if (window.__BIBLE_JOURNEY_AMBIENT__) return window.__BIBLE_JOURNEY_AMBIENT__;

  const moduleUrl = new URL(import.meta.url);
  const baseUrl = moduleUrl.href.slice(0, moduleUrl.href.lastIndexOf("/"));
  ensureStylesheet(baseUrl);

  const engine = new JourneyAmbientEngine(baseUrl);
  window.__BIBLE_JOURNEY_AMBIENT__ = engine;
  await engine.init();
  return engine;
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    bootAmbientModule().catch((err) => console.warn("[ambient-mods]", err));
  });
} else {
  bootAmbientModule().catch((err) => console.warn("[ambient-mods]", err));
}
