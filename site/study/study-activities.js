// 여섯 서재의 그림, 영상, 관찰 활동
(() => {
  'use strict';
  const story = document.querySelector('.ns-story');
  if (!story) return;
  const clip = story.querySelector('video');
  const tabs = Array.from(story.querySelectorAll('[data-plate-tab]'));
  // 선택 패널 표시는 night-study.js에서 처리한다.
  tabs.forEach((tab,i) => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.tabIndex = (t === tab ? 0 : -1));
      if (tab.dataset.plateTab !== 'clip') clip.pause();
    });
    tab.addEventListener('keydown', e => {
      const idx = {ArrowLeft:(i+tabs.length-1)%tabs.length, ArrowRight:(i+1)%tabs.length, Home:0, End:tabs.length-1}[e.key];
      if (!Number.isInteger(idx)) return;
      e.preventDefault();
      tabs[idx].focus();
      tabs[idx].click();
    });
  });
  document.querySelectorAll('[data-open-cinema]').forEach(btn => btn.addEventListener('click', () => clip.pause()));
  const notes = story.querySelector('details');
  const openNotes = () => {
    if (location.hash === '#sources' && notes) notes.open = true;
  };
  openNotes();
  window.addEventListener('hashchange', openNotes);
  story.querySelector('a[href="#sources"]').addEventListener('click', () => notes.open = true);
  const box = story.querySelector('[data-observe]');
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
})();
