(() => {
'use strict';
/* Educational activities adapted from christculture.net/study & /exhibit.
   Only the bundled, reviewed interactions execute. Page content, images and interactive figures come from the PC edition. */
function setupLab(id,roots){
 const first = roots[0];
 if (!first) return;
 const document = {
  getElementById:k=>roots.map(r=>r.getElementById(k)).find(Boolean),
  querySelector:k=>roots.map(r=>r.querySelector(k)).find(Boolean),
  querySelectorAll:k=>roots.flatMap(r=>Array.from(r.querySelectorAll(k))),
  createElementNS:(...a)=>globalThis.document.createElementNS(...a),
  documentElement:first.host,
  get activeElement(){ return roots.map(r=>r.activeElement).find(Boolean); }
 };
 const window={ matchMedia:s=>globalThis.matchMedia(s) };
 const requestAnimationFrame=fn=>globalThis.requestAnimationFrame(t=>{if(first.host.isConnected)fn(t)});
 function steps(){(function () {
  'use strict';
  var fig = document.getElementById('fig');
  if (!fig) return;
  var btns = Array.prototype.slice.call(fig.querySelectorAll('.steps button[data-s]'));
  var caps = Array.prototype.slice.call(fig.querySelectorAll('.cap [data-cap]'));
  var parts = Array.prototype.slice.call(document.querySelectorAll('[data-on]'));
  var SVGNS = 'http://www.w3.org/2000/svg';
  var total = btns.length || 1;
  var cur = 1;
  function setStep(n) {
    cur = n;
    fig.setAttribute('data-step', String(n));
    parts.forEach(function (el) {
      var on = (' ' + el.getAttribute('data-on') + ' ').indexOf(' ' + n + ' ') >= 0;
      el.classList.toggle('off', !on);
      if (el.namespaceURI === SVGNS) {
        if (on) el.removeAttribute('aria-hidden'); else el.setAttribute('aria-hidden', 'true');
      }
    });
    caps.forEach(function (c) { c.hidden = c.getAttribute('data-cap') !== String(n); });
    btns.forEach(function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-s') === n)); });
    if (typeof window.onExplainStep === 'function') { try { window.onExplainStep(n); } catch (e) {} }
  }
  btns.forEach(function (b) { b.addEventListener('click', function () { setStep(+b.getAttribute('data-s')); }); });
  var next = document.getElementById('next');
  if (next) next.addEventListener('click', function () { setStep(cur % total + 1); });
  window.explainStep = setStep;
  setStep(1);
})();
}
 function activity(){const box = document.querySelector('[data-observe]');
  if (!box) return;
  const result = box.querySelector('.obs-result');
  const buttons = Array.from(box.querySelectorAll('.obs-controls button'));
  const range = box.querySelector('input');
  function choose(show) {
    function select(n) {
      buttons.forEach((b,i) => b.setAttribute('aria-pressed',String(i===n)));
      show(n);
    }
    buttons.forEach((b,i) => b.addEventListener('click', () => select(i)));
    select(0);
  }
  function slide(show) {
    range.addEventListener('input', () => show(Number(range.value)));
    show(Number(range.value));
  }
  const activities = {
    augustine() {
      const painting = box.querySelector('img');
      const details = [
        [0, -12, '겹겹이 둥근 고리가 보이나요? 하늘의 움직임을 나타내는 혼천의입니다.'],
        [-30, -12, '펼친 책의 선과 둥근 시계판을 살펴보세요. 시간을 재는 물건도 서재에 있네요.'],
        [-20, -31, '한 손은 펜을 들고, 다른 손은 가슴에 얹었어요. 시선은 책을 떠나 어디로 향하나요?']
      ];
      choose(i => {
        const [x,y,desc] = details[i];
        painting.style.setProperty('--x', x+'%');
        painting.style.setProperty('--y', y+'%');
        result.textContent = desc;
      });
    },
    kepler() {
      const planet = box.querySelector('[data-mars]');
      const ray = box.querySelector('[data-ray]');
      const e = 0.0934, a = 179, b = a*Math.sqrt(1-e*e);
      // 시간 간격을 평균 근점 이각으로 환산한 뒤 케플러 방정식을 푼다.
      slide(percent => {
        const mean = 2*Math.PI*percent/100;
        let E = mean;
        for (let n=0;n<5;n++) E -= (E-e*Math.sin(E)-mean)/(1-e*Math.cos(E));
        const x=230+a*Math.cos(E), y=194-b*Math.sin(E);
        planet.setAttribute('cx',x);
        planet.setAttribute('cy',y);
        ray.setAttribute('x2',x);
        ray.setAttribute('y2',y);
        const r = 1-e*Math.cos(E);
        const speed = Math.sqrt(2/r-1);
        range.setAttribute('aria-valuetext','한 바퀴의 '+percent+'%');
        result.textContent = '거리 '+(r*100).toFixed(1)+' · 속력 '+(speed*100).toFixed(1)+
          (percent===50?'  —  태양에서 가장 멀고 가장 느려요.':percent%100===0?'  —  태양에서 가장 가깝고 가장 빨라요.':percent<50?'  —  태양에서 멀어지고 있어요.':'  —  태양에 가까워지고 있어요.');
      });
    },
    pascal() {
      const slots = Array.from(box.querySelectorAll('.obs-digits span'));
      let value = 99;
      // 네 자리를 넘으면 실제 자리창처럼 0000에서 다시 시작한다.
      function advance(step) {
        const prev = value, total = value + step;
        value = step ? total%10000 : 99;
        const digits = String(value).padStart(4,'0');
        slots.forEach((slot,i) => {
          slot.classList.toggle('changed', !!step && digits[i] !== slot.textContent);
          slot.textContent = digits[i];
        });
        const count = slots.filter(s => s.classList.contains('changed')).length;
        result.textContent = !step ? '99에 1을 더해 보세요. 숫자 몇 개가 바뀔까요?' :
          prev+' + '+step+' = '+total+'  ·  '+(total>=10000?'맨 앞자리를 넘어 아래 네 자리만 보여요.':
          count>1?['','','두','세','네'][count]+' 자리의 숫자가 바뀌었어요.':'한 자리만 바뀌었어요.');
      }
      buttons.forEach(btn => btn.addEventListener('click', () => advance(Number(btn.value))));
      advance(0);
    },
    cassini() {
      const ray = box.querySelector('[data-sunbeam]');
      const spot = box.querySelector('[data-spot]');
      // 구멍 높이 27m, 볼로냐 위도 약 44.5도. 대기 굴절은 무시한다.
      choose(i => {
        const angle = [68.94,45.5,22.06][i];
        const dist = 27/Math.tan(angle*Math.PI/180);
        const x = 55+dist*5;
        ray.setAttribute('x2',x);
        spot.setAttribute('cx',x);
        spot.setAttribute('rx',[8,12,22][i]);
        result.textContent = buttons[i].textContent+' · 구멍 바로 아래에서 약 '+Math.round(dist)+'m 떨어진 곳에 빛이 닿아요.';
      });
    },
    boyle() {
      const rows = [29.125,30.5625,31.9375,33.5,35.3125,37,39.3125,41.625,44.1875,47.0625,50.3125,54.3125,58.8125];
      const bars = box.querySelectorAll('i');
      const labels = box.querySelectorAll('b');
      slide(i => {
        const volume = 48-i*2, pressure = rows[i], estimate = rows[0]*48/volume;
        bars[0].style.width = volume/48*100+'%';
        bars[0].style.setProperty('--cells',volume);
        bars[1].style.width = pressure/rows[12]*100+'%';
        labels[0].textContent = '갇힌 공기  ·  '+volume+'칸';
        labels[1].textContent = '전체 압력  ·  수은 기둥 '+pressure+'인치에 해당';
        range.setAttribute('aria-valuetext',volume+'칸, 압력 '+pressure+' 수은주인치');
        result.textContent = '반비례로 예상한 값 '+Number(estimate.toFixed(4))+' · 실제 측정값 '+pressure+'  (처음의 약 '+(pressure/rows[0]).toFixed(2)+'배)';
      });
    },
    maxwell() {
      const lights = box.querySelectorAll('.obs-lights span');
      const colors = ['모두 꺼져 있어요.','빨강','초록','노랑','파랑','자홍','청록','흰색'];
      function mix() {
        let mask = 0;
        buttons.forEach((btn,i) => {
          const on = btn.getAttribute('aria-pressed')==='true';
          lights[i].hidden = !on;
          if(on) mask += 1<<i;
        });
        result.textContent = '가운데 겹친 자리  ·  '+colors[mask];
      }
      buttons.forEach(btn => btn.addEventListener('click', () => {
        btn.setAttribute('aria-pressed',String(btn.getAttribute('aria-pressed')!=='true'));
        mix();
      }));
      mix();
    }
  };
  activities[box.dataset.observe]();
}
 switch (id) {
case "augustine": {
activity();
break; }
case "pascal": {
activity();
break; }
case "maxwell": {
activity();
break; }
case "cassini": {
activity();
break; }
case "kepler": {
activity();
break; }
case "boyle": {
activity();
break; }
case "steno": {
const layers = document.querySelectorAll('.core button');
layers.forEach((btn,i)=>btn.addEventListener('click',()=>{
  layers.forEach(b=>b.setAttribute('aria-pressed',String(btn===b)));
  document.getElementById('clue').textContent=[
    '노란 모래가 쌓일 때는 그 아래 두 층이 벌써 있었어요. 다시 골라 볼까요?',
    '회색 진흙은 붉은 모래 위에 쌓였어요. 이보다 앞서 쌓인 층은 어디일까요?',
    '맞아요! 붉은 모래 위에 회색 진흙이, 그 위에 노란 모래가 쌓였어요.'
  ][i];
}));

break; }
case "siloam": {

(function () {
  'use strict';
  var caps = {
    1: '1. 예루살렘 사람들이 마시던 샘(기혼 샘)은 성벽 밖 골짜기 비탈에 있었어요. 적이 성을 에워싸면 성 안 사람들은 물을 길으러 나갈 수 없어요.',
    2: '2. 그래서 바위 밑으로 물길을 팠어요. 두 무리가 샘 쪽과 못 쪽, 양 끝에서 바위를 깨며 파 들어갔어요. 앞이 안 보이는 깜깜한 바위 속이에요.',
    3: '3. 거의 다 왔을 때, 바위 너머로 서로 부르는 소리가 들렸어요. 소리 나는 쪽으로 파 들어가 곡괭이와 곡괭이가 마주쳤어요. 다 이어진 물길은 곧은 길보다 훨씬 긴 533m예요.',
    4: '4. 옆에서 보면 바닥이 아주 조금씩 낮아져요. 533m를 가는 동안 높이 차이는 30cm쯤이에요. 이 작은 기울기 덕분에 샘물이 멈추지 않고 성 안의 못까지 천천히 흘러가요.'
  };
  var $ = function (id) { return document.getElementById(id); };
  var full = $('tunnelFull');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function at(path, k) {
    try { var L = path.getTotalLength(); var p = path.getPointAtLength(L * k); return { x: p.x, y: p.y }; }
    catch (e) { return { x: 0, y: 0 }; }
  }
  function place(el, p) { el.setAttribute('transform', 'translate(' + p.x.toFixed(1) + ',' + p.y.toFixed(1) + ')'); }
  function show(id, on) { $(id).style.opacity = on ? 1 : 0; }
  var cur = 1;
  function setStep(n) {
    cur = n;
    var plan = n <= 3;
    show('plan', plan); show('side', !plan);
    show('foes', n === 1);
    show('straight', n >= 2 && plan);
    show('tunnelA', n === 2); show('tunnelB', n === 2); show('tunnelFull', n === 3);
    show('digA', n === 2 || n === 3); show('digB', n === 2 || n === 3);
    $('legend').hidden = !(n === 2 || n === 3);
    show('waves', n === 3); show('meetLabel', n === 3);
    if (n === 2) { place($('digA'), at(full, 0.44)); place($('digB'), at(full, 0.60)); }
    if (n === 3) {
      var m = at(full, 0.52);
      place($('digA'), { x: m.x + 7, y: m.y - 3 }); place($('digB'), { x: m.x - 7, y: m.y + 3 });
      place($('waves'), m);
      var t = $('meetLabel'); t.setAttribute('text-anchor', 'end'); t.setAttribute('x', (m.x - 20).toFixed(0)); t.setAttribute('y', (m.y - 22).toFixed(0));
    }
    $('fig').classList.toggle('pulse', n === 3 && !reduce);
    $('figCap').textContent = caps[n];
    document.querySelectorAll('.steps button[data-s]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(+b.getAttribute('data-s') === n));
    });
  }
  document.querySelectorAll('.steps button[data-s]').forEach(function (b) {
    b.addEventListener('click', function () { setStep(+b.getAttribute('data-s')); });
  });
  $('next').addEventListener('click', function () { setStep(cur % 4 + 1); });
  setStep(1);
})();

break; }
case "euraquilo": {

(function () {
  'use strict';
  var g = document.getElementById('days');
  if (!g) return;
  var x0 = 377.6, y0 = 214.3, x1 = 148.1, y1 = 180.3, NS = 'http://www.w3.org/2000/svg';
  for (var i = 1; i <= 14; i++) {
    var t = i / 14;
    var c = document.createElementNS(NS, 'circle');
    c.setAttribute('cx', (x0 + (x1 - x0) * t).toFixed(1));
    c.setAttribute('cy', (y0 + (y1 - y0) * t).toFixed(1));
    c.setAttribute('r', '4');
    c.setAttribute('class', 'day');
    c.style.setProperty('--i', String(i));
    g.appendChild(c);
  }
})();

steps();
break; }
case "scrolls": {

(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  // 4단계 작은 사진 여섯 장: 파장이 길어질수록 글자가 또렷해져요
  var g = document.getElementById('shots');
  var names = ['보라', '파랑', '초록', '빨강', '근적외선', '근적외선'];
  var bgs = ['#3E3024', '#45362A', '#4A3A2C', '#5E4B39', '#A89C8A', '#D8D0C2'];
  for (var i = 0; i < 6; i++) {
    var x = 66 + i * 94;
    var gg = document.createElementNS(NS, 'g');
    gg.setAttribute('transform', 'translate(' + x + ' 56)');
    var r = document.createElementNS(NS, 'rect');
    r.setAttribute('width', '80'); r.setAttribute('height', '100'); r.setAttribute('rx', '6'); r.setAttribute('fill', 'var(--panel)');
    gg.appendChild(r);
    var u = document.createElementNS(NS, 'g');
    u.setAttribute('transform', 'translate(-14 -18) scale(0.33)');
    var f = document.createElementNS(NS, 'use'); f.setAttribute('href', '#frag'); f.setAttribute('fill', bgs[i]); u.appendChild(f);
    ['חזון ישעיהו', 'בן אמוץ'].forEach(function (s, k) {
      var t = document.createElementNS(NS, 'text');
      t.setAttribute('class', 'he'); t.setAttribute('x', '195'); t.setAttribute('y', String(190 + k * 52));
      t.setAttribute('text-anchor', 'middle'); t.setAttribute('direction', 'rtl'); t.style.fill = '#221A13';
      t.textContent = s; u.appendChild(t);
    });
    gg.appendChild(u);
    var lab = document.createElementNS(NS, 'text');
    lab.setAttribute('x', '40'); lab.setAttribute('y', '124'); lab.setAttribute('text-anchor', 'middle'); lab.setAttribute('class', 'xs');
    lab.textContent = names[i]; gg.appendChild(lab);
    g.appendChild(gg);
  }
  var $ = function (id) { return document.getElementById(id); };
  window.onExplainStep = function (n) {
    var nir = n === 3;
    $('barP').setAttribute('width', nir ? '132' : '22');
    $('barI').setAttribute('width', nir ? '16' : '14');
    $('camFrag').setAttribute('fill', nir ? 'var(--parch-ir)' : 'var(--parch)');
    $('camT1').style.fill = nir ? 'var(--carbon-ir)' : '#33281D';
    $('camT2').style.fill = nir ? 'var(--carbon-ir)' : '#33281D';
  };
})();

steps();
break; }
case "shekel": {

steps();
break; }
case "olive": {

steps();
break; }
case "cistern": {

(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var g = document.getElementById('months');
  var rainy = { 1: 1, 2: 1, 3: 1, 4: 1, 10: 1, 11: 1, 12: 1 };
  for (var m = 1; m <= 12; m++) {
    var x = 40 + (m - 1) * 50 + 25;
    var box = document.createElementNS(NS, 'rect');
    box.setAttribute('x', String(x - 22)); box.setAttribute('y', '70'); box.setAttribute('width', '44'); box.setAttribute('height', '100'); box.setAttribute('rx', '8');
    box.setAttribute('fill', rainy[m] ? 'var(--sky)' : 'var(--ground)'); box.setAttribute('stroke', 'var(--rule)');
    g.appendChild(box);
    var icon = document.createElementNS(NS, 'use');
    icon.setAttribute('href', rainy[m] ? '#dropP' : '#sunG');
    icon.setAttribute('x', String(x)); icon.setAttribute('y', '112');
    if (rainy[m]) { icon.setAttribute('class', 'drop'); icon.setAttribute('transform', 'translate(' + x + ' 112) scale(1.6) translate(' + (-x) + ' -112)'); }
    g.appendChild(icon);
    var t = document.createElementNS(NS, 'text');
    t.setAttribute('x', String(x)); t.setAttribute('y', '158'); t.setAttribute('text-anchor', 'middle'); t.setAttribute('class', 'xs');
    t.textContent = m + '월'; g.appendChild(t);
  }
})();

steps();
break; }
case "kinnor": {

(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  function el(tag, attrs) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); return e; }
  // 2단계: 길이가 다른 세 줄
  var rows = [
    { f: 1, frac: 1, y: 92, t: '온 줄', s: '도' },
    { f: 1.5, frac: 2 / 3, y: 172, t: '3분의 2', s: '솔 · 1.5배 빨리' },
    { f: 2, frac: 1 / 2, y: 252, t: '2분의 1', s: '높은 도 · 2배 빨리' }
  ];
  var g = document.getElementById('lenRows'), X0 = 60, L = 420;
  rows.forEach(function (r) {
    var x1 = X0 + L * r.frac;
    g.appendChild(el('rect', { x: X0 - 12, y: r.y - 14, width: 12, height: 28, rx: 3, fill: 'var(--peg)' }));
    g.appendChild(el('line', { x1: X0, y1: r.y, x2: X0 + L, y2: r.y, stroke: 'var(--rule)', 'stroke-width': 2 }));
    var env = el('path', { 'class': 'env', d: 'M' + X0 + ' ' + r.y + ' Q ' + ((X0 + x1) / 2) + ' ' + (r.y - 26) + ' ' + x1 + ' ' + r.y + ' Q ' + ((X0 + x1) / 2) + ' ' + (r.y + 26) + ' ' + X0 + ' ' + r.y + ' Z' });
    var an = el('animate', { attributeName: 'opacity', dur: (0.3 / r.f).toFixed(2) + 's', repeatCount: 'indefinite', values: '.08;.32;.08' });
    env.appendChild(an); g.appendChild(env);
    g.appendChild(el('line', { 'class': 'str', x1: X0, y1: r.y, x2: x1, y2: r.y }));
    g.appendChild(el('path', { d: 'M' + (x1 - 8) + ' ' + (r.y + 14) + ' L ' + x1 + ' ' + r.y + ' L ' + (x1 + 8) + ' ' + (r.y + 14) + ' Z', fill: 'var(--wave)' }));
    var t1 = el('text', { x: 500, y: r.y - 2, 'class': 'lb' }); t1.textContent = r.t; g.appendChild(t1);
    var t2 = el('text', { x: 500, y: r.y + 18, 'class': 'sm' }); t2.textContent = r.s; g.appendChild(t2);
  });
  // 4단계: 수금 줄
  var ls = document.getElementById('lyreStrings');
  for (var i = 0; i < 7; i++) {
    var xb = 282 + i * 19, yt = 64 - (xb - 224) * (16 / 238);
    ls.appendChild(el('line', { x1: xb, y1: 280, x2: xb + 6, y2: yt.toFixed(1) }));
  }
  // 소리: 카플러스-스트롱 방식으로 줄 소리를 흉내 내요 (단추를 눌렀을 때만 소리가 나요)
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.querySelectorAll('#fig animate').forEach(function (a) { a.parentNode.removeChild(a); });
  }
})();

