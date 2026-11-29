/* ============================================================================
   별과 모닥불 사이 (bible-journey) · 사이트 설정 파일
   ----------------------------------------------------------------------------
   이름·소개·운영자·이웃 생태계 사이트 주소를 바꿀 때는 이 파일만 고치면 됩니다.
   ============================================================================ */
window.BIBLE_JOURNEY_SITE = {
  title: "별과 모닥불 사이",
  subtitle: "3천 년 전 바람과 식탁을 걷는 성경 시간 여행",
  eyebrow: "고대 유목민과 마을 사람들의 오감 생활사 · 전권 여행서",
  operator: "지훈",
  contact: "askjihun@gmail.com",
  defaultTheme: "night", // "night" (밤하늘 남색) | "hearth" (모닥불 등불) | "parchment" (양피지 낮빛)

  // 공식 배포 생태계 주소
  ecosystem: {
    cardbook: {
      name: "처음 만나는 기독교 문화",
      badge: "문화 카드책",
      url: "../",
      localPrefix: "../"
    },
    vcs: {
      name: "그림으로 읽는 성경",
      badge: "VCS 미술 전시",
      url: "https://hunj08423-debug.github.io/vcs-ko/",
      localPrefix: "/vcs-ko/"
    },
    hun: {
      name: "그림과 질문 노트",
      badge: "그림과 질문 노트",
      url: "https://hunj08423-debug.github.io/hun/",
      localPrefix: "/hun/"
    }
  },

  // 8767 통합 게이트웨이 포트에서 열었을 때 로컬 이웃 사이트로 바로 건너갈지 자동 감지
  preferLocalGatewayOnPort: "8767",

  // 3층 구조 제3층: 저작권 무결 공식 성경 읽기 직행 링크 생성기
  officialBible: {
    // 대한성서공회 성경 읽기 (개역개정·새번역·공동번역·새한글 비교 읽기 지원, 66권)
    bskoreaUrl(bookCode, chapter) {
      return `https://bible.bskorea.or.kr/bible/NKRV/${bookCode}.${chapter}`;
    },
    // 한국천주교주교회의(CBCK) 공식 가톨릭 성경 읽기 (제2경전 포함 73권 전권 지원)
    catholicUrl(cbckSlug, chapter) {
      return `https://bible.cbck.or.kr/Knb/${encodeURIComponent(cbckSlug)}/${chapter}`;
    },
    // 가톨릭 굿뉴스 성경 읽기 보조 직행 주소 (권 코드 m, 장 번호 n)
    goodNewsCatholicUrl(mariaCode, chapter) {
      return `https://maria.catholic.or.kr/bible/read/bible_read.asp?m=${mariaCode}&n=${chapter}`;
    }
  }
};
