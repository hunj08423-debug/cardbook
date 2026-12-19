/* ============================================================================
   별과 모닥불 사이 · 공간 내러티브 & 손끝 인터랙션 컨트롤러 (app.js)
   ----------------------------------------------------------------------------
   - Three.js 2.5D 깊이 패럴랙스(SensoryWorldEngine) + 실물 음향(AcousticAudioEngine)
   - 줄글 스크롤 폐지 -> 손끝 동작(Diegetic Action) + 2줄 시네마 자막 + 반투명 블러 서랍
   - 전권 1,189장 반투명 두루마리 리더 (기계식 가짜 문장 0%, 자매 사이트 '그림과 질문 노트')
   ============================================================================ */

import { SensoryWorldEngine } from "./world-engine.js";
import { AcousticAudioEngine } from "./audio-engine.js";

const CFG = window.BIBLE_JOURNEY_SITE || {};
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));

/* -------------------- 2026-11-30 · 검수 전 글은 잠시 숨겨요 --------------------
   성경 본문(개역한글)과 공식 성경 읽기 링크만 남겨요. 아래 값을 false로 바꾸면 다시 켜져요.
   - docents : 66권 해설(data/docents) — 전문가 검수 뒤에 다시 켜요
   - lexicon : 본문 낱말 풀이(고대 일상 감각 사전, data/lexicon.json) — 검수 뒤에
   - vcs     : 「그림으로 읽는 성경」(VCS) 링크 — VCS 허락 전까지 쓰지 않아요
   - journeys: 예전 다섯 여정 쪽 — 새 장면 쪽(exhibit/)이나 성경 본문으로 바로 보내요 */
const HOLD = { docents: true, lexicon: true, vcs: true, journeys: true };
// 2026-12-19 지훈 님 요청 · 구 주소도 그림을 먼저 열고 장 본문으로 이어지게 한다. 보류한 해설은 계속 숨긴다.
const JOURNEY_FORWARD = {
  "gen-18": "../exhibit/mamre.html",
  "ruth-1-2": "../exhibit/quiet.html?scene=ruth-1-2",
  "night-sky": "../exhibit/quiet.html?scene=night-sky",
  "luke-1-2": "../exhibit/quiet.html?scene=luke-1-2",
  "john-21": "../exhibit/quiet.html?scene=john-21",
  "galilee": "../exhibit/quiet.html?scene=john-21"
};