steps();
break; }
case "caesarea": {

steps();
break; }
case "papyrus": {

steps();
break; }
case "wineskin": {

(function () {
  'use strict';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- 실험: 새 부대와 헌 부대 ----------
     단순한 모형이에요. 효모가 만든 가스의 양 G 가 시간에 따라 늘고(남은 단맛이 줄수록 느려짐),
     가죽은 미는 힘 P 에 비례해 늘어나 빈 곳 V 를 넓혀요(늘어날 수 있는 만큼만). P × V = G.
     새 가죽은 많이 늘어나고 더 질기며, 헌 가죽은 거의 늘어나지 못하고 덜 질겨요. */
  var T_END = 7, RUN_MS = 9000, TAU = 3;
  var SK = {
    L: { V0: 1, k: 2.2, Vmax: 2.0, str: 2.0, body: $('bodyL'), wine: $('wineL'), gas: $('gasL'), bub: $('bubL'), gauge: $('gL'), tie: $('tieL'), loose: $('looseL') },
    R: { V0: 1, k: 0.15, Vmax: 1.12, str: 1.15, body: $('bodyR'), wine: $('wineR'), gas: $('gasR'), bub: $('bubR'), gauge: $('gR'), tie: $('tieR'), loose: $('looseR') }
  };
  var wineKind = 'new', t = 0, playing = false, lastNow = 0, raf = 0, tb = Infinity;
  var gmax = function () { return wineKind === 'new' ? 2.6 : 0.06; };
  var G = function (x) { return gmax() * (1 - Math.exp(-x / TAU)); };
  function state(s, g) {
    var P = (-s.V0 + Math.sqrt(s.V0 * s.V0 + 4 * s.k * g)) / (2 * s.k), V = s.V0 + s.k * P;
    if (V > s.Vmax) { V = s.Vmax; P = g / s.Vmax; }
    return { P: P, V: V };
  }
  function burstTime() {
    for (var x = 0; x <= T_END; x += 0.005) if (state(SK.R, G(x)).P >= SK.R.str) return x;
    return Infinity;
  }
  function colorFor(f) { return f < 0.6 ? 'var(--ok)' : (f < 0.86 ? 'var(--warn)' : 'var(--bad)'); }
  var dayT = $('dayT'), dayChip = $('dayChip'), tRange = $('tRange'), tOut = $('tOut'), cap = $('simCap'), playBtn = $('play');
  var crack = $('crack'), boomT = $('boomT'), puddle = $('puddle'), drops = $('drops');
  var CAPS = {
    start: '두 부대에 아직 다 익지 않은 새 포도주를 담았어요. 왼쪽은 새로 만든 부대, 오른쪽은 오래 써서 마르고 뻣뻣해진 헌 부대예요. 끈을 묶고 기다려 보세요.',
    grow: '효모가 남은 단맛을 먹고 이산화탄소 가스를 내놓아요. 가스가 차오르며 부대를 안에서 밀어요. 새 부대는 부드럽게 늘어나며 힘을 받아 주지만, 헌 부대는 거의 늘어나지 못해서 받는 힘이 금세 커져요.',
    burst: '헌 부대가 더 버티지 못하고 갈라졌어요. 포도주는 쏟아지고, 부대도 버리게 됐어요.',
    end: '단맛이 거의 다 떨어지자 가스도 잦아들었어요. 헌 부대는 터져서 포도주도 쏟아지고 부대도 버리게 됐지만, 새 부대는 팽팽하게 늘어난 채 버텼어요. 새 부대 쪽은 포도주도 부대도 둘 다 남았어요.',
    oldStart: '이번에는 다 익은 포도주를 담았어요. 끈을 묶고 기다려 보세요.',
    oldRun: '다 익은 포도주는 가스를 거의 내지 않아요. 그래서 헌 부대에 담아도 터지지 않아요. 부대를 터뜨리는 건 아직 익고 있는 ‘새’ 포도주예요.'
  };
  var lastCap = '';
  function setCap(s) { if (s !== lastCap) { cap.innerHTML = '<p>' + s + '</p>'; lastCap = s; } }

  function render() {
    var g = G(t), tied = t > 0.001;
    ['L', 'R'].forEach(function (key) {
      var s = SK[key], st = state(s, g), f = st.P / s.str, sc = 1 + 0.16 * (st.V - 1), wineDrop = 0, sag = 1;
      if (key === 'R' && t >= tb) {               // 갈라진 뒤: 힘이 빠지고 포도주가 줄어요
        var a = Math.min(1, (t - tb) / 1.5);
        f = Math.max(0, f * (1 - Math.min(1, (t - tb) / 0.35)));
        sc = 1 + (sc - 1) * (1 - a); sag = 1 - 0.035 * a; wineDrop = 34 * a;
      }
      s.sx = sc; s.sy = sc * sag + (sc - 1) * 0.35;           // 바닥(발끝)을 기준으로 부풀어요
      s.body.setAttribute('transform', 'translate(0 90) scale(' + s.sx.toFixed(4) + ' ' + s.sy.toFixed(4) + ') translate(0 -90)');
      s.wine.setAttribute('transform', 'translate(0 ' + wineDrop.toFixed(1) + ')');
      s.gas.setAttribute('opacity', Math.min(0.85, f * 0.9).toFixed(3));
      s.gauge.setAttribute('width', (180 * Math.min(1, f)).toFixed(1));
      s.gauge.setAttribute('fill', colorFor(f));
      s.tie.setAttribute('opacity', tied ? 1 : 0);
      s.loose.setAttribute('opacity', tied ? 0 : 1);
    });
    var burst = t >= tb;
    crack.setAttribute('opacity', burst ? 1 : 0);
    boomT.setAttribute('opacity', burst && t < tb + 1.6 ? 1 : 0);
    var pa = burst ? Math.min(1, (t - tb) / 1.5) : 0;
    puddle.setAttribute('rx', (58 * pa).toFixed(1));
    puddle.setAttribute('ry', (7 * pa).toFixed(1));
    dayT.textContent = tied ? '묶은 지 ' + Math.floor(t + 1e-6) + '일' : '';
    dayChip.setAttribute('opacity', tied ? 1 : 0);
    tOut.value = (Math.round(t * 10) / 10).toFixed(1).replace(/\.0$/, '') + '일';
    if (document.activeElement !== tRange) tRange.value = t;
    if (wineKind === 'old') setCap(tied ? CAPS.oldRun : CAPS.oldStart);
    else if (!tied) setCap(CAPS.start);
    else if (burst && t < tb + 2.2) setCap(CAPS.burst);
    else if (t >= 4.6) setCap(CAPS.end);
    else if (burst) setCap(CAPS.burst);
    else setCap(CAPS.grow);
    playBtn.textContent = playing ? '잠깐 멈추기 ❚❚' : (t >= T_END - 1e-6 ? '다시 보기 ↺' : (tied ? '계속 ▶' : '끈 묶고 기다리기 ▶'));
  }

  /* 거품과 방울: 꾸밈이라 재생할 때만 움직여요 */
  var bubbles = [], dripList = [], SVGNS = 'http://www.w3.org/2000/svg';
  function addBubble(key) {
    var c = document.createElementNS(SVGNS, 'circle');
    c.setAttribute('class', 'bub');
    var b = { key: key, el: c, x: -70 + Math.random() * 140, y: 46 + Math.random() * 10, r: 1.6 + Math.random() * 2.4, v: 18 + Math.random() * 16 };
    c.setAttribute('r', b.r.toFixed(1));
    SK[key].bub.appendChild(c); bubbles.push(b);
  }
  function addDrip() {
    var c = document.createElementNS(SVGNS, 'circle');
    var R = SK.R, x = 500 + 50 * (R.sx || 1) + (Math.random() * 6 - 3), y = 282 + (2 - 90) * (R.sy || 1);
    c.setAttribute('r', (2.2 + Math.random() * 1.6).toFixed(1));
    drops.appendChild(c); dripList.push({ el: c, x: x, y: y, vy: 10 + Math.random() * 20, vx: 8 + Math.random() * 14 });
  }
  function stepFx(dt, dtDays) {
    ['L', 'R'].forEach(function (key) {
      if (key === 'R' && t >= tb) return;
      var rate = (gmax() / TAU) * Math.exp(-t / TAU) * 5.2;           // 가스가 많이 나올수록 거품도 많이
      var n = rate * dtDays * 9 + (Math.random() < (rate * dtDays * 9) % 1 ? 1 : 0);
      for (var i = 0; i < Math.floor(n); i++) if (bubbles.length < 60) addBubble(key);
    });
    bubbles = bubbles.filter(function (b) {
      b.y -= b.v * dt; b.x += Math.sin(b.y / 7) * 0.15;
      if (b.y < -6 || (b.key === 'R' && t >= tb)) { b.el.remove(); return false; }
      b.el.setAttribute('cx', b.x.toFixed(1)); b.el.setAttribute('cy', b.y.toFixed(1));
      return true;
    });
    if (t >= tb && t < tb + 1.6 && Math.random() < 0.55) addDrip();
    dripList = dripList.filter(function (d) {
      d.vy += 260 * dt; d.y += d.vy * dt; d.x += d.vx * dt;
      if (d.y > 282) { d.el.remove(); return false; }
      d.el.setAttribute('cx', d.x.toFixed(1)); d.el.setAttribute('cy', d.y.toFixed(1));
      return true;
    });
  }
  function clearFx() {
    bubbles.forEach(function (b) { b.el.remove(); }); bubbles = [];
    dripList.forEach(function (d) { d.el.remove(); }); dripList = [];
  }
  function tick(now) {
    var dt = Math.min(0.05, (now - lastNow) / 1000); lastNow = now;
    var dtDays = dt * 1000 / RUN_MS * T_END;
    t = Math.min(T_END, t + dtDays);
    stepFx(dt, dtDays);
    render();
    if (t >= T_END) { playing = false; render(); return; }
    if (playing) raf = requestAnimationFrame(tick);
  }
  function play() {
    if (t >= T_END - 1e-6) { t = 0; clearFx(); }
    if (reduce) { t = T_END; playing = false; render(); return; }
    playing = true; lastNow = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); render();
  }
  function pause() { playing = false; cancelAnimationFrame(raf); render(); }
  playBtn.addEventListener('click', function () { playing ? pause() : play(); });
  $('reset').addEventListener('click', function () { pause(); t = 0; clearFx(); render(); });
  tRange.addEventListener('input', function () { var v = +tRange.value; playing = false; cancelAnimationFrame(raf); clearFx(); t = v; render(); });
  Array.prototype.forEach.call(document.querySelectorAll('.pick button'), function (b) {
    b.addEventListener('click', function () {
      wineKind = b.getAttribute('data-wine');
      document.querySelectorAll('.pick button').forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
      pause(); t = 0; clearFx(); tb = burstTime(); lastCap = ''; render();
    });
  });
  tb = burstTime();
  render();

  /* ---------- 가죽 속을 크게 보면 ---------- */
  var mL = $('mL'), mR = $('mR'), pullBtn = $('pull'), miCap = $('miCap'), miLt = $('miLt'), miRt = $('miRt');
  var pulled = false, mp = 0, mraf = 0;
  function fiber(x0, x1, y, amp, ph, waves) {
    var d = 'M' + x0.toFixed(1) + ' ' + (y + amp * Math.sin(ph)).toFixed(1), n = 40;
    for (var i = 1; i <= n; i++) {
      var u = i / n, x = x0 + (x1 - x0) * u;
      d += 'L' + x.toFixed(1) + ' ' + (y + amp * Math.sin(ph + u * waves * Math.PI * 2)).toFixed(1);
    }
    return d;
  }
  function drawMicro(p) {
    var e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;   // 부드럽게
    // 새 가죽: 주름이 펴지며 늘어나요
    var cxL = 170, half0 = 120, halfL = half0 * (1 + 0.2 * e), out = '';
    out += '<rect x="' + (cxL - halfL - 10) + '" y="44" width="' + (2 * halfL + 20) + '" height="150" rx="12" fill="var(--skin-new)" opacity=".28"/>';
    for (var i = 0; i < 7; i++) {
      var y = 60 + i * 20, amp = 7.5 * (1 - 0.85 * e), ph = i * 1.3;
      out += '<path d="' + fiber(cxL - halfL, cxL + halfL, y, amp, ph, 5) + '" fill="none" stroke="var(--skin-new-edge)" stroke-width="3.2" stroke-linecap="round"/>';
    }
    out += '<path d="M' + (cxL - halfL - 26) + ' 118 h14 M' + (cxL + halfL + 12) + ' 118 h14" stroke="var(--acc)" stroke-width="3" stroke-linecap="round" opacity="' + (e > 0.02 ? 1 : 0) + '"/>';
    mL.innerHTML = out;
    // 헌 가죽: 군데군데 끊기고 굳어서 거의 안 늘어나고, 가운데가 갈라져요
    var cxR = 510, halfR = half0 * (1 + 0.03 * e), gap = e > 0.55 ? (e - 0.55) / 0.45 * 16 : 0, o2 = '';
    o2 += '<rect x="' + (cxR - halfR - 10) + '" y="44" width="' + (2 * halfR + 20) + '" height="150" rx="12" fill="var(--skin-old)" opacity=".3"/>';
    var breaks = [[-0.42, 0.12], [0.2, 0.55], [-0.15, 0.7], [0.36, -0.6], [-0.66, 0.05], [0.5, -0.25], [-0.3, 0.3]];
    for (var j = 0; j < 7; j++) {
      var yy = 60 + j * 20, a2 = 1.6, x0 = cxR - halfR, x1 = cxR + halfR, br = breaks[j][0] * halfR + cxR;
      var segs = [[x0, br - 5], [br + 5, x1]];
      var parts = [];
      segs.forEach(function (sg) {
        var l = sg[0], r = sg[1];
        if (gap > 0) {                                  // 가운데에서 갈라져 벌어져요
          if (l < cxR && r > cxR) { parts.push([l, cxR - gap / 2 - 3]); parts.push([cxR + gap / 2 + 3, r]); return; }
          parts.push([l < cxR ? l - gap / 2 : l + gap / 2, r < cxR ? r - gap / 2 : r + gap / 2]); return;
        }
        parts.push([l, r]);
      });
      parts.forEach(function (sg) { if (sg[1] - sg[0] > 4) o2 += '<path d="' + fiber(sg[0], sg[1], yy, a2, j, 2) + '" fill="none" stroke="var(--skin-old-edge)" stroke-width="3.6" stroke-linecap="round"/>'; });
    }
    if (gap > 0) o2 += '<path d="M' + cxR + ' 48 l-5 22 l7 18 l-6 20 l7 22 l-5 20 l5 22" fill="none" stroke="var(--bad)" stroke-width="2.4" stroke-linejoin="round" opacity="' + Math.min(1, gap / 6).toFixed(2) + '"/>';
    o2 += '<path d="M' + (cxR - halfR - 26) + ' 118 h14 M' + (cxR + halfR + 12) + ' 118 h14" stroke="var(--acc)" stroke-width="3" stroke-linecap="round" opacity="' + (e > 0.02 ? 1 : 0) + '"/>';
    mR.innerHTML = o2;
    miLt.textContent = e > 0.5 ? '주름이 펴지며 늘어났어요' : '실이 물결처럼 주름져 있어요';
    miRt.textContent = gap > 0 ? '늘어나지 못하고 갈라졌어요' : '실이 군데군데 끊기고 굳어 있어요';
  }
  function animMicro(to) {
    cancelAnimationFrame(mraf);
    if (reduce) { mp = to; drawMicro(mp); return; }
    var from = mp, t0 = performance.now(), dur = 1200;
    (function step(now) {
      var k = Math.min(1, (now - t0) / dur); mp = from + (to - from) * k; drawMicro(mp);
      if (k < 1) mraf = requestAnimationFrame(step);
    })(t0);
  }
  pullBtn.addEventListener('click', function () {
    pulled = !pulled;
    pullBtn.setAttribute('aria-pressed', String(pulled));
    pullBtn.textContent = pulled ? '놓기' : '양쪽에서 잡아당기기';
    miCap.innerHTML = pulled
      ? '<p>새 가죽은 물결처럼 주름진 실이 펴지면서 늘어나요. 헌 가죽은 실이 이미 끊기고 굳어 있어서 거의 늘어나지 못하고, 힘이 몰린 곳부터 갈라져요.</p>'
      : '<p>가죽을 아주 크게 보면, 콜라겐이라는 가는 실이 다발을 이루어 얽혀 있어요. 단추를 눌러 두 가죽을 양쪽에서 잡아당겨 보세요.</p>';
    animMicro(pulled ? 1 : 0);
  });
  drawMicro(0);

})();

break; }
case "millstone": {

(function () {
  'use strict';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';
  function rnd(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

  /* ---------- 실험 1: 두 갈돌로 밀알 갈기 ----------
     p(0~1)만큼 갈았다고 보고 그려요. 사암은 갈수록 돌가루가 섞이고 윗면이 닳아 내려가요.
     막대 끝 값(6.4%, 0.2%)만 실험값이고, 가는 동안의 막대는 그 값까지 고르게 차오르게 그렸어요. */
  var STROKES = 40, RUN_MS = 9000, MAXP = 8;
  var P = {
    L: { cx: 170, tex: 'url(#sandTex)', edge: 'var(--sand-edge)', grit: 6.4, wear: 7, g: $('panelL'), bar: $('gL'), val: $('vL'), seed: 7 },
    R: { cx: 510, tex: 'url(#basTex)', edge: 'var(--basalt-edge)', grit: 0.2, wear: 0.4, g: $('panelR'), bar: $('gR'), val: $('vR'), seed: 11 }
  };
  var p = 0, playing = false, raf = 0, last = 0, fallList = [];
  var cap = $('simCap'), playBtn = $('play'), pRange = $('pRange'), pOut = $('pOut'), cntChip = $('cntChip'), cntT = $('cntT'), exT = $('exT'), fallG = $('fall');
  var CAPS = {
    start: '왼쪽은 바닷가 모래가 굳은 무른 사암 갈돌, 오른쪽은 구멍이 숭숭한 현무암 갈돌이에요. 같은 밀알을 똑같이 갈아 볼게요.',
    mid: '사암은 모래알을 붙잡는 힘이 약해서, 갈 때마다 모래알이 떨어져 가루에 섞이고 돌도 닳아 내려가요. 현무암은 알갱이가 꽉 맞물려 있어서 돌가루가 거의 떨어지지 않아요.',
    end: '다 갈았어요. 옛 방식대로 갈아 본 실험에서, 사암 갈판으로 간 곡식에는 돌가루 같은 다른 것이 평균 6.4% 섞였고 현무암 갈판은 0.2%였어요.'
  };
  var lastCap = '';
  function setCap(s) { if (s !== lastCap) { cap.innerHTML = '<p>' + s + '</p>'; lastCap = s; } }

  // 밀알 자리(패널마다 같은 배치)
  var KERNELS = (function () { var r = rnd(3), out = []; for (var i = 0; i < 26; i++) out.push({ x: -128 + r() * 230, y: -4 - r() * 5, a: -30 + r() * 60, o: r() }); return out; })();
  // 가루 더미 속 돌가루 자리
  var SPECKS = (function () { var r = rnd(5), out = []; for (var i = 0; i < 60; i++) out.push({ u: r(), v: r(), s: .7 + r() * .9 }); return out; })();

  function slabPath(cx, wearPx) {
    var t = 196 + wearPx, m = 210 + wearPx;
    return 'M' + (cx - 140) + ' ' + t + 'Q' + (cx - 10) + ' ' + m + ' ' + (cx + 120) + ' ' + t + 'L' + (cx + 120) + ' 244Q' + (cx - 10) + ' 251 ' + (cx - 140) + ' 244Z';
  }
  function slabTop(cx, x, wearPx) { // 아랫돌 윗면의 높이(가운데가 조금 오목한 곡선)
    var u = Math.max(0, Math.min(1, (x - (cx - 140)) / 260));
    return (196 + wearPx) * (1 - u) * (1 - u) + 2 * u * (1 - u) * (210 + wearPx) + u * u * (196 + wearPx); }
  function drawPanel(key) {
    var s = P[key], cx = s.cx, w = s.wear * p, out = '';
    // 아랫돌
    out += '<path d="' + slabPath(cx, w) + '" fill="' + s.tex + '" stroke="' + s.edge + '" stroke-width="1.6"/>';
    // 밀알: 간 만큼 사라져요
    KERNELS.forEach(function (k, i) {
      if (k.o < p) return;
      var x = cx + k.x, y = slabTop(cx, x, w) + k.y;
      out += '<ellipse cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" rx="6" ry="3.5" transform="rotate(' + k.a.toFixed(0) + ' ' + x.toFixed(1) + ' ' + y.toFixed(1) + ')" fill="var(--grain)" stroke="var(--grain-edge)" stroke-width=".7"/>';
    });
    // 가루 더미(아랫돌 앞쪽 바닥)
    var hw = 9 + 21 * p, hh = 3 + 30 * p, hx = cx + 140;
    if (p > 0.005) {
      out += '<path d="M' + (hx - hw).toFixed(1) + ' 249Q' + hx.toFixed(1) + ' ' + (249 - hh * 2).toFixed(1) + ' ' + (hx + hw).toFixed(1) + ' 249Z" fill="var(--flour)" stroke="var(--flour-edge)" stroke-width="1"/>';
      var n = Math.round(SPECKS.length * (s.grit / 6.4) * p);
      for (var i = 0; i < n; i++) {
        var sp = SPECKS[i], px = hx + (sp.u * 2 - 1) * hw * 0.8, top = 249 - hh * 2 * (1 - Math.pow((px - hx) / hw, 2)) * 0.5;
        var py = top + (249 - top) * (0.25 + sp.v * 0.65);
        out += '<circle cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="' + sp.s.toFixed(2) + '" fill="var(--grit)"/>';
      }
    }
    // 윗돌(손에 쥐고 앞뒤로 미는 돌)
    var phase = Math.sin(p * STROKES * Math.PI * 2), sx = cx - 22 + phase * 66, sy = slabTop(cx, sx, w) - 25;
    out += '<g transform="translate(' + sx.toFixed(1) + ' ' + sy.toFixed(1) + ') scale(1.3)"><path d="M-50 13C-52 -2 -40 -16 -16 -18C10 -20 40 -16 50 -2C56 8 50 15 36 16L-36 16C-46 16 -50 15 -50 13Z" fill="' + s.tex + '" stroke="' + s.edge + '" stroke-width="1.6"/></g>';
    s.g.innerHTML = out;
    // 막대
    var g = s.grit * p;
    s.bar.setAttribute('width', (200 * Math.min(1, g / MAXP)).toFixed(1));
    s.val.textContent = p >= 0.999 ? (s.grit.toFixed(1) + '%') : '';
  }
  function render() {
    drawPanel('L'); drawPanel('R');
    var strokes = Math.round(p * STROKES);
    cntChip.setAttribute('opacity', p > 0.001 ? 1 : 0);
    cntT.textContent = '민 횟수 ' + strokes + '번';
    pOut.value = strokes + '번';
    if (document.activeElement !== pRange) pRange.value = Math.round(p * 100);
    exT.setAttribute('opacity', p >= 0.999 ? 1 : 0);
    setCap(p < 0.001 ? CAPS.start : (p >= 0.999 ? CAPS.end : CAPS.mid));
    playBtn.textContent = playing ? '잠깐 멈추기 ❚❚' : (p >= 0.999 ? '다시 갈기 ↺' : (p > 0.001 ? '계속 ▶' : '앞뒤로 갈기 ▶'));
  }
  // 떨어지는 가루와 모래알(재생할 때만)
  function spawnFall() {
    ['L', 'R'].forEach(function (key) {
      var s = P[key];
      if (Math.random() < 0.5) addFall(s.cx + 120 + Math.random() * 6, 198 + s.wear * p, 'var(--flour)', 1.8 + Math.random() * 1.3);
      if (key === 'L' && Math.random() < 0.45) addFall(s.cx + 118 + Math.random() * 6, 200 + s.wear * p, 'var(--grit)', 1 + Math.random() * 0.8);
    });
  }
  function addFall(x, y, fill, r) {
    var c = document.createElementNS(NS, 'circle');
    c.setAttribute('r', r.toFixed(1)); c.setAttribute('fill', fill);
    fallG.appendChild(c); fallList.push({ el: c, x: x, y: y, vy: 20 + Math.random() * 30, vx: (Math.random() - 0.3) * 18 });
  }
  function stepFall(dt) {
    fallList = fallList.filter(function (d) {
      d.vy += 300 * dt; d.y += d.vy * dt; d.x += d.vx * dt;
      if (d.y > 248) { d.el.remove(); return false; }
      d.el.setAttribute('cx', d.x.toFixed(1)); d.el.setAttribute('cy', d.y.toFixed(1)); return true;
    });
  }
  function clearFall() { fallList.forEach(function (d) { d.el.remove(); }); fallList = []; }
  function tick(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    p = Math.min(1, p + dt * 1000 / RUN_MS);
    spawnFall(); stepFall(dt); render();
    if (p >= 1) { playing = false; clearFall(); render(); return; }
    if (playing) raf = requestAnimationFrame(tick);
  }
  function play() {
    if (p >= 0.999) p = 0;
    if (reduce) { p = 1; playing = false; render(); return; }
    playing = true; last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); render();
  }
  function stop() { playing = false; cancelAnimationFrame(raf); clearFall(); }
  playBtn.addEventListener('click', function () { if (playing) { stop(); render(); } else play(); });
  $('reset').addEventListener('click', function () { stop(); p = 0; render(); });
  pRange.addEventListener('input', function () { var v = +pRange.value / 100; stop(); p = v; render(); });
  render();

  /* ---------- 실험 2: 닳아 내려갈 때 단면 ---------- */
  var BUBBLES = (function () { var r = rnd(19), out = [], tries = 0;
    while (out.length < 24 && tries < 900) { tries++;
      var b = { x: 392 + r() * 236, y: 78 + r() * 170, r: 5 + r() * 9 };
      if (out.every(function (o) { return Math.hypot(o.x - b.x, o.y - b.y) > o.r + b.r + 5; })) out.push(b); }
    return out; })();
  var wL = $('wL'), wR = $('wR'), wLt = $('wLt'), wRt = $('wRt'), wRange = $('wRange'), wOut = $('wOut'), wearBtn = $('wearBtn'), wearCap = $('wearCap');
  var d = 0, wraf = 0;
  function drawWear() {
    var sy = 70 + d * 1.1; // 윗면 높이
    var a = '';
    a += '<rect x="30" y="' + sy.toFixed(1) + '" width="280" height="' + (250 - sy).toFixed(1) + '" fill="var(--sand)" stroke="var(--sand-edge)" stroke-width="1.6"/>';
    if (d > 1) {
      a += '<path d="M60 ' + (sy + 3).toFixed(1) + 'h60M150 ' + (sy + 3).toFixed(1) + 'h80M250 ' + (sy + 3).toFixed(1) + 'h40" stroke="#FFFFFF" stroke-opacity=".7" stroke-width="2" stroke-linecap="round"/>';
    }
    wL.innerHTML = a;
    var b = '', open = 0;
    b += '<rect x="370" y="' + sy.toFixed(1) + '" width="280" height="' + (250 - sy).toFixed(1) + '" fill="var(--basalt)" stroke="var(--basalt-edge)" stroke-width="1.6"/>';
    BUBBLES.forEach(function (q) {
      if (q.y + q.r <= sy) return;                 // 이미 닳아 없어진 구멍
      if (q.y - q.r >= sy) {                       // 아직 속에 숨어 있는 구멍
        b += '<circle cx="' + q.x.toFixed(1) + '" cy="' + q.y.toFixed(1) + '" r="' + q.r.toFixed(1) + '" fill="var(--hole)" opacity=".55"/>';
        return;
      }
      open++;                                      // 윗면에 걸려 열린 구멍
      var dy = sy - q.y, hx = Math.sqrt(Math.max(0, q.r * q.r - dy * dy));
      var x1 = q.x - hx, x2 = q.x + hx, large = dy < 0 ? 1 : 0;
      b += '<path d="M' + x1.toFixed(1) + ' ' + sy.toFixed(1) + 'A' + q.r.toFixed(1) + ' ' + q.r.toFixed(1) + ' 0 ' + large + ' 0 ' + x2.toFixed(1) + ' ' + sy.toFixed(1) + 'Z" fill="var(--air)"/>';
      b += '<path d="M' + x1.toFixed(1) + ' ' + sy.toFixed(1) + 'A' + q.r.toFixed(1) + ' ' + q.r.toFixed(1) + ' 0 ' + large + ' 0 ' + x2.toFixed(1) + ' ' + sy.toFixed(1) + '" fill="none" stroke="var(--acc)" stroke-width="2.2"/>';
      b += '<circle cx="' + x1.toFixed(1) + '" cy="' + sy.toFixed(1) + '" r="2.6" fill="var(--acc)"/><circle cx="' + x2.toFixed(1) + '" cy="' + sy.toFixed(1) + '" r="2.6" fill="var(--acc)"/>';
    });
    wR.innerHTML = b;
    wLt.textContent = d > 1 ? '닳을수록 판판하고 매끈해져요' : '윗면이 판판해요';
    wRt.textContent = '윗면에 열린 구멍 ' + open + '개';
    wOut.value = Math.round(d) + '%';
    if (document.activeElement !== wRange) wRange.value = Math.round(d);
    wearCap.innerHTML = d > 1
      ? '<p>윗면이 닳아 내려가면, 속에 숨어 있던 현무암의 구멍이 새로 열려요. 열린 구멍의 가장자리(점으로 표시한 곳)가 다시 낟알을 잘라 줘요. 구멍이 없는 돌은 닳을수록 판판하고 매끈해져서, 낟알이 미끄러지기 쉬워요.</p>'
      : '<p>돌을 세로로 잘라 본 그림이에요. 현무암 속에는 용암이 굳을 때 생긴 가스 구멍이 곳곳에 숨어 있어요. 단추를 눌러 두 돌의 윗면을 조금씩 닳게 해 보세요.</p>';
    wearBtn.textContent = d >= 99.5 ? '다시 보기 ↺' : '조금씩 닳게 하기 ▶';
  }
  function animWear() {
    cancelAnimationFrame(wraf);
    if (d >= 99.5) d = 0;
    if (reduce) { d = 100; drawWear(); return; }
    var from = d, t0 = performance.now(), dur = 5200 * (1 - from / 100);
    (function step(now) {
      var k = Math.min(1, (now - t0) / dur); d = from + (100 - from) * k; drawWear();
      if (k < 1) wraf = requestAnimationFrame(step);
    })(t0);
  }
  wearBtn.addEventListener('click', animWear);
  $('wearReset').addEventListener('click', function () { cancelAnimationFrame(wraf); d = 0; drawWear(); });
  wRange.addEventListener('input', function () { var v = +wRange.value; cancelAnimationFrame(wraf); d = v; drawWear(); });
  drawWear();
})();

break; }
case "murex": {

(function () {
  'use strict';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';
  function arr(c) { return typeof c === 'string' ? [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)] : c; }
  function mixA(a, b, t) {
    a = arr(a); b = arr(b); t = Math.max(0, Math.min(1, t));
    return [0, 1, 2].map(function (i) { return a[i] + (b[i] - a[i]) * t; });
  }
  function css(a) { return 'rgb(' + arr(a).map(function (v) { return Math.round(v); }).join(',') + ')'; }
  function rampA(stops, t) { // stops: [[t, '#hex'], ...] → [r, g, b]
    if (t <= stops[0][0]) return arr(stops[0][1]);
    for (var i = 1; i < stops.length; i++) {
      if (t <= stops[i][0]) { var a = stops[i - 1], b = stops[i]; return mixA(a[1], b[1], (t - a[0]) / (b[0] - a[0])); }
    }
    return arr(stops[stops.length - 1][1]);
  }
  function setCapOn(el) { var last = ''; return function (s) { if (s !== last) { el.innerHTML = '<p>' + s + '</p>'; last = s; } }; }

  /* ---------- 실험 1: 고둥 즙이 햇빛을 받아 색이 바뀌는 차례 ----------
     차례(하양 → 노랑 → 초록 → 파랑 → 보라)만 기록을 따랐고, 색의 정확한 값과 걸리는 시간은 단순하게 정했어요. */
  var STAGES = [
    { t: 0, c: '#F3EFE6', n: '하양' },
    { t: 0.22, c: '#E9D35A', n: '노랑' },
    { t: 0.46, c: '#8FB04E', n: '초록' },
    { t: 0.7, c: '#4E6FA6', n: '파랑' },
    { t: 1, c: '#5A1F4E', n: '보라' }
  ];
  var RUN_MS = 9000;
  var p = 0, playing = false, raf = 0, last = 0, clock = 0;
  var juice = $('juice'), gloss = $('gloss'), smellG = $('smellG'), beam = $('beam'), sunGlow = $('sunGlow'), sunRays = $('sunRays');
  var playBtn = $('play'), pRange = $('pRange'), pOut = $('pOut'), setCap = setCapOn($('simCap')), chipsG = $('chips');
  var CAPS = {
    start: '고둥의 분비샘에서 짜낸 즙을 질그릇 조각 위에 놓았어요. 처음엔 거의 하얗고 맑아요. 햇빛에 내놓아 볼까요?',
    s1: '햇빛과 공기를 만나자 하얀 즙이 노르스름해져요.',
    s2: '노란빛이 초록빛으로 바뀌어요. 색이 바뀌는 동안 마늘 같은 고약한 냄새가 나요.',
    s3: '초록빛에 푸른 기가 돌아요. 햇빛이 마지막 단계의 물질을 쪼개기 시작했어요.',
    s4: '점점 짙은 보라색이 돼요.',
    end: '짙은 보라색 염료가 생겼어요. 햇빛이 셀수록 더 빨리 바뀌어요. 이 보라색 염료는 물에 녹지 않아요. 그래서 옷감을 물들일 때는 아래 실험처럼 염색 독에서 한 번 더 손을 봤어요.'
  };
  // 아래쪽 색 차례 표
  var CH = '';
  STAGES.forEach(function (s, i) {
    var x = 150 + i * 95;
    CH += '<rect x="' + (x - 36) + '" y="246" width="72" height="18" rx="9" fill="' + s.c + '" stroke="var(--rule)" stroke-width="1.2"/>';
    CH += '<text class="chipT" x="' + x + '" y="288" text-anchor="middle">' + s.n + '</text>';
    if (i < STAGES.length - 1) CH += '<path d="M' + (x + 40) + ' 255h14" stroke="var(--ink3)" stroke-width="1.6" stroke-linecap="round"/>';
  });
  CH += '<path id="mark" d="M-7 0L7 0L0 9Z" fill="var(--acc)"/>';
  chipsG.innerHTML = CH;
  var mark = $('mark');
  var STOPS = STAGES.map(function (s) { return [s.t, s.c]; });

  function stageIndex(v) { var k = 0; STAGES.forEach(function (s, i) { if (v + 1e-6 >= s.t) k = i; }); return k; }
  function render() {
    juice.setAttribute('fill', css(rampA(STOPS, p)));
    gloss.setAttribute('opacity', (0.45 - 0.25 * p).toFixed(2));
    var sm = p < 0.22 ? 0 : Math.min(1, (p - 0.22) / 0.08) * (p >= 0.999 ? 0.55 : 1);
    smellG.setAttribute('opacity', sm.toFixed(2));
    smellG.setAttribute('transform', 'translate(0 ' + (playing ? (-3 * Math.sin(clock / 260)).toFixed(1) : 0) + ')');
    var lit = playing || p > 0.001;
    beam.setAttribute('opacity', lit ? 0.32 : 0);
    sunGlow.setAttribute('opacity', lit ? 0.45 : 0.22);
    sunRays.setAttribute('transform', playing ? 'rotate(' + ((clock / 60) % 360).toFixed(1) + ')' : '');
    var k = stageIndex(p);
    mark.setAttribute('transform', 'translate(' + (150 + k * 95) + ' 234)');
    var out = p < 0.001 ? '처음' : (p < 0.35 ? '조금 뒤' : (p < 0.75 ? '더 지나서' : (p < 0.999 ? '몇 분 가까이' : '몇 분 뒤')));
    pOut.value = out;
    if (document.activeElement !== pRange) pRange.value = Math.round(p * 100);
    setCap(p < 0.001 ? CAPS.start : (p >= 0.999 ? CAPS.end : (p < 0.22 ? CAPS.s1 : (p < 0.46 ? CAPS.s2 : (p < 0.75 ? CAPS.s3 : CAPS.s4)))));
    playBtn.textContent = playing ? '잠깐 멈추기 ❚❚' : (p >= 0.999 ? '다시 해 보기 ↺' : (p > 0.001 ? '계속 ▶' : '햇빛에 내놓기 ▶'));
  }
  function tick(now) {
    var dt = Math.min(50, now - last); last = now; clock += dt;
    p = Math.min(1, p + dt / RUN_MS);
    if (p >= 1) { playing = false; render(); return; }
    render();
    if (playing) raf = requestAnimationFrame(tick);
  }
  function play() {
    if (p >= 0.999) p = 0;
    if (reduce) { p = 1; playing = false; render(); return; }
    playing = true; last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); render();
  }
  function stop() { playing = false; cancelAnimationFrame(raf); }
  playBtn.addEventListener('click', function () { if (playing) { stop(); render(); } else play(); });
  $('reset').addEventListener('click', function () { stop(); p = 0; render(); });
  pRange.addEventListener('input', function () { var v = +pRange.value / 100; stop(); p = v; render(); });
  render();

  /* ---------- 실험 2: 염색 독에 양털 담그기 ----------
     뚜껑을 연 정도(s)를 '독에 햇빛을 비춘 정도'로 보고, s가 클수록 꺼낸 양털이 푸른빛 쪽으로 가요.
     색의 값은 원리를 보여 주려고 정한 것이에요. */
  var WOOL = '#F4EEDF', LEUCO = '#C9C25C';
  var DYE = [[0, '#7A2457'], [0.5, '#4A3D8F'], [1, '#2C5C9E']];
  var SLOTS = [470, 526, 582, 638];
  var REST = { x: 260, y: 24 }, DOWN = { x: 260, y: 124 };
  var s = 0, busy = false, rack = [], vraf = 0;
  var lid = $('lid'), vBeam = $('vBeam'), vShine = $('vShine'), vGlow = $('vGlow');
  var under = $('skeinUnder'), over = $('skeinOver'), rackG = $('rack');
  var dipBtn = $('dip'), sRange = $('sRange'), sOut = $('sOut'), setVCap = setCapOn($('vatCap'));
  function openLabel(v) { return v < 0.05 ? '뚜껑 닫음' : (v < 0.35 ? '조금 엶' : (v < 0.7 ? '반쯤 엶' : '활짝 엶')); }
  function rackLabel(v) { return v < 0.05 ? '닫음' : (v < 0.35 ? '조금' : (v < 0.7 ? '반쯤' : '활짝')); }
  function skein(x, y, sc, fill) {
    return '<g transform="translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') scale(' + sc.toFixed(3) + ')">' +
      '<path d="M-26 0H26" stroke="var(--ink3)" stroke-width="3.4" stroke-linecap="round"/>' +
      '<path d="M-14 3C-20 26 -18 52 0 64C18 52 20 26 14 3Z" fill="' + fill + '" stroke="var(--wool-edge)" stroke-width="1.4"/>' +
      '<path d="M-7 7C-10 26 -9 46 -2 58M0 6V60M7 7C10 26 9 46 2 58" stroke="rgba(0,0,0,.16)" stroke-width="1.3" fill="none"/></g>';
  }
  function drawLid(openFrac) { lid.setAttribute('transform', 'translate(' + (-200 * openFrac).toFixed(1) + ' 0)'); }
  function drawSun() {
    var d = 200 * s, left = Math.max(170, 364 - d);
    vBeam.setAttribute('points', '72,72 90,50 350,146 ' + left.toFixed(1) + ',146');
    vBeam.setAttribute('opacity', (0.38 * s).toFixed(2));
    vShine.setAttribute('cx', ((left + 350) / 2).toFixed(1));
    vShine.setAttribute('rx', Math.max(0, (350 - left) / 2).toFixed(1));
    vShine.setAttribute('opacity', (0.55 * s).toFixed(2));
    vGlow.setAttribute('opacity', (0.15 + 0.35 * s).toFixed(2));
  }
  function drawRack() {
    var out = '';
    rack.forEach(function (r, i) {
      out += skein(SLOTS[i], 44, 0.78, r.c);
      out += '<text class="gl" x="' + SLOTS[i] + '" y="118" text-anchor="middle">' + rackLabel(r.s) + '</text>';
    });
    rackG.innerHTML = out;
  }
  function finalCap(v) {
    var c;
    if (v < 0.05) c = '붉은 보라색이 됐어요. 공기 속 산소가 염료를 다시 물에 녹지 않는 보라색으로 되돌리면서, 이번에는 털실 속에 꼭 붙들렸어요. 이번에는 뚜껑을 열어 햇빛을 비춘 뒤 담가 보세요.';
    else if (v < 0.6) c = '푸른 기가 도는 보라색이 됐어요. 햇빛이 독 속 염료에 붙은 브로민을 조금 떼어 냈어요. 뚜껑을 더 열어 볼까요?';
    else c = '파란빛에 가까워졌어요. 햇빛이 브로민을 많이 떼어 내서, 청바지 색을 내는 인디고에 가까운 염료가 됐어요.';
    var lo = rack.some(function (r) { return r.s < 0.05; }), hi = rack.some(function (r) { return r.s >= 0.6; });
    if (lo && hi) c += ' 같은 고둥, 같은 독에서 붉은 보라와 파란빛이 모두 나왔어요.';
    return c;
  }
  var START_CAP = '줄무늬뿔고둥 염료를 녹여 둔 독이에요. 보라색 염료는 물에 녹지 않아서, 따뜻한 알칼리 물에서 며칠 동안 삭혀 물에 녹는 누런 연둣빛 모양으로 바꿔 두었어요. 먼저 뚜껑을 덮은 채로 양털을 담갔다 꺼내 보세요.';
  function idle() {
    under.innerHTML = '';
    over.innerHTML = skein(REST.x, REST.y, 1, WOOL);
    drawLid(s); drawSun(); drawRack();
    sOut.value = openLabel(s);
    dipBtn.disabled = false;
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function dip() {
    if (busy) return;
    busy = true; dipBtn.disabled = true;
    var sAt = s, fin = rampA(DYE, sAt), needOpen = Math.max(sAt, 0.62);
    if (rack.length >= SLOTS.length) { rack.shift(); drawRack(); }
    var slot = SLOTS[rack.length];
    setVCap('양털을 염료 물에 담갔어요. 털실 속까지 염료 물이 스며들어요.' + (sAt < 0.5 ? ' 양털을 넣고 뺄 때만 뚜껑을 잠깐 열어요.' : ''));
    if (reduce) {
      rack.push({ s: sAt, c: css(fin) }); busy = false; idle(); setVCap(finalCap(sAt)); return;
    }
    // 단계별 시간(ms): 뚜껑 열기 · 내리기 · 담가 두기 · 올리기(뚜껑 되돌리기) · 말리러 옮기며 색 바뀌기
    var T = [350, 700, 650, 700, 1700], T0 = performance.now();
    var edges = []; T.reduce(function (acc, d) { edges.push(acc + d); return acc + d; }, 0);
    (function step(now) {
      var t = now - T0, ph = 0; while (ph < edges.length && t > edges[ph]) ph++;
      var st = ph === 0 ? 0 : edges[ph - 1], k = ph < T.length ? ease(Math.min(1, (t - st) / T[ph])) : 1;
      var x = REST.x, y = REST.y, sc = 1, col = WOOL, lidF = sAt, inside = false;
      if (ph === 0) { lidF = lerp(sAt, needOpen, k); }
      else if (ph === 1) { lidF = needOpen; y = lerp(REST.y, DOWN.y, k); inside = k > 0.2; col = css(mixA(WOOL, LEUCO, Math.max(0, k - 0.5) * 2)); }
      else if (ph === 2) { lidF = needOpen; y = DOWN.y; inside = true; col = LEUCO; }
      else if (ph === 3) { lidF = lerp(needOpen, sAt, k); y = lerp(DOWN.y, REST.y, k); inside = k < 0.8; col = LEUCO; }
      else if (ph === 4) { x = lerp(REST.x, slot, k); y = lerp(REST.y, 44, k); sc = lerp(1, 0.78, k); col = css(mixA(LEUCO, fin, Math.min(1, k * 1.15))); }
      drawLid(lidF);
      var g = skein(x, y, sc, col);
      if (inside) { under.innerHTML = g; over.innerHTML = ''; } else { under.innerHTML = ''; over.innerHTML = g; }
      if (ph === 4 && k > 0.05) setVCap('꺼낸 양털은 처음엔 누런 연둣빛이에요. 공기를 만나면서 색이 바뀌어요.');
      if (ph < T.length) { vraf = requestAnimationFrame(step); return; }
      rack.push({ s: sAt, c: css(fin) }); busy = false; idle(); setVCap(finalCap(sAt));
    })(T0);
  }
  dipBtn.addEventListener('click', dip);
  sRange.addEventListener('input', function () {
    s = +sRange.value / 100; sOut.value = openLabel(s);
    if (!busy) drawLid(s);
    drawSun();
  });
  $('vReset').addEventListener('click', function () {
    cancelAnimationFrame(vraf); busy = false; rack = []; s = 0; sRange.value = 0; idle(); setVCap(START_CAP);
  });
  idle(); setVCap(START_CAP);
})();

