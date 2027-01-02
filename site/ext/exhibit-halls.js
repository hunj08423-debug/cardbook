/* -*- coding: utf-8 -*-
 * 특집 전시 시안 — 성경 이야기관 · 사람관 · 고고과학관 · 쉼관
 *
 * 둘러보기(#hub)의 기본 전시 화면이에요.
 * ?hall=old 로 돌아가면 예전 화면(여섯 전시관 + 아홉 전시)이 그대로 나와요.
 *
 * 영상은 data/veo-clips.json 에 이름이 올라간 것만 나와요. 없으면 그림을 보여 줘요.
 * 영상과 AI로 그린 그림에는 언제나 작은 'AI 상상도' 표시를 붙여요 (그림을 가리지 않게 작고 옅게).
 * 영상 번호(veo-01 ~ veo-20)는 'Veo 장면' 시트의 번호와 같아요.
 * 오래 걸리는 일을 몇 초로 줄인 영상에는 fast 에 실제 걸리는 시간을 적어요. 그러면 '빨리 감은 장면' 표시가 붙어요.
 *
 * 영상은 처음엔 멈춰 있어요. 마우스를 올리거나 키보드로 고른 장면 하나만 움직이고, 떠나면 첫 장면으로 돌아가요.
 * 휴대폰·태블릿처럼 마우스가 없거나 '움직임 줄이기'를 켠 화면에는 ▶ 단추가 나와요.
 * 장면이나 그림을 누르면 '크게 보기' 화면이 열려요. 영상·그림을 자르지 않고 통째로, 원래 크기보다 크게 늘리지 않고 보여 줘요.
 * 맨 위 배너(BANNER)는 8초마다 넘어가요. 마우스를 올리면 멈추고 그 장면이 움직여요.
 * 성경 이야기관은 목자들의 모닥불(veo-04), 나머지는 각 관의 배너 영상과 첫 장면을 써요.
 *
 * 고화질 판 (2026-12-01): 4K 원본에서 만든 720p · 1440p · 2160p 판을 media.christculture.net(Cloudflare R2 창고)에 두었어요.
 *   영상이 보일 자리의 실제 화소 수(가로 길이 × 화면 배율, 배율은 2까지만 셈)에 맞는 판을 골라요.
 *   사이트 안의 기본 판(장면은 가로 960, 배너는 1920)으로 충분하면 기본 판을 그대로 써요.
 *   데이터 절약 모드나 느린 연결(2G·3G)에서는 기본 판만 써요. 창고 파일을 못 열면 기본 판으로 돌아가요.
 *   '크게 보기'에서 전체 화면 단추를 누르면 그 화면에 맞는 판으로 바꿔요(AI 상상도 표시도 함께 커져요).
 *   창고 주소와 판 목록은 data/veo-clips.json 의 hd, 영상마다 쓰는 이름은 clips.*.hd 와 아래 BANNER 의 hd 예요.
 *   원본이 1080p라서 판이 다른 영상은 hd.tiersFor 에 그 영상의 판 목록을 따로 적어요(예: veo-18 은 720·1080).
 * 소리와 원본 길이 (2026-12-01): '크게 보기'는 언제나 창고의 큰 판(720p 이상)을 써요. 큰 판에는 Veo가 함께 만든 소리가 들어 있고,
 *   그대로 자른 영상(21~25번)은 원본 길이 그대로예요. 카드 위에서 움직이는 작은 영상은 지금처럼 짧고 조용해요.
 *   소리는 '크게 보기'의 스피커 단추를 눌러야 나요(처음엔 꺼져 있어요). 한 번 켜면 다음 장면으로 넘겨도 켜져 있어요.
 *   소리가 있는 영상은 clips.*.sound 가 true 예요.
 */