/* -------------------- 5대 대표 여정의 시네마 2줄 자막 & 공간 손끝 동작 정의 -------------------- */
const JOURNEY_SCENES = {
  "gen-18": {
    file: "data/journeys/gen-18.json",
    locationHint: "창세기 18장 · 마므레 상수리나무",
    audioPreset: "gen-18",
    captions: [
      {
        cue: "정오 36°C · 마므레 석회암 능선",
        lines: "모두가 걸음을 멈추는 한낮의 뙤약볕 아래,<br>아지랑이 너머로 낯선 길손 셋이 서 있습니다."
      },
      {
        cue: "천막 문턱을 나서는 맨발",
        lines: "아흔아홉의 노인은 묻지도 따지지도 않고 달려 나가,<br>나무 그늘 아래로 손님들을 이끌어 앉힙니다."
      },
      {
        cue: "손끝으로 찬 우물물을 따라 보세요",
        lines: "“물을 조금 가져오게 하사 발을 씻으시고,<br>이 상수리나무 그늘 아래에서 잠시 숨을 고르소서.”"
      },
      {
        cue: "그늘 25°C · 달군 돌 위의 화덕 빵",
        lines: "말로는 빵 한 조각이라 낮추어 부르면서,<br>스물두 리터의 고운 밀가루와 서늘한 발효유를 내어놓습니다."
      },
      {
        cue: "천막 자락 뒤의 작은 웃음과 정의의 질문",
        lines: "체념 끝에 새어 나온 쓴웃음도 생명의 이름이 되고,<br>해 질 녘 능선 위에서는 무고한 이들을 위한 질문이 이어집니다."
      }
    ],
    hotspots: [
      {
        id: "pour-water",
        label: "옹기 물병 기울여 찬 우물물 따르기",
        x: "34%",
        y: "62%",
        onTrigger: async (ctx) => {
          await ctx.audio.playWaterPour();
          ctx.world.setShadeProgress(0.68);
          ctx.audio.setMamreShadeProgress(0.68);
          ctx.world.triggerBurst(0.8);
          ctx.jumpCaption(2);
        }
      },
      {
        id: "bake-bread",
        label: "그늘 아래 따뜻한 화덕 빵 내어놓기",
        x: "66%",
        y: "58%",
        onTrigger: async (ctx) => {
          await ctx.audio.playAcousticString(2, true);
          ctx.world.setShadeProgress(1.0);
          ctx.audio.setMamreShadeProgress(1.0);
          ctx.world.triggerBurst(1.0);
          ctx.jumpCaption(3);
        }
      }
    ]
  },

  "ruth-1-2": {
    file: "data/journeys/ruth-1-2.json",
    locationHint: "룻기 1–2장 · 베들레헴 보리밭",
    audioPreset: "ruth-1-2",
    captions: [
      {
        cue: "사월 보리 추수 · 베들레헴 비탈밭",
        lines: "텅 빈 손으로 돌아온 두 여인의 발걸음 끝에,<br>겨울비를 머금은 여섯 줄 보리 이삭이 금빛으로 익어 갑니다."
      },
      {
        cue: "남겨 둔 밭모퉁이의 여백",
        lines: "밭 네 모퉁이를 끝까지 베어 내지 않는 옛 약속 덕분에,<br>낯선 땅의 이방 여인도 허리를 굽혀 오늘의 양식을 줍습니다."
      },
      {
        cue: "보리밭 위를 손끝으로 쓸어 저녁 바람을 일으켜 보세요",
        lines: "그늘막 식탁에서 건넨 구수한 볶은 보리 한 줌이,<br>주눅 들지 않도록 슬쩍 흘려 둔 이삭 위로 따뜻하게 포개집니다."
      },
      {
        cue: "해 질 녘 타작마당의 서풍",
        lines: "지중해에서 불어온 저녁 바람에 겨가 흩날리고,<br>스물두 리터 묵직한 알곡이 빈 집의 저녁을 채웁니다."
      }
    ],
    hotspots: [
      {
        id: "sweep-barley",
        label: "저녁 서풍으로 보리 이삭 물결 일으키기",
        x: "50%",
        y: "64%",
        onTrigger: async (ctx) => {
          ctx.world.triggerWindWave(1.2);
          ctx.world.triggerBurst(0.9);
          ctx.audio.triggerWindGust(0.95);
          await ctx.audio.playAcousticString(4, true);
          ctx.jumpCaption(3);
        }
      }
    ]
  },

  "night-sky": {
    file: "data/journeys/night-sky.json",
    locationHint: "시편 8·19 & 욥기 38장 · 광야의 천구",
    audioPreset: "night-sky",
    captions: [
      {
        cue: "인공 불빛 없는 기원전의 암흑 하늘 · 화면을 드래그해 밤하늘을 둘러보세요",
        lines: "모닥불마저 하얀 재 밑으로 잦아들면,<br>광야에서는 땅보다 사천 개의 별이 뜬 하늘이 더 밝아집니다."
      },
      {
        cue: "시편 19편 · 침묵의 노래",
        lines: "말도 없고 언어도 없고 들리는 목소리도 없으나,<br>그 고요한 별빛의 악보가 온 땅 끝까지 건너갑니다."
      },
      {
        cue: "밤하늘에 빛나는 성좌를 직접 눌러 별들을 이어 보세요",
        lines: "“네가 묘성의 매듭을 묶을 수 있으며,<br>저 삼성의 허리띠를 풀 수 있겠느냐.”"
      },
      {
        cue: "시편 8편 · 은하수 아래의 숨결",
        lines: "끝없는 별무리 앞에서 한없이 작아지면서도,<br>이 넓은 밤하늘 아래 잊히지 않고 숨 쉬고 있음을 느낍니다."
      }
    ],
    hotspots: []
  },

  "luke-1-2": {
    file: "data/journeys/luke-1-2.json",
    locationHint: "누가복음 1–2장 · 겨울 밤 양치기 들판",
    audioPreset: "luke-1-2",
    captions: [
      {
        cue: "나사렛의 조용한 방에서 베들레헴 언덕까지",
        lines: "지도에도 오르지 않던 작은 마을의 떨리는 숨 고르기에서,<br>백이십 킬로미터 산길을 건너온 겨울 밤이 열립니다."
      },
      {
        cue: "손님방이 가득 찬 밤, 가축의 온기 곁 돌구유",
        lines: "화려한 궁궐이 아니라 소와 나귀가 숨을 내쉬는 아래칸,<br>짚을 깐 돌 여물통 위에 천으로 감싼 아기가 눕습니다."
      },
      {
        cue: "언덕 아래 양치기들의 모닥불에 손끝을 대어 불씨를 돋워 보세요",
        lines: "차가운 밤이슬을 맞으며 교대로 불침번을 서던 들판,<br>가장 먼저 초대장이 도착한 곳은 이름 없는 모닥불 곁이었습니다."
      },
      {
        cue: "대림절의 네 주간으로 이어지는 새벽길",
        lines: "“무서워하지 말라.”<br>양치기들이 주눅 들지 않고 들어설 수 있는 구유가 그 밤의 표적이 됩니다."
      }
    ],
    hotspots: [
      {
        id: "tend-watchfire",
        label: "밤번 양치기들의 모닥불 불씨 돋우기",
        x: "74%",
        y: "68%",
        onTrigger: async (ctx) => {
          ctx.world.triggerBurst(1.3);
          ctx.world.setWarmth(0.55);
          await ctx.audio.playAcousticString(1, false);
          ctx.jumpCaption(2);
        }
      }
    ]
  },

  "john-21": {
    file: "data/journeys/john-21.json",
    locationHint: "요한복음 21장 · 새벽 갈릴리 호수",
    audioPreset: "john-21",
    captions: [
      {
        cue: "새벽 네 시 · 해수면 아래 210m 갈릴리 물 위",
        lines: "밤새 그물을 던지고도 빈 물방울만 끌어 올린 배 바닥에,<br>지친 숨소리와 시린 새벽 물안개만 낮게 내려앉습니다."
      },
      {
        cue: "백 규빗 너머 물가에서 들려온 목소리",
        lines: "“얘들아, 아침 빵에 곁들일 반찬거리가 좀 잡혔느냐.”<br>다정한 안부 한마디가 어두운 수면 위를 미끄러져 옵니다."
      },
      {
        cue: "해변의 숯불을 길게 눌러 따뜻한 숨결을 불어넣어 보세요",
        lines: "자갈밭 위에 피어오르는 참숯불 연기와 구운 생선 냄새가,<br>가장 부끄러웠던 밤의 시린 기억을 말없이 감싸 안습니다."
      },
      {
        cue: "동터 오는 호숫가의 아침 식탁",
        lines: "지난밤 왜 도망쳤느냐는 추궁도 훈계도 없이,<br>언 손을 먼저 데우는 한마디만이 울립니다 — “와서 조반을 먹으라.”"
      }
    ],
    hotspots: [
      {
        id: "blow-charcoal",
        label: "길게 눌러 차가운 새벽 숯불 지피기",
        x: "52%",
        y: "66%",
        holdable: true
      }
    ]
  }
};

/* -------------------- 메인 애플리케이션 상태 -------------------- */
const state = {
  manifest: null,
  starData: null,
  canon: null,
  bookMap: {},
  bookAliasMap: {},
  eco: null,
  lexicon: null,
  lexById: {},
  lexRegex: null,
  formToLexId: {},

  journeyCache: {},
  bookCache: {},
  docentCache: {},

  activeView: "lobby", // "lobby" | "journey" | "scroll"
  activeJourneyId: null,
  activeJourneyData: null,
  captionIndex: 0,

  activeChapterCtx: null,
  scrollTab: "story", // "story" | "verses"
  showWebEn: false,
  useLocalGateway: false,

  holdingCharcoal: false,
  charcoalRaf: 0
};

let world = null;
let audio = null;

/* -------------------- 고대 일상 감각 사전(183종) 텍스트 어노테이터 -------------------- */
function initLexiconIndex(lexData) {
  if (!lexData || !Array.isArray(lexData.entries)) return;
  const forms = [];
  for (const ent of lexData.entries) {
    state.lexById[ent.id] = ent;
    for (const f of ent.forms || [ent.term]) {
      if (!f || f.length < 2) continue;
      if (!state.formToLexId[f]) {
        state.formToLexId[f] = ent.id;
        forms.push(f);
      }
    }
  }
  forms.sort((a, b) => b.length - a.length);
  if (forms.length) {
    const pat = forms.map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
    state.lexRegex = new RegExp(`(?<![가-힣])(${pat})`, "g");
  }
}

function annotateLexicon(text, seen = new Set()) {
  const str = String(text ?? "");
  if (!state.lexRegex || !str) return esc(str);
  let last = 0;
  let out = "";
  state.lexRegex.lastIndex = 0;
  let m;
  while ((m = state.lexRegex.exec(str)) !== null) {
    const word = m[1];
    const idx = m.index;
    const lid = state.formToLexId[word];
    out += esc(str.slice(last, idx));
    if (lid && !seen.has(lid)) {
      seen.add(lid);
      out += `<button type="button" class="lex-word" data-lex-id="${esc(lid)}">${esc(word)}</button>`;
    } else {
      out += esc(word);
    }
    last = idx + word.length;
  }
  out += esc(str.slice(last));
  return out;
}