break; }
case "flatbread": {

(function () {
  'use strict';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (id) { return document.getElementById(id); };
  function rnd(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
  function clamp(v) { return Math.max(0, Math.min(1, v)); }
  function arr(c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }
  function cssVar(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }
  function mixVar(a, b, t) {
    var A = arr(cssVar(a)), B = arr(cssVar(b));
    return 'rgb(' + [0, 1, 2].map(function (i) { return Math.round(A[i] + (B[i] - A[i]) * clamp(t)); }).join(',') + ')';
  }

  /* 시간 줄: 슬라이더 0~1(u)을 실제 시간(분)으로 바꿔요. 처음 30%가 0~10분, 나머지가 10분~8시간이에요. */
  var FAST = 0.3, MAXMIN = 480;
  function minutes(u) { return u <= FAST ? (u / FAST) * 10 : 10 * Math.pow(MAXMIN / 10, (u - FAST) / (1 - FAST)); }
  function uOf(m) { return m <= 10 ? FAST * m / 10 : FAST + (1 - FAST) * Math.log(m / 10) / Math.log(MAXMIN / 10); }
  function fmt(m) {
    if (m < 0.5) return '0분';
    if (m < 59.5) return Math.round(m) + '분';
    var h = Math.floor(m / 60), r = Math.round((m - h * 60) / 30) * 30;
    if (r === 60) { h++; r = 0; }
    return h + '시간' + (r ? ' 30분' : '');
  }
  var X0 = 60, X1 = 620;
  (function () {
    var out = '';
    [[0, '0'], [5, '5분'], [60, '1시간'], [240, '4시간'], [480, '8시간']].forEach(function (t) {
      var x = X0 + (X1 - X0) * uOf(t[0]);
      out += '<line x1="' + x.toFixed(1) + '" y1="283" x2="' + x.toFixed(1) + '" y2="297" stroke="var(--ink3)" stroke-width="1.6"/>';
      out += '<text class="tk" x="' + x.toFixed(1) + '" y="316" text-anchor="middle">' + t[1] + '</text>';
    });
    var x5 = X0 + (X1 - X0) * uOf(5);
    out += '<text class="ev" x="' + x5.toFixed(1) + '" y="276" text-anchor="middle" style="fill:var(--ok)">납작빵</text>';
    var x6 = X0 + (X1 - X0) * uOf(360);
    out += '<text class="ev" x="' + x6.toFixed(1) + '" y="276" text-anchor="middle" style="fill:var(--acc)">부푼 반죽</text>';
    $('ticks').innerHTML = out;
    // 달군 돌
    var r = rnd(29), st = '';
    for (var row = 0; row < 3; row++) {
      for (var i = 0; i < 9; i++) {
        var cx = 392 + i * 30 + (row % 2) * 14 + (r() - 0.5) * 6, cy = 222 + row * 10 + (r() - 0.5) * 3;
        st += '<ellipse cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" rx="' + (12 + r() * 3).toFixed(1) + '" ry="' + (6 + r() * 1.6).toFixed(1) + '" fill="var(--stone)" stroke="var(--stone-edge)" stroke-width="1.2"/>';
      }
    }
    $('stones').innerHTML = st;
  })();

  // 반죽 속 기공, 돋보기 속 미생물·기체 방울 자리(정해 둔 자리)
  var PORES = (function () { var r = rnd(7), o = []; for (var i = 0; i < 26; i++) o.push({ a: r(), b: r(), s: 1.6 + r() * 2.4 }); return o; })();
  var RODS = (function () { var r = rnd(11), o = []; for (var i = 0; i < 26; i++) o.push({ x: 36 + r() * 76, y: 80 + r() * 76, a: r() * 180 }); return o; })();
  var YEAST = [{ x: 58, y: 104 }, { x: 92, y: 126 }, { x: 66, y: 142 }];
  var LBUB = (function () { var r = rnd(13), o = []; for (var i = 0; i < 16; i++) o.push({ x: 40 + r() * 70, y: 86 + r() * 66, s: 3 + r() * 5 }); return o; })();
  var SPOTS = (function () { var r = rnd(17), o = []; for (var i = 0; i < 16; i++) o.push({ x: 446 + r() * 128, y: 202 + r() * 12, s: 2 + r() * 4, k: r() }); return o; })();

  var u = 0, playing = false, raf = 0, last = 0, clock = 0, RUN_MS = 14000;
  var cap = $('simCap'), playBtn = $('play'), pRange = $('pRange'), pOut = $('pOut'), lastCap = '';
  function setCap(s) { if (s !== lastCap) { cap.innerHTML = '<p>' + s + '</p>'; lastCap = s; } }
  var CAPS = {
    start: '왼쪽은 어제 남겨 둔 시큼한 반죽(누룩)을 섞은 반죽, 오른쪽은 가루와 물만 뭉친 반죽이에요. 오른쪽 반죽은 얇게 펴서 달군 돌 위에 바로 올렸어요. 시간을 흐르게 해 볼까요?',
    baking: '오른쪽 반죽은 몇 분 만에 물기가 날아가고 노릇한 점이 생겨요. 왼쪽 반죽은 아직 그대로예요.',
    early: '오른쪽은 벌써 다 구웠어요. 왼쪽 반죽 속에서는 이제 막 미생물이 일을 시작했어요.',
    mid: '왼쪽 반죽 속 효모가 당을 먹고 이산화탄소를 내뿜어요. 작은 기체 방울이 생기며 조금씩 부풀어요. 유산균이 만든 산 때문에 시큼한 냄새도 나요.',
    late: '몇 시간이 지나자 왼쪽 반죽이 눈에 띄게 부풀었어요.',
    end: '밤새 기다려서야 왼쪽 반죽이 두 배쯤 부풀었어요. 출애굽기 12:39은 백성이 지체할 수 없어서, 부풀지 않은 반죽으로 무교병을 구웠다고 해요.'
  };
  function render() {
    var m = minutes(u);
    // 왼쪽: 부푸는 정도
    var s = clamp((m - 20) / 400), V = 1 + (3 * s * s - 2 * s * s * s);
    var RY0 = 20, rx = 86 + 18 * (V - 1), ry = RY0 * (1 + 1.4 * (V - 1)), cy = 196;
    var d = 'M' + (200 - rx).toFixed(1) + ' ' + cy + 'A' + rx.toFixed(1) + ' ' + ry.toFixed(1) + ' 0 0 1 ' + (200 + rx).toFixed(1) + ' ' + cy + 'Z';
    var g = '<path d="' + d + '" fill="var(--dough)" stroke="var(--dough-edge)" stroke-width="1.8"/>';
    var np = Math.round(PORES.length * s);
    for (var i = 0; i < np; i++) {
      var q = PORES[i], fx = (2 * q.a - 1) * 0.82, h = Math.sqrt(1 - fx * fx);
      var px = 200 + fx * rx, py = cy - 4 - (0.12 + 0.7 * q.b) * (ry - 6) * h;
      g += '<circle cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="' + (q.s * (0.6 + 0.4 * s)).toFixed(1) + '" fill="var(--bubble)" stroke="var(--dough-edge)" stroke-width=".8" opacity=".85"/>';
    }
    if (s > 0.04) {
      var y0 = cy - RY0;
      g += '<line x1="146" y1="' + y0 + '" x2="306" y2="' + y0 + '" stroke="var(--ink3)" stroke-width="1.4" stroke-dasharray="5 4" opacity="' + clamp((s - 0.04) / 0.1).toFixed(2) + '"/>';
      g += '<text class="gl" x="312" y="' + (y0 + 4) + '" opacity="' + clamp((s - 0.04) / 0.1).toFixed(2) + '">처음 높이</text>';
    }
    $('dough').innerHTML = g;
    $('sourG').setAttribute('opacity', clamp((s - 0.15) / 0.25).toFixed(2));
    // 돋보기
    var L = '';
    RODS.forEach(function (r0) { L += '<rect x="' + (r0.x - 5).toFixed(1) + '" y="' + (r0.y - 1.6).toFixed(1) + '" width="10" height="3.2" rx="1.6" fill="var(--lab)" transform="rotate(' + r0.a.toFixed(0) + ' ' + r0.x.toFixed(1) + ' ' + r0.y.toFixed(1) + ')"/>'; });
    YEAST.forEach(function (y0, k) {
      L += '<ellipse cx="' + y0.x + '" cy="' + y0.y + '" rx="7.5" ry="6" fill="var(--yeast)" stroke="var(--spot)" stroke-width=".8"/>';
      if (s > 0.1 + k * 0.15) L += '<circle cx="' + (y0.x + 8) + '" cy="' + (y0.y - 4) + '" r="' + (2 + 2 * clamp(s * 2)).toFixed(1) + '" fill="var(--yeast)" stroke="var(--spot)" stroke-width=".8"/>';
    });
    var nb = Math.round(LBUB.length * s);
    for (var j = 0; j < nb; j++) { var b = LBUB[j], wob = playing ? Math.sin(clock / 300 + j) * 1.2 : 0; L += '<circle cx="' + b.x.toFixed(1) + '" cy="' + (b.y + wob).toFixed(1) + '" r="' + b.s.toFixed(1) + '" fill="var(--bubble)" stroke="var(--ink3)" stroke-width="1"/>'; }
    $('lens').innerHTML = L;
    // 오른쪽: 굽는 정도
    var k2 = clamp(m / 5);
    var f = '<ellipse cx="510" cy="208" rx="82" ry="13" fill="' + mixVar('--dough-raw', '--baked', k2) + '" stroke="var(--dough-edge)" stroke-width="1.6"/>';
    SPOTS.forEach(function (sp) { if (k2 > sp.k * 0.8) f += '<ellipse cx="' + sp.x.toFixed(1) + '" cy="' + sp.y.toFixed(1) + '" rx="' + sp.s.toFixed(1) + '" ry="' + (sp.s * 0.55).toFixed(1) + '" fill="var(--spot)" opacity="' + (0.25 + 0.5 * clamp((k2 - sp.k * 0.8) / 0.3)).toFixed(2) + '"/>'; });
    $('flat').innerHTML = f;
    var sa = k2 > 0.02 && k2 < 1 ? Math.sin(Math.PI * k2) : 0, st = '';
    if (sa > 0) {
      [470, 510, 550].forEach(function (x, i) {
        var off = playing ? ((clock / 40 + i * 13) % 20) : 6;
        st += '<path d="M' + x + ' ' + (190 - off).toFixed(1) + 'c-6-8 6-13 0-21s6-13 0-21" fill="none" stroke="var(--steam)" stroke-width="2.4" stroke-linecap="round" opacity="' + (0.8 * sa).toFixed(2) + '"/>';
      });
    }
    $('steam').innerHTML = st;
    $('doneChip').setAttribute('opacity', k2 >= 1 ? 1 : 0);
    // 시계, 시간 줄
    $('clockT').textContent = fmt(m);
    pOut.value = fmt(m);
    $('tMark').setAttribute('cx', (X0 + (X1 - X0) * u).toFixed(1));
    if (document.activeElement !== pRange) pRange.value = Math.round(u * 100);
    setCap(u < 0.001 ? CAPS.start : (u >= 0.999 ? CAPS.end : (m < 5 ? CAPS.baking : (m < 60 ? CAPS.early : (m < 240 ? CAPS.mid : CAPS.late)))));
    playBtn.textContent = playing ? '잠깐 멈추기 ❚❚' : (u >= 0.999 ? '다시 해 보기 ↺' : (u > 0.001 ? '계속 ▶' : '시간 흐르게 하기 ▶'));
  }
  function tick(now) {
    var dt = Math.min(50, now - last); last = now; clock += dt;
    u = Math.min(1, u + dt / RUN_MS);
    if (u >= 1) { playing = false; render(); return; }
    render();
    if (playing) raf = requestAnimationFrame(tick);
  }
  function play() {
    if (u >= 0.999) u = 0;
    if (reduce) { u = 1; playing = false; render(); return; }
    playing = true; last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); render();
  }
  function stop() { playing = false; cancelAnimationFrame(raf); }
  playBtn.addEventListener('click', function () { if (playing) { stop(); render(); } else play(); });
  $('reset').addEventListener('click', function () { stop(); u = 0; render(); });
  pRange.addEventListener('input', function () { var v = +pRange.value / 100; stop(); u = v; render(); });
  if (window.matchMedia) {
    var mq = matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', render);
  }
  render();
})();

break; }
case "boat": {

(function () {
  var caps = {
    1: '1. 판자 두 장의 가장자리에 네모난 홈을 파요.',
    2: '2. 아래 판자 홈에 납작한 참나무 촉을 꽂아요. 그다음 위 판자를 내려서 그 촉에 끼워요.',
    3: '3. 옆에서 나무못을 박아 촉이 빠지지 않게 해요. 이음새에는 송진을 발라요. 배가 물에 닿으면 나무가 불어서 틈이 꽉 닫혀요.'
  };
  var cur = 1;
  function setStep(n) {
    cur = n;
    document.getElementById('up').setAttribute('transform', n === 3 ? 'translate(0,28)' : 'translate(0,0)');
    document.getElementById('ten').style.opacity = n === 1 ? 0 : (n === 3 ? 0.55 : 1);
    ['pegs', 'tar', 'water'].forEach(function (id) { document.getElementById(id).style.opacity = n === 3 ? 1 : 0; });
    document.getElementById('figCap').textContent = caps[n];
    document.querySelectorAll('.steps button[data-s]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(+b.getAttribute('data-s') === n));
    });
  }
  document.querySelectorAll('.steps button[data-s]').forEach(function (b) {
    b.addEventListener('click', function () { setStep(+b.getAttribute('data-s')); });
  });
  document.getElementById('next').addEventListener('click', function () { setStep(cur % 3 + 1); });
})();

