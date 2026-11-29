/* 메인 홈(#home) 특집 전시 가로 배너 슬라이드 마운터 (ext/exhibit-home.js)
   - 시안 v2(exhibit-draft.html)의 5개 전시관 슬라이드를 홈 화면에 연결 */
(function () {
  'use strict';

  function buildCandlesSVG() {
    const pts = [];
    for (let i = 0; i < 7; i++) {
      const t = i / 7;
      pts.push([180 + 240 * t + 16, 330 - 220 * t - 14, i < 2]);
      pts.push([660 - 240 * t - 16, 330 - 220 * t - 14, i < 1]);
    }
    pts.push([420, 98, false]);
    return pts.map(([x, y, out]) =>
      `<rect x="${x - 4.5}" y="${y - 34}" width="9" height="34" rx="1.5" fill="#EADBB8"/>` + (out
        ? `<path d="M${x} ${y - 38} q6 -14 -1 -28 q8 8 4 20" stroke="#8a8274" stroke-width="1.3" fill="none" opacity=".55"/>`
        : `<circle cx="${x}" cy="${y - 46}" r="26" fill="url(#exsC5Glow)"/><ellipse cx="${x}" cy="${y - 44}" rx="4" ry="8.5" fill="#FFF3CF"/>`)
    ).join('');
  }

  function renderBannerHTML() {
    return `
      <div class="exs-hd">
        <div>
          <p class="exs-k">특집 전시</p>
          <h2 class="exs-t" id="exsHomeTitle">보고, 느끼고, 잠시 머무는 여섯 전시관</h2>
        </div>
        <span class="exs-count" id="exsHomeCount"><b>01</b> / 06</span>
      </div>

      <div class="exs-view">
        <div class="exs-track" id="exsHomeTrack" tabindex="0" aria-label="특집 전시관. 좌우 화살표 키로 넘길 수 있어요.">

          <article class="exs-sl exs-sl-1 is-on" aria-roledescription="slide" aria-label="1 / 5 밤의 서재">
            <div class="exs-sl-art"><img src="assets/study/augustine-botticelli.jpg" alt="" style="object-position: 62% 28%" loading="lazy"></div>
            <div class="exs-sl-copy">
              <p class="exs-sl-k"><i>제1관</i>밤의 서재</p>
              <h3 class="exs-sl-t">별을 재고, 수를 세고,<br>기도한 사람들</h3>
              <p class="exs-sl-s">과학과 철학의 자리에서 살아간 그리스도인들. 그들의 책상을 등불 아래 펼쳐 봐요.</p>
              <a class="exs-sl-go" href="study/index.html">전시 보기</a>
            </div>
          </article>

          <article class="exs-sl exs-sl-2" aria-roledescription="slide" aria-label="2 / 5 하늘을 잰 성당">
            <div class="exs-sl-art">
              <svg viewBox="0 0 720 430" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                <defs>
                  <linearGradient id="exsM2Ray" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFEBB5" stop-opacity=".95"/><stop offset="1" stop-color="#E7C47E" stop-opacity=".18"/></linearGradient>
                  <radialGradient id="exsM2Spot" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFF4D6"/><stop offset=".45" stop-color="#F0CF86" stop-opacity=".7"/><stop offset="1" stop-color="#C8A86B" stop-opacity="0"/></radialGradient>
                  <radialGradient id="exsM2Hole" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFF6DA"/><stop offset="1" stop-color="#FFF6DA" stop-opacity="0"/></radialGradient>
                </defs>
                <g fill="none" stroke="#8C9BC9" stroke-opacity=".28" stroke-width="1.2">
                  <path d="M120 430 V170 Q120 70 230 40 Q330 14 360 14 Q390 14 490 40 Q600 70 600 170 V430"/>
                  <path d="M200 430 V190 Q200 120 280 92 M520 430 V190 Q520 120 440 92"/>
                  <path d="M280 430 V210 M440 430 V210"/>
                  <path d="M40 430 V230 Q40 150 120 130 M680 430 V230 Q680 150 600 130"/>
                </g>
                <circle cx="300" cy="42" r="22" fill="url(#exsM2Hole)"/>
                <circle cx="300" cy="42" r="3.2" fill="#FFF6DA"/>
                <polygon points="297,42 303,42 584,340 548,340" fill="url(#exsM2Ray)" opacity=".8"/>
                <line x1="150" y1="340" x2="700" y2="340" stroke="#E2C27F" stroke-width="2"/>
                <g stroke="#E2C27F" stroke-opacity=".7" stroke-width="1.2">
                  <line x1="220" y1="332" x2="220" y2="348"/><line x1="320" y1="334" x2="320" y2="346"/><line x1="420" y1="334" x2="420" y2="346"/><line x1="520" y1="334" x2="520" y2="346"/><line x1="680" y1="332" x2="680" y2="348"/>
                </g>
                <ellipse cx="566" cy="340" rx="44" ry="11" fill="url(#exsM2Spot)"/>
              </svg>
            </div>
            <div class="exs-sl-copy">
              <p class="exs-sl-k"><i>제2관</i>하늘을 잰 성당</p>
              <h3 class="exs-sl-t">성당 바닥에<br>햇빛 길을 그은 사람들</h3>
              <p class="exs-sl-s">부활절 날짜를 맞추려 지붕에 구멍을 뚫고, 기도 시간을 지키려 시계를 만들었어요. 신앙 곁에서 자란 과학 이야기예요.</p>
              <a class="exs-sl-go" href="beyond.html#sci-meridian">전시 보기</a>
            </div>
          </article>

          <article class="exs-sl exs-sl-3" aria-roledescription="slide" aria-label="3 / 5 그림 앞의 말씀">
            <div class="exs-sl-art"><img src="exhibit/art/luke_annunciation.jpg" alt="" style="object-position: 40% 45%" loading="lazy"></div>
            <div class="exs-sl-copy">
              <p class="exs-sl-k"><i>제3관</i>그림 앞의 말씀</p>
              <h3 class="exs-sl-t">그림 한 점,<br>말씀 한 구절</h3>
              <p class="exs-sl-s">헨리 오사와 태너의 〈수태고지〉 속으로 천천히 걸어 들어가, 그 장면이 나오는 구절을 함께 읽어 보세요.</p>
              <a class="exs-sl-go" href="exhibit/annunciation.html">전시 보기</a>
            </div>
          </article>

          <article class="exs-sl exs-sl-4 full" aria-roledescription="slide" aria-label="4 / 6 시나이 밤하늘 4K 천구">
            <div class="exs-sl-art"><img src="sinai-sky/assets/sinai_airglow_base.webp" alt="" style="object-position: 55% 42%" loading="lazy"></div>
            <div class="exs-sl-copy">
              <p class="exs-sl-k"><i>제4관</i>시나이 4K 밤하늘</p>
              <h3 class="exs-sl-t">시나이 광야의<br>실측 은하수 아래</h3>
              <p class="exs-sl-s">성 카타리나 화강암 산릉 위로 북위 28.54° 실측 성도가 일주하는 광야의 밤하늘을 전체 화면으로 바라보세요.</p>
              <a class="exs-sl-go" href="sinai-sky/index.html">4K 천구 바라보기</a>
            </div>
            <span class="exs-sl-tag">NASA Gaia·Hipparcos 4K 실측 성도</span>
          </article>

          <article class="exs-sl exs-sl-5" aria-roledescription="slide" aria-label="5 / 6 손끝 체험관">
            <div class="exs-sl-art">
              <svg viewBox="0 0 720 430" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                <defs>
                  <radialGradient id="exsC5Glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFD98A" stop-opacity=".85"/><stop offset="1" stop-color="#FFB347" stop-opacity="0"/></radialGradient>
                  <radialGradient id="exsC5Room" cx=".55" cy=".45" r=".6"><stop offset="0" stop-color="#5a3a1c" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
                </defs>
                <rect width="720" height="430" fill="url(#exsC5Room)"/>
                <g>${buildCandlesSVG()}</g>
                <path d="M180 330 L420 110 L660 330" fill="none" stroke="#7a5532" stroke-width="7" stroke-linejoin="round"/>
                <line x1="420" y1="110" x2="420" y2="372" stroke="#7a5532" stroke-width="7"/>
                <line x1="350" y1="372" x2="490" y2="372" stroke="#7a5532" stroke-width="7" stroke-linecap="round"/>
              </svg>
            </div>
            <div class="exs-sl-copy">
              <p class="exs-sl-k"><i>제5관</i>손끝 체험관</p>
              <h3 class="exs-sl-t">손끝으로 만져 보는<br>빛·소리·기계 실험실</h3>
              <p class="exs-sl-s">테네브레 촛불을 끄고, 스테인드글라스 납선과 자오선·자연과학 물리 도판 20종을 직접 조작해 보세요.</p>
              <a class="exs-sl-go" href="beyond.html">체험관 열기</a>
            </div>
          </article>

          <article class="exs-sl exs-sl-4 full" aria-roledescription="slide" aria-label="6 / 6 별과 모닥불 사이">
            <div class="exs-sl-art"><img src="bible/assets/art/lobby_desert.jpg" alt="" style="object-position: 50% 45%" loading="lazy"></div>
            <div class="exs-sl-copy">
              <p class="exs-sl-k"><i>제6관</i>별과 모닥불 사이</p>
              <h3 class="exs-sl-t">삼천 년 전 밤바람과<br>모닥불이 건네는 말</h3>
              <p class="exs-sl-s">다섯 갈래 3D 성서 시간 여행과 예순여섯 권 두루마리 서가를 고요한 밤바람 소리 속에 거닐어 보세요.</p>
              <a class="exs-sl-go" href="bible/index.html">여정 떠나기</a>
            </div>
            <span class="exs-sl-tag">5대 성경 여정 · 66권 전권 서가</span>
          </article>

        </div>
        <button class="exs-arrow prev" id="exsHomePrev" type="button" aria-label="이전 전시관">←</button>
        <button class="exs-arrow next" id="exsHomeNext" type="button" aria-label="다음 전시관">→</button>
      </div>

      <div class="exs-tabs" id="exsHomeTabs" role="tablist" aria-label="전시관 고르기">
        <button class="exs-tab" type="button" role="tab"><small>제1관</small>밤의 서재</button>
        <button class="exs-tab" type="button" role="tab"><small>제2관</small>하늘을 잰 성당</button>
        <button class="exs-tab" type="button" role="tab"><small>제3관</small>그림 앞의 말씀</button>
        <button class="exs-tab" type="button" role="tab"><small>제4관</small>시나이 밤하늘</button>
        <button class="exs-tab" type="button" role="tab"><small>제5관</small>손끝 체험관</button>
        <button class="exs-tab" type="button" role="tab"><small>제6관</small>별과 모닥불</button>
      </div>`;
  }

  function wireBanner(sec) {
    const track = sec.querySelector('#exsHomeTrack');
    if (!track || track.dataset.wired) return;
    track.dataset.wired = '1';
    const slides = [...track.querySelectorAll('.exs-sl')];
    const tabs = [...sec.querySelectorAll('.exs-tab')];
    const count = sec.querySelector('#exsHomeCount');
    const N = slides.length;
    let cur = 0;
    const pad = n => String(n).padStart(2, '0');
    const w = () => (slides[0] ? slides[0].getBoundingClientRect().width + 16 : 1);

    function sync() {
      const i = Math.max(0, Math.min(N - 1, Math.round(track.scrollLeft / w())));
      cur = i;
      if (count) count.innerHTML = `<b>${pad(i + 1)}</b> / ${pad(N)}`;
      slides.forEach((s, k) => {
        s.classList.toggle('is-on', k === i);
        s.setAttribute('aria-hidden', String(k !== i));
        s.querySelectorAll('a,button').forEach(el => { el.tabIndex = k === i ? 0 : -1; });
      });
      tabs.forEach((t, k) => {
        t.setAttribute('aria-current', String(k === i));
        t.setAttribute('aria-selected', String(k === i));
      });
    }
    function go(i) {
      cur = (i + N) % N;
      track.scrollTo({ left: cur * w(), behavior: 'smooth' });
    }
    const prevBtn = sec.querySelector('#exsHomePrev');
    const nextBtn = sec.querySelector('#exsHomeNext');
    if (prevBtn) prevBtn.onclick = () => go(cur - 1);
    if (nextBtn) nextBtn.onclick = () => go(cur + 1);
    tabs.forEach((t, k) => { t.onclick = () => go(k); });
    track.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1); }
    });
    let st = 0;
    track.addEventListener('scroll', () => { cancelAnimationFrame(st); st = requestAnimationFrame(sync); }, { passive: true });
    window.addEventListener('resize', () => { if (document.body.contains(track)) { track.scrollLeft = cur * w(); sync(); } });
    sync();
  }

  function mountExhibitHome() {
    if (location.hash.startsWith('#hub')) return;
    const front = document.getElementById('front');
    if (!front) return;
    const anchor = document.getElementById('curatedHomeSec') || front;
    let sec = document.getElementById('exhibitHomeSec');
    if (!sec) {
      sec = document.createElement('section');
      sec.id = 'exhibitHomeSec';
      sec.className = 'wrap exs-sec';
      sec.setAttribute('aria-roledescription', 'carousel');
      sec.setAttribute('aria-labelledby', 'exsHomeTitle');
      sec.innerHTML = renderBannerHTML();
      anchor.insertAdjacentElement('afterend', sec);
      wireBanner(sec);
    } else if (anchor.id === 'curatedHomeSec' && sec.previousElementSibling !== anchor) {
      anchor.insertAdjacentElement('afterend', sec);
    }
  }

  // 특집 전시는 이제 '오늘'(홈)이 아니라 '둘러보기' 첫 화면(전시관 탭)에서 보여 줍니다.
  // 그 화면은 explore-hub.js가 아래 두 함수를 불러 그립니다.
  window.ExhibitHome = { renderBannerHTML, wireBanner };

  function boot() {
    const old = document.getElementById('exhibitHomeSec');
    if (old && document.getElementById('front')) old.remove();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