function openLexPopover(lexId) {
  const ent = state.lexById[lexId];
  if (!ent) return;
  $("#lexPopCat").textContent = `고대 일상 감각 · ${ent.category}`;
  $("#lexPopTerm").textContent = ent.term;
  $("#lexPopCompare").textContent = ent.modernCompare;
  $("#lexPopDesc").textContent = ent.detail;
  $("#lexPopover").hidden = false;
}

/* -------------------- 생태계 주소 & 나루터 데이터 -------------------- */
function ecoHref(siteKey, relPath = "") {
  const siteCfg = (CFG.ecosystem || {})[siteKey];
  if (!siteCfg) return relPath;
  const base = state.useLocalGateway ? siteCfg.localPrefix : siteCfg.url;
  return base + String(relPath || "").replace(/^\.\//, "");
}

function getChapterEcosystem(chapterKey) {
  if (!state.eco || !state.eco.byChapter) {
    return { cardbook: [], vcs: [], hunCourses: [], hunScenes: [], total: 0 };
  }
  const raw = state.eco.byChapter[chapterKey] || {};
  const bCode = chapterKey.split(".")[0];
  let cb = (raw.cardbook || []).map((x) => ({ ...x, meta: state.eco.catalog.cardbook[x.id] })).filter((x) => x.meta);
  const vcs = HOLD.vcs ? [] : (raw.vcs || []).map((x) => ({ ...x, meta: state.eco.catalog.vcs[x.id] })).filter((x) => x.meta);
  const hc = (raw.hunCourses || []).map((x) => ({ ...x, meta: state.eco.catalog.hunCourses[x.id] })).filter((x) => x.meta);
  let hs = (raw.hunScenes || []).map((x) => ({ ...x, meta: state.eco.catalog.hunScenes[x.id] })).filter((x) => x.meta);

  const fb = state.eco.bookFallbacks && state.eco.bookFallbacks[bCode];
  if (fb) {
    if (!cb.length && fb.cardbook) {
      cb = fb.cardbook.map((x) => ({ ...x, meta: state.eco.catalog.cardbook[x.id] })).filter((x) => x.meta);
    }
    if (!hs.length && !hc.length && fb.hunScenes) {
      hs = fb.hunScenes.map((x) => ({ ...x, meta: state.eco.catalog.hunScenes[x.id] })).filter((x) => x.meta);
    }
  }
  return { cardbook: cb, vcs, hunCourses: hc, hunScenes: hs, total: cb.length + vcs.length + hc.length + hs.length };
}

function mergeEcosystemForChapters(chKeys) {
  const out = { cardbook: [], vcs: [], hunCourses: [], hunScenes: [], total: 0 };
  const seen = { cb: new Set(), vcs: new Set(), hc: new Set(), hs: new Set() };
  for (const ck of chKeys) {
    const ce = getChapterEcosystem(ck);
    for (const x of ce.vcs) if (!seen.vcs.has(x.id)) { seen.vcs.add(x.id); out.vcs.push(x); }
    for (const x of ce.hunCourses) if (!seen.hc.has(x.id)) { seen.hc.add(x.id); out.hunCourses.push(x); }
    for (const x of ce.hunScenes) if (!seen.hs.has(x.id)) { seen.hs.add(x.id); out.hunScenes.push(x); }
    for (const x of ce.cardbook) if (!seen.cb.has(x.id)) { seen.cb.add(x.id); out.cardbook.push(x); }
  }
  out.total = out.cardbook.length + out.vcs.length + out.hunCourses.length + out.hunScenes.length;
  return out;
}

function renderFerryDrawerHtml(eco) {
  const parts = [];
  if (eco.vcs.length) {
    parts.push(`<div class="drawer-section"><h3>그림으로 읽는 성경 (VCS 전시)</h3>${eco.vcs.map((v) => `
      <a class="ferry-link-card" href="${esc(ecoHref("vcs", v.meta.path))}" target="_blank" rel="noopener">
        <small>${esc(v.label || v.meta.passageKo)} · 성화 전시 ↗</small>
        <strong>「${esc(v.meta.title)}」</strong>
        <span>해설 ${esc(v.meta.author)}</span>
      </a>`).join("")}</div>`);
  }
  if (eco.hunCourses.length || eco.hunScenes.length) {
    parts.push(`<div class="drawer-section"><h3>그림과 질문 노트</h3>
      ${eco.hunCourses.map((c) => `
        <a class="ferry-link-card" href="${esc(ecoHref("hun", c.meta.path))}" target="_blank" rel="noopener">
          <small>${esc(c.meta.courseTitle)} · ${esc(c.label)} ↗</small>
          <strong>${esc(c.meta.question || c.meta.artwork)}</strong>
          <span>${esc(c.meta.line || c.meta.tag)}</span>
        </a>`).join("")}
      ${eco.hunScenes.map((s) => `
        <a class="ferry-link-card" href="${esc(ecoHref("hun", s.meta.path))}" target="_blank" rel="noopener">
          <small>그림과 질문 노트 · ${esc(s.meta.topic)} ↗</small>
          <strong>“${esc(s.meta.opening)}”</strong>
          <span>${esc(s.meta.key)}</span>
        </a>`).join("")}
    </div>`);
  }
  if (eco.cardbook.length) {
    parts.push(`<div class="drawer-section"><h3>처음 만나는 기독교 문화 (${eco.cardbook.length}장)</h3>
      ${eco.cardbook.slice(0, 14).map((c) => `
        <a class="ferry-link-card" href="${esc(ecoHref("cardbook", c.meta.path))}" target="_blank" rel="noopener">
          <small>${esc(c.meta.chapterTitle || "문화 카드")} · ${esc(c.label)} ↗</small>
          <strong>${esc(c.meta.title)}</strong>
          <span>${esc(c.meta.tag)}</span>
        </a>`).join("")}
    </div>`);
  }
  return parts.join("") || `<p>연결된 나루터 항목이 없습니다.</p>`;
}

/* -------------------- 반투명 블러 서랍 제어 -------------------- */
function openDrawer(kicker, title, htmlContent) {
  $("#drawerKicker").textContent = kicker;
  $("#drawerTitle").textContent = title;
  $("#drawerContent").innerHTML = htmlContent;
  $("#frostedDrawer").hidden = false;
}

function closeDrawer() {
  $("#frostedDrawer").hidden = true;
  if ($("#canonFinder").open) $("#canonFinder").close();
}

// 성경 찾아보기는 첫 화면에서만 열어요. 검색은 선택한 탭과 관계없이 모든 책에서 찾아요.
function setupCanonFinder() {
  const trigger = $("#openCanonDrawerBtn");
  const dialog = $("#canonFinder");
  const field = $("#drawerCanonSearch");
  const list = $("#drawerCanonBody");
  const tabs = [...dialog.querySelectorAll("[data-canon]")];
  const books = state.canon.books;
  const names = {OT: "구약", NT: "신약", DC: "제2경전"};
  const groups = {
    OT: [["모세오경","GEN"],["역사서","JOS"],["시가서","JOB"],["대예언서","ISA"],["소예언서","HOS"]],
    NT: [["복음서와 사도행전","MAT"],["바울 서신","ROM"],["히브리서와 공동 서신","HEB"],["요한계시록","REV"]],
    DC: [["제2경전","TOB"]]
  };
  const normalize = s => (s || "").toLowerCase().replace(/\s+/g,"");
  let active = "OT";
  function render() {
    const query = normalize(field.value);
    let total = 0;
    let html = "";
    for (const tab of tabs) {
      const id = tab.dataset.canon;
      tab.setAttribute("aria-pressed", String(!query && id === active));
      if (!query && id !== active) continue;
      const part = books.filter(b => b.testament === id);
      let group;
      const sections = [];
      for (const b of part) {
        const first = groups[id].find(([,code]) => code === b.code);
        if (first || !group) {
          group = { title: first ? first[0] : names[id], links: [] };
          sections.push(group);
        }
        if (query && ![b.ko,b.koCatholic,b.en,b.code].some(v => normalize(v).includes(query))) continue;
        total++;
        const label = b.ko + ", 총 " + b.chapters + b.unit + (id === "DC" ? ", 본문 안내" : ", 1" + b.unit + "부터 읽기");
        group.links.push('<a href="#book/' + esc(b.code) + '/1" aria-label="' + esc(label) + '"><span>' + esc(b.ko) +
          '</span><small>' + b.chapters + esc(b.unit) + '</small></a>');
      }
      if (id === "DC" && sections.some(s => s.links.length)) {
        html += '<p class="canon-info">제2경전은 한국천주교주교회의 성경에서 읽을 수 있어요.</p>';
      }
      for (const section of sections) {
        if (!section.links.length) continue;
        const title = (query && id !== "DC" ? names[id] + " · " : "") + section.title;
        html += '<section><h3>' + esc(title) + '</h3><div class="canon-list">' + section.links.join("") + '</div></section>';
      }
    }
    list.innerHTML = html || '<p class="canon-empty">일치하는 책이 없어요. 책 이름을 짧게 입력해 보세요.</p>';
    list.scrollTop = 0;
    $("#canonStatus").textContent = query ? "검색 결과 " + total + "권" : names[active] + " " + total + "권";
  }
  trigger.addEventListener("click", () => {
    closeDrawer();
    field.value = "";
    render();
    dialog.showModal();
    trigger.setAttribute("aria-expanded","true");
  });
  dialog.addEventListener("close", () => trigger.setAttribute("aria-expanded","false"));
  $("#closeCanon").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", e => {
    if (e.target.closest(".canon-list a")) dialog.close();
    if (e.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
    }
  });
  field.addEventListener("input", render);
  field.addEventListener("keydown", e => {
    if (e.key === "Enter" && !e.isComposing && list.querySelectorAll("a").length === 1) {
      e.preventDefault();
      list.querySelector("a").click();
    }
  });
  for (const tab of tabs) tab.addEventListener("click", () => {
    active = tab.dataset.canon;
    field.value = "";
    render();
  });
}