break; }
case "fleece": {

(function () {
  'use strict';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (id) { return document.getElementById(id); };
  function rnd(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
  function clamp(v) { return Math.max(0, Math.min(1, v)); }
  function smooth(v) { v = clamp(v); return v * v * (3 - 2 * v); }

  // 별, 구름, 양털 모양(정해 둔 자리)
  (function () {
    var r = rnd(5), s = '';
    for (var i = 0; i < 46; i++) {
      var x = 30 + r() * 620, y = 24 + r() * 140;
      if (x < 140 && y < 62) continue;
      s += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (0.7 + r() * 1.3).toFixed(1) + '" fill="var(--star)" data-tw="' + r().toFixed(2) + '"/>';
    }
    $('stars').innerHTML = s;
    var c = '';
    [[150, 92, 1], [360, 70, 1.25], [560, 100, 1.05], [250, 128, .8], [470, 132, .9]].forEach(function (k) {
      var x = k[0], y = k[1], m = k[2];
      c += '<g class="cl" data-x="' + x + '"><ellipse cx="' + x + '" cy="' + y + '" rx="' + (62 * m) + '" ry="' + (16 * m) + '" fill="var(--cloud)" stroke="var(--cloud-edge)" stroke-width="1"/>' +
        '<ellipse cx="' + (x - 22 * m) + '" cy="' + (y - 10 * m) + '" rx="' + (28 * m) + '" ry="' + (16 * m) + '" fill="var(--cloud)"/>' +
        '<ellipse cx="' + (x + 16 * m) + '" cy="' + (y - 14 * m) + '" rx="' + (30 * m) + '" ry="' + (19 * m) + '" fill="var(--cloud)"/></g>';
    });
    $('clouds').innerHTML = c;
  })();
  function woolPath(cx, by, w, h, seed) {
    var r = rnd(seed), out = '', n = 9;
    for (var i = 0; i < n; i++) {
      var f = i / (n - 1), x = cx - w / 2 + 8 + f * (w - 16), hh = h * (0.55 + 0.45 * Math.sin(Math.PI * f));
      out += '<ellipse cx="' + (x + (r() - 0.5) * 4).toFixed(1) + '" cy="' + (by - hh * 0.5).toFixed(1) + '" rx="' + (10 + r() * 5).toFixed(1) + '" ry="' + (hh * 0.55).toFixed(1) + '" fill="var(--wool)" stroke="var(--wool-edge)" stroke-width="1.2"/>';
    }
    for (var j = 0; j < 7; j++) {
      var x2 = cx - w / 2 + 14 + r() * (w - 28), y2 = by - h * (0.35 + r() * 0.45);
      out += '<path d="M' + (x2 - 4).toFixed(1) + ' ' + y2.toFixed(1) + 'q4 -5 8 0" fill="none" stroke="var(--wool-edge)" stroke-width="1.1" stroke-linecap="round"/>';
    }
    return out;
  }
  $('woolTop').innerHTML = woolPath(340, 206, 104, 30, 21);
  $('woolUnder').innerHTML = woolPath(340, 276, 98, 26, 23);
  function dropSpots(cx, by, w, h, seed, n) {
    var r = rnd(seed), o = [];
    for (var i = 0; i < n; i++) {
      var f = r(), x = cx - w / 2 + 10 + f * (w - 20), top = by - h * (0.55 + 0.45 * Math.sin(Math.PI * f));
      o.push({ x: x, y: top + 3 + r() * h * 0.45, s: 2.2 + r() * 1.8 });
    }
    return o;
  }
  var DT = dropSpots(340, 206, 104, 30, 31, 22), DU = dropSpots(340, 276, 98, 26, 37, 22);

  var sky = 'clear', wind = 'calm';
  var MAXT = { clear_calm: 1, clear_windy: 0.22, cloud_calm: 0.2, cloud_windy: 0 };
  var MAXU = { clear_calm: 0.29, clear_windy: 0.07, cloud_calm: 0.06, cloud_windy: 0 };
  var u = 0, playing = false, raf = 0, last = 0, clock = 0, RUN_MS = 10000;
  var cap = $('simCap'), playBtn = $('play'), pRange = $('pRange'), pOut = $('pOut'), lastCap = '';
  function setCap(s) { if (s !== lastCap) { cap.innerHTML = '<p>' + s + '</p>'; lastCap = s; } }
  function timeLabel(v) {
    var h = 19 + Math.round(v * 11); if (h >= 24) h -= 24;
    if (h >= 19 && h <= 20) return '저녁 ' + (h - 12) + '시';
    if (h >= 21 && h <= 23) return '밤 ' + (h - 12) + '시';
    if (h === 0) return '밤 12시';
    if (h <= 5) return '새벽 ' + h + '시';
    return '아침 ' + h + '시';
  }
  function key() { return sky + '_' + wind; }
  function caption(f) {
    var k = key();
    if (u < 0.001) return '웰스처럼 판자 위와 아래에 무게가 같은 양털을 하나씩 두었어요(각각 10그레인, 약 0.65g). 하늘과 바람을 고른 뒤 밤을 흐르게 해 보세요.';
    if (u >= 0.999) {
      if (k === 'clear_calm') return '아침에 달아 보니 판자 위 양털은 14그레인, 판자 아래 양털은 4그레인 늘었어요. 웰스가 맑고 잔잔한 어느 밤에 실제로 잰 값이에요.';
      if (k === 'cloud_windy') return '아침에 보니 양털이 거의 그대로예요. 웰스는 구름이 끼고 바람도 부는 밤에는 이슬을 한 번도 보지 못했다고 적었어요.';
      return '아침에 보니 이슬이 조금만 맺혔어요. 웰스는 ' + (k === 'clear_windy' ? '바람 부는 밤에는 하늘이 맑아도' : '구름 낀 밤에는 바람이 없어도') + ' 이슬이 조금만 맺힌다고 적었어요.';
    }
    if (k === 'clear_calm') return f < 0.05 ? '맑은 밤, 판자 위 양털은 하늘로 열을 내보내며 점점 차가워져요. 판자 아래 양털은 판자가 하늘을 가려 덜 식어요.' : (f < 0.45 ? '차가워진 판자 위 양털 겉에, 공기 속 수증기가 물방울로 맺히기 시작해요. 판자 아래 양털에는 조금만 맺혀요.' : '밤이 깊어 갈수록 판자 위 양털에 이슬방울이 점점 늘어나요. 판자 아래 양털에는 여전히 조금만 맺혀요.');
    if (k === 'cloud_calm') return '구름이 이불처럼 열을 되돌려 보내요. 양털이 잘 식지 않아서 이슬이 조금밖에 맺히지 않아요.';
    if (k === 'clear_windy') return '바람이 불면 따뜻한 공기가 계속 섞여 들어와, 식어 가던 양털 겉이 다시 데워져요. 이슬이 조금밖에 맺히지 않아요.';
    return '구름이 열을 되돌려 보내고, 바람도 겉을 다시 데워요. 양털이 거의 식지 않아요.';
  }
  function render() {
    var k = key(), f = smooth((u - 0.1) / 0.85), dawnK = smooth((u - 0.72) / 0.28);
    // 하늘
    $('dawn').setAttribute('opacity', dawnK.toFixed(2));
    var starsOn = sky === 'clear' ? 1 - 0.85 * dawnK : 0;
    var st = $('stars').children;
    for (var i = 0; i < st.length; i++) {
      var tw = +st[i].getAttribute('data-tw'), a = starsOn * (playing ? 0.55 + 0.45 * Math.sin(clock / 400 + tw * 9) : 0.85);
      st[i].setAttribute('opacity', a.toFixed(2));
    }
    var cl = $('clouds'); cl.setAttribute('opacity', sky === 'cloud' ? '1' : '0');
    var drift = (clock / 90) % 700;
    Array.prototype.forEach.call(cl.children, function (g, j) {
      var dx = playing || sky === 'cloud' ? ((drift * (0.5 + j * 0.15)) % 120) - 60 : 0;
      g.setAttribute('transform', 'translate(' + dx.toFixed(1) + ' 0)');
    });
    // 열이 빠져나가는 모습
    var h = '', on = u > 0.02 && u < 0.999, ph = playing ? (clock / 30) % 24 : 6;
    if (on) {
      [300, 340, 380].forEach(function (x, j) {
        var top = sky === 'clear' ? 40 : 150;
        h += '<path d="M' + x + ' 186 C' + (x - 8) + ' 160 ' + (x + 8) + ' 140 ' + x + ' ' + (top + 40) + ' S' + (x - 6) + ' ' + (top + 10) + ' ' + x + ' ' + top + '" fill="none" stroke="var(--heat)" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="6 6" stroke-dashoffset="' + (-ph - j * 4).toFixed(1) + '" opacity=".85"/>';
        if (sky === 'cloud') h += '<path d="M' + (x + 10) + ' 152 C' + (x + 18) + ' 164 ' + (x + 4) + ' 172 ' + (x + 12) + ' 184" fill="none" stroke="var(--heat)" stroke-width="2" stroke-linecap="round" stroke-dasharray="5 6" stroke-dashoffset="' + (ph + j * 4).toFixed(1) + '" opacity=".7"/>';
      });
      [318, 362].forEach(function (x, j) {
        h += '<path d="M' + x + ' 252 C' + (x - 5) + ' 242 ' + (x + 5) + ' 232 ' + x + ' 222" fill="none" stroke="var(--heat)" stroke-width="2" stroke-linecap="round" stroke-dasharray="5 5" stroke-dashoffset="' + (-ph - j * 3).toFixed(1) + '" opacity=".7"/>';
      });
    }
    $('heat').innerHTML = h;
    // 바람
    var wd = $('wind'), wv = '';
    wd.setAttribute('opacity', wind === 'windy' && u < 0.999 ? '1' : '0');
    if (wind === 'windy') {
      [150, 176, 238, 262].forEach(function (y, j) {
        var x0 = 40 + ((clock / 5 + j * 170) % 600);
        wv += '<path d="M' + x0.toFixed(1) + ' ' + y + 'h60" stroke="var(--wind)" stroke-width="2" stroke-linecap="round" opacity=".55"/><path d="M' + (x0 + 70).toFixed(1) + ' ' + y + 'q10 -6 18 0" fill="none" stroke="var(--wind)" stroke-width="2" stroke-linecap="round" opacity=".45"/>';
      });
    }
    wd.innerHTML = wv;
    // 이슬방울
    var nt = Math.round(DT.length * MAXT[k] * f), nu = Math.round(DU.length * MAXU[k] * f), d = '';
    for (var a = 0; a < nt; a++) d += '<circle cx="' + DT[a].x.toFixed(1) + '" cy="' + DT[a].y.toFixed(1) + '" r="' + DT[a].s.toFixed(1) + '" fill="var(--drop)" stroke="var(--drop-edge)" stroke-width="1"/>';
    for (var b = 0; b < nu; b++) d += '<circle cx="' + DU[b].x.toFixed(1) + '" cy="' + DU[b].y.toFixed(1) + '" r="' + DU[b].s.toFixed(1) + '" fill="var(--drop)" stroke="var(--drop-edge)" stroke-width="1"/>';
    $('drops').innerHTML = d;
    // 이름표 아래 글
    $('topSub').textContent = sky === 'clear' ? '하늘이 보여요' : '구름이 하늘을 덮었어요';
    // 아침 결과
    var done = u >= 0.999;
    $('resTop').setAttribute('opacity', done ? 1 : 0);
    $('resUnder').setAttribute('opacity', done ? 1 : 0);
    if (done) {
      if (k === 'clear_calm') { $('resTopT').textContent = '10 → 24그레인(+14)'; $('resUnderT').textContent = '10 → 14그레인(+4)'; }
      else if (k === 'cloud_windy') { $('resTopT').textContent = '거의 그대로'; $('resUnderT').textContent = '거의 그대로'; }
      else { $('resTopT').textContent = '조금 늘었어요'; $('resUnderT').textContent = '아주 조금'; }
    }
    $('skyNote').textContent = (sky === 'clear' ? '맑은 하늘' : '구름 낀 하늘') + ' · ' + (wind === 'calm' ? '바람 없음' : '바람 붊');
    var tl = timeLabel(u);
    $('clockT').textContent = tl; pOut.value = tl;
    if (document.activeElement !== pRange) pRange.value = Math.round(u * 100);
    setCap(caption(f));
    playBtn.textContent = playing ? '잠깐 멈추기 ❚❚' : (u >= 0.999 ? '다시 해 보기 ↺' : (u > 0.001 ? '계속 ▶' : '밤을 흐르게 하기 ▶'));
  }
  function tick(now) {
    var dt = Math.min(50, now - last); last = now; clock += dt;
    u = Math.min(1, u + dt / RUN_MS);
    if (u >= 1) { playing = false; render(); return; }
    render();
    if (playing) raf = requestAnimationFrame(tick);
  }
  function play() {
    if (u >= 0.999) u = 0;
    if (reduce) { u = 1; playing = false; render(); return; }
    playing = true; last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); render();
  }
  function stop() { playing = false; cancelAnimationFrame(raf); }
  playBtn.addEventListener('click', function () { if (playing) { stop(); render(); } else play(); });
  $('reset').addEventListener('click', function () { stop(); u = 0; render(); });
  pRange.addEventListener('input', function () { stop(); u = +pRange.value / 100; render(); });
  Array.prototype.forEach.call(document.querySelectorAll('[data-sky]'), function (b) {
    b.addEventListener('click', function () {
      sky = b.getAttribute('data-sky');
      Array.prototype.forEach.call(document.querySelectorAll('[data-sky]'), function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
      render();
    });
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-wind]'), function (b) {
    b.addEventListener('click', function () {
      wind = b.getAttribute('data-wind');
      Array.prototype.forEach.call(document.querySelectorAll('[data-wind]'), function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
      render();
    });
  });
  render();
})();

break; }
case "silver": {

(function () {
  'use strict';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (id) { return document.getElementById(id); };
  function rnd(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
  function clamp(v) { return Math.max(0, Math.min(1, v)); }
  function smooth(v) { v = clamp(v); return v * v * (3 - 2 * v); }
  function mix(a, b, k) { return a + (b - a) * k; }
  function f1(v) { return v.toFixed(1); }

  // 접시의 오목한 곳: x 216~444, 테두리 높이 148, 가장 깊은 곳 187
  var CX = 330, X0 = 216, X1 = 444, RIM = 148, DEP = 156;
  function dishY(x) { var t = clamp((x - X0) / (X1 - X0)); return RIM + DEP * t * (1 - t); }

  // 숯, 재 접시의 결(정해 둔 자리)
  (function () {
    var r = rnd(11), s = '';
    for (var i = 0; i < 22; i++) {
      var w = 30 + r() * 34, h = 15 + r() * 12, x = 20 + r() * 620, y = 248 + r() * 58, a = ((r() - 0.5) * 24).toFixed(1);
      s += '<g transform="rotate(' + a + ' ' + f1(x + w / 2) + ' ' + f1(y + h / 2) + ')"><rect x="' + f1(x) + '" y="' + f1(y) + '" width="' + f1(w) + '" height="' + f1(h) + '" rx="5" fill="var(--coal)" stroke="var(--coal-edge)" stroke-width="1.4"/>' +
        '<path d="M' + f1(x + 6) + ' ' + f1(y + h * 0.55) + 'l' + f1(w * 0.3) + ' -3l' + f1(w * 0.28) + ' 4" fill="none" stroke="var(--ember)" stroke-width="1.6" stroke-linecap="round" opacity=".85"/></g>';
    }
    $('coals').innerHTML = s;
    var d = '', r2 = rnd(7), n = 0;
    while (n < 80) {
      var px = 196 + r2() * 270, py = 152 + r2() * 92;
      var half = 140 - (py - 148) * (28 / 98);
      if (Math.abs(px - CX) > half - 4 || py < dishY(px) + 4) continue;
      d += '<circle cx="' + f1(px) + '" cy="' + f1(py) + '" r="' + (0.8 + r2() * 1.1).toFixed(1) + '" fill="var(--ash-dot)"/>';
      n++;
    }
    $('dots').innerHTML = d;
  })();

  // 녹은 금속 모양
  function lensPath(W, h) {
    var xl = CX - W, xr = CX + W, y = dishY(xl), d = 'M' + f1(xl) + ' ' + f1(y);
    for (var i = 1; i <= 18; i++) { var x = xl + (xr - xl) * i / 18; d += 'L' + f1(x) + ' ' + f1(dishY(x)); }
    return d + 'Q' + CX + ' ' + f1(y - 2 * h) + ' ' + f1(xl) + ' ' + f1(y) + 'Z';
  }
  function topY(W, h, x) { var xl = CX - W, s = clamp((x - xl) / (2 * W)); return dishY(xl) - 4 * h * s * (1 - s); }
  function soakPath(depth) {
    var a = 222, b = 438, top = '', bot = '';
    for (var i = 0; i <= 20; i++) {
      var x = a + (b - a) * i / 20, t = (x - X0) / (X1 - X0), y = dishY(x);
      top += (i ? 'L' : 'M') + f1(x) + ' ' + f1(y);
      var xb = b - (b - a) * i / 20, tb = (xb - X0) / (X1 - X0);
      bot += 'L' + f1(xb) + ' ' + f1(dishY(xb) + depth * (0.35 + 0.65 * Math.sin(Math.PI * tb)));
    }
    return top + bot + 'Z';
  }
  function stainPath(W) {
    var a = CX - W - 16, b = CX + W + 16, top = '', bot = '';
    for (var i = 0; i <= 14; i++) {
      var x = a + (b - a) * i / 14; top += (i ? 'L' : 'M') + f1(x) + ' ' + f1(dishY(x) - 1);
      var xb = b - (b - a) * i / 14, k = Math.sin(Math.PI * i / 14);
      bot += 'L' + f1(xb) + ' ' + f1(dishY(xb) + 3 + 13 * k);
    }
    return top + bot + 'Z';
  }

  // 모형의 값: 은 1, 구리 0.35, 납은 구리의 16배(넉넉히) 또는 4배(모자라게)
  var CFG = { enough: { P: 5.6, end: 0.78, cuOut: 1, soak: 46 }, little: { P: 1.4, end: 0.46, cuOut: 0.25, soak: 18 } };
  var S = 1, C0 = 0.35, MELT = 0.08, SC = 140 / 6.95;
  var lead = 'enough';
  var u = 0, playing = false, raf = 0, last = 0, clock = 0, RUN_MS = 12000;
  var cap = $('simCap'), playBtn = $('play'), pRange = $('pRange'), pOut = $('pOut'), lastCap = '';
  function setCap(s) { if (s !== lastCap) { cap.innerHTML = '<p>' + s + '</p>'; lastCap = s; } }
  function poolW(V) { return 20 + 80 * Math.pow(Math.max(0, V - 1) / 5.95, 0.6); }

  function stage() {
    if (u < 0.001) return '준비';
    if (u < MELT) return '1 녹이기';
    if (lead === 'enough') {
      if (u < 0.78) return '2 바람 불기';
      if (u < 0.875) return '3 마지막 막';
      if (u < 0.93) return '4 번쩍!';
      return '다 됐어요';
    }
    return u < 0.46 ? '2 바람 불기' : '납이 다 탔어요';
  }
  function caption() {
    var en = lead === 'enough';
    if (u < 0.001) return en ? '구리가 섞인 은 조각에 납을 넉넉히 얹었어요. 납은 구리 무게의 16배쯤이에요. 풀무질을 해 보세요.' : '구리가 섞인 은 조각에 납을 조금만 얹었어요. 납은 구리 무게의 4배쯤이에요. 풀무질을 해 보세요.';
    if (u < MELT) return '숯불에 달군 재 접시 위에서 금속이 녹아요. 납은 327 °C에 녹지만, 은까지 녹이려면 960 °C가 넘게 달궈야 해요.';
    if (en) {
      if (u < 0.3) return '풀무 바람을 맞은 납이 산화납으로 바뀌어요. 기름방울 같은 산화납이 생겨 가장자리로 밀려가요.';
      if (u < 0.6) return '녹은 산화납이 구리를 함께 데리고, 구멍 많은 재 접시 속으로 스며들어요. 스며든 자리가 물들어요.';
      if (u < 0.78) return '납이 줄어들수록 녹은 금속도 작아져요. 은은 그대로 남아 가운데로 모여요.';
      if (u < 0.875) return '마지막 남은 얇은 막에 무지갯빛이 어른거려요.';
      if (u < 0.93) return '막이 사라지는 순간, 은이 번쩍 환하게 빛나요. 정련이 끝났다는 신호예요.';
      return '깨끗한 은 한 방울이 남았어요. 구리는 산화납과 함께 재 접시 속으로 빠져나갔어요.';
    }
    if (u < 0.3) return '풀무 바람을 맞은 납이 산화납으로 바뀌어요. 그런데 납이 적어서, 녹은 금속이 처음부터 작아요.';
    if (u < 0.46) return '납이 빠르게 줄어들어요. 구리는 아직 다 빠지지 않았어요.';
    if (u < 0.999) return '납이 먼저 다 타 버렸어요. 구리가 남은 금속은 납작하게 퍼져 접시에 달라붙고, 둘레가 거뭇하게 물들어요. 납이 없으니 구리를 데리고 나갈 산화납도 더 생기지 않아요.';
    return '은 속에 구리가 남았어요. 예레미야 6:29에도 ‘그 불에 납이 살라져서 단련하는 자의 일이 헛되게 되느니라’라는 말이 나와요.';
  }

  function render() {
    var c = CFG[lead], en = lead === 'enough';
    var meltK = smooth(u / MELT);
    var g = clamp((u - MELT) / (c.end - MELT));
    var P = c.P * (1 - g), Cu = C0 * (1 - c.cuOut * g), V = S + P + Cu;
    var W = poolW(V), h = 3 + 0.06 * W;
    var stickK = en ? 0 : smooth((u - 0.46) / 0.12);
    if (!en) { W = mix(W, 36, stickK); h = mix(h, 2.4, stickK); }
    var beadK = en ? smooth((u - 0.72) / 0.06) : 0;
    var rainK = en ? Math.min(smooth((u - 0.79) / 0.035), 1 - smooth((u - 0.86) / 0.02)) : 0;
    var flashK = en ? Math.min(smooth((u - 0.872) / 0.016), 1 - smooth((u - 0.892) / 0.04)) : 0;
    var silverOn = en && u >= 0.884;
    var blowing = u > 0.02 && u < 0.999;

    // 불빛
    var gl = 0.55 + (blowing ? 0.25 + (playing ? 0.08 * Math.sin(clock / 170) : 0) : 0);
    $('glow').setAttribute('opacity', gl.toFixed(2));
    // 풀무 바람
    var a = '';
    if (blowing) {
      var ph = playing ? (clock / 22) % 40 : 10;
      [-7, 0, 7].forEach(function (dy, j) {
        a += '<path d="M188 ' + (142 + dy) + 'C222 ' + (144 + dy) + ' 250 ' + (150 + dy * 0.6) + ' 286 ' + (156 + dy * 0.3) + '" fill="none" stroke="var(--air)" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="10 9" stroke-dashoffset="' + f1(-ph - j * 6) + '" opacity=".8"/>';
      });
    }
    $('air').innerHTML = a;
    // 스며든 산화납, 거뭇한 얼룩
    var depth = c.soak * g;
    $('soak').setAttribute('d', depth > 0.3 ? soakPath(depth) : '');
    $('stain').setAttribute('d', stickK > 0 ? stainPath(W) : '');
    $('stain').setAttribute('opacity', (0.92 * stickK).toFixed(2));
    $('soakLab').setAttribute('opacity', clamp(depth / 10).toFixed(2));
    // 처음 넣은 금속, 녹은 금속
    $('solids').setAttribute('opacity', (1 - meltK).toFixed(2));
    var poolOp = meltK * (1 - beadK);
    var lp = poolOp > 0.001 ? lensPath(W, h) : '';
    $('pool').setAttribute('d', lp); $('pool').setAttribute('opacity', (poolOp * (1 - stickK)).toFixed(2));
    $('poolDull').setAttribute('d', stickK > 0 ? lp : ''); $('poolDull').setAttribute('opacity', (poolOp * stickK).toFixed(2));
    // 산화납 방울
    var dr = '';
    var dropOn = meltK * (u < c.end ? 1 : 0) * (1 - beadK);
    if (dropOn > 0.02 && u > MELT) {
      for (var i = 0; i < 8; i++) {
        var p = (u * 26 + i / 8) % 1, side = i % 2 ? 1 : -1, x = CX + side * p * W * 0.9, y = topY(W, h, x);
        var op = dropOn * (p < 0.8 ? 1 : (1 - p) / 0.2);
        dr += '<ellipse cx="' + f1(x) + '" cy="' + f1(y - 0.5) + '" rx="' + f1(3.5 + 3 * (1 - p)) + '" ry="2.1" fill="var(--litharge)" stroke="var(--litharge-edge)" stroke-width=".8" opacity="' + op.toFixed(2) + '"/>';
      }
    }
    $('drops').innerHTML = dr;
    // 은 알갱이
    var rx = Math.max(20, W), ry = rx * mix(0.45, 0.72, clamp((40 - rx) / 23)), cy = dishY(CX) + 2 - ry;
    $('bead').setAttribute('opacity', beadK.toFixed(2));
    ['beadE', 'beadR'].forEach(function (id) { var e = $(id); e.setAttribute('rx', f1(rx)); e.setAttribute('ry', f1(ry)); e.setAttribute('cy', f1(cy)); });
    $('beadE').setAttribute('fill', silverOn ? 'url(#silverG)' : 'url(#meltG)');
    $('beadE').setAttribute('stroke', silverOn ? 'var(--silver-edge)' : '#B7542F');
    $('beadR').setAttribute('opacity', (0.85 * rainK).toFixed(2));
    var hh = $('beadH'); hh.setAttribute('cx', f1(CX - rx * 0.35)); hh.setAttribute('cy', f1(cy - ry * 0.45)); hh.setAttribute('rx', f1(rx * 0.32)); hh.setAttribute('ry', f1(ry * 0.22));
    hh.setAttribute('opacity', silverOn ? '.9' : '.45');
    if (rainK > 0) {
      var hue = (u * 2600 + (playing ? clock / 12 : 0)) % 360;
      for (var k = 0; k < 4; k++) $('rg' + k).setAttribute('stop-color', 'hsl(' + Math.round((hue + k * 80) % 360) + ',78%,68%)');
    }
    var fl = $('flash'); fl.setAttribute('cy', f1(cy)); fl.setAttribute('r', f1(36 + 50 * flashK)); fl.setAttribute('opacity', flashK.toFixed(2));
    // 녹은 금속 속
    var wS = S * SC, wC = Cu * SC * meltK + (1 - meltK) * C0 * SC, wP = P * SC * meltK + (1 - meltK) * c.P * SC;
    $('barS').setAttribute('width', f1(wS));
    $('barC').setAttribute('x', f1(496 + wS)); $('barC').setAttribute('width', f1(wC));
    $('barP').setAttribute('x', f1(496 + wS + wC)); $('barP').setAttribute('width', f1(wP));
    $('panNote').textContent = u >= 0.999 ? (en ? '은만 남았어요' : '구리가 남았어요') : (en ? '납: 구리의 16배쯤' : '납: 구리의 4배쯤');
    // 이름표
    var tag = u < 0.001 ? '은 조각과 납' : (en ? (silverOn ? '은 한 방울' : '녹은 금속') : (stickK > 0.5 ? '남은 금속' : '녹은 금속'));
    $('poolTag').textContent = tag;
    var tx, ty;
    if (u < MELT * 0.5) { tx = 352; ty = 162; }
    else if (beadK > 0.5) { tx = CX + rx * 0.75; ty = cy - ry * 0.35; }
    else { tx = CX + W * 0.55; ty = topY(W, h, tx) + 2; }
    $('poolLine').setAttribute('x2', f1(tx)); $('poolLine').setAttribute('y2', f1(ty));
    // 단계, 글
    var st = stage();
    $('clockT').textContent = st; pOut.value = st;
    if (document.activeElement !== pRange) pRange.value = Math.round(u * 100);
    setCap(caption());
    playBtn.textContent = playing ? '잠깐 멈추기 ❚❚' : (u >= 0.999 ? '다시 해 보기 ↺' : (u > 0.001 ? '계속 ▶' : '풀무질 하기 ▶'));
  }
  function tick(now) {
    var dt = Math.min(50, now - last); last = now; clock += dt;
    u = Math.min(1, u + dt / RUN_MS);
    if (u >= 1) { playing = false; render(); return; }
    render();
    if (playing) raf = requestAnimationFrame(tick);
  }
  function play() {
    if (u >= 0.999) u = 0;
    if (reduce) { u = 1; playing = false; render(); return; }
    playing = true; last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); render();
  }
  function stop() { playing = false; cancelAnimationFrame(raf); }
  playBtn.addEventListener('click', function () { if (playing) { stop(); render(); } else play(); });
  $('reset').addEventListener('click', function () { stop(); u = 0; render(); });
  pRange.addEventListener('input', function () { stop(); u = +pRange.value / 100; render(); });
  Array.prototype.forEach.call(document.querySelectorAll('[data-lead]'), function (b) {
    b.addEventListener('click', function () {
      lead = b.getAttribute('data-lead');
      Array.prototype.forEach.call(document.querySelectorAll('[data-lead]'), function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
      stop(); u = 0; render();
    });
  });
  render();
})();

break; }
case "incense": {

(function () {
  'use strict';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (id) { return document.getElementById(id); };
  function rnd(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
  function clamp(v) { return Math.max(0, Math.min(1, v)); }
  function smooth(v) { v = clamp(v); return v * v * (3 - 2 * v); }
  function f1(v) { return v.toFixed(1); }
  function hex(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function mixC(a, b, k) { var x = hex(a), y = hex(b); return 'rgb(' + [0, 1, 2].map(function (i) { return Math.round(x[i] + (y[i] - x[i]) * k); }).join(',') + ')'; }

  // 해살, 돗자리, 껍질 조각, 숯(정해 둔 모양)
  (function () {
    var s = '';
    for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4; s += '<path d="M' + f1(286 + Math.cos(a) * 21) + ' ' + f1(50 + Math.sin(a) * 21) + 'L' + f1(286 + Math.cos(a) * 28) + ' ' + f1(50 + Math.sin(a) * 28) + '"/>'; }
    $('rays').innerHTML = s;
    var m = '<rect x="40" y="288" width="168" height="16" rx="3" fill="var(--mat)" stroke="var(--mat-edge)" stroke-width="1.2"/>';
    for (var j = 0; j < 14; j++) m += '<path d="M' + (46 + j * 11.6) + ' 289v14" stroke="var(--mat-edge)" stroke-width="1" opacity=".55"/>';
    $('mat').innerHTML = m + '<path d="M41 296h166" stroke="var(--mat-edge)" stroke-width="1" opacity=".5"/>';
    var r = rnd(9), fl = '';
    for (var k = 0; k < 13; k++) {
      var y = 30 + k * 21 + r() * 8, left = 138 - (y - 16) * 0.06, x = left + 6 + r() * 60, w = 14 + r() * 16, h = 7 + r() * 6;
      if (y > 136 && y < 176 && x > 140 && x < 206) continue;
      fl += '<path d="M' + f1(x) + ' ' + f1(y) + 'q' + f1(w * 0.5) + ' ' + f1(-h * 0.6) + ' ' + f1(w) + ' ' + f1(-h * 0.1) + 'q' + f1(-w * 0.2) + ' ' + f1(h * 0.7) + ' ' + f1(-w) + ' ' + f1(h * 0.6) + 'z" fill="var(--bark2)" stroke="var(--bark-edge)" stroke-width="1" opacity=".9"/>';
    }
    $('flakes').innerHTML = fl;
    var c = '';
    [[502, 240, 20, 10], [522, 246, 24, 11], [546, 240, 18, 10], [512, 236, 16, 8], [536, 250, 16, 7]].forEach(function (q) {
      c += '<rect x="' + (q[0] - q[2] / 2) + '" y="' + (q[1] - q[3] / 2) + '" width="' + q[2] + '" height="' + q[3] + '" rx="3" fill="var(--coal)" stroke="var(--coal-edge)" stroke-width="1.2"/><path d="M' + (q[0] - q[2] / 2 + 3) + ' ' + q[1] + 'h' + (q[2] - 6) + '" stroke="var(--ember)" stroke-width="1.4" stroke-linecap="round" opacity=".9"/>';
    });
    $('coals').innerHTML = c;
  })();

  // 상처를 따라 맺히는 진 방울
  var A = { x: 152, y: 148 }, B = { x: 200, y: 166 };
  var DROPS = [[0.1, 4.2, 6], [0.27, 5.2, 14], [0.43, 4.6, 4], [0.6, 5.6, 18], [0.76, 4.4, 8], [0.92, 5, 12]];
  var FALL = [[0.27, 0.3, 92], [0.6, 0.36, 150]];
  var TEARS = [[514, -2], [526, 1], [540, -1], [520, 3], [534, 4]];

  var season = 'summer', wind = 'calm';
  var u = 0, playing = false, raf = 0, last = 0, clock = 0, RUN_MS = 14000;
  var cap = $('simCap'), playBtn = $('play'), pRange = $('pRange'), pOut = $('pOut'), lastCap = '';
  function setCap(s) { if (s !== lastCap) { cap.innerHTML = '<p>' + s + '</p>'; lastCap = s; } }

  function stage() {
    if (u < 0.001) return '준비';
    if (u < 0.1) return '1 상처 내기';
    if (u < 0.28) return '2 진이 배어요';
    if (u < 0.46) return '3 진이 굳어요';
    if (u < 0.54) return '4 모아서 먼 길';
    if (u < 0.66) return '5 숯불 위에';
    return '6 향기로운 연기';
  }
  function caption() {
    var su = season === 'summer', calm = wind === 'calm';
    if (u < 0.001) return su ? '아라비아 남쪽의 유향나무예요. 플리니우스는 가장 더운 한여름에, 껍질이 얇고 진이 가득한 곳에 상처를 낸다고 적었어요. 유향을 거두어 보세요.' : '이번에는 한겨울에 상처를 내 볼게요. 플리니우스는 겨울에 낸 상처에서 봄에 거두는 유향도 있다고 적었어요.';
    if (u < 0.1) return '칼로 껍질에 상처를 내요. 상처는 조금씩 넓히되, 껍질을 떼어 내지는 않아요.';
    if (u < 0.28) return '상처에서 젖처럼 하얀 진이 거품처럼 배어 나와요.';
    if (u < 0.46) return su ? '진은 공기와 만나 천천히 굳어 동글동글한 알갱이가 돼요. 한여름에 거둔 것은 하얗고 깨끗해요.' : '진은 공기와 만나 천천히 굳어 알갱이가 돼요. 겨울에 상처를 내어 봄에 거둔 것은 붉은빛이 돌아요.';
    if (u < 0.54) return '땅에 떨어진 것은 야자 잎 돗자리로 받아 함께 모아요. 모은 유향은 낙타에 실려 먼 길을 거쳐 왔어요.';
    if (u < 0.66) return '유향을 달군 숯불 위에 올려요. 플리니우스는 좋은 유향은 달군 숯 위에서 금방 불이 붙는다고 적었어요.';
    if (u < 0.82) return calm ? '유향이 녹으면서 하얀 연기가 피어올라요. 데워진 공기가 둘레보다 가벼워서 연기를 싣고 위로 올라가요.' : '유향이 녹으면서 하얀 연기가 피어올라요. 바람이 불어 연기가 옆으로 휘어요.';
    if (u < 0.999) return calm ? '바람이 없으니 연기는 처음엔 곧고 가늘게 오르다가, 위로 갈수록 소용돌이치며 퍼져요.' : '바람이 불면 곧게 오르던 연기 줄기도 더 빨리 흐트러져요.';
    return su ? '향기는 유향 속 쉽게 날아가는 기름이 데워져 퍼지는 거예요. 플리니우스는 한여름에 거둔 하얀 유향을 가장 좋은 것으로 꼽았어요.' : '향기는 유향 속 쉽게 날아가는 기름이 데워져 퍼지는 거예요. 플리니우스는 봄에 거둔 붉은빛 유향은 여름 것과 견줄 수 없다고 했어요.';
  }

  function smokeSvg(T, k, windy, front) {
    if (k < 0.01) return '';
    var sx = 530, sy = 228, lam = windy ? 34 : 82, out = '';
    function drift(h) { return windy ? 0.42 * h + 0.0006 * h * h : 0; }
    // 곧게 오르는 가는 줄기
    var d = '';
    for (var h = 0; h <= Math.min(lam, front); h += 4) {
      var x = sx + drift(h) + Math.sin(T / 700 + h / 26) * (0.6 + h * 0.015);
      d += (h ? 'L' : 'M') + f1(x) + ' ' + f1(sy - h);
    }
    out += '<path d="' + d + '" fill="none" stroke="var(--smoke)" stroke-width="' + f1(2 + 0.6 * k) + '" stroke-linecap="round" opacity="' + (0.8 * k).toFixed(2) + '"/>';
    // 위에서 소용돌이치며 퍼지는 연기
    var N = 64, life = 4600;
    for (var i = 0; i < N; i++) {
      var age = ((T + i * (life / N)) % life) / life, hh = lam + age * 196, turb = hh - lam;
      var y = sy - hh;
      if (y < 18 || hh > front) continue;
      var amp = Math.min(46, 0.3 * turb) * (windy ? 1.25 : 1), j = (i * 0.618) % 1;
      var x2 = sx + drift(hh) + amp * Math.sin(hh / 17 - T / 380 + j * 1.3) + (j - 0.5) * turb * 0.12;
      var rr = 2.6 + turb * 0.07 + j * 2;
      var op = k * 0.42 * Math.min(1, 0.45 + age * 10) * (1 - age);
      out += '<circle cx="' + f1(x2) + '" cy="' + f1(y) + '" r="' + f1(rr) + '" fill="var(--smoke)" opacity="' + op.toFixed(2) + '"/>';
    }
    return out;
  }

  function render() {
    var su = season === 'summer', windy = wind === 'windy';
    var T = playing ? clock : u * RUN_MS;
    // 계절
    $('winterSky').setAttribute('opacity', su ? '0' : '1');
    $('sun').setAttribute('opacity', su ? '1' : '0.25');
    $('cloudW').setAttribute('opacity', su ? '0' : '1');
    // 상처
    var cutK = smooth((u - 0.02) / 0.07);
    $('cut').setAttribute('stroke-dashoffset', f1(52 * (1 - cutK)));
    // 진 방울
    var oozeK = smooth((u - 0.09) / 0.17), hardK = smooth((u - 0.28) / 0.16);
    var tearC = su ? '#F0E1A0' : '#DE9E77', tearE = su ? '#BFA250' : '#A35C3C';
    var fill = mixC('#FCFAF3', tearC, hardK), edge = mixC('#CFC6B4', tearE, hardK), dr = '';
    if (oozeK > 0) {
      DROPS.forEach(function (q, i) {
        var bx = A.x + (B.x - A.x) * q[0], by = A.y + (B.y - A.y) * q[0] + 3;
        var g = smooth((oozeK - i * 0.08) / 0.7), r = q[1] * g, run = q[2] * smooth((oozeK - 0.25 - i * 0.05) / 0.6);
        if (r < 0.3) return;
        dr += '<ellipse cx="' + f1(bx) + '" cy="' + f1(by + run / 2) + '" rx="' + f1(r) + '" ry="' + f1(r + run / 2) + '" fill="' + fill + '" stroke="' + edge + '" stroke-width="1"/>';
        if (hardK < 0.5 && i % 2 === 0) dr += '<circle cx="' + f1(bx - r * 0.3) + '" cy="' + f1(by - r * 0.2) + '" r="' + f1(r * 0.28) + '" fill="#FFFFFF" opacity=".8"/>';
        else if (hardK >= 0.5) dr += '<ellipse cx="' + f1(bx - r * 0.35) + '" cy="' + f1(by + run / 2 - r * 0.35) + '" rx="' + f1(r * 0.3) + '" ry="' + f1(r * 0.2) + '" fill="#FFFFFF" opacity=".55"/>';
      });
      FALL.forEach(function (q) {
        var bx = A.x + (B.x - A.x) * q[0], by = A.y + (B.y - A.y) * q[0] + 3, fk = smooth((u - q[1]) / 0.08);
        if (u < q[1] - 0.06) return;
        var y = by + 20 + (292 - by - 20) * fk, x = bx + (q[2] - bx) * fk;
        dr += '<ellipse cx="' + f1(x) + '" cy="' + f1(y) + '" rx="4.6" ry="' + f1(4.6 + (fk > 0 && fk < 1 ? 2 : 0)) + '" fill="' + fill + '" stroke="' + edge + '" stroke-width="1"/>';
      });
    }
    $('drops').innerHTML = dr;
    var dl = $('dropTag'), dline = $('dropLine'), showTag = oozeK > 0.25 ? 1 : 0;
    dl.setAttribute('opacity', showTag); dline.setAttribute('opacity', showTag * 0.8);
    dl.textContent = hardK > 0.5 ? '굳은 유향' : '갓 나온 진';
    // 화살표
    var arK = Math.min(smooth((u - 0.44) / 0.04), 1 - smooth((u - 0.58) / 0.06));
    $('arrowC').setAttribute('fill', arK > 0.5 ? 'var(--acc)' : 'var(--ground)');
    $('arrowP').setAttribute('stroke', arK > 0.5 ? 'var(--ground)' : 'var(--acc)');
    // 두 칸 강조
    var toRight = smooth((u - 0.47) / 0.06);
    $('leftDim').setAttribute('opacity', (0.38 * toRight).toFixed(2));
    $('rightDim').setAttribute('opacity', (0.45 * (1 - toRight)).toFixed(2));
    // 숯불 위의 유향
    var placeK = smooth((u - 0.52) / 0.05), meltK = smooth((u - 0.58) / 0.3), tr = '';
    if (placeK > 0) {
      TEARS.forEach(function (q, i) {
        var s = 4.6 * (1 - 0.75 * meltK), y = 232 + q[1] - 26 * (1 - placeK);
        if (s < 0.6) return;
        tr += '<ellipse cx="' + q[0] + '" cy="' + f1(y - s * 0.4) + '" rx="' + f1(s) + '" ry="' + f1(s * (0.9 - 0.4 * meltK)) + '" fill="' + tearC + '" stroke="' + tearE + '" stroke-width="1" opacity="' + placeK.toFixed(2) + '"/>';
      });
    }
    $('tears').innerHTML = tr;
    $('puddle').setAttribute('rx', f1(30 * meltK)); $('puddle').setAttribute('ry', f1(5.4 * meltK));
    var bb = '';
    if (meltK > 0.1 && u < 0.999) {
      for (var b = 0; b < 5; b++) {
        var ph = ((T / 900) + b * 0.37) % 1;
        bb += '<circle cx="' + f1(512 + b * 9) + '" cy="' + f1(238 - ph * 3) + '" r="' + f1(1 + ph * 1.6) + '" fill="none" stroke="#FFE6B0" stroke-width=".9" opacity="' + (meltK * (1 - ph) * 0.9).toFixed(2) + '"/>';
      }
    }
    $('bubbles').innerHTML = bb;
    // 작은 불꽃
    var flK = Math.min(smooth((u - 0.55) / 0.02), 1 - smooth((u - 0.61) / 0.04));
    var fh = 19 + 5 * Math.sin(T / 90), fw = 7 + 1.4 * Math.sin(T / 130);
    $('flame').setAttribute('d', 'M' + f1(530 - fw) + ' 232Q' + f1(530 - fw * 0.6) + ' ' + f1(232 - fh * 0.6) + ' 530 ' + f1(232 - fh) + 'Q' + f1(530 + fw * 0.6) + ' ' + f1(232 - fh * 0.6) + ' ' + f1(530 + fw) + ' 232Z');
    $('flame').setAttribute('opacity', (0.95 * flK).toFixed(2));
    // 연기, 바람
    var smK = smooth((u - 0.58) / 0.1);
    $('smoke').innerHTML = smokeSvg(T, smK, windy, 20 + 260 * clamp((u - 0.58) / 0.14));
    $('smokeLab').setAttribute('opacity', smK > 0.5 ? '1' : '0');
    var wd = $('windG'), wv = '';
    wd.setAttribute('opacity', windy && u > 0.5 ? '1' : '0');
    if (windy) {
      [70, 126, 170].forEach(function (y, j) {
        var x0 = 360 + ((T / 9 + j * 120) % 320);
        wv += '<path d="M' + f1(x0) + ' ' + y + 'h44" stroke="var(--wind)" stroke-width="2" stroke-linecap="round" opacity=".45"/>';
      });
    }
    wd.innerHTML = wv;
    $('windNote').textContent = windy ? '바람이 조금 불어요' : '바람 없음';
    // 단계, 글
    var st = stage();
    $('clockT').textContent = st; pOut.value = st;
    if (document.activeElement !== pRange) pRange.value = Math.round(u * 100);
    setCap(caption());
    playBtn.textContent = playing ? '잠깐 멈추기 ❚❚' : (u >= 0.999 ? '다시 해 보기 ↺' : (u > 0.001 ? '계속 ▶' : '유향 거두기 ▶'));
  }
  function tick(now) {
    var dt = Math.min(50, now - last); last = now; clock += dt;
    u = Math.min(1, u + dt / RUN_MS);
    if (u >= 1) { playing = false; render(); return; }
    render();
    if (playing) raf = requestAnimationFrame(tick);
  }
  function play() {
    if (u >= 0.999) u = 0;
    if (reduce) { u = 1; playing = false; render(); return; }
    playing = true; clock = u * RUN_MS; last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); render();
  }
  function stop() { playing = false; cancelAnimationFrame(raf); }
  playBtn.addEventListener('click', function () { if (playing) { stop(); render(); } else play(); });
  $('reset').addEventListener('click', function () { stop(); u = 0; render(); });
  pRange.addEventListener('input', function () { stop(); u = +pRange.value / 100; render(); });
  [['season', function (v) { season = v; }], ['wind', function (v) { wind = v; }]].forEach(function (pair) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-' + pair[0] + ']'), function (b) {
      b.addEventListener('click', function () {
        pair[1](b.getAttribute('data-' + pair[0]));
        Array.prototype.forEach.call(document.querySelectorAll('[data-' + pair[0] + ']'), function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
        render();
      });
    });
  });
  render();
})();

