// 직접 가 보기 · go-visit.js
// 2026-12-15 · 홍지훈 요청(15:28 "직접 보고 흥미를 느낀 곳들을 직접 가본다는 체험이 있어야 더 뜻 깊게 다가올 것 같아서요" · 15:58 '넵 좋습니다')
// - 카드의 '알고 보면'(만든 이의 한마디) 아래에, 이 카드와 이어지는 장소를 보여 줘요.
//   누르면 '그림과 질문 노트'(note.christculture.net)의 준비 노트가 열려요: 지도, 여는 때, 아이와 찾아볼 것.
// - 여는 때나 주소는 여기 적지 않아요. 두 곳에 적으면 한쪽이 낡아서, 준비 노트 한 곳에서만 고쳐요.
// - 어느 카드가 어느 곳으로 이어지는지는 그림과 질문 노트의 feel-places.js(meet)와 짝이에요. 곳을 더하면 두 파일을 함께 고쳐 주세요.
// - 이어지는 곳이 없는 카드에는 아무것도 나오지 않아요(만든 이의 한마디 editor-notes.js와 같은 방식).
(() => {
  'use strict';
  const HOME = 'https://note.christculture.net/feel.html#place-';
  // 곳 이름표: 주소 이름 → [이름, 지역]
  const PLACES = {
    jeongdong: ["정동제일교회와 정동길", "서울 중구"],
    myeongdong: ["명동대성당", "서울 중구"],
    history: ["한국기독교역사문화관", "서울 은평구"],
    yanghwajin: ["양화진외국인선교사묘원", "서울 마포"],
    anglican: ["대한성공회 서울주교좌성당", "서울 중구"],
    seosomun: ["서소문성지역사박물관", "서울 중구"],
    jeoldusan: ["절두산 순교성지", "서울 마포구"],
    soongsil: ["숭실대 한국기독교박물관", "서울 동작구"],
    bskorea: ["대한성서공회 성경 전시실", "서울 서초구"],
    stnicholas: ["한국정교회 성 니콜라스 대성당", "서울 마포"],
    underwood: ["연세대 언더우드가 기념관", "서울 서대문구"],
    ganghwa: ["대한성공회 강화성당", "인천 강화"],
    gongseri: ["아산 공세리성당", "충남 아산"],
    solmoe: ["당진 솔뫼성지", "충남 당진"],
    haemi: ["서산 해미국제성지", "충남 서산"],
    jeondong: ["전주 전동성당", "전북 전주"],
    geumsan: ["김제 금산교회", "전북 김제"],
    chimyeong: ["전주 치명자산 성지", "전북 전주"],
    dudong: ["익산 두동교회 옛 예배당", "전북 익산"],
    yangnim: ["광주 양림동 선교사 마을과 묘지", "광주 남구"],
    sorokdo: ["고흥 소록도 한센병박물관", "전남 고흥"],
    aeyang: ["여수 손양원목사순교기념관", "전남 여수"],
    gongsaeng: ["목포 공생원", "전남 목포"],
    gyesan: ["대구 계산성당", "대구 중구"],
    cheongna: ["동산 청라언덕", "대구 중구"],
    kwon: ["권정생동화나라", "경북 안동"],
    isidore: ["제주 새미은총의동산", "제주 한림"],
    macau: ["마카오 성 바울 성당 유적", "마카오"],
    colmar: ["콜마르 운터린덴 미술관", "프랑스"],
    potsdam: ["포츠담 상수시 궁전 회화관", "독일"],
    sagrada: ["사그라다 파밀리아", "스페인 바르셀로나"]
  };
  // 카드 번호(id) → 이어지는 곳
  const CARDS = {
    "kp-jeongdong": ["jeongdong"],
    "kc-myeongdong": ["myeongdong"],
    "km-history": ["history"],
    "kor-hulbert": ["yanghwajin"],
    "kp-anglican": ["anglican"],
    "ks-seosomun": ["seosomun"],
    "ks-jeoldusan": ["jeoldusan"],
    "km-soongsil": ["soongsil"],
    "km-bskorea": ["bskorea"],
    "ic-iconostasis": ["stnicholas"],
    "kch-underwood": ["underwood"],
    "kp-ganghwa": ["ganghwa"],
    "kc-gongseri": ["gongseri"],
    "ks-solmoe": ["solmoe"],
    "ks-haemi": ["haemi"],
    "kc-jeondong": ["jeondong"],
    "kch-geumsan": ["geumsan"],
    "kl-chimyeong": ["chimyeong"],
    "kch-dudong": ["dudong"],
    "kl-seoseopyeong": ["yangnim"],
    "kor-sorokdo": ["sorokdo"],
    "kl-sonyangwon": ["aeyang"],
    "kl-yunhakja": ["gongsaeng"],
    "kc-gyesan": ["gyesan", "cheongna"],
    "kor-kwon": ["kwon"],
    "kor-mcglinchey": ["isidore"],
    "ms-macau": ["macau", "solmoe"],
    "ren-isenheim": ["colmar"],
    "bq-thomas": ["potsdam"],
    "sf-sagrada": ["sagrada"],
    "art-kisan": ["jeongdong", "soongsil"],
    "aa-leenamgyu": ["myeongdong"],
    "kb-ross": ["history", "bskorea"],
    "kl-seal": ["yanghwajin"],
    "dis-pilgrim": ["soongsil"],
    "kb-lee": ["bskorea"],
    "kb2-1911": ["bskorea"],
    "song-byzantine": ["stnicholas"],
    "adv-nicholas": ["stnicholas"],
    "el-yundongju": ["underwood"]
  };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  if (!document.getElementById('gv-style')) {
    const st = document.createElement('style');
    st.id = 'gv-style';
    st.textContent = '.gv-box{margin:18px 0 8px}'
      + '.gv-row{display:flex;align-items:center;gap:12px;min-height:64px;margin:0 0 8px;padding:12px 16px;border:1px solid var(--rule);border-radius:12px;background:var(--leaf);color:var(--ink);text-decoration:none}'
      + '.gv-row:hover{border-color:var(--gold)}'
      + '.gv-row svg{flex:none;color:var(--gold-lo)}'
      + ':root[data-theme="dark"] .gv-row svg{color:var(--gold)}'
      + '@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .gv-row svg{color:var(--gold)}}'
      + '.gv-row span{flex:1;min-width:0}'
      + '.gv-row b{display:block;font:700 16px/1.5 var(--sans)}'
      + '.gv-row small{display:block;font:14px/1.5 var(--sans);color:var(--ink2)}'
      + '.gv-row i{flex:none;font:20px/1 var(--sans);color:var(--ink3)}';
    document.head.appendChild(st);
  }
  const PIN = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/></svg>';
  window.goVisit = (id, box) => {
    if (!box) return;
    const list = (CARDS[id] || []).filter(p => PLACES[p]);
    box.innerHTML = list.length ? `<section class="gv-box"><p class="rub">직접 가 보기</p>${list.map(p =>
      `<a class="gv-row" href="${HOME}${p}" target="_blank" rel="noopener">${PIN}<span><b>${esc(PLACES[p][0])}</b><small>${esc(PLACES[p][1])} · 지도, 여는 때, 아이와 찾아볼 것</small></span><i aria-hidden="true">›</i></a>`).join('')}</section>` : '';
  };
  // 이 파일이 카드보다 늦게 불렸으면(주소로 카드를 바로 열었을 때) 열린 카드에 채워 줘요
  const slot = document.getElementById('gvSlot'), m = decodeURIComponent(location.hash.slice(1)).match(/^c-(.+)$/);
  if (slot && m && !slot.innerHTML) window.goVisit(m[1], slot);
})();