/* -------------------- ?passage=책코드.장(.절) 파서 -------------------- */
function buildBookAliases() {
  const map = {
    PS: "PSA", PSM: "PSA", LK: "LUK", LUKE: "LUK", JN: "JHN", JOHN: "JHN",
    MT: "MAT", MK: "MRK", GN: "GEN", EX: "EXO", LV: "LEV", NM: "NUM", DT: "DEU",
    "1COR": "1CO", "2COR": "2CO", "1CHR": "1CH", "2CHR": "2CH", RV: "REV"
  };
  for (const b of (state.canon && state.canon.books) || []) {
    map[b.code.toUpperCase()] = b.code;
    if (b.cbckSlug) map[b.cbckSlug.toUpperCase()] = b.code;
    if (b.en) map[b.en.replace(/\s+/g, "").toUpperCase()] = b.code;
  }
  state.bookAliasMap = map;
}

function parsePassageParam(raw) {
  if (!raw) return null;
  const cleaned = decodeURIComponent(String(raw)).trim().replace(/\s+/g, "");
  const m = cleaned.match(/^([1-4]?[A-Za-z]+)[.:](\d{1,3})(?:[.:](\d{1,3})(?:[-~–—,.](\d{1,3}))*)?$/);
  if (!m) return null;
  const code = state.bookAliasMap[m[1].toUpperCase()];
  const book = code ? state.bookMap[code] : null;
  if (!book) return null;
  const chapter = Math.max(1, Math.min(book.chapters, Number(m[2]) || 1));
  const verseStart = m[3] ? Number(m[3]) : null;
  const verseEnd = m[4] ? Number(m[4]) : verseStart;
  return { book: book.code, chapter, verseStart, verseEnd };
}

/* -------------------- 1. 대문 (Lobby 3D World) -------------------- */
async function enterLobby() {
  state.activeView = "lobby";
  state.activeJourneyId = null;
  closeDrawer();
  $("#sceneLocationHint").textContent = "";
  $("#lobbyStage").hidden = false;
  $("#openCanonDrawerBtn").hidden = false;
  $("#journeyStage").hidden = true;
  $("#scrollStage").hidden = true;

  await world.transitionToScene("lobby");
  await audio.setScenePreset("lobby");
}

/* -------------------- 2. 5대 대표 3D 여정 (카메라 레일 + 손끝 동작 + 2줄 자막) -------------------- */
async function loadJourneyJson(id) {
  if (state.journeyCache[id]) return state.journeyCache[id];
  const cfg = JOURNEY_SCENES[id];
  if (!cfg) return null;
  const res = await fetch(cfg.file);
  if (!res.ok) return null;
  const data = await res.json();
  state.journeyCache[id] = data;
  return data;
}

function renderJourneyCaption(idx) {
  const cfg = JOURNEY_SCENES[state.activeJourneyId];
  if (!cfg) return;
  const clamped = Math.max(0, Math.min(cfg.captions.length - 1, idx));
  state.captionIndex = clamped;

  const cap = cfg.captions[clamped];
  const linesEl = $("#captionLines");
  linesEl.classList.add("is-fading");
  setTimeout(() => {
    $("#captionCue").textContent = cap.cue;
    linesEl.innerHTML = cap.lines;
    linesEl.classList.remove("is-fading");
  }, 180);

  const progress = cfg.captions.length > 1 ? clamped / (cfg.captions.length - 1) : 0;
  world.setRailProgress(progress);
  if (state.activeJourneyId === "gen-18") {
    audio.setMamreShadeProgress(progress * 0.85);
  }

  $("#railDots").innerHTML = cfg.captions
    .map(
      (_, i) =>
        `<button type="button" class="rail-dot" role="tab" aria-selected="${String(i === clamped)}" data-cap-idx="${i}" aria-label="${i + 1}번째 장면"></button>`
    )
    .join("");
}