break; }
}
}
const hallNames={people:'밤의 서재', arch:'고고과학관',rest:'성경의 풍경'};
const q=(el,s)=>el?.querySelector(s);
const many=(el,s)=>Array.from(el?.querySelectorAll(s)||[]);
const txt=(el,s)=>q(el,s)?.textContent.trim()||'';
const allowedTags=new Set('p h2 h3 h4 section div span strong b i em del s cite sup sub mark blockquote q ul ol li details summary dl dd dt small table tr th td tbody thead tfoot caption abbr pre code'.split(' '));
const allowedStyles=new Set(('ns-only-adult ns-only-kid ns-eyebrow ns-sec-h2 ns-pullquote ns-reading-col ns-reflect-sec ns-essay-sec ns-roundtable-head ns-roundtable ns-rt-col ns-empty-chair ns-empty-chair-k ns-rt-label ns-orig-col ns-deep-block ns-biblio ns-related-cards ns-rel-pill why label when cr again note try-note ref ctx txt srcs srcline vs verses audit find st credit about obs-evidence st-note ns-prose').split(' '));
// Shared, reviewed styles only. Never inject remote stylesheets into the mobile page.
const labs={
 "study-activities":".ns-story {word-break:keep-all;overflow-wrap:anywhere} .ns-story [id] {scroll-margin-top:112px} .ns-story .ns-plate-tab {min-height:38px;padding-inline:14px} .ns-story .ns-plate-stage a {display:block;width:100%} .ns-story .ns-plate-stage img {display:block;height:clamp(270px,32vw,410px);object-fit:contain} .ns-story .ns-plate-cap {font-size:13px} .ns-story video {display:block;width:100%;aspect-ratio:16/9;background:#0e0e11} .ns-story .ns-formula-slate,.ns-story .ns-showcase-stack {min-width:0} .ns-shortcuts,.ns-refs {display:flex;flex-wrap:wrap;gap:10px 17px;margin:19px 0 0} .ns-shortcuts a,.ns-refs a,.ns-story .ns-biblio a,.ns-story .ns-plate-cap a,.ns-observe a {color:var(--ns-brass-hi);font:500 14px/1.7 var(--ns-sans);text-decoration:underline;text-decoration-color:var(--ns-rule-brass);text-underline-offset:5px} .ns-shortcuts a {padding:5px 0} .ns-story .ns-biblio li {margin:8px 0} .ns-story .ns-pullquote cite {line-height:1.75} .ns-story .ns-pullquote {margin-bottom:0} .ns-observe {margin:28px 0 0;border:1px solid var(--ns-rule-brass);border-radius:10px;background:var(--ns-bg-deep);padding:clamp(16px,3vw,28px);font:400 16px/1.74 var(--ns-sans);overflow:hidden;color:var(--ns-ink)} .ns-observe h3 {font:700 clamp(20px,3.3vw,25px)/1.45 var(--ns-serif);margin:0 0 8px} .ns-observe p {margin:0 0 14px} .ns-observe p:last-child {margin:0} .ns-observe .obs-work {margin:18px 0} .obs-footer {border-top:1px solid var(--ns-rule);margin-top:18px;padding-top:14px;display:flex;gap:10px 18px;align-items:center;justify-content:space-between;flex-wrap:wrap} .obs-footer small,.obs-evidence figcaption {font:400 13px/1.65 var(--ns-sans);color:var(--ns-ink2)} .obs-footer small {flex:1 1 260px} .obs-controls {display:flex;justify-content:center;align-items:center;flex-wrap:wrap;gap:8px;margin:16px 0} .obs-controls button {appearance:none;border:1px solid var(--ns-rule-brass);color:var(--ns-ink);background:#21242b;font:500 15px/1.4 var(--ns-sans);border-radius:7px;padding:9px 15px;min-height:44px;cursor:pointer} .obs-controls button[aria-pressed=true],.obs-controls button:hover {background:var(--ns-brass-hi);color:#211c16} .ns-story :is(button,a,input):focus-visible {outline:3px solid #f6d390;outline-offset:3px} .obs-result {display:block;text-align:center;min-height:3.4em;color:var(--ns-brass-hi);font:500 16px/1.7 var(--ns-sans);font-variant-numeric:tabular-nums} .obs-graph {display:block;width:100%;max-width:540px;margin:0 auto} .obs-graph text {font:500 18px var(--ns-sans);fill:var(--ns-ink)} .obs-dial {display:flex;align-items:center;gap:14px;max-width:510px;margin:18px auto 12px;font-size:14px;color:var(--ns-ink2)} .obs-dial input {accent-color:var(--ns-brass-hi);min-width:0;flex:1;height:38px;cursor:pointer} .obs-art {width:100%;aspect-ratio:2/1;position:relative;overflow:hidden;background:#110f0d;border-radius:6px} .obs-art img {position:absolute;max-width:none;width:144%;height:auto;left:0;top:0;transform:translate(var(--x,-1%),var(--y,-4%))} .obs-evidence {margin:28px 0} .obs-evidence a {display:block} .obs-evidence img {display:block;width:100%;max-height:385px;object-fit:contain;background:#0d0f13;border:1px solid var(--ns-rule-brass);border-radius:6px} .obs-evidence figcaption {margin-top:9px} .obs-digits {display:flex;gap:clamp(5px,2vw,14px);justify-content:center;margin:20px 0} .obs-digits span {font:700 clamp(36px,7vw,56px)/1.4 var(--ns-serif);color:#f6deb0;min-width:1.38em;text-align:center;background:linear-gradient(#423725,#23201c 48%,#14151b 50%,#2c2824);border:1px solid #846745;border-radius:9px;font-variant-numeric:tabular-nums} .obs-digits span.changed {border-color:#ecc779;color:#fff7db;box-shadow:inset 0 0 16px #ba914537} .obs-lights {isolation:isolate;position:relative;max-width:410px;aspect-ratio:1.8;margin:14px auto;background:#000;border-radius:8px} .obs-lights span {position:absolute;width:38%;height:auto;aspect-ratio:1;left:21%;top:4%;border-radius:50%;mix-blend-mode:screen;background:red} .obs-lights span:nth-child(2) {left:41%;background:lime} .obs-lights span:nth-child(3) {left:31%;top:28%;background:blue} .obs-tube {display:grid;gap:13px;margin:24px 0} .obs-tube b {display:block;font-size:14px;font-weight:500;margin-bottom:6px} .obs-tube span {display:block;background:#272e36;border-radius:4px} .obs-tube i {display:block;height:30px;border-radius:4px;background:repeating-linear-gradient(90deg,transparent,transparent calc(100% / var(--cells) - 1px),#15151988 calc(100% / var(--cells))),#8fc5cb} .obs-tube div+div i {background:#d6ac77} @media(max-width:560px) { .ns-story .ns-plate-stage {min-height:0} .ns-story .ns-plate-tabs {gap:6px} .ns-story .ns-plate-tab {padding:8px 11px;font-size:13px} .obs-controls button {padding-inline:10px;font-size:14px} .obs-result {font-size:15px} .ns-observe {font-size:15px} .obs-graph text {font-size:21px} }",
 "scene":":host { --ok: #4F8A43; --warn: #C2842A; --bad: #B0382B; } @media (prefers-color-scheme: dark) { :host { --ok: #79B868; --warn: #E0A54C; --bad: #E2675A; } .ctl .primary, .why li::before { color: #241712 !important; } } .clip { margin: 0 0 6px; } .clip .frame { position: relative; border-radius: 14px; overflow: hidden; background: #1c140e; } .clip video { display: block; width: 100%; aspect-ratio: 16 / 9; object-fit: cover; } .clip .ai { position: absolute; right: 10px; top: 10px; padding: 3px 10px; border-radius: 999px; background: rgba(28, 20, 14, .62); color: #FBF6EC; font: 600 12px var(--sans); pointer-events: none; } .clip figcaption { margin: 8px 2px 0; font-size: 13px; color: var(--ink3); } .finds { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin: 14px 0 4px; } .find { margin: 0; display: flex; flex-direction: column; overflow: hidden; background: var(--leaf); border: 1px solid var(--rule); border-radius: 12px; } .find .ph { position: relative; display: block; aspect-ratio: 1 / 1; background: #E2DACB; overflow: hidden; } @media (prefers-color-scheme: dark) { .find .ph { background: #232945; } } .find img { display: block; width: 100%; height: 100%; object-fit: cover; } .find .miss { display: none; position: absolute; inset: 0; align-items: center; justify-content: center; padding: 16px; text-align: center; font-size: 13px; color: var(--ink2); } .find .miss a { font-weight: 600; } .find.broken img { display: none; } .find.broken .miss { display: flex; } .find figcaption { padding: 12px 14px 14px; font-size: 14.5px; line-height: 1.7; } .find .when { display: block; font: 600 12.5px var(--sans); color: var(--acc); } .find b { display: block; margin: 2px 0 4px; font: 700 16px/1.45 var(--serif); } .find .cr { display: block; margin-top: 8px; font-size: 11.5px; line-height: 1.5; color: var(--ink3); } .find.big { grid-column: 1 / -1; flex-direction: row; } .find.big .ph { flex: 0 0 58%; aspect-ratio: 3 / 2; } .find.big figcaption { align-self: center; padding: 16px 18px; } .find.big b { font-size: 19px; } @media (max-width: 640px) { .finds { grid-template-columns: 1fr; } .find.big { flex-direction: column; } .find.big .ph { flex: none; } .find:not(.big) { flex-direction: row; } .find:not(.big) .ph { flex: 0 0 40%; aspect-ratio: 3 / 4; } .find:not(.big) figcaption { padding: 10px 12px 12px; font-size: 14px; } } .sim .svgwrap { position: relative; } .sim svg { touch-action: manipulation; } .sim svg text { font-family: var(--sans); } .sim .nm { font-size: 15px; font-weight: 600; fill: var(--ink); } .sim .sub { font-size: 12px; fill: var(--ink3); } .sim .gl { font-size: 11.5px; fill: var(--ink2); } .sim .legend { margin: 6px 4px 12px; } .ctl .primary { background: var(--acc); border-color: var(--acc); color: #fff; } .ctl .pick { display: inline-flex; gap: 6px; margin-left: auto; } .ctl .pick button[aria-pressed=\"true\"] { background: var(--ink); border-color: var(--ink); color: var(--ground); } .time { display: flex; align-items: center; gap: 10px; margin: 0 2px 4px; font-size: 13.5px; color: var(--ink2); } .time input { flex: 1; accent-color: var(--acc); } .time output { min-width: 4.6em; text-align: right; font-weight: 600; color: var(--ink); } @media (max-width: 560px) { .sim .nm { font-size: 22px; } .sim .sub, .sim .gl { font-size: 17px; } .ctl .pick { margin-left: 0; } } .why { counter-reset: why; margin: 6px 0 0; padding: 0; list-style: none; } .why li { position: relative; margin: 0 0 14px; padding: 0 0 0 40px; } .why li::before { counter-increment: why; content: counter(why); position: absolute; left: 0; top: 2px; width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; background: var(--acc); color: #fff; font: 700 14px var(--sans); } .why b { display: block; font: 700 17px/1.5 var(--serif); } .why p { margin: 2px 0 0; } .qs { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-top: 10px; } .q { display: flex; flex-direction: column; gap: 6px; min-height: 138px; padding: 16px; border: 1px solid var(--rule); border-radius: 14px; background: var(--leaf); color: inherit; font: inherit; text-align: left; cursor: pointer; transition: transform .2s ease, border-color .2s ease; } .q:hover { transform: translateY(-2px); border-color: var(--gold); } .q:focus-visible { outline: 2px solid var(--gold); outline-offset: 2px; } .q small { font: 600 12px var(--sans); letter-spacing: .04em; color: var(--acc); } .q b { font: 700 17px/1.45 var(--serif); } .q span { margin-top: auto; font-size: 13px; color: var(--ink3); } @media (max-width: 640px) { .qs { grid-template-columns: 1fr; } .q { min-height: 0; } } dialog.qd { width: min(640px, calc(100% - 28px)); max-height: calc(100% - 40px); padding: 0; border: 0; border-radius: 16px; background: var(--leaf); color: var(--ink); box-shadow: 0 30px 80px rgba(0, 0, 0, .38); } dialog.qd::backdrop { background: rgba(22, 15, 9, .56); } .qd .hd { position: sticky; top: 0; display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 18px 20px 10px; background: var(--leaf); } .qd .hd small { display: block; font: 600 12px var(--sans); letter-spacing: .04em; color: var(--acc); } .qd h3 { margin: 2px 0 0; font: 700 21px/1.4 var(--serif); } .qd .x { flex: none; width: 40px; height: 40px; border-radius: 50%; border: 1px solid var(--rule); background: var(--ground); color: var(--ink); font: 400 22px/1 var(--sans); cursor: pointer; } .qd .bd { padding: 0 20px 20px; } .qd .bd p { margin: 0 0 12px; } .qd .vs { padding: 10px 14px; margin: 0 0 12px; border-left: 3px solid var(--acc); background: var(--ground); border-radius: 0 10px 10px 0; font: 400 15.5px/1.8 var(--serif); } .qd .vs cite { display: block; font: 600 12.5px var(--sans); font-style: normal; color: var(--gold-lo); } .again { margin-top: 16px; padding: 12px 14px; border-radius: 12px; background: var(--ground); border-left: 4px solid var(--gold); } .again b { display: block; margin-bottom: 2px; font: 700 13px var(--sans); color: var(--gold-lo); } .again p { margin: 0 !important; } .qd .srcline { margin-top: 14px; font-size: 12.5px; color: var(--ink3); } .verses { margin: 8px 0 0; padding: 0; list-style: none; border-top: 1px solid var(--rule); } .verses li { padding: 10px 2px; border-bottom: 1px solid var(--rule); } .verses q { font: 400 15.5px/1.8 var(--serif); quotes: \"‘\" \"’\"; } .verses .r { display: block; font: 600 12.5px var(--sans); color: var(--gold-lo); } .verses .why2 { display: block; font-size: 13.5px; color: var(--ink2); } details.box { margin-top: 26px; border: 1px solid var(--rule); border-radius: 14px; background: var(--leaf); } details.box > summary { cursor: pointer; list-style: none; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 14px 16px; font: 700 15px var(--sans); } details.box > summary::-webkit-details-marker { display: none; } details.box > summary::after { content: \"펼치기\"; flex: none; font: 600 12.5px var(--sans); color: var(--ink3); } details.box[open] > summary::after { content: \"접기\"; } details.box > summary:focus-visible { outline: 2px solid var(--gold); outline-offset: 2px; border-radius: 14px; } details.box .in { padding: 0 16px 16px; font-size: 14px; } details.box .in > p { color: var(--ink2); } .audit { width: 100%; border-collapse: collapse; font-size: 13.5px; line-height: 1.6; } .audit th, .audit td { padding: 9px 8px; border-top: 1px solid var(--rule); text-align: left; vertical-align: top; } .audit th { font: 600 12px var(--sans); color: var(--ink3); } .audit { table-layout: fixed; } .audit th:nth-child(1) { width: 42%; } .audit th:nth-child(2) { width: 36%; } .audit th:nth-child(3) { width: 22%; } .audit td { overflow-wrap: anywhere; } .st { display: inline-block; margin: 0 0 3px; padding: 1px 8px; border-radius: 10px; font: 600 11.5px/1.5 var(--sans); } .st.ok { background: #E1EDD9; color: #3B6A2C; } .st.mid { background: #F5E7CB; color: #85560F; } .st.chk { background: #F2DCD7; color: #8C2D22; } @media (prefers-color-scheme: dark) { .st.ok { background: #263C24; color: #A6D596; } .st.mid { background: #43361C; color: #F0C987; } .st.chk { background: #47241F; color: #F2A59A; } } @media (max-width: 560px) { .audit, .audit tbody { display: block; } .audit thead { display: none; } .audit tr { display: block; padding: 8px 0; border-top: 1px solid var(--rule); } .audit td { display: block; width: auto !important; padding: 3px 0; border: 0; } } .left { margin: 6px 0 0; padding-left: 18px; } .left li { margin: 0 0 8px; color: var(--ink2); } .left b { color: var(--ink); } .srcs { margin: 0; padding-left: 20px; font-size: 13.5px; line-height: 1.65; } .srcs li { margin: 0 0 6px; overflow-wrap: anywhere; } .srcs a { color: var(--acc); } .find .ph[role=\"button\"] { cursor: zoom-in; } .find .ph:focus-visible { outline: 3px solid var(--acc); outline-offset: -3px; } .find .ph .zoom { position: absolute; right: 8px; bottom: 8px; width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; background: rgba(24, 20, 16, .58); color: #fff; pointer-events: none; transition: background .15s; } .find .ph:hover .zoom, .find .ph:focus-visible .zoom { background: rgba(24, 20, 16, .82); } .find.broken .ph .zoom { display: none; } .find.broken .ph[role=\"button\"] { cursor: default; } html.lb-on { overflow: hidden; } dialog.lb { width: 100vw; height: 100vh; height: 100dvh; max-width: 100vw; max-height: 100vh; max-height: 100dvh; margin: 0; padding: 0; border: 0; background: rgba(14, 12, 10, .95); color: #F4EFE6; overflow: hidden; } dialog.lb::backdrop { background: rgba(0, 0, 0, .55); } .lb-fig { box-sizing: border-box; margin: 0; width: 100%; height: 100%; padding: 56px 72px 16px; display: flex; flex-direction: column; align-items: center; justify-content: center; } .lb-img { display: block; flex: 0 1 auto; min-height: 0; max-width: 100%; max-height: calc(100% - 96px); width: auto; height: auto; object-fit: contain; border-radius: 4px; transition: opacity .2s; } dialog.lb.loading .lb-img { opacity: .82; } .lb-cap { flex: none; max-width: 860px; margin-top: 12px; text-align: center; font-size: 14px; line-height: 1.6; } .lb-cap b { display: block; font: 700 16.5px/1.45 var(--serif); } .lb-cr { display: block; margin-top: 2px; font-size: 12px; opacity: .75; } .lb-orig { display: inline-block; margin-top: 6px; font: 600 13px var(--sans); color: #FFD9A8; } .lb-orig:hover { color: #fff; } .lb-btn { position: absolute; width: 44px; height: 44px; border: 0; border-radius: 50%; background: rgba(255, 255, 255, .12); color: #fff; font-size: 24px; line-height: 1; cursor: pointer; display: flex; align-items: center; justify-content: center; } .lb-btn:hover { background: rgba(255, 255, 255, .26); } .lb-btn:focus-visible { outline: 2px solid #FFD9A8; outline-offset: 2px; } .lb-x { top: 10px; right: 12px; font-size: 19px; } .lb-prev { left: 12px; top: 50%; transform: translateY(-50%); } .lb-next { right: 12px; top: 50%; transform: translateY(-50%); } .lb-btn[hidden] { display: none; } .lb-n { position: absolute; top: 20px; left: 18px; font: 600 12.5px var(--sans); opacity: .7; } @media (max-width: 640px) { .lb-fig { padding: 54px 10px 70px; } .lb-img { max-height: calc(100% - 110px); } .lb-prev, .lb-next { top: auto; bottom: 14px; transform: none; } .lb-prev { left: calc(50% - 56px); } .lb-next { right: calc(50% - 56px); } }",
 "explain":":host { --ground: #EAE5DB; --leaf: #F7F4EE; --ink: #2A231C; --ink2: #62584B; --ink3: #8D8374; --rule: #D8CFC0; --gold: #B38B3D; --gold-lo: #8A6620; --acc: #A0522D; --serif: \"Gowun Batang\", \"Noto Serif KR\", \"Nanum Myeongjo\", serif; --sans: \"IBM Plex Sans KR\", \"Apple SD Gothic Neo\", \"Malgun Gothic\", \"Noto Sans KR\", sans-serif; } @media (prefers-color-scheme: dark) { :host { --ground: #11162C; --leaf: #181E38; --ink: #EAE3D3; --ink2: #ABA290; --ink3: #7E7767; --rule: #2B3254; --gold: #D3B067; --gold-lo: #D3B067; --acc: #E39B6C; color-scheme: dark; } } * { box-sizing: border-box; } [hidden] { display: none !important; } html, body { margin: 0; background: var(--ground); color: var(--ink); font: 16px/1.75 var(--sans); word-break: keep-all; -webkit-font-smoothing: antialiased; } a { color: inherit; } .page { max-width: 780px; margin: 0 auto; padding: 18px 18px 56px; } .back { display: inline-block; margin-bottom: 18px; font: 500 14px var(--sans); color: var(--ink2); text-decoration: none; } .back:hover { color: var(--ink); text-decoration: underline; text-underline-offset: 3px; } .k { margin: 0 0 4px; font: 600 12.5px var(--sans); letter-spacing: .04em; color: var(--acc); } h1 { margin: 0 0 8px; font: 700 clamp(26px, 6vw, 34px)/1.3 var(--serif); } .lead { margin: 0 0 22px; font-size: 16.5px; color: var(--ink2); } .fig { margin: 0; background: var(--leaf); border: 1px solid var(--rule); border-radius: 14px; padding: 14px 14px 16px; } .fig svg { display: block; width: 100%; height: auto; } .fig text { font-family: var(--sans); fill: var(--ink2); } .fig .lb { font-size: 13px; font-weight: 600; fill: var(--ink); } .fig .sm { font-size: 11.5px; } .fig .xs { font-size: 10.5px; } .fig [data-on] { transition: opacity .5s ease; } .fig [data-on].off { opacity: 0; } .legend { display: flex; flex-wrap: wrap; gap: 6px 16px; margin: 8px 2px 0; font-size: 13px; color: var(--ink2); } .legend span { display: inline-flex; align-items: center; gap: 6px; } .legend span.off { display: none; } .sw { display: inline-block; width: 14px; height: 4px; border-radius: 2px; } .sw-dash { height: 0; border-top: 2px dashed var(--ink3); border-radius: 0; } .sw-dot { width: 10px; height: 10px; border-radius: 50%; } .cap { margin: 10px 2px 12px; min-height: 5.2em; font-size: 15.5px; } .cap p { margin: 0; } @media (max-width: 560px) { .fig { padding: 10px 10px 14px; } .fig .lb { font-size: 21px; } .fig .sm { font-size: 18px; } .fig .xs { font-size: 16px; } .fig .wide-only { display: none; } } @media (min-width: 561px) { .fig .narrow-only { display: none; } } .steps { display: flex; flex-wrap: wrap; gap: 8px; } .steps button, .ctl button { font: 600 14px var(--sans); padding: 8px 14px; border-radius: 999px; border: 1px solid var(--rule); background: var(--ground); color: var(--ink); cursor: pointer; } .steps button[aria-pressed=\"true\"] { background: var(--acc); border-color: var(--acc); color: #fff; } .steps button:focus-visible, .ctl button:focus-visible, .back:focus-visible, .try:focus-visible, .rel a:focus-visible { outline: 2px solid var(--gold); outline-offset: 2px; } .ctl { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0 2px 12px; font-size: 14px; color: var(--ink2); } .ctl.off { display: none; } .ctl button.playing { border-color: var(--acc); color: var(--acc); } h2 { margin: 30px 0 6px; font: 700 20px/1.4 var(--serif); } p { margin: 0 0 12px; } .ref { font: 600 13px var(--sans); color: var(--gold-lo); } .label { display: inline-block; margin-right: 4px; padding: 1px 8px; border-radius: 999px; border: 1px solid var(--rule); font: 600 12px var(--sans); color: var(--ink2); vertical-align: 1px; } .try { display: inline-block; margin: 8px 0 4px; padding: 11px 18px; border-radius: 999px; background: var(--acc); color: #fff; font: 700 15px var(--sans); text-decoration: none; } .try:hover { filter: brightness(1.08); } .try-note { font-size: 13.5px; color: var(--ink3); } .rel { display: flex; flex-wrap: wrap; gap: 8px; margin: 6px 0 4px; } .rel a { display: inline-block; padding: 8px 14px; border-radius: 999px; border: 1px solid var(--rule); background: var(--leaf); font: 600 14px var(--sans); text-decoration: none; } .rel a:hover { border-color: var(--gold); } .note { margin-top: 26px; padding: 12px 14px; border-radius: 12px; background: var(--leaf); border: 1px solid var(--rule); font-size: 13.5px; color: var(--ink2); } .note p { margin: 0 0 6px; } .note p:last-child { margin: 0; } @media (prefers-reduced-motion: reduce) { .fig [data-on] { transition: none; } .fig * { animation: none !important; } }",
 "mobile":":host{display:block;min-width:0;overflow-wrap:anywhere;word-break:keep-all;font-family:inherit;--ns-ink:#fff8eb;--ns-ink2:#ddd7cd;--ns-brass-hi:#f2ce92;--ns-brass:#deba7c;--ns-bg-deep:#192c45;--ns-rule:#54708e;--ns-rule-brass:#83775e;--ns-sans:system-ui,sans-serif;--ns-serif:var(--serif);font-size:16px;line-height:1.65} *,*::before,*::after{box-sizing:border-box} button{font-family:inherit;cursor:pointer;touch-action:manipulation;white-space:normal} svg{height:auto;max-width:100%} input[type=range]{min-width:0;max-width:100%;height:38px;cursor:pointer;touch-action:pan-y} .ns-observe,.fig{margin:0;border-radius:16px} .obs-controls button,.sim button,.fig button,.steps button,.fig #next,.core button{min-height:44px;line-height:1.45;font-size:15px} .fig .cap,.fig .cap p,.ns-observe p,.fig p,.obs-result{font-size:max(16px,calc(var(--size) * .91));line-height:1.78} .fig .cap p[hidden]{display:none} .core{padding:20px;background:#192e48;color:#fff;border-radius:16px;text-align:center} .core button{display:block;position:relative;padding:13px;width:100%;font-weight:650;border:2px solid transparent;box-shadow:inset 0 0 20px #45342028} .core button:nth-child(1){background:#edcb84;color:#382307;border-radius:10px 10px 0 0} .core button:nth-child(2){background:#a5abac;color:#151f23} .core button:nth-child(3){background:#a55237;color:#fff;border-radius:0 0 10px 10px} .core button[aria-pressed=true]{outline:2px solid #fff;outline-offset:2px;z-index:1} .core p{margin:16px 0 0} .obs-controls,.steps,.sim .ctrl,.sim .controls,.sim .time{flex-wrap:wrap;min-width:0} .obs-work,.obs-work>*,.obs-controls>*,.sim .time>*{min-width:0} :focus-visible{outline:3px solid #4684b8;outline-offset:4px} @media(max-width:460px){.fig,.sim{padding:12px 9px}.ns-observe{padding:17px 13px}.fig .steps button{padding:7px 10px}.obs-controls button{padding-inline:10px;flex:auto}} @media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}} .fig{color:var(--ink);font-family:var(--sans)} .fig .steps button{flex-grow:1} .fig .steps,.sim .actions,.sim .buttons,.sim .ctrls{display:flex;flex-wrap:wrap;gap:7px} .fig .time input{flex:1 1 120px} .obs-footer small{font-size:14px}",
 "local":{"siloam":":host { --ground: #EAE5DB; --leaf: #F7F4EE; --ink: #2A231C; --ink2: #62584B; --ink3: #8D8374; --rule: #D8CFC0; --gold: #B38B3D; --gold-lo: #8A6620; --acc: #A0522D; --city: #EFE6D2; --wall: #8B6B44; --valley: #DCD2C0; --rock: #E4D7BF; --rock-edge: #B9A27C; --water: #378ADD; --water-soft: rgba(55, 138, 221, 0.28); --tunnel: #2F6F6A; --digger: #C4532A; --foe: #8D8374; --serif: \"Gowun Batang\", \"Noto Serif KR\", \"Nanum Myeongjo\", serif; --sans: \"IBM Plex Sans KR\", \"Apple SD Gothic Neo\", \"Malgun Gothic\", \"Noto Sans KR\", sans-serif; } @media (prefers-color-scheme: dark) { :host { --ground: #11162C; --leaf: #181E38; --ink: #EAE3D3; --ink2: #ABA290; --ink3: #7E7767; --rule: #2B3254; --gold: #D3B067; --gold-lo: #D3B067; --acc: #E39B6C; --city: #232A48; --wall: #C9A271; --valley: #1B2240; --rock: #262C47; --rock-edge: #5B5F7E; --water: #85B7EB; --water-soft: rgba(133, 183, 235, 0.3); --tunnel: #84C9C0; --digger: #F0997B; --foe: #8F8A7E; color-scheme: dark; } } * { box-sizing: border-box; } html, body { margin: 0; background: var(--ground); color: var(--ink); font: 16px/1.75 var(--sans); word-break: keep-all; -webkit-font-smoothing: antialiased; } a { color: inherit; } .page { max-width: 780px; margin: 0 auto; padding: 18px 18px 56px; } .back { display: inline-block; margin-bottom: 18px; font: 500 14px var(--sans); color: var(--ink2); text-decoration: none; } .back:hover { color: var(--ink); text-decoration: underline; text-underline-offset: 3px; } .k { margin: 0 0 4px; font: 600 12.5px var(--sans); letter-spacing: .04em; color: var(--acc); } h1 { margin: 0 0 8px; font: 700 clamp(26px, 6vw, 34px)/1.3 var(--serif); } .lead { margin: 0 0 22px; font-size: 16.5px; color: var(--ink2); } .fig { margin: 0; background: var(--leaf); border: 1px solid var(--rule); border-radius: 14px; padding: 14px 14px 16px; } .fig svg { display: block; width: 100%; height: auto; } .fig text { font-family: var(--sans); fill: var(--ink2); } .fig .lb { font-size: 13px; font-weight: 600; fill: var(--ink); } .fig .sm { font-size: 11.5px; } #plan, #side, #foes, #straight, #tunnelA, #tunnelB, #tunnelFull, #digA, #digB, #waves, #meetLabel { transition: opacity .5s ease; } #waves circle { transform-box: fill-box; transform-origin: center; } .pulse #waves circle { animation: ring 1.8s ease-out infinite; } .pulse #waves circle:nth-child(2) { animation-delay: .6s; } .pulse #waves circle:nth-child(3) { animation-delay: 1.2s; } @keyframes ring { from { transform: scale(.4); opacity: .9; } to { transform: scale(1.6); opacity: 0; } } .flow { stroke-dasharray: 6 12; animation: flow 1.6s linear infinite; } @keyframes flow { to { stroke-dashoffset: 18; } } .legend { display: flex; flex-wrap: wrap; gap: 6px 16px; margin: 8px 2px 0; font-size: 13px; color: var(--ink2); } .legend[hidden] { display: none; } .legend span { display: inline-flex; align-items: center; gap: 6px; } .sw { display: inline-block; width: 14px; height: 4px; border-radius: 2px; } .sw-dash { height: 0; border-top: 2px dashed var(--ink3); border-radius: 0; } .sw-dot { width: 10px; height: 10px; border-radius: 50%; background: var(--digger); } .cap { margin: 10px 2px 12px; min-height: 5.2em; font-size: 15.5px; } @media (max-width: 560px) { .fig { padding: 10px 10px 14px; } .fig .lb { font-size: 21px; } .fig .sm { font-size: 18px; } } .steps { display: flex; flex-wrap: wrap; gap: 8px; } .steps button { font: 600 14px var(--sans); padding: 8px 14px; border-radius: 999px; border: 1px solid var(--rule); background: var(--ground); color: var(--ink); cursor: pointer; } .steps button[aria-pressed=\"true\"] { background: var(--acc); border-color: var(--acc); color: #fff; } .steps button:focus-visible, .back:focus-visible, .try:focus-visible { outline: 2px solid var(--gold); outline-offset: 2px; } h2 { margin: 30px 0 6px; font: 700 20px/1.4 var(--serif); } p { margin: 0 0 12px; } .ref { font: 600 13px var(--sans); color: var(--gold-lo); } .try { display: inline-block; margin: 8px 0 4px; padding: 11px 18px; border-radius: 999px; background: var(--acc); color: #fff; font: 700 15px var(--sans); text-decoration: none; } .try:hover { filter: brightness(1.08); } .try-note { font-size: 13.5px; color: var(--ink3); } .note { margin-top: 26px; padding: 12px 14px; border-radius: 12px; background: var(--leaf); border: 1px solid var(--rule); font-size: 13.5px; color: var(--ink2); } @media (prefers-reduced-motion: reduce) { #plan, #side, #foes, #straight, #tunnelA, #tunnelB, #tunnelFull, #digA, #digB, #waves, #meetLabel { transition: none; } .pulse #waves circle { animation: none; opacity: .7; } .flow { animation: none; } }","euraquilo":":host { --sea: #DCE8EF; --land: #EFE6D2; --coast: #B9A27C; --route: #2F6F6A; --storm: #3F5A8C; --drift: #C4532A; --shoal: #B39557; --ship: #8B5A2B; --sail: #F4EFE4; --seabed: #CDBB97; --water: #378ADD; } @media (prefers-color-scheme: dark) { :host { --sea: #1A2342; --land: #2A3050; --coast: #5B5F7E; --route: #84C9C0; --storm: #9DB4E8; --drift: #F0997B; --shoal: #C2A66A; --ship: #E3B07A; --sail: #D8D2C4; --seabed: #3A3E5C; --water: #85B7EB; } } .route { fill: none; stroke: var(--route); stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; } .plan { fill: none; stroke: var(--route); stroke-width: 2; stroke-dasharray: 4 5; } .wind { stroke: var(--storm); stroke-width: 3; fill: none; stroke-linecap: round; } .wind-head { fill: var(--storm); } #fig[data-step=\"2\"] .wind-g { animation: gust 1.4s ease-in-out infinite; } @keyframes gust { 0%, 100% { transform: translate(0, 0); opacity: .9; } 50% { transform: translate(-6px, 5px); opacity: .55; } } .day { fill: var(--drift); } #fig[data-step=\"3\"] .day { animation: pop .35s ease both; animation-delay: calc(var(--i) * 110ms); } @keyframes pop { from { opacity: 0; transform: scale(.2); } to { opacity: 1; transform: scale(1); } } .day { transform-box: fill-box; transform-origin: center; } .dot { fill: var(--ink); } .fear { fill: none; stroke: var(--drift); stroke-width: 1.6; stroke-dasharray: 3 4; } .sound { stroke: var(--ink2); stroke-width: 1.3; stroke-dasharray: 3 3; } .anchor-line { stroke: var(--ink2); stroke-width: 1.4; } #fig[data-step=\"4\"] .lead-w { animation: drop 2.4s ease-in-out infinite; } @keyframes drop { 0% { transform: translateY(-40px); opacity: 0; } 30% { opacity: 1; } 70%, 100% { transform: translateY(0); opacity: 1; } }","scrolls":":host { --parch: #4E3D2C; --parch-edge: #6B5640; --carbon: #261D15; --parch-ir: #D8D0C2; --carbon-ir: #1C1611; --lamp: #E0B24A; --nir: #A3324A; --bar-p: #B9A27C; --bar-i: #4A3C30; --panel: #EFE8DC; } @media (prefers-color-scheme: dark) { :host { --nir: #F07C94; --bar-p: #D3B98A; --bar-i: #8A7A6A; --panel: #1E2440; --parch-edge: #8A7258; } } .he { font-family: \"FreeSerif\", \"Times New Roman\", \"David\", \"Noto Serif Hebrew\", serif; font-size: 34px; } .ray { fill: none; stroke-width: 2.2; stroke-linecap: round; } .ray.flow { stroke-dasharray: 7 9; animation: flow 1.2s linear infinite; } @keyframes flow { to { stroke-dashoffset: -16; } } .bar { transition: width .6s ease; }","shekel":":host { --stone: #D9CBB0; --stone-edge: #A38D68; --silver: #BFC4CC; --silver-edge: #7E848F; --beam: #7A5A3A; --grain: #D8B25A; --grain-edge: #A9822F; --warn: #C4532A; --pan: #B08A4E; } @media (prefers-color-scheme: dark) { :host { --stone: #CDBE9F; --stone-edge: #8F7A55; --silver: #AEB4BE; --silver-edge: #8A909B; --beam: #C9A271; --warn: #F0997B; --pan: #C9A271; } } .mark { fill: none; stroke: #6B5638; stroke-width: 2.2; stroke-linecap: round; } #fig[data-step=\"2\"] #beam2, #fig[data-step=\"3\"] #beam3 { animation: settle 1.6s ease-out both; transform-box: view-box; } #beam2 { transform-origin: 340px 96px; } #beam3 { transform-origin: 340px 96px; } @keyframes settle { 0% { transform: rotate(-7deg); } 45% { transform: rotate(3deg); } 75% { transform: rotate(-1deg); } 100% { transform: rotate(0); } }","olive":":host { --stone2: #CFC2A8; --stone2-edge: #9E8C6C; --olive: #556126; --oil: #D9B23C; --residue: #8C6B45; --wood: #8B5E34; --rope: #6B5638; --basket: #C49A55; --basket-edge: #8D6A33; --wall: #DCCFB5; --force: #C4532A; } @media (prefers-color-scheme: dark) { :host { --stone2: #6E6650; --stone2-edge: #9E8C6C; --olive: #9DAA5E; --oil: #E8C760; --residue: #8C6B45; --wood: #C9A271; --rope: #B59A72; --basket: #C49A55; --wall: #3A3E5C; --force: #F0997B; } } #fig[data-step=\"1\"] #wheel { animation: roll 2.4s ease-in-out infinite alternate; transform-box: fill-box; transform-origin: center; } @keyframes roll { from { transform: translateX(-34px); } to { transform: translateX(34px); } } #fig[data-step=\"3\"] #drip circle, #fig[data-step=\"2\"] #drip circle { animation: drip 1.4s ease-in infinite; } #drip circle:nth-child(2) { animation-delay: .45s; } #drip circle:nth-child(3) { animation-delay: .9s; } @keyframes drip { from { transform: translateY(0); opacity: 1; } to { transform: translateY(16px); opacity: 0; } } #fig[data-step=\"3\"] #beamG { animation: press 2.6s ease-in-out infinite alternate; transform-box: view-box; transform-origin: 304px 176px; } @keyframes press { from { transform: rotate(-1.2deg); } to { transform: rotate(0.6deg); } } #fig[data-step=\"4\"] #oilTop { animation: rise 2.2s ease-out both; } @keyframes rise { from { transform: translateY(40px); opacity: .2; } to { transform: translateY(0); opacity: 1; } }","cistern":":host { --rock: #D7CBB3; --rock-edge: #A8977A; --plaster: #F6F2E8; --water2: #5FA4D8; --mud: #7A5C3E; --rain: #4F94CC; --sun: #E0B24A; --house: #CDB894; --house-edge: #9E8762; --leak: #C4532A; --sky: #EEF3F6; } @media (prefers-color-scheme: dark) { :host { --rock: #4A4560; --rock-edge: #7D7895; --plaster: #CFC8B8; --water2: #85B7EB; --mud: #9A7A58; --rain: #85B7EB; --house: #6E6650; --house-edge: #9E8C6C; --leak: #F0997B; --sky: #1E2440; } } .drop { fill: var(--rain); } #fig[data-step=\"2\"] .fall { animation: fall 1.1s linear infinite; } .fall:nth-child(2n) { animation-delay: .35s !important; } .fall:nth-child(3n) { animation-delay: .7s !important; } @keyframes fall { from { transform: translateY(-18px); opacity: 0; } 30% { opacity: 1; } to { transform: translateY(22px); opacity: 0; } } .flow { fill: none; stroke: var(--water2); stroke-width: 4; stroke-linecap: round; stroke-dasharray: 8 10; } #fig[data-step=\"2\"] .flow { animation: flow 1s linear infinite; } @keyframes flow { to { stroke-dashoffset: -18; } } #fig[data-step=\"3\"] .leakdrop { animation: leak 1.6s ease-in infinite; } .leakdrop:nth-child(2) { animation-delay: .5s !important; } .leakdrop:nth-child(3) { animation-delay: 1s !important; } @keyframes leak { from { transform: translate(0, 0); opacity: 1; } to { transform: translate(-26px, 10px); opacity: 0; } }","kinnor":":host { --str: #6B4A2B; --peg: #8B6B44; --wave: #C4532A; --wood2: #A87A45; --wood2-edge: #7A5530; --coin: #CDB57A; --coin-edge: #9C8348; --weight: #8D8374; } @media (prefers-color-scheme: dark) { :host { --str: #E3C9A0; --peg: #C9A271; --wave: #F0997B; --wood2: #B58A55; --wood2-edge: #E0BE8E; --coin: #B9A26A; --coin-edge: #E0CC92; --weight: #ABA290; } } .str { stroke: var(--str); stroke-width: 2.4; fill: none; } .env { fill: var(--wave); opacity: .18; } .sw-arc { fill: none; stroke: var(--wave); stroke-width: 2; } #fig[data-step=\"1\"] .sw-arc { animation: arc 1.6s ease-out infinite; transform-box: fill-box; transform-origin: left center; } .sw-arc:nth-child(2) { animation-delay: .5s !important; } .sw-arc:nth-child(3) { animation-delay: 1s !important; } @keyframes arc { from { opacity: .9; transform: scale(.6); } to { opacity: 0; transform: scale(1.3); } }","caesarea":":host { --sea2: #CFE0EA; --deep: #B5CEDD; --sand: #EADDBF; --land2: #E6DCC6; --coast2: #B9A27C; --conc: #A4A49C; --conc-edge: #6F6F6A; --form: #9C6B3C; --wave2: #3F78A8; --cryst: #3E9C8E; --pore: #E9F2F6; --lime: #F1EEE6; --ash: #8C8579; } @media (prefers-color-scheme: dark) { :host { --sea2: #1A2342; --deep: #222C52; --sand: #4A4560; --land2: #2A3050; --coast2: #6F6A8A; --conc: #6E6E78; --conc-edge: #A8A8B2; --form: #C9A271; --wave2: #85B7EB; --cryst: #84C9C0; --pore: #2E3A60; --lime: #D8D4CA; --ash: #9A938A; } } .wv { fill: none; stroke: var(--wave2); stroke-width: 2.2; stroke-linecap: round; } #fig[data-step=\"1\"] .wv { animation: surf 2s ease-in-out infinite; } .wv:nth-child(2) { animation-delay: .4s !important; } .wv:nth-child(3) { animation-delay: .8s !important; } @keyframes surf { from { transform: translateX(-10px); opacity: .3; } 50% { opacity: 1; } to { transform: translateX(14px); opacity: .2; } } #fig[data-step=\"4\"] .cr { animation: grow 2.4s ease-out both; transform-box: fill-box; transform-origin: center; } @keyframes grow { from { transform: scale(.1); opacity: 0; } to { transform: scale(1); opacity: 1; } } .seep { fill: none; stroke: var(--wave2); stroke-width: 2; stroke-dasharray: 4 6; } #fig[data-step=\"4\"] .seep { animation: seep 1.2s linear infinite; } @keyframes seep { to { stroke-dashoffset: -20; } } #fig[data-step=\"3\"] #pour { animation: pour 2.4s ease-in-out infinite; } @keyframes pour { 0% { transform: translateY(-16px); } 50% { transform: translateY(0); } 100% { transform: translateY(-16px); } }","papyrus":":host { --papy: #6E8B3D; --pith: #F3ECD6; --pith-edge: #B9A77A; --strip: #EADFC0; --strip2: #DCCB9C; --skin: #E9D7B9; --skin-edge: #A98B5E; --limew: #DCE6E3; --frame: #8B5E34; --cord: #6B5638; --thread: #A0522D; } @media (prefers-color-scheme: dark) { :host { --papy: #9DB868; --pith: #D8D0BC; --pith-edge: #9E8C6C; --strip: #CFC4A6; --strip2: #B8AA84; --skin: #CDBB9C; --skin-edge: #E0BE8E; --limew: #2E3A52; --frame: #C9A271; --cord: #B59A72; --thread: #E39B6C; } } #fig[data-step=\"2\"] #press { animation: down 2.4s ease-in-out infinite alternate; } @keyframes down { from { transform: translateY(-14px); } to { transform: translateY(0); } } #fig[data-step=\"4\"] #knife { animation: scrape 1.8s ease-in-out infinite alternate; } @keyframes scrape { from { transform: translateY(-16px); } to { transform: translateY(16px); } }","wineskin":":host { --wine: #6B1C2A; --wine-hi: #8E2C3D; --gas: #F1E6D2; --skin-new: #C38D5D; --skin-new-hi: #E3BB8E; --skin-new-edge: #8A5A33; --skin-new-far: #A3703F; --skin-new-in: #EAD3B5; --skin-old: #7D6451; --skin-old-hi: #9C826C; --skin-old-edge: #4A3628; --skin-old-far: #614B3B; --skin-old-in: #BCA992; --rope: #D2BE8F; --rope-edge: #9D8758; } @media (prefers-color-scheme: dark) { :host { --wine: #B04A5C; --wine-hi: #C9687A; --gas: #3B3550; --skin-new: #C99A6E; --skin-new-hi: #E6C49C; --skin-new-edge: #E2B78C; --skin-new-far: #9A7350; --skin-new-in: #5B4734; --skin-old: #8A7462; --skin-old-hi: #A48D79; --skin-old-edge: #C9B29C; --skin-old-far: #6A5848; --skin-old-in: #463A31; --rope: #D9C79C; --rope-edge: #B8A274; } } .sim .day { font-size: 13px; font-weight: 600; fill: var(--acc); } .sim .boom { font-size: 15px; font-weight: 700; fill: var(--bad); } .sim .bub { fill: #FFF3E2; opacity: .75; } @media (max-width: 560px) { .sim .day, .sim .boom { font-size: 19px; } #micro .nm { font-size: 26px; } #micro .gl { font-size: 21px; } }","millstone":":host { --sand: #D9C49A; --sand-hi: #E9D8B4; --sand-edge: #A88E5E; --sand-dot: #8F7A55; --basalt: #47423E; --basalt-hi: #5E5853; --basalt-edge: #26221F; --hole: #1B1816; --grain: #C9963E; --grain-edge: #8C6526; --flour: #F3E8D2; --flour-edge: #D8C7A6; --grit: #6F6556; --air: var(--leaf); } @media (prefers-color-scheme: dark) { :host { --sand: #C9B48A; --sand-hi: #DCC9A3; --sand-edge: #E6D3AC; --sand-dot: #7F6C4A; --basalt: #5A544F; --basalt-hi: #716A64; --basalt-edge: #A39A92; --hole: #141210; --grain: #D3A250; --grain-edge: #F0C987; --flour: #E9DCC2; --flour-edge: #B8A784; --grit: #5A5246; } } .sim .cnt { font-size: 13px; font-weight: 600; fill: var(--acc); } .sim .val { font-size: 13px; font-weight: 700; fill: var(--ink); } .sim .ex { font-size: 11px; fill: var(--ink3); } @media (max-width: 560px) { .sim .cnt, .sim .val { font-size: 19px; } .sim .ex { font-size: 16px; } #wear .nm { font-size: 24px; } #wear .gl { font-size: 19px; } }","murex":":host { --pot: #C98F5E; --pot-in: #9E6A44; --pot-edge: #7E4E2E; --pot-lid: #B07A4E; --liquid: #BDB64F; --liquid-hi: #D9D27A; --ray: #F6D27A; --sun: #F0B43C; --wool: #F4EEDF; --wool-edge: #B9AE94; --shell: #DCC7A6; --shell-edge: #8A7354; --shell-band: #B59872; } @media (prefers-color-scheme: dark) { :host { --pot: #B98256; --pot-in: #6E4A30; --pot-edge: #E2B48C; --pot-lid: #A06F47; --liquid: #B3AC4A; --liquid-hi: #CEC771; --ray: #F6D27A; --wool: #EDE6D6; --wool-edge: #8F8670; --shell: #CDB895; --shell-edge: #E7D3B1; --shell-band: #A88C66; } } .sim .smell { fill: none; stroke: var(--ink3); stroke-width: 2.4; stroke-linecap: round; } .sim .chipT { font-size: 12px; fill: var(--ink2); } @media (max-width: 560px) { .sim .chipT { font-size: 18px; } }","flatbread":":host { --dough: #E9D5AA; --dough-edge: #B99B62; --dough-raw: #EADFC4; --baked: #D6A055; --spot: #8A5A22; --bowl: #B9774A; --bowl-edge: #7E4E2E; --bowl-in: #8F5A36; --stone: #A9A39A; --stone-edge: #77716A; --ember: #E5702F; --steam: #9AA3AD; --yeast: #C98A3A; --lab: #6C8F4E; --bubble: #FFFFFF; } @media (prefers-color-scheme: dark) { :host { --dough: #D9C394; --dough-edge: #F0DDB4; --dough-raw: #DCD0B3; --baked: #CF9A4F; --spot: #6E4518; --bowl: #A86C43; --bowl-edge: #E2B48C; --bowl-in: #6E4A30; --stone: #8E887F; --stone-edge: #C9C2B8; --ember: #F08A48; --steam: #C3CAD2; --yeast: #E0A257; --lab: #97BE76; --bubble: #F4F1EA; } } .sim .cnt { font-size: 13px; font-weight: 600; fill: var(--acc); } .sim .tk { font-size: 11px; fill: var(--ink3); } .sim .ev { font-size: 11.5px; font-weight: 600; } @media (max-width: 560px) { .sim .cnt { font-size: 19px; } .sim .tk { font-size: 16px; } .sim .ev { font-size: 16px; } }","boat":":host { --ground: #EAE5DB; --leaf: #F7F4EE; --ink: #2A231C; --ink2: #62584B; --ink3: #8D8374; --rule: #D8CFC0; --gold: #B38B3D; --gold-lo: #8A6620; --acc: #A0522D; --plank: #E9C99A; --plank-edge: #B98A4E; --tenon: #F0997B; --tenon-edge: #C4532A; --peg: #854F0B; --tar: #5F5E5A; --water: #378ADD; --slot: #8B6B44; --serif: \"Gowun Batang\", \"Noto Serif KR\", \"Nanum Myeongjo\", serif; --sans: \"IBM Plex Sans KR\", \"Apple SD Gothic Neo\", \"Malgun Gothic\", \"Noto Sans KR\", sans-serif; } @media (prefers-color-scheme: dark) { :host { --ground: #11162C; --leaf: #181E38; --ink: #EAE3D3; --ink2: #ABA290; --ink3: #7E7767; --rule: #2B3254; --gold: #D3B067; --gold-lo: #D3B067; --acc: #E39B6C; --plank: #C9A271; --plank-edge: #E2BE8A; --tenon: #E58C6A; --tenon-edge: #F5B49A; --peg: #8A5518; --tar: #9A968C; --water: #85B7EB; --slot: #4A3418; color-scheme: dark; } } * { box-sizing: border-box; } html, body { margin: 0; background: var(--ground); color: var(--ink); font: 16px/1.75 var(--sans); word-break: keep-all; -webkit-font-smoothing: antialiased; } a { color: inherit; } .page { max-width: 760px; margin: 0 auto; padding: 18px 18px 56px; } .back { display: inline-block; margin-bottom: 18px; font: 500 14px var(--sans); color: var(--ink2); text-decoration: none; } .back:hover { color: var(--ink); text-decoration: underline; text-underline-offset: 3px; } .k { margin: 0 0 4px; font: 600 12.5px var(--sans); letter-spacing: .04em; color: var(--acc); } h1 { margin: 0 0 8px; font: 700 clamp(26px, 6vw, 34px)/1.3 var(--serif); } .lead { margin: 0 0 22px; font-size: 16.5px; color: var(--ink2); } .fig { background: var(--leaf); border: 1px solid var(--rule); border-radius: 14px; padding: 14px 14px 16px; } .fig svg { display: block; width: 100%; height: auto; } #up { transition: transform .6s ease; } #ten, #pegs, #tar, #water { transition: opacity .5s ease; } .legend { display: flex; flex-wrap: wrap; gap: 6px 16px; margin: 6px 2px 10px; font-size: 13px; color: var(--ink2); } .legend span { display: inline-flex; align-items: center; gap: 6px; } .sw { width: 12px; height: 12px; border-radius: 2px; display: inline-block; } .cap { margin: 0 2px 12px; min-height: 3.4em; font-size: 15.5px; } .steps { display: flex; flex-wrap: wrap; gap: 8px; } .steps button { font: 600 14px var(--sans); padding: 8px 14px; border-radius: 999px; border: 1px solid var(--rule); background: var(--ground); color: var(--ink); cursor: pointer; } .steps button[aria-pressed=\"true\"] { background: var(--acc); border-color: var(--acc); color: #fff; } .steps button:focus-visible, .back:focus-visible { outline: 2px solid var(--gold); outline-offset: 2px; } h2 { margin: 30px 0 6px; font: 700 20px/1.4 var(--serif); } p { margin: 0 0 12px; } .ref { font: 600 13px var(--sans); color: var(--gold-lo); } .note { margin-top: 26px; padding: 12px 14px; border-radius: 12px; background: var(--leaf); border: 1px solid var(--rule); font-size: 13.5px; color: var(--ink2); } @media (prefers-reduced-motion: reduce) { #up, #ten, #pegs, #tar, #water { transition: none; } }","fleece":":host { --sky: #1C2340; --dawn: #E9B07E; --star: #F6F1DF; --cloud: #8A91A6; --cloud-edge: #6B7286; --earth: #8A7556; --grass: #6F7F4A; --board: #A9825A; --board-edge: #6E5234; --wool: #F1EADB; --wool-edge: #B3A68D; --drop: #CBE9F6; --drop-edge: #5E9CBE; --heat: #F2A65E; --wind: #D5DAE4; } @media (prefers-color-scheme: dark) { :host { --sky: #11162B; --dawn: #C98E5E; --star: #F3EEDC; --cloud: #6E7489; --cloud-edge: #A3A9BC; --earth: #6E5D43; --grass: #59673A; --board: #8E6C49; --board-edge: #D3B48E; --wool: #E6DECD; --wool-edge: #F3EAD6; --drop: #BFE2F3; --drop-edge: #8CC4E0; --heat: #F5B577; --wind: #B9C0CE; } } .sim .tag { font-size: 12px; font-weight: 600; fill: var(--ink); } .sim .tagsub { font-size: 11px; fill: var(--ink2); } .sim .res { font-size: 13px; font-weight: 600; fill: var(--acc); } .sim .clk { font-size: 13px; font-weight: 600; fill: #F6F1DF; } .sim .skyt { font-size: 11.5px; fill: #E9E4D6; } .ctl.opts { gap: 14px; } .ctl.opts .pick { margin-left: 0; align-items: center; } .ctl.opts .pick > span { font-size: 13px; color: var(--ink2); margin-right: 2px; } @media (max-width: 560px) { .sim .tag { font-size: 17px; } .sim .tagsub { font-size: 15px; } .sim .res { font-size: 17px; } .sim .clk { font-size: 18px; } .sim .skyt { font-size: 15px; } }","silver":":host { --furnace: #2A211C; --ember: #F08A3C; --coal: #2E2723; --coal-edge: #8A4326; --ash: #E6E1D6; --ash-edge: #A39B8C; --ash-dot: #C9C1B1; --clay: #B07A52; --clay-edge: #7A4E30; --air: #F6EBD7; --litharge: #F3C65A; --litharge-edge: #C9862E; --soak: #C8B35C; --soak-dark: #3A2E28; --silver: #EEF1F4; --silver-edge: #8F99A3; --lead: #8E9196; --copper: #B8693A; } @media (prefers-color-scheme: dark) { :host { --furnace: #1E1714; --ember: #F29A52; --coal: #262020; --coal-edge: #9A4E2C; --ash: #D9D3C6; --ash-edge: #EFE8DA; --ash-dot: #BDB4A3; --clay: #A06E4A; --clay-edge: #D8A47C; --air: #F3E7D0; --litharge: #F5CB66; --litharge-edge: #E0A048; --soak: #BFA954; --soak-dark: #2F2520; --silver: #F1F4F7; --silver-edge: #A9B2BB; --lead: #9DA0A5; --copper: #C47A4A; } } .sim .tag { font-size: 12px; font-weight: 600; fill: #F6F1DF; } .sim .tagsub { font-size: 11px; fill: #E9E4D6; } .sim .clk { font-size: 13px; font-weight: 600; fill: #F6F1DF; } .sim .pan { font-size: 11.5px; fill: #E9E4D6; } .sim .pan b, .sim .panb { font-weight: 600; } .ctl.opts { gap: 14px; } .ctl.opts .pick { margin-left: 0; align-items: center; } .ctl.opts .pick > span { font-size: 13px; color: var(--ink2); margin-right: 2px; } @media (max-width: 560px) { .sim .tag { font-size: 17px; } .sim .tagsub { font-size: 15px; } .sim .clk { font-size: 18px; } .sim .pan { font-size: 15px; } }","incense":":host { --sky1: #F4D7A1; --sky2: #F8EBCF; --sun: #F3B73F; --wsky1: #BFCDD8; --wsky2: #E4EAEE; --cloud: #FFFFFF; --sand: #DCC59B; --sand-edge: #BFA676; --mat: #C9A65E; --mat-edge: #8F7234; --bark: #C49566; --bark2: #E6CEA8; --bark-edge: #8C6340; --cut: #5E3F26; --milk: #FCFAF3; --milk-edge: #CFC6B4; --tearS: #F0E1A0; --tearS-edge: #BFA250; --tearW: #DE9E77; --tearW-edge: #A35C3C; --room: #2B2420; --lime: #D6CBB2; --lime-edge: #9E927A; --soot: #3A302A; --coal: #2E2723; --coal-edge: #8A4326; --ember: #F08A3C; --amber: #E8A34A; --smoke: #F4F1EA; --wind: #CFD5DE; --dim: #1E1915; } @media (prefers-color-scheme: dark) { :host { --sky1: #D9BC85; --sky2: #E8D8B6; --sun: #F0B23C; --wsky1: #A9B8C4; --wsky2: #CBD4DA; --sand: #C9B286; --mat: #B8954F; --bark: #B5875A; --bark2: #D9C098; --room: #241E1B; --lime: #CFC3A9; --lime-edge: #E6DCC6; } } .sim .tag { font-size: 12px; font-weight: 600; fill: #F6F1DF; } .sim .tagsub { font-size: 11px; fill: #E9E4D6; } .sim .tagd { font-size: 12px; font-weight: 600; fill: #3A2E24; } .sim .tagsubd { font-size: 11px; fill: #5A4A3A; } .sim .clk { font-size: 13px; font-weight: 600; fill: #F6F1DF; } .sim .note { font-size: 11.5px; fill: #E9E4D6; } .ctl.opts { gap: 14px; } .ctl.opts .pick { margin-left: 0; align-items: center; } .ctl.opts .pick > span { font-size: 13px; color: var(--ink2); margin-right: 2px; } @media (max-width: 560px) { .sim .tag, .sim .tagd { font-size: 17px; } .sim .tagsub, .sim .tagsubd { font-size: 15px; } .sim .clk { font-size: 18px; } .sim .note { font-size: 15px; } }"}};
