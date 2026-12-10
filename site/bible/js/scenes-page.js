/* ============================================================================
   성경 장면 카드 쪽 (bible/scenes/) · 쪽 다루기 (scenes-page.js)
   2026-12-10 · 지훈님 08:15 '아까 했던 시안이 훨씬 낫다 — 웹 디자인만 잘' · Claude
   - 주소의 #GEN.1 로 장을, #GEN.1.3 으로 그 장의 셋째 장면을 열어요.
   - 왼쪽(휴대폰에서는 위쪽 줄) 장면 목록은 읽고 있는 카드를 따라 밝아져요.
   ============================================================================ */
import { setSceneBase, loadSceneIndex, loadSceneDoc, renderScenes, bindScenes } from "./scenes.js";

setSceneBase("../");
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

let IDX = null;
let KEYS = [];
let current = "";
let spy = null;

function parseHash() {
  const raw = decodeURIComponent((location.hash || "").replace(/^#/, "")).trim();
  const m = /^([1-3]?[A-Za-z]{2,3})\.(\d{1,3})(?:\.(\d{1,2}))?$/.exec(raw);
  if (!m) return null;
  return { key: `${m[1].toUpperCase()}.${Number(m[2])}`, scene: m[3] ? Number(m[3]) : 0 };
}

function paintPicker() {
  $("#scpPick").innerHTML = KEYS.map((k) => {
    const c = IDX.chapters[k];
    return `<option value="${esc(k)}" ${k === current ? "selected" : ""}>${esc(c.label || k)} · 장면 ${(c.scenes || []).length}</option>`;
  }).join("");
}

function paintIndex(doc) {
  const list = doc.scenes || [];
  $("#scpIndex").innerHTML = `
    <p class="scp-index-head">${esc(doc.label || "")}<span>장면 ${list.length}</span></p>
    <ol>
      ${list
        .map(
          (sc, i) => `
        <li><a href="#${esc(current)}.${i + 1}" data-go="${i + 1}" style="--tone:${esc((sc.pal && sc.pal.tone) || sc.tone || "#1E3A5C")}">
          <small>${esc(sc.ref)}</small><span>${esc(sc.title)}</span></a></li>`
        )
        .join("")}
    </ol>`;
  $("#scpIndex").querySelectorAll("[data-go]").forEach((a) =>
    a.addEventListener("click", (e) => {
      e.preventDefault();
      goScene(Number(a.dataset.go), true);
    })
  );
}

function setActive(n) {
  $("#scpIndex").querySelectorAll("[data-go]").forEach((a) => {
    const on = Number(a.dataset.go) === n;
    a.classList.toggle("is-on", on);
    if (on) a.setAttribute("aria-current", "true");
    else a.removeAttribute("aria-current");
    if (on && window.matchMedia("(max-width: 960px)").matches) {
      const strip = $("#scpIndex ol");
      if (strip) strip.scrollTo({ left: a.parentElement.offsetLeft - 12, behavior: "smooth" });
    }
  });
}

function goScene(n, smooth) {
  const doc = DOCNOW;
  if (!doc) return;
  const sc = (doc.scenes || [])[n - 1];
  if (!sc) return;
  const el = document.getElementById(`scene-${sc.id}`);
  if (!el) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: smooth && !reduce ? "smooth" : "auto", block: "start" });
  history.replaceState(null, "", `#${current}.${n}`);
  setActive(n);
}

function watch(doc) {
  if (spy) spy.disconnect();
  const cards = [...document.querySelectorAll(".sc-card")];
  const seen = new Map();
  spy = new IntersectionObserver(
    (ents) => {
      ents.forEach((e) => seen.set(e.target, e.isIntersecting));
      const first = cards.findIndex((c) => seen.get(c));
      if (first >= 0) setActive(first + 1);
    },
    { rootMargin: "-20% 0px -70% 0px" }
  );
  cards.forEach((c) => spy.observe(c));
}

function paintPager() {
  const i = KEYS.indexOf(current);
  const prev = KEYS[i - 1], next = KEYS[i + 1];
  const link = (k, dir) =>
    k ? `<a class="scp-page ${dir}" href="#${esc(k)}"><small>${dir === "is-prev" ? "앞 장" : "다음 장"}</small>${esc(IDX.chapters[k].label || k)}</a>` : "<span></span>";
  $("#scpPager").innerHTML = KEYS.length > 1 ? link(prev, "is-prev") + link(next, "is-next") : "";
}

let DOCNOW = null;
async function route() {
  const want = parseHash();
  const key = want && IDX.chapters[want.key] ? want.key : KEYS[0];
  if (!key) {
    $("#scpChapter").innerHTML = `<p class="scp-empty">아직 장면 카드가 있는 장이 없어요.</p>`;
    return;
  }
  if (key !== current || !DOCNOW) {
    current = key;
    const [b, c] = key.split(".");
    const doc = await loadSceneDoc(b, Number(c));
    if (!doc) {
      $("#scpChapter").innerHTML = `<p class="scp-empty">장면 카드를 불러오지 못했어요. 잠시 뒤에 다시 열어 주세요.</p>`;
      return;
    }
    DOCNOW = doc;
    document.title = `${doc.label} · 성경 장면 카드 · 처음 만나는 기독교 문화`;
    $("#scpChapter").innerHTML = `
      <h1>${esc(doc.label)}</h1>
      <p class="scp-chapter-note"><span class="scp-badge">시안 · 전문가 검수 전</span>${esc(doc.note || "")}</p>`;
    $("#scpCards").innerHTML = renderScenes(doc, { verses: false });
    bindScenes($("#scpCards"));
    paintPicker();
    paintIndex(doc);
    paintPager();
    watch(doc);
    // 검수(rv-scene.js)가 지금 그린 장을 알 수 있게 (2026-12-10 · 지훈님 '검수 기능을 지난번처럼 틀로' · Claude)
    window.SCENES_NOW = { doc, root: $("#scpCards") };
    window.dispatchEvent(new CustomEvent("scenes:chapter", { detail: window.SCENES_NOW }));
    if (!(want && want.scene)) window.scrollTo(0, 0);
  }
  if (want && want.scene) goScene(want.scene, false);
  else setActive(1);
}

async function main() {
  IDX = await loadSceneIndex();
  KEYS = Object.keys(IDX.chapters || {});
  $("#scpPick").addEventListener("change", (e) => {
    location.hash = e.target.value;
  });
  window.addEventListener("hashchange", route);
  await route();
}
main();