(function () {
  'use strict';

  const IMG = 'img/halls/';
  const CLIPS_URL = 'data/veo-clips.json?v=20261231.7';
  // 카드 목록은 data/exhibits.json 한 곳에 모아 두었어요 (2026-11-30).
  // explore-hub.js 가 이 파일보다 먼저 목록 파일을 읽어 window.EXHIBIT_DATA 에 넣어 둬요.
  // 카드를 고치거나 더할 때는 data/exhibits.json 만 고치면 돼요.
  const DATA = (window.EXHIBIT_DATA && Array.isArray(window.EXHIBIT_DATA.items)) ? window.EXHIBIT_DATA.items : [];
  const pick = (hall, group) => DATA.filter(it => it.hall === hall && it.group === group);
  const PEOPLE_OPEN = pick('people', 'open');   // 사람관: 열린 서재
  const PEOPLE_SOON = pick('people', 'soon');   // 사람관: 곧 열릴 서재
  const ARCH_LABS = pick('arch', 'labs');       // 고고과학관: 손으로 움직여 보기
  const ARCH_SCENES = pick('arch', 'scenes');   // 고고과학관: 장면과 그림
  // 2026-12-28 지훈님 요청 · 둘러보기에 ‘성경 이야기관’이 들어오면서, 이름이 같은 쉼관의 옛 ‘별과 모닥불 사이’(journey) 칸은 둘러보기에서 내려요.
  //   이름이 같은 곳이 둘이면 헷갈려서예요. 전체 보기(exhibits.html)에는 남아 새 이야기(stories/)로 이어지고, bible/ 의 옛 다섯 장면은 지우지 않아요.
  const REST = pick('rest', 'rest').filter(it => it.id !== 'journey');   // 쉼관

  // 첫 화면에는 묶음마다 몇 개만 보여요 (2026-11-30). 나머지는 '전체 보기'(exhibits.html)에 성경 순서로 모두 나와요.
  // 고르는 법: 목록 파일에서 카드에 hub: 1, 2, 3… 을 적으면 그 순서로 먼저 나오고, 남는 자리는 목록 순서대로 채워요.
  const LIMIT = Object.assign({ open: 6, soon: 3, labs: 6, scenes: 6, rest: 6 }, (window.EXHIBIT_DATA && window.EXHIBIT_DATA.hubLimit) || {});
  function hubPick(list, group) {
    const pinned = list.filter(it => it.hub).sort((a, b) => a.hub - b.hub);
    return pinned.concat(list.filter(it => !it.hub)).slice(0, LIMIT[group] || 6);
  }
  const hallCount = hall => DATA.filter(it => it.hall === hall).length;

  // ── 맨 위 배너: 아래 전시관 순서와 같아요 ──
  const KO_NUM = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉'];
  const places = n => (KO_NUM[n] ? KO_NUM[n] + ' 곳' : n + '곳');
  const BANNER = [
    {
      hall: 'story', name: '성경 이야기관', img: 'media/veo/veo-04b.webp', pcPoster: 'banner-story', clip: 'media/veo/veo-04b.mp4', hd: 'veo-04', clipWidth: 960,
      // 첫 배너는 영상 목록이 도착하기 전에도 바로 재생할 수 있게 두 주소를 둔다.
      pcVideo: { full: 'media/veo/banner-story-1080.mp4', large: 'https://media.christculture.net/veo/veo-04-1440.mp4' },
      alt: '별이 가득한 밤하늘 아래, 들판에 모닥불이 타고 있어요.',
      cap: '밤새 양을 지키던 목자들은 무슨 소식을 들었을까요?',
      chip: '별과 모닥불 사이',
      title: '물건으로 만나는 성경 이야기'
    },
    {
      hall: 'people', name: '사람관', img: 'banner-people.webp', big: 'banner-people-2560.webp', clip: 'media/veo/banner-people-1080.mp4', hd: 'banner-people',
      alt: '촛불 하나를 켜 둔 옛 서재의 책상. 봉인한 편지와 깃펜, 톱니바퀴가 든 상자가 놓여 있어요.',
      cap: '밤늦도록 촛불이 꺼지지 않던 서재. 그들은 무엇을 고민했을까요?',
      chip: `서재 ${places(PEOPLE_OPEN.length)}이 열려 있어요`,
      title: '질문을 멈추지 않은 그리스도인들'
    },
    {
      hall: 'arch', name: '고고과학관', img: 'banner-arch.webp', big: 'banner-arch-2560.webp', clip: 'media/veo/banner-arch-1080.mp4', hd: 'banner-arch',
      alt: '돌 분향단의 숯불 위에서 유향이 녹으며 하얀 연기가 피어올라요.',
      cap: '숯불 위에서 녹는 유향. 동방 박사들이 가져온 바로 그 향이에요.',
      chip: '꾸미는 중',
      title: '성경 속 물건이 움직이던 모습'
    },
    {
      hall: 'rest', name: '쉼관', img: 'banner-rest.webp', big: 'banner-rest-2560.webp', clip: 'media/veo/banner-rest-1080.mp4', hd: 'banner-rest', pos: '50% 72%',
      alt: '안개 낀 새벽 호숫가. 조약돌 위 숯불 곁에 생선 두 마리와 둥근 빵이 놓여 있어요.',
      cap: '새벽 호숫가의 숯불과 생선. 설명 없이 바라만 봐도 좋아요.',
      chip: '그림과 밤하늘',
      title: '잠시 쉬어 가는 그림과 풍경'
    }
  ];

  const ICON_PLAY = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M8 5.6v12.8L18.6 12z" fill="currentColor"/></svg>';
  const ICON_PAUSE = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M7 5.5h3.6v13H7zm6.4 0H17v13h-3.6z" fill="currentColor"/></svg>';
  const ICON_ZOOM = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M14 4h6v6M10 20H4v-6M20 4l-6.5 6.5M4 20l6.5-6.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_CLOSE = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
  const ICON_PREV = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path d="M14.5 5.5 8 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_FS = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_FS_EXIT = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_SND_OFF = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M4 9.5h3.2L12 5.6v12.8l-4.8-3.9H4z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  const ICON_SND_ON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M4 9.5h3.2L12 5.6v12.8l-4.8-3.9H4z" fill="currentColor"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.6a7.6 7.6 0 0 1 0 10.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  const ICON_NEXT = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path d="M9.5 5.5 16 12l-6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const imgSrc = p => (p && p.indexOf('/') >= 0 ? p : IMG + p);

  function mediaHTML(it, badge, small) {
    const cls = 'xh-media' + (it.fit === 'contain' ? ' is-contain' : '') + (it.dark ? ' is-dark' : '') + (small ? ' is-small' : '');
    const clip = (it.clip ? ` data-clip="${esc(it.clip)}"` : '') + (it.clip && it.fast ? ` data-fast="${esc(it.fast)}"` : '') +
      (it.big ? ` data-big="${esc(imgSrc(it.big))}" data-big-w="${esc(it.bigW || '')}" data-big-h="${esc(it.bigH || '')}"` : '');
    const img = it.img
      ? `<img src="${esc(imgSrc(it.img))}" alt="${esc(it.alt || '')}" loading="lazy" decoding="async" width="${esc(it.iw || 640)}" height="${esc(it.ih || 360)}">`
      : `<span class="xh-media-ph" aria-hidden="true"></span>`;
    const tags = (badge ? `<span class="xh-badge">${esc(badge)}</span>` : '') +
      (it.ai ? '<span class="xh-ai">AI 상상도</span>' : '') +
      (it.face ? `<span class="xh-face"><img src="${esc(imgSrc(it.face))}" alt="" loading="lazy" decoding="async" width="128" height="128"></span>` : '');
    return it.href
      ? `<a class="${cls}" href="${esc(it.href)}" tabindex="-1" aria-hidden="true"${clip}>${img}${tags}</a>`
      : `<div class="${cls}"${clip}>${img}${tags}</div>`;
  }

  function scenesHTML(list) {
    return `<ul class="xh-scenes" aria-label="다섯 장면">${list.map(s => `
      <li><a class="xh-scene" href="${esc(s.href)}">
        ${mediaHTML({ img: s.img, alt: s.alt, fit: "contain", clip: s.clip }, '', true)}
        <span class="xh-scene-t">${esc(s.t)}</span>
        <span class="xh-scene-r">${esc(s.ref)}</span>
      </a></li>`).join('')}
    </ul>`;
  }

  function cardHTML(it, opt) {
    opt = opt || {};
    const title = it.href ? `<a href="${esc(it.href)}">${esc(it.title)}</a>` : esc(it.title);
    const links = [];
    if (it.href && it.go) links.push(`<a class="xh-go" href="${esc(it.href)}">${esc(it.go)} <span aria-hidden="true">→</span></a>`);
    if (it.tryHref) {
      const label = esc(it.tryLabel || '직접 해 보기').replace(/ · 시뮬레이터$/, '<span class="xh-sim"> · 시뮬레이터</span>');
      links.push(`<a class="xh-try" href="${esc(it.tryHref)}">${label}</a>`);
    }
    // 이미 재생 중인 단일 영상의 링크는 반복하지 않아요. 실물 사진은 전시 안의 출처로 연결해요.
    if (it.films && (!it.clip || it.films > 1)) {
      const label = it.films > 1 ? `영상 ${it.films}편 모두 보기` : '영상 보기';
      links.push(`<a class="xh-try" href="${esc(it.href)}#film">${esc(label)}</a>`);
    }
    if (it.photoBy) links.push('<a class="xh-try xh-credit" href="' + esc(it.href) + '#photos">실물 사진 출처 · ' + esc(it.photoBy) + '</a>');
    const cls = 'xh-card' + (opt.compact ? ' is-compact' : '') + (it.wide ? ' is-wide' : '');
    return `<article class="${cls}" data-id="${esc(it.id || '')}">
      ${it.scenes ? '' : mediaHTML(it, opt.badge)}
      <div class="xh-body">
        <h5 class="xh-title">${title}</h5>
        ${it.meta ? `<p class="xh-meta">${esc(it.meta)}</p>` : ''}
        ${it.what ? `<p class="xh-what">${esc(it.what)}</p>` : ''}
        ${it.story ? `<p class="xh-story">${esc(it.story)}</p>` : ''}
        ${it.ref ? `<p class="xh-ref">${esc(it.ref)}</p>` : ''}
        ${links.length ? `<p class="xh-links">${links.join('')}</p>` : ''}
      </div>
      ${it.scenes ? scenesHTML(it.scenes) : ''}
    </article>`;
  }

  function groupHTML(title, note) {
    return `<h4 class="xh-group">${esc(title)}${note ? `<span class="xh-note">${esc(note)}</span>` : ''}</h4>`;
  }

  // 관마다 맨 끝의 '전체 보기' 단추 (2026-11-30)
  function moreHTML(hall, name) {
    const n = hallCount(hall);
    return n ? `<p class="xh-more"><a href="exhibits.html#${hall}">${esc(name)} 전체 보기 <small>${n}개</small> <span aria-hidden="true">→</span></a></p>` : '';
  }

  function hallHTML(key, name, tag, intro, body, badge) {
    return `<section class="xh-hall xh-${key}" id="xh-${key}" aria-labelledby="xh-${key}-t">
      <header class="xh-hall-head">
        <h3 class="xh-hall-name" id="xh-${key}-t">${esc(name)}${badge ? ` <span class="xh-hall-badge">${esc(badge)}</span>` : ''}</h3>
        <a class="xh-list-open" href="exhibits.html#${key}" aria-label="${esc(name)} 전체 목록">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11"/></svg>전체 목록
        </a>
        <p class="xh-hall-tag">${esc(tag)}</p>
        <p class="xh-hall-intro">${esc(intro)}</p>
      </header>
      ${body}
    </section>`;
  }

  // 영상 목록은 선택 사항이에요. 공개 전시의 순서는 전시 데이터로만 정해요.
  const published = it => it.status !== '준비 중' && (it.always || it.img || it.href);
  function sceneCardsHTML() {
    return hubPick(ARCH_SCENES.filter(published), 'scenes').map(s => cardHTML(s, { compact: true })).join('');
  }

  function makingHTML() {
    const left = ARCH_SCENES.filter(s => !published(s));
    if (!left.length) return '';
    return `<p class="xh-making"><span class="xh-making-k">만들고 있어요</span>${left.map(s => `<span class="xh-chip">${esc(s.title)}</span>`).join('')}</p>`;
  }

  const pcBanner = () => media('(min-width: 761px) and (pointer: fine)') && !slowNet();

  // 모닥불은 640px 카드용 표지와 PC 배너용 표지를 구분한다.
  function bannerSources(b) {
    if (b.pcPoster && pcBanner()) {
      const set = [1280, 1920, 2560].map(w => imgSrc(b.pcPoster + '-' + w + '.webp') + ' ' + w + 'w');
      return ` srcset="${esc(set.join(', '))}" sizes="(min-width: 1080px) 1048px, calc(100vw - 32px)" data-pc-poster`;
    }
    return b.big ? ` srcset="${esc(imgSrc(b.img))} 1280w, ${esc(imgSrc(b.big))} 2560w" sizes="(min-width: 1360px) 1300px, 100vw"` : '';
  }

  function bannerHTML() {
    const n = BANNER.length;
    const slides = BANNER.map((b, i) => `
        <div class="xh-bn-slide xh-${b.hall}${i ? '' : ' is-on'}" ${i ? 'inert' : ''} role="group" aria-roledescription="슬라이드" aria-label="${i + 1} / ${n} · ${esc(b.name)}"${b.pos ? ` style="--bn-pos:${esc(b.pos)}"` : ''}>
          <div class="xh-bn-media" data-bn-clip="${esc(b.clip)}" data-bn-hd="${esc(b.hd || '')}">
            <img src="${esc(imgSrc(b.img))}"${bannerSources(b)} alt="${esc(b.alt)}" width="1280" height="720" decoding="async"${i ? '' : ' fetchpriority="high"'}>
            <span class="xh-ai">AI 상상도</span>
            <p class="xh-bn-cap">${esc(b.cap)}</p>
          </div>
          <div class="xh-bn-info">
            <div class="xh-bn-txt">
              <span class="xh-bn-chip"><span class="xh-bn-name">${esc(b.name)} · </span>${esc(b.chip)}</span>
              <p class="xh-bn-title">${esc(b.title)}</p>
            </div>
            <button type="button" class="xh-bn-go" data-xh-jump="xh-${b.hall}">${esc(b.name)} 둘러보기 <span aria-hidden="true">→</span></button>
          </div>
        </div>`).join('');
    const bars = BANNER.map((b, i) => `<button type="button" class="xh-bn-bar xh-${b.hall}${i ? '' : ' is-on'}" data-bn-go="${i}" aria-label="${esc(b.name)} 보기" aria-current="${i ? 'false' : 'true'}">
      <span class="xh-bn-label">${esc(b.name)}</span><span class="xh-bn-track"><i></i></span>
    </button>`).join('');
    return `<section class="xh-bn" data-xh-banner aria-roledescription="넘겨 보는 배너" aria-label="특집 전시관 ${places(n)}">
        <div class="xh-bn-ctrl">
          <button type="button" class="xh-bn-pause" data-bn-pause hidden></button>
          <div class="xh-bn-bars" role="group" aria-label="전시관 고르기">${bars}</div>
          <button type="button" class="xh-bn-nav is-prev" data-bn-prev aria-label="이전 전시관">${ICON_PREV}</button>
          <button type="button" class="xh-bn-nav is-next" data-bn-next aria-label="다음 전시관">${ICON_NEXT}</button>
        </div>
        <div class="xh-bn-stack" aria-live="off">${slides}
        </div>
      </section>`;
  }

  function renderHTML() {
    const people = hallHTML('people', '사람관', '믿으면서도 묻고 따진 사람들',
      '과학자이자 철학자였던 그리스도인들의 서재예요. 무엇을 알아냈는지와 함께, 무엇 때문에 밤새 고민했는지도 만나 봐요.',
      '<p class="xh-hint" data-xh-hint hidden></p>' +
      groupHTML('열린 서재') +
      `<div class="xh-grid">${hubPick(PEOPLE_OPEN, 'open').map(it => cardHTML(it)).join('')}</div>` +
      // '미리 해 보기' 실험이 남아 있을 때만 안내 글을 붙여요 (2026-12-06, 케플러·카시니·보일 서재를 열면서)
      (!PEOPLE_SOON.length ? '' : groupHTML('곧 열릴 서재', PEOPLE_SOON.some(it => it.tryHref) ? '‘미리 해 보기’ 실험은 화면 속 설명이 아직 어려워요.' : '') +
        `<div class="xh-grid is-compact">${hubPick(PEOPLE_SOON, 'soon').map(it => cardHTML(it, { compact: true, badge: '준비 중' })).join('')}</div>`) +
      moreHTML('people', '사람관'));

    const arch = hallHTML('arch', '고고과학관', '성경 속 물건은 어떻게 움직였을까',
      '가죽 부대, 기름틀, 맷돌, 배… 성경에 나오는 물건과 기술을 눈으로 보고 손으로 움직여 봐요.',
      groupHTML('손으로 움직여 보기', '실험 화면 속 설명은 아직 어른 말투예요. 쉬운 말로 고치고 숫자도 다시 확인하는 중이에요.') +
      `<div class="xh-grid" data-xh-labs>${hubPick(ARCH_LABS, 'labs').map(it => cardHTML(it, { compact: true })).join('')}</div>` +
      groupHTML('장면과 그림') +
      `<div class="xh-grid is-compact is-scenes" data-xh-scenes>${sceneCardsHTML()}</div>` +
      '<div data-xh-continuation></div>' +
      `<div data-xh-making>${makingHTML()}</div>` +
      moreHTML('arch', '고고과학관'), '꾸미는 중');

    const rest = hallHTML('rest', '쉼관', '천천히 보고 쉬어 가는 곳',
      '그림 한 점, 광야의 밤하늘, 성경 속 풍경. 설명을 다 읽지 않아도 괜찮아요.',
      `<div class="xh-grid is-two">${hubPick(REST, 'rest').map(it => cardHTML(it)).join('')}</div>` +
      moreHTML('rest', '쉼관'));

    // 2026-12-28 지훈님 요청 · 둘러보기의 첫 방은 ‘성경 이야기관’이에요. 방의 속(물건 그림 · 한 줄 · 단추)은 stories/band.js 가 아래 빈 자리(data-byeol="방")를 찾아 채워요.
    //   band.js 를 못 불러오면 빈 자리만 남고 다른 관은 그대로 나와요. 그래서 위 제목도 ‘성경 · 사람 · 옛 기술 · 쉼’으로 바꿨어요.
    return `<div class="xh" data-xh-root>
      <header class="xh-head">
        <p class="xh-kicker">특집 전시 <span class="xh-draft">시안</span></p>
        <h2 class="xh-h">성경 · 사람 · 옛 기술 · 쉼</h2>
      </header>
      ${bannerHTML()}
      <div data-byeol="방"></div>
      ${people}
      ${arch}
      ${rest}
      <footer class="xh-foot">
        <p>체험과 그림 해설 47가지는 전시관 대신, 그 이야기가 담긴 카드 안에서 만나도록 옮기는 중이에요.</p>
        <p class="xh-foot-ai">스테노의 서재는 ChatGPT 이미지로 만든 표지에 촛불의 움직임을 더했어요. 다른 ‘AI 상상도’ 영상은 Google Veo로 만들었어요.</p>
      </footer>
    </div>`;
  }

  // ── 영상: 처음엔 멈춰 있고, 마우스를 올린 장면 하나만 움직여요 ──
  function loadClips() {
    return fetch(CLIPS_URL, { cache: 'no-cache' })
      .then(r => (r.ok ? r.json() : {}))
      .then(j => {
        HD = (j && j.hd && typeof j.hd.base === 'string' && j.hd.base) ? j.hd : null;
        return (j && j.clips && typeof j.clips === 'object' ? j.clips : {});
      })
      .catch(() => ({}));
  }

  function media(q) {
    try { return window.matchMedia(q).matches; } catch (e) { return false; }
  }
  const reduceMotion = () => media('(prefers-reduced-motion: reduce)');
  const compactView = () => media('(max-width: 760px)');

  function playSafe(v) {
    v._xhWant = true;
    try { const p = v.play(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
  }

  // ── 고화질 판 고르기 (2026-12-01) ──
  let HD = null;                                        // data/veo-clips.json 의 hd: { base, tiers, tiersFor }
  const TIER_W = { 720: 1280, 1080: 1920, 1440: 2560, 2160: 3840 }; // 판마다 가로 화소 수
  const DPR = () => Math.min(window.devicePixelRatio || 1, 2);
  function slowNet() {
    const c = navigator.connection;
    return !!(c && (c.saveData || /(^|-)(2g|3g)$/.test(c.effectiveType || '')));
  }
  // key: 'veo-01' 같은 이름 · need: 필요한 가로 화소 수 · baseW: 사이트 안 기본 판의 가로 화소 수
  // 기본 판으로 충분하거나 고를 판이 없으면 null 이에요.
  function hdPick(key, need, baseW) {
    baseW = baseW || 960;
    if (!HD || !key || slowNet() || !(need > baseW * 1.05)) return null;
    const own = HD.tiersFor && HD.tiersFor[key];          // 이 영상만 판이 다르면 그 목록을 써요
    const tiers = (Array.isArray(own) ? own : Array.isArray(HD.tiers) ? HD.tiers : []).filter(t => TIER_W[t]).sort((a, b) => a - b);
    if (!tiers.length) return null;
    let t = tiers[tiers.length - 1];
    for (const x of tiers) if (TIER_W[x] >= need * 0.95) { t = x; break; }
    if (TIER_W[t] <= baseW) return null;
    return { src: HD.base + key + '-' + t + '.mp4', w: TIER_W[t], h: Math.round(TIER_W[t] * 9 / 16) };
  }
  function cssW(el, dflt) {
    const r = el && el.getBoundingClientRect ? el.getBoundingClientRect() : null;
    return (r && r.width) || dflt;
  }

  // base: 사이트 안의 기본 판. src 가 창고(R2)의 고화질 판인데 열리지 않으면 기본 판으로 바꿔요.
  // 이 처리를 다른 오류 처리보다 먼저 붙여서, 바꿀 수 있을 때는 영상을 지우지 않게 해요.
  function newVideo(src, poster, cls, base) {
    const v = document.createElement('video');
    v.className = cls;
    v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'none';
    v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true');
    v.disablePictureInPicture = true;
    if (poster) v.poster = poster;
    v._xhBase = base || '';
    v.addEventListener('error', e => {
      const b = v._xhBase;
      if (!b || v.getAttribute('src') === b) return;
      e.stopImmediatePropagation();
      v.src = b;
      if (v._xhWant) playSafe(v);
    });
    v.src = src;
    return v;
  }

  // 전체 화면처럼 더 큰 자리에서는 더 큰 판으로 바꿔요. 보던 곳에서 이어서 재생해요.
  function upgrade(v, clip, need) {
    const hd = clip && hdPick(clip.hd, need, clip.w || 960);
    if (!hd || v.getAttribute('src') === hd.src || (v.videoWidth || 0) >= hd.w) return;
    const t = v.currentTime || 0, go = !v.paused || v._xhWant;
    v._xhBase = clip.src;
    v.addEventListener('loadedmetadata', () => { try { v.currentTime = t; } catch (e) {} }, { once: true });
    v.src = hd.src;
    if (go) playSafe(v);
  }

  // 한 번에 한 장면만 움직여요.
  // 마우스: 올리면(0.14초 뒤) 움직이고, 떠나면 멈춘 뒤 첫 장면으로 돌아가요. 키보드로 고를 때도 같아요.
  // 마우스가 없는 화면과 '움직임 줄이기': 제자리에서는 움직이지 않고, 누르면 열리는 '크게 보기'에서 봐요.
  function makePlayer(root) {
    const tap = reduceMotion() || media('(hover: none)');
    root.classList.toggle('is-tap', tap);
    let cur = null, wait = 0;
    const io = ('IntersectionObserver' in window)
      ? new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting && e.target === cur) stop(e.target, false); }))
      : null;

    function play(v) {
      if (!v || !v.isConnected) return;
      if (cur && cur !== v) stop(cur, true);
      cur = v;
      playSafe(v);
    }
    function stop(v, rewind) {
      if (!v) return;
      v._xhWant = false;
      try { v.pause(); } catch (e) {}
      v.classList.remove('is-playing');
      if (rewind) {
        const back = () => { if (v.paused) { try { v.currentTime = 0; } catch (e) {} } };
        if (v.classList.contains('xh-bn-video')) setTimeout(back, 380); else back();
      }
      if (cur === v) cur = null;
    }
    function track(v) {
      v.addEventListener('playing', () => { if (v === cur) v.classList.add('is-playing'); });
      if (io) io.observe(v);
    }
    function hoverable(target, getV) {
      if (tap) return;
      target.addEventListener('pointerenter', e => {
        if (e.pointerType === 'touch') return;
        clearTimeout(wait);
        wait = setTimeout(() => play(getV()), 140);
      });
      target.addEventListener('pointerleave', e => {
        if (e.pointerType === 'touch') return;
        clearTimeout(wait);
        const v = getV();
        if (v && v === cur) stop(v, true);
      });
      target.addEventListener('focusin', e => {
        let kb = true;
        try { kb = e.target.matches(':focus-visible'); } catch (err) {}
        if (kb) play(getV());
      });
      target.addEventListener('focusout', e => {
        if (target.contains(e.relatedTarget)) return;
        const v = getV();
        if (v && v === cur) stop(v, true);
      });
    }
    function halt() { clearTimeout(wait); if (cur) stop(cur, true); }
    return { tap, play, stop, track, hoverable, halt };
  }

  function mountClip(mediaEl, clip, player) {
    if (!clip || !clip.src || mediaEl.querySelector('video')) return null;
    const hd = hdPick(clip.hd, cssW(mediaEl, 360) * DPR(), clip.w || 960);
    const v = newVideo(hd ? hd.src : clip.src, clip.poster, 'xh-video', hd ? clip.src : '');
    if (clip.position) v.style.objectPosition = clip.position;
    const stillAI = !!mediaEl.querySelector('.xh-ai');
    if (stillAI) mediaEl.dataset.stillAi = '1';
    v.addEventListener('error', () => {
      v.remove();
      mediaEl.classList.remove('has-clip');
      if (!stillAI) mediaEl.querySelector('.xh-ai')?.remove();
      mediaEl.querySelector('.xh-ff')?.remove();
      mediaEl.closest('.xh-card')?.querySelector('.xh-fast')?.remove();
    });
    mediaEl.insertBefore(v, mediaEl.querySelector('.xh-badge, .xh-ai'));
    mediaEl.classList.add('has-clip');
    if (!mediaEl.querySelector('.xh-ai')) {
      const tag = document.createElement('span');
      tag.className = 'xh-ai'; tag.textContent = 'AI 상상도';
      mediaEl.appendChild(tag);
    }
    const fast = mediaEl.getAttribute('data-fast');
    if (fast) {
      const ff = document.createElement('span');
      ff.className = 'xh-ff'; ff.textContent = '빨리 감은 장면';
      mediaEl.appendChild(ff);
      const card = mediaEl.closest('.xh-card');
      const body = card && card.querySelector('.xh-body');
      if (body && !body.querySelector('.xh-fast')) {
        const p = document.createElement('p');
        p.className = 'xh-fast'; p.textContent = '빨리 감은 장면이에요. ' + fast;
        const after = body.querySelector('.xh-what') || body.querySelector('.xh-title');
        after.insertAdjacentElement('afterend', p);
      }
    }
    player.track(v);
    // 장면 줄(쉼관)은 그 칸, 나머지는 카드 전체가 마우스를 올리는 자리예요
    const li = mediaEl.closest('.xh-scenes > li');
    const host = li || mediaEl.closest('.xh-card');
    if (host) player.hoverable(host, () => v);
    return v;
  }

  // PC의 대표 전시 순서를 유지하고, 휴대폰에서는 같은 순서 뒤에 나머지를 이어요.
  // 목록, 슬라이드, 크게 보기에서 같은 카드들을 같은 순서로 읽어요.
  function completeArchDeck(root) {
    const tail = root.querySelector('[data-xh-continuation]');
    if (!tail) return;
    const arch = tail.closest('.xh-hall');
    const shown = new Set(Array.from(arch.querySelectorAll('.xh-card'), card => card.dataset.id));
    for (const group of ['labs', 'scenes']) {
      const items = pick('arch', group).filter(it => !shown.has(it.id) && published(it));
      if (!items.length) continue;
      const grid = document.createElement('div');
      grid.className = 'xh-grid';
      grid.dataset.continues = group;
      grid.innerHTML = items.map(it => cardHTML(it, { compact: true })).join('');
      tail.appendChild(grid);
    }
  }

  function applyClips(root, clips, player) {
    // 이미 고른 카드, 펼친 목록과 상세창의 노드를 교체하지 않아요.
    for (const it of ARCH_LABS) {
      const clip = it.hubClip && clips[it.hubClip];
      if (!clip?.src || !clip.poster || !clip.alt) continue;
      const card = root.querySelector('#xh-arch [data-id="' + CSS.escape(it.id) + '"]');
      const m = card?.querySelector('.xh-media');
      const photo = m?.querySelector('img');
      if (!photo) continue;
      // 새 포스터가 로드되는 동안에도 기존 실물 사진 위에 AI 배지가 겹치지 않게 해요.
      const img = new Image();
      img.loading = 'lazy';
      m.dataset.clip = it.hubClip;
      m.classList.remove('is-contain');
      img.src = clip.poster;
      img.alt = clip.alt;
      photo.replaceWith(img);
      img.style.objectPosition = clip.position || 'center';
      m.insertAdjacentHTML('beforeend', '<span class="xh-ai">AI 상상도</span>');
      const meta = card.querySelector('.xh-meta');
      if (meta) meta.textContent = [it.era, it.place].filter(Boolean).join(' · ');
      if (it.films === 1) card.querySelector('a[href$="#film"]')?.remove();
    }
    let count = 0;
    root.querySelectorAll('[data-clip]').forEach(m => {
      if (mountClip(m, clips[m.getAttribute('data-clip')], player)) count++;
    });
    wireZoom(root, clips, player);
    const hint = root.querySelector('[data-xh-hint]');
    if (hint && count) {
      hint.textContent = player.tap
        ? '장면과 그림을 누르면 큰 화면에서 움직여요.'
        : '장면에 마우스를 올리면 그 자리에서 움직이고, 누르면 큰 화면으로 볼 수 있어요.';
      hint.hidden = false;
    }
  }

  // ── 크게 보기: 장면이나 그림을 누르면 큰 화면으로 열려요 ──
  // 영상·그림은 자르지 않고 통째로 보여 주고, 원래 크기(영상은 가로 960, 원화는 그 그림의 크기)보다 크게 늘리지 않아요.
  // 같은 묶음(장면과 그림, 다섯 장면, 열린 서재…) 안에서 ‹ › 나 화살표 키로 넘겨 볼 수 있어요.
  function wireZoom(root, clips, player) {
    const viewer = getViewer(player);
    root.querySelectorAll('.xh-media').forEach(m => {
      const key = m.getAttribute('data-clip');
      const clip = key && m.classList.contains('has-clip') ? clips[key] : null;
      if (m._xhWired) {
        if (clip) {
          m._xhClip = clip;
          m.setAttribute('data-zoom', '');
          m.parentElement.querySelector('.xh-zoom')?.classList.remove('is-mobile-only');
        }
        return;
      }
      const li = m.closest('.xh-scenes > li');
      const host = li || m.closest('.xh-card');
      if (!host) return;
      // 작은 화면에서는 영상이 없는 그림도 같은 목록에서 소개와 링크를 열어요.
      const onlySmall = !clip && !m.hasAttribute('data-big');
      if (onlySmall && (li || !m.querySelector(':scope > img'))) return;
      if (!onlySmall) m.setAttribute('data-zoom', '');
      if (!li) host.classList.add('has-preview');
      m._xhWired = true;
      m._xhClip = clip || null;
      m.addEventListener('click', e => {
        if (!m.hasAttribute('data-zoom') && !compactView()) return;
        e.preventDefault(); viewer.open(m);
      });
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'xh-zoom' + (onlySmall ? ' is-mobile-only' : '');
      const title = host.querySelector('.xh-title, .xh-scene-t')?.textContent || '';
      b.setAttribute('aria-label', title + ' 자세히 보기');
      b.setAttribute('aria-haspopup', 'dialog');
      b.innerHTML = ICON_ZOOM;
      b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); viewer.open(m, b); });
      host.insertBefore(b, li ? null : m.nextSibling);
      // 작은 화면에서는 제목 링크가 설명까지 덮어 사진과 같은 상세 화면을 열어요.
      const link = !li && host.querySelector('.xh-title a');
      if (link) link.addEventListener('click', e => {
        if (!compactView() || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        viewer.open(m, link);
      });
    });
  }

  let VIEWER = null;
  function getViewer(p0) {
    if (VIEWER) { VIEWER.use(p0); return VIEWER; }
    const dlg = document.createElement('dialog');
    dlg.className = 'xh-lb';
    dlg.setAttribute('aria-labelledby', 'xhLbTitle');
    dlg.innerHTML = `
      <div class="xh-lb-in" data-lb-in>
        <figure class="xh-lb-fig">
          <div class="xh-lb-stage" data-lb-stage></div>
          <figcaption class="xh-lb-cap">
            <p class="xh-lb-k" data-lb-k></p>
            <h3 class="xh-lb-t" id="xhLbTitle" data-lb-t></h3>
            <p class="xh-lb-meta" data-lb-meta></p>
            <p class="xh-lb-what" data-lb-what></p>
            <p class="xh-lb-story" data-lb-story></p>
            <p class="xh-lb-fast" data-lb-fast></p>
            <p class="xh-lb-foot"><a class="xh-lb-go" data-lb-go href="#"></a><span data-lb-extra></span><span class="xh-lb-n" data-lb-n></span></p>
            <p class="xh-lb-note" data-lb-note></p>
          </figcaption>
        </figure>
      </div>
      <button type="button" class="xh-lb-x" data-lb-x aria-label="닫기">${ICON_CLOSE}</button>
      <button type="button" class="xh-lb-nav is-prev" data-lb-prev aria-label="앞 장면">${ICON_PREV}</button>
      <button type="button" class="xh-lb-nav is-next" data-lb-next aria-label="다음 장면">${ICON_NEXT}</button>`;
    document.body.appendChild(dlg);
    const $ = s => dlg.querySelector(s);
    const fig = $('.xh-lb-fig'), stage = $('[data-lb-stage]');
    let player = null, list = [], idx = 0, opener = null, vid = null;

    const txt = el => (el ? el.textContent.replace(/\s*→\s*$/, '').trim() : '');
    const firstText = el => {
      if (!el) return '';
      for (const nd of el.childNodes) if (nd.nodeType === 3 && nd.textContent.trim()) return nd.textContent.trim();
      return txt(el);
    };
    function infoOf(m) {
      const hall = m.closest('.xh-hall');
      const hallName = hall ? firstText(hall.querySelector('.xh-hall-name')) : '';
      const card = m.closest('.xh-card');
      const li = m.closest('.xh-scenes > li');
      if (li) {
        const a = li.querySelector('a.xh-scene');
        return {
          k: [hallName, card && txt(card.querySelector('.xh-title'))].filter(Boolean).join(' · '),
          t: txt(li.querySelector('.xh-scene-t')), meta: txt(li.querySelector('.xh-scene-r')), what: '',
          go: a ? { href: a.getAttribute('href'), label: '이 장면 속으로 걸어 들어가기' } : null
        };
      }
      const source = m.closest('.xh-grid');
      const grid = source?.dataset.continues ? hall.querySelector('[data-xh-' + source.dataset.continues + ']') : source;
      const grp = grid && grid.previousElementSibling && grid.previousElementSibling.classList.contains('xh-group')
        ? firstText(grid.previousElementSibling) : '';
      const goEl = card && card.querySelector('.xh-go');
      return {
        k: [hallName, grp].filter(Boolean).join(' · '),
        t: card ? txt(card.querySelector('.xh-title')) : '',
        meta: card ? [txt(card.querySelector('.xh-meta')), txt(card.querySelector('.xh-ref'))].filter(Boolean).join(' · ') : '',
        what: card ? txt(card.querySelector('.xh-what')) : '',
        story: card ? txt(card.querySelector('.xh-story')) : '',
        extra: card ? Array.from(card.querySelectorAll('.xh-try')) : [],
        note: txt(grid?.previousElementSibling?.querySelector('.xh-note')),
        go: goEl ? { href: goEl.getAttribute('href'), label: txt(goEl) } : null
      };
    }
    function clearStage() {
      if (vid) { try { vid._xhWant = false; vid.pause(); vid.removeAttribute('src'); vid.load(); } catch (e) {} vid = null; }
      stage.innerHTML = '';
    }
    // 전체 화면 (2026-12-01): 영상 칸(AI 상상도 표시 포함)을 통째로 화면 가득 키워요.
    // 영상 칸만 전체 화면으로 만들 수 있는 브라우저에서만 단추를 보여 줘요(아이폰은 표시가 가려져서 빼요).
    const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement || null;
    const isFull = () => fsEl() === stage;
    const canFull = () => !!(stage.requestFullscreen || stage.webkitRequestFullscreen);
    function exitFull() {
      try { const p = (document.exitFullscreen || document.webkitExitFullscreen).call(document); if (p && p.catch) p.catch(() => {}); } catch (e) {}
    }
    function toggleFull() {
      if (isFull()) { exitFull(); return; }
      try { const p = (stage.requestFullscreen || stage.webkitRequestFullscreen).call(stage); if (p && p.catch) p.catch(() => {}); } catch (e) {}
    }
    // 소리 (2026-12-01): 처음엔 꺼져 있고, 누르면 켜져요. 켠 상태는 크게 보기를 닫을 때까지 다음 장면에도 이어져요.
    let soundOn = false;
    function paintSound() {
      const b = stage.querySelector('.xh-lb-snd');
      if (!b) return;
      b.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
      b.setAttribute('aria-label', soundOn ? '소리 끄기' : '소리 켜기');
      b.title = soundOn ? '소리 끄기' : '소리 켜기';
      b.innerHTML = soundOn ? ICON_SND_ON : ICON_SND_OFF;
    }
    // 소리를 켠 채로 틀다가 브라우저가 막으면, 소리를 끄고 다시 틀어요.
    function playLb(v) {
      v._xhWant = true;
      let p;
      try { p = v.play(); } catch (e) { p = null; }
      if (p && p.catch) p.catch(() => {
        if (!v.muted && v.isConnected) { v.muted = true; soundOn = false; paintSound(); playSafe(v); }
      });
    }
    function toggleSound() {
      soundOn = !soundOn;
      if (vid) {
        vid.muted = !soundOn;
        if (soundOn) { vid.volume = 0.85; if (vid.paused) playLb(vid); }
      }
      paintSound();
    }
    function paintFull() {
      const on = isFull();
      stage.classList.toggle('is-full', on);
      const b = stage.querySelector('.xh-lb-fs');
      if (b) { b.setAttribute('aria-label', on ? '전체 화면 닫기' : '전체 화면으로 보기'); b.innerHTML = on ? ICON_FS_EXIT : ICON_FS; }
    }
    function onFull() {
      paintFull();
      if (isFull() && vid && vid._xhClip) upgrade(vid, vid._xhClip, Math.min(screen.width, screen.height * 16 / 9) * DPR());
    }
    document.addEventListener('fullscreenchange', onFull);
    document.addEventListener('webkitfullscreenchange', onFull);
    function setSize(w, h) {
      fig.classList.toggle('is-portrait', h > w);
      fig.style.setProperty('--lb-w', Math.round(w) + 'px');
      fig.style.setProperty('--lb-ar', String(w / h));
    }
    function showStill(m) {
      const small = m.querySelector(':scope > img');
      const src = m.getAttribute('data-big') || small?.src || m._xhClip?.poster;
      setSize(+m.dataset.bigW || 1280, +m.dataset.bigH || 720);
      const unavailable = () => {
        $('[data-lb-fast]').hidden = true;
        stage.innerHTML = '<span class="xh-unavailable" role="status">그림을 불러오지 못했어요. 아래 설명을 읽어 주세요.</span>';
      };
      if (!src) { unavailable(); return; }
      const im = document.createElement('img');
      im.className = 'xh-lb-img';
      im.decoding = 'async';
      im.alt = small?.alt || '';
      im.onload = () => { if (im.parentNode === stage) setSize(im.naturalWidth, im.naturalHeight); };
      im.onerror = () => { if (im.parentNode === stage) unavailable(); };
      im.src = src;
      stage.appendChild(im);
    }
    function show(i) {
      if (!list.length) return;
      idx = (i + list.length) % list.length;
      const m = list[idx];
      const info = infoOf(m);
      $('[data-lb-in]').scrollTop = 0;
      clearStage();
      const clip = m._xhClip;
      if (clip) {
        // 크게 보기 자리(화면 높이의 68% 안, 전체 화면이면 화면 전체)에 맞는 판을 골라요
        const box = isFull()
          ? Math.min(screen.width, screen.height * 16 / 9)
          : Math.min(window.innerWidth - (window.innerWidth > 640 ? 144 : 24), window.innerHeight * 0.68 * 16 / 9);
        // 크게 보기는 화면이 작아도 큰 판(720p 이상)을 써요. 소리와 원본 길이가 큰 판에만 있어서예요.
        const hd = hdPick(clip.hd, Math.max(box * DPR(), 1100), clip.w || 960);
        setSize(hd ? hd.w : clip.w || 960, hd ? hd.h : clip.h || (clip.w || 960) * 9 / 16);
        const v = newVideo(hd ? hd.src : clip.src, clip.poster, 'xh-lb-video', hd ? clip.src : '');
        v._xhClip = clip;
        v.preload = 'auto';
        if (clip.sound && soundOn) { v.muted = false; v.removeAttribute('muted'); v.volume = 0.85; }
        if (reduceMotion()) v.controls = true;
        v.addEventListener('loadedmetadata', () => { if (vid === v && v.videoWidth && v.videoHeight) setSize(v.videoWidth, v.videoHeight); });
        // newVideo가 고화질에서 기본판으로 재시도한 뒤의 최종 오류만 처리해요.
        v.addEventListener('error', () => {
          if (vid !== v) return;
          if (isFull()) exitFull();
          clearStage();
          showStill(m);
          if (m.dataset.stillAi) stage.insertAdjacentHTML('beforeend', '<span class="xh-ai">AI 상상도</span>');
          put('[data-lb-fast]', '영상을 재생할 수 없어 그림으로 보여 드려요.');
        });
        v.addEventListener('click', () => { if (v.paused) playSafe(v); else v.pause(); });
        stage.appendChild(v);
        vid = v;
        if (!reduceMotion()) playLb(v);
      } else {
        showStill(m);
      }
      if (clip || m.querySelector('.xh-ai')) stage.insertAdjacentHTML('beforeend', '<span class="xh-ai">AI 상상도</span>');
      const fast = clip && m.getAttribute('data-fast');
      if (fast) stage.insertAdjacentHTML('beforeend', '<span class="xh-ff">빨리 감은 장면</span>');
      if (clip && clip.sound) {
        const sb = document.createElement('button');
        sb.type = 'button';
        sb.className = 'xh-lb-snd';
        sb.addEventListener('click', e => { e.stopPropagation(); toggleSound(); });
        stage.appendChild(sb);
        paintSound();
      }
      if (clip && canFull()) {
        const fb = document.createElement('button');
        fb.type = 'button';
        fb.className = 'xh-lb-fs';
        fb.addEventListener('click', e => { e.stopPropagation(); toggleFull(); });
        stage.appendChild(fb);
        paintFull();
      } else if (isFull()) exitFull();
      $('[data-lb-k]').textContent = info.k;
      $('[data-lb-t]').textContent = info.t;
      const put = (sel, s) => { const el = $(sel); el.textContent = s || ''; el.hidden = !s; };
      put('[data-lb-meta]', info.meta);
      put('[data-lb-what]', info.what);
      put('[data-lb-story]', info.story);
      put('[data-lb-note]', info.note);
      $('[data-lb-extra]').replaceChildren(...(info.extra || []).map(link => link.cloneNode(true)));
      put('[data-lb-fast]', fast ? '빨리 감은 장면이에요. ' + fast : '');
      const go = $('[data-lb-go]');
      if (info.go && info.go.href) {
        go.setAttribute('href', info.go.href);
        const label = compactView() ? info.go.label.replace(/^그림으로 (먼저 )?보기$/, '그림 보기') : info.go.label;
        go.innerHTML = `${esc(label)} <span aria-hidden="true">→</span>`;
        go.hidden = false;
      } else go.hidden = true;
      $('[data-lb-n]').textContent = list.length > 1 ? `${idx + 1} / ${list.length}` : '';
      $('[data-lb-prev]').hidden = $('[data-lb-next]').hidden = list.length < 2;
    }
    function open(m, from) {
      const scope = m.closest('.xh-scenes') || m.closest('.xh-grid') || m.parentNode;
      const gallery = compactView() && scope.classList.contains('xh-grid') && m.closest('.xh-deck');
      list = Array.from(gallery ? gallery.querySelectorAll('.has-preview > .xh-media') : scope.querySelectorAll('.xh-media[data-zoom]'));
      if (list.indexOf(m) < 0) list = [m];
      const host = m.closest('.xh-card, .xh-scenes > li');
      opener = from || (host && host.querySelector('.xh-zoom')) || null;
      if (player) player.halt();
      show(list.indexOf(m));
      document.documentElement.classList.add('xh-lb-open');
      try { dlg.showModal(); } catch (e) { dlg.setAttribute('open', ''); }
      try { $('[data-lb-x]').focus({ preventScroll: true }); } catch (e) {}
    }
    function close() {
      if (typeof dlg.close === 'function' && dlg.open) dlg.close();
      else { dlg.removeAttribute('open'); cleanup(); }
    }
    function cleanup() {
      if (isFull()) exitFull();
      soundOn = false;
      clearStage();
      document.documentElement.classList.remove('xh-lb-open');
      const card = list[idx]?.closest('.xh-deck .xh-card');
      if (compactView() && card && card.isConnected) {
        card.dispatchEvent(new Event('xh-select', { bubbles: true }));
        opener = card.querySelector('.xh-title a') || card.querySelector('.xh-zoom');
      }
      if (opener && opener.isConnected) { try { opener.focus({ preventScroll: true }); } catch (e) {} }
      opener = null;
    }
    dlg.addEventListener('close', cleanup);
    dlg.addEventListener('click', e => { if (e.target === dlg || (e.target.hasAttribute && e.target.hasAttribute('data-lb-in'))) close(); });
    $('[data-lb-x]').addEventListener('click', close);
    $('[data-lb-prev]').addEventListener('click', () => show(idx - 1));
    $('[data-lb-next]').addEventListener('click', () => show(idx + 1));
    wireSwipe(fig, step => { if (list.length > 1 && !isFull()) show(idx + step); });
    dlg.addEventListener('click', e => {
      if (!e.target.closest('a') || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      const card = list[idx]?.closest('#xh-arch .xh-card');
      if (compactView() && card) {
        card.dispatchEvent(new Event('xh-select', { bubbles: true }));
        try { history.replaceState({ ...history.state, xhArch: card.dataset.id }, ''); } catch (err) {}
      }
      close();
    });
    dlg.addEventListener('keydown', e => {
      if (list.length < 2) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); show(idx + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); show(idx - 1); }
    });
    VIEWER = { open, close, use: p => { player = p; } };
    VIEWER.use(p0);
    return VIEWER;
  }

  // 가로로 민 경우에만 넘겨요. 위아래 스크롤과 두 손가락 확대는 브라우저에 맡겨요.
  function wireSwipe(el, move) {
    let start;
    el.addEventListener('touchstart', e => {
      start = compactView() && e.touches.length === 1 && !e.target.closest('button, a:not(.xh-media, .xh-title a), video[controls], .xh-index')
        ? e.touches[0] : null;
    }, { passive: true });
    el.addEventListener('touchcancel', () => { start = null; });
    el.addEventListener('touchmove', e => {
      if (!start || !e.cancelable || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - start.clientX, dy = e.touches[0].clientY - start.clientY;
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.4) e.preventDefault();
    }, { passive: false });
    el.addEventListener('touchend', e => {
      const point = start;
      start = null;
      if (!point || e.touches.length) return;
      const dx = e.changedTouches[0].clientX - point.clientX, dy = e.changedTouches[0].clientY - point.clientY;
      if (Math.abs(dx) < 42 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      if (e.cancelable) e.preventDefault();
      move(dx < 0 ? 1 : -1);
    }, { passive: false });
  }

  // 휴대폰에서는 관마다 한 장만 보여요. PC와 같은 카드를 써서 소개와 링크를 그대로 유지해요.
  function wireDeck(hall, player) {
    const listLink = hall.querySelector('.xh-list-open');
    const key = hall.id.slice(3);
    const name = hall.querySelector('.xh-hall-name').firstChild.textContent.trim();
    const nav = document.createElement('div');
    nav.className = 'xh-steps';
    nav.innerHTML = `
      <button type="button" aria-label="${name} 이전 전시">${ICON_PREV}</button>
      <button type="button" aria-label="${name} 다음 전시">${ICON_NEXT}</button>`;
    const current = document.createElement('span');
    current.className = 'xh-current';
    current.setAttribute('aria-live', 'polite');
    current.setAttribute('aria-atomic', 'true');
    hall.querySelector('.xh-hall-head').after(current);
    const [prev, next] = nav.querySelectorAll('button');
    const cards = Array.from(hall.querySelectorAll('.xh-grid > .xh-card'));
    let at = 0;
    function select(i, step) {
      if (!cards.length) return;
      at = (i + cards.length) % cards.length;
      const active = cards[at];
      const focus = nav.contains(document.activeElement) && document.activeElement;
      cards.forEach(card => card.classList.toggle('is-current', card === active));
      const count = (at + 1) + ' / ' + cards.length;
      // 제목 옆에서 넘겨요. 키보드로 넘길 때는 같은 단추에 머물러요.
      const title = active.querySelector('.xh-title');
      if (title.nextElementSibling !== nav) title.after(nav);
      if (focus) focus.focus({ preventScroll: true });
      current.textContent = count + ' · ' + title.textContent;
      if (step && !reduceMotion() && active.animate) {
        active.querySelector(':scope > .xh-media')?.animate([
          { transform: 'translateX(' + (step * 12) + 'px)', opacity: .5 }, { transform: 'none', opacity: 1 }
        ], { duration: 190, easing: 'ease-out' });
      }
    }
    function move(step) {
      if (cards.length < 2) return;
      player.halt();
      select(at + step, step);
    }
    prev.addEventListener('click', () => move(-1));
    next.addEventListener('click', () => move(1));
    hall.addEventListener('xh-select', e => select(cards.indexOf(e.target)));
    hall.addEventListener('keydown', e => {
      if (!compactView() || e.target.closest('dialog') || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      const step = e.key === 'ArrowLeft' ? -1 : 1;
      if (cards[at]?.contains(e.target)) (step > 0 ? next : prev).focus({ preventScroll: true });
      move(step);
    });
    wireSwipe(hall, move);

    // 목록에는 대표 슬라이드에 없는 전시도 빠짐없이 연결해요.
    if (typeof HTMLDialogElement !== 'undefined' && HTMLDialogElement.prototype.showModal) {
      listLink.setAttribute('aria-haspopup', 'dialog');
      listLink.addEventListener('click', e => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        const shown = new Set(cards.map(card => card.dataset.id));
        const others = DATA.filter(it => it.hall === key && !shown.has(it.id));
        const dlg = document.createElement('dialog');
        dlg.className = 'xh-index';
        dlg.setAttribute('aria-label', name + ' 전체 목록');
        dlg.innerHTML = `<header><strong>${esc(name)} 전체 목록 <small>${cards.length + others.length}개</small></strong>
          <button type="button" autofocus aria-label="목록 닫기">${ICON_CLOSE}</button></header>
          <div class="xh-index-body">
            ${cards.map((card, i) => `<button type="button" data-slide="${i}"${i === at ? ' aria-current="true"' : ''}>
              <span>${i + 1}</span>${esc(card.querySelector('.xh-title').textContent)}${i === at ? '<b aria-hidden="true">✓</b>' : ''}</button>`).join('')}
            ${others.length ? '<p>다른 전시 바로 가기</p>' + others.map(it =>
              `<a href="${esc(it.href || listLink.href)}">${esc(it.title)} <span aria-hidden="true">→</span></a>`).join('') : ''}
          </div>
          <a class="xh-browse" href="${esc(listLink.href)}">${esc(name)}에서 검색하기 <span aria-hidden="true">→</span></a>`;
        hall.appendChild(dlg);
        dlg.addEventListener('click', ev => {
          const row = ev.target.closest('[data-slide]');
          if (row) select(Number(row.dataset.slide));
          if (ev.target === dlg || ev.target.closest('button')) dlg.close();
        });
        dlg.addEventListener('close', () => dlg.remove(), { once: true });
        player.halt();
        dlg.showModal();
        dlg.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
      });
    }
    hall.classList.toggle('xh-deck', cards.length > 0);
    nav.hidden = cards.length < 2;
    select(0);
  }

  function jumpTo(root, id) {
    const t = id && root.querySelector('#' + id);
    if (!t) {
      if (id === 'xh-story') location.href = 'stories/';
      return;
    }
    const heading = t.querySelector('h3');
    if (heading && root.contains(document.activeElement) && document.activeElement.matches(':focus-visible')) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
    t.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
  }

  // 배너: 8초마다 다음 전시관으로 넘어가요(진행 막대가 다 차면).
  // 마우스를 올리거나 키보드로 들어오면 잠시 멈추고, 화살표·막대·손가락으로 직접 넘기면 자동 넘김은 꺼져요.
  // 왼쪽 위 멈춤 단추로 다시 켤 수 있어요. '움직임 줄이기'를 켠 화면에서는 저절로 넘어가지 않아요.
  function wireBanner(root, player) {
    const bn = root.querySelector('[data-xh-banner]');
    if (!bn) return;
    const poster = bn.querySelector('img[data-pc-poster]');
    if (poster) {
      const fallback = () => {
        if (!poster.isConnected) return;
        poster.srcset = poster.src + ' 1x';
        poster.removeAttribute('sizes');
      };
      if (poster.complete && !poster.naturalWidth) fallback();
      else poster.addEventListener('error', fallback, { once: true });
    }
    const slides = Array.from(bn.querySelectorAll('.xh-bn-slide'));
    const bars = Array.from(bn.querySelectorAll('[data-bn-go]'));
    const stack = bn.querySelector('.xh-bn-stack');
    const pauseBtn = bn.querySelector('[data-bn-pause]');
    const n = slides.length;
    const still = reduceMotion();
    let cur = 0, auto = !still && n > 1, hovering = false, focused = false, away = false, wait = 0, swiped = false;

    function clipOf(i) {
      const m = slides[i].querySelector('.xh-bn-media');
      const base = m.getAttribute('data-bn-clip');
      if (player.tap || !base) return null;
      const need = cssW(m, 1300) * DPR();
      const pc = BANNER[i].pcVideo;
      let src, fallback;
      if (pc && pcBanner()) {
        // 한쪽 서버에서 읽지 못해도 PC에서는 다른 쪽의 고화질 영상으로 이어진다.
        [src, fallback] = need > 1280 ? [pc.large, pc.full] : [pc.full, pc.large];
      } else {
        const hd = hdPick(m.getAttribute('data-bn-hd'), need, BANNER[i].clipWidth || 1920);
        src = hd ? hd.src : base;
        fallback = hd ? base : '';
      }
      let v = m.querySelector('video');
      // 배율이나 데이터 절약 설정이 바뀌면 다음 재생부터 새 판을 고른다.
      if (v && pc && v.dataset.requested !== src) {
        player.stop(v, false);
        v.remove();
        v = null;
      }
      if (!v) {
        v = newVideo(src, '', 'xh-bn-video', fallback);
        v.dataset.requested = src;
        v.addEventListener('error', () => v.remove());
        m.insertBefore(v, m.querySelector('.xh-ai'));
        player.track(v);
      }
      return v;
    }
    function paint() {
      bn.classList.toggle('is-auto', auto);
      bn.classList.toggle('is-held', hovering || focused || away);
      stack.setAttribute('aria-live', auto ? 'off' : 'polite');
      if (pauseBtn) {
        pauseBtn.hidden = still || n < 2;
        pauseBtn.setAttribute('aria-label', auto ? '자동으로 넘기기 멈추기' : '자동으로 넘기기');
        pauseBtn.innerHTML = auto ? ICON_PAUSE : ICON_PLAY;
      }
    }
    function go(i, byUser) {
      i = (i + n) % n;
      if (byUser) auto = false;
      if (i !== cur) {
        const old = slides[cur].querySelector('video');
        if (old) player.stop(old, true);
        const moveFocus = slides[cur].contains(document.activeElement);
        slides[cur].inert = true;
        slides[cur].classList.remove('is-on');
        cur = i;
        slides[cur].inert = false;
        slides[cur].classList.add('is-on');
        if (moveFocus) slides[cur].querySelector('.xh-bn-go').focus({ preventScroll: true });
        bars.forEach((b, k) => {
          b.classList.toggle('is-done', k < cur);
          b.classList.toggle('is-on', k === cur);
          b.setAttribute('aria-current', k === cur ? 'true' : 'false');
        });
        if (hovering) player.play(clipOf(cur));
      }
      paint();
    }
    bars.forEach((b, k) => {
      const fill = b.querySelector('i');
      if (fill) fill.addEventListener('animationend', () => { if (auto && k === cur) go(cur + 1, false); });
      b.addEventListener('click', () => go(k, true));
    });
    const prev = bn.querySelector('[data-bn-prev]'), next = bn.querySelector('[data-bn-next]');
    if (prev) prev.addEventListener('click', () => go(cur - 1, true));
    if (next) next.addEventListener('click', () => go(cur + 1, true));
    if (pauseBtn) pauseBtn.addEventListener('click', () => { auto = !auto; paint(); });
    bn.addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      go(cur + (e.key === 'ArrowRight' ? 1 : -1), true);
    });
    // 마우스를 올리면 자동 넘김을 멈추고 지금 그림을 움직여요
    bn.addEventListener('pointerenter', e => {
      if (e.pointerType === 'touch') return;
      hovering = true; paint();
      clearTimeout(wait);
      if (!player.tap) wait = setTimeout(() => { if (hovering) player.play(clipOf(cur)); }, 140);
    });
    bn.addEventListener('pointerleave', e => {
      if (e.pointerType === 'touch') return;
      hovering = false; clearTimeout(wait);
      const v = slides[cur].querySelector('video');
      if (v) player.stop(v, true);
      paint();
    });
    // 키보드로 들어왔을 때만 멈춰요 (마우스로 단추를 누른 뒤에 멈춘 채 남지 않게)
    bn.addEventListener('focusin', e => {
      let kb = true;
      try { kb = e.target.matches(':focus-visible'); } catch (err) {}
      if (kb) { focused = true; paint(); }
    });
    bn.addEventListener('focusout', e => { if (!bn.contains(e.relatedTarget)) { focused = false; paint(); } });
    // 배너가 화면 밖에 있으면 진행 막대도 멈춰요
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(es => { away = es[0].intersectionRatio < 0.3; paint(); }, { threshold: [0, 0.3, 0.6] }).observe(bn);
    }
    // 손가락으로 옆으로 밀어 넘기기
    let sx = null, sy = 0, tapped = null;
    stack.addEventListener('pointerdown', e => {
      swiped = false;
      tapped = null;
      if (e.pointerType !== 'mouse' && e.isPrimary) { sx = e.clientX; sy = e.clientY; }
      else sx = null;
    });
    stack.addEventListener('pointerup', e => {
      if (sx == null) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      sx = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        swiped = true;
        go(cur + (dx < 0 ? 1 : -1), true);
      } else if (e.pointerType === 'touch' && Math.hypot(dx, dy) < 10 && e.target.closest('.xh-bn-media')) {
        tapped = 'xh-' + BANNER[cur].hall;
      }
    });
    stack.addEventListener('pointercancel', () => { sx = tapped = null; });
    // 밀어서 넘긴 직후에도 첫 탭을 받고, 같은 터치에서 합성되는 클릭은 막아요.
    stack.addEventListener('touchend', e => {
      if (!e.cancelable || e.touches.length) return;
      if (swiped || tapped) e.preventDefault();
      if (tapped) jumpTo(root, tapped);
      tapped = null;
    }, { passive: false });
    // 그림을 누르면 그 전시관으로 내려가요
    slides.forEach((s, k) => {
      const m = s.querySelector('.xh-bn-media');
      if (m) m.addEventListener('click', () => { if (!swiped) jumpTo(root, 'xh-' + BANNER[k].hall); });
    });
    paint();
  }

  function wire(root, opt) {
    opt = opt || {};
    if (!root) return;
    root.querySelectorAll('[data-xh-jump]').forEach(b => b.addEventListener('click', () => jumpTo(root, b.getAttribute('data-xh-jump'))));
    const old = root.querySelector('[data-xh-old]');
    if (old) old.addEventListener('click', () => { if (opt.toOld) opt.toOld(); });
    const player = makePlayer(root);
    wireBanner(root, player);
    completeArchDeck(root);
    root.querySelectorAll('.xh-list-open').forEach(a => wireDeck(a.closest('.xh-hall'), player));
    const arch = root.querySelector('#xh-arch');
    if (arch) {
      wireZoom(arch, {}, player);
      // 브라우저 뒤로 가기는 이력 항목을, 개별 페이지의 돌아가기 링크는 같은 사이트의 경로를 써요.
      // 운영 서버는 .html을 뺀 주소로 보내요. 같은 사이트 안에서만 두 주소를 같게 봐요.
      const routePath = url => url.pathname.replace(/\/$/, '').replace(/\.html$/, '');
      const ref = document.referrer && new URL(document.referrer);
      const from = ref && ref.origin === location.origin && DATA.find(it =>
        it.hall === 'arch' && [it.href, it.tryHref].some(path => {
          if (!path) return false;
          const target = new URL(path, location.href);
          return target.origin === ref.origin && routePath(target) === routePath(ref);
        }));
      const id = history.state?.xhArch || from?.id;
      const card = id && arch.querySelector('[data-id="' + CSS.escape(id) + '"]');
      if (compactView() && card) {
        card.dispatchEvent(new Event('xh-select', { bubbles: true }));
        requestAnimationFrame(() => {
          if (card.isConnected) arch.scrollIntoView({ block: 'center', behavior: 'instant' });
        });
      }
    }
    loadClips().then(clips => {
      if (!root.isConnected) return;
      applyClips(root, clips, player);
    });
  }

  window.ExhibitHalls = { renderHTML, wire, _data: { PEOPLE_OPEN, PEOPLE_SOON, ARCH_LABS, ARCH_SCENES, REST, BANNER } };
})();