const constellationButtons = new Map();

function mountJourneyHotspots(id) {
  const cfg = JOURNEY_SCENES[id];
  const wrap = $("#diegeticHotspots");
  const constWrap = $("#constellationOverlay");
  wrap.innerHTML = "";
  constWrap.innerHTML = "";
  constellationButtons.clear();
  constWrap.hidden = id !== "night-sky";

  if (!cfg) return;

  for (const hs of cfg.hotspots) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "diegetic-node";
    btn.dataset.diegeticAction = hs.id;
    btn.style.left = hs.x;
    btn.style.top = hs.y;
    btn.innerHTML = `<span class="dn-ring" aria-hidden="true"></span><span>${esc(hs.label)}</span>`;

    if (hs.holdable) {
      // 새벽 갈릴리: 길게 눌러 숯불에 숨 불어넣기 (색온도 차가운 남색 -> 따뜻한 주황 연속 상승)
      const startHold = (e) => {
        e.preventDefault();
        btn.classList.add("is-holding");
        state.holdingCharcoal = true;
        audio.playAcousticString(0, true);
        const stepHold = () => {
          if (!state.holdingCharcoal) return;
          const nextW = Math.min(1.0, world.targetWarmth + 0.018);
          world.setWarmth(nextW);
          world.triggerBurst(0.22);
          audio.setCharcoalWarmth(nextW);
          if (nextW >= 0.82 && state.captionIndex < 3) {
            renderJourneyCaption(3);
            btn.classList.add("is-done");
          }
          state.charcoalRaf = requestAnimationFrame(stepHold);
        };
        cancelAnimationFrame(state.charcoalRaf);
        state.charcoalRaf = requestAnimationFrame(stepHold);
      };
      const endHold = () => {
        state.holdingCharcoal = false;
        btn.classList.remove("is-holding");
        cancelAnimationFrame(state.charcoalRaf);
      };
      btn.addEventListener("pointerdown", startHold);
      window.addEventListener("pointerup", endHold);
      btn.addEventListener("click", () => {
        // 짧은 클릭 시에도 단계적으로 온기가 오르도록 지원
        const nextW = Math.min(1.0, world.targetWarmth + 0.38);
        world.setWarmth(nextW);
        world.triggerBurst(0.95);
        audio.setCharcoalWarmth(nextW);
        if (nextW >= 0.7) renderJourneyCaption(3);
      });
    } else {
      btn.addEventListener("click", async () => {
        btn.classList.add("is-done");
        await hs.onTrigger({
          world,
          audio,
          jumpCaption: (cIdx) => renderJourneyCaption(cIdx)
        });
      });
    }
    wrap.appendChild(btn);
  }
}

