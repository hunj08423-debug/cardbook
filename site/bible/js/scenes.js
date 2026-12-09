/* ============================================================================
   성경 장면 카드 · 그리기 모듈 (scenes.js)
   ----------------------------------------------------------------------------
   2026-12-10 · 지훈님 07:40 '창세기 1장 첫 시안을 올리기, 검수 기능도 지난번처럼 틀로'
             · 08:15 '별과 모닥불은 마음에 안 든다, 아까 했던 시안이 훨씬 낫다 — 웹 디자인만 잘'  → Claude
   - 장마다 data/scenes/<장 key>.json(예: gen-001.json)을 읽어 카드로 그려요. 어느 장에 카드가 있는지는
     data/scenes/index.json(tools/scenes_index.py가 만들어요)에 있어요.
   - 카드 모양은 캔버스 시안(밝은 바탕 · 장면마다 다른 머리 띠 색)을 그대로 따라요. 색은 자료의 pal에 있어요.
   - 문장마다 <span class="sc-s" data-b="번호">로 감싸요. 번호는 sceneBeats()의 차례이고, 검수 서버
     (worker/review/scenes.js의 sceneBeats)와 차례가 꼭 같아야 해요. 한쪽을 고치면 다른 쪽도 함께 고쳐요.
   - 근거(출처 번호)는 일반 화면에서는 카드 맨 아래 '어떻게 알아요?'에만 두고, 검수자 모드에서만 문장마다 보여 줘요
     (2026-12-02 지훈님: 근거·검토는 전문가를 위한 영역이라 맨 아래 따로 열어 보는 곳에).
   ============================================================================ */

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const safeUrl = (u) => (/^https?:\/\//i.test(String(u || "")) ? String(u) : "#");
const hex = (t, d) => (/^#[0-9a-f]{6}$/i.test(String(t || "")) ? t : d);

let BASE = ""; // 이 모듈을 쓰는 쪽에서 본 site/bible/ 의 자리(예: 장면 카드 쪽은 "../")
export function setSceneBase(b) {
  BASE = String(b || "");
}
const asset = (p) => (/^(https?:)?\/\//.test(p) ? p : BASE + String(p || ""));

let INDEX = null;
const DOCS = new Map();

/* 장면 카드가 있는 장 목록 (한 번만 받아요) */
export async function loadSceneIndex() {
  if (INDEX) return INDEX;
  try {
    const r = await fetch(asset("data/scenes/index.json"), { cache: "no-cache" });
    INDEX = r.ok ? await r.json() : { chapters: {} };
  } catch (e) {
    INDEX = { chapters: {} };
  }
  return INDEX;
}

export function sceneChapterInfo(bookCode, ch) {
  return (INDEX && INDEX.chapters && INDEX.chapters[`${bookCode}.${ch}`]) || null;
}

/* 장 하나의 장면 카드 자료. 없으면 null */
export async function loadSceneDoc(bookCode, ch) {
  await loadSceneIndex();
  const info = sceneChapterInfo(bookCode, ch);
  if (!info) return null;
  if (DOCS.has(info.file)) return DOCS.get(info.file);
  try {
    const r = await fetch(asset(`data/scenes/${encodeURIComponent(info.file)}`), { cache: "no-cache" });
    if (!r.ok) return null;
    const doc = await r.json();
    DOCS.set(info.file, doc);
    return doc;
  } catch (e) {
    return null;
  }
}

/* 문장 차례(검수 번호). worker/review/scenes.js의 sceneBeats와 같은 차례예요. */
export function sceneBeats(sc) {
  const out = [];
  const push = (arr, where, g) =>
    (Array.isArray(arr) ? arr : []).forEach((t, i) => out.push({ t: String(t), where: `${where}[${i}]`, g: Array.isArray(g) ? g : [] }));
  push(sc.lead && sc.lead.s, "lead.s", sc.lead && sc.lead.g);
  const p = sc.pic || {};
  (p.keys || []).forEach((k, ki) => push(k.s, `pic.keys[${ki}].s`, p.g));
  push(p.cap, "pic.cap", p.g);
  if (p.zoom) {
    (p.zoom.items || []).forEach((it, ii) => push(it.s, `pic.zoom.items[${ii}].s`, p.zoom.g));
    push(p.zoom.cap, "pic.zoom.cap", p.zoom.g);
  }
  (sc.parts || []).forEach((pt, pi) => {
    if (pt.k === "sec") (pt.blocks || []).forEach((b, bi) => push(b.s, `parts[${pi}].blocks[${bi}].s`, b.g));
    else if (Array.isArray(pt.s)) push(pt.s, `parts[${pi}].s`, pt.g);
  });
  return out;
}

/* ---------- 그리기 ---------- */
function picFrame(p, cls = "") {
  const w = Number(p.w) || 4, h = Number(p.h) || 3;
  const marks = (p.marks || [])
    .map((m) => `<span class="sc-mark" style="left:${Number(m.x)}%;top:${Number(m.y)}%" aria-hidden="true">${Number(m.n)}</span>`)
    .join("");
  const photo = p.kind !== "drawing";
  return `
    <div class="sc-frame ${cls} ${photo ? "" : "is-drawing"}" style="aspect-ratio:${w}/${h};--r:${(w / h).toFixed(4)}${photo ? `;--w:${w}px` : ""}">
      <img src="${esc(asset(p.src))}" width="${w}" height="${h}" alt="${esc(p.alt)}" loading="lazy" decoding="async">
      ${marks}
    </div>`;
}

function renderScene(sc, n, total, opt) {
  let b = 0; // 문장 번호(sceneBeats 차례)
  const S = (arr) => (Array.isArray(arr) ? arr : []).map((t) => `<span class="sc-s" data-b="${b++}">${esc(t)}</span>`).join(" ");
  const p = sc.pic || {};
  const pal = sc.pal || {};
  const vs = Array.isArray(sc.vs) && sc.vs.length === 2 ? sc.vs : null;
  const style = [
    `--tone:${hex(pal.tone || sc.tone, "#1E3A5C")}`,
    `--kick:${hex(pal.kick, "#BFD3E6")}`,
    `--lead:${hex(pal.lead, "#E8F0F7")}`,
    `--tint:${hex(pal.tint, "#D9E6F0")}`
  ].join(";");
  const tid = `t-${esc(sc.id)}`;

  const head = `
    <header class="sc-head">
      <p class="sc-kick">${esc(sc.kick)}<span class="sc-no">${n} / ${total}</span></p>
      <h2 class="sc-title" id="${tid}">${esc(sc.title)}</h2>
      <p class="sc-lead">${S(sc.lead && sc.lead.s)}</p>
      <p class="sc-head-links">
        ${sc.read ? `<a href="${esc(safeUrl(sc.read.u))}" target="_blank" rel="noopener">${esc(sc.read.t)}</a>` : ""}
        ${opt.verses && vs ? `<button type="button" class="sc-link-btn" data-scene-verses="${vs[0]}-${vs[1]}">이 장면의 본문 (${vs[0]}~${vs[1]}절)</button>` : ""}
      </p>
    </header>`;

  const keys = (p.keys || []).length
    ? `<ol class="sc-keys">${p.keys.map((k) => `<li><b aria-hidden="true">${Number(k.n)}</b><span>${S(k.s)}</span></li>`).join("")}</ol>`
    : "";
  const cap = (p.cap || []).length ? `<p class="sc-cap">${S(p.cap)}</p>` : "";
  let zoomBtn = "", zoomTpl = "";
  if (p.zoom) {
    const z = p.zoom;
    const items = (z.items || [])
      .map((it) => `<li><b aria-hidden="true">${Number(it.n)}</b><span><strong>${esc(it.label)}</strong> · ${S(it.s)}</span></li>`)
      .join("");
    zoomBtn = `<button type="button" class="sc-zoom-btn" data-zoom="${esc(sc.id)}">크게 보기 · ${esc(z.title)}</button>`;
    zoomTpl = `
      <template class="sc-zoom-tpl" data-zoom-for="${esc(sc.id)}">
        <div class="sc-zoom-body">
          <div class="sc-zoom-pic">${picFrame(z, "is-zoom")}${(z.cap || []).length ? `<p class="sc-zoom-cap">${S(z.cap)}</p>` : ""}</div>
          <div class="sc-zoom-side">
            <p class="sc-zoom-title">${esc(z.title)}</p>
            <ol class="sc-keys is-dark">${items}</ol>
            ${z.credit ? `<p class="sc-zoom-credit">${esc(z.credit)}</p>` : ""}
          </div>
        </div>
      </template>`;
  }
  const picLinks = (p.links || []).length
    ? `<p class="sc-pic-links">${p.links.map((l) => `<a href="${esc(safeUrl(l.u))}" target="_blank" rel="noopener">${esc(l.t)}</a>`).join("")}</p>`
    : "";
  const figure = p.src ? `<figure class="sc-pic">${picFrame(p)}${zoomBtn}${keys}${cap}${picLinks}</figure>${zoomTpl}` : "";

  const block = (bk) => {
    if (bk.k === "view") return `<div class="sc-view"><p class="sc-label">${esc(bk.label)}</p><p>${S(bk.s)}</p></div>`;
    if (bk.k === "note") return `<p class="sc-note">${S(bk.s)}</p>`;
    if (bk.k === "rows") {
      // 번역 견주기: 한 줄이 한 문장(검수 번호 하나). ' · ' 앞(성경 이름)만 굵게.
      const li = (bk.s || [])
        .map((row) => {
          const [name, ...rest] = String(row).split(" · ");
          return `<li><span class="sc-s" data-b="${b++}"><b>${esc(name)}</b>${rest.length ? ` · ${esc(rest.join(" · "))}` : ""}</span></li>`;
        })
        .join("");
      return `<div class="sc-rows">${bk.label ? `<p class="sc-rows-label">${esc(bk.label)}</p>` : ""}<ul>${li}</ul></div>`;
    }
    if (bk.k === "fig") return `<figure class="sc-fig">${picFrame(bk, "is-small")}<p class="sc-cap">${S(bk.s)}</p></figure>`;
    return `<p>${S(bk.s)}</p>`;
  };
  const parts = (sc.parts || [])
    .map((pt) => {
      if (pt.k === "sec") return `<section class="sc-sec"><h3>${esc(pt.h)}</h3>${(pt.blocks || []).map(block).join("")}</section>`;
      if (pt.k === "fig") return `<figure class="sc-fig">${picFrame(pt, "is-small")}<p class="sc-cap">${S(pt.s)}</p></figure>`;
      if (pt.k === "box") return `<div class="sc-view is-box"><p class="sc-label">${esc(pt.label)}</p><p>${S(pt.s)}</p></div>`;
      if (pt.k === "ask") return `<div class="sc-ask"><p class="sc-ask-label">생각해 볼 물음</p><p class="sc-ask-q">${S(pt.s)}</p></div>`;
      if (pt.k === "again") return `<div class="sc-again"><p class="sc-again-label">다시 보면</p><p>${S(pt.s)}</p></div>`;
      if (pt.k === "more")
        return `<div class="sc-more"><h3>더 보고 싶다면</h3><ul>${(pt.links || [])
          .map((l) => `<li><a href="${esc(safeUrl(l.u))}" target="_blank" rel="noopener">${esc(l.t)}</a></li>`)
          .join("")}</ul></div>`;
      return "";
    })
    .join("");

  const linksOf = (arr) => (arr || []).map((l) => `<a href="${esc(safeUrl(l.u))}" target="_blank" rel="noopener">${esc(l.t)}</a>`).join("");
  const srcs = (sc.srcs || [])
    .map(
      (s) => `
      <li class="sc-src" id="${esc(sc.id)}-src-${Number(s.n)}">
        <p class="sc-src-kind"><b>${Number(s.n)}</b>${esc(s.kind)} · ${esc(s.level)}</p>
        <p>${esc((s.s || []).join(" "))}</p>
        <p class="sc-src-links">${linksOf(s.links)}</p>
      </li>`
    )
    .join("");
  const pics = (sc.pics || [])
    .map(
      (x) => `
      <li class="sc-src">
        <p class="sc-src-kind">${esc(x.what)} · ${esc(x.state)}</p>
        <p>${esc((x.s || []).join(" "))}</p>
        <p class="sc-src-links">${linksOf(x.links)}</p>
      </li>`
    )
    .join("");
  const how = `
    <details class="sc-how">
      <summary>어떻게 알아요? · 출처 ${(sc.srcs || []).length}곳 보기</summary>
      <div class="sc-how-body">
        <p class="sc-how-intro">카드의 문장마다 근거가 된 쪽이에요. 하나씩 직접 열어 확인했어요. 학자들 의견이 갈리는 것은 그렇다고 적었어요.</p>
        <ol class="sc-srcs">${srcs}</ol>
        ${pics ? `<p class="sc-how-sub">그림 이용 조건</p><ul class="sc-srcs">${pics}</ul>` : ""}
        ${(sc.srcNotes || []).map((t) => `<p class="sc-how-intro">${esc(t)}</p>`).join("")}
      </div>
    </details>`;

  return `
    <article class="sc-card" id="scene-${esc(sc.id)}" data-scene="${esc(sc.id)}" style="${style}" aria-labelledby="${tid}">
      ${head}
      ${figure}
      <div class="sc-body">${parts}${how}<p class="sc-foot">${esc(sc.foot)}</p></div>
    </article>`;
}

/* opt.verses: '이 장면의 본문' 단추를 보일지(원문 두루마리가 있는 쪽에서만) */
export function renderScenes(doc, opt = {}) {
  const list = (doc && doc.scenes) || [];
  return list.map((sc, i) => renderScene(sc, i + 1, list.length, opt)).join("");
}

/* ---------- 크게 보기 ---------- */
let lastFocus = null;
function closeZoom() {
  const box = document.getElementById("scZoomBox");
  if (box) box.remove();
  document.documentElement.classList.remove("sc-zoom-open");
  document.removeEventListener("keydown", onZoomKey, true);
  if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
}
function onZoomKey(e) {
  if (e.key === "Escape") {
    e.stopPropagation();
    closeZoom();
  }
}
function openZoom(root, id, btn) {
  const tpl = root.querySelector(`template.sc-zoom-tpl[data-zoom-for="${CSS.escape(id)}"]`);
  if (!tpl) return;
  closeZoom();
  lastFocus = btn || document.activeElement;
  const box = document.createElement("div");
  box.id = "scZoomBox";
  box.className = "sc-zoom";
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-modal", "true");
  box.setAttribute("aria-label", "크게 보기");
  box.dataset.scene = id;
  box.innerHTML = `<div class="sc-zoom-sheet"><button type="button" class="sc-zoom-close">닫기</button></div>`;
  box.firstElementChild.appendChild(tpl.content.cloneNode(true));
  box.addEventListener("click", (e) => {
    if (e.target === box || e.target.closest(".sc-zoom-close")) closeZoom();
  });
  document.body.appendChild(box);
  document.documentElement.classList.add("sc-zoom-open");
  document.addEventListener("keydown", onZoomKey, true);
  box.querySelector(".sc-zoom-close").focus();
  window.dispatchEvent(new CustomEvent("scenes:zoom", { detail: { id, box } }));
}

/* 그린 뒤 한 번 불러요. onVerses(시작 절, 끝 절)은 '이 장면의 본문' 단추에 써요. */
export function bindScenes(root, { onVerses } = {}) {
  root.querySelectorAll("[data-zoom]").forEach((btn) => btn.addEventListener("click", () => openZoom(root, btn.dataset.zoom, btn)));
  root.querySelectorAll("[data-scene-verses]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const [a, z] = btn.dataset.sceneVerses.split("-").map(Number);
      if (onVerses) onVerses(a, z);
    })
  );
  window.dispatchEvent(new CustomEvent("scenes:painted", { detail: { root } }));
}
