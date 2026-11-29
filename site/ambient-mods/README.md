# `ambient-mods/` — 비침습 박물관 도록형 보조효과 모듈

본 모듈은 `bible-journey`의 기존 66권 1,189장 본문 JSON, 핵심 레이아웃 CSS(`site/css/journey.css`), 기존 스크립트(`site/js/*.js`, `tools/validate_docents.py`)를 **단 1줄도 수정하지 않고** 시대 공기 루프·저채도 종이 색온도·고대 원어 필사기·고대 해시계 및 세차 보정 밤하늘 탐색기를 결합하는 격리 패키지입니다.

## 디렉터리 구성

- `media/`: `tools/compress_ambient.py`로 자동 경량화된 무음(`-an`), `1280x720` (`720p`), `24fps`, VP9 `.webm` (`1.5MB` 이하) 4종 및 첫 프레임 정적 포스터 `.webp` 4종
- `data/`
  - `journey-ambient-map.json`: 66권 1,189장 전수 구간 규칙(`R01`~`R34`), 15개 거점 장(`MS01`~`MS15`), WCAG AAA 저채도 종이/잉크 팔레트 4종
  - `lexicon-trace.json`: 제2성전기 무모음 히브리·아람 자모 및 고대 파피루스 대문자 그리스어 필사 데이터 17선
  - `ancient-sky.json`: 기원전 750년 / 기원후 30년 세차 보정 천문 카탈로그, 부정시법 해시계 프로필, 7개 거점 천문 씬, 시간대별 색온도 HEX
- 런타임 모듈
  - `ambient-init.js`: 단일 비침습 부트스트래퍼
  - `ambient-engine.js`: 다층 읽기 뷰 연동, 권역 연속성 유지(`<video>`·오디오 무재로딩), `IntersectionObserver` 및 단일 활성 미디어 가드레일
  - `ambient-audio.js`: Web Audio 절차적 바람·물결·등잔 환경음 (기본 음소거, 토글 클릭 시에만 `1.5초` 페이드인)
  - `word-tracer.js`: 거점 장 하단 여백 원어 필사 `<canvas>` 위젯 (내부 설명 텍스트 `0건`, 하단 `.ambient-caption` 분리)
  - `sundial-sky.js`: 거점 장 하단 여백 해시계·밤하늘 `<svg>` 슬라이더 (내부 `<text>` 요소 `0건`, 하단 `.ambient-caption` 분리)
  - `ambient.css`: WCAG AAA 저채도 종이 색온도 및 `prefers-reduced-motion: reduce` 정적 포스터 대체 스타일

## 실행 및 검증 명령어

```powershell
# 1) 원본 MP4 4종 -> 720p 24fps 무음 VP9 .webm (<=1.5MB) & .webp 변환
.\.venv\Scripts\python.exe tools\compress_ambient.py

# 2) 기획 데이터 3종 병합·고증 정제 재생성
.\.venv\Scripts\python.exe tools\build_ambient_data.py

# 3) 전권 1,189장 매핑·원어 고증·미디어 용량·가드레일 무결성 검증
.\.venv\Scripts\python.exe tools\check_ambient.py

# 4) 기존 site/ 파일 무수정(0 byte 변경) 메모리 주입 로컬 프리뷰 서버 기동
.\.venv\Scripts\python.exe tools\serve_ambient_preview.py
```

정적 호스팅 배포 시 호스트 HTML에 직접 연결하려면 `</body>` 직전에 아래 1줄만 추가하면 작동합니다:

```html
<script type="module" src="/ambient-mods/ambient-init.js"></script>
```