// 별밤(시 8·19, 욥 38) 실제 성좌 좌표 실시간 화면 투영 루프
function startConstellationProjectionLoop() {
  const constWrap = $("#constellationOverlay");

  const tick = () => {
    if (state.activeView === "journey" && state.activeJourneyId === "night-sky") {
      const projected = world.getProjectedConstellations();
      for (const c of projected) {
        let btn = constellationButtons.get(c.id);
        if (!btn) {
          btn = document.createElement("button");
          btn.type = "button";
          btn.className = "star-touch-cluster";
          btn.dataset.constId = c.id;
          btn.innerHTML = `<i></i><span>${esc(c.meta.ko)}</span>`;
          btn.addEventListener("click", async () => {
            world.unlockConstellation(c.id);
            world.triggerBurst(0.6);
            btn.classList.add("is-unlocked");
            const baseIdx = c.id === "kimah" ? 2 : c.id === "kesil" ? 4 : 5;
            await audio.playAcousticString(baseIdx, false);
            setTimeout(() => audio.playAcousticString(baseIdx + 2, false), 220);
            $("#captionCue").textContent = c.meta.verse;
            $("#captionLines").innerHTML = esc(c.meta.whisper);
          });
          constWrap.appendChild(btn);
          constellationButtons.set(c.id, btn);
        }
        if (c.inFront && c.cx > 36 && c.cx < window.innerWidth - 36 && c.cy > 60 && c.cy < window.innerHeight - 150) {
          btn.style.display = "inline-flex";
          btn.style.left = `${Math.round(c.cx)}px`;
          btn.style.top = `${Math.round(c.cy)}px`;
        } else {
          btn.style.display = "none";
        }
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

async function enterJourney(journeyId) {
  const normalizedId = journeyId === "galilee" ? "john-21" : journeyId;
  const cfg = JOURNEY_SCENES[normalizedId];
  const jData = await loadJourneyJson(normalizedId);
  if (!cfg || !jData) {
    location.hash = "#home";
    return;
  }

  state.activeView = "journey";
  state.activeJourneyId = normalizedId;
  state.activeJourneyData = jData;
  closeDrawer();

  $("#sceneLocationHint").textContent = cfg.locationHint;
  $("#lobbyStage").hidden = true;
  $("#openCanonDrawerBtn").hidden = true;
  $("#journeyStage").hidden = false;
  $("#scrollStage").hidden = true;

  const eco = mergeEcosystemForChapters(jData.chapters || []);
  $("#journeyFerryCount").textContent = eco.total ? `${eco.total}` : "";

  await world.transitionToScene(normalizedId);
  await audio.setScenePreset(cfg.audioPreset);
  mountJourneyHotspots(normalizedId);
  renderJourneyCaption(0);
}

/* -------------------- 3. 전권 1,189장 반투명 두루마리 리더 -------------------- */
async function loadBookBundle(code) {
  if (state.bookCache[code] && state.docentCache[code]) {
    return { bookData: state.bookCache[code], docentData: state.docentCache[code] };
  }
  const [bRes, dRes] = await Promise.all([
    fetch(`data/books/${code}.json`),
    HOLD.docents ? Promise.resolve(null) : fetch(`data/docents/${code}.json`)
  ]);
  if (!bRes.ok || (dRes && !dRes.ok)) return null;
  const bookData = await bRes.json();
  const docentData = dRes ? await dRes.json() : { chapters: {} };
  state.bookCache[code] = bookData;
  state.docentCache[code] = docentData;
  return { bookData, docentData };
}

function sceneKeyForBookGenre(bookCode, genre) {
  if (bookCode === "JHN" || bookCode === "MRK") return "john-21";
  if (bookCode === "RUT") return "ruth-1-2";
  if (bookCode === "LUK") return "luke-1-2";
  if (genre === "epistle") return "epistle";
  if (genre === "poetry") return "night-sky";
  if (genre === "law" || genre === "genealogy") return "lobby";
  return "lobby";
}

async function enterChapterScroll(bookCode, chapterNum, targetPassage = null) {
  const bookMeta = state.bookMap[bookCode];
  if (!bookMeta) {
    location.hash = "#home";
    return;
  }

  const ch = Math.max(1, Math.min(bookMeta.chapters, Number(chapterNum) || 1));
  state.activeView = "scroll";
  state.activeJourneyId = null;
  closeDrawer();

  $("#lobbyStage").hidden = true;
  $("#openCanonDrawerBtn").hidden = true;
  $("#journeyStage").hidden = true;
  $("#scrollStage").hidden = false;
  $("#inlineChapterGrid").hidden = true;

  // 제2경전 7권(DC): 공식 가톨릭 성경 직행 안내
  if (bookMeta.testament === "DC") {
    await world.transitionToScene("epistle");
    await audio.setScenePreset("epistle");
    const cbckUrl = CFG.officialBible ? CFG.officialBible.catholicUrl(bookMeta.cbckSlug, ch) : "#";
    $("#sceneLocationHint").textContent = `${bookMeta.ko} ${ch}${bookMeta.unit}`;
    $("#scrollEraWhisper").textContent = "제2경전 두루마리 안내";
    $("#scrollBookTitle").textContent = `${bookMeta.ko} ${ch}${bookMeta.unit}`;
    $("#scrollModeRow").innerHTML = "";
    $("#scrollReadingBody").innerHTML = `
      <p class="handwritten-opening">${esc(bookMeta.summary)}</p>
      <a class="ferry-link-card" href="${esc(cbckUrl)}" target="_blank" rel="noopener">
        <small>한국천주교주교회의 공식 본문 ↗</small>
        <strong>${esc(bookMeta.koCatholic)} ${ch}${esc(bookMeta.unit)} 전문 읽기</strong>
        <span>공식 가톨릭 성경 페이지로 곧장 이어집니다.</span>
      </a>`;
    return;
  }

  const bundle = await loadBookBundle(bookMeta.code);
  if (!bundle) {
    location.hash = "#home";
    return;
  }

  const { bookData, docentData } = bundle;
  const chObj = bookData.chapters.find((x) => x.ch === ch) || bookData.chapters[0];
  const docObj = (docentData.chapters && docentData.chapters[String(ch)]) || {};
  const chKey = `${bookMeta.code}.${ch}`;
  const eco = getChapterEcosystem(chKey);

  // 배경 3D 공간 전환
  const bgKey = sceneKeyForBookGenre(bookMeta.code, chObj.genre);
  await world.transitionToScene(bgKey);
  await audio.setScenePreset(chObj.genre === "epistle" ? "epistle" : chObj.genre === "poetry" ? "poetry" : "journey");

  // 수제 산문이 있고 특정 절 지정(?passage=LUK.1.26-38)이 아니면 이야기 뷰 우선, 그 외에는 깨끗한 원문 두루마리 직행
  const hasGenuineStory = Boolean(docObj.hasStory && Array.isArray(docObj.narrative) && docObj.narrative.length);
  state.scrollTab = hasGenuineStory && !(targetPassage && targetPassage.verseStart) ? "story" : "verses";
  state.activeChapterCtx = { bookMeta, bookData, chObj, docObj, eco, targetPassage, hasGenuineStory };

  paintScrollSheet();
}

function paintScrollSheet() {
  const ctx = state.activeChapterCtx;
  if (!ctx) return;
  const { bookMeta, chObj, docObj, eco, targetPassage, hasGenuineStory } = ctx;
  const ch = chObj.ch;

  $("#sceneLocationHint").textContent = `${bookMeta.ko} ${ch}${bookMeta.unit}`;
  const sb = docObj.signboard || {};
  $("#scrollEraWhisper").textContent = [sb.era, sb.genreLabel].filter(Boolean).join(" · ");
  $("#scrollBookTitle").textContent = docObj.title
    ? `${bookMeta.ko} ${ch}${bookMeta.unit} — ${docObj.title}`
    : `${bookMeta.ko} ${ch}${bookMeta.unit}`;

  const prevBtn = $("#prevChBtn");
  const nextBtn = $("#nextChBtn");
  prevBtn.href = ch > 1 ? `#book/${bookMeta.code}/${ch - 1}` : "#home";
  prevBtn.style.opacity = ch > 1 ? "1" : "0.35";
  nextBtn.href = ch < bookMeta.chapters ? `#book/${bookMeta.code}/${ch + 1}` : "#home";
  nextBtn.style.opacity = ch < bookMeta.chapters ? "1" : "0.35";

  // 5대 대표 3D 여정이 있는 장이면 입체 여정 바로가기 버튼도 함께 제시
  const matchingJourney = Object.entries(JOURNEY_SCENES).find(([jid]) => {
    if (jid === "gen-18") return bookMeta.code === "GEN" && ch === 18;
    if (jid === "ruth-1-2") return bookMeta.code === "RUT" && (ch === 1 || ch === 2);
    if (jid === "night-sky") return (bookMeta.code === "PSA" && (ch === 8 || ch === 19)) || (bookMeta.code === "JOB" && ch === 38);
    if (jid === "luke-1-2") return bookMeta.code === "LUK" && (ch === 1 || ch === 2);
    if (jid === "john-21") return bookMeta.code === "JHN" && ch === 21;
    return false;
  });

  const modeRow = $("#scrollModeRow");
  if (hasGenuineStory) {
    modeRow.innerHTML = `
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <button type="button" class="glass-pill compact" data-scroll-tab="story" aria-pressed="${String(state.scrollTab === "story")}">수제 이야기</button>
        <button type="button" class="glass-pill compact" data-scroll-tab="verses" aria-pressed="${String(state.scrollTab === "verses")}">원문 두루마리 (1–${chObj.verseCount}절)</button>
        ${matchingJourney ? `<a class="glass-pill compact" href="#journey/${matchingJourney[0]}" style="text-decoration:none">✦ 그림과 함께 읽기</a>` : ""}
      </div>
      ${state.scrollTab === "verses" ? `<button type="button" class="glass-pill compact" id="toggleWebBtn" aria-pressed="${String(state.showWebEn)}">영문 WEB ${state.showWebEn ? "켜짐" : "꺼짐"}</button>` : ""}`;
  } else {
    modeRow.innerHTML = `
      <span style="font-size:0.76rem;color:var(--ink-dim)">${HOLD.lexicon ? "개역한글판 본문" : "점선 어휘를 누르면 고대 일상 감각 사전이 열립니다"}</span>
      <button type="button" class="glass-pill compact" id="toggleWebBtn" aria-pressed="${String(state.showWebEn)}">영문 WEB ${state.showWebEn ? "켜짐" : "꺼짐"}</button>`;
  }

  const body = $("#scrollReadingBody");
  const seenLex = new Set();

  if (hasGenuineStory && state.scrollTab === "story") {
    const ld = docObj.livingDetail;
    body.innerHTML = `
      ${docObj.sceneOpening ? `<div class="handwritten-opening">${annotateLexicon(docObj.sceneOpening, seenLex)}</div>` : ""}
      <div class="handwritten-prose">
        ${(docObj.narrative || []).map((p) => `<p>${annotateLexicon(p, seenLex)}</p>`).join("")}
      </div>
      ${
        ld && ld.item
          ? `<div class="living-detail-whisper">
              <small>고대 생활사 한 조각</small>
              <strong>${esc(ld.item)}</strong>
              ${ld.comparison ? `<small style="color:#F5E3BE">${esc(ld.comparison)}</small>` : ""}
              <p>${esc(ld.description)}</p>
            </div>`
          : ""
      }`;
  } else {
    const vStart = targetPassage && targetPassage.verseStart;
    const vEnd = (targetPassage && targetPassage.verseEnd) || vStart;
    body.innerHTML = (chObj.verses || [])
      .map(([v, kt, et]) => {
        const isTarget = vStart != null && v >= vStart && v <= vEnd;
        return `
          <div class="scroll-verse-item ${isTarget ? "is-target" : ""}" id="sv-${v}">
            <div class="sv-ko"><span class="sv-num">${v}</span>${annotateLexicon(kt, seenLex)}</div>
            ${state.showWebEn && et ? `<div class="sv-en">${esc(et)}</div>` : ""}
          </div>`;
      })
      .join("");

    if (vStart != null) {
      requestAnimationFrame(() => {
        document.getElementById(`sv-${vStart}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    }
  }

  $("#scrollFerryCount").textContent = eco.total ? `${eco.total}` : "";
  $("#scrollPauseBtn").style.display = docObj.hesitation ? "" : "none";   // 해설을 숨긴 동안은 멈칫 노트 단추도 숨겨요
  const bskUrl = CFG.officialBible ? CFG.officialBible.bskoreaUrl(bookMeta.code, ch) : "#";
  const cbckUrl = CFG.officialBible ? CFG.officialBible.catholicUrl(bookMeta.cbckSlug, ch) : "#";
  $("#scrollOfficialLinks").innerHTML = `
    <a href="${esc(bskUrl)}" target="_blank" rel="noopener">대한성서공회 현대 역본 ↗</a>
    <a href="${esc(cbckUrl)}" target="_blank" rel="noopener">가톨릭 성경 ↗</a>`;

  $$("[data-scroll-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.scrollTab = btn.dataset.scrollTab;
      paintScrollSheet();
    });
  });

  $("#toggleWebBtn")?.addEventListener("click", () => {
    state.showWebEn = !state.showWebEn;
    paintScrollSheet();
  });
}

/* -------------------- 라우터 -------------------- */
async function route() {
  $("#lexPopover").hidden = true;
  const rawHash = decodeURIComponent((location.hash || "").replace(/^#/, ""));
  const searchParams = new URLSearchParams(location.search || "");
  const isInternalHash =
    rawHash === "home" || rawHash.startsWith("journey/") || rawHash.startsWith("book/");
  const rawPassage = !isInternalHash ? searchParams.get("passage") : null;

  if (rawPassage) {
    const parsed = parsePassageParam(rawPassage);
    if (parsed) {
      // 5대 대표 여정의 통장 진입(?passage=GEN.18)인 경우에도 절 범위가 있으면 두루마리 하이라이트로, 없으면 공간 여정이나 두루마리 선택 가능
      await enterChapterScroll(parsed.book, parsed.chapter, parsed);
      return;
    }
  }

  if (rawHash.startsWith("journey/")) {
    const jid = rawHash.slice("journey/".length);
    if (HOLD.journeys) {
      location.replace(JOURNEY_FORWARD[jid] || "#home");
      return;
    }
    await enterJourney(jid);
    return;
  }

  if (rawHash.startsWith("book/")) {
    const parts = rawHash.split("/");
    const code = state.bookAliasMap[(parts[1] || "").toUpperCase()] || parts[1];
    const vp = parts[3] ? parsePassageParam(`${code}.${parts[2]}.${parts[3]}`) : null;
    await enterChapterScroll(code, parts[2] || 1, vp);
    return;
  }

  await enterLobby();
}

/* -------------------- 이벤트 바인딩 & 부트스트랩 -------------------- */
async function init() {
  state.useLocalGateway = location.port === String(CFG.preferLocalGatewayOnPort || "8767");

  const canvas = $("#worldCanvas");
  world = new SensoryWorldEngine(canvas);
  audio = new AcousticAudioEngine();

  const [manifestRes, starRes, canonRes, ecoRes, lexRes] = await Promise.all([
    fetch("assets/manifest.json"),
    fetch("assets/astronomy/bright_stars.json"),
    fetch("data/canon.json"),
    fetch("data/ecosystem-map.json"),
    fetch("data/lexicon.json")
  ]);

  state.manifest = await manifestRes.json();
  state.starData = await starRes.json();
  state.canon = await canonRes.json();
  state.eco = await ecoRes.json();
  state.lexicon = await lexRes.json();

  for (const b of state.canon.books || []) state.bookMap[b.code] = b;
  buildBookAliases();
  if (!HOLD.lexicon) initLexiconIndex(state.lexicon);

  /* 소리 파일은 출처·라이선스를 확인하기 전까지 공개 주소에서는 끄고, 이 컴퓨터의 미리보기에서만 켜요 (2026-11-30) */
  const LOCAL_PREVIEW = /^(127\.0\.0\.1|localhost)$/.test(location.hostname);
  await audio.loadManifest(LOCAL_PREVIEW ? state.manifest : {});
  await world.init(state.manifest, state.starData);
  startConstellationProjectionLoop();

  // 사운드 토글
  const audioBtn = $("#audioToggleBtn");
  if (!LOCAL_PREVIEW) audioBtn.style.display = 'none';
  audioBtn.addEventListener("click", async () => {
    const on = await audio.toggle();
    audioBtn.setAttribute("aria-pressed", String(on));
    $("#audioToggleLabel").textContent = on ? "배경음 끄기" : "배경음 켜기";
  });

  setupCanonFinder();

  $("#closeDrawerBtn").addEventListener("click", closeDrawer);

  // 마우스·터치 3D 패럴랙스 & 보리밭 손끝 바람결 & 별밤 360° 드래그
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  window.addEventListener("pointerdown", (e) => {
    if (e.target.closest("#canonFinder, .frosted-drawer, .scroll-sheet, button, a, input")) return;
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
  });
  window.addEventListener("pointermove", (e) => {
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    world.onPointerMove(e.clientX, e.clientY, dragging, dx, dy);

    if (state.activeView === "journey" && state.activeJourneyId === "ruth-1-2" && dragging) {
      const speed = Math.hypot(dx, dy);
      if (speed > 8) {
        world.triggerWindWave(0.18);
        audio.triggerWindGust(Math.min(1, speed / 45));
      }
    }
  });
  window.addEventListener("pointerup", () => {
    dragging = false;
  });

  // 휠 스크롤 -> 페이지 문서 스크롤이 아니라 3D 카메라 레일 전진 & 2줄 시네마 자막 호흡 전환!
  let wheelLock = 0;
  window.addEventListener(
    "wheel",
    (e) => {
      if (e.target.closest("#canonFinder, .frosted-drawer, .scroll-reading-body, .inline-chapter-grid, .lantern-portals")) return;
      if (state.activeView !== "journey") return;
      e.preventDefault();
      const now = performance.now();
      if (now - wheelLock < 420) return;
      if (Math.abs(e.deltaY) < 14) return;
      wheelLock = now;
      const dir = e.deltaY > 0 ? 1 : -1;
      renderJourneyCaption(state.captionIndex + dir);
    },
    { passive: false }
  );

  // 자막 도트 직접 클릭
  $("#railDots").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-cap-idx]");
    if (btn) renderJourneyCaption(Number(btn.dataset.capIdx));
  });

  // 5대 여정 우하단 반투명 서랍 버튼들
  $("#openDeepStoryBtn").addEventListener("click", () => {
    const j = state.activeJourneyData;
    if (!j) return;
    const html = `
      ${(j.river || [])
        .map(
          (beat) => `
        <div class="drawer-section">
          <small style="color:var(--amber);font-size:0.74rem">${esc(beat.time)} · ${esc(beat.verseRange)}</small>
          <h3>${esc(beat.heading)}</h3>
          ${(beat.paragraphs || []).map((p) => `<p>${esc(p)}</p>`).join("")}
        </div>`
        )
        .join("")}
      ${(j.botanicalNotes || [])
        .map(
          (b) => `
        <div class="living-detail-whisper" style="margin-bottom:12px">
          <small>${esc(b.category)} · ${esc(b.latin)}</small>
          <strong>${esc(b.name)}</strong>
          <p>${esc(b.detail)}</p>
        </div>`
        )
        .join("")}
      <div style="margin-top:16px">
        <a class="ferry-link-card" href="#book/${esc(j.primaryBook)}/${j.primaryChapter}" data-close-drawer="1">
          <small>전권 원문 두루마리</small>
          <strong>${esc(j.passageLabel)} 1절부터 끝절까지 원문 펼쳐 보기 ›</strong>
        </a>
      </div>`;
    openDrawer(j.passageLabel, j.title, html);
  });

  $("#openPauseNoteBtn").addEventListener("click", async () => {
    const j = state.activeJourneyData;
    if (!j) return;
    await audio.playAcousticString(3, true);
    const notes = (j.river || []).filter((b) => b.pauseWhy).map((b) => b.pauseWhy);
    const html = notes
      .map(
        (pw) => `
      <div class="drawer-section">
        <h3>🤔 ${esc(pw.question)}</h3>
        ${(pw.explanation || []).map((p) => `<p>${esc(p)}</p>`).join("")}
        ${
          pw.hunScene
            ? `<a class="ferry-link-card" href="${esc(ecoHref("hun", `?scene=${pw.hunScene}`))}" target="_blank" rel="noopener">
                <small>그림과 질문 노트 연결 ↗</small>
                <strong>이 질문을 두고 함께 대화 나누기</strong>
                <span>판단이나 강요 없이 여러 시선을 살펴보는 질문 노트로 이어집니다.</span>
              </a>`
            : ""
        }
      </div>`
      )
      .join("");
    openDrawer(`${j.passageLabel} · 역사·문학 맥락`, "잠깐, 왜 이렇게 적혀 있을까요?", html);
  });

  $("#openFerryDrawerBtn").addEventListener("click", () => {
    const j = state.activeJourneyData;
    if (!j) return;
    const eco = mergeEcosystemForChapters(j.chapters || []);
    openDrawer(`${j.passageLabel} 연결망`, "여백의 문화·미술·질문 나루터", renderFerryDrawerHtml(eco));
  });

  // 전권 두루마리 리더의 장 선택·멈칫 노트·나루터 버튼
  $("#openChapterPickerBtn").addEventListener("click", () => {
    const grid = $("#inlineChapterGrid");
    const ctx = state.activeChapterCtx;
    if (!ctx) return;
    if (!grid.hidden) {
      grid.hidden = true;
      return;
    }
    const chips = [];
    for (let i = 1; i <= ctx.bookMeta.chapters; i++) {
      chips.push(
        `<a class="ch-num-chip" href="#book/${esc(ctx.bookMeta.code)}/${i}" ${i === ctx.chObj.ch ? 'aria-current="true"' : ""}>${i}</a>`
      );
    }
    grid.innerHTML = chips.join("");
    grid.hidden = false;
  });

  $("#scrollPauseBtn").addEventListener("click", async () => {
    const ctx = state.activeChapterCtx;
    if (!ctx || !ctx.docObj.hesitation) return;
    await audio.playAcousticString(2, true);
    const h = ctx.docObj.hesitation;
    openDrawer(
      `${ctx.bookMeta.ko} ${ctx.chObj.ch}${ctx.bookMeta.unit} · 멈칫 노트`,
      "처음 읽으면 멈칫하거나 낯선 지점",
      `<div class="drawer-section">
        <h3>🤔 ${esc(h.title)}</h3>
        <p>${esc(h.answer)}</p>
        <a class="ferry-link-card" href="${esc(ecoHref("hun", `?scene=${h.hunScene || "inerrancy"}`))}" target="_blank" rel="noopener">
          <small>그림과 질문 노트 연결 ↗</small>
          <strong>${esc(h.hunLabel || "그림과 질문 노트에서 이어 보기")}</strong>
          <span>열린 시선으로 질문을 함께 다루는 이웃 페이지로 연결됩니다.</span>
        </a>
      </div>`
    );
  });

  $("#scrollFerryBtn").addEventListener("click", () => {
    const ctx = state.activeChapterCtx;
    if (!ctx) return;
    openDrawer(
      `${ctx.bookMeta.ko} ${ctx.chObj.ch}${ctx.bookMeta.unit}`,
      "문화·미술·그림과 질문 노트",
      renderFerryDrawerHtml(ctx.eco)
    );
  });

  // 문서 내 위임 클릭 (감각 사전 어휘 / 드로어 닫기 링크)
  document.addEventListener("click", (e) => {
    const lexBtn = e.target.closest("[data-lex-id]");
    if (lexBtn) {
      e.preventDefault();
      openLexPopover(lexBtn.dataset.lexId);
      return;
    }
    if (e.target.closest("[data-close-drawer]")) {
      closeDrawer();
    }
  });
  $("#closeLexPopBtn").addEventListener("click", () => {
    $("#lexPopover").hidden = true;
  });

  window.addEventListener("hashchange", () => {
    if (location.hash && location.search.includes("passage=")) {
      const u = new URL(location.href);
      u.searchParams.delete("passage");
      history.replaceState(null, "", u.pathname + u.search + u.hash);
    }
    route();
  });
  window.addEventListener("popstate", route);

  await route();
}

init();
