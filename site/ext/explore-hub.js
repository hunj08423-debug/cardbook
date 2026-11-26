/* -*- coding: utf-8 -*-
 * 전권 탐색 허브 — 단일 무대 집중형 아틀라스 · 열 갈래 전파 길 · 이야기 연결망 (explore-hub.js)
 */
(function () {
  'use strict';
  if (window.ExploreHub) return;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  let G = null, ATLAS = null, byId = {}, chById = {}, sphColorById = {}, routeById = {}, adj = {};
  let loadingGraph = null, loadingAtlas = null;

  /* 지도 좌상단 반투명 권역 렌즈 프리셋 */
  const LENS_PRESETS = [
    { id: 'world',    t: '세계 전체',       lon: 8.0,   lat: 18.0, zoom: 1.0 },
    { id: 'west_eu',  t: '서유럽·중유럽',   lon: 10.5,  lat: 49.2, zoom: 5.0 },
    { id: 'med_east', t: '지중해·성지',     lon: 24.5,  lat: 37.5, zoom: 3.9 },
    { id: 'korea_ea', t: '한반도·동아시아', lon: 126.9, lat: 36.9, zoom: 8.2 },
    { id: 'am_af',    t: '아메리카·아프리카', lon: -32.0, lat: 8.0, zoom: 1.65 }
  ];

  /* 열 갈래 전파 길 선택 라벨 */
  const SHORT_ROUTE_LABELS = {
    'route-nativity-creche':      '① 성탄 구유 전파',
    'route-braille-touch':        '② 점자·훈맹정음',
    'route-hangeul-bible':        '③ 한문→한글 성경',
    'route-monastic-scriptorium': '④ 사막→수도원 규칙',
    'route-codex-reformation':    '⑤ 인쇄→자국어 성경',
    'route-byzantine-slav':       '⑥ 비잔틴→슬라브 정교',
    'route-east-syriac-silkroad': '⑦ 동방교회 실크로드',
    'route-sacred-music':         '⑧ 4선악보→마태수난곡',
    'route-moravian-atlantic':    '⑨ 보헤미아→모라비안',
    'route-pilgrim-progress':     '⑩ 천로역정 세계번역'
  };

  /* 기본 진입 시 723장 나열 대신 보여주는 3줄 엄선 큐레이션 선반 (각 6장) */
  const CURATED_HUB_SHELVES = [
    {
      title: '빛과 돌, 손끝으로 빚은 성소',
      desc: '색유리 예배당부터 바위를 깎은 교회와 나무 성탄 탑까지',
      ids: ['house-chapelle', 'house-sophia', 'craft-pyramid', 'house-lalibela', 'cat-notredame', 'orth-kizhi']
    },
    {
      title: '사막에서 인쇄소까지, 천 년을 건넌 책',
      desc: '양피지 사본과 금속활자, 전쟁 속에서도 지켜 낸 도서관 이야기',
      ids: ['book-sinaiticus', 'book-lindisfarne', 'pr-gutenberg', 'il-kells', 'lib-admont', 'keep-najeeb']
    },
    {
      title: '어둠을 건넌 노래와 이 땅의 이웃들',
      desc: '작은 마을에서 시작된 선율과 곁을 지킨 사람들의 발자취',
      ids: ['sil-score', 'hymn-grace', 'res-chambon', 'kor-sorokdo', 'kor-kwon', 'kor-leetaeseok']
    }
  ];

  const PAGE_STEP = 24;

  const STATE = {
    view: 'map',          // 기본 첫 무대: 세계 지도 (Above the fold)
    scope: 'all',
    ch: '',
    era: '',
    region: '',
    sphere: '',
    q: '',
    filtersOpen: false,
    showAllCards: false,
    pageLimit: PAGE_STEP,
    focus: 'sci-meridian',
    lens: 'world',
    routeId: '',
    routeStepIdx: 0,
    mapCam: { lon: 8.0, lat: 18.0, zoom: 1.0 },
    clusterCards: null,
    clusterLabel: ''
  };

  /* 고지도풍 짧은 도시명 추출 (최대 6자 이내) */
  const SHORT_PLACE_BY_SITE = {
    jerusalem: '예루살렘', ketef_hinnom: '예루살렘', bethphage: '올리브산', bethlehem: '베들레헴',
    marsaba: '마르사바', qumran: '쿰란', nazareth: '나사렛', tiberias: '갈릴리', madaba: '마다바',
    sinai: '시나이', alexandria: '알렉산드리아', cairo_coptic: '카이로', wadi_natrun: '와디나트룬',
    st_anthony: '안토니우스', oxyrhynchus: '옥시링쿠스', fayum_egypt: '파윰', maaloula: '마알룰라',
    qalat_siman: '칼라트시만', dura_europos: '두라', qadisha: '카디샤', mor_gabriel: '미디야트',
    qaraqosh: '카라코시', jolfa_stephanos: '졸파', lalibela: '랄리벨라', aksum: '악숨',
    garima: '가리마', gondar: '곤다르', lake_tana: '타나호', addis_ababa: '아디스아바바',
    tibhirine: '티비린', ouarzazate: '와르자자트', lambarene: '람바레네', tonj: '톤즈',
    makonde: '탄자니아', zambezi: '잠베지', capetown: '케이프타운',
    istanbul: '이스탄불', istanbul_chora: '이스탄불', goreme: '괴레메', myra: '미라',
    caesarea_cap: '카이세리', nicosia: '키프로스', athos: '아토스산', meteora: '메테오라',
    patmos: '파트모스', chios: '키오스섬', corfu: '코르푸섬', hosios_loukas: '보이오티아',
    athens: '아테네', thessaloniki: '테살로니키', rila: '릴라', boyana: '소피아',
    studenica: '스투데니차', belgrade: '베오그라드', decani: '데차니', gracanica: '그라차니차',
    ohrid: '오흐리드', dubrovnik: '두브로브니크', voronet: '보로네츠', maramures: '마라무레슈',
    mtskheta: '므츠헤타', tbilisi: '트빌리시', gergeti: '카즈베기', gelati: '쿠타이시',
    vardzia: '바르지아', guria: '구리아', yerevan: '예레반', khor_virap: '코르비랍',
    geghard: '게가르드', tatev: '타테브', noratus: '노라투스', haghpat: '하그파트',
    kyiv: '키이우', kolomyia: '콜로미야', poltava: '폴타바', moscow: '모스크바',
    sergiev_posad: '세르기예프', st_petersburg: '페테르부르크', novgorod: '노브고로드',
    ferapontov: '페라폰토프', kizhi: '키지섬', valaam: '발라암', solovki: '솔로베츠키',
    kem_white_sea: '백해', sarov: '사로프', kazan: '카잔', yasnaya_polyana: '툴라',
    ekibastuz: '카자흐스탄', tallinn: '탈린', krakow: '크라쿠프', wieliczka: '비엘리치카',
    czestochowa: '쳉스토호바', warsaw: '바르샤바', oswiecim: '아우슈비츠',
    rome: '로마', vatican: '바티칸', genzano: '젠차노', subiaco: '수비아코',
    montecassino: '몬테카시노', naples: '나폴리', nola: '놀라', matera: '마테라',
    bari: '바리', monreale: '몬레알레', orvieto: '오르비에토', assisi: '아시시',
    greccio: '그레초', siena: '시에나', arezzo: '아레초', la_verna: '라베르나',
    vallombrosa: '발롬브로사', florence: '피렌체', bologna: '볼로냐', reggio_emilia: '레조',
    ravenna: '라벤나', padua: '파도바', venice: '베네치아', solferino: '솔페리노',
    milan: '밀라노', sacra_san_michele: '피에몬테', val_pellice: '펠리체', varallo: '바랄로',
    madrid: '마드리드', escorial: '에스코리알', alcala: '알칼라', avila: '아빌라',
    silos: '실로스', liebana: '리에바나', santiago: '산티아고', barcelona: '바르셀로나',
    montserrat: '몬세라트', manresa: '만레사', elche: '엘체', seville: '세비야',
    cadiz: '카디스', fatima: '파티마',
    paris: '파리', paris_chapelle: '생트샤펠', coupvray: '쿠브레', chantilly: '샹티이',
    amiens: '아미앵', reims: '랭스', arras_artois: '아르투아', lisieux: '리지외',
    mont_saint_michel: '몽생미셸', chartres: '샤르트르', orleans: '오를레앙', tours: '투르',
    angers: '앙제', saint_emilion: '생테밀리옹', rocamadour: '로카마두르', conques: '콩크',
    albi: '알비', carcassonne: '카르카손', lourdes: '루르드', le_puy: '르퓌',
    chambon: '르샹봉', mialet: '세벤', nimes: '님', aigues_mortes: '에그모르트',
    marseille: '마르세유', vence: '방스', nice: '니스', grande_chartreuse: '샤르트뢰즈',
    cluny: '클뤼니', taize: '테제', beaune: '본', vezelay: '베즐레', fontenay: '퐁트네',
    ronchamp: '롱샹', colmar: '콜마르', waldersbach: '보주', mont_ste_odile: '생트오딜',
    strasbourg: '스트라스부르', rennes: '렌', guernsey: '건지섬', ypres: '이프르',
    mons_borinage: '보리나주', ghent: '헨트', antwerp: '안트베르펜', mechelen: '메헬렌',
    brussels: '브뤼셀', leuven: '루뱅', amsterdam: '암스테르담', haarlem: '하를럼',
    rotterdam_leiden: '레이던', deventer: '데벤터', geneva: '제네바', basel: '바젤',
    zurich: '취리히', einsiedeln: '아인지델른', st_gallen: '장크트갈렌', maienfeld: '마이엔펠트',
    mogno: '모뇨', konstanz: '콘스탄츠', ottobeuren: '오토보이렌', wies: '비스',
    oberammergau: '오버아머가우', munich: '뮌헨', augsburg: '아우크스부르크', ulm: '울름',
    maulbronn: '마울브론', rossdorf: '로스도르프', nuremberg: '뉘른베르크', mainz: '마인츠',
    bingen: '빙겐', marburg: '마르부르크', aachen: '아헨', cologne: '쾰른',
    kaiserswerth: '카이저스베르트', barmen: '바르멘', munster: '뮌스터', hildesheim: '힐데스하임',
    lauscha: '라우샤', eisenach: '아이제나흐', erfurt: '에르푸르트', leipzig: '라이프치히',
    wittenberg: '비텐베르크', dresden: '드레스덴', seiffen: '자이펜', herrnhut: '헤른후트',
    potsdam_berlin: '베를린', hamburg: '함부르크', lubeck: '뤼베크', greifswald: '그라이프스발트',
    salzburg: '잘츠부르크', st_radegund: '라데군트', admont: '아드몬트', melk: '멜크',
    vienna: '빈', prague: '프라하', brno: '브르노', london: '런던', brighton: '브라이턴',
    canterbury: '캔터베리', salisbury: '솔즈베리', wells: '웰스', brixham: '브릭섬',
    bristol: '브리스틀', tintern: '틴턴', gloucester: '글로스터', hereford: '헤리퍼드',
    oxford: '옥스퍼드', olney: '올니', bedford: '베드퍼드', cambridge: '케임브리지',
    ely: '엘리', little_gidding: '리틀기딩', norwich: '노리치', epworth: '엡워스',
    eyam: '이암', manchester: '맨체스터', fountains: '파운틴스', lindisfarne: '린디스판',
    edinburgh: '에든버러', iona: '아이오나섬', huntly: '스코틀랜드', dublin: '더블린',
    christiansfeld: '유틀란트', jutland: '유틀란트', copenhagen: '코펜하겐', borgund: '보르군',
    lillehammer: '릴레함메르', stockholm: '스톡홀름', uppsala: '웁살라', monsteras: '칼마르',
    varmland: '베름란드', helsinki: '헬싱키',
    cavendish_pei: '캐번디시', plymouth_ma: '플리머스', cambridge_ma: '보스턴',
    concord_ma: '콩코드', hancock_ma: '핸콕', new_york: '뉴욕', mount_holly: '뉴저지',
    philadelphia: '필라델피아', bethlehem_pa: '베들레헴', lancaster_pa: '랭커스터',
    maryland_shore: '메릴랜드', cleveland: '클리블랜드', chicago: '시카고', boscobel_wi: '위스콘신',
    collegeville_mn: '미네소타', iowa: '아이오와', nashville: '내슈빌', savannah_ga: '서배너',
    americus_ga: '조지아', selma_al: '셀마', jacksonville_fl: '잭슨빌', tarpon_springs: '플로리다',
    new_orleans: '뉴올리언스', eureka_springs: '오자크', oklahoma: '오클라호마',
    san_antonio: '샌안토니오', goshen_ut: '유타', los_angeles: '로스앤젤레스',
    san_francisco: '샌프란시스코', sitka: '싯카', molokai: '몰로카이섬',
    mexico_city: '멕시코시티', san_miguel_mx: '산미겔', taxco: '탁스코', tabasco: '타바스코',
    antigua_gt: '안티구아', san_salvador: '산살바도르', las_lajas: '이피알레스', cusco: '쿠스코',
    amazon_br: '아마존', san_ignacio: '산이그나시오', christchurch: '크라이스트처치',
    seoul_jeongdong: '정동', seoul_myeongdong: '명동', seoul_yakhyeon: '약현·서소문',
    seoul_jongno: '종로', seoul_jangchung: '장충동', seoul_yanghwajin: '양화진',
    seoul_sinchon: '신촌', seoul_sangdo: '상도동', seoul_seocho: '서초', seoul_jingwan: '진관동',
    incheon: '인천', bucheon: '부천', ganghwa_eup: '강화도', ganghwa_onsuri: '강화 온수리',
    chonjinam: '천진암', jeamri: '제암리', hongcheon: '홍천', pungsuwon: '풍수원',
    wonju: '원주', taebaek: '태백', baeron: '제천 배론', okcheon: '옥천',
    gongseri: '아산 공세리', solmoe: '당진 솔뫼', haemi: '서산 해미', hongseong: '홍성',
    iksan_nabawi: '익산 나바위', iksan_dudong: '익산 두동', gunsan: '군산', jeonju: '전주',
    gimje: '김제', gwangju: '광주 양림동', mokpo: '목포', sinan: '신안', sorokdo: '소록도',
    yeosu: '여수', andong: '안동', waegwan: '왜관', daegu: '대구', geochang: '거창',
    miryang: '밀양', busan: '부산', geoje: '거제', jeju_seongan: '제주', jeju_yongsu: '제주 용수',
    haeju: '해주', pyongyang: '평양', jeongju: '정주', tumen_border: '두만강',
    yongjeong: '북간도 용정', shenyang: '선양', beijing: '베이징', weihsien: '산둥',
    xian: '시안', dunhuang: '둔황', macau: '마카오', puli_tw: '푸리',
    san_fernando_ph: '산페르난도', kolkata: '콜카타', kerala: '케랄라', isfahan: '이스파한',
    nagasaki: '나가사키', okinawa: '오키나와', osaka_ibaraki: '오사카', kobe: '고베',
    yokohama: '요코하마', tokyo: '도쿄', asahikawa: '아사히카와'
  };

  function shortPlaceName(n) {
    if (!n) return '';
    if (n.site_key && SHORT_PLACE_BY_SITE[n.site_key]) {
      const s = SHORT_PLACE_BY_SITE[n.site_key];
      return s.length > 6 ? s.slice(0, 6) : s;
    }
    let raw = (n.place_label || n.place || '').split('·').pop().replace(/\([^)]*\)/g, '').trim();
    raw = raw.replace(/^(전북|전남|경북|경남|충북|충남|강원|경기|제주)\s+/, '');
    const tok = raw.split(/\s+/)[0] || raw;
    return tok.length > 6 ? tok.slice(0, 6) : tok;
  }

  /* 개별 카드용 깔끔한 회갈색 단 한 줄 장소 표기 (예: '독일 자이펜', '이탈리아 볼로냐', '전남 소록도') */
  function cleanPlaceLine(n) {
    if (!n) return '';
    if (n.lat == null) return '보편 전통';
    const raw = String(n.place_label || n.place || '').replace(/\([^)]*\)/g, '').trim();
    if (!raw) return '보편 전통';
    const parts = raw.split('·').map(s => s.trim()).filter(Boolean);
    const country = parts[0] || '';
    const city = (n.site_key && SHORT_PLACE_BY_SITE[n.site_key]) ? SHORT_PLACE_BY_SITE[n.site_key] : shortPlaceName(n);
    if (!country) return city || raw;
    if (country === '한국' && parts[1]) {
      const provMatch = /^(서울|인천|부산|대구|광주|대전|제주|경기|강원|충북|충남|전북|전남|경북|경남|평양|황해|평북|함북|북간도)/.exec(parts[1]);
      if (provMatch) {
        const prov = provMatch[1];
        if (city && !city.startsWith(prov)) return `${prov} ${city}`;
        return city || parts[1];
      }
    }
    if (!city || city === country || country.includes(city)) return country;
    if (city.includes(country)) return city;
    return `${country} ${city}`;
  }

  /* 개별 카드용 호기심을 끄는 짧은 한 줄 부제 (예: '1726년 · 촛불로 도는 나무 탑') */
  function cleanShortYear(n) {
    if (!n || !n.yearLabel) return '';
    let y = String(n.yearLabel).replace(/\([^)]*\)/g, '').split('·')[0].trim();
    y = y.replace(/\s*(착공|초연지|첫 기록|필사|설립|부임|내한|활동|찬송 작시|영어 신약|시나이 반출|루터 수도원|소록도 봉사|모곡학교|남수단.*|현 성당)$/g, '').trim();
    if (y === '전통 절기') return '';
    return y;
  }

  function cleanCardSub(n) {
    const yr = cleanShortYear(n);
    const hook = String(n.sub || n.q || n.setName || '').trim();
    if (yr && hook) return `${yr} · ${hook}`;
    return hook || yr;
  }

  async function ensureGraph() {
    if (G) return G;
    if (!loadingGraph) {
      loadingGraph = fetch('data/hub-graph.json?v=4').then(r => {
        if (!r.ok) throw new Error('hub-graph ' + r.status);
        return r.json();
      }).then(data => {
        G = data;
        byId = {}; chById = {}; sphColorById = {}; routeById = {}; adj = {};
        (G.chapters || []).forEach(c => { chById[c.id] = c; });
        (G.cultureSpheres || []).forEach(s => { sphColorById[s.id] = s.color; });
        (G.historicalRoutes || []).forEach(rt => { routeById[rt.id] = rt; });
        (G.nodes || []).forEach(n => { byId[n.id] = n; adj[n.id] = []; });
        (G.edges || []).forEach(e => {
          const h = e.hist || null;
          if (adj[e.a] && byId[e.b]) {
            const isHist = !!h;
            const histDir = h ? (h.from === e.a ? 'out' : 'in') : 'none';
            const fromN = h ? byId[h.from] : null;
            const toN = h ? byId[h.to] : null;
            adj[e.a].push({
              id: e.b, node: byId[e.b], bi: !!e.bi,
              isHist, histDir,
              histWhy: h ? h.why : '',
              histSpan: (fromN && toN) ? `${fromN.yearLabel || fromN.year} → ${toN.yearLabel || toN.year}` : '',
              dir: isHist ? (histDir === 'out' ? '역사 계승 →' : '전래 뿌리 ←') : '함께 읽기',
              label: e.la
            });
          }
          if (adj[e.b] && byId[e.a]) {
            const isHist = !!h;
            const histDir = h ? (h.from === e.b ? 'out' : 'in') : 'none';
            const fromN = h ? byId[h.from] : null;
            const toN = h ? byId[h.to] : null;
            adj[e.b].push({
              id: e.a, node: byId[e.a], bi: !!e.bi,
              isHist, histDir,
              histWhy: h ? h.why : '',
              histSpan: (fromN && toN) ? `${fromN.yearLabel || fromN.year} → ${toN.yearLabel || toN.year}` : '',
              dir: isHist ? (histDir === 'out' ? '역사 계승 →' : '전래 뿌리 ←') : '함께 읽기',
              label: e.lb
            });
          }
        });
        Object.keys(adj).forEach(k => {
          adj[k].sort((x, y) => (Number(y.isHist) - Number(x.isHist)) || ((y.node.deep ? 1 : 0) - (x.node.deep ? 1 : 0)));
        });
        if (!byId[STATE.focus]) STATE.focus = 'adv-calendar';
        return G;
      });
    }
    return loadingGraph;
  }

  function decodeDeltaRing(arr, invScale) {
    const pts = [];
    let x = 0, y = 0;
    for (let i = 0; i < arr.length; i += 2) {
      x += arr[i];
      y += arr[i + 1];
      pts.push([x * invScale, y * invScale]);
    }
    return pts;
  }

  async function ensureAtlas() {
    if (ATLAS) return ATLAS;
    if (!loadingAtlas) {
      loadingAtlas = fetch('data/world-atlas.json').then(r => {
        if (!r.ok) throw new Error('world-atlas ' + r.status);
        return r.json();
      }).then(raw => {
        const inv = 1 / (raw.scale || 100);
        raw._countries = (raw.countries || []).map(c => ({
          id: c.id,
          ko: c.ko || '',
          c: c.c || 0,
          lp: c.lp || [0, 0],
          bb: c.bb || [-180, -90, 180, 90],
          polys: (c.p || []).map(poly => poly.map(ring => decodeDeltaRing(ring, inv)))
        }));
        raw._lakes = (raw.lakes || []).map(ring => decodeDeltaRing(ring, inv));
        raw._hiKorea = ((raw.hiCoasts && raw.hiCoasts.korea) || []).map(line => decodeDeltaRing(line, inv));
        raw._hiLevant = ((raw.hiCoasts && raw.hiCoasts.levant_aegean) || []).map(line => decodeDeltaRing(line, inv));
        ATLAS = raw;
        return ATLAS;
      });
    }
    return loadingAtlas;
  }

  function parseHubHash() {
    const raw = decodeURIComponent(location.hash.slice(1));
    if (!raw.startsWith('hub')) return null;
    const qIdx = raw.indexOf('?');
    const params = new URLSearchParams(qIdx >= 0 ? raw.slice(qIdx + 1) : '');
    return {
      focus: params.get('focus') || '',
      view: params.get('view') || '',
      ch: params.get('ch') || '',
      era: params.get('era') || '',
      region: params.get('region') || '',
      sphere: params.get('sphere') || '',
      zoom: params.get('zoom') || '',
      lens: params.get('lens') || '',
      route: params.get('route') || ''
    };
  }

  function cityZoomFor(n) {
    if (!n || n.lat == null) return 1.0;
    if (n.region === 'korea_asia' && n.lon >= 124 && n.lon <= 132) return 8.6;
    if (n.region === 'west_eu' || n.region === 'cent_east_eu' || n.region === 'south_med') return 6.8;
    if (n.region === 'east_ortho' || n.region === 'mena_af') return 5.6;
    return 4.8;
  }

  function routeStopZoomFor(rt, n) {
    const base = (rt && rt.cam && rt.cam.zoom) ? rt.cam.zoom * 1.45 : 3.2;
    if (n && n.region === 'korea_asia') return Math.max(base, 5.2);
    return Math.min(6.2, Math.max(2.9, base));
  }

  function sameSiteNodesFor(node, pool) {
    if (!node || node.lat == null) return [];
    const sk = node.site_key;
    return (pool || G.nodes).filter(x => x.lat != null && (sk ? x.site_key === sk : x.place_label === node.place_label));
  }

  function focusCityOnAtlas(cid, viewEl) {
    const n = byId[cid];
    if (!n) return;
    STATE.focus = cid;
    STATE.view = 'map';
    STATE.routeId = '';
    STATE.pageLimit = PAGE_STEP;
    if (n.lat != null && n.lon != null) {
      STATE.lens = '';
      STATE.mapCam = { lon: n.lon, lat: n.lat, zoom: cityZoomFor(n) };
      const siblings = sameSiteNodesFor(n, filterNodes());
      STATE.clusterCards = siblings.length > 1 ? siblings : null;
      STATE.clusterLabel = siblings.length > 1 ? cleanPlaceLine(n) : '';
    } else {
      STATE.lens = 'world';
      STATE.mapCam = { lon: 8.0, lat: 18.0, zoom: 1.0 };
      STATE.clusterCards = null;
      STATE.clusterLabel = '';
    }
    if (viewEl) {
      drawHubDOM(viewEl).then(() => {
        if (n.lat == null) {
          const shelf = document.getElementById('hubGlobalShelf');
          if (shelf) shelf.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        } else {
          const sec = document.getElementById('hubAtlasSection');
          if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    }
  }

  function filterNodes() {
    if (!G) return [];
    const toks = STATE.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return G.nodes.filter(n => {
      if (STATE.scope === 'site' && !n.inSite) return false;
      if (STATE.scope === 'deep' && !n.deep) return false;
      if (STATE.scope === 'beyond' && !n.beyond) return false;
      if (STATE.scope === 'new4v' && n.inSite) return false;
      if (STATE.ch && n.ch !== STATE.ch) return false;
      if (STATE.era && n.era !== STATE.era) return false;
      if (STATE.region && n.region !== STATE.region) return false;
      if (STATE.sphere && n.sphere_id !== STATE.sphere) return false;
      if (toks.length) {
        const hay = `${n.id} ${n.t} ${n.sub} ${n.setName} ${n.place_label || n.place} ${n.culture_sphere || ''} ${n.geo_context || ''} ${n.yearLabel}`.toLowerCase();
        if (!toks.every(t => hay.includes(t))) return false;
      }
      return true;
    });
  }

  function cardHref(n) {
    if (n.deep) return n.deep;
    if (n.beyond && !n.inSite) return `beyond.html#${n.id}`;
    if (n.inSite) return `#c-${n.id}`;
    return `#hub?focus=${n.id}`;
  }

  /* =========================================================================
   * 1. 이야기 연결망 (Force-Directed Network Canvas)
   * ========================================================================= */
  let netCleanup = null;
  function mountNetworkCanvas(box, filtered, onSelectNode) {
    if (netCleanup) { netCleanup(); netCleanup = null; }
    const canvas = box && box.querySelector('canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const fSet = new Set(filtered.map(n => n.id));
    if (byId[STATE.focus]) {
      fSet.add(STATE.focus);
      (adj[STATE.focus] || []).forEach(nb => fSet.add(nb.id));
    }
    let simNodes = [...fSet].map(id => byId[id]).filter(Boolean);
    simNodes.sort((a, b) => (a.id === STATE.focus ? -1 : b.id === STATE.focus ? 1 : (b.deg - a.deg)));
    if (simNodes.length > 230) simNodes = simNodes.slice(0, 230);
    const simSet = new Set(simNodes.map(n => n.id));

    const pos = {};
    simNodes.forEach((n, idx) => {
      const ang = ((n.chNo - 1) / 12) * Math.PI * 2 + ((idx % 11) - 5) * 0.045;
      const r = 75 + ((idx * 37) % 165);
      pos[n.id] = { x: Math.cos(ang) * r, y: Math.sin(ang) * r, vx: 0, vy: 0, node: n };
    });
    if (pos[STATE.focus]) { pos[STATE.focus].x = 0; pos[STATE.focus].y = 0; }
    const simEdges = G.edges.filter(e => simSet.has(e.a) && simSet.has(e.b));

    let cam = { x: 0, y: 0, k: 1.0 }, dragging = false, dragMoved = false, lastPt = { x: 0, y: 0 }, hoverId = '', ticks = 0, raf = 0;

    function resize() {
      const r = canvas.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(r.width * dpr));
      canvas.height = Math.max(1, Math.round(r.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    const ro = new ResizeObserver(() => { resize(); draw(); });
    ro.observe(canvas);

    function stepPhysics() {
      if (ticks > 130) return;
      ticks++;
      const arr = Object.values(pos);
      for (let i = 0; i < arr.length; i++) {
        const a = arr[i];
        const targetAng = ((a.node.chNo - 1) / 12) * Math.PI * 2;
        const tx = a.node.id === STATE.focus ? 0 : Math.cos(targetAng) * 155;
        const ty = a.node.id === STATE.focus ? 0 : Math.sin(targetAng) * 155;
        a.vx += (tx - a.x) * 0.012; a.vy += (ty - a.y) * 0.012;
        for (let j = i + 1; j < arr.length; j++) {
          const b = arr[j], dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy + 1;
          if (d2 < 2600) { const f = 52 / d2; a.vx -= dx * f; a.vy -= dy * f; b.vx += dx * f; b.vy += dy * f; }
        }
      }
      simEdges.forEach(e => {
        const a = pos[e.a], b = pos[e.b]; if (!a || !b) return;
        const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy) || 1;
        const want = (e.a === STATE.focus || e.b === STATE.focus) ? 92 : 125;
        const f = (dist - want) * 0.018, fx = (dx / dist) * f, fy = (dy / dist) * f;
        a.vx += fx; a.vy += fy; b.vx -= fx; b.vy -= fy;
      });
      arr.forEach(p => { if (p.node.id === STATE.focus) { p.x = 0; p.y = 0; return; } p.vx *= 0.78; p.vy *= 0.78; p.x += p.vx; p.y += p.vy; });
    }

    function hitNode(sx, sy) {
      const r = canvas.getBoundingClientRect();
      const wx = (sx - r.width / 2 - cam.x) / cam.k, wy = (sy - r.height / 2 - cam.y) / cam.k;
      let best = null, bestD = 16 / cam.k;
      for (const p of Object.values(pos)) { const d = Math.hypot(p.x - wx, p.y - wy); if (d < bestD) { bestD = d; best = p.node; } }
      return best;
    }

    function draw() {
      const r = canvas.getBoundingClientRect(), W = r.width, H = r.height;
      ctx.clearRect(0, 0, W, H);
      ctx.save();
      ctx.translate(W / 2 + cam.x, H / 2 + cam.y);
      ctx.scale(cam.k, cam.k);
      const egoSet = new Set([STATE.focus, ...(adj[STATE.focus] || []).map(x => x.id)]);
      simEdges.forEach(e => {
        const a = pos[e.a], b = pos[e.b]; if (!a || !b) return;
        const isEgo = e.a === STATE.focus || e.b === STATE.focus;
        const isHist = !!e.hist;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
        if (isEgo) {
          ctx.strokeStyle = isHist ? '#ff8b6a' : 'rgba(229, 214, 180, 0.65)';
          ctx.lineWidth = (isHist ? 2.3 : 1.4) / cam.k;
          if (!isHist) ctx.setLineDash([4 / cam.k, 3 / cam.k]); else ctx.setLineDash([]);
        } else {
          ctx.strokeStyle = isHist ? 'rgba(255, 148, 114, 0.28)' : 'rgba(210,198,174,0.14)';
          ctx.lineWidth = 0.9 / cam.k;
          ctx.setLineDash([]);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      });
      Object.values(pos).forEach(p => {
        const n = p.node, ch = chById[n.ch] || { color: '#5b6c8f' };
        const isFocus = n.id === STATE.focus, isNb = egoSet.has(n.id), isHov = n.id === hoverId;
        const rad = isFocus ? 10.5 : (n.beyond ? 7.2 : (n.deep ? 5.8 : 4.2));
        ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
        ctx.fillStyle = ch.color;
        ctx.globalAlpha = (isFocus || isNb || isHov) ? 1.0 : 0.58;
        ctx.fill();
        if (isFocus || n.beyond || n.deep) {
          ctx.lineWidth = isFocus ? 2.8 : 1.4;
          ctx.strokeStyle = isFocus ? '#fff8dc' : (n.beyond ? '#ff7b66' : '#e7c574');
          ctx.stroke();
        }
        if (isFocus || isNb || isHov) {
          ctx.globalAlpha = 1;
          ctx.font = `${isFocus ? '700 12px' : '500 11px'} "IBM Plex Sans KR", sans-serif`;
          ctx.fillStyle = isFocus ? '#fff8dc' : '#eae1cf';
          ctx.textAlign = 'center';
          ctx.fillText(n.t.length > 14 ? n.t.slice(0, 13) + '…' : n.t, p.x, p.y - rad - 5);
        }
      });
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    function loop() { stepPhysics(); draw(); if (ticks <= 130) raf = requestAnimationFrame(loop); }
    raf = requestAnimationFrame(loop);

    canvas.addEventListener('pointerdown', ev => { dragging = true; dragMoved = false; lastPt = { x: ev.clientX, y: ev.clientY }; try { canvas.setPointerCapture(ev.pointerId); } catch (e) {} });
    canvas.addEventListener('pointermove', ev => {
      const rect = canvas.getBoundingClientRect();
      if (dragging) {
        const dx = ev.clientX - lastPt.x, dy = ev.clientY - lastPt.y;
        if (Math.hypot(dx, dy) > 3) dragMoved = true;
        cam.x += dx; cam.y += dy; lastPt = { x: ev.clientX, y: ev.clientY }; draw();
      } else {
        const hit = hitNode(ev.clientX - rect.left, ev.clientY - rect.top), nid = hit ? hit.id : '';
        if (nid !== hoverId) { hoverId = nid; canvas.style.cursor = nid ? 'pointer' : 'grab'; draw(); }
      }
    });
    canvas.addEventListener('pointerup', ev => {
      if (!dragging) return; dragging = false;
      if (!dragMoved) { const rect = canvas.getBoundingClientRect(), hit = hitNode(ev.clientX - rect.left, ev.clientY - rect.top); if (hit) onSelectNode(hit.id); }
    });
    canvas.addEventListener('wheel', ev => { ev.preventDefault(); cam.k = Math.max(0.45, Math.min(3.0, cam.k * (ev.deltaY < 0 ? 1.12 : 0.89))); draw(); }, { passive: false });
    box.querySelector('[data-z-in]').onclick = () => { cam.k = Math.min(3, cam.k * 1.22); draw(); };
    box.querySelector('[data-z-out]').onclick = () => { cam.k = Math.max(0.45, cam.k / 1.22); draw(); };
    box.querySelector('[data-z-reset]').onclick = () => { cam = { x: 0, y: 0, k: 1 }; ticks = 80; loop(); };
    netCleanup = () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }

  /* =========================================================================
   * 2. 양피지 역사 아틀라스 (세계 지도 + 열 갈래 전파 길 정거장 투어 공용)
   * ========================================================================= */
  let atlasCleanup = null;
  function mountAtlasCanvas(sectionEl, mappedNodes, onSelectPin, onSelectCluster) {
    if (atlasCleanup) { atlasCleanup(); atlasCleanup = null; }
    const box = sectionEl && sectionEl.querySelector('#hubAtlasBox');
    const canvas = box && box.querySelector('canvas');
    const tipEl = box && box.querySelector('#hubAtlasTip');
    if (!canvas || !ATLAS) return null;
    const ctx = canvas.getContext('2d');

    const ASPECT_X = 0.84;
    let cam = {
      lon: STATE.mapCam.lon,
      lat: STATE.mapCam.lat,
      zoom: STATE.mapCam.zoom
    };
    let animRaf = 0, hoverTarget = null, hitTargets = [];

    function isDarkMode() {
      const dt = document.documentElement.getAttribute('data-theme');
      if (dt === 'dark') return true;
      if (dt === 'light') return false;
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    }

    function baseScale(W, H) {
      const padX = 48, padY = 58;
      const availW = Math.max(120, W - padX);
      const availH = Math.max(100, H - padY);
      return Math.min(availW / (336 * ASPECT_X), availH / 122);
    }

    function project(lon, lat, W, H, bs) {
      const x = W * 0.5 + (lon - cam.lon) * bs * cam.zoom * ASPECT_X;
      const y = H * 0.52 - (lat - cam.lat) * bs * cam.zoom;
      return [x, y];
    }

    function unproject(sx, sy, W, H, bs) {
      const lon = cam.lon + (sx - W * 0.5) / (bs * cam.zoom * ASPECT_X);
      const lat = cam.lat - (sy - H * 0.52) / (bs * cam.zoom);
      return [lon, lat];
    }

    function clampCam() {
      cam.zoom = Math.max(0.95, Math.min(24.0, cam.zoom));
      cam.lon = Math.max(-172, Math.min(176, cam.lon));
      cam.lat = Math.max(-54, Math.min(72, cam.lat));
      STATE.mapCam = { lon: cam.lon, lat: cam.lat, zoom: cam.zoom };
    }

    function hideTip() {
      if (tipEl) tipEl.hidden = true;
    }

    function showTip(hit, W, H) {
      if (!tipEl || !hit) { hideTip(); return; }
      if (hit.kind === 'routeStop') {
        const n = hit.node, st = hit.stop;
        tipEl.innerHTML = `
          <span class="hub-atlas-tip-loc">${st.step}번째 정거장 · ${esc(st.role)}${n.yearLabel ? ' · ' + esc(cleanShortYear(n) || n.yearLabel) : ''}</span>
          <b class="hub-atlas-tip-t">${esc(n.t)} (${esc(cleanPlaceLine(n))})</b>
          <span class="hub-atlas-tip-ctx">${esc(st.note || n.geo_context || '')}</span>`;
      } else if (hit.kind === 'cluster') {
        const nodes = hit.nodes;
        const cities = [];
        nodes.forEach(n => {
          const sn = shortPlaceName(n);
          if (sn && !cities.includes(sn)) cities.push(sn);
        });
        const cityPreview = cities.slice(0, 4).join(' · ') + (cities.length > 4 ? ` 외 ${cities.length - 4}곳` : '');
        const singleSite = cities.length <= 1;
        tipEl.innerHTML = `
          <span class="hub-atlas-tip-loc">${esc(singleSite ? cleanPlaceLine(nodes[0]) : cityPreview)}</span>
          <b class="hub-atlas-tip-t">${singleSite ? `이 도시의 이야기 ${nodes.length}장` : `이 권역의 이야기 ${nodes.length}장`}</b>
          <span class="hub-atlas-tip-ctx">${singleSite ? '누르면 우측 패널에 이 도시의 이야기를 펼쳐요.' : '누르면 지도를 확대하고 목록을 펼쳐요.'}</span>`;
      } else {
        const n = hit.node;
        const sibCount = hit.nodes ? hit.nodes.length : 1;
        tipEl.innerHTML = `
          <span class="hub-atlas-tip-loc">${esc(cleanPlaceLine(n))}${n.yearLabel ? ' · ' + esc(cleanShortYear(n) || n.yearLabel) : ''}</span>
          <b class="hub-atlas-tip-t">${esc(n.t)}${sibCount > 1 ? ` (외 ${sibCount - 1}장)` : ''}</b>
          ${n.geo_context ? `<span class="hub-atlas-tip-ctx">${esc(n.geo_context)}</span>` : ''}`;
      }
      tipEl.hidden = false;
      const tr = tipEl.getBoundingClientRect();
      const tw = tr.width || 240, th = tr.height || 84;
      let left = hit.sx + 14;
      let top = hit.sy - th - 12;
      if (left + tw > W - 12) left = Math.max(10, hit.sx - tw - 14);
      if (top < 46) top = Math.min(H - th - 10, hit.sy + 14);
      tipEl.style.left = `${Math.round(left)}px`;
      tipEl.style.top = `${Math.round(top)}px`;
    }

    function flyTo(lon, lat, zoom) {
      cancelAnimationFrame(animRaf);
      hideTip();
      const sLon = cam.lon, sLat = cam.lat, sZ = cam.zoom;
      const t0 = performance.now(), dur = 400;
      function tick(now) {
        const p = Math.min(1, (now - t0) / dur);
        const e = 1 - Math.pow(1 - p, 3);
        cam.lon = sLon + (lon - sLon) * e;
        cam.lat = sLat + (lat - sLat) * e;
        cam.zoom = sZ + (zoom - sZ) * e;
        clampCam();
        draw();
        if (p < 1) animRaf = requestAnimationFrame(tick);
      }
      animRaf = requestAnimationFrame(tick);
    }

    function resize() {
      const r = canvas.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(r.width * dpr));
      canvas.height = Math.max(1, Math.round(r.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    const ro = new ResizeObserver(() => { resize(); draw(); });
    ro.observe(canvas);

    function drawArrowhead(x, y, ang, size, fill) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(size, 0);
      ctx.lineTo(-size * 0.9, -size * 0.62);
      ctx.lineTo(-size * 0.45, 0);
      ctx.lineTo(-size * 0.9, size * 0.62);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.restore();
    }

    function drawCompassRose(x, y, dark) {
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = dark ? 0.36 : 0.42;
      const stroke = dark ? '#d3b067' : '#6b4f2a';
      ctx.strokeStyle = stroke;
      ctx.fillStyle = stroke;
      ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 2);
        ctx.beginPath();
        ctx.moveTo(0, -17); ctx.lineTo(2.6, -3.5); ctx.lineTo(0, 0); ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(0, -17); ctx.lineTo(-2.6, -3.5); ctx.lineTo(0, 0); ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }
      ctx.font = '700 8.5px "Gowun Batang", serif';
      ctx.textAlign = 'center';
      ctx.fillText('N', 0, -20);
      ctx.restore();
    }

    function itemRadius(item) {
      const cnt = item.nodes.length;
      if (cnt === 1) {
        const n = item.nodes[0];
        if (item.hasFocus) return 7.4;
        return n.beyond ? 5.4 : (n.deep ? 4.8 : 4.2);
      }
      if (cnt <= 4) return 8.8;
      if (cnt <= 15) return 10.0;
      if (cnt <= 45) return 11.4;
      return 12.8;
    }

    function buildNonOverlappingItems(W, H, bs) {
      const focusId = STATE.focus;
      const egoIds = new Set([focusId, ...(adj[focusId] || []).map(x => x.id)]);
      const bySite = new Map();
      mappedNodes.forEach(n => {
        if (n.lat == null || n.lon == null) return;
        const key = n.site_key || `${n.lat.toFixed(2)},${n.lon.toFixed(2)}`;
        let g = bySite.get(key);
        if (!g) {
          g = { nodes: [], lonSum: 0, latSum: 0, sites: new Set([key]), hasFocus: false, hasNb: false };
          bySite.set(key, g);
        }
        g.nodes.push(n);
        g.lonSum += n.lon;
        g.latSum += n.lat;
        if (n.id === focusId) g.hasFocus = true;
        if (egoIds.has(n.id)) g.hasNb = true;
      });

      const items = [];
      bySite.forEach(g => {
        const lon = g.lonSum / g.nodes.length;
        const lat = g.latSum / g.nodes.length;
        const [sx, sy] = project(lon, lat, W, H, bs);
        if (sx < -36 || sx > W + 36 || sy < -36 || sy > H + 36) return;
        g.nodes.sort((a, b) => (b.id === focusId ? 1 : 0) - (a.id === focusId ? 1 : 0) || ((b.deep ? 1 : 0) - (a.deep ? 1 : 0)));
        items.push({ sx, sy, lonSum: g.lonSum, latSum: g.latSum, nodes: g.nodes, sites: g.sites, hasFocus: g.hasFocus, hasNb: g.hasNb });
      });

      const baseMergePx = cam.zoom < 1.6 ? 44 : (cam.zoom < 3.0 ? 36 : (cam.zoom < 5.5 ? 28 : (cam.zoom < 9.0 ? 20 : 0)));
      let merged = true;
      while (merged && items.length > 1) {
        merged = false;
        let bestI = -1, bestJ = -1, bestDist = Infinity;
        for (let i = 0; i < items.length; i++) {
          const a = items[i], rA = itemRadius(a);
          for (let j = i + 1; j < items.length; j++) {
            const b = items[j], rB = itemRadius(b);
            const minAllowed = Math.max(rA + rB + 7, baseMergePx);
            const d = Math.hypot(a.sx - b.sx, a.sy - b.sy);
            if (d < minAllowed && d < bestDist) { bestDist = d; bestI = i; bestJ = j; }
          }
        }
        if (bestI !== -1) {
          const a = items[bestI], b = items[bestJ];
          const na = a.nodes.length, nb = b.nodes.length, tot = na + nb;
          a.sx = (a.sx * na + b.sx * nb) / tot;
          a.sy = (a.sy * na + b.sy * nb) / tot;
          a.lonSum += b.lonSum;
          a.latSum += b.latSum;
          a.nodes = a.nodes.concat(b.nodes);
          b.sites.forEach(s => a.sites.add(s));
          a.hasFocus = a.hasFocus || b.hasFocus;
          a.hasNb = a.hasNb || b.hasNb;
          a.nodes.sort((x, y) => (y.id === focusId ? 1 : 0) - (x.id === focusId ? 1 : 0) || ((y.deep ? 1 : 0) - (x.deep ? 1 : 0)));
          items.splice(bestJ, 1);
          merged = true;
        }
      }
      return items;
    }

    function rectsOverlap(a, list) {
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        if (!(a.x1 < b.x0 || a.x0 > b.x1 || a.y1 < b.y0 || a.y0 > b.y1)) return true;
      }
      return false;
    }

    function draw() {
      const r = canvas.getBoundingClientRect(), W = r.width, H = r.height;
      if (W < 10 || H < 10) return;
      const dark = isDarkMode();
      const bs = baseScale(W, H);
      const [lonMin, latMax] = unproject(0, 0, W, H, bs);
      const [lonMax, latMin] = unproject(W, H, W, H, bs);

      const seaGrad = ctx.createRadialGradient(W * 0.5, H * 0.45, 20, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      if (dark) {
        seaGrad.addColorStop(0, '#141e38');
        seaGrad.addColorStop(1, '#0b1020');
      } else {
        seaGrad.addColorStop(0, '#e3d9c3');
        seaGrad.addColorStop(0.7, '#d6c9ae');
        seaGrad.addColorStop(1, '#c8b899');
      }
      ctx.fillStyle = seaGrad;
      ctx.fillRect(0, 0, W, H);

      const lonStep = cam.zoom >= 7 ? 2 : (cam.zoom >= 3.2 ? 5 : (cam.zoom >= 1.8 ? 15 : 30));
      const latStep = cam.zoom >= 7 ? 2 : (cam.zoom >= 3.2 ? 5 : (cam.zoom >= 1.8 ? 15 : 20));
      ctx.save();
      ctx.strokeStyle = dark ? 'rgba(186, 202, 238, 0.08)' : 'rgba(92, 71, 43, 0.12)';
      ctx.lineWidth = 0.7;
      for (let ln = Math.ceil(Math.max(-180, lonMin) / lonStep) * lonStep; ln <= Math.min(180, lonMax); ln += lonStep) {
        const [gx] = project(ln, 0, W, H, bs);
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
      }
      for (let lt = Math.ceil(Math.max(-60, latMin) / latStep) * latStep; lt <= Math.min(75, latMax); lt += latStep) {
        const [, gy] = project(0, lt, W, H, bs);
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
      }
      if (latMin < 0 && latMax > 0) {
        const [, eqY] = project(0, 0, W, H, bs);
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = dark ? 'rgba(211, 176, 103, 0.20)' : 'rgba(122, 88, 42, 0.24)';
        ctx.beginPath(); ctx.moveTo(0, eqY); ctx.lineTo(W, eqY); ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();

      const landTintsLight = ['#f6f0e2', '#efe7d4', '#f3ebd9', '#ece2cc', '#f7f2e7'];
      const landTintsDark = ['#202a46', '#1c2540', '#232e4d', '#1e2844', '#253152'];
      const tints = dark ? landTintsDark : landTintsLight;

      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ATLAS._countries.forEach(c => {
        const [bx0, by0, bx1, by1] = c.bb;
        if (bx1 < lonMin - 2 || bx0 > lonMax + 2 || by1 < latMin - 2 || by0 > latMax + 2) return;
        ctx.fillStyle = tints[c.c % tints.length];
        ctx.strokeStyle = dark ? 'rgba(211, 176, 103, 0.28)' : 'rgba(104, 79, 48, 0.42)';
        ctx.lineWidth = cam.zoom >= 4 ? 0.9 : 0.65;

        c.polys.forEach(poly => {
          ctx.beginPath();
          poly.forEach(ring => {
            for (let i = 0; i < ring.length; i++) {
              const [sx, sy] = project(ring[i][0], ring[i][1], W, H, bs);
              if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
            }
            ctx.closePath();
          });
          ctx.save();
          if (!dark) {
            ctx.shadowColor = 'rgba(116, 88, 48, 0.18)';
            ctx.shadowBlur = 4;
          }
          ctx.fill('evenodd');
          ctx.restore();
          ctx.stroke();
        });
      });

      ctx.fillStyle = dark ? '#111a31' : '#d8cbb2';
      ctx.strokeStyle = dark ? 'rgba(170, 192, 235, 0.24)' : 'rgba(98, 76, 48, 0.36)';
      ctx.lineWidth = 0.6;
      ATLAS._lakes.forEach(ring => {
        if (!ring.length) return;
        const [x0, y0] = ring[0];
        if (x0 < lonMin - 15 || x0 > lonMax + 15 || y0 < latMin - 15 || y0 > latMax + 15) return;
        ctx.beginPath();
        for (let i = 0; i < ring.length; i++) {
          const [sx, sy] = project(ring[i][0], ring[i][1], W, H, bs);
          if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });

      if (cam.zoom >= 2.6) {
        ctx.strokeStyle = dark ? 'rgba(225, 195, 128, 0.50)' : 'rgba(86, 63, 35, 0.58)';
        ctx.lineWidth = cam.zoom >= 5 ? 1.1 : 0.8;
        const drawHi = lines => {
          lines.forEach(line => {
            if (!line.length) return;
            ctx.beginPath();
            for (let i = 0; i < line.length; i++) {
              const [sx, sy] = project(line[i][0], line[i][1], W, H, bs);
              if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
            }
            ctx.stroke();
          });
        };
        if (lonMax > 123 && lonMin < 133 && latMax > 32 && latMin < 44) drawHi(ATLAS._hiKorea);
        if (lonMax > 21 && lonMin < 38 && latMax > 27 && latMin < 43) drawHi(ATLAS._hiLevant);
      }
      ctx.restore();

      ctx.save();
      ctx.textAlign = 'center';
      (ATLAS.waterLabels || []).forEach(wl => {
        if (cam.zoom < (wl.minZ || 0.8) || cam.zoom > (wl.maxZ || 30)) return;
        if (wl.lon < lonMin || wl.lon > lonMax || wl.lat < latMin || wl.lat > latMax) return;
        const [wx, wy] = project(wl.lon, wl.lat, W, H, bs);
        if (wx < 40 || wx > W - 40 || wy < 48 || wy > H - 24) return;
        ctx.font = `italic 600 ${Math.max(10, (wl.sz || 12) - 1)}px "Gowun Batang", serif`;
        ctx.fillStyle = dark ? 'rgba(155, 178, 224, 0.28)' : 'rgba(84, 67, 44, 0.36)';
        ctx.fillText(wl.t, wx, wy);
      });
      ctx.restore();

      const activeRoute = (STATE.view === 'routes' && STATE.routeId) ? routeById[STATE.routeId] : null;
      const focusNode = byId[STATE.focus];

      function drawVerifiedArc(ux, uy, vx, vy, emph) {
        const dx = vx - ux, dy = vy - uy;
        const dist = Math.hypot(dx, dy);
        if (dist < 6) return;
        const lift = Math.min(110, Math.max(16, dist * 0.21));
        const mx = (ux + vx) * 0.5;
        const my = (uy + vy) * 0.5 - lift;
        const glowCol = dark ? 'rgba(255, 198, 102, 0.26)' : 'rgba(168, 44, 33, 0.20)';
        const mainCol = dark ? (emph ? '#ffd875' : '#f39c63') : (emph ? '#9e261b' : '#b33c2a');

        ctx.beginPath();
        ctx.moveTo(ux, uy);
        ctx.quadraticCurveTo(mx, my, vx, vy);
        ctx.strokeStyle = glowCol;
        ctx.lineWidth = emph ? 5.2 : 4.2;
        ctx.setLineDash([]);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(ux, uy);
        ctx.quadraticCurveTo(mx, my, vx, vy);
        ctx.strokeStyle = mainCol;
        ctx.lineWidth = emph ? 2.4 : 1.95;
        ctx.stroke();

        const t = 0.60;
        const qx = (1 - t) * (1 - t) * ux + 2 * (1 - t) * t * mx + t * t * vx;
        const qy = (1 - t) * (1 - t) * uy + 2 * (1 - t) * t * my + t * t * vy;
        const dtx = 2 * (1 - t) * (mx - ux) + 2 * t * (vx - mx);
        const dty = 2 * (1 - t) * (my - uy) + 2 * t * (vy - my);
        drawArrowhead(qx, qy, Math.atan2(dty, dtx), emph ? 5.8 : 5.0, mainCol);
      }

      if (activeRoute) {
        hitTargets = [];
        const routeStopIds = new Set(activeRoute.stops.map(s => s.id));

        ctx.save();
        ctx.globalAlpha = dark ? 0.18 : 0.20;
        mappedNodes.forEach(n => {
          if (n.lat == null || n.lon == null || routeStopIds.has(n.id)) return;
          const [px, py] = project(n.lon, n.lat, W, H, bs);
          if (px < -10 || px > W + 10 || py < -10 || py > H + 10) return;
          ctx.beginPath();
          ctx.arc(px, py, 2.8, 0, Math.PI * 2);
          ctx.fillStyle = sphColorById[n.sphere_id] || '#5a4632';
          ctx.fill();
        });
        ctx.restore();

        ctx.save();
        (activeRoute.links || []).forEach(lk => {
          const u = byId[lk.from], v = byId[lk.to];
          if (!u || !v || u.lat == null || v.lat == null) return;
          const [ux, uy] = project(u.lon, u.lat, W, H, bs);
          const [vx, vy] = project(v.lon, v.lat, W, H, bs);
          const isFocusEdge = (u.id === STATE.focus || v.id === STATE.focus);
          drawVerifiedArc(ux, uy, vx, vy, isFocusEdge);
        });
        ctx.restore();

        const routeOccupied = [];
        const stopProjected = [];
        activeRoute.stops.forEach((st, idx) => {
          const n = byId[st.id];
          if (!n || n.lat == null || n.lon == null) return;
          const [sx, sy] = project(n.lon, n.lat, W, H, bs);
          const isFocus = n.id === STATE.focus;
          const rad = isFocus ? 12.4 : 10.6;
          const key = `rt-${st.id}`;
          const isHov = hoverTarget && hoverTarget.key === key;
          hitTargets.push({ key, kind: 'routeStop', sx, sy, r: rad + 5, node: n, stop: st, stepIdx: idx });
          routeOccupied.push({ x0: sx - rad - 4, y0: sy - rad - 4, x1: sx + rad + 4, y1: sy + rad + 4 });
          stopProjected.push({ st, n, sx, sy, rad, isFocus, isHov });
        });

        stopProjected.forEach(({ st, sx, sy, rad, isFocus, isHov }) => {
          ctx.save();
          if (isFocus || isHov) {
            ctx.beginPath();
            ctx.arc(sx, sy, rad + 5.6, 0, Math.PI * 2);
            ctx.fillStyle = dark ? 'rgba(255, 216, 117, 0.34)' : 'rgba(158, 38, 27, 0.25)';
            ctx.fill();
          }
          ctx.beginPath();
          ctx.arc(sx, sy, rad, 0, Math.PI * 2);
          ctx.fillStyle = isFocus ? '#9e261b' : (dark ? '#2b3e74' : '#58381f');
          ctx.fill();
          ctx.lineWidth = isFocus ? 2.5 : 1.9;
          ctx.strokeStyle = isFocus ? '#fff8df' : '#f2d388';
          ctx.stroke();

          ctx.font = '700 11px "IBM Plex Sans KR", sans-serif';
          ctx.fillStyle = '#fffaf0';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(st.step), sx, sy + 0.5);
          ctx.restore();
        });

        ctx.save();
        ctx.lineJoin = 'round';
        ctx.miterLimit = 2;
        stopProjected.forEach(({ st, n, sx, sy, rad, isFocus }) => {
          const shortYr = cleanShortYear(n);
          const labelTxt = `${st.step}. ${shortPlaceName(n)}${shortYr ? ' (' + shortYr + ')' : ''}`;
          ctx.font = `${isFocus ? '700 12px' : '700 11px'} "Gowun Batang", serif`;
          const tw = ctx.measureText(labelTxt).width;
          const padX = 5, th = 12;
          const candidates = [
            { align: 'center', tx: sx, ty: sy - rad - 6, box: { x0: sx - tw / 2 - padX, y0: sy - rad - 6 - th, x1: sx + tw / 2 + padX, y1: sy - rad - 3 } },
            { align: 'center', tx: sx, ty: sy + rad + 13, box: { x0: sx - tw / 2 - padX, y0: sy + rad + 3, x1: sx + tw / 2 + padX, y1: sy + rad + 15 } },
            { align: 'left',   tx: sx + rad + 6, ty: sy + 4, box: { x0: sx + rad + 4, y0: sy - 7, x1: sx + rad + 8 + tw, y1: sy + 6 } },
            { align: 'right',  tx: sx - rad - 6, ty: sy + 4, box: { x0: sx - rad - 8 - tw, y0: sy - 7, x1: sx - rad - 4, y1: sy + 6 } }
          ];
          for (const cPos of candidates) {
            if (cPos.box.x0 < 12 || cPos.box.x1 > W - 12 || cPos.box.y0 < 14 || cPos.box.y1 > H - 14) continue;
            if (!rectsOverlap(cPos.box, routeOccupied)) {
              routeOccupied.push(cPos.box);
              ctx.textAlign = cPos.align;
              ctx.lineWidth = 3.4;
              ctx.strokeStyle = dark ? 'rgba(12, 17, 34, 0.94)' : 'rgba(249, 244, 232, 0.95)';
              ctx.strokeText(labelTxt, cPos.tx, cPos.ty);
              ctx.fillStyle = isFocus ? (dark ? '#ffe08a' : '#8f2419') : (dark ? '#f3ead5' : '#261b10');
              ctx.fillText(labelTxt, cPos.tx, cPos.ty);
              break;
            }
          }
        });
        ctx.restore();
      } else {
        if (focusNode && focusNode.lat != null && focusNode.lon != null) {
          const [fx, fy] = project(focusNode.lon, focusNode.lat, W, H, bs);
          const nbs = adj[focusNode.id] || [];
          ctx.save();
          nbs.forEach(nb => {
            if (nb.isHist) return;
            const tn = nb.node;
            if (!tn || tn.lat == null || tn.lon == null) return;
            const [tx, ty] = project(tn.lon, tn.lat, W, H, bs);
            const dist = Math.hypot(tx - fx, ty - fy);
            if (dist < 6) return;
            const lift = Math.min(95, Math.max(14, dist * 0.18));
            const mx = (fx + tx) * 0.5;
            const my = (fy + ty) * 0.5 - lift;
            ctx.beginPath();
            ctx.moveTo(fx, fy);
            ctx.quadraticCurveTo(mx, my, tx, ty);
            ctx.strokeStyle = dark ? 'rgba(198, 208, 232, 0.42)' : 'rgba(104, 82, 54, 0.48)';
            ctx.lineWidth = 1.35;
            ctx.setLineDash([4, 4]);
            ctx.stroke();
            ctx.setLineDash([]);
          });
          nbs.forEach(nb => {
            if (!nb.isHist) return;
            const tn = nb.node;
            if (!tn || tn.lat == null || tn.lon == null) return;
            const [tx, ty] = project(tn.lon, tn.lat, W, H, bs);
            if (nb.histDir === 'out') drawVerifiedArc(fx, fy, tx, ty, true);
            else drawVerifiedArc(tx, ty, fx, fy, true);
          });
          ctx.restore();
        }

        const items = buildNonOverlappingItems(W, H, bs);
        hitTargets = [];
        const occupied = [
          // 좌상단 플로팅 렌즈 바 및 우하단 줌 컨트롤 영역과 지명 라벨 충돌 회피
          { x0: 0, y0: 0, x1: W, y1: 42 },
          { x0: W - 140, y0: H - 46, x1: W, y1: H }
        ];
        const labelCandidates = [];

        items.forEach((item, idx) => {
          const cnt = item.nodes.length;
          const rad = itemRadius(item);
          const key = cnt > 1 ? `cl-${idx}` : item.nodes[0].id;
          const isHov = hoverTarget && hoverTarget.key === key;

          if (cnt > 1) {
            hitTargets.push({
              key, kind: 'cluster', sx: item.sx, sy: item.sy, r: rad + 4,
              nodes: item.nodes, sites: item.sites, lonSum: item.lonSum, latSum: item.latSum
            });
            occupied.push({
              x0: item.sx - rad - 22, y0: item.sy - rad - 18,
              x1: item.sx + rad + 22, y1: item.sy + rad + 18
            });

            ctx.save();
            if (item.hasFocus) {
              ctx.beginPath();
              ctx.arc(item.sx, item.sy, rad + 4.5, 0, Math.PI * 2);
              ctx.fillStyle = dark ? 'rgba(255, 217, 120, 0.28)' : 'rgba(174, 51, 40, 0.22)';
              ctx.fill();
            }
            ctx.beginPath();
            ctx.arc(item.sx, item.sy, rad, 0, Math.PI * 2);
            ctx.fillStyle = item.hasFocus ? '#9c2f23' : (dark ? '#263a6e' : '#4a3622');
            ctx.fill();
            ctx.lineWidth = (item.hasFocus || isHov) ? 2.2 : 1.6;
            ctx.strokeStyle = item.hasFocus ? '#fff6db' : (dark ? '#ebcb7e' : '#f6ecd4');
            ctx.stroke();

            ctx.font = `700 ${cnt >= 100 ? '9.5px' : '10.5px'} "IBM Plex Sans KR", sans-serif`;
            ctx.fillStyle = '#fffaf0';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(String(cnt), item.sx, item.sy + 0.5);
            ctx.restore();

            if (item.hasFocus || (cam.zoom >= 5.2 && item.sites.size === 1)) {
              labelCandidates.push({
                sx: item.sx, sy: item.sy, rad,
                text: shortPlaceName(item.nodes[0]),
                prio: item.hasFocus ? 100 : (20 + cnt)
              });
            }
          } else {
            const n = item.nodes[0];
            hitTargets.push({
              key, kind: 'pin', sx: item.sx, sy: item.sy, r: Math.max(9, rad + 4),
              node: n, nodes: item.nodes
            });
            occupied.push({
              x0: item.sx - rad - 3, y0: item.sy - rad - 3,
              x1: item.sx + rad + 3, y1: item.sy + rad + 3
            });

            ctx.save();
            if (item.hasFocus) {
              ctx.beginPath();
              ctx.arc(item.sx, item.sy, rad + 4.8, 0, Math.PI * 2);
              ctx.fillStyle = dark ? 'rgba(255, 217, 120, 0.30)' : 'rgba(174, 51, 40, 0.24)';
              ctx.fill();
            }
            ctx.beginPath();
            ctx.arc(item.sx, item.sy, rad, 0, Math.PI * 2);
            ctx.fillStyle = sphColorById[n.sphere_id] || (chById[n.ch] && chById[n.ch].color) || '#233A7C';
            ctx.fill();
            ctx.lineWidth = (item.hasFocus || isHov) ? 2.3 : 1.35;
            ctx.strokeStyle = item.hasFocus ? '#fff9e6' : (dark ? '#e8c776' : '#fbf4e3');
            ctx.stroke();
            ctx.restore();

            if (item.hasFocus || item.hasNb || cam.zoom >= 2.6) {
              labelCandidates.push({
                sx: item.sx, sy: item.sy, rad,
                text: shortPlaceName(n),
                isFocus: item.hasFocus,
                prio: item.hasFocus ? 100 : (item.hasNb ? 60 : (n.beyond ? 30 : (n.deep ? 20 : 10)))
              });
            }
          }
        });

        labelCandidates.sort((a, b) => b.prio - a.prio);
        const maxLabels = cam.zoom < 1.6 ? 6 : (cam.zoom < 3.2 ? 10 : (cam.zoom < 6.0 ? 15 : 22));
        let placedCount = 0;

        ctx.save();
        ctx.textAlign = 'center';
        ctx.lineJoin = 'round';
        ctx.miterLimit = 2;

        for (let i = 0; i < labelCandidates.length && placedCount < maxLabels; i++) {
          const c = labelCandidates[i];
          if (!c.text) continue;
          ctx.font = `${c.isFocus ? '700 12px' : '700 11px'} "Gowun Batang", serif`;
          const tw = ctx.measureText(c.text).width;
          const padX = 6, textH = 12;

          const tryPositions = [
            { tx: c.sx, ty: c.sy - c.rad - 5, box: { x0: c.sx - tw / 2 - padX, y0: c.sy - c.rad - 5 - textH, x1: c.sx + tw / 2 + padX, y1: c.sy - c.rad - 2 } },
            { tx: c.sx, ty: c.sy + c.rad + 12, box: { x0: c.sx - tw / 2 - padX, y0: c.sy + c.rad + 2, x1: c.sx + tw / 2 + padX, y1: c.sy + c.rad + 14 } }
          ];

          for (const pos of tryPositions) {
            if (pos.box.x0 < 16 || pos.box.x1 > W - 16 || pos.box.y0 < 44 || pos.box.y1 > H - 14) continue;
            if (!rectsOverlap(pos.box, occupied)) {
              occupied.push(pos.box);
              ctx.lineWidth = c.isFocus ? 3.6 : 3.1;
              ctx.strokeStyle = dark ? 'rgba(12, 17, 34, 0.92)' : 'rgba(248, 242, 229, 0.94)';
              ctx.strokeText(c.text, pos.tx, pos.ty);
              ctx.fillStyle = c.isFocus ? (dark ? '#ffe08a' : '#8f2419') : (dark ? '#efe6d2' : '#2b2015');
              ctx.fillText(c.text, pos.tx, pos.ty);
              placedCount++;
              break;
            }
          }
        }
        ctx.restore();
      }

      ctx.save();
      ctx.strokeStyle = dark ? 'rgba(211, 176, 103, 0.36)' : 'rgba(98, 73, 40, 0.52)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(5, 5, W - 10, H - 10);
      ctx.lineWidth = 0.7;
      ctx.strokeRect(9, 9, W - 18, H - 18);
      if (W > 420 && H > 230) drawCompassRose(32, H - 32, dark);
      ctx.restore();
    }

    draw();

    function pickAt(sx, sy) {
      for (let i = hitTargets.length - 1; i >= 0; i--) {
        const t = hitTargets[i];
        if (Math.hypot(t.sx - sx, t.sy - sy) <= t.r) return t;
      }
      return null;
    }

    let dragging = false, dragMoved = false, lastPt = { x: 0, y: 0 };
    canvas.addEventListener('pointerdown', ev => {
      cancelAnimationFrame(animRaf);
      dragging = true; dragMoved = false;
      hideTip();
      lastPt = { x: ev.clientX, y: ev.clientY };
      try { canvas.setPointerCapture(ev.pointerId); } catch (e) {}
    });
    canvas.addEventListener('pointermove', ev => {
      const rect = canvas.getBoundingClientRect();
      const sx = ev.clientX - rect.left, sy = ev.clientY - rect.top;
      if (dragging) {
        const dx = ev.clientX - lastPt.x, dy = ev.clientY - lastPt.y;
        if (Math.hypot(dx, dy) > 3) dragMoved = true;
        const bs = baseScale(rect.width, rect.height);
        cam.lon -= dx / (bs * cam.zoom * ASPECT_X);
        cam.lat += dy / (bs * cam.zoom);
        STATE.lens = '';
        clampCam();
        lastPt = { x: ev.clientX, y: ev.clientY };
        draw();
      } else {
        const hit = pickAt(sx, sy);
        const prevKey = hoverTarget ? hoverTarget.key : '';
        const nextKey = hit ? hit.key : '';
        hoverTarget = hit;
        if (prevKey !== nextKey) {
          canvas.style.cursor = hit ? 'pointer' : 'grab';
          draw();
        }
        if (hit) showTip(hit, rect.width, rect.height);
        else hideTip();
      }
    });
    canvas.addEventListener('pointerleave', () => {
      hoverTarget = null;
      hideTip();
      draw();
    });
    canvas.addEventListener('pointerup', ev => {
      if (!dragging) return;
      dragging = false;
      if (!dragMoved) {
        const rect = canvas.getBoundingClientRect();
        const hit = pickAt(ev.clientX - rect.left, ev.clientY - rect.top);
        if (hit) {
          hideTip();
          if (hit.kind === 'routeStop') {
            onSelectPin(hit.node.id, hit.stepIdx);
          } else if (hit.kind === 'pin') {
            onSelectPin(hit.node.id, null);
          } else if (hit.kind === 'cluster') {
            const cLon = hit.lonSum / hit.nodes.length;
            const cLat = hit.latSum / hit.nodes.length;
            const singleCity = hit.sites && hit.sites.size === 1;
            if (!singleCity && cam.zoom < 7.5) {
              STATE.lens = '';
              flyTo(cLon, cLat, Math.min(9.2, cam.zoom * 2.1));
              onSelectCluster(hit.nodes, singleCity ? cleanPlaceLine(hit.nodes[0]) : '이 권역의 도시 이야기');
            } else {
              if (cam.zoom < 6.2) {
                STATE.lens = '';
                flyTo(cLon, cLat, 6.8);
              }
              onSelectCluster(hit.nodes, singleCity ? cleanPlaceLine(hit.nodes[0]) : '이 주변 지역의 이야기');
            }
          }
        }
      }
    });
    canvas.addEventListener('wheel', ev => {
      ev.preventDefault();
      cancelAnimationFrame(animRaf);
      hideTip();
      const rect = canvas.getBoundingClientRect();
      const bs = baseScale(rect.width, rect.height);
      const mx = ev.clientX - rect.left, my = ev.clientY - rect.top;
      const [mLon, mLat] = unproject(mx, my, rect.width, rect.height, bs);
      const factor = ev.deltaY < 0 ? 1.2 : 0.84;
      cam.zoom = Math.max(0.95, Math.min(24.0, cam.zoom * factor));
      cam.lon = mLon - (mx - rect.width * 0.5) / (bs * cam.zoom * ASPECT_X);
      cam.lat = mLat + (my - rect.height * 0.52) / (bs * cam.zoom);
      STATE.lens = '';
      clampCam();
      draw();
    }, { passive: false });

    const zIn = sectionEl.querySelector('[data-az-in]');
    const zOut = sectionEl.querySelector('[data-az-out]');
    const zWorld = sectionEl.querySelector('[data-az-world]');
    if (zIn) zIn.onclick = () => { STATE.lens = ''; flyTo(cam.lon, cam.lat, Math.min(24, cam.zoom * 1.5)); };
    if (zOut) zOut.onclick = () => { STATE.lens = ''; flyTo(cam.lon, cam.lat, Math.max(0.95, cam.zoom / 1.5)); };
    if (zWorld) zWorld.onclick = () => {
      STATE.lens = 'world';
      STATE.clusterCards = null;
      if (STATE.view === 'routes' && STATE.routeId && routeById[STATE.routeId]) {
        const rc = routeById[STATE.routeId].cam;
        flyTo(rc.lon, rc.lat, rc.zoom);
        return;
      }
      sectionEl.querySelectorAll('[data-lens-id]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.lensId === 'world')));
      flyTo(8.0, 18.0, 1.0);
    };

    atlasCleanup = () => { cancelAnimationFrame(animRaf); ro.disconnect(); };
    return { flyTo, redraw: draw };
  }

  /* =========================================================================
   * 3. 허브 메인 화면 렌더링
   * ========================================================================= */
  function ensureDefaultRouteSelection() {
    const routesList = (G && G.historicalRoutes) || [];
    if (!routesList.length) return null;
    let rt = STATE.routeId ? routeById[STATE.routeId] : null;
    if (!rt) {
      rt = routesList[0];
      STATE.routeId = rt.id;
      STATE.routeStepIdx = 0;
    }
    const idx = Math.max(0, Math.min(rt.stops.length - 1, STATE.routeStepIdx || 0));
    STATE.routeStepIdx = idx;
    return rt;
  }

  async function renderHub() {
    const viewEl = document.getElementById('view');
    if (!viewEl) return;
    document.body.classList.remove('on-cover', 'lock');
    const sheet = document.getElementById('sheet');
    if (sheet) sheet.hidden = true;

    const hp = parseHubHash();
    viewEl.innerHTML = `<div class="wrap hub-page"><div class="hub-loading">탐색 지도를 펼치는 중입니다…</div></div>`;
    try {
      await Promise.all([ensureGraph(), ensureAtlas()]);
    } catch (e) {
      viewEl.innerHTML = `<div class="wrap hub-page"><div class="hub-loading">탐색 데이터를 불러오지 못했습니다. 새로고침해 주세요.</div></div>`;
      return;
    }

    if (hp) {
      if (hp.focus && byId[hp.focus]) STATE.focus = hp.focus;
      if (hp.view && ['map', 'routes', 'era', 'net', 'beyond'].includes(hp.view)) {
        STATE.view = hp.view;
      }
      if (hp.ch) STATE.ch = hp.ch;
      if (hp.era) STATE.era = hp.era;
      if (hp.region) STATE.region = hp.region;
      if (hp.sphere) STATE.sphere = hp.sphere;
      if (hp.route && routeById[hp.route]) {
        const rt = routeById[hp.route];
        STATE.view = 'routes';
        STATE.routeId = rt.id;
        STATE.routeStepIdx = 0;
        STATE.lens = '';
        STATE.clusterCards = null;
        STATE.mapCam = { lon: rt.cam.lon, lat: rt.cam.lat, zoom: rt.cam.zoom };
        if (!hp.focus && rt.stops && rt.stops[0]) STATE.focus = rt.stops[0].id;
      } else if (hp.lens) {
        const lObj = LENS_PRESETS.find(l => l.id === hp.lens);
        if (lObj) {
          STATE.view = 'map';
          STATE.lens = lObj.id;
          STATE.routeId = '';
          STATE.mapCam = { lon: lObj.lon, lat: lObj.lat, zoom: lObj.zoom };
        }
      }
      if (hp.zoom === 'city' && byId[STATE.focus]) {
        const fn = byId[STATE.focus];
        STATE.view = 'map';
        STATE.routeId = '';
        if (fn.lat != null && fn.lon != null) {
          STATE.lens = '';
          STATE.mapCam = { lon: fn.lon, lat: fn.lat, zoom: cityZoomFor(fn) };
          const sibs = sameSiteNodesFor(fn, filterNodes());
          STATE.clusterCards = sibs.length > 1 ? sibs : null;
          STATE.clusterLabel = sibs.length > 1 ? cleanPlaceLine(fn) : '';
        }
      } else if ((!hp.view || hp.view === 'map') && !hp.zoom && !hp.lens && !hp.route) {
        STATE.view = 'map';
        STATE.routeId = '';
        STATE.lens = 'world';
        STATE.mapCam = { lon: 8.0, lat: 18.0, zoom: 1.0 };
      }
    }
    if (STATE.view === 'routes') {
      const rt = ensureDefaultRouteSelection();
      if (rt && rt.stops[STATE.routeStepIdx]) STATE.focus = rt.stops[STATE.routeStepIdx].id;
    }
    if (!byId[STATE.focus]) STATE.focus = 'sci-meridian';
    await drawHubDOM(viewEl);
    window.scrollTo(0, 0);
  }

  function renderDietCardHTML(n) {
    const ch = chById[n.ch] || { color: '#233A7C' };
    const subLine = cleanCardSub(n);
    const locLine = cleanPlaceLine(n);
    return `<article class="hub-card-item" style="--pc:${ch.color}">
      <a class="hub-card-th" href="${esc(cardHref(n))}" data-card-id="${esc(n.id)}" aria-label="${esc(n.t)} 열기">${n.img && !n.typ ? `<img src="${esc(n.img)}" alt="" loading="lazy">` : esc([...n.t][0] || '글')}</a>
      <div class="hub-card-main">
        <a class="hub-card-link" href="${esc(cardHref(n))}" data-card-id="${esc(n.id)}">
          <b>${esc(n.t)}</b>
          <span class="hub-card-sub">${esc(subLine)}</span>
        </a>
        <button type="button" class="hub-card-loc" data-geo-jump="${esc(n.id)}" title="지도에서 이 장소 보기">${esc(locLine)}</button>
      </div>
    </article>`;
  }

  function renderTourStepperInnerHTML(rt) {
    if (!rt || !rt.stops || !rt.stops.length) return '';
    const idx = Math.max(0, Math.min(rt.stops.length - 1, STATE.routeStepIdx || 0));
    const st = rt.stops[idx];
    const sn = byId[st.id];
    const placeTxt = sn ? cleanPlaceLine(sn) : '';
    const yrTxt = sn ? cleanShortYear(sn) : '';
    return `
      <button type="button" class="hub-tour-nav" data-tour-prev>← 이전 정거장</button>
      <span class="hub-tour-status">${idx + 1} / ${rt.stops.length} · ${esc(placeTxt)}${yrTxt ? ` (${esc(yrTxt)})` : ''}</span>
      <span class="hub-tour-dots" role="group" aria-label="정거장 바로가기">
        ${rt.stops.map((s, i) => `<button type="button" class="hub-tour-dot${i === idx ? ' on' : ''}" data-tour-idx="${i}" title="${i + 1}번째 정거장">${i + 1}</button>`).join('')}
      </span>
      <button type="button" class="hub-tour-nav" data-tour-next>다음 정거장 →</button>`;
  }

  function renderInspectorHTML(focusNode, focusCh, focusNbs, forAtlas, filteredPool) {
    const activeRoute = (forAtlas && STATE.view === 'routes' && STATE.routeId) ? routeById[STATE.routeId] : null;
    const routeDrawerHTML = activeRoute
      ? `<div class="hub-route-drawer">
          <b class="hub-route-title">${esc(activeRoute.title)}</b>
          <span class="hub-route-span">${esc(activeRoute.eraSpan)}</span>
          <p class="hub-route-sum">${esc(activeRoute.summary)}</p>
          <ol class="hub-route-stops hub-thin-scroll">
            ${activeRoute.stops.map((st, idx) => {
              const sn = byId[st.id];
              if (!sn) return '';
              return `<li>
                <div class="hub-route-stop${sn.id === focusNode.id ? ' on' : ''}" data-route-stop="${esc(sn.id)}" data-route-idx="${idx}" role="button" tabindex="0">
                  <span class="hub-route-num">${st.step}</span>
                  <span class="hub-route-body">
                    <span class="hub-route-st-top">
                      <b>${esc(sn.t)}</b>
                      ${(sn.deep || sn.inSite) ? `<a class="hub-city-open" href="${esc(cardHref(sn))}">열기</a>` : ''}
                    </span>
                    <span class="hub-route-st-meta">${esc(cleanShortYear(sn) || sn.yearLabel || '')} · ${esc(cleanPlaceLine(sn))} · <em>${esc(st.role)}</em></span>
                    <span class="hub-route-st-note">${esc(st.note)}</span>
                  </span>
                </div>
              </li>`;
            }).join('')}
          </ol>
        </div>`
      : '';

    let cityList = (!activeRoute && forAtlas && STATE.clusterCards && STATE.clusterCards.length > 1) ? STATE.clusterCards : null;
    let cityTitle = STATE.clusterLabel || '';
    if (!activeRoute && forAtlas && !cityList && focusNode && focusNode.lat != null) {
      const sibs = sameSiteNodesFor(focusNode, filteredPool);
      if (sibs.length > 1) {
        cityList = sibs;
        cityTitle = cleanPlaceLine(focusNode);
      }
    }

    const cityDrawerHTML = (!activeRoute && forAtlas && cityList && cityList.length > 1)
      ? `<div class="hub-city-drawer">
          <div class="hub-city-drawer-hd">
            <b>${esc(cityTitle || '이 지역의 이야기')} (${cityList.length}장)</b>
            <small>눌러서 전환</small>
          </div>
          <ul class="hub-city-list hub-thin-scroll">
            ${cityList.map(cn => `
              <li>
                <div class="hub-city-row${cn.id === focusNode.id ? ' on' : ''}" data-city-pick="${esc(cn.id)}" role="button" tabindex="0">
                  <span style="min-width:0">
                    <span class="hub-city-row-t">${esc(cn.t)}</span>
                    <span class="hub-city-row-m">${cn.chNo}장${cn.yearLabel ? ' · ' + esc(cleanShortYear(cn) || cn.yearLabel) : ''}</span>
                  </span>
                  ${(cn.deep || cn.inSite) ? `<a class="hub-city-open" href="${esc(cardHref(cn))}">열기</a>` : ''}
                </div>
              </li>`).join('')}
          </ul>
        </div>`
      : '';

    const egoHeading = `함께 이어지는 이야기 (${focusNbs.length}편)`;
    const fullLocText = `${focusNode.place_label || focusNode.place || '보편 전통'}${focusNode.culture_sphere ? ' · ' + focusNode.culture_sphere : ''}`;

    return `
      <aside class="hub-inspector" aria-live="polite">
        ${routeDrawerHTML}
        ${cityDrawerHTML}
        <p class="hub-insp-k">${focusCh.no}장 ${esc(focusCh.t)}${focusNode.yearLabel ? ' · ' + esc(focusNode.yearLabel) : ''}</p>
        <h2>${esc(focusNode.t)}</h2>
        <button type="button" class="hub-insp-loc" data-geo-jump="${esc(focusNode.id)}" title="지도에서 이 장소로 이동">${esc(fullLocText)}</button>
        <p class="hub-insp-meta">${esc(focusNode.setName)}${focusNode.sub ? ' · ' + esc(focusNode.sub) : ''}</p>
        ${focusNode.geo_context ? `<div class="hub-geo-note">${esc(focusNode.geo_context)}</div>` : ''}
        ${focusNode.q ? `<p class="hub-insp-q">“${esc(focusNode.q)}”</p>` : ''}
        <div class="hub-insp-acts">
          ${focusNode.beyond ? `<a class="hub-btn gold" href="${focusNode.inSite && focusNode.deep ? esc(focusNode.deep) : 'beyond.html#' + esc(focusNode.id)}">손끝 체험 열기</a>` : ''}
          ${focusNode.deep && focusNode.inSite ? `<a class="hub-btn pri" href="${esc(focusNode.deep)}">깊이 읽기 열기</a>` : ''}
          ${focusNode.inSite ? `<a class="hub-btn" href="#c-${esc(focusNode.id)}">앞면 카드 요약</a>` : `<span class="hub-b-calm">수록 예정 이야기</span>`}
        </div>
        <b class="hub-ego-hd">${egoHeading}</b>
        ${focusNbs.length ? `<ul class="hub-ego-list hub-thin-scroll">${focusNbs.map(nb => `
          <li><button type="button" class="${nb.isHist ? 'is-hist' : ''}" data-focus-jump="${esc(nb.id)}">
            <span class="go-dir-tag${nb.isHist ? ' hist' : ' calm'}">${esc(nb.dir)}</span>
            <span style="min-width:0">
              <b style="display:block;font:700 13.4px var(--serif)">${esc(nb.node.t)} <small style="font-weight:500;font-family:var(--sans);font-size:11px;color:var(--ink2)">${nb.node.yearLabel ? '(' + esc(cleanShortYear(nb.node) || nb.node.yearLabel) + ')' : ''}</small></b>
              <small style="display:block;color:var(--ink3);font-weight:500;font-size:11.3px">${esc(cleanPlaceLine(nb.node))}</small>
              ${nb.isHist && nb.histWhy ? `<span class="go-hist-why">${esc(nb.histWhy)}</span>` : `<small style="color:var(--ink2);font-size:11.3px">${nb.node.chNo}장 · ${esc(nb.label)}</small>`}
            </span>
          </button></li>`).join('')}</ul>` : `<p style="margin:4px 0 0;font-size:12.3px;color:var(--ink2)">연결된 이웃 이야기가 아직 없습니다.</p>`}
      </aside>`;
  }

  async function drawHubDOM(viewEl) {
    if ((STATE.view === 'map' || STATE.view === 'routes') && !ATLAS) {
      try { await ensureAtlas(); } catch (e) {}
    }
    if (STATE.view === 'routes') {
      ensureDefaultRouteSelection();
    } else {
      STATE.routeId = '';
    }

    const filtered = filterNodes();
    const focusNode = byId[STATE.focus] || filtered[0] || G.nodes[0];
    const focusCh = chById[focusNode.ch] || { no: 1, t: '', color: '#233A7C' };
    const focusNbs = adj[focusNode.id] || [];

    const eraCounts = {};
    G.nodes.forEach(n => {
      if (STATE.scope === 'site' && !n.inSite) return;
      if (STATE.scope === 'deep' && !n.deep) return;
      eraCounts[n.era] = (eraCounts[n.era] || 0) + 1;
    });

    const mappedFiltered = filtered.filter(n => n.lat != null && n.lon != null);
    const globalUniversal = G.nodes.filter(n => n.lat == null).filter(n => {
      if (STATE.scope === 'site' && !n.inSite) return false;
      if (STATE.scope === 'deep' && !n.deep) return false;
      if (STATE.ch && n.ch !== STATE.ch) return false;
      if (STATE.era && n.era !== STATE.era) return false;
      if (STATE.sphere && n.sphere_id !== STATE.sphere) return false;
      return true;
    });

    // 활성 드롭다운 필터 집계
    const activeFilterList = [];
    if (STATE.ch && chById[STATE.ch]) activeFilterList.push({ k: 'ch', label: `${chById[STATE.ch].no}장 ${chById[STATE.ch].t}` });
    if (STATE.era) {
      const eo = (G.eras || []).find(x => x.id === STATE.era);
      if (eo) activeFilterList.push({ k: 'era', label: eo.t });
    }
    if (STATE.region) {
      const ro = (G.regions || []).find(x => x.id === STATE.region);
      if (ro) activeFilterList.push({ k: 'region', label: ro.t });
    }
    if (STATE.sphere) {
      const so = (G.cultureSpheres || []).find(x => x.id === STATE.sphere);
      if (so) activeFilterList.push({ k: 'sphere', label: so.t });
    }
    if (STATE.scope !== 'all') {
      const scLabels = { site: '바로 읽는 이야기', deep: '깊이 읽기 수록', beyond: '손끝 체험 수록', new4v: '새로 엮은 이야기' };
      activeFilterList.push({ k: 'scope', label: scLabels[STATE.scope] || STATE.scope });
    }

    const hasSearchOrFilter = Boolean(STATE.q.trim() || activeFilterList.length > 0);
    const hasClusterSelection = Boolean(STATE.view === 'map' && STATE.clusterCards && STATE.clusterCards.length > 1);

    let stageHTML = '';
    if (STATE.view === 'net') {
      stageHTML = `
        <div class="hub-net-grid">
          <div class="hub-canvas-wrap" id="hubCanvasBox">
            <canvas class="hub-canvas" aria-label="이야기 연결망 캔버스"></canvas>
            <div class="hub-net-hud">
              <div class="hub-net-legend">● 장별 고유색 · 금빛 테두리=깊이 읽기 · 붉은 실선=역사 계승 · 점선=주제 공명</div>
              <div class="hub-net-zoom">
                <button type="button" data-z-in aria-label="확대">＋</button>
                <button type="button" data-z-out aria-label="축소">－</button>
                <button type="button" data-z-reset>가운데 맞춤</button>
              </div>
            </div>
          </div>
          <div class="hub-inspector-host" id="hubInspectorHost">
            ${renderInspectorHTML(focusNode, focusCh, focusNbs, false, filtered)}
          </div>
        </div>`;
    } else if (STATE.view === 'era') {
      stageHTML = `
        <section class="hub-era-box">
          <b style="font:700 17px var(--serif)">이천 년 시간 흐름 · 시대를 골라 이야기를 펼쳐 보세요</b>
          <div class="hub-era-bars">
            ${G.eras.map(e => `<button type="button" class="hub-era-card" data-era-pick="${e.id}" aria-pressed="${STATE.era === e.id}"><b>${esc(e.t)}</b><small>${esc(e.range)}</small><span class="cnt">${eraCounts[e.id] || 0}편</span></button>`).join('')}
          </div>
        </section>`;
    } else if (STATE.view === 'map' || STATE.view === 'routes') {
      const isRoutes = STATE.view === 'routes';
      const routesList = G.historicalRoutes || [];
      const activeRt = isRoutes ? ensureDefaultRouteSelection() : null;

      stageHTML = `
        <section class="hub-atlas-section" id="hubAtlasSection">
          ${isRoutes && activeRt ? `
          <div class="hub-tour-deck" role="region" aria-label="열 갈래 전파 길 정거장 투어">
            <div class="hub-tour-left">
              <select id="hubRouteSelect" class="hub-route-select" aria-label="전파 여정 선택">
                ${routesList.map(rt => `<option value="${esc(rt.id)}"${rt.id === activeRt.id ? ' selected' : ''}>${esc(SHORT_ROUTE_LABELS[rt.id] || rt.title)} (${esc(rt.eraSpan)})</option>`).join('')}
              </select>
              <button type="button" class="hub-tour-overview" data-tour-overview>전체 경로 한눈에</button>
            </div>
            <div class="hub-tour-stepper" id="hubTourStepper">
              ${renderTourStepperInnerHTML(activeRt)}
            </div>
          </div>` : ''}

          <div class="hub-atlas-grid">
            <div class="hub-atlas-col">
              <div class="hub-atlas-wrap" id="hubAtlasBox">
                ${!isRoutes ? `
                <div class="hub-float-lenses" role="group" aria-label="권역 바로가기">
                  ${LENS_PRESETS.map(l => `<button type="button" class="hub-lens-btn" data-lens-id="${esc(l.id)}" aria-pressed="${STATE.lens === l.id}">${esc(l.t)}</button>`).join('')}
                </div>` : ''}
                <canvas class="hub-atlas-canvas" aria-label="양피지 세계 기독교 문화 역사 지도"></canvas>
                <div class="hub-float-zoom" role="group" aria-label="지도 배율 조절">
                  <button type="button" data-az-in aria-label="지도 확대">＋</button>
                  <button type="button" data-az-out aria-label="지도 축소">－</button>
                  <button type="button" data-az-world>${isRoutes ? '여정 맞춤' : '초기화'}</button>
                </div>
                <div class="hub-atlas-tip" id="hubAtlasTip" hidden></div>
              </div>
              <div class="hub-atlas-foot">
                ${isRoutes
                  ? `<span>번호 인장(1→2→3) = 시대순 정거장 · 붉은 실선 화살표(→) = 사료로 확인된 전래 경로</span>
                     <span>이전·다음 정거장 버튼이나 인장을 눌러 여정을 따라가 보세요</span>`
                  : `<span>● 문화권 거점 · 붉은 실선 화살표(→) = 역사 계승 · 점선(--) = 함께 읽는 이야기</span>
                     <span>거점을 누르면 우측 패널에 이야기를 펼쳐요</span>`}
              </div>
            </div>
            <div class="hub-inspector-host" id="hubInspectorHost">
              ${renderInspectorHTML(focusNode, focusCh, focusNbs, true, filtered)}
            </div>
          </div>

          ${!isRoutes && globalUniversal.length ? `
          <div class="hub-global-shelf" id="hubGlobalShelf" aria-label="보편 절기 및 상징 이야기 선반">
            <div class="hub-global-hd">
              <div class="hub-global-hd-copy">
                <h3>특정 도시를 넘어 세계가 함께 나누는 절기·상징 (${globalUniversal.length}편)</h3>
                <small>한 도시에 묶이지 않는 공통 전례와 일상 언어 이야기</small>
              </div>
              <div class="hub-shelf-arrows">
                <button type="button" class="hub-shelf-arrow" data-gl-prev aria-label="이전 카드로 스크롤">‹</button>
                <button type="button" class="hub-shelf-arrow" data-gl-next aria-label="다음 카드로 스크롤">›</button>
              </div>
            </div>
            <div class="hub-global-track" id="hubGlobalTrack">
              ${globalUniversal.map(gn => `<button type="button" class="hub-global-card${gn.id === focusNode.id ? ' on' : ''}" data-global-pick="${esc(gn.id)}">
                <b>${esc(gn.t)}</b>
                <span>${esc(gn.sub || gn.geo_context || gn.setName)}</span>
              </button>`).join('')}
            </div>
          </div>` : ''}
        </section>`;
    } else if (STATE.view === 'beyond') {
      stageHTML = `
        <section class="hub-era-box">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px">
            <div>
              <b style="font:700 18.5px var(--serif)">손끝으로 직접 만져 보는 여덟 가지 체험</b>
              <p style="margin:4px 0 0;font-size:13.8px;color:var(--ink2)">오늘 날짜 성당 자오선 햇빛 계산, 테네브레 촛불 소등, 파피루스 실물 크기 대조, 귀도의 손 계이름과 6점 점자를 직접 움직여 보세요.</p>
            </div>
            <a class="hub-btn gold" href="beyond.html#lent-tenebrae">전체 화면 체험실 열기 →</a>
          </div>
          <div class="byd-pills" style="margin-top:12px;margin-bottom:0">
            <button type="button" class="byd-pill" data-byd-demo="tenebrae" aria-pressed="true">테네브레 15촛불 소등</button>
            <button type="button" class="byd-pill" data-byd-demo="p52" aria-pressed="false">파피루스 P52 실물 대조</button>
            <button type="button" class="byd-pill" data-byd-demo="guido" aria-pressed="false">귀도의 손 계이름</button>
            <button type="button" class="byd-pill" data-byd-demo="tallis" aria-pressed="false">40성부 공간음향</button>
            <button type="button" class="byd-pill" data-byd-demo="rouault" aria-pressed="false">루오 검은 납선 실험</button>
            <button type="button" class="byd-pill" data-byd-demo="meridian" aria-pressed="false">볼로냐 성당 자오선</button>
            <button type="button" class="byd-pill" data-byd-demo="braille" aria-pressed="false">브라이 6점 점자</button>
            <button type="button" class="byd-pill" data-byd-demo="rotate" aria-pressed="false">슈비보겐 시점 회전</button>
          </div>
          <div id="hubBeyondStage"></div>
        </section>`;
    }

    // 하단 영역: 기본 상태에서는 3줄 엄선 큐레이션 선반 + '전체 카드 목록 펼쳐보기 (24장씩 보기)' 버튼만 표시!
    let bottomHTML = '';
    if (!hasSearchOrFilter && !hasClusterSelection && !STATE.showAllCards) {
      bottomHTML = `
        <section class="hub-curated-zone" aria-label="테마별 엄선 이야기 선반">
          <div class="hub-curated-head">
            <h2>지도 아래에서 먼저 펼쳐 보는 열여덟 편</h2>
            <small>장소 이름을 누르면 위 지도에서 그 도시로 바로 날아갑니다</small>
          </div>
          ${CURATED_HUB_SHELVES.map(sh => {
            const cards = sh.ids.map(id => byId[id]).filter(Boolean);
            return `<div class="hub-shelf-block">
              <div class="hub-shelf-title">
                <h3>${esc(sh.title)}</h3>
                <span>${esc(sh.desc)}</span>
              </div>
              <div class="hub-shelf-grid">
                ${cards.map(renderDietCardHTML).join('')}
              </div>
            </div>`;
          }).join('')}
          <div class="hub-more-bar">
            <button type="button" class="hub-more-btn" id="hubOpenAllBtn">전체 카드 목록 펼쳐보기 (24장씩 보기)</button>
          </div>
        </section>`;
    } else {
      const listPool = (hasClusterSelection && !hasSearchOrFilter) ? STATE.clusterCards : filtered;
      const listHeading = (hasClusterSelection && !hasSearchOrFilter)
        ? `${STATE.clusterLabel || '선택한 지역'}의 이야기`
        : (hasSearchOrFilter ? '고른 조건에 맞는 이야기' : '전체 수록 이야기');
      const visibleCards = listPool.slice(0, STATE.pageLimit);
      const remain = Math.max(0, listPool.length - visibleCards.length);

      bottomHTML = `
        <section aria-label="카드 목록">
          <div class="hub-list-hd">
            <h2>${esc(listHeading)} <span>(${listPool.length}장)</span></h2>
            <div style="display:flex;gap:8px;align-items:center">
              ${hasClusterSelection && !hasSearchOrFilter ? `<button type="button" class="hub-btn" id="hubClearClusterBtn">지역 선택 해제</button>` : ''}
              ${STATE.showAllCards && !hasSearchOrFilter && !hasClusterSelection ? `<button type="button" class="hub-btn" id="hubCloseAllBtn">추천 선반으로 돌아가기</button>` : ''}
            </div>
          </div>
          ${visibleCards.length ? `<div class="hub-grid" id="hubGrid">
            ${visibleCards.map(renderDietCardHTML).join('')}
          </div>` : `<div class="hub-loading" style="text-align:center">고른 조건에 맞는 이야기가 없습니다. 검색어나 조건을 조금 넓혀 보세요.</div>`}
          ${remain > 0 ? `<div class="hub-more-bar">
            <button type="button" class="hub-more-btn" id="hubMoreBtn">더 보기 (+${Math.min(PAGE_STEP, remain)}장 · 남은 ${remain}장)</button>
          </div>` : ''}
        </section>`;
    }

    viewEl.innerHTML = `
      <div class="wrap hub-page">
        <div class="hub-top-bar">
          <div class="hub-stage-tabs" role="tablist" aria-label="탐색 무대 전환">
            <button type="button" class="hub-vtab" role="tab" data-v="map" aria-selected="${STATE.view === 'map'}">세계 지도</button>
            <button type="button" class="hub-vtab" role="tab" data-v="routes" aria-selected="${STATE.view === 'routes'}">열 갈래 전파 길</button>
            <button type="button" class="hub-vtab" role="tab" data-v="era" aria-selected="${STATE.view === 'era'}">시대 흐름 (1~21세기)</button>
            <button type="button" class="hub-vtab" role="tab" data-v="net" aria-selected="${STATE.view === 'net'}">이야기 연결망</button>
            <button type="button" class="hub-vtab" role="tab" data-v="beyond" aria-selected="${STATE.view === 'beyond'}">손끝 체험 카드</button>
          </div>
          <div class="hub-top-right">
            <input type="search" class="hub-search" id="hubQ" placeholder="제목, 도시, 인물 검색…" aria-label="카드 검색" value="${esc(STATE.q)}">
            <button type="button" class="hub-filter-toggle${activeFilterList.length ? ' has-active' : ''}" id="hubFilterToggle" aria-expanded="${STATE.filtersOpen}">
              <span>조건 걸러보기</span>
              ${activeFilterList.length ? `<span class="hub-filter-cnt">${activeFilterList.length}</span>` : ''}
              <span aria-hidden="true">${STATE.filtersOpen ? '▴' : '▾'}</span>
            </button>
          </div>
        </div>

        <div class="hub-filter-drawer" id="hubFilterDrawer"${STATE.filtersOpen ? '' : ' hidden'}>
          <select class="hub-select" id="hubCh" aria-label="장 선택">
            <option value="">열두 장 전체</option>
            ${G.chapters.map(c => `<option value="${c.id}"${STATE.ch === c.id ? ' selected' : ''}>${c.no}장 ${esc(c.t)}</option>`).join('')}
          </select>
          <select class="hub-select" id="hubEra" aria-label="시대 선택">
            <option value="">모든 시대</option>
            ${G.eras.map(e => `<option value="${e.id}"${STATE.era === e.id ? ' selected' : ''}>${esc(e.t)}</option>`).join('')}
          </select>
          <select class="hub-select" id="hubReg" aria-label="지리 권역 선택">
            <option value="">모든 지리 권역</option>
            ${G.regions.map(r => `<option value="${r.id}"${STATE.region === r.id ? ' selected' : ''}>${esc(r.t)}</option>`).join('')}
          </select>
          <select class="hub-select" id="hubSph" aria-label="세부 문화권 선택">
            <option value="">모든 세부 문화권</option>
            ${(G.cultureSpheres || []).map(s => `<option value="${s.id}"${STATE.sphere === s.id ? ' selected' : ''}>${esc(s.t)}</option>`).join('')}
          </select>
          <select class="hub-select" id="hubScope" aria-label="수록 범위">
            <option value="all"${STATE.scope === 'all' ? ' selected' : ''}>전체 수록 이야기</option>
            <option value="site"${STATE.scope === 'site' ? ' selected' : ''}>바로 읽는 이야기</option>
            <option value="deep"${STATE.scope === 'deep' ? ' selected' : ''}>깊이 읽기 수록</option>
            <option value="beyond"${STATE.scope === 'beyond' ? ' selected' : ''}>손끝 체험 수록</option>
            <option value="new4v"${STATE.scope === 'new4v' ? ' selected' : ''}>새로 엮은 이야기</option>
          </select>
          ${(activeFilterList.length || STATE.q) ? `<button type="button" class="hub-btn" id="hubReset">조건 초기화</button>` : ''}
        </div>

        ${!STATE.filtersOpen && activeFilterList.length ? `
        <div class="hub-active-chips" aria-label="적용된 조건">
          ${activeFilterList.map(f => `<button type="button" class="hub-chip" data-clear-filter="${esc(f.k)}">${esc(f.label)} ×</button>`).join('')}
          <button type="button" class="hub-chip-reset" id="hubChipResetAll">모두 해제</button>
        </div>` : ''}

        ${stageHTML}
        ${bottomHTML}
      </div>`;

    let atlasCtrl = null;

    // 무대 전환 탭 이벤트
    viewEl.querySelectorAll('.hub-vtab').forEach(b => b.onclick = () => {
      const nextV = b.dataset.v;
      if (nextV === STATE.view) return;
      STATE.view = nextV;
      STATE.clusterCards = null;
      STATE.clusterLabel = '';
      if (nextV === 'map') {
        STATE.routeId = '';
        STATE.lens = 'world';
        STATE.mapCam = { lon: 8.0, lat: 18.0, zoom: 1.0 };
      } else if (nextV === 'routes') {
        const rt = ensureDefaultRouteSelection();
        if (rt) {
          STATE.routeStepIdx = 0;
          if (rt.stops && rt.stops[0]) STATE.focus = rt.stops[0].id;
          STATE.mapCam = { lon: rt.cam.lon, lat: rt.cam.lat, zoom: rt.cam.zoom };
        }
      }
      drawHubDOM(viewEl);
    });

    // 조건 걸러보기 서랍 토글
    const ftBtn = viewEl.querySelector('#hubFilterToggle');
    if (ftBtn) {
      ftBtn.onclick = () => {
        STATE.filtersOpen = !STATE.filtersOpen;
        drawHubDOM(viewEl);
      };
    }

    // 검색 입력
    const qIn = viewEl.querySelector('#hubQ');
    let qTimer = 0;
    qIn.addEventListener('input', () => {
      clearTimeout(qTimer);
      qTimer = setTimeout(() => {
        STATE.q = qIn.value;
        STATE.pageLimit = PAGE_STEP;
        const caret = qIn.selectionStart;
        drawHubDOM(viewEl).then(() => {
          const q2 = viewEl.querySelector('#hubQ');
          if (q2) { q2.focus(); try { q2.setSelectionRange(caret, caret); } catch (e) {} }
        });
      }, 180);
    });

    // 드롭다운 필터 이벤트
    viewEl.querySelector('#hubScope').onchange = ev => { STATE.scope = ev.target.value; STATE.pageLimit = PAGE_STEP; STATE.clusterCards = null; drawHubDOM(viewEl); };
    viewEl.querySelector('#hubCh').onchange = ev => { STATE.ch = ev.target.value; STATE.pageLimit = PAGE_STEP; STATE.clusterCards = null; drawHubDOM(viewEl); };
    viewEl.querySelector('#hubEra').onchange = ev => { STATE.era = ev.target.value; STATE.pageLimit = PAGE_STEP; STATE.clusterCards = null; drawHubDOM(viewEl); };
    viewEl.querySelector('#hubReg').onchange = ev => { STATE.region = ev.target.value; STATE.pageLimit = PAGE_STEP; STATE.clusterCards = null; drawHubDOM(viewEl); };
    viewEl.querySelector('#hubSph').onchange = ev => { STATE.sphere = ev.target.value; STATE.pageLimit = PAGE_STEP; STATE.clusterCards = null; drawHubDOM(viewEl); };

    const resetAllFilters = () => {
      STATE.scope = 'all'; STATE.ch = ''; STATE.era = ''; STATE.region = ''; STATE.sphere = ''; STATE.q = '';
      STATE.pageLimit = PAGE_STEP; STATE.clusterCards = null; STATE.clusterLabel = '';
      drawHubDOM(viewEl);
    };
    const rst = viewEl.querySelector('#hubReset');
    if (rst) rst.onclick = resetAllFilters;
    const chipRst = viewEl.querySelector('#hubChipResetAll');
    if (chipRst) chipRst.onclick = resetAllFilters;
    viewEl.querySelectorAll('[data-clear-filter]').forEach(b => b.onclick = () => {
      const k = b.dataset.clearFilter;
      if (k === 'scope') STATE.scope = 'all';
      else STATE[k] = '';
      STATE.pageLimit = PAGE_STEP;
      STATE.clusterCards = null;
      drawHubDOM(viewEl);
    });

    // 시대 막대 클릭
    viewEl.querySelectorAll('[data-era-pick]').forEach(b => b.onclick = () => {
      STATE.era = STATE.era === b.dataset.eraPick ? '' : b.dataset.eraPick;
      STATE.pageLimit = PAGE_STEP;
      drawHubDOM(viewEl);
    });

    // 보편 절기 선반 좌우 화살표 & 카드 선택
    const glTrack = viewEl.querySelector('#hubGlobalTrack');
    const glPrev = viewEl.querySelector('[data-gl-prev]');
    const glNext = viewEl.querySelector('[data-gl-next]');
    if (glTrack && glPrev) glPrev.onclick = () => glTrack.scrollBy({ left: -500, behavior: 'smooth' });
    if (glTrack && glNext) glNext.onclick = () => glTrack.scrollBy({ left: 500, behavior: 'smooth' });

    viewEl.querySelectorAll('[data-global-pick]').forEach(b => b.onclick = () => {
      STATE.focus = b.dataset.globalPick;
      STATE.clusterCards = null;
      STATE.clusterLabel = '';
      drawHubDOM(viewEl);
    });

    // 하단 전체 목록 펼치기 / 접기 / 24장 더 보기
    const openAllBtn = viewEl.querySelector('#hubOpenAllBtn');
    if (openAllBtn) {
      openAllBtn.onclick = () => {
        STATE.showAllCards = true;
        STATE.pageLimit = PAGE_STEP;
        drawHubDOM(viewEl);
      };
    }
    const closeAllBtn = viewEl.querySelector('#hubCloseAllBtn');
    if (closeAllBtn) {
      closeAllBtn.onclick = () => {
        STATE.showAllCards = false;
        STATE.pageLimit = PAGE_STEP;
        drawHubDOM(viewEl);
      };
    }
    const clearClusterBtn = viewEl.querySelector('#hubClearClusterBtn');
    if (clearClusterBtn) {
      clearClusterBtn.onclick = () => {
        STATE.clusterCards = null;
        STATE.clusterLabel = '';
        STATE.pageLimit = PAGE_STEP;
        drawHubDOM(viewEl);
      };
    }
    const moreBtn = viewEl.querySelector('#hubMoreBtn');
    if (moreBtn) {
      moreBtn.onclick = () => {
        STATE.pageLimit += PAGE_STEP;
        drawHubDOM(viewEl);
      };
    }

    // 우측 인스펙터 내부 이벤트 바인딩 (정거장 투어 시 캔버스 재생성 없이 부분 갱신 가능하도록 분리)
    function wireInspectorEvents(scopeRoot) {
      if (!scopeRoot) return;
      scopeRoot.querySelectorAll('[data-geo-jump]').forEach(b => b.onclick = ev => {
        ev.preventDefault();
        ev.stopPropagation();
        focusCityOnAtlas(b.dataset.geoJump, viewEl);
      });

      scopeRoot.querySelectorAll('[data-route-stop]').forEach(row => {
        const onPick = ev => {
          if (ev.target && ev.target.closest('a')) return;
          const idx = Number(row.dataset.routeIdx || 0);
          goToRouteStation(idx, true);
        };
        row.addEventListener('click', onPick);
        row.addEventListener('keydown', ev => {
          if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); onPick(ev); }
        });
      });

      scopeRoot.querySelectorAll('[data-city-pick]').forEach(row => {
        const onPick = ev => {
          if (ev.target && ev.target.closest('a')) return;
          STATE.focus = row.dataset.cityPick;
          refreshInspectorInPlace();
          if (atlasCtrl && atlasCtrl.redraw) atlasCtrl.redraw();
        };
        row.addEventListener('click', onPick);
        row.addEventListener('keydown', ev => {
          if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); onPick(ev); }
        });
      });

      scopeRoot.querySelectorAll('[data-focus-jump]').forEach(b => b.onclick = () => {
        const targetId = b.dataset.focusJump;
        STATE.focus = targetId;
        STATE.clusterCards = null;
        STATE.clusterLabel = '';
        if (STATE.view === 'routes' && STATE.routeId && routeById[STATE.routeId]) {
          const rt = routeById[STATE.routeId];
          const foundIdx = rt.stops.findIndex(s => s.id === targetId);
          if (foundIdx >= 0) {
            goToRouteStation(foundIdx, true);
            return;
          }
          STATE.view = 'map';
          STATE.routeId = '';
        }
        if (STATE.view === 'map' && byId[targetId] && byId[targetId].lat != null) {
          STATE.lens = '';
          const z = Math.max(STATE.mapCam.zoom, 3.4);
          if (atlasCtrl && atlasCtrl.flyTo) {
            atlasCtrl.flyTo(byId[targetId].lon, byId[targetId].lat, z);
            refreshInspectorInPlace();
            return;
          }
          STATE.mapCam = { lon: byId[targetId].lon, lat: byId[targetId].lat, zoom: z };
        }
        drawHubDOM(viewEl);
      });
    }

    function refreshInspectorInPlace() {
      const host = viewEl.querySelector('#hubInspectorHost');
      if (!host) return;
      const fn = byId[STATE.focus] || filtered[0] || G.nodes[0];
      const fch = chById[fn.ch] || { no: 1, t: '', color: '#233A7C' };
      const fnbs = adj[fn.id] || [];
      host.innerHTML = renderInspectorHTML(fn, fch, fnbs, STATE.view === 'map' || STATE.view === 'routes', filtered);
      wireInspectorEvents(host);
    }

    // 열 갈래 전파 길 — 정거장 투어 이동 함수 (부드러운 카메라 비행 + 인스펙터 부분 갱신)
    function wireTourStepperEvents() {
      const stepper = viewEl.querySelector('#hubTourStepper');
      const rt = STATE.routeId ? routeById[STATE.routeId] : null;
      if (!stepper || !rt) return;
      const prevBtn = stepper.querySelector('[data-tour-prev]');
      const nextBtn = stepper.querySelector('[data-tour-next]');
      if (prevBtn) prevBtn.onclick = () => goToRouteStation((STATE.routeStepIdx - 1 + rt.stops.length) % rt.stops.length, true);
      if (nextBtn) nextBtn.onclick = () => goToRouteStation((STATE.routeStepIdx + 1) % rt.stops.length, true);
      stepper.querySelectorAll('[data-tour-idx]').forEach(b => {
        b.onclick = () => goToRouteStation(Number(b.dataset.tourIdx || 0), true);
      });
    }

    function goToRouteStation(stepIdx, animateCam) {
      const rt = STATE.routeId ? routeById[STATE.routeId] : null;
      if (!rt || !rt.stops || !rt.stops.length) return;
      const idx = Math.max(0, Math.min(rt.stops.length - 1, stepIdx));
      STATE.routeStepIdx = idx;
      const st = rt.stops[idx];
      const sn = byId[st.id];
      if (sn) STATE.focus = sn.id;

      const stepper = viewEl.querySelector('#hubTourStepper');
      if (stepper) {
        stepper.innerHTML = renderTourStepperInnerHTML(rt);
        wireTourStepperEvents();
      }
      refreshInspectorInPlace();
      if (sn && sn.lat != null && sn.lon != null && atlasCtrl && atlasCtrl.flyTo && animateCam) {
        atlasCtrl.flyTo(sn.lon, sn.lat, routeStopZoomFor(rt, sn));
      } else if (atlasCtrl && atlasCtrl.redraw) {
        atlasCtrl.redraw();
      }
    }

    // 하단 카드 장소 버튼 & 미개통 카드 클릭 처리
    viewEl.querySelectorAll('.hub-card-loc[data-geo-jump]').forEach(b => b.onclick = ev => {
      ev.preventDefault();
      ev.stopPropagation();
      focusCityOnAtlas(b.dataset.geoJump, viewEl);
    });

    viewEl.querySelectorAll('a[data-card-id]').forEach(a => {
      const cid = a.dataset.cardId, n = byId[cid];
      if (n && !n.inSite && !n.deep) {
        a.onclick = ev => {
          ev.preventDefault();
          if (n.lat != null) focusCityOnAtlas(cid, viewEl);
          else { STATE.focus = cid; STATE.view = 'net'; drawHubDOM(viewEl); window.scrollTo({ top: 0, behavior: 'smooth' }); }
        };
      }
    });

    wireInspectorEvents(viewEl.querySelector('#hubInspectorHost'));

    if (STATE.view === 'net') {
      mountNetworkCanvas(viewEl.querySelector('#hubCanvasBox'), filtered, nid => { STATE.focus = nid; drawHubDOM(viewEl); });
    } else if (STATE.view === 'map' || STATE.view === 'routes') {
      const secEl = viewEl.querySelector('#hubAtlasSection');
      atlasCtrl = mountAtlasCanvas(
        secEl,
        mappedFiltered,
        (nid, routeStepIdx) => {
          if (STATE.view === 'routes' && routeStepIdx != null) {
            goToRouteStation(routeStepIdx, true);
            return;
          }
          STATE.focus = nid;
          const sibs = sameSiteNodesFor(byId[nid], filtered);
          STATE.clusterCards = sibs.length > 1 ? sibs : null;
          STATE.clusterLabel = sibs.length > 1 ? cleanPlaceLine(byId[nid]) : '';
          STATE.pageLimit = PAGE_STEP;
          drawHubDOM(viewEl);
        },
        (cNodes, cLabel) => {
          STATE.clusterCards = cNodes;
          STATE.clusterLabel = cLabel || '';
          STATE.focus = cNodes[0].id;
          STATE.pageLimit = PAGE_STEP;
          refreshInspectorInPlace();
        }
      );

      // 전파 여정 드롭다운 전환 및 전체 경로 보기
      const rtSelect = secEl.querySelector('#hubRouteSelect');
      if (rtSelect) {
        rtSelect.onchange = ev => {
          const rt = routeById[ev.target.value];
          if (!rt) return;
          STATE.routeId = rt.id;
          STATE.routeStepIdx = 0;
          if (rt.stops && rt.stops[0]) STATE.focus = rt.stops[0].id;
          STATE.mapCam = { lon: rt.cam.lon, lat: rt.cam.lat, zoom: rt.cam.zoom };
          drawHubDOM(viewEl);
        };
      }
      const ovBtn = secEl.querySelector('[data-tour-overview]');
      if (ovBtn) {
        ovBtn.onclick = () => {
          const rt = STATE.routeId ? routeById[STATE.routeId] : null;
          if (rt && atlasCtrl && atlasCtrl.flyTo) atlasCtrl.flyTo(rt.cam.lon, rt.cam.lat, rt.cam.zoom);
        };
      }
      wireTourStepperEvents();

      // 세계 지도 좌상단 플로팅 권역 렌즈 클릭
      secEl.querySelectorAll('[data-lens-id]').forEach(b => b.onclick = () => {
        const lid = b.dataset.lensId;
        const lObj = LENS_PRESETS.find(x => x.id === lid);
        if (!lObj) return;
        STATE.lens = lid;
        STATE.clusterCards = null;
        STATE.clusterLabel = '';
        secEl.querySelectorAll('[data-lens-id]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
        if (atlasCtrl && atlasCtrl.flyTo) atlasCtrl.flyTo(lObj.lon, lObj.lat, lObj.zoom);
      });
    } else if (STATE.view === 'beyond' && window.BeyondMods) {
      const stg = viewEl.querySelector('#hubBeyondStage');
      const mountDemo = key => {
        if (key === 'tenebrae') window.BeyondMods.mount(stg, 'tenebrae', {});
        else if (key === 'p52') window.BeyondMods.mount(stg, 'p52', {});
        else if (key === 'guido') window.BeyondMods.mount(stg, 'polyphony', { preset: 'guido' });
        else if (key === 'tallis') window.BeyondMods.mount(stg, 'polyphony', { preset: 'tallis' });
        else if (key === 'rouault') window.BeyondMods.mount(stg, 'rouault', {});
        else if (key === 'meridian') window.BeyondMods.mount(stg, 'meridian', { preset: 'bologna' });
        else if (key === 'braille') window.BeyondMods.mount(stg, 'braille', { preset: 'lux' });
        else if (key === 'rotate') window.BeyondMods.mount(stg, 'rotate', { preset: 'schwibbogen' });
      };
      viewEl.querySelectorAll('[data-byd-demo]').forEach(b => b.onclick = () => {
        viewEl.querySelectorAll('[data-byd-demo]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
        mountDemo(b.dataset.bydDemo);
      });
      mountDemo('tenebrae');
    }

    document.querySelectorAll('[data-tab]').forEach(a => {
      if (a.dataset.tab === 'hub') a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    document.title = '전권 탐색 허브 · 처음 만나는 기독교 문화';
    const br = document.getElementById('brand'); if (br) br.textContent = '전권 탐색 허브';
  }

  function injectNavAndBanner() {
    const nav = document.querySelector('.bar .nav');
    if (nav && !nav.querySelector('[data-tab="hub"]')) {
      const a = document.createElement('a'); a.href = '#hub'; a.dataset.tab = 'hub'; a.textContent = '탐색 허브'; nav.appendChild(a);
    }
    const front = document.getElementById('front');
    if (front && !document.getElementById('hubHomeBanner')) {
      const sec = document.createElement('section');
      sec.id = 'hubHomeBanner'; sec.className = 'wrap hub-banner';
      sec.innerHTML = `
        <div class="hub-cta-card">
          <div>
            <span class="hub-cta-k">HISTORICAL ATLAS &amp; TEN ROUTES</span>
            <h2>양피지 세계 지도와 열 갈래 전파 길로 열두 장을 넘나들어 보세요</h2>
            <p>예루살렘과 시나이에서 로마·유럽 수도원·안데스·한반도까지, 시대를 건넌 열 갈래 여정과 이야기 연결망을 한 무대에 담았습니다.</p>
          </div>
          <div class="hub-cta-btns">
            <a class="hub-cta-btn" href="#hub?view=map">세계 지도 펼치기</a>
            <a class="hub-cta-btn sec" href="#hub?view=routes&route=route-nativity-creche">열 갈래 전파 길</a>
            <a class="hub-cta-btn sec" href="beyond.html#lent-tenebrae">손끝 체험 카드</a>
          </div>
        </div>`;
      front.insertAdjacentElement('afterend', sec);
    }
  }

  /* =========================================================================
   * 4. 메인 사이트 앞면 카드 열람 패널(#panel) 지역·연결망 연동
   * ========================================================================= */
  function resolveSheetCardId() {
    const h = decodeURIComponent(location.hash);
    let m = /^#c-([a-z0-9-]+)$/.exec(h);
    if (m) return m[1];
    m = /^#i-([a-z0-9-]+)$/.exec(h);
    if (m && window.IX && window.IX.items && window.IX.items[m[1]]) return window.IX.items[m[1]].card;
    m = /^#s-([a-z0-9-]+)$/.exec(h);
    if (m && window.IX && window.IX.stories && window.IX.stories[m[1]]) return window.IX.stories[m[1]].card;
    return '';
  }

  async function enhanceCardSheet() {
    const panel = document.getElementById('panel'), sheet = document.getElementById('sheet');
    if (!panel || !sheet || sheet.hidden) return;
    const cid = resolveSheetCardId();
    if (!cid) return;
    const shBody = panel.querySelector('.sh-body');
    if (!shBody || shBody.querySelector(`[data-sheet-geo="${cid}"]`)) return;

    try { await ensureGraph(); } catch (e) { return; }
    const node = byId[cid];
    if (!node) return;

    const anchorTop = shBody.querySelector('.sh-by') || shBody.querySelector('.sh-tag') || shBody.querySelector('.sh-t');
    if (anchorTop) {
      const geoBar = document.createElement('div');
      geoBar.dataset.sheetGeo = cid;
      geoBar.className = 'sheet-geo-bar';
      const jumpHref = `#hub?view=map&focus=${encodeURIComponent(cid)}&zoom=${node.lat != null ? 'city' : 'global'}`;
      geoBar.innerHTML = `
        <div>
          <a class="geo-cul-badge" href="${esc(jumpHref)}" data-sheet-jump="${esc(cid)}">
            <span>${esc(node.place_label || node.place || '보편 전통')}</span>
            ${node.culture_sphere ? `<span class="g-sep">·</span><span class="g-sph">${esc(node.culture_sphere)}</span>` : ''}
          </a>
        </div>
        ${node.geo_context ? `<p>${esc(node.geo_context)}</p>` : ''}`;
      anchorTop.insertAdjacentElement('afterend', geoBar);
      const jb = geoBar.querySelector('[data-sheet-jump]');
      if (jb) {
        jb.addEventListener('click', ev => {
          ev.preventDefault();
          sheet.hidden = true;
          document.body.classList.remove('lock');
          if (location.hash === jumpHref) scheduleRenderHub();
          else location.hash = jumpHref;
        });
      }
    }

    const nbs = adj[cid] || [];
    if (!panel.querySelector(`[data-sheet-go="${cid}"]`) && (nbs.length || node.beyond)) {
      const wrap = document.createElement('div');
      wrap.dataset.sheetGo = cid;
      wrap.className = 'go-net-box';
      wrap.style.margin = '22px 0 8px';
      wrap.innerHTML = `
        <div class="go-net-hd">
          <h3>함께 이어지는 이야기 (${nbs.length}편)</h3>
          <a class="hub-jump" href="#hub?view=map&focus=${encodeURIComponent(cid)}&zoom=${node.lat != null ? 'city' : 'global'}">세계 지도에서 위치 보기 →</a>
        </div>
        ${node.beyond ? `<p style="margin:0 0 10px"><a class="hub-btn gold" href="${node.deep ? esc(node.deep) : 'beyond.html#' + esc(cid)}">손끝 체험 카드 열기</a></p>` : ''}
        <div class="go-net-list">
          ${nbs.slice(0, 6).map(nb => `<a class="go-net-item" href="${esc(cardHref(nb.node))}"><span class="go-net-th">${nb.node.img && !nb.node.typ ? `<img src="${esc(nb.node.img)}" alt="" loading="lazy">` : esc([...nb.node.t][0] || '글')}</span><span class="go-net-tx"><span class="go-dir-tag${nb.isHist ? ' hist' : ' calm'}">${esc(nb.dir)}</span><b>${esc(nb.node.t)}</b><span>${esc(cleanPlaceLine(nb.node))} · ${esc(cleanShortYear(nb.node) || nb.node.chNo + '장')}</span>${nb.isHist && nb.histWhy ? `<span class="go-hist-why">${esc(nb.histWhy)}</span>` : ''}</span></a>`).join('')}
        </div>`;
      shBody.appendChild(wrap);
    }
  }

  let wasInHub = false, hubQueued = false;
  function scheduleRenderHub() {
    if (hubQueued) return;
    hubQueued = true;
    Promise.resolve().then(() => {
      hubQueued = false;
      renderHub();
      window.scrollTo(0, 0);
    });
  }
  if (typeof window.show === 'function') {
    const _origShow = window.show;
    window.show = function (v, a, opt) {
      if (location.hash.startsWith('#hub')) { wasInHub = true; scheduleRenderHub(); return; }
      const res = _origShow.call(this, v, a, opt);
      injectNavAndBanner();
      return res;
    };
  }
  window.addEventListener('hashchange', () => {
    if (location.hash.startsWith('#hub')) { wasInHub = true; scheduleRenderHub(); }
    else if (wasInHub) {
      wasInHub = false;
      const h = decodeURIComponent(location.hash.slice(1));
      if ((!h || h === 'home') && typeof window.renderHome === 'function') {
        setTimeout(() => { if (!document.getElementById('front')) window.renderHome(); injectNavAndBanner(); }, 15);
      }
    }
  });

  function boot() {
    injectNavAndBanner();
    const viewEl = document.getElementById('view');
    if (viewEl) new MutationObserver(() => { if (!location.hash.startsWith('#hub')) injectNavAndBanner(); }).observe(viewEl, { childList: true });
    const panelEl = document.getElementById('panel');
    if (panelEl) new MutationObserver(() => { enhanceCardSheet(); }).observe(panelEl, { childList: true });
    if (location.hash.startsWith('#hub')) { wasInHub = true; setTimeout(() => renderHub(), 90); }
  }

  window.ExploreHub = { renderHub, ensureGraph, ensureAtlas, focusCityOnAtlas };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
