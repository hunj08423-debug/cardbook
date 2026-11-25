/* -*- coding: utf-8 -*-
 * 전권 양방향 연결망(go) & 시대·지역·장별 인터랙티브 탐색 허브 (explore-hub.js)
 * - site/index.html 에 비침투 장착 (#hub 라우트 + 홈 배너 + 상단 메뉴 + 카드 시트 양방향 go 띠)
 */
(function () {
  'use strict';
  if (window.ExploreHub) return;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  let G = null;
  let byId = {};
  let chById = {};
  let adj = {};
  let loadingPromise = null;

  const STATE = {
    view: 'net',     // 'net' | 'era' | 'map' | 'beyond'
    scope: 'all',    // 'all' | 'site' | 'deep' | 'beyond' | 'new4v'
    ch: '',
    era: '',
    region: '',
    q: '',
    focus: 'sci-meridian'
  };

  async function ensureGraph() {
    if (G) return G;
    if (!loadingPromise) {
      loadingPromise = fetch('data/hub-graph.json').then(r => {
        if (!r.ok) throw new Error('hub-graph ' + r.status);
        return r.json();
      }).then(data => {
        G = data;
        byId = {};
        chById = {};
        adj = {};
        G.chapters.forEach(c => { chById[c.id] = c; });
        G.nodes.forEach(n => { byId[n.id] = n; adj[n.id] = []; });
        G.edges.forEach(e => {
          if (adj[e.a] && byId[e.b]) {
            adj[e.a].push({ id: e.b, node: byId[e.b], dir: e.bi ? '↔ 양방향' : (e.dir === 'ab' ? '→ 가는 길' : '← 찾아온 길'), label: e.la, kind: e.kind });
          }
          if (adj[e.b] && byId[e.a]) {
            adj[e.b].push({ id: e.a, node: byId[e.a], dir: e.bi ? '↔ 양방향' : (e.dir === 'ba' ? '→ 가는 길' : '← 찾아온 길'), label: e.lb, kind: e.kind });
          }
        });
        if (!byId[STATE.focus]) STATE.focus = 'adv-calendar';
        return G;
      });
    }
    return loadingPromise;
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
      region: params.get('region') || ''
    };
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
      if (toks.length) {
        const hay = `${n.id} ${n.t} ${n.sub} ${n.setName} ${n.place} ${n.yearLabel}`.toLowerCase();
        if (!toks.every(t => hay.includes(t))) return false;
      }
      return true;
    });
  }

  function cardHref(n) {
    if (n.beyond && !n.inSite) return `beyond.html#${n.id}`;
    if (n.deep) return n.deep;
    if (n.inSite) return `#c-${n.id}`;
    return `#hub?focus=${n.id}`;
  }

  /* ---------- 포스 그물망 캔버스 렌더러 ---------- */
  let netCleanup = null;
  function mountNetworkCanvas(box, filtered, onSelectNode) {
    if (netCleanup) { netCleanup(); netCleanup = null; }
    const canvas = box.querySelector('canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    // Select up to 240 connected/priority nodes for crisp interactive 60fps canvas, always including focus & its neighbors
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
      // Initial layout: arranged in 12 chapter sectors by angle + year radius!
      const ang = ((n.chNo - 1) / 12) * Math.PI * 2 + ((idx % 11) - 5) * 0.045;
      const r = 75 + ((idx * 37) % 165);
      pos[n.id] = {
        x: Math.cos(ang) * r,
        y: Math.sin(ang) * r,
        vx: 0, vy: 0,
        node: n
      };
    });
    if (pos[STATE.focus]) { pos[STATE.focus].x = 0; pos[STATE.focus].y = 0; }

    const simEdges = G.edges.filter(e => simSet.has(e.a) && simSet.has(e.b));

    let cam = { x: 0, y: 0, k: 1.0 };
    let dragging = false, dragMoved = false, lastPt = { x: 0, y: 0 };
    let hoverId = '';
    let ticks = 0;
    let raf = 0;

    function resize() {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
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
        // Gentle pull toward chapter ring
        const targetAng = ((a.node.chNo - 1) / 12) * Math.PI * 2;
        const tx = a.node.id === STATE.focus ? 0 : Math.cos(targetAng) * 155;
        const ty = a.node.id === STATE.focus ? 0 : Math.sin(targetAng) * 155;
        a.vx += (tx - a.x) * 0.012;
        a.vy += (ty - a.y) * 0.012;
        for (let j = i + 1; j < arr.length; j++) {
          const b = arr[j];
          let dx = b.x - a.x, dy = b.y - a.y;
          let d2 = dx * dx + dy * dy + 1;
          if (d2 < 2600) {
            const f = 52 / d2;
            a.vx -= dx * f; a.vy -= dy * f;
            b.vx += dx * f; b.vy += dy * f;
          }
        }
      }
      simEdges.forEach(e => {
        const a = pos[e.a], b = pos[e.b];
        if (!a || !b) return;
        const dx = b.x - a.x, dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 1;
        const want = (e.a === STATE.focus || e.b === STATE.focus) ? 92 : 125;
        const f = (dist - want) * 0.018;
        const fx = (dx / dist) * f, fy = (dy / dist) * f;
        a.vx += fx; a.vy += fy;
        b.vx -= fx; b.vy -= fy;
      });
      arr.forEach(p => {
        if (p.node.id === STATE.focus) { p.x = 0; p.y = 0; return; }
        p.vx *= 0.78; p.vy *= 0.78;
        p.x += p.vx; p.y += p.vy;
      });
    }

    function worldFromScreen(sx, sy) {
      const r = canvas.getBoundingClientRect();
      return {
        x: (sx - r.width / 2 - cam.x) / cam.k,
        y: (sy - r.height / 2 - cam.y) / cam.k
      };
    }

    function hitNode(sx, sy) {
      const w = worldFromScreen(sx, sy);
      let best = null, bestD = 16 / cam.k;
      for (const p of Object.values(pos)) {
        const d = Math.hypot(p.x - w.x, p.y - w.y);
        if (d < bestD) { bestD = d; best = p.node; }
      }
      return best;
    }

    function draw() {
      const r = canvas.getBoundingClientRect();
      const W = r.width, H = r.height;
      ctx.clearRect(0, 0, W, H);
      ctx.save();
      ctx.translate(W / 2 + cam.x, H / 2 + cam.y);
      ctx.scale(cam.k, cam.k);

      const egoSet = new Set([STATE.focus, ...(adj[STATE.focus] || []).map(x => x.id)]);

      // Draw edges
      simEdges.forEach(e => {
        const a = pos[e.a], b = pos[e.b];
        if (!a || !b) return;
        const isEgo = e.a === STATE.focus || e.b === STATE.focus;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        if (isEgo) {
          ctx.strokeStyle = e.bi ? '#ffd97d' : '#ebae52';
          ctx.lineWidth = 2.0 / cam.k;
        } else {
          ctx.strokeStyle = 'rgba(210, 198, 174, 0.15)';
          ctx.lineWidth = 0.9 / cam.k;
        }
        ctx.stroke();
      });

      // Draw nodes
      Object.values(pos).forEach(p => {
        const n = p.node;
        const ch = chById[n.ch] || { color: '#5b6c8f' };
        const isFocus = n.id === STATE.focus;
        const isNb = egoSet.has(n.id);
        const isHov = n.id === hoverId;
        const rad = isFocus ? 10.5 : (n.beyond ? 7.2 : (n.deep ? 5.8 : 4.2));

        ctx.beginPath();
        ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
        ctx.fillStyle = ch.color;
        ctx.globalAlpha = (isFocus || isNb || isHov) ? 1.0 : 0.58;
        ctx.fill();

        if (isFocus || n.beyond || n.deep) {
          ctx.lineWidth = isFocus ? 2.8 : 1.4;
          ctx.strokeStyle = isFocus ? '#fff8dc' : (n.beyond ? '#ff7b66' : '#e7c574');
          ctx.stroke();
        }

        if (isFocus || isNb || isHov || (cam.k > 1.45 && n.deep)) {
          ctx.globalAlpha = 1;
          ctx.font = `${isFocus ? '700 12.5px' : '500 11px'} "IBM Plex Sans KR", sans-serif`;
          ctx.fillStyle = isFocus ? '#fff8dc' : '#eae1cf';
          ctx.textAlign = 'center';
          ctx.fillText(n.t.length > 14 ? n.t.slice(0, 13) + '…' : n.t, p.x, p.y - rad - 5);
        }
      });
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    function loop() {
      stepPhysics();
      draw();
      if (ticks <= 130) raf = requestAnimationFrame(loop);
    }
    raf = requestAnimationFrame(loop);

    canvas.addEventListener('pointerdown', ev => {
      dragging = true; dragMoved = false;
      lastPt = { x: ev.clientX, y: ev.clientY };
      try { canvas.setPointerCapture(ev.pointerId); } catch (e) {}
    });
    canvas.addEventListener('pointermove', ev => {
      const rect = canvas.getBoundingClientRect();
      if (dragging) {
        const dx = ev.clientX - lastPt.x, dy = ev.clientY - lastPt.y;
        if (Math.hypot(dx, dy) > 3) dragMoved = true;
        cam.x += dx; cam.y += dy;
        lastPt = { x: ev.clientX, y: ev.clientY };
        draw();
      } else {
        const hit = hitNode(ev.clientX - rect.left, ev.clientY - rect.top);
        const nid = hit ? hit.id : '';
        if (nid !== hoverId) {
          hoverId = nid;
          canvas.style.cursor = nid ? 'pointer' : 'grab';
          draw();
        }
      }
    });
    canvas.addEventListener('pointerup', ev => {
      if (!dragging) return;
      dragging = false;
      if (!dragMoved) {
        const rect = canvas.getBoundingClientRect();
        const hit = hitNode(ev.clientX - rect.left, ev.clientY - rect.top);
        if (hit) onSelectNode(hit.id);
      }
    });
    canvas.addEventListener('wheel', ev => {
      ev.preventDefault();
      cam.k = Math.max(0.45, Math.min(3.0, cam.k * (ev.deltaY < 0 ? 1.12 : 0.89)));
      draw();
    }, { passive: false });

    box.querySelector('[data-z-in]').onclick = () => { cam.k = Math.min(3, cam.k * 1.22); draw(); };
    box.querySelector('[data-z-out]').onclick = () => { cam.k = Math.max(0.45, cam.k / 1.22); draw(); };
    box.querySelector('[data-z-reset]').onclick = () => { cam = { x: 0, y: 0, k: 1 }; ticks = 80; loop(); };

    netCleanup = () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }

  /* ---------- 허브 전체 화면 렌더링 ---------- */
  async function renderHub() {
    const viewEl = document.getElementById('view');
    if (!viewEl) return;
    document.body.classList.remove('on-cover', 'lock');
    const sheet = document.getElementById('sheet');
    if (sheet) sheet.hidden = true;

    const hp = parseHubHash();
    if (hp) {
      if (hp.focus) STATE.focus = hp.focus;
      if (hp.view) STATE.view = hp.view;
      if (hp.ch) STATE.ch = hp.ch;
      if (hp.era) STATE.era = hp.era;
      if (hp.region) STATE.region = hp.region;
    }

    viewEl.innerHTML = `<div class="wrap hub-page"><div class="hub-hero"><h1>전권 탐색 허브를 펼치는 중이에요…</h1></div></div>`;
    try { await ensureGraph(); } catch (e) {
      viewEl.innerHTML = `<div class="wrap hub-page"><div class="hub-hero"><h1>탐색 데이터를 불러오지 못했어요</h1><p>잠시 뒤 다시 시도해 주세요.</p></div></div>`;
      return;
    }
    if (!byId[STATE.focus]) STATE.focus = 'sci-meridian';

    drawHubDOM(viewEl);
  }

  function drawHubDOM(viewEl) {
    const filtered = filterNodes();
    const C = G.counts;
    const focusNode = byId[STATE.focus] || filtered[0] || G.nodes[0];
    const focusCh = chById[focusNode.ch] || { no: 1, t: '', color: '#233A7C' };
    const focusNbs = adj[focusNode.id] || [];

    // Count per era & region under current scope/chapter
    const eraCounts = {}, regCounts = {};
    G.nodes.forEach(n => {
      if (STATE.scope === 'site' && !n.inSite) return;
      if (STATE.scope === 'deep' && !n.deep) return;
      eraCounts[n.era] = (eraCounts[n.era] || 0) + 1;
      regCounts[n.region] = (regCounts[n.region] || 0) + 1;
    });

    let stageHTML = '';
    if (STATE.view === 'net') {
      stageHTML = `
        <div class="hub-net-grid">
          <div class="hub-canvas-wrap" id="hubCanvasBox">
            <canvas class="hub-canvas" aria-label="전권 양방향 연결 그물망 캔버스"></canvas>
            <div class="hub-net-hud">
              <div class="hub-net-legend">● 장별 고유색 · 금테=깊은 카드 · 붉은테=기준 너머 체험 · 선=양방향 go 연결 (드래그·휠 확대)</div>
              <div class="hub-net-zoom">
                <button type="button" data-z-in aria-label="확대">＋</button>
                <button type="button" data-z-out aria-label="축소">－</button>
                <button type="button" data-z-reset>가운데 맞춤</button>
              </div>
            </div>
          </div>
          <aside class="hub-inspector" aria-live="polite">
            <p class="hub-insp-k">${focusCh.no}장 ${esc(focusCh.t)} · ${esc(focusNode.yearLabel || '시대 미상')}</p>
            <h2>${esc(focusNode.t)}</h2>
            <p class="hub-insp-meta">${esc(focusNode.setName)}${focusNode.place ? ' · ' + esc(focusNode.place) : ''}</p>
            ${focusNode.q ? `<p class="hub-insp-q">“${esc(focusNode.q)}”</p>` : ''}
            <div class="hub-insp-acts">
              ${focusNode.beyond ? `<a class="hub-btn gold" href="${focusNode.inSite && focusNode.deep ? esc(focusNode.deep) : 'beyond.html#' + esc(focusNode.id)}">✦ ${esc(focusNode.beyond.badge)} 열기</a>` : ''}
              ${focusNode.deep ? `<a class="hub-btn pri" href="${esc(focusNode.deep)}">깊이 읽기 열기</a>` : ''}
              ${focusNode.inSite ? `<a class="hub-btn" href="#c-${esc(focusNode.id)}">앞면 카드 요약</a>` : `<span class="hub-b new4" style="padding:6px 10px">4판 확충 검증 완료 카드</span>`}
            </div>
            <b style="font-size:13.5px">양방향으로 맞닿은 이웃 카드 (${focusNbs.length}장)</b>
            ${focusNbs.length ? `<ul class="hub-ego-list">${focusNbs.map(nb => `
              <li><button type="button" data-focus-jump="${esc(nb.id)}">
                <span class="go-dir-tag">${esc(nb.dir)}</span>
                <span><b style="display:block;font:700 14px var(--serif)">${esc(nb.node.t)}</b>
                <small style="color:var(--ink2);font-size:12px">${nb.node.chNo}장 · ${esc(nb.label)}</small></span>
              </button></li>`).join('')}</ul>`
              : `<p style="font-size:13px;color:var(--ink2);margin:8px 0 0">같은 세트의 이웃 카드와 함께 둘러보세요.</p>`}
          </aside>
        </div>`;
    } else if (STATE.view === 'era') {
      stageHTML = `
        <section class="hub-era-box" aria-label="이천 년 시대 흐름 선택">
          <b style="font:700 17px var(--serif)">이천 년 시간 막대 · 시대를 눌러 걸러 보세요</b>
          <div class="hub-era-bars">
            ${G.eras.map(e => `
              <button type="button" class="hub-era-card" data-era-pick="${e.id}" aria-pressed="${STATE.era === e.id}">
                <b>${esc(e.t)}</b>
                <small>${esc(e.range)}</small>
                <span class="cnt">카드 ${eraCounts[e.id] || 0}장</span>
              </button>`).join('')}
          </div>
        </section>`;
    } else if (STATE.view === 'map') {
      stageHTML = `
        <section class="hub-map-stage" aria-label="세계 문화 권역 지도">
          <svg viewBox="0 0 1000 470" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style="opacity:0.32">
            <!-- Stylized parchment continents -->
            <path d="M90 120 Q170 80 260 135 L285 215 L230 260 L295 320 L265 425 L215 410 L185 305 L120 220 Z" fill="currentColor"/>
            <path d="M380 85 Q475 65 565 95 L635 125 L610 215 L520 225 L435 205 L385 165 Z" fill="currentColor"/>
            <path d="M430 230 L575 230 L615 320 L555 420 L485 410 L445 315 Z" fill="currentColor"/>
            <path d="M585 105 L865 110 L905 215 L825 275 L715 265 L635 215 Z" fill="currentColor"/>
          </svg>
          ${G.regions.map(r => `
            <button type="button" class="hub-map-pin" style="left:${r.x}%;top:${r.y}%" data-reg-pick="${r.id}" aria-pressed="${STATE.region === r.id}">
              ${esc(r.t)} (${regCounts[r.id] || 0})
            </button>`).join('')}
        </section>`;
    } else if (STATE.view === 'beyond') {
      stageHTML = `
        <section class="hub-era-box" style="margin-bottom:16px">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px">
            <div>
              <b style="font:700 19px var(--serif)">[기준 너머 더 좋은 제안] 핵심 인터랙션 체험실</b>
              <p style="margin:4px 0 0;font-size:14px;color:var(--ink2)">오늘 날짜 자오선 햇빛 계산(` + "`sci-meridian`" + `), 6점 점자 타각·오르간(` + "`poly-braille`" + `), 창안↔창밖 180° 및 부조 광원 회전(` + "`rotate`" + `)을 바로 조작해 보세요.</p>
            </div>
            <a class="hub-btn gold" href="beyond.html#sci-meridian">전용 전체 화면 체험관(beyond.html) 열기 →</a>
          </div>
          <div class="byd-pills" style="margin-top:12px;margin-bottom:0">
            <button type="button" class="byd-pill" data-byd-demo="meridian" aria-pressed="true">☀ 성당 자오선 실시간 햇빛 계산 (sci-meridian)</button>
            <button type="button" class="byd-pill" data-byd-demo="braille" aria-pressed="false">⠿ 6점 점자 & 훈맹정음 타각기 (poly-braille)</button>
            <button type="button" class="byd-pill" data-byd-demo="rotate_win" aria-pressed="false">↻ 슈비보겐 창안↔창밖 180° 회전 (epi2-schwibbogen)</button>
            <button type="button" class="byd-pill" data-byd-demo="rotate_rel" aria-pressed="false">🕯 콩크 팀파눔 석조 부조 촛불 회전 (art2-conques)</button>
          </div>
          <div id="hubBeyondStage"></div>
        </section>`;
    }

    viewEl.innerHTML = `
      <div class="wrap hub-page">
        <header class="hub-hero">
          <div class="hub-hero-top">
            <div>
              <h1>전권 탐색 허브 · 이야기 그물망</h1>
              <p>열두 장의 경계를 넘어 시대·지역·양방향 연결 고리(<code>go</code>)로 이어진 기독교 문화 카드들을 한눈에 건너다보세요.</p>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <a class="hub-btn gold" href="beyond.html#sci-meridian">✦ 기준 너머 5대 카드 체험관</a>
              <a class="hub-btn" href="#home">← 오늘 펼친 쪽</a>
            </div>
          </div>
          <div class="hub-kpis">
            <span class="hub-kpi">사이트 카드 <b>${C.siteCards}장</b></span>
            <span class="hub-kpi">깊은 카드 완비 <b>${C.builtDeep}장</b></span>
            <span class="hub-kpi">4판 신규 확장 연결 <b>+${C.new4v}장</b></span>
            <span class="hub-kpi">양방향 연결 고리 <b>${C.totalEdges}개</b></span>
            <span class="hub-kpi">기준 너머 특별 인터랙션 <b>${C.beyondCards}장</b></span>
          </div>
        </header>

        <div class="hub-toolbar">
          <div class="hub-vtabs" role="tablist" aria-label="탐색 방식 선택">
            <button type="button" class="hub-vtab" role="tab" data-v="net" aria-selected="${STATE.view === 'net'}">🕸 연결 그물망 (go)</button>
            <button type="button" class="hub-vtab" role="tab" data-v="era" aria-selected="${STATE.view === 'era'}">⏳ 시대 흐름 (1~21세기)</button>
            <button type="button" class="hub-vtab" role="tab" data-v="map" aria-selected="${STATE.view === 'map'}">🌍 지역 · 권역 지도</button>
            <button type="button" class="hub-vtab" role="tab" data-v="beyond" aria-selected="${STATE.view === 'beyond'}">✦ 기준 너머 체험 모듈</button>
          </div>
          <div class="hub-filters">
            <input type="search" class="hub-search" id="hubQ" placeholder="카드 제목, 도시(볼로냐·로마·서울), 인물(브라이·바흐) 검색…" value="${esc(STATE.q)}" aria-label="허브 카드 검색">
            <select class="hub-select" id="hubScope" aria-label="카드 범위">
              <option value="all"${STATE.scope === 'all' ? ' selected' : ''}>전권 연결망 (${C.totalNodes}장)</option>
              <option value="site"${STATE.scope === 'site' ? ' selected' : ''}>현재 사이트 (${C.siteCards}장)</option>
              <option value="deep"${STATE.scope === 'deep' ? ' selected' : ''}>깊은 카드 구현 (${C.builtDeep}장)</option>
              <option value="beyond"${STATE.scope === 'beyond' ? ' selected' : ''}>기준 너머 인터랙션 (${C.beyondCards}장)</option>
              <option value="new4v"${STATE.scope === 'new4v' ? ' selected' : ''}>4판 순수 신규 (+${C.new4v}장)</option>
            </select>
            <select class="hub-select" id="hubCh" aria-label="장 선택">
              <option value="">열두 장 전체</option>
              ${G.chapters.map(c => `<option value="${c.id}"${STATE.ch === c.id ? ' selected' : ''}>${c.no}장 ${esc(c.t)}</option>`).join('')}
            </select>
            <select class="hub-select" id="hubEra" aria-label="시대 선택">
              <option value="">모든 시대</option>
              ${G.eras.map(e => `<option value="${e.id}"${STATE.era === e.id ? ' selected' : ''}>${esc(e.t)}</option>`).join('')}
            </select>
            <select class="hub-select" id="hubReg" aria-label="지역 선택">
              <option value="">모든 지역</option>
              ${G.regions.map(r => `<option value="${r.id}"${STATE.region === r.id ? ' selected' : ''}>${esc(r.t)}</option>`).join('')}
            </select>
            ${(STATE.ch || STATE.era || STATE.region || STATE.q || STATE.scope !== 'all')
              ? `<button type="button" class="hub-btn" id="hubReset">필터 초기화</button>` : ''}
          </div>
        </div>

        ${stageHTML}

        <div style="display:flex;justify-content:space-between;align-items:baseline;margin:18px 0 10px">
          <h2 style="margin:0;font:700 20px var(--serif)">고른 조건에 맞는 카드 <span>(${filtered.length}장)</span></h2>
          <small style="color:var(--ink2)">카드를 누르면 연결 그물망 초점을 맞추거나 바로 펼쳐요</small>
        </div>
        <div class="hub-grid" id="hubGrid">
          ${filtered.slice(0, 120).map(n => {
            const ch = chById[n.ch] || { color: '#233A7C' };
            return `<a class="hub-card-item" href="${esc(cardHref(n))}" data-card-id="${esc(n.id)}" style="--pc:${ch.color}">
              <span class="hub-card-th">${n.img && !n.typ ? `<img src="${esc(n.img)}" alt="" loading="lazy">` : esc([...n.t][0] || '✦')}</span>
              <span style="min-width:0">
                <span class="hub-badge-row">
                  <span class="hub-b">${n.chNo}장</span>
                  ${n.deep ? '<span class="hub-b deep">깊이 읽기</span>' : ''}
                  ${n.beyond ? '<span class="hub-b byd">✦ 기준 너머</span>' : ''}
                  ${!n.inSite ? '<span class="hub-b new4">4판 신규</span>' : ''}
                </span>
                <b style="display:block;font:700 15.5px/1.35 var(--serif);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(n.t)}</b>
                <span style="display:block;font-size:12.5px;color:var(--ink2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(n.yearLabel ? n.yearLabel + ' · ' : '')}${esc(n.sub || n.setName)}</span>
              </span>
            </a>`;
          }).join('')}
        </div>
        ${filtered.length > 120 ? `<p style="text-align:center;color:var(--ink2);font-size:13.5px;margin-top:14px">상위 120장을 먼저 보여 드려요. 검색어나 장·시대·지역 필터로 좁혀 보세요.</p>` : ''}
      </div>`;

    // Wire events
    viewEl.querySelectorAll('.hub-vtab').forEach(b => b.onclick = () => {
      STATE.view = b.dataset.v; drawHubDOM(viewEl);
    });
    const qIn = viewEl.querySelector('#hubQ');
    let qTimer = 0;
    qIn.addEventListener('input', () => {
      clearTimeout(qTimer);
      qTimer = setTimeout(() => {
        STATE.q = qIn.value;
        const caret = qIn.selectionStart;
        drawHubDOM(viewEl);
        const q2 = viewEl.querySelector('#hubQ');
        if (q2) { q2.focus(); try { q2.setSelectionRange(caret, caret); } catch (e) {} }
      }, 180);
    });
    viewEl.querySelector('#hubScope').onchange = ev => { STATE.scope = ev.target.value; drawHubDOM(viewEl); };
    viewEl.querySelector('#hubCh').onchange = ev => { STATE.ch = ev.target.value; drawHubDOM(viewEl); };
    viewEl.querySelector('#hubEra').onchange = ev => { STATE.era = ev.target.value; drawHubDOM(viewEl); };
    viewEl.querySelector('#hubReg').onchange = ev => { STATE.region = ev.target.value; drawHubDOM(viewEl); };
    const rst = viewEl.querySelector('#hubReset');
    if (rst) rst.onclick = () => { STATE.scope = 'all'; STATE.ch = ''; STATE.era = ''; STATE.region = ''; STATE.q = ''; drawHubDOM(viewEl); };

    viewEl.querySelectorAll('[data-era-pick]').forEach(b => b.onclick = () => {
      STATE.era = STATE.era === b.dataset.eraPick ? '' : b.dataset.eraPick;
      drawHubDOM(viewEl);
    });
    viewEl.querySelectorAll('[data-reg-pick]').forEach(b => b.onclick = () => {
      STATE.region = STATE.region === b.dataset.regPick ? '' : b.dataset.regPick;
      drawHubDOM(viewEl);
    });
    viewEl.querySelectorAll('[data-focus-jump]').forEach(b => b.onclick = () => {
      STATE.focus = b.dataset.focusJump;
      drawHubDOM(viewEl);
    });
    viewEl.querySelectorAll('#hubGrid a[data-card-id]').forEach(a => {
      const cid = a.dataset.cardId;
      const n = byId[cid];
      if (n && !n.inSite && !n.beyond) {
        a.onclick = ev => { ev.preventDefault(); STATE.focus = cid; STATE.view = 'net'; drawHubDOM(viewEl); window.scrollTo({ top: 0, behavior: 'smooth' }); };
      }
    });

    if (STATE.view === 'net') {
      const cbox = viewEl.querySelector('#hubCanvasBox');
      mountNetworkCanvas(cbox, filtered, nid => { STATE.focus = nid; drawHubDOM(viewEl); });
    } else if (STATE.view === 'beyond' && window.BeyondMods) {
      const stg = viewEl.querySelector('#hubBeyondStage');
      const mountDemo = key => {
        if (key === 'meridian') window.BeyondMods.mount(stg, 'meridian', { preset: 'bologna' });
        else if (key === 'braille') window.BeyondMods.mount(stg, 'braille', { preset: 'lux' });
        else if (key === 'rotate_win') window.BeyondMods.mount(stg, 'rotate', { preset: 'schwibbogen' });
        else if (key === 'rotate_rel') window.BeyondMods.mount(stg, 'rotate', { preset: 'conques', img: 'ext/img/art2-conques.jpg' });
      };
      viewEl.querySelectorAll('[data-byd-demo]').forEach(b => b.onclick = () => {
        viewEl.querySelectorAll('[data-byd-demo]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
        mountDemo(b.dataset.bydDemo);
      });
      mountDemo('meridian');
    }

    // Highlight nav tab
    document.querySelectorAll('[data-tab]').forEach(a => {
      if (a.dataset.tab === 'hub') a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    document.title = '전권 탐색 허브 · 처음 만나는 기독교 문화';
    const br = document.getElementById('brand');
    if (br) br.textContent = '전권 탐색 허브';
  }

  /* ---------- 홈페이지 배너 & 카드 상세 시트(#panel) 양방향 연결망 주입 ---------- */
  function injectNavAndBanner() {
    const nav = document.querySelector('.bar .nav');
    if (nav && !nav.querySelector('[data-tab="hub"]')) {
      const a = document.createElement('a');
      a.href = '#hub';
      a.dataset.tab = 'hub';
      a.textContent = '탐색 허브';
      nav.appendChild(a);
    }

    // Inject home CTA banner when #front is rendered
    const front = document.getElementById('front');
    if (front && !document.getElementById('hubHomeBanner')) {
      const sec = document.createElement('section');
      sec.id = 'hubHomeBanner';
      sec.className = 'wrap hub-banner';
      sec.innerHTML = `
        <div class="hub-cta-card">
          <div>
            <span class="hub-cta-k">✦ 새 기능 · 전권 양방향 연결망 & 기준 너머 체험</span>
            <h2>시대 · 지역 · 이야기 그물망으로 전권을 넘나들어 보세요</h2>
            <p>카드와 카드 사이의 양방향 고리(<code>go</code>), 오늘 날짜 볼로냐 성당 자오선 햇빛 계산, 브라이 6점 점자 타각기, 빛·그림자 회전 모듈이 열렸어요.</p>
          </div>
          <div class="hub-cta-btns">
            <a class="hub-cta-btn" href="#hub">🕸 전권 탐색 허브 열기</a>
            <a class="hub-cta-btn sec" href="beyond.html#sci-meridian">✦ 기준 너머 체험관</a>
          </div>
        </div>`;
      front.insertAdjacentElement('afterend', sec);
    }
  }

  async function enhanceCardSheet() {
    const panel = document.getElementById('panel');
    const sheet = document.getElementById('sheet');
    if (!panel || !sheet || sheet.hidden) return;
    const m = /^#c-([a-z0-9-]+)$/.exec(decodeURIComponent(location.hash));
    if (!m) return;
    const cid = m[1];
    if (panel.querySelector(`[data-sheet-go="${cid}"]`)) return;
    const shBody = panel.querySelector('.sh-body');
    if (!shBody) return;

    try { await ensureGraph(); } catch (e) { return; }
    const nbs = adj[cid] || [];
    const node = byId[cid];
    if (!nbs.length && !(node && node.beyond)) return;

    const wrap = document.createElement('div');
    wrap.dataset.sheetGo = cid;
    wrap.className = 'go-net-box';
    wrap.style.margin = '22px 0 8px';
    wrap.innerHTML = `
      <div class="go-net-hd">
        <h3>이야기 그물망 (${nbs.length}장)</h3>
        <a class="hub-jump" href="#hub?focus=${encodeURIComponent(cid)}">그물망 허브에서 보기 →</a>
      </div>
      ${node && node.beyond ? `<p style="margin:0 0 10px"><a class="hub-btn gold" href="${node.deep ? esc(node.deep) : 'beyond.html#' + esc(cid)}">✦ ${esc(node.beyond.badge)} 체험하기</a></p>` : ''}
      <div class="go-net-list">
        ${nbs.slice(0, 6).map(nb => `
          <a class="go-net-item" href="${esc(cardHref(nb.node))}">
            <span class="go-net-th">${nb.node.img && !nb.node.typ ? `<img src="${esc(nb.node.img)}" alt="" loading="lazy">` : esc([...nb.node.t][0] || '✦')}</span>
            <span class="go-net-tx"><span class="go-dir-tag">${esc(nb.dir)}</span><b>${esc(nb.node.t)}</b><span>${nb.node.chNo}장 · ${esc(nb.node.sub || nb.node.setName)}</span></span>
          </a>`).join('')}
      </div>`;
    shBody.appendChild(wrap);
  }

  /* ---------- 라우터 훅 (window.show 래핑 + hashchange 연동) ---------- */
  let wasInHub = false;
  if (typeof window.show === 'function') {
    const _origShow = window.show;
    window.show = function (v, a, opt) {
      if (location.hash.startsWith('#hub')) {
        wasInHub = true;
        renderHub();
        window.scrollTo(0, 0);
        return;
      }
      const res = _origShow.call(this, v, a, opt);
      injectNavAndBanner();
      return res;
    };
  }
  window.addEventListener('hashchange', () => {
    if (location.hash.startsWith('#hub')) {
      wasInHub = true;
      renderHub();
      window.scrollTo(0, 0);
    } else if (wasInHub) {
      wasInHub = false;
      const h = decodeURIComponent(location.hash.slice(1));
      if ((!h || h === 'home') && typeof window.renderHome === 'function') {
        setTimeout(() => {
          if (!document.getElementById('front')) window.renderHome();
          injectNavAndBanner();
        }, 15);
      }
    }
  });

  function boot() {
    injectNavAndBanner();
    const viewEl = document.getElementById('view');
    if (viewEl) {
      new MutationObserver(() => {
        if (!location.hash.startsWith('#hub')) injectNavAndBanner();
      }).observe(viewEl, { childList: true });
    }
    const panelEl = document.getElementById('panel');
    if (panelEl) {
      new MutationObserver(() => { enhanceCardSheet(); }).observe(panelEl, { childList: true });
    }
    if (location.hash.startsWith('#hub')) {
      wasInHub = true;
      // Wait briefly if index.html initial async route() is still finishing
      setTimeout(() => renderHub(), 90);
    }
  }

  window.ExploreHub = { renderHub, ensureGraph };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