const picturePath=(url,base)=>{
 if(!url)return '';
 try{
  const u=new URL(url,base);
  if(u.protocol!=='https:'||u.username||u.password||!(/\.(?:webp|png|jpe?g|gif|avif)$/i.test(u.pathname)))return '';
  if(u.origin==='https://christculture.net'&&/^\/(assets|img|m\/media|exhibit\/art|media)\//.test(u.pathname))return u.pathname+u.search;
  if(u.origin==='https://upload.wikimedia.org'&&u.pathname.startsWith('/wikipedia/'))return u.href;
 }catch{}
 return '';
};
const textTags=new Set('section h3 p div img button output small a span label input b i figure figcaption'.split(' '));
const vectorTags=new Set('svg path text line ellipse circle title desc g rect defs pattern marker polyline use linearGradient stop animate clipPath polygon radialGradient'.split(' '));
const attrs=new Set(('class id role hidden aria-labelledby aria-label aria-hidden aria-live aria-pressed aria-describedby alt loading value for min max step '+
 'viewBox d opacity pathLength stroke-dasharray stroke-dashoffset stroke-linecap stroke-linejoin stroke-width transform direction text-anchor x y x1 y1 x2 y2 cx cy rx ry r width height patternTransform patternUnits markerHeight markerWidth orient refX refY points offset stop-opacity clipPathUnits').split(' '));
const vector='http://www.w3.org/2000/svg';
// Copy the current public diagram and controls, never script, raw HTML or event attributes.
function copyActivity(node,base,id){
 if(node.nodeType===3)return document.createTextNode(node.data);
 if(node.nodeType!==1)return null;
 const tag=node.localName,svg=node.namespaceURI===vector;
 if(!(svg?vectorTags:textTags).has(tag)||(id==='kinnor'&&node.matches('.ctl')))return null;
 if(tag==='animate'&&!['d','opacity'].includes(node.getAttribute('attributeName')))return null;
 const out=svg?document.createElementNS(vector,tag):document.createElement(tag);
 for(const {name,value} of node.attributes){
  if(attrs.has(name)||/^data-(?:observe|on|s|f|lead|season|seq|sky|wind|wine|cap|ray|sunbeam|spot|mars)$/.test(name))out.setAttribute(name,value);
  else if(['stroke','fill','clip-path','marker-end','stop-color'].includes(name)&&/^(?:url\(#[\w-]+\)|[\w#.-]+|var\(--[\w-]+\))$/.test(value))out.setAttribute(name,value);
  else if(tag==='use'&&name==='href'&&/^#[\w-]+$/.test(value))out.setAttribute(name,value);
  else if(tag==='animate'&&['attributeName','dur','repeatCount','values'].includes(name))out.setAttribute(name,value);
  else if(name==='style'&&/^[\w\s.%#;():-]+$/.test(value)&&!/(?:url|image|\battribute)\s*\(/i.test(value)){
   for(const v of value.split(';')){
    const [k,s]=v.split(':');
    if(s&&/^(?:background|opacity|fill|border|width|height|border-radius)$/.test(k.trim()))out.style.setProperty(k.trim(),s.trim());
   }
  }
 }
 if(tag==='button')out.type='button';
 if(tag==='input')out.type='range';
 if(tag==='img'){
  const src=picturePath(node.getAttribute('src'),base);
  if(!src)return null;
  out.src=src;
 }
 if(tag==='a'){
  const path=node.getAttribute('href')||'';
  if(picturePath(path,base))return null;
  try{
   const u=new URL(path,base);
   if(u.protocol!=='https:'||u.origin!=='https://christculture.net'||!u.pathname.startsWith('/science-labs/'))return null;
   out.href=u.pathname;out.target='_blank';out.rel='noopener noreferrer';
  }catch{return null}
 }
 for(const child of node.childNodes){
  const copy=copyActivity(child,base,id);if(copy)out.append(copy);
 }
 if(id==='steno'&&node.matches('.core')){out.removeAttribute('aria-labelledby');out.setAttribute('aria-label','지층 순서 맞히기')}
 return out;
}
const localHref=(href,base,book)=>{
 try{
  const url=new URL(href,base);
  if(url.protocol!=='https:')return '';
  if(url.hostname==='christculture.net'){
   const card=url.hash.match(/(?:[?&])focus=([-\w]+)/);
   if(card)return '#c-'+card[1];
   const path=url.pathname.replace(/\.html$|\/$/i,'');
   if((!path||path==='/index')&&/^#(?:home|hub|c-[a-z0-9-]+)$/.test(url.hash))return url.hash;
   if(path.startsWith('/deep/')){
    const found=Object.keys(book?.deep||{}).find(k=>'/'+book.deep[k].replace(/\.html$/i,'')===path);
    if(found)return '#deep-'+found;
   }
   if(path==='/study'||path==='/study/index')return '#hall-people';
   for(const h of book?.halls||[]){
    const found=h.items.find(x=>new URL(x.url,base).pathname.replace(/\.html$|\/$/i,'')===path);
    if(found)return '#exhibit-'+found.id;
   }
  }
  return url.href;
 }catch{return '';}
};
function parse(text){
 const t=document.createElement('template');
 t.innerHTML=text;
 return t.content;
}
const part='figure.fig,.ns-observe,.core';

function validate(root,type){
 if(!root||!txt(root,'h1'))return false;
 if(type==='arch')return !!txt(root,'main .lead')&&!!q(root,'main h2');
 if(type==='people')return !!q(root,'.ns-essay-sec')&&!!txt(root,'.ns-lead-box p');
 if(type==='rest')return !!q(root,'.drawer .psg');
 return !!q(root,'main p');
}
function makeReader(ctx,page) {
 const {id,item,E}=ctx;
 const type=item.hall, people=type==='people',rest=type==='rest',arch=type==='arch';
 const canonical=new URL(item.path,'https://christculture.net/').href;
 if(!canonical.startsWith('https://christculture.net/'))throw Error('전시 주소를 확인해 주세요.');
 const title=txt(page,'h1') || item.title || item.name;
 const name=item.label||hallNames[type]||'전시관';
 const collection=hallNames[type]||'';
 const used=new Set();
 const currentLabs=many(page,part);
 const introArt=many(page,'.ns-hero .ns-plate-fig').filter(el=>q(el,'img'));
 const labStyles=(people?labs['study-activities']:labs.explain+(q(page,'script[src*="scene.js"]')?labs.scene:'')+(labs.local[id]||''))+labs.mobile;
 const extras=id==='sinai'?'<p>'+E(txt(page,'.cap p:last-of-type'))+'</p>':'';

 const local=(url,content,cls='')=>{
  const path=localHref(url,canonical,ctx.IX);
  if(!path)return content;
  return '<a class="'+cls+'" href="'+E(path)+'"'+(path[0]==='#'?'':' target="_blank" rel="noopener noreferrer"')+'>'+content+'</a>';
 };
 function media(img,caption,lazy=true){
  const u=picturePath(img?.getAttribute('src'),canonical);
  if(!u)return caption?'<figure class="hx-art hx-caption"><figcaption>'+caption+'</figcaption></figure>':'';
  if(used.has(u))return '';
  used.add(u);
  const alt=img.getAttribute('alt')||title;
  const full=picturePath(img.getAttribute('data-full'),canonical);
  const fallback=full&&full!==u?' data-full="'+E(full)+'"':'';
  return '<figure class="hx-art"><button class="hx-zoom" type="button" data-hx-img aria-label="'+E(alt+' 크게 보기')+'"><img'+(lazy?' loading="lazy"':'')+' decoding="async" src="'+E(u)+'"'+fallback+' alt="'+E(alt)+'"><span aria-hidden="true"><svg width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><circle cx="10" cy="10" r="7"/><path d="m15.5 15.5 6 6M7 10h6m-3-3v6"/></svg></span></button><figcaption>'+(caption||E(alt))+'</figcaption></figure>';
 }
 function visual(el,lazy=true){
  const img=q(el,'img'),cap=q(el,'figcaption');
  let description=body(cap);
  const path=picturePath(img?.getAttribute('src'),canonical);
  if(path&&el.matches('.obs-evidence')){
   const other=introArt.find(e=>picturePath(q(e,'img')?.getAttribute('src'),canonical)===path);
   if(other)description+='<small>'+body(q(other,'figcaption'))+'</small>';
  }
  const source=q(el,'.miss a')?.getAttribute('href');
  if(source&&!q(cap,'a'))description+='<small>'+local(source,'사진 원본 보기')+'</small>';
  return media(img,description,lazy);
 }
 function body(node) {
  return Array.from(node?.childNodes||[]).map(present).join('').trim();
 }
 function present(node) {
  if(node.nodeType===3)return E(node.textContent.replace(/\s*[↗→]\s*$/,''));
  if(node.nodeType!==1)return '';
  const tag=node.localName;
  if(node.matches('style,iframe,script,svg,object,template,noscript,dialog,nav,video,audio,form,input,select,button,img,canvas,.ns-cinema,.ns-hero,.ns-pager,.clip,.miss,.back,.k,.lead,h1,.ns-drawer-hint,.obj-film'))return '';
  if(node.matches('.mobile-scene'))return '';
  if(node.matches('section[aria-labelledby="film-title"]')){
   const clips=many(node,'.obj-film figcaption');
   if(!clips.length)return '';
   return '<details><summary>PC 전시의 영상 해설</summary>'+clips.map(c=>'<p>'+body(c)+'</p>').join('')+local(canonical,'PC 전시에서 영상 보기')+'</details>';
  }
  if(node.matches(part)){
   const i=currentLabs.indexOf(node);
   if(i>=0)return '<div class="hx-live" data-hx-slot="'+i+'"></div>';
   return many(node,'p[data-cap],.ns-observe>p').map(present).join('');
  }
  if(node.matches('.qs')){
   return many(node,'[data-q]').map(btn=>{
    const template=page.getElementById(btn.getAttribute('data-q'));
    if(!template?.content)return '';
    return '<details><summary>'+E(txt(btn,'b')||btn.textContent.trim())+'</summary>'+body(template.content)+'</details>';
   }).join('');
  }
  if(tag==='br'||tag==='hr')return '<'+tag+'>';
  if(tag==='figure')return visual(node);
  const inside=body(node);
  if(!inside)return '';
  if(tag==='a'){
   // A direct document navigation cannot display protected site media.
   // The figure above provides the same enlargement in an image dialog.
   const file=picturePath(node.getAttribute('href'),canonical);
   if(file.startsWith('/'))return /크게 보기/.test(node.textContent)?'':inside;
   if(node.classList.contains('try'))return local(node.getAttribute('href'),inside+'<small>기존 사이트에서 열기</small>','hx-external');
   return local(node.getAttribute('href'),inside);
  }
  if(!allowedTags.has(tag))return inside;
  const cls=Array.from(node.classList).filter(x=>allowedStyles.has(x)).map(x=>'hx-'+x);
  const mark='<'+tag+(cls.length?' class="'+cls.join(' ')+'"':'')+'>'+inside+'</'+tag+'>';
  if(tag==='table')return '<div class="hx-table" tabindex="0" role="region" aria-label="자료 표, 가로로 이동 가능">'+mark+'</div>';
  return mark;
 }
 const route='#hall-'+type;
 const cover=people&&introArt.length?visual(introArt[0],false):
   rest&&q(page,'img.art')?media(q(page,'img.art'),body(q(page,'.credit')),false):'';
 const meta=id==='sinai'?'남부 시나이':people?txt(page,'.ns-hero .ns-eyebrow'):rest?txt(page,'.cap .k'):txt(page,'main .k').split('·').slice(1).join('·').trim();
 const deck=id==='sinai'?'라하 평원에서 제벨 무사 쪽을 바라본 풍경을 떠올리며 말씀을 읽어 보세요.':people?txt(page,'.ns-hero .ns-sub'):rest?txt(page,'.cap p:last-of-type'):txt(page,'main .lead');
 const intro=people?body(q(page,'.ns-lead-box')):'';
 const slots=currentLabs.length;
 const switches=people?'<button type="button" data-hx-easy aria-pressed="'+Boolean(ctx.kid)+'"><span class="switch" aria-hidden="true"></span>쉬운 말로 읽기</button>':'';
 const jumps=slots||people?'<div class="hx-tools">'+switches+(slots?'<button type="button" data-hx-target="lab">'+(people?'관찰 활동':slots===1?'그림으로 체험하기':'체험 '+slots+'가지')+'</button>':'')+(people?'<button type="button" data-hx-target="sources">원문과 자료</button>':'')+'</div>':'';
 let main='';
 if(people){
  const chapters=many(page,'.ns-essay-sec');
  const article=chapters.map(present).join('');
  const extra=introArt.map(el=>visual(el)).join('');
  main=cover+'<div class="hx-intro">'+intro+'</div>'+article+extra+present(q(page,'.ns-reflect-sec'));
 }else if(rest){
  const passages=many(page,'.dr-body .psg');
  const picture=id==='sinai'?sinai():cover;
  main=picture+'<div class="hx-psgs"><p class="hx-ns-eyebrow">함께 읽기</p><h2>'+E(txt(page,'.dr-hd h2'))+'</h2><p>'+E(txt(page,'.dr-hd div p:last-child'))+'</p><div class="hx-pass-buttons" aria-label="성경 구절 선택">'+passages.map((s,i)=>'<button type="button" data-hx-page="'+i+'" aria-pressed="'+(i===0)+'">'+E(txt(s,'.ref'))+'</button>').join('')+'</div>'+
   passages.map((s,i)=>'<section class="hx-passage" data-hx-pass="'+i+'" '+(i?'hidden':'')+'>'+body(s)+'</section>').join('')+'</div>'+
   (id==='sinai'?'<details><summary>기존 전시의 지형과 별 자료</summary>'+extras:'')+present(q(page,'.dr-body .about'))+(cover?'':present(q(page,'.dr-body .credit')))+(id==='sinai'?'</details>':'');
 }else main=body(q(page,'main'));
 const html='<article class="wrap page narrow reader hx hx-'+E(type)+'" data-easy="'+Boolean(ctx.kid)+'"><header class="hx-head">'+
 '<p class="crumb">'+(arch?'':E(collection)+' <span>·</span> ')+E(meta||name)+'</p>'+
 '<h1>'+E(title)+'</h1>'+(deck?'<p class="hx-deck">'+E(deck)+'</p>':'')+jumps+'</header><div class="hx-body">'+main+
 '</div><footer class="hx-end"><a class="btn" href="'+E(route)+'">'+E(name)+' 목록</a><a class="btn pale" href="'+E(canonical)+'" target="_blank" rel="noopener noreferrer">PC 원문 보기</a></footer>'+
 '<dialog class="hx-dialog" aria-label="그림 크게 보기"><button type="button" data-hx-close>닫기</button><div></div><p></p></dialog></article>';
 return {html,live:true,mount(mainRoot){
  const root=q(mainRoot,'.hx');
  if(!root)return;
  // The original activities carry their own contrast and diagram colours.
  // Switch those rules with the book without replacing any activity state.
  const labSheets=[];
  function labTheme(){
   const dark=document.documentElement.dataset.bookTheme==='dark';
   const css=labStyles.replace(/@media\s*\(prefers-color-scheme:\s*dark\)/gi,dark?'@media all':'@media not all');
   const palette=dark
    ? ':host{color-scheme:dark;--ground:#101d30;--leaf:#17283e;--ink:#faf5e9;--ink2:#c6cfde;--ink3:#bac6d6;--rule:#43536a;--gold:#f1cb88;--gold-lo:#f1cb88;--acc:#f1d19a}.steps button[aria-pressed=true],.try{color:#122139}'
    : ':host{color-scheme:light}';
   for(const sheet of labSheets)sheet.textContent=css+(people?'':palette);
  }
  const labRoots=many(root,'[data-hx-slot]').map(host=>{
   const n=Number(host.dataset.hxSlot);
   const r=host.attachShadow({mode:'open'});
   const style=document.createElement('style');
   if(window.CCBookTheme)labSheets.push(style);
   else style.textContent=labStyles;
   r.append(style,copyActivity(currentLabs[n],canonical,id));
   return r;
  });
  if(labRoots.length){
   if(labSheets.length){
    labTheme();
    document.addEventListener('bookthemechange',labTheme);
   }
   try{setupLab(id,labRoots);}catch(e){
    for(const r of labRoots){
     const a=document.createElement('a');a.href=canonical;a.target='_blank';a.rel='noopener noreferrer';a.textContent='기존 사이트에서 이 활동 보기';r.replaceChildren(a);
    }
   }
  }
  for(const img of many(root,'.hx-zoom img')){
   const failed=()=>{
    const alt=img.dataset.full;
    if(alt){delete img.dataset.full;img.src=alt;return}
    const button=img.closest('button');button.hidden=true;
    button.nextElementSibling.prepend('사진을 불러오지 못했어요. ');
   };
   img.addEventListener('error',failed);
   if(img.complete&&!img.naturalWidth)failed();
  }
  root.addEventListener('click',ev=>{
   const btn=ev.target.closest('button');
   if(!btn||!root.contains(btn))return;
   const d=btn.dataset;
   if('hxEasy' in d){
    root.dataset.easy=String(root.dataset.easy!=='true');
    btn.setAttribute('aria-pressed',root.dataset.easy);
   }else if(d.hxTarget){
    const isLab=d.hxTarget==='lab';
    const t=q(root,isLab?'[data-hx-slot]':'.hx-ns-reflect-sec details');
    if(t){if(!isLab)t.open=true;t.tabIndex=-1;t.focus({preventScroll:true});t.scrollIntoView({block:'start'});}
   }else if('hxPage' in d){
    many(root,'[data-hx-pass]').forEach(p=>p.hidden=p.dataset.hxPass!==d.hxPage);
    many(root,'[data-hx-page]').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));
   }else if('hxImg' in d){
    const dlg=q(root,'.hx-dialog'),img=q(btn,'img');
    const zoom=img.cloneNode();zoom.loading='eager';
    if(img.dataset.full){
     zoom.src=img.dataset.full;
     zoom.addEventListener('error',()=>zoom.src=img.src,{once:true});
    }
    q(dlg,'div').replaceChildren(zoom);
    q(dlg,'p').textContent=btn.nextElementSibling.textContent;
    dlg.showModal();
   }else if('hxClose' in d)q(root,'.hx-dialog').close();
   else if('hxSky' in d){const pause=btn.getAttribute('aria-pressed')!=='true';btn.setAttribute('aria-pressed',String(pause));btn.textContent=pause?'별 움직이기':'별 멈추기';q(root,'.hx-sky').classList.toggle('hx-paused',pause);}
  });
  const dialog=q(root,'.hx-dialog');dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
  return ()=>document.removeEventListener('bookthemechange',labTheme);
 }};
}
async function render(ctx){
 if(!/^[a-z0-9-]+$/i.test(ctx.id))throw Error('전시 주소를 확인해 주세요.');
 const page=parse(await ctx.fetchText(ctx.item.path));
 if(!validate(page,ctx.item.hall))throw Error('전시 내용을 불러올 수 없어요.');
 return makeReader(ctx,page);
}
window.HallReader={render};
function sinai(){
 let seed=137;
 const random=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
 let stars='';
 for(let i=0;i<1640;i++){
  const x=(random()*1180-190).toFixed(1),y=(random()*1100-295).toFixed(1),r=(.22+Math.pow(random(),8)*1.75).toFixed(1);
  stars+='<circle cx="'+x+'" cy="'+y+'" r="'+r+'" opacity="'+(.4+random()*.6).toFixed(2)+'"/>';
 }
 const ridge=(data,color)=>{
  let path='M0 538';
  for(let i=0;i+1<data.length;i++){
   const [x,y]=data[i],[bx,by]=data[i+1];
   const steps=Math.ceil((bx-x)/4);
   for(let j=0;j<steps;j++){const t=j/steps;path+='L'+Math.round(x+(bx-x)*t)+' '+Math.round(y+(by-y)*t+random()*8);}
  }
  return '<path fill="'+color+'" d="'+path+'L800 '+data.at(-1)[1]+'V540H0Z"/>';
 };
 const image='<svg viewBox="0 0 800 536" role="img" aria-label="바위산 위에 별빛이 흐르는 시나이 광야 상상도"><defs><linearGradient id="hxAtmos" x1="0%" x2="0%" y1="0%" y2="100%"><stop stop-color="#070e24"/><stop offset=".5" stop-color="#233d63"/><stop offset=".79" stop-color="#bc8f79"/><stop offset="1" stop-color="#ffce95"/></linearGradient><radialGradient id="hxCloud"><stop stop-color="#7598bc" stop-opacity=".34"/><stop offset="1" stop-color="#a7b0d2" stop-opacity="0"/></radialGradient></defs><rect width="800" height="536" fill="url(#hxAtmos)"/><g class="hx-stars"><ellipse fill="url(#hxCloud)" rx="112" ry="600" cx="340" cy="250" transform="rotate(35 340 250)"/><g fill="#fffaec">'+stars+'</g></g>'+
 ridge([[0,338],[120,367],[209,347],[340,387],[432,329],[485,342],[510,305],[560,314],[580,281],[631,254],[648,280],[669,272],[705,321],[800,286]],'#575474')+
 ridge([[0,280],[58,302],[72,294],[166,345],[210,337],[339,400],[458,374],[487,327],[500,363],[591,324],[665,351],[720,302],[800,339]],'#383751')+
 ridge([[0,438],[126,398],[229,432],[320,392],[398,425],[490,403],[551,424],[651,364],[692,363],[756,316],[800,277]],'#222942')+
 ridge([[0,323],[73,351],[140,418],[228,426],[298,470],[440,454],[530,483],[588,442],[615,465],[735,414],[800,403]],'#111826')+'</svg>';
 return '<figure class="hx-sky">'+image+'<button type="button" data-hx-sky aria-pressed="false">별 멈추기</button><figcaption>모바일용 상상도입니다. 실제 지형과 별의 위치는 기존 전시에서 확인할 수 있어요.</figcaption></figure>';
}

})();
