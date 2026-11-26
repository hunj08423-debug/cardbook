#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
『밤의 서재 — 질문하는 지성들』 독립 정적 빌더 (tools/build_night_study.py)
- 기존 477/723장 일반 카드(cards/*.py) 및 kit/build.py · kit/check.py 와 100% 분리된 전용 경로 site/study/ 생성
- 출력 파일:
    site/study/index.html
    site/study/augustine.html
    site/study/pascal.html
    site/study/maxwell.html
    site/study/lemaitre.html
    site/study/dostoevsky-weil.html
- 검증 원칙:
    1) 시스템 컬러 이모지 0건
    2) 세로 강조선(border-left) 0건
    3) 권위주의 신앙 간증/강요 뉘앙스 0건 — 1차 사료 기반의 정직한 지성사 산문 + ?kid=1 쉬운 층위 병행
    4) 로컬 확보된 퍼블릭 도메인/자유 라이선스 진품 사료 파일 실재 여부 전수 검증
"""

from __future__ import annotations

import html
import json
import pathlib
import re
import sys

sys.stdout.reconfigure(encoding="utf-8")

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
STUDY_DIR = SITE / "study"
ASSET_DIR = SITE / "assets" / "study"

EMOJI_RE = re.compile(r"[\U0001F300-\U0001FAFF\u2600-\u27BF]")

esc = lambda s: html.escape(str(s or ""), quote=True)


def scroll_svg_icon() -> str:
    return (
        '<svg class="ns-drawer-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
        'stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
        '<path d="M6 4h11a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/>'
        '<path d="M8 8h8M8 12h8M8 16h5"/>'
        '</svg>'
    )


def maxwell_formula_svg() -> str:
    return """<svg viewBox="0 0 860 500" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="맥스웰 방정식 네 줄과 빛의 속도 유도식 및 캐번디시 연구소 라틴어 명문">
  <defs>
    <linearGradient id="mxBg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#1A1815"/>
      <stop offset="100%" stop-color="#100F0D"/>
    </linearGradient>
  </defs>
  <rect width="860" height="500" rx="6" fill="url(#mxBg)"/>
  <rect x="14" y="14" width="832" height="472" rx="4" fill="none" stroke="#B8925A" stroke-opacity="0.34" stroke-width="1"/>

  <text x="430" y="48" text-anchor="middle" fill="#D8B57D" font-family="Georgia, 'Times New Roman', serif" font-size="13" letter-spacing="2.2">MAGNA OPERA DOMINI EXQUISITA IN OMNES VOLUNTATES EIUS</text>
  <text x="430" y="69" text-anchor="middle" fill="#9E9686" font-family="'IBM Plex Sans KR', sans-serif" font-size="11.5">캐번디시 연구소 참나무 정문 각인 (시편 111편 2절 · 1874년 제임스 클러크 맥스웰 제정)</text>
  <line x1="46" y1="86" x2="814" y2="86" stroke="#EDE8DC" stroke-opacity="0.14"/>

  <g font-family="'STIX Two Math', 'Cambria Math', 'Times New Roman', Georgia, serif" fill="#F5F0E4">
    <text x="54" y="136" fill="#B8925A" font-size="13.5" font-style="italic">(I)</text>
    <text x="92" y="138" font-size="23">∇ · <tspan font-weight="bold">E</tspan>  =  ρ / ε₀</text>
    <text x="806" y="135" text-anchor="end" fill="#B9B2A3" font-family="'IBM Plex Sans KR', sans-serif" font-size="13">전하가 빚어내는 전기장의 발산 (가우스 법칙)</text>

    <text x="54" y="196" fill="#B8925A" font-size="13.5" font-style="italic">(II)</text>
    <text x="92" y="198" font-size="23">∇ · <tspan font-weight="bold">B</tspan>  =  0</text>
    <text x="806" y="195" text-anchor="end" fill="#B9B2A3" font-family="'IBM Plex Sans KR', sans-serif" font-size="13">홀로 떨어져 나오지 않는 자기력선 (자기 홀극 부재)</text>

    <text x="54" y="258" fill="#B8925A" font-size="13.5" font-style="italic">(III)</text>
    <text x="92" y="260" font-size="23">∇ × <tspan font-weight="bold">E</tspan>  =  − ∂<tspan font-weight="bold">B</tspan> / ∂<tspan font-style="italic">t</tspan></text>
    <text x="806" y="257" text-anchor="end" fill="#B9B2A3" font-family="'IBM Plex Sans KR', sans-serif" font-size="13">변하는 자기장이 전기장을 깨움 (패러데이 유도)</text>

    <text x="54" y="322" fill="#B8925A" font-size="13.5" font-style="italic">(IV)</text>
    <text x="92" y="324" font-size="23">∇ × <tspan font-weight="bold">B</tspan>  =  μ₀<tspan font-weight="bold">J</tspan> + μ₀ε₀ (∂<tspan font-weight="bold">E</tspan> / ∂<tspan font-style="italic">t</tspan>)</text>
    <text x="806" y="321" text-anchor="end" fill="#D8B57D" font-family="'IBM Plex Sans KR', sans-serif" font-size="13">맥스웰 변위전류 — 빈 공간에서도 파동이 이어짐</text>
  </g>

  <line x1="46" y1="362" x2="814" y2="362" stroke="#B8925A" stroke-opacity="0.32"/>

  <rect x="46" y="380" width="768" height="86" rx="5" fill="#181511" stroke="#B8925A" stroke-opacity="0.42"/>
  <text x="430" y="418" text-anchor="middle" fill="#FAF6EC" font-family="'STIX Two Math', 'Cambria Math', 'Times New Roman', serif" font-size="23">
    ∇²<tspan font-weight="bold">E</tspan> = μ₀ε₀ (∂²<tspan font-weight="bold">E</tspan> / ∂<tspan font-style="italic">t</tspan>²)   ⟹   <tspan fill="#D8B57D" font-style="italic" font-weight="bold">c</tspan> = 1 / √(μ₀ε₀) ≈ 2.998 × 10⁸ m/s
  </text>
  <text x="430" y="448" text-anchor="middle" fill="#B9B2A3" font-family="'IBM Plex Sans KR', sans-serif" font-size="12.3">실험실 전선과 자석에서 잰 상수(ε₀, μ₀)로부터 계산한 파동 속도가 곧 밤하늘 빛의 속도(c)와 일치함 (1865)</text>
</svg>"""


def lemaitre_slate_svg() -> str:
    return """<svg viewBox="0 0 860 500" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="슬레이트 칠판 위에 조판된 아인슈타인 장방정식과 프리드만-르메트르 팽창 계량 수식">
  <defs>
    <radialGradient id="slBg" cx="38%" cy="28%" r="75%">
      <stop offset="0%" stop-color="#21282D"/>
      <stop offset="65%" stop-color="#151A1E"/>
      <stop offset="100%" stop-color="#0F1316"/>
    </radialGradient>
  </defs>
  <rect width="860" height="500" rx="6" fill="url(#slBg)"/>
  <rect x="14" y="14" width="832" height="472" rx="4" fill="none" stroke="#EDE8DC" stroke-opacity="0.16" stroke-width="1"/>

  <text x="54" y="46" fill="#B8925A" font-family="'IBM Plex Sans KR', sans-serif" font-size="12" font-weight="600" letter-spacing="1.8">LOUVAIN &amp; PASADENA SEMINAR SLATE · 1927 – 1933</text>
  <text x="806" y="46" text-anchor="end" fill="#8C969E" font-family="'IBM Plex Sans KR', sans-serif" font-size="11.5">일반상대성이론과 동적 팽창 우주 해</text>
  <line x1="54" y1="62" x2="806" y2="62" stroke="#EDE8DC" stroke-opacity="0.14"/>

  <!-- 1. Einstein Field Equation -->
  <text x="54" y="92" fill="#9FA8AE" font-family="'IBM Plex Sans KR', sans-serif" font-size="12.5">1. 아인슈타인 중력장 방정식과 우주상수 Λ 항 — 정적 우주를 붙잡아 두려던 항에서 동적 해를 도출</text>
  <g font-family="'STIX Two Math', 'Cambria Math', 'Times New Roman', serif" font-size="28" fill="#F2F0E8">
    <text x="72" y="142">
      <tspan font-style="italic">R</tspan><tspan font-size="17" dy="6">μν</tspan><tspan dy="-6"> − ½ </tspan><tspan font-style="italic">R g</tspan><tspan font-size="17" dy="6">μν</tspan><tspan dy="-6"> + </tspan><tspan fill="#E8C27A" font-weight="bold" text-decoration="underline">Λ</tspan><tspan fill="#E8C27A" font-style="italic" font-weight="bold" text-decoration="underline">g</tspan><tspan fill="#E8C27A" font-size="17" dy="6">μν</tspan><tspan dy="-6">  =  (8π</tspan><tspan font-style="italic">G</tspan><tspan> / </tspan><tspan font-style="italic">c</tspan><tspan font-size="17" dy="-10">4</tspan><tspan dy="10">) </tspan><tspan font-style="italic">T</tspan><tspan font-size="17" dy="6">μν</tspan>
    </text>
  </g>

  <line x1="54" y1="176" x2="806" y2="176" stroke="#EDE8DC" stroke-opacity="0.12"/>

  <!-- 2. FLRW Metric -->
  <text x="54" y="206" fill="#9FA8AE" font-family="'IBM Plex Sans KR', sans-serif" font-size="12.5">2. 시간에 따라 공간 눈금 인자 a(t)가 팽창하는 프리드만–르메트르 시공간 계량</text>
  <text x="72" y="254" fill="#F2F0E8" font-family="'STIX Two Math', 'Cambria Math', 'Times New Roman', serif" font-size="24.5">
    <tspan font-style="italic">ds</tspan>² = −<tspan font-style="italic">c</tspan>²<tspan font-style="italic">dt</tspan>² + <tspan fill="#E8C27A" font-style="italic" font-weight="bold">a(t)</tspan><tspan fill="#E8C27A" font-size="15.5" dy="-9">2</tspan><tspan dy="9"> [ </tspan><tspan font-style="italic">dr</tspan>² / (1 − <tspan font-style="italic">kr</tspan>²) + <tspan font-style="italic">r</tspan>² (<tspan font-style="italic">dθ</tspan>² + sin²<tspan font-style="italic">θ dφ</tspan>²) ]
  </text>

  <line x1="54" y1="290" x2="806" y2="290" stroke="#EDE8DC" stroke-opacity="0.12"/>

  <!-- 3. Friedmann-Lemaitre Expansion & Redshift Law (1927) -->
  <text x="54" y="320" fill="#9FA8AE" font-family="'IBM Plex Sans KR', sans-serif" font-size="12.5">3. 1927년 르메트르 팽창 방정식과 은하 후퇴 속도 비례식 (v = H₀ d)</text>
  <text x="72" y="368" fill="#F2F0E8" font-family="'STIX Two Math', 'Cambria Math', 'Times New Roman', serif" font-size="24.5">
    (<tspan font-style="italic">ȧ / a</tspan>)² = (8π<tspan font-style="italic">G</tspan> / 3)<tspan font-style="italic">ρ</tspan> − <tspan font-style="italic">kc</tspan>² / <tspan font-style="italic">a</tspan>² + Λ<tspan font-style="italic">c</tspan>² / 3 ,      <tspan fill="#E8C27A" font-style="italic" font-weight="bold">v</tspan> = (<tspan font-style="italic">ȧ / a</tspan>) <tspan font-style="italic">d</tspan> = <tspan font-style="italic">H</tspan>₀ <tspan font-style="italic">d</tspan>
  </text>

  <rect x="54" y="406" width="752" height="58" rx="4" fill="#101417" stroke="#EDE8DC" stroke-opacity="0.14"/>
  <text x="430" y="440" text-anchor="middle" fill="#C7C0B1" font-family="'IBM Plex Sans KR', sans-serif" font-size="12.5">시간 t 를 거꾸로 되감으면 a(t) → 0 에 수렴하지만, 르메트르는 이 물리적 시초를 신학의 창조 증명 도구로 쓰는 일을 끝내 경계했다.</text>
</svg>"""


def pascal_memorial_svg() -> str:
    return """<svg viewBox="0 0 860 440" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="파스칼의 1654년 메모리알 원문 핵심 구절과 산술 삼각형 이항 관계식 조판">
  <rect width="860" height="440" rx="6" fill="#161513"/>
  <rect x="14" y="14" width="832" height="412" rx="4" fill="none" stroke="#B8925A" stroke-opacity="0.34"/>

  <line x1="430" y1="38" x2="430" y2="402" stroke="#EDE8DC" stroke-opacity="0.14"/>

  <!-- Left: Esprit de geometrie -->
  <text x="222" y="54" text-anchor="middle" fill="#B8925A" font-family="'IBM Plex Sans KR', sans-serif" font-size="12" font-weight="600" letter-spacing="1.4">ESPRIT DE GÉOMÉTRIE · 기하학의 정신</text>
  <text x="222" y="106" text-anchor="middle" fill="#F4EFE4" font-family="'STIX Two Math', 'Cambria Math', Georgia, serif" font-size="25">C(n, k) = C(n−1, k−1) + C(n−1, k)</text>
  <g fill="#D5CEBF" font-family="'STIX Two Math', Georgia, serif" font-size="17" text-anchor="middle">
    <text x="222" y="156">1</text>
    <text x="222" y="184">1     1</text>
    <text x="222" y="212">1     2     1</text>
    <text x="222" y="240">1     3     3     1</text>
    <text x="222" y="268">1     4     6     4     1</text>
  </g>
  <text x="222" y="322" text-anchor="middle" fill="#B9B2A3" font-family="'IBM Plex Sans KR', sans-serif" font-size="12.5">『산술 삼각형 논고』(1654)와 확률 기댓값의 엄밀한 연역</text>
  <text x="222" y="346" text-anchor="middle" fill="#857E70" font-family="'IBM Plex Sans KR', sans-serif" font-size="12">공리와 실험으로 증명 가능한 세계를 끝까지 계산함</text>

  <!-- Right: Esprit de finesse & Memorial -->
  <text x="638" y="54" text-anchor="middle" fill="#D8B57D" font-family="'IBM Plex Sans KR', sans-serif" font-size="12" font-weight="600" letter-spacing="1.4">MÉMORIAL · 1654년 11월 23일 밤</text>
  <text x="638" y="98" text-anchor="middle" fill="#B9B2A3" font-family="Georgia, serif" font-size="14" font-style="italic">L’an de grâce 1654, Lundi 23 novembre…</text>
  <text x="638" y="124" text-anchor="middle" fill="#B9B2A3" font-family="Georgia, serif" font-size="13.5" font-style="italic">Depuis environ dix heures et demie du soir</text>
  <text x="638" y="148" text-anchor="middle" fill="#B9B2A3" font-family="Georgia, serif" font-size="13.5" font-style="italic">jusques environ minuit et demi,</text>
  <text x="638" y="198" text-anchor="middle" fill="#E5BE7E" font-family="Georgia, 'Times New Roman', serif" font-size="34" letter-spacing="6">FEU</text>
  <text x="638" y="242" text-anchor="middle" fill="#F4EFE4" font-family="Georgia, serif" font-size="14.5" font-style="italic">« Dieu d’Abraham, Dieu d’Isaac, Dieu de Jacob,</text>
  <text x="638" y="266" text-anchor="middle" fill="#F4EFE4" font-family="Georgia, serif" font-size="14.5" font-style="italic">non des philosophes et des savants. »</text>
  <text x="638" y="322" text-anchor="middle" fill="#B9B2A3" font-family="'IBM Plex Sans KR', sans-serif" font-size="12.5">사후 외투 안감에서 발견된 양피지 기록 (BnF ms. fr. 9202)</text>
  <text x="638" y="346" text-anchor="middle" fill="#857E70" font-family="'IBM Plex Sans KR', sans-serif" font-size="12">논증의 개념이 아니라 살아 있는 인격과의 마주침을 기록</text>
</svg>"""


def build_thinkers_spec(has_memorial_img: bool, memorial_ext: str) -> list[dict]:
    pascal_plates = []
    if has_memorial_img:
        pascal_plates.append({
            "id": "memorial",
            "tab": "1654년 친필 『메모리알』 사본",
            "kind": "img",
            "contain": True,
            "src": f"../assets/study/pascal-memorial{memorial_ext}",
            "alt": "블레즈 파스칼이 1654년 11월 23일 밤의 체험을 적은 친필 메모리알 필사 사본",
            "cap": "블레즈 파스칼의 1654년 11월 23일 밤 기록 『메모리알(Mémorial)』 필사 원고(파리 국립도서관 BnF Français 9202 계통 사료 · 위키미디어 공용 퍼블릭 도메인).",
            "creditUrl": "https://commons.wikimedia.org/wiki/File:M%C3%A9morial_de_Pascal_autographe_(Brunschwicg).jpg",
        })
    pascal_plates.extend([
        {
            "id": "pascaline",
            "tab": "기계식 계산기 파스칼린 (1642)",
            "kind": "img",
            "contain": True,
            "src": "../assets/study/pascal-pascaline.png",
            "alt": "블레즈 파스칼이 설계·제작한 황동 기계식 계산기 파스칼린 전면 사진",
            "cap": "열아홉 살 파스칼이 밤늦도록 세금 장부를 셈하던 아버지의 피로를 덜기 위해 시제품 50여 대 끝에 완성한 기계식 계산기 ‘파스칼린’(1642–1652 · 퍼블릭 도메인).",
            "creditUrl": "https://commons.wikimedia.org/wiki/File:Pascaline_calculator_front.png",
        },
        {
            "id": "portrait",
            "tab": "17세기 파스칼 초상",
            "kind": "img",
            "contain": False,
            "src": "../assets/study/pascal-portrait.jpg",
            "alt": "블레즈 파스칼의 17세기 유화 초상화",
            "cap": "블레즈 파스칼 17세기 초상화(프랑수아 2세 케넬 원작 계통, 1690년경 · 베르사유 궁전 미술관 소장 · 퍼블릭 도메인).",
            "creditUrl": "https://commons.wikimedia.org/wiki/File:Blaise_Pascal_Versailles.JPG",
        },
        {
            "id": "duality-svg",
            "tab": "산술 삼각형과 『메모리알』 대조판",
            "kind": "svg",
            "svgId": "svg-pascal-geometry",
            "slateClass": "copperplate",
            "kickerLeft": "PASCAL · GEOMETRY & FINESSE",
            "kickerRight": "1654년 두 개의 텍스트",
            "svgHtml": pascal_memorial_svg(),
            "note": "이 안내서가 원문 사료(BnF ms. fr. 9202 및 1654년 『산술 삼각형 논고』)를 바탕으로 조판한 대조 도판.",
        },
    ])

    pascal_first_img = f"../assets/study/pascal-memorial{memorial_ext}" if has_memorial_img else "../assets/study/pascal-portrait.jpg"

    return [
        # 1. 아우구스티누스
        {
            "slug": "augustine",
            "no": "I",
            "yearBadge": "415년경",
            "shortTab": "아우구스티누스",
            "eyebrow": "415년경 · 북아프리카 히포의 서재",
            "name": "아우구스티누스",
            "title": "아우구스티누스 — 관측된 하늘 앞에서 성경을 억지로 우기지 말라",
            "sub": "가톨릭과 개신교 모두가 서양 신학의 큰 기둥으로 존경하는 초대 교부가, 열두 해 동안 창세기를 풀이하며 신자들에게 먼저 당부한 정직한 지성의 선",
            "coverImg": "../assets/study/augustine-botticelli.jpg",
            "coverPos": "50% 24%",
            "leadAdult": "서양 기독교 사상의 기틀을 세운 초대 교부 아우구스티누스는, 자연의 이치를 모르면서 성경 구절 하나를 방패 삼아 천문학의 계산을 부정하는 태도가 오히려 복음의 신뢰를 무너뜨린다고 1,600년 전 히포의 서재에서 준엄하게 경고했습니다.",
            "leadKid": "오랜 옛날 서양 기독교의 가장 큰 선생님으로 존경받던 아우구스티누스는, 별과 달이 움직이는 과학 이야기를 잘 모르면서 성경 말만 앞세워 우기는 일은 부끄럽고 위험한 태도라고 정직하게 일러 주었어요.",
            "cinemaLen": "여섯 장면 · 약 45초",
            "plates": [
                {
                    "id": "botticelli",
                    "tab": "보티첼리 「서재의 성 아우구스티누스」 (1480)",
                    "kind": "img",
                    "contain": False,
                    "src": "../assets/study/augustine-botticelli.jpg",
                    "alt": "산드로 보티첼리가 그린 서재의 성 아우구스티누스 벽화. 머리 위 선반에 천문 혼천의와 기하학 도형 사본이 놓여 있다.",
                    "cap": "산드로 보티첼리, 「서재의 성 아우구스티누스」, 1480년경 · 피렌체 오니산티 성당 프레스코. 주교의 머리맡 선반 왼쪽에 황동 천문 혼천의가, 오른쪽에 유클리드 기하학 사본과 기계식 시계가 나란히 놓여 있다 (위키미디어 공용 · 퍼블릭 도메인).",
                    "creditUrl": "https://commons.wikimedia.org/wiki/File:Sandro_Botticelli_050.jpg",
                }
            ],
            "essayHeading": "천체 계산 앞에서 멈춰 선 청년, 등불 아래 열두 해를 쓰다",
            "parasAdult": [
                "북아프리카 히포의 주교 아우구스티누스(354–430)는 가톨릭과 개신교를 아울러 서양 신학과 철학의 가장 큰 기둥으로 꼽히는 초대 교회의 교부입니다. 『고백록』과 『신국론』으로 천육백 년 동안 수많은 사상가들의 길잡이가 된 그에게도, 진리를 찾아 헤매며 깊은 지적 갈증을 겪던 젊은 날이 있었습니다.",
                "수사학 교수로 이름을 떨치던 청년 시절, 그는 세상의 기원과 별들의 운행까지 명쾌하게 풀어 준다고 장담하던 마니교 공동체에 아홉 해 동안 머물렀습니다. 그러나 그 긴 기다림을 끝낸 결정적 계기는 뜻밖에도 ‘천문학 계산’이었습니다. 당대 최고의 스승이라 불리던 파우스투스를 마침내 직접 만나 일식과 월식의 주기, 행성의 궤도 계산을 물었을 때, 파우스투스는 세속 천문학자들이 수학과 관측으로 정확히 예측해 내는 하늘의 이치 앞에서 아무런 근거도 대지 못했습니다. 사실과 어긋나는 신화를 진리라고 포장하지 않기로 결심한 날, 아우구스티누스는 미련 없이 그곳을 떠났습니다.",
                "세월이 흘러 히포의 주교가 된 그는 밤마다 등불을 밝히고 무려 열두 해(401–415)에 걸쳐 『창세기 문자적 주해(De Genesi ad litteram)』 열두 권을 집필했습니다. 성경 첫머리의 창조 기사를 한 줄씩 깊이 존중하며 읽어 내려가던 노년의 주교를 가장 탄식하게 만든 일은 교회 바깥의 비판이 아니었습니다. 땅과 별의 운행에 관해 기본적인 이치조차 공부하지 않은 채, 성경 구절 몇 줄을 자기식대로 끌어다 붙이며 천문학자들의 정확한 관측 결과까지 큰소리로 부정하는 일부 신자들의 경솔함이었습니다.",
                "천 년 뒤 르네상스 화가 산드로 보티첼리가 피렌체 오니산티 성당 벽화에 아우구스티누스의 서재를 그릴 때, 가슴에 오른손을 얹고 빛을 응시하는 노주교의 머리맡 선반 위에 황동 혼천의와 기하학 도형 책을 나란히 그려 넣은 까닭도 여기에 있습니다. 성경의 깊은 뜻을 귀하게 여기는 마음과 관측된 자연의 사실 앞에 겸손히 귀 기울이는 지성은 결코 서로를 배반하지 않는다는 증언입니다."
            ],
            "parasKid": [
                "북아프리카 히포라는 바닷가 도시에서 살았던 아우구스티누스(354–430)는 오늘날 가톨릭과 개신교 모두가 ‘초대 교회의 가장 큰 선생님’으로 존경하는 분이에요. 하지만 그분도 젊은 시절에는 세상이 어떻게 만들어졌는지 답을 찾으려고 오랫동안 고민하며 길을 찾아다녔답니다.",
                "젊은 아우구스티누스는 해와 달이 가려지는 일식·월식까지 다 설명해 준다는 유명한 선생 파우스투스를 찾아갔어요. 그런데 막상 직접 만나 별들이 움직이는 수학 계산을 물어보니, 파우스투스는 별을 관측하는 학자들이 정확히 계산해 내는 원리를 하나도 알지 못했어요. 아우구스티누스는 모르는 것을 아는 척 꾸며 내는 말은 결코 진짜 진리가 될 수 없다는 걸 깨달았어요.",
                "훗날 교회의 어른이 된 아우구스티누스는 열두 해 동안 밤마다 등불 아래에서 창세기를 깊이 연구했어요. 그때 그분을 가장 안타깝게 만든 건, 지구와 별에 대해 잘 모르면서도 성경 한 구절을 방패 삼아 과학자들의 정확한 관측까지 무조건 틀렸다고 우기는 사람들의 태도였어요.",
                "천 년 뒤 화가 보티첼리가 아우구스티누스의 서재를 그릴 때, 가슴에 손을 얹은 아우구스티누스 머리 위 선반에 별을 재는 기구(혼천의)와 도형 책을 나란히 그려 넣었어요. 믿음을 소중히 여기는 사람일수록 자연의 사실 앞에서도 정직하고 겸손해야 한다는 뜻이었답니다."
            ],
            "quoteAdult": "그리스도인이 아니더라도 땅과 하늘, 별들의 운행과 크기, 일식과 월식의 주기에 관해 이성과 확실한 경험으로 분명히 아는 이들이 있습니다. 그런데 어떤 그리스도인이 그 문제에 관해 터무니없는 말을 늘어놓으면서 그것을 성경의 뜻이라고 우긴다면, 매우 수치스럽고 해로운 일이 벌어집니다. 진짜 큰 불행은 한 사람의 무지가 비웃음을 사는 데 그치지 않고, 성경의 저자들까지 무지하다고 오해받아 죽은 이의 부활과 영원한 희망을 전할 때마저도 사람들이 그 말씀을 믿지 못하게 만드는 데 있습니다.",
            "quoteKid": "신앙을 갖지 않은 사람이라도 땅과 하늘, 별들의 크기와 일식·월식이 언제 일어나는지 연구와 경험으로 정확히 아는 경우가 많습니다. 그런데 신자라는 사람이 그 일에 대해 엉뚱한 소리를 하면서 그것이 성경 말씀이라고 우긴다면, 이미 사실을 아는 사람들이 성경의 다른 소중한 약속들까지 어떻게 믿을 수 있겠습니까.",
            "quoteCite": "아우구스티누스, 『창세기 문자적 주해(De Genesi ad litteram)』 제1권 19장 39절 (415년경 완간)",
            "rtLeftLabel": "자연과 수식이 묻는 것",
            "rtLeftAdult": "별과 행성의 궤도, 일식과 월식의 주기, 지구와 생명의 긴 시간은 어떤 관측과 수학 법칙을 따라 작동하는가?",
            "rtLeftKid": "해와 달, 별들은 어떤 규칙과 수학 원리를 따라 움직이고 있을까?",
            "rtRightLabel": "삶과 신앙이 묻는 것",
            "rtRightAdult": "이 광대한 세계가 맹목적인 소음이 아니라 선한 근원에서 비롯되었다면, 우리는 오늘 어떤 정직함과 사랑으로 이웃 앞에 서야 하는가?",
            "rtRightKid": "이 넓은 세상 속에서 살아가는 우리는 오늘 어떤 정직한 마음과 사랑으로 친구와 이웃을 대해야 할까?",
            "emptyChairAdult": "논쟁에서 목소리를 높여 이기는 일보다, 내가 아직 모르는 사실 앞에서 정직하게 멈춰 서는 용기는 어디에서 시작될까요?",
            "emptyChairKid": "잘 모르는 것을 아는 척 우기는 대신 ‘더 알아볼게요’라고 정직하게 말할 때, 우리 대화는 어떻게 달라질까요?",
            "origLangLabel": "라틴어 원문 · De Genesi ad litteram I, 19, 39 (CSEL 28.1)",
            "origText": "Plerumque enim accidit ut aliquid de terra, de caelo, de ceteris mundi huius elementis, de motu et conversione vel etiam magnitudine et intervallis siderum, de certis defectibus solis ac lunae… etiam non christianus ita noverit, ut certissima ratione vel experientia teneat. Turpe est autem nimis et perniciosum ac maxime cavendum, ut christianum de his rebus quasi secundum christianas litteras loquentem ita delirare quilibet infidelis audiat, ut, quemadmodum dicitur, toto caelo errare conspiciens, risum tenere vix possit… Quomodo enim istis libris credituri sunt, de resurrectione mortuorum et de spe vitae aeternae regnoque caelorum, quando de his rebus, quas iam ipsi experiri vel indubitatis numeris percipere potuerunt, fallaciter putaverint esse conscriptos?",
            "origKoText": "대개의 경우 땅과 하늘, 이 세계의 다른 원소들, 별들의 운동과 공전, 나아가 그 크기와 거리, 해와 달이 가려지는 일식·월식의 일정한 주기에 관해서는 그리스도인이 아닌 사람이라도 가장 확실한 이성이나 경험으로 붙들 만큼 잘 알고 있는 일이 흔합니다. 그런데 어떤 그리스도인이 마치 그리스도교 경전에 근거해 말하는 양 이 문제들에 관해 헛소리를 늘어놓는 것을 믿지 않는 이가 듣고, 이른바 하늘과 땅 차이만큼 틀린 것을 보며 웃음을 참지 못하게 된다면 이는 너무나 부끄럽고 해로우며 마땅히 경계해야 할 일입니다. …… 사람들이 스스로 이미 경험하거나 의심할 여지 없는 수(數)로 파악할 수 있는 일들에 관해서조차 그 책들이 거짓되게 적혔다고 여기게 된다면, 죽은 이들의 부활과 영원한 삶의 희망과 하늘나라에 관해 그 책들을 어찌 믿으려 하겠습니까?",
            "deepSections": [
                {
                    "h": "왜 『고백록』 제5권의 ‘파우스투스와의 만남’이 결정적이었는가",
                    "p": [
                        "아우구스티누스는 스물아홉 살이던 383년 카르타고에서 마니교의 명망 높은 주교 파우스투스(Faustus of Mileve)를 만납니다. 마니교 문헌들은 일식과 월식을 신화적 빛과 어둠의 전투로 묘사하며 그 세밀한 천문 수치까지 교리의 일부로 가르쳤습니다. 그러나 아우구스티누스는 이미 고대 그리스·로마 자연학자들(‘철학자들’)이 기하학과 관측표를 통해 일식·월식의 시각과 가려지는 면적을 정확히 예보한다는 사실을 읽고 확인한 상태였습니다.",
                        "『고백록』 제5권 3~7장에서 아우구스티누스가 기록한 요지는 명쾌합니다. 자연 세계의 수치적 질서에 관해 아무 말도 하지 않았다면 차라리 문제 되지 않았을 터인데, 검증 가능한 천문 현상에 관해 틀린 주장을 종교적 권위로 우기는 순간 그 가르침 전체의 정직성이 무너진다는 통찰이었습니다. 훗날 주교가 된 그가 창세기를 주해하면서 그리스도인 내부를 향해 똑같은 엄격한 잣대를 들이댄 이유는 바로 이 젊은 날의 뼈아픈 성찰 때문이었습니다."
                    ]
                },
                {
                    "h": "‘문자적 주해(ad litteram)’라는 제목에 담긴 오해와 진실",
                    "p": [
                        "오늘날 ‘문자적(literal)’이라는 말은 흔히 성경의 시적·고대적 표현을 현대 자연과학 교과서처럼 글자 그대로 박제해 읽는 태도를 가리키는 데 쓰이곤 합니다. 그러나 아우구스티누스가 말한 ‘문자적 주해’는 본문을 제멋대로의 우화(알레고리)로 흘려보내지 않고 성경 저자가 전하려 한 본래의 신학적 무게를 성실히 묻겠다는 뜻이었습니다.",
                        "그는 같은 책에서 창세기 1장의 ‘여섯 날’이 오늘날 태양이 뜨고 지는 24시간의 물리적 시간과 동일할 필요가 없으며, 성령께서는 인간에게 구원에 이르는 길을 일러 주려 하셨지 ‘해와 달의 궤도를 가르치는 천문학자’를 만들려 하신 것이 아니라고 분명히 선을 그었습니다(『마니교도 펠릭스 논박』 제1권 10장). 1615년 갈릴레오 갈릴레이가 크리스티나 대공비에게 보낸 유명한 편지에서 가장 길고 절실하게 인용한 고전 전거가 바로 아우구스티누스의 이 『창세기 문자적 주해』였습니다."
                    ]
                }
            ],
            "biblio": [
                "Augustinus Hipponensis, De Genesi ad litteram libri duodecim (c. 401–415), CSEL 28.1, ed. Joseph Zycha.",
                "Augustinus Hipponensis, Confessiones, Liber V, 3–7 (파우스투스와의 대화와 천문학 계산에 관한 회고).",
                "John Hammond Taylor (trans.), St. Augustine: The Literal Meaning of Genesis, Ancient Christian Writers Vol. 41–42, Newman Press, 1982."
            ],
            "relatedCards": [
                {"t": "볼로냐 산 페트로니오 대성당의 자오선", "href": "../index.html#hub?focus=sci-meridian"},
                {"t": "달력 속 기독교", "href": "../deep/wd-calendar.html"},
                {"t": "시나이 사본", "href": "../deep/book-sinaiticus.html"}
            ],
            "cinema": [
                {
                    "kicker": "1480년 피렌체 오니산티 성당 벽화",
                    "img": "../assets/study/augustine-botticelli.jpg",
                    "alt": "서재의 성 아우구스티누스 전체 구도",
                    "cam": {"ox": 50, "oy": 42, "s0": 1.0, "s1": 1.15, "tx0": 0, "ty0": 0, "tx1": 0, "ty1": 0},
                    "durMs": 7200,
                    "text": "서기 415년 무렵 북아프리카 히포의 작은 서재. 노년의 주교 아우구스티누스가 등불 아래서 열두 해째 창세기 주해를 다듬고 있습니다.",
                    "kid": "천육백 년 전 북아프리카 히포의 조용한 서재예요. 아우구스티누스 선생님이 등불 아래에서 열두 해 동안 창세기를 깊이 읽고 있어요."
                },
                {
                    "kicker": "서재 선반 왼쪽 · 황동 천문 혼천의",
                    "img": "../assets/study/augustine-botticelli.jpg",
                    "alt": "아우구스티누스 머리맡 선반의 천문 혼천의 클로즈업",
                    "cam": {"ox": 15, "oy": 25, "s0": 1.85, "s1": 2.38, "tx0": 8, "ty0": 6, "tx1": 12, "ty1": 8},
                    "durMs": 7400,
                    "text": "보티첼리는 주교의 머리맡에 천문 기구 ‘혼천의’를 그려 넣었습니다. 일식과 월식을 계산하던 당대 자연학자들의 정직한 관측을 외면하지 말라는 뜻이었습니다.",
                    "kid": "머리 위 선반 왼쪽을 가까이 볼까요? 별과 해의 움직임을 재는 ‘혼천의’가 놓여 있어요. 자연의 법칙을 정직하게 살피라는 뜻이에요."
                },
                {
                    "kicker": "서재 선반 오른쪽 · 유클리드 기하학 사본",
                    "img": "../assets/study/augustine-botticelli.jpg",
                    "alt": "선반 오른쪽의 기하학 도형 사본과 시계 클로즈업",
                    "cam": {"ox": 72, "oy": 24, "s0": 1.9, "s1": 2.35, "tx0": -8, "ty0": 6, "tx1": -11, "ty1": 8},
                    "durMs": 7400,
                    "text": "선반 오른편에는 기하학 도형이 그려진 열린 책이 놓여 있습니다. 젊은 날 그는 사실과 어긋나는 신화로 하늘을 설명하던 스승에게서 미련 없이 돌아섰습니다.",
                    "kid": "오른쪽 선반에는 삼각형과 원이 그려진 수학책이 펼쳐져 있어요. 모르는 것을 아는 척 꾸며 내는 말은 결코 진리가 될 수 없었기 때문이에요."
                },
                {
                    "kicker": "가슴 위에 얹은 오른손과 깃펜",
                    "img": "../assets/study/augustine-botticelli.jpg",
                    "alt": "가슴에 손을 얹고 빛을 바라보는 아우구스티누스 클로즈업",
                    "cam": {"ox": 54, "oy": 43, "s0": 1.75, "s1": 2.15, "tx0": -2, "ty0": 0, "tx1": -3, "ty1": -2},
                    "durMs": 7600,
                    "text": "그를 가장 아프게 한 것은 바깥의 비판이 아니라, 자연을 전혀 모르면서 성경 구절을 방패 삼아 천문학 상식을 비웃던 신자들의 경솔함이었습니다.",
                    "kid": "그분을 가장 안타깝게 만든 건, 과학을 잘 모르면서 성경 말만 앞세워 우기는 태도였어요. 그런 모습은 도리어 믿음을 부끄럽게 만든다고 일러 주었지요."
                },
                {
                    "kicker": "『창세기 문자적 주해』 제1권 19장 39절",
                    "img": "../assets/study/augustine-botticelli.jpg",
                    "alt": "서재의 성 아우구스티누스 원고 집필 손 클로즈업",
                    "cam": {"ox": 42, "oy": 56, "s0": 1.65, "s1": 1.95, "tx0": 3, "ty0": -4, "tx1": 4, "ty1": -5},
                    "durMs": 8200,
                    "text": "“사람들이 경험과 수(數)로 분명히 아는 일에서조차 우리가 성경의 이름으로 터무니없는 말을 우긴다면, 영원한 희망을 전할 때 누가 그 책을 믿겠습니까.”",
                    "kid": "“누구나 계산으로 알 수 있는 자연 이야기에서 억지를 부린다면, 성경의 소중한 약속을 전할 때 누가 그 말을 믿어 주겠습니까.”"
                },
                {
                    "kicker": "빈 의자에 남겨 두는 질문",
                    "img": "../assets/study/augustine-botticelli.jpg",
                    "alt": "서재의 성 아우구스티누스 전체 여운",
                    "cam": {"ox": 50, "oy": 38, "s0": 1.18, "s1": 1.02, "tx0": 0, "ty0": 0, "tx1": 0, "ty1": 0},
                    "durMs": 7800,
                    "text": "이기는 말싸움보다 정직한 태도를 먼저 지키려 했던 천육백 년 전 서재의 등불이, 오늘 우리의 대화에는 어떤 질문을 남기나요?",
                    "kid": "모르는 사실 앞에서 솔직하게 멈춰 서고 귀 기울이는 용기, 오늘 우리 대화에서는 어떤 모습일까요?"
                }
            ]
        },

        # 2. 블레즈 파스칼
        {
            "slug": "pascal",
            "no": "II",
            "yearBadge": "1654년",
            "shortTab": "파스칼",
            "eyebrow": "1654년 11월 23일 밤과 『팡세』 · 파리의 서재",
            "name": "블레즈 파스칼",
            "title": "블레즈 파스칼 — 기하학의 정점에서 무한한 우주의 침묵에 떨다",
            "sub": "기계식 계산기 파스칼린과 확률론을 개척한 수학자가, 외투 안감 속에 끝내 꿰매어 품고 다녔던 양피지 한 장과 정직한 두려움의 기록",
            "coverImg": "../assets/study/pascal-portrait.jpg",
            "coverPos": "50% 22%",
            "leadAdult": "열아홉 살에 황동 톱니바퀴 계산기를 깎아 내고 대기의 무게와 확률 법칙을 증명한 파스칼은, 증명하는 ‘기하학의 정신’만으로는 인간의 고독을 덮을 수 없음을 인정하며 무한한 밤하늘 앞의 떨림을 꾸밈없이 받아 적었습니다.",
            "leadKid": "열아홉 살에 세계 첫 기계식 계산기를 만든 천재 수학자 파스칼은, 수학 공식으로는 다 풀 수 없는 밤하늘 앞의 두려움과 마음의 따뜻한 깨달음을 외투 안감 속 작은 양피지에 솔직하게 적어 품고 다녔어요.",
            "cinemaLen": "여섯 장면 · 약 45초",
            "plates": pascal_plates,
            "essayHeading": "황동 톱니바퀴의 정밀함과 외투 안감 속의 양피지",
            "parasAdult": [
                "열여섯 살에 원뿔곡선 정리를 발표해 데카르트를 놀라게 했던 블레즈 파스칼(1623–1662)은 손끝의 정밀함으로 근대 과학의 지평을 넓힌 실험가였습니다. 밤마다 촛불 아래에서 세금 장부를 계산하느라 녹초가 되던 아버지를 돕기 위해, 열아홉 살 청년은 시계공들과 함께 50여 대의 시제품을 고쳐 만든 끝에 황동 톱니바퀴가 자릿수를 스스로 넘기는 최초의 기계식 계산기 ‘파스칼린(Pascaline)’을 완성했습니다. 이어 퓌드돔산 정상과 평지의 수은 기둥 높이를 비교해 자연이 진공을 두려워한다는 오랜 통념을 깨뜨렸고, 페르마와 주고받은 편지로 근대 확률론의 주춧돌을 놓았습니다.",
                "그러나 수학적 엄밀함의 정점에 서 있던 파스칼은, 모든 것을 공리와 연역으로 다 안다는 듯한 오만을 가장 경계한 사람이기도 했습니다. 유고집 『팡세(Pensées)』 첫머리에서 그는 인간의 지성을 두 갈래로 구분합니다. 명확한 정의와 법칙으로부터 한 치의 오차 없이 결과를 증명해 내는 ‘기하학의 정신(esprit de géométrie)’, 그리고 공식으로 환원되지 않는 삶의 결·사랑·고통의 무게를 통째로 감지하는 ‘섬세함의 정신(esprit de finesse)’입니다. 기하학만 있고 섬세함이 없으면 메마른 독단에 빠지고, 섬세함만 있고 기하학이 없으면 근거 없는 맹신에 빠진다는 통찰이었습니다.",
                "심지어 그는 망원경과 현미경이 열어젖힌 끝없는 물리적 우주 앞에서 자신이 느낀 서늘한 공포를 신앙의 이름으로 매끈하게 화장하지 않았습니다. “이 무한한 공간의 영원한 침묵이 나를 두렵게 한다.” 흔들리지 않는 확신을 과시하는 대신, 우주의 한구석에서 한 방울 물에도 꺾일 수 있으되 스스로의 유한함을 직시하는 인간을 ‘생각하는 갈대’라 부르며 그 정직한 떨림 한가운데에 머물렀습니다.",
                "1662년 서른아홉의 나이로 파스칼이 세상을 떠난 뒤, 유품을 정리하던 하인이 고인의 낡은 외투 안감이 유독 불룩한 것을 이상히 여겨 실밥을 뜯어보았습니다. 그 안에는 접힌 종이와 함께 작은 양피지 한 장이 나왔습니다. 1654년 11월 23일 월요일 밤 열 시 반부터 자정 반 사이, 철학자들의 추상적 개념이 아닌 살아 있는 불길(‘FEU’)과 마주쳤던 두 시간의 떨림을 적어 두고, 옷을 갈아입을 때마다 바늘로 직접 뜯고 다시 꿰매어 여덟 해 동안 심장 바로 위에 품고 다녔던 비밀 기록 『메모리알(Mémorial)』이었습니다."
            ],
            "parasKid": [
                "블레즈 파스칼(1623–1662)은 열아홉 살에 이미 오늘날 컴퓨터의 할아버지 격인 기계식 계산기 ‘파스칼린’을 발명한 수학자예요. 밤늦게까지 숫자 장부를 더하느라 눈이 침침해진 아버지를 돕고 싶어서, 황동 톱니바퀴를 직접 깎아 오십 번 넘게 고쳐 만든 기계였지요. 높은 산 위와 아래에서 공기의 무게가 다르다는 사실과 확률의 원리도 파스칼이 밝혀냈어요.",
                "그렇게 수학과 과학을 누구보다 잘 알았던 파스칼이지만, 수학 공식만으로 사람의 마음과 삶을 전부 설명할 수 있다고 잘난 척하지 않았어요. 그는 도형과 숫자를 정확히 증명하는 ‘기하학의 정신’만큼이나, 사람의 슬픔과 사랑을 깊이 느끼는 ‘섬세함의 정신’이 함께 있어야 한다고 말했어요.",
                "파스칼은 끝없이 넓고 조용한 밤하늘을 올려다보며 “이 무한한 공간의 영원한 침묵이 나를 두렵게 한다”라고 솔직하게 적었어요. 무서운 마음을 감추거나 억지로 강한 척하지 않고, 작고 약하지만 끝까지 생각할 줄 아는 사람을 ‘생각하는 갈대’라고 불렀답니다.",
                "서른아홉 살로 세상을 떠난 뒤, 심부름하던 이가 파스칼의 낡은 외투 안감을 정리하다가 바느질 자국 속에서 작은 양피지 쪽지 하나를 발견했어요. 1654년 11월 23일 밤, 마음 깊이 뜨거운 빛을 만났던 순간을 적어서 누구에게도 자랑하지 않고 마지막 날까지 조용히 가슴 가까이에 꿰매어 품고 다녔던 『메모리알』이었어요."
            ],
            "quoteAdult": "이 무한한 공간의 영원한 침묵이 나를 두렵게 한다. …… 인간은 자연 가운데서 가장 연약한 한 줄기 갈대에 지나지 않는다. 그러나 그는 생각하는 갈대다. …… 마음에는 이성이 도무지 알지 못하는 마음만의 이치가 있다.",
            "quoteKid": "끝없이 펼쳐진 저 우주의 깊은 침묵이 나를 두렵게 합니다. 사람은 자연 속에서 가장 약한 갈대 한 줄기 같지만, 생각할 줄 아는 갈대입니다. 마음에는 계산만으로는 다 알 수 없는 마음만의 깊은 이유가 있습니다.",
            "quoteCite": "블레즈 파스칼, 『팡세(Pensées)』 단편 206 · 347 · 277 (브룬슈비크 판 번호 · 1658–1662년 유고)",
            "rtLeftLabel": "자연과 수식이 묻는 것",
            "rtLeftAdult": "대기압과 유체의 평형, 확률의 기댓값, 망원경 너머 끝없이 펼쳐진 물리적 공간은 어떤 공리와 실험으로 검증되는가?",
            "rtLeftKid": "공기의 무게와 주사위의 확률, 끝없이 넓은 우주는 어떤 실험과 수학 공식으로 정확히 잴 수 있을까?",
            "rtRightLabel": "삶과 신앙이 묻는 것",
            "rtRightAdult": "그 아득한 침묵의 우주 한가운데 서 있는 ‘생각하는 갈대’는, 증명 공식 너머 어디에서 살아갈 이유와 책임을 마주하는가?",
            "rtRightKid": "그 넓고 조용한 우주 속에 서 있는 우리는, 계산기 숫자 너머 어디에서 따뜻한 사랑과 살아갈 의미를 만날까?",
            "emptyChairAdult": "누구에게도 보여 줄 생각 없이 여덟 해 동안 외투 안감 속에 꿰매어 간직할 만큼, 내 삶에서 가장 정직하고 내밀했던 밤의 기록은 무엇인가요?",
            "emptyChairKid": "남에게 자랑하려고 쓰는 글이 아니라, 내 마음 가장 깊은 곳에 조용히 간직하고 싶은 소중한 순간은 언제였나요?",
            "origLangLabel": "프랑스어 원문 · Mémorial (1654, BnF ms. fr. 9202) & Pensées (fr. 206, 277)",
            "origText": "L'an de grâce 1654. Lundi 23 novembre, jour de saint Clément pape et martyr… Depuis environ dix heures et demie du soir jusques environ minuit et demi. FEU. « Dieu d'Abraham, Dieu d'Isaac, Dieu de Jacob », non des philosophes et des savants. Certitude, certitude, sentiment, joie, paix.\n\n— Le silence éternel de ces espaces infinis m'effraie. (Pensées, fr. 206)\n— Le cœur a ses raisons que la raison ne connaît point ; on le sait en mille choses. (Pensées, fr. 277)",
            "origKoText": "은총의 해 1654년. 11월 23일 월요일, 교황이자 순교자인 성 클레멘스의 날…… 저녁 열 시 반 무렵부터 자정 반 무렵까지. 불(FEU). ‘아브라함의 하나님, 이삭의 하나님, 야곱의 하나님’, 철학자들과 학자들의 신이 아니라. 확신, 확신, 느낌, 기쁨, 평화.\n\n— 이 무한한 공간들의 영원한 침묵이 나를 두렵게 한다. (『팡세』 단편 206)\n— 마음(cœur)에는 추론적 이성(raison)이 전혀 알지 못하는 그 나름의 이치가 있다. 우리는 천 가지 일에서 그것을 안다. (『팡세』 단편 277)",
            "deepSections": [
                {
                    "h": "‘철학자들과 학자들의 신이 아니라’라는 문장의 지성사적 의미",
                    "p": [
                        "파스칼이 『메모리알』 한가운데에 적은 “철학자들과 학자들의 신이 아니라”라는 구절은 학문이나 자연과학을 버리겠다는 반지성주의 선언이 결코 아니었습니다. 그는 1654년 이후로도 사이클로이드(cycloid) 곡선의 구적법 문제를 해결해 유럽 수학계를 놀라게 했고, 파리 시내 최초의 대중 합승 마차 노선을 설계해 수익금을 빈민 구호에 보탰습니다.",
                        "그가 거부한 것은 데카르트적 기계론 철학에서처럼 우주의 태엽을 맨 처음 한 번 감아 주고는 퇴장해 버리는 ‘제1원인 개념 장치로서의 신’이었습니다. 논증의 빈칸을 메우기 위해 동원되는 추상 원리가 아니라, 고통과 유한함 속에서 떨고 있는 인간과 인격적으로 마주 서는 타자성을 그는 엄격히 구분했습니다."
                    ]
                },
                {
                    "h": "기하학의 정신(Esprit de géométrie)과 섬세함의 정신(Esprit de finesse)",
                    "p": [
                        "『팡세』 단편 1(브룬슈비크 판)에서 파스칼은 인간 지성의 두 가지 작동을 세밀하게 분석합니다. ‘기하학의 정신’은 일상에서 잘 쓰이지 않지만 명확히 정의된 소수의 원리로부터 출발해 논리적 오류 없이 끝까지 연역해 나가는 힘입니다. 반면 ‘섬세함의 정신’은 눈앞의 삶과 인간관계처럼 수없이 많고 미세해서 공식 하나에 가두기 어려운 결들을 한눈에 온전히 느끼고 헤아리는 감수성입니다.",
                        "파스칼이 남긴 지성사의 유산은 어느 한쪽이 다른 쪽을 삼키지 못하게 한 데 있습니다. 자연 현상 앞에서는 철저히 실험과 수학의 검증을 따르되(1647년 『진공에 관한 서문』에서 그는 자연학에서는 고인의 권위가 아니라 실험과 이성이 주인임을 역설했습니다), 인간의 실존과 슬픔 앞에서는 섣부른 논증의 칼날을 내려놓는 균형이었습니다."
                    ]
                }
            ],
            "biblio": [
                "Blaise Pascal, Mémorial (23 novembre 1654), Bibliothèque nationale de France, Département des manuscrits, Français 9202.",
                "Blaise Pascal, Pensées, éd. Léon Brunschvicg (1897) / éd. Louis Lafuma (1951).",
                "Blaise Pascal, Préface sur le Traité du vide (1651) & Traité du triangle arithmétique (1654)."
            ],
            "relatedCards": [
                {"t": "구텐베르크 성경", "href": "../deep/pr-gutenberg.html"},
                {"t": "볼로냐 산 페트로니오 대성당의 자오선", "href": "../index.html#hub?focus=sci-meridian"},
                {"t": "도레 성경 「대홍수」", "href": "../deep/book-dore.html"}
            ],
            "cinema": [
                {
                    "kicker": "1654년 11월 23일 밤 · 파리의 고요한 방",
                    "img": pascal_first_img,
                    "alt": "파스칼의 메모리알 양피지 사료",
                    "cam": {"ox": 50, "oy": 30, "s0": 1.05, "s1": 1.45, "tx0": 0, "ty0": 4, "tx1": 0, "ty1": 2},
                    "durMs": 7400,
                    "text": "1654년 11월 23일 밤 열 시 반. 평생 두통과 병고 속에서도 수학과 물리학의 최전선을 걷던 서른한 살 파스칼이 작은 양피지 위에 펜을 듭니다.",
                    "kid": "1654년 11월 23일 늦은 밤이에요. 뛰어난 수학자 파스칼이 조용한 방 안에서 작은 양피지 위에 한 글자씩 마음의 기록을 적어 내려갑니다."
                },
                {
                    "kicker": "기하학의 정신 · 파스칼린의 황동 톱니바퀴",
                    "img": "../assets/study/pascal-pascaline.png",
                    "alt": "파스칼린 계산기의 황동 다이얼 클로즈업",
                    "cam": {"ox": 48, "oy": 50, "s0": 1.15, "s1": 1.62, "tx0": 4, "ty0": 0, "tx1": -4, "ty1": 0},
                    "durMs": 7400,
                    "text": "열아홉 살에 지친 아버지를 위해 오십여 번 고쳐 만든 황동 계산기 ‘파스칼린’. 그는 증명할 수 있는 자연의 법칙 앞에서는 누구보다 엄밀한 실험가였습니다.",
                    "kid": "열아홉 살에 아버지를 도우려고 오십 번 넘게 고쳐 만든 계산기 ‘파스칼린’이에요. 자연의 법칙을 연구할 때 파스칼은 누구보다 정확한 과학자였어요."
                },
                {
                    "kicker": "두 갈래 지성 · 산술 삼각형과 『메모리알』",
                    "svgId": "svg-pascal-geometry",
                    "cam": {"ox": 50, "oy": 48, "s0": 1.0, "s1": 1.18, "tx0": 0, "ty0": 0, "tx1": 0, "ty1": 0},
                    "durMs": 7600,
                    "text": "그러나 그는 공식으로 연역하는 ‘기하학의 정신’만으로는 삶의 의미와 고독을 다 헤아릴 수 없다며, 삶을 통째로 느끼는 ‘섬세함의 정신’을 함께 말했습니다.",
                    "kid": "하지만 숫자 공식으로 문제를 푸는 ‘기하학의 정신’만으로는 사람의 아픔과 사랑을 다 알 수 없기에, 마음으로 느끼는 ‘섬세함의 정신’도 소중히 여겼어요."
                },
                {
                    "kicker": "무한한 공간 앞의 정직한 떨림",
                    "img": "../assets/study/pascal-portrait.jpg",
                    "alt": "블레즈 파스칼 초상화 눈빛 클로즈업",
                    "cam": {"ox": 50, "oy": 28, "s0": 1.35, "s1": 1.85, "tx0": 0, "ty0": 4, "tx1": 0, "ty1": 6},
                    "durMs": 7600,
                    "text": "“이 무한한 공간의 영원한 침묵이 나를 두렵게 한다.” 그는 밤하늘 앞의 실존적 두려움을 섣부른 확신으로 감추지 않고 있는 그대로 노트에 남겼습니다.",
                    "kid": "“이 끝없는 우주의 깊은 침묵이 나를 두렵게 한다.” 파스칼은 밤하늘 앞의 떨리는 마음을 억지로 감추지 않고 솔직하게 적어 두었어요."
                },
                {
                    "kicker": "외투 안감 속에서 나온 여덟 해의 비밀",
                    "svgId": "svg-pascal-geometry",
                    "cam": {"ox": 74, "oy": 46, "s0": 1.45, "s1": 1.82, "tx0": -8, "ty0": 0, "tx1": -12, "ty1": 0},
                    "durMs": 7800,
                    "text": "그가 세상을 떠난 뒤에야 외투 안감 속에서 발견된 양피지 『메모리알』. 남을 설득하는 논증이 아니라, 마지막 날까지 심장 위에 품고 간 내밀한 고백이었습니다.",
                    "kid": "파스칼이 세상을 떠난 뒤에야 낡은 외투 안감 속에서 작은 양피지가 발견되었어요. 남에게 자랑하지 않고 끝까지 가슴 가까이에 품고 다닌 기록이었지요."
                },
                {
                    "kicker": "빈 의자에 남겨 두는 질문",
                    "img": "../assets/study/pascal-portrait.jpg",
                    "alt": "블레즈 파스칼 초상 전체",
                    "cam": {"ox": 50, "oy": 36, "s0": 1.18, "s1": 1.02, "tx0": 0, "ty0": 0, "tx1": 0, "ty1": 0},
                    "durMs": 7600,
                    "text": "정교한 계산의 세계와 말로 다 옮길 수 없는 마음의 떨림 사이에서, 오늘 내가 가장 정직하게 마주하고 있는 물음은 무엇인가요?",
                    "kid": "정확히 계산하는 머리와 따뜻하게 느끼는 마음, 오늘 내 안에서는 두 마음이 어떤 이야기를 나누고 있나요?"
                }
            ]
        },

        # 3. 제임스 클러크 맥스웰
        {
            "slug": "maxwell",
            "no": "III",
            "yearBadge": "1874–1876",
            "shortTab": "맥스웰",
            "eyebrow": "1874–1876년 케임브리지 · 캐번디시 연구소와 노동자 야학",
            "name": "제임스 클러크 맥스웰",
            "title": "제임스 클러크 맥스웰 — 빨리 낡는 과학 가설에 성경을 묶어 두지 말라",
            "sub": "전기·자기·빛을 네 줄의 방정식으로 통합하고 12년간 노동자 야학을 무보수로 지킨 물리학자가, 주교의 과학 변증 청탁을 정중하고 단호하게 거절한 편지",
            "coverImg": "../assets/study/maxwell-portrait.jpg",
            "coverPos": "50% 22%",
            "leadAdult": "아인슈타인이 자신의 서재 벽에 초상을 걸어 두었던 전자기학의 완성자 맥스웰은, 저녁마다 일하는 청년들의 야학 교실을 12년 동안 지키고 병든 아내를 헌신으로 간호한 따뜻한 사람이자, 최신 물리학 이론으로 성경을 증명하려는 유혹을 스스로 거절한 정직한 과학자였습니다.",
            "leadKid": "전기와 자석과 빛이 한 가족이라는 걸 네 줄의 수식으로 밝혀낸 맥스웰은, 12년 동안 밤마다 일하는 청년들에게 무료로 과학을 가르쳐 준 다정한 선생님이었어요. 그리고 과학 가설은 늘 새로워지니 성경을 거기에 억지로 묶어 두지 말자고 정중히 말했답니다.",
            "cinemaLen": "여섯 장면 · 약 46초",
            "plates": [
                {
                    "id": "equations",
                    "tab": "맥스웰 방정식 4줄과 빛의 속도 유도",
                    "kind": "svg",
                    "svgId": "svg-maxwell-eq",
                    "slateClass": "copperplate",
                    "kickerLeft": "MAXWELL EQUATIONS · 1865 / 1873",
                    "kickerRight": "캐번디시 참나무 문 명문 & 파동 유도식",
                    "svgHtml": maxwell_formula_svg(),
                    "note": "이 안내서가 맥스웰의 1865년 왕립학회 논문 「전자기장의 역학 이론」 및 1874년 캐번디시 연구소 정문 라틴어 각문을 바탕으로 정밀 조판한 수식 도판.",
                },
                {
                    "id": "portrait",
                    "tab": "맥스웰 실물 초상 (1870년경)",
                    "kind": "img",
                    "contain": False,
                    "src": "../assets/study/maxwell-portrait.jpg",
                    "alt": "제임스 클러크 맥스웰의 1870년경 흑백 인물 사진",
                    "cap": "제임스 클러크 맥스웰 초상 사진, 1870년경. 훗날 아인슈타인이 뉴턴·패러데이와 나란히 자신의 서재 벽에 걸어 두었던 물리학자 (위키미디어 공용 · 퍼블릭 도메인).",
                    "creditUrl": "https://commons.wikimedia.org/wiki/File:James-Clerk-Maxwell-1831-1879.jpg",
                },
                {
                    "id": "tartan",
                    "tab": "1861년 세계 첫 컬러 사진 「타탄 리본」",
                    "kind": "img",
                    "contain": False,
                    "src": "../assets/study/maxwell-tartan-ribbon.jpg",
                    "alt": "맥스웰과 토머스 서턴이 1861년 적·녹·청 필터 합성으로 촬영한 세계 최초의 영구 컬러 사진 타탄 리본",
                    "cap": "맥스웰이 빛의 삼원색 색채 인식을 실증하며 사진가 토머스 서턴과 함께 1861년 런던 왕립연구소에서 시연한 세계 최초의 영구 컬러 사진 「타탄 리본」 (퍼블릭 도메인).",
                    "creditUrl": "https://commons.wikimedia.org/wiki/File:Tartan_Ribbon.jpg",
                },
                {
                    "id": "cavendish",
                    "tab": "케임브리지 구 캐번디시 연구소 명판",
                    "kind": "img",
                    "contain": False,
                    "src": "../assets/study/cavendish-door.jpg",
                    "alt": "초대 소장 제임스 클러크 맥스웰의 이름이 새겨진 구 캐번디시 연구소 기념 명판",
                    "cap": "1874년 초대 캐번디시 물리학 교수 제임스 클러크 맥스웰이 문을 연 케임브리지 프리 스쿨 레인의 구 캐번디시 연구소 명판 (위키미디어 공용 · CC BY-SA 2.0).",
                    "creditUrl": "https://commons.wikimedia.org/wiki/File:Cambridge_-_Cavendish_Laboratory_-_geograph.org.uk_-_6887762.jpg",
                }
            ],
            "essayHeading": "네 줄의 빛 방정식 뒤편, 야학 교실과 병상을 지키던 저녁",
            "parasAdult": [
                "전기와 자기, 그리고 눈에 보이는 빛이 모두 같은 전자기장의 물결임을 네 줄의 미분방정식으로 밝혀낸 제임스 클러크 맥스웰(1831–1879)은 뉴턴과 아인슈타인 사이의 다리를 놓은 물리학자입니다. 실험실에서 전선과 자석으로 측정한 진공 유전율(ε₀)과 투자율(μ₀)로부터 파동의 전파 속도를 계산해 냈을 때, 그 수치가 밤하늘 별빛의 속도(초속 약 30만 킬로미터)와 정확히 맞아떨어지던 순간 인류는 비로소 빛의 정체를 이해하게 되었습니다.",
                "그러나 당대 동료들과 제자들이 맥스웰을 회상할 때 천재성보다 먼저 떠올린 것은 그의 깊고 조용한 다정함이었습니다. 애버딘 마리샬 칼리지와 런던 킹스 칼리지, 케임브리지로 이어지는 12년 동안 그는 낮의 고된 대학 강의가 끝나면 저녁마다 노동자 야학(Working Men’s College) 교실로 걸어갔습니다. 하루 종일 공장과 작업장에서 일한 직공들에게 보수 한 푼 받지 않고 광학과 실험 물리학을 눈높이에 맞춰 강의했고, 학창 시절 열병에 걸린 학우의 머리맡을 밤새 지켰듯 만성 병고에 시달리던 아내 캐서린을 돌볼 때면 사주일 넘게 침대에 눕지 않은 채 서재 안락의자에서 쪽잠을 자며 간호했습니다. 마흔여덟 해의 짧은 생을 마감하던 1879년 가을, 자신의 어머니를 앗아 간 것과 같은 말기 복부 암 통증이 찾아왔을 때조차 병약한 아내가 놀랄까 봐 끝내 신음 한 줄 내색하지 않았던 사람입니다.",
                "1874년 케임브리지 캐번디시 연구소의 초대 소장을 맡아 실험실을 설계할 때, 그는 정문 참나무 문짝 위에 라틴어 시편 111편 2절(“주께서 하신 일들이 크시니, 이를 기뻐하는 모든 이가 탐구하도다”)을 새겨 넣게 했습니다. 자연 법칙을 끝까지 파고드는 실험 정신이야말로 조금도 두려워하거나 타협할 필요 없는 정직한 기쁨이라고 믿었기 때문입니다.",
                "바로 그 정직함이 가장 또렷하게 빛난 문서가 1876년 11월 22일의 편지입니다. 글로스터와 브리스틀의 성공회 주교 찰스 존 엘리고트(C. J. Ellicott)가 창세기 1장에서 태양보다 먼저 창조된 첫째 날의 ‘빛’을 설명하는 주석서에 맥스웰의 최신 전자기파·에테르 이론을 과학적 증거로 인용해도 좋겠느냐고 정중히 물어왔습니다. 자신의 연구가 성경 변증의 권위 있는 방패로 쓰일 기회였으나, 맥스웰은 특유의 온화한 유머와 단호한 학자적 양심으로 그 제안을 거절합니다. 오늘의 과학 가설은 내일의 실험 앞에서 언제든 수정되고 묻힐 수 있는 잠정적 도구일 뿐이며, 성경의 깊은 의미를 한 시대의 과학 가설 위에 얹어 두는 일은 과학과 신앙 모두를 불신에 빠뜨린다는 대답이었습니다."
            ],
            "parasKid": [
                "전기와 자석, 그리고 반짝이는 빛이 사실은 모두 같은 ‘전자기파’라는 것을 네 줄의 수식으로 밝혀낸 제임스 클러크 맥스웰(1831–1879)은 현대 물리학의 문을 연 과학자예요. 1861년에는 빨강·초록·파랑 세 가지 빛을 겹쳐 세계 최초의 컬러 사진 「타탄 리본」을 찍어 사람들을 깜짝 놀라게 했지요.",
                "하지만 주변 사람들은 맥스웰을 ‘천재 과학자’보다 ‘가장 다정한 이웃’으로 먼저 기억했어요. 대학에서 바쁘게 가르치고 난 저녁이면 무려 12년 동안이나 ‘노동자 야학’으로 찾아가, 낮 동안 일하느라 학교에 다니지 못한 청년들에게 돈 한 푼 받지 않고 과학을 가르쳐 주었거든요. 아픈 친구와 병약한 아내 캐서린을 몇 주씩 잠을 줄여 가며 직접 간호했고, 말년에 자기 배에 큰 병이 찾아왔을 때조차 아내가 걱정할까 봐 아픈 내색을 조금도 하지 않았답니다.",
                "맥스웰은 케임브리지에 캐번디시 연구소를 세우면서 무거운 참나무 정문에 “주께서 하신 일들이 크시니, 이를 기뻐하는 모든 이가 연구하도다”라는 시편 구절을 새겨 넣었어요. 자연을 정직하게 실험하고 탐구하는 일이 참된 기쁨이라고 믿었기 때문이에요.",
                "1876년 11월 22일, 엘리고트 주교님이 맥스웰에게 편지를 보내 창세기 첫째 날의 ‘빛’을 최신 빛 이론으로 증명하는 책에 써도 되겠느냐고 물었어요. 그러자 맥스웰은 정중하면서도 분명하게 거절했어요. 과학 가설은 새로운 실험이 나오면 금방 바뀌는데, 성경 해석을 한때의 과학 가설 위에 올려놓으면 과학과 성경 둘 다 정직함을 잃게 된다는 지혜로운 대답이었답니다."
            ],
            "quoteAdult": "만일 제가 과학 가설 하나를 새로 제안하고 싶은 유혹을 느낀다 해도, 성경 구절을 풀이하기 위해 그 가설을 끌어들이는 일만은 기필코 삼가려 합니다. 과학 가설이 변하는 속도는 성경 해석보다 자연히 훨씬 빠르므로, 성경 해석을 특정 가설 위에 세워 두면 이미 땅에 묻혔어야 할 낡은 가설을 성경이 억지로 지상에 붙잡아 두는 꼴이 되고, 동시에 그 성경 구절마저 세상의 불신을 입게 될 것입니다.",
            "quoteKid": "제가 새로운 과학 가설을 세운다 해도, 성경 구절을 설명하려고 그 가설을 끌어다 쓰는 일은 꼭 삼가고 싶습니다. 과학 가설이 바뀌는 속도는 성경 해석보다 훨씬 빠르기 때문에, 성경을 어느 한 가설 위에 올려두면 이미 땅에 묻혔어야 할 낡은 가설을 억지로 붙잡아 두는 셈이 되고 성경 말씀까지 못 믿을 말처럼 오해받게 됩니다.",
            "quoteCite": "제임스 클러크 맥스웰, 찰스 존 엘리고트 주교에게 보낸 답장, 1876년 11월 22일 (Campbell & Garnett, 『제임스 클러크 맥스웰의 생애』, 1882 수록)",
            "rtLeftLabel": "자연과 수식이 묻는 것",
            "rtLeftAdult": "전하와 전류, 자기장과 빛의 파동은 어떤 미분방정식과 반복 가능한 정밀 실험 속에서 그 법칙을 드러내는가?",
            "rtLeftKid": "전기와 자석의 힘, 그리고 빛의 빠르기는 어떤 실험과 수식을 통해 정확히 밝혀낼 수 있을까?",
            "rtRightLabel": "삶과 신앙이 묻는 것",
            "rtRightAdult": "참나무 문을 열고 실험실로 들어섰다가 저녁이면 야학 교실로 향하던 지식인은, 배운 진리로 누구의 고단한 곁을 지킬 것인가?",
            "rtRightKid": "자연의 놀라운 원리를 배운 우리는, 그 지식으로 오늘 누구에게 다정하고 정직한 이웃이 되어 줄까?",
            "emptyChairAdult": "내 믿음이나 확신을 당장 그럴듯하게 뒷받침해 줄 유행 이론이 눈앞에 놓였을 때, 맥스웰처럼 정중히 사양할 수 있는 지적 절제는 어디에서 올까요?",
            "emptyChairKid": "내 생각을 이기게 해 줄 그럴듯한 말이라도 아직 확실하지 않다면 잠시 내려놓을 줄 아는 정직함, 우리는 어떻게 연습할 수 있을까요?",
            "origLangLabel": "영어 원문 · Letter to C. J. Ellicott, Bishop of Gloucester and Bristol (22 November 1876)",
            "origText": "But I should be very sorry if an interpretation founded on a most conjectural scientific hypothesis were to get fastened to the text in Genesis, even if by so doing it got rid of an old mechanical alliteration which has long survived its scientific value.\n\nThe rate of change of scientific hypothesis is naturally much more rapid than that of Biblical interpretation, so that if an interpretation is founded on such an hypothesis, it may help to keep the hypothesis above ground long after it ought to be buried and forgotten, while at the same time bringing discredit on the truth of the passage.",
            "origKoText": "아직 상당 부분 추측에 머물러 있는 과학 가설에 기초한 해석이 창세기 본문에 단단히 묶여 버린다면 저는 매우 유감스러울 것입니다. 비록 그렇게 함으로써 과학적 수명을 다하고도 오래 살아남은 낡은 기계론적 풀이 하나를 치워 낼 수 있다 하더라도 말입니다.\n\n과학 가설이 변하는 속도는 성경 해석의 변화 속도보다 자연히 훨씬 빠릅니다. 그러므로 어떤 성경 해석을 그러한 가설 위에 세워 두면, 이미 땅에 묻혀 잊혔어야 할 가설을 그 해석이 지상에 억지로 붙잡아 두는 구실을 하게 될 뿐 아니라, 동시에 그 성경 대목의 진실성에까지 불신을 초래하게 될 것입니다.",
            "deepSections": [
                {
                    "h": "1876년 편지가 보여 주는 ‘에테르(Luminiferous Aether)’의 역사적 역설",
                    "p": [
                        "맥스웰의 1876년 11월 22일 답장이 오늘날 과학사학자들에게 더욱 놀라운 예견으로 읽히는 까닭이 있습니다. 당시 엘리고트 주교가 창세기 1장 3절(‘빛이 있으라’)의 과학적 근거로 끌어들이고 싶어 했던 것은 빛을 전달하는 우주 매질로 가정되던 19세기 물리학의 ‘광학 에테르(aether)’ 가설이었습니다.",
                        "맥스웰 자신도 전자기파 방정식을 유도하는 과정에서 에테르 모형을 다뤘지만, 그것이 실험으로 직접 검증되지 않은 잠정적 가설임을 누구보다 정확히 알고 있었습니다. 실제로 편지를 쓴 지 불과 11년 뒤인 1887년 마이컬슨-몰리 실험과 1905년 아인슈타인의 특수상대성이론을 거치며 ‘에테르 가설’은 물리학에서 완전히 폐기되어 땅에 묻혔고, 오직 맥스웰의 네 줄 미분방정식만 살아남았습니다. 만일 그때 주교의 청탁대로 창세기 본문을 에테르 가설에 묶어 두었더라면, 맥스웰이 경고한 그대로의 일이 한 세대도 지나지 않아 벌어졌을 것입니다."
                    ]
                },
                {
                    "h": "노동자 야학 12년과 캐번디시 연구소의 열린 실험 정신",
                    "p": [
                        "1854년 케임브리지에서 기독교 사회주의자 프레더릭 데니슨 모리스(F. D. Maurice) 등이 설립한 ‘노동자 대학(Working Men’s College)’은 산업혁명기 장시간 노동으로 교육에서 소외된 성인 노동자들을 위한 야간 학교였습니다. 맥스웰은 케임브리지 시절부터 애버딘과 런던 킹스 칼리지 재직기까지 12년 가까이 저녁 강의를 자청해 직접 실험 기구를 들고 가 가르쳤고, 시험 감독과 소풍까지 함께 다녔습니다.",
                        "또한 그가 캐번디시 연구소를 열면서 세운 원칙은 ‘남의 권위 있는 수식을 외우는 곳’이 아니라 모든 연구생이 자기 손으로 오차를 재고 기구를 다루며 자연의 실제 대답을 직접 듣는 공간이었습니다. 학문적 정직함과 약한 이웃을 향한 겸손한 돌봄은 맥스웰의 삶에서 두 조각으로 나뉜 적이 없었습니다."
                    ]
                }
            ],
            "biblio": [
                "Lewis Campbell & William Garnett, The Life of James Clerk Maxwell, With a Selection from His Correspondence and Occasional Writings, London: Macmillan, 1882, pp. 393–394 (1876년 11월 22일 엘리고트 주교 수신 서한 전문).",
                "James Clerk Maxwell, 'A Dynamical Theory of the Electromagnetic Field', Philosophical Transactions of the Royal Society of London, Vol. 155 (1865), pp. 459–512.",
                "Basil Mahon, The Man Who Changed Everything: The Life of James Clerk Maxwell, Wiley, 2003."
            ],
            "relatedCards": [
                {"t": "볼로냐 산 페트로니오 대성당의 자오선", "href": "../index.html#hub?focus=sci-meridian"},
                {"t": "생트샤펠", "href": "../deep/house-chapelle.html"},
                {"t": "이암 마을", "href": "../deep/care-eyam.html"}
            ],
            "cinema": [
                {
                    "kicker": "1865년 · 네 줄의 수식이 밝힌 빛의 정체",
                    "svgId": "svg-maxwell-eq",
                    "cam": {"ox": 50, "oy": 48, "s0": 1.0, "s1": 1.16, "tx0": 0, "ty0": 0, "tx1": 0, "ty1": 0},
                    "durMs": 7400,
                    "text": "전기와 자기, 그리고 밤하늘의 별빛이 모두 하나의 전자기파임을 밝혀낸 네 줄의 방정식. 제임스 클러크 맥스웰이 인류에게 건넨 언어입니다.",
                    "kid": "전기와 자석, 그리고 반짝이는 빛이 모두 한 가족이라는 걸 네 줄의 수식으로 밝혀낸 물리학자, 제임스 클러크 맥스웰의 서재입니다."
                },
                {
                    "kicker": "실험실 상수에서 빛의 속도 c 가 도출되던 순간",
                    "svgId": "svg-maxwell-eq",
                    "cam": {"ox": 52, "oy": 84, "s0": 1.48, "s1": 1.88, "tx0": 0, "ty0": -10, "tx1": 0, "ty1": -14},
                    "durMs": 7500,
                    "text": "책상 위 전선과 자석에서 잰 상수 ε₀, μ₀의 역제곱근을 계산하자 초속 30만 킬로미터, 곧 빛의 속도가 정확히 걸어 나왔습니다.",
                    "kid": "실험실에서 전선과 자석으로 잰 숫자를 계산해 보니, 놀랍게도 1초에 지구를 일곱 바퀴 반 도는 ‘빛의 속도’와 똑같이 맞아떨어졌어요."
                },
                {
                    "kicker": "1861년 「타탄 리본」과 12년의 노동자 야학",
                    "img": "../assets/study/maxwell-tartan-ribbon.jpg",
                    "alt": "맥스웰의 1861년 세계 최초 컬러 사진 타탄 리본",
                    "cam": {"ox": 50, "oy": 48, "s0": 1.08, "s1": 1.38, "tx0": 0, "ty0": 0, "tx1": 0, "ty1": 0},
                    "durMs": 7500,
                    "text": "세계 첫 컬러 사진을 선보인 이 천재 물리학자는, 저녁이면 12년 동안 일하는 청년들의 야학 교실로 찾아가 무보수로 과학을 나누고 병든 아내를 밤새 간호했습니다.",
                    "kid": "세계 첫 컬러 사진을 찍은 맥스웰은, 저녁마다 12년 동안 일하는 청년들의 야학 교실을 무료로 지키고 아픈 아내를 정성껏 간호한 따뜻한 사람이었어요."
                },
                {
                    "kicker": "케임브리지 캐번디시 연구소 참나무 정문 (1874)",
                    "svgId": "svg-maxwell-eq",
                    "cam": {"ox": 50, "oy": 12, "s0": 1.55, "s1": 1.92, "tx0": 0, "ty0": 12, "tx1": 0, "ty1": 15},
                    "durMs": 7400,
                    "text": "캐번디시 연구소 참나무 문에 시편 구절을 새겼던 그에게, 1876년 늦가을 한 주교가 창세기의 빛을 최신 물리학 가설로 변증해 달라는 청탁을 보내옵니다.",
                    "kid": "연구소 문에 시편 말씀을 새겼던 맥스웰에게, 어느 날 주교님이 최신 빛 가설로 창세기를 증명하는 책에 써도 되겠느냐고 편지를 보내왔어요."
                },
                {
                    "kicker": "1876년 11월 22일 · 정중하고 단호한 거절 답장",
                    "img": "../assets/study/maxwell-portrait.jpg",
                    "alt": "맥스웰의 고요한 눈빛 클로즈업",
                    "cam": {"ox": 50, "oy": 26, "s0": 1.32, "s1": 1.78, "tx0": 0, "ty0": 4, "tx1": 0, "ty1": 6},
                    "durMs": 8200,
                    "text": "“과학 가설이 변하는 속도는 성경 해석보다 훨씬 빠르므로, 성경 해석을 특정 가설 위에 세워 두면 이미 땅에 묻혔어야 할 낡은 가설을 억지로 붙잡아 두는 꼴이 됩니다.”",
                    "kid": "“과학 가설은 성경 해석보다 훨씬 빨리 바뀌므로, 성경을 한때의 가설 위에 세워 두면 낡은 가설에 성경까지 함께 묶여 불신을 입게 됩니다.”"
                },
                {
                    "kicker": "빈 의자에 남겨 두는 질문",
                    "img": "../assets/study/maxwell-portrait.jpg",
                    "alt": "맥스웰 초상 전체",
                    "cam": {"ox": 50, "oy": 35, "s0": 1.18, "s1": 1.02, "tx0": 0, "ty0": 0, "tx1": 0, "ty1": 0},
                    "durMs": 7600,
                    "text": "잠정적인 가설을 영원한 진리의 방패로 삼지 않기로 한 1876년의 절제가, 오늘 우리의 지성과 양심에는 어떤 여유를 건네주나요?",
                    "kid": "내 생각을 당장 유리하게 해 줄 말이라도 끝까지 정직하게 살피는 마음, 오늘 우리는 어디에서 배울 수 있을까요?"
                }
            ]
        },

        # 4. 조르주 르메트르
        {
            "slug": "lemaitre",
            "no": "IV",
            "yearBadge": "1931–1951",
            "shortTab": "르메트르",
            "eyebrow": "1931–1951년 루뱅과 패서디나 · 칠판 앞의 사제 물리학자",
            "name": "조르주 르메트르",
            "title": "조르주 르메트르 — 빅뱅 방정식은 신학의 창조 증명 도구가 아니다",
            "sub": "아인슈타인 방정식에서 팽창 우주와 ‘원시 원자’를 이끌어낸 사제 물리학자가, 교황청이 빅뱅 우주론을 창조의 과학적 증명으로 쓰려 하자 직접 찾아가 만류한 기록",
            "coverImg": "../assets/study/lemaitre-einstein-1933.jpg",
            "coverPos": "52% 24%",
            "leadAdult": "가톨릭 사제이자 루뱅 대학 물리학 교수였던 조르주 르메트르는 현대 빅뱅 우주론의 수리적 초석을 놓았으면서도, 물리학의 시공간 기원과 신학의 창조를 억지로 하나로 섞으려는 교회 안팎의 시도에 맞서 평생 ‘서로 대체할 수 없는 두 갈래 길’의 경계를 지켰습니다.",
            "leadKid": "신부님이자 물리학 교수였던 조르주 르메트르는 우주가 점점 커지고 있다는 ‘빅뱅 우주론’의 씨앗을 처음 계산해 냈어요. 하지만 자기 이론을 ‘하나님이 세상을 만들었다는 과학 증거’로 쓰려던 교회의 움직임 앞에서는 과학과 신앙의 자리를 정직하게 구분해 달라고 직접 설득했답니다.",
            "cinemaLen": "여섯 장면 · 약 46초",
            "plates": [
                {
                    "id": "slate",
                    "tab": "아인슈타인 장방정식과 르메트르 팽창 칠판",
                    "kind": "svg",
                    "svgId": "svg-lemaitre-slate",
                    "slateClass": "",
                    "kickerLeft": "EINSTEIN–LEMAÎTRE COSMOLOGY · 1927 / 1931",
                    "kickerRight": "슬레이트 칠판 수식 복원 조판",
                    "svgHtml": lemaitre_slate_svg(),
                    "note": "이 안내서가 조르주 르메트르의 1927년 브뤼셀 과학회 논문 「일정한 질량을 가지며 반지름이 커지는 균질 우주」 및 아인슈타인 장방정식을 바탕으로 조판한 칠판 도판.",
                },
                {
                    "id": "pasadena-1933",
                    "tab": "1933년 패서디나 세미나의 르메트르와 아인슈타인",
                    "kind": "img",
                    "contain": False,
                    "src": "../assets/study/lemaitre-einstein-1933.jpg",
                    "alt": "1933년 1월 캘리포니아 공과대학에서 로버트 밀리컨, 로만 칼라 복장의 조르주 르메트르, 알베르트 아인슈타인이 나란히 서 있는 흑백 사진",
                    "cap": "1933년 1월 미국 패서디나 캘리포니아 공과대학(Caltech) 우주론 세미나 직후. 왼쪽부터 로버트 밀리컨, 사제 복장의 조르주 르메트르, 알베르트 아인슈타인 (위키미디어 공용 · 퍼블릭 도메인).",
                    "creditUrl": "https://commons.wikimedia.org/wiki/File:MillikanLemaitreEinstein.jpg",
                }
            ],
            "essayHeading": "칠판 위의 우주상수 Λ 와 교황청으로 향한 발걸음",
            "parasAdult": [
                "1927년 벨기에 루뱅 가톨릭 대학의 젊은 물리학 교수이자 교구 사제였던 조르주 르메트르(1894–1966)는 아인슈타인의 일반상대성이론 중력장 방정식을 풀다가 대담한 결론에 도달합니다. 당시 아인슈타인을 비롯한 대부분의 물리학자들은 우주가 영원히 정지해 있다고 믿었고, 중력 수축을 막기 위해 방정식에 우주상수(Λ) 항까지 덧붙여 놓은 상태였습니다. 그러나 르메트르는 공간의 눈금 인자 a(t)가 시간에 따라 팽창하는 동적 해를 도출하고, 멀리 떨어진 은하일수록 더 빠르게 멀어진다는 후퇴 속도 비례식까지 허블보다 두 해 앞서 계산해 냈습니다.",
                "처음 솔베이 회의에서 르메트르를 만났을 때만 해도 “당신의 수학 계산은 완벽하지만 물리적 직관은 끔찍하다”며 고개를 저었던 아인슈타인은, 에딩턴의 중개와 윌슨산 천문대의 적색편이 관측이 잇따르자 자신의 정적 우주 선입견을 거두어들였습니다. 1931년 르메트르는 『네이처(Nature)』에 보낸 짧은 서한에서 우주의 팽창을 시간 역순으로 되감으면 모든 물질과 시공간이 하나의 양자적 씨앗, 곧 ‘원시 원자(Primeval Atom)’로 모인다는 현대 빅뱅 우주론의 원형을 제안합니다. 1933년 1월 패서디나 세미나에서 발표를 끝까지 들은 아인슈타인이 자리에서 일어나 박수를 보내며 나란히 사진기를 마주한 장면은 20세기 물리학사의 잊히지 않는 순간이 되었습니다.",
                "흥미롭게도 르메트르는 처음부터 ‘성경의 창조 교리를 입증하려고’ 팽창 우주를 연구했다는 세간의 오해를 누구보다 경계했습니다. 오히려 당시 물리학계 일각에서는 ‘우주에 시작이 있다’는 가설이 기독교 창조론을 몰래 물리학에 끌어들인 것 아니냐며 의심의 눈초리를 보냈고(영국의 프레드 호일이 라디오 방송에서 이를 비꼬며 붙인 별명이 바로 ‘빅뱅’이었습니다), 반대로 교회 안에서는 물리학이 마침내 창세기 1장 1절을 증명해 냈다며 환호하려는 움직임이 일었습니다.",
                "결정적 시험대는 1951년 11월 로마에서 찾아왔습니다. 교황 비오 12세가 교황청 과학원 연설(「Un’ora」)에서 빅뱅 우주론을 가리켜 “현대 과학이 태초의 ‘빛이 있으라’는 창조의 순간을 목격한 듯 확증했다”고 선언한 것입니다. 자신의 평생 업적이 교회의 최고 권위로부터 상찬받는 자리였지만, 르메트르는 깊은 우려를 품고 바티칸 천문대장 대니얼 오코넬 신부 등 과학 고문들과 함께 직접 교황청을 설득하러 나섰습니다. 물리학의 ‘원시 원자’는 관측과 수식으로 탐구하는 시공간의 자연적 초기 상태일 뿐 무(無)로부터의 형이상학적·신학적 창조와 동일시될 수 없으며, 만일 과학 이론이 훗날 수정되면 신앙마저 흔들리고 유물론자나 신앙인 모두에게 학문의 자유를 해친다는 직언이었습니다. 그다음 해인 1952년 국제천문연맹(IAU) 로마 총회 연설에서 교황은 더 이상 물리학 우주론을 창조의 과학적 증명으로 인용하지 않았습니다."
            ],
            "parasKid": [
                "하얀 사제 옷깃을 한 채 칠판 앞에서 어려운 아인슈타인 방정식을 척척 풀어내던 벨기에의 조르주 르메트르(1894–1966)는 신부님이자 물리학 교수였어요. 옛날 과학자들은 우주가 영원히 멈춰 있다고 생각했지만, 르메트르는 수식을 풀어 우주가 풍선처럼 점점 커지고 있다는 사실을 밝혀냈어요.",
                "시간을 거꾸로 되감아 보면 온 우주가 아주 작은 하나의 씨앗(‘원시 원자’)에서 출발했다는 생각, 오늘날 우리가 부르는 ‘빅뱅 우주론’의 첫걸음이었지요. 처음에는 반신반의하던 아인슈타인도 실제 별빛 관측 결과를 확인한 뒤에는 1933년 미국 패서디나 세미나에서 르메트르 옆에 나란히 서서 환하게 웃으며 사진을 찍었어요.",
                "그런데 르메트르를 가장 깊게 고민하게 만든 일은 1951년 교회 안에서 일어났어요. 교황청 연설에서 빅뱅 우주론을 가리켜 “현대 과학이 성경의 천지창조를 과학으로 증명했다!”라고 크게 발표하려 한 거예요. 자기 연구가 칭찬받는 일이었지만 르메트르는 오히려 걱정스러운 마음으로 직접 설득에 나섰어요.",
                "물리학이 계산하는 ‘시공간의 첫 순간’과 신앙이 고백하는 ‘하나님의 창조’는 서로 대신할 수 없는 다른 질문이기 때문이에요. 과학은 언제든 새로운 관측 앞에서 자유롭게 연구되어야 하고, 믿음 역시 과학 가설 하나에 매달리지 않아야 두 길 모두 정직할 수 있다는 뜻이었답니다."
            ],
            "quoteAdult": "진리로 향하는 두 갈래 길이 있었고, 저는 그 두 길을 모두 따르기로 마음먹었습니다. 제가 보기에는 이러한 물리학 이론은 어떠한 형이상학적 질문이나 종교적 질문의 바깥에 온전히 머물러 있습니다. 그것은 유물론자에게도 초월적 존재를 부정할 자유를 남겨 두며, 신앙인에게도 자유롭게 예배할 자리를 남겨 줍니다.",
            "quoteKid": "진리를 향해 걸어가는 두 갈래 길이 있었고, 저는 두 길을 모두 소중히 걷기로 마음먹었습니다. 물리학의 우주 이론은 종교를 강요하거나 대신하는 도구가 아닙니다. 과학을 연구하는 사람도, 믿음을 지닌 사람도 서로의 자리를 침범하지 않을 때 가장 자유롭고 정직할 수 있습니다.",
            "quoteCite": "조르주 르메트르, 1933년 2월 19일 『뉴욕 타임스 매거진』 대담 및 1958년 제11차 솔베이 물리학 회의 연설",
            "rtLeftLabel": "자연과 수식이 묻는 것",
            "rtLeftAdult": "은하들의 적색편이와 우주배경복사, 상대론적 중력장 방정식을 거슬러 올라갈 때 초기 시공간과 물질은 어떻게 팽창하고 진화했는가?",
            "rtLeftKid": "멀어지는 은하들의 빛과 중력 방정식을 거꾸로 따라가면, 아주 옛날 초기 우주는 어떻게 퍼져 나갔을까?",
            "rtRightLabel": "삶과 신앙이 묻는 것",
            "rtRightAdult": "물리학이 시공간의 가장 이른 찰나를 어떻게 기술하든, 왜 ‘아무것도 없음’이 아니라 이 세계와 우리가 존재하며 서로를 사랑하고 있는가?",
            "rtRightKid": "우주가 어떤 물리 법칙으로 시작되었든, 왜 아무것도 없는 빈 공간 대신 이 아름다운 세상과 우리가 살아 숨 쉬고 있을까?",
            "emptyChairAdult": "내 업적이 권위 있는 집단의 박수를 받을 수 있는 순간에도 학문적 경계선을 지키기 위해 스스로 한 걸음 물러설 수 있다면, 그것은 어떤 정직함일까요?",
            "emptyChairKid": "칭찬받는 쉬운 길 대신 과학과 믿음 두 가지 모두의 정직함을 지키려 했던 르메트르의 모습에서 어떤 마음이 느껴지나요?",
            "origLangLabel": "영어·프랑스어 원문 · 11th Solvay Conference (1958, 'The Primeval Atom Hypothesis and the Problem of the Clusters of Galaxies') & Nature (9 May 1931)",
            "origText": "As far as I can see, such a theory remains entirely outside any metaphysical or religious question. It leaves the materialist free to deny any transcendental Being. He may keep, for the bottom of space-time, the same attitude of mind he has been able to adopt for events occurring in non-singular places in space-time. For the believer, it removes any attempt at familiarity with God, as were Laplace's flick or Jeans' finger. It is consonant with the wording of Isaias speaking of the 'Hidden God', hidden even in the beginning of creation.",
            "origKoText": "제가 볼 수 있는 한, 그러한 물리학 이론은 어떠한 형이상학적·종교적 물음의 바깥에 온전히 놓여 있습니다. 그 이론은 유물론자에게 초월적 존재를 부정할 자유를 그대로 남겨 줍니다. 그는 시공간의 특이하지 않은 지점들에서 일어나는 사건들을 대할 때 취했던 것과 똑같은 마음가짐을 시공간의 밑바닥에 대해서도 유지할 수 있습니다. 한편 신앙인에게 이 이론은 라플라스의 ‘손가락 튕김’이나 진스의 ‘손가락’처럼 하나님을 물리적 빈틈의 작동 장치로 격하해 버릇없이 다루려는 모든 시도를 거두어 줍니다. 이는 창조의 시작에서조차 숨어 계신 이사야서의 ‘숨어 계신 하나님(Deus absconditus)’이라는 말씀과도 조화를 이룹니다.",
            "deepSections": [
                {
                    "h": "1931년 『네이처』 서한에서 르메트르가 직접 지워 낸 마지막 문단",
                    "p": [
                        "최근 과학사 연구(마리오 리비오의 2011년 왕립학회 고문서 대조 연구 등)는 르메트르의 학문적 결벽에 가까운 절제를 보여 주는 흥미로운 사료를 발굴했습니다. 1927년 프랑스어 논문이 1931년 영국 『왕립천문학회 월보(MNRAS)』에 영역될 때 우주의 팽창률을 다룬 일부 단락이 생략된 것도 계산 수치가 새 관측치로 갱신되었기 때문임이 친필 서한으로 확인되었을 뿐 아니라, 1931년 5월 『네이처』에 보낸 「물리학의 관점에서 본 세계의 시작」 원고 초안에서도 그는 마지막 문장(“창조 행위 이전에 시간과 공간이 존재했다고 생각하는 것은 완전히 잘못된 일이라 생각한다”)을 인쇄 직전 자기 손으로 직접 삭제했습니다.",
                        "물리학 학술지에 실리는 단 네 문단짜리 양자 우주론 논문에 혹여라도 신학적 어휘(‘창조 행위’)가 섞여 들어가 물리학자들의 순수한 과학적 논의를 흐릴까 봐 스스로 가위질을 한 것입니다."
                    ]
                },
                {
                    "h": "토마스 아퀴나스의 ‘창조(Creatio)’ 개념과 물리적 시간의 시작",
                    "p": [
                        "르메트르가 물리학의 ‘시공간의 시작(commencement naturel)’과 신학의 ‘창조(création)’를 엄격히 구별할 수 있었던 배경에는 루뱅 대학에서 깊이 공부한 고전 신학 전통도 자리하고 있었습니다. 이미 13세기 토마스 아퀴나스는 『세계의 영원성에 관하여』에서, 설령 우주가 시간적 첫 순간 없이 영원전부터 존재해 왔다고 가정하더라도 ‘무엇이든 지금 존재하게 하시는 존재론적 근원’으로서의 창조 신앙은 조금도 흔들리지 않는다고 논증한 바 있습니다.",
                        "따라서 르메트르에게 빅뱅 모형이 맞든 정상 우주론이 맞든 신앙의 본질은 물리학 경연장의 승패에 걸려 있지 않았습니다. 이 깊은 철학적 토대가 있었기에 그는 교황청 과학원장(1960–1966)을 맡은 만년에도 자연과학의 완전한 자율성을 끝까지 옹호할 수 있었습니다."
                    ]
                }
            ],
            "biblio": [
                "Georges Lemaître, 'Un Univers homogène de masse constante et de rayon croissant rendant compte de la vitesse radiale des nébuleuses extra-galactiques', Annales de la Société Scientifique de Bruxelles, A47 (1927), pp. 49–59.",
                "Georges Lemaître, 'The Beginning of the World from the Point of View of Quantum Theory', Nature, Vol. 127 (9 May 1931), p. 706.",
                "Georges Lemaître, 'The Primeval Atom Hypothesis and the Problem of the Clusters of Galaxies', in La structure et l'évolution de l'univers (11th Solvay Physics Conference), Brussels: Stoops, 1958, p. 7.",
                "Dominique Lambert, The Atom of the Universe: The Life and Work of Georges Lemaître, Copernicus Center Press, 2015."
            ],
            "relatedCards": [
                {"t": "베들레헴의 별과 조토의 혜성", "href": "../deep/bet-giotto.html"},
                {"t": "볼로냐 산 페트로니오 대성당의 자오선", "href": "../index.html#hub?focus=sci-meridian"},
                {"t": "도덕 성경 「설계자 하나님」", "href": "../deep/il-moralisee.html"}
            ],
            "cinema": [
                {
                    "kicker": "1927년 루뱅 대학 칠판 · 정지해 있지 않은 우주",
                    "svgId": "svg-lemaitre-slate",
                    "cam": {"ox": 50, "oy": 48, "s0": 1.0, "s1": 1.15, "tx0": 0, "ty0": 0, "tx1": 0, "ty1": 0},
                    "durMs": 7400,
                    "text": "벨기에 루뱅 대학의 칠판 앞. 사제이자 물리학자 조르주 르메트르가 아인슈타인의 중력 방정식 속에서 팽창하는 우주의 해를 읽어 냅니다.",
                    "kid": "벨기에 루뱅 대학의 어두운 칠판 앞이에요. 신부님이자 물리학 교수인 조르주 르메트르가 우주가 점점 커지고 있다는 수식을 풀어냅니다."
                },
                {
                    "kicker": "칠판 속 우주상수 Λ 항과 팽창 눈금 a(t)²",
                    "svgId": "svg-lemaitre-slate",
                    "cam": {"ox": 36, "oy": 34, "s0": 1.55, "s1": 2.05, "tx0": 6, "ty0": 6, "tx1": 9, "ty1": 8},
                    "durMs": 7600,
                    "text": "정적 우주를 붙잡아 두려던 우주상수 Λ 항과 시간마다 늘어나는 공간 눈금 a(t). 시간을 거꾸로 되감으면 우주는 하나의 ‘원시 원자’로 모입니다.",
                    "kid": "칠판 위 노란 분필로 표시된 Λ 항과 a(t) 수식을 가까이 볼까요? 시간을 거꾸로 돌리면 온 우주가 아주 작은 하나의 씨앗으로 모이게 돼요."
                },
                {
                    "kicker": "1933년 1월 패서디나 · 두 과학자의 만남",
                    "img": "../assets/study/lemaitre-einstein-1933.jpg",
                    "alt": "1933년 패서디나 캘리포니아 공과대학에서 나란히 선 밀리컨, 르메트르, 아인슈타인",
                    "cam": {"ox": 54, "oy": 38, "s0": 1.04, "s1": 1.22, "tx0": 0, "ty0": 0, "tx1": 0, "ty1": 0},
                    "durMs": 7400,
                    "text": "1933년 1월 패서디나 세미나. 처음엔 고개를 젓던 아인슈타인도 관측과 수식 앞에서 박수를 보내며 르메트르 곁에 나란히 섰습니다.",
                    "kid": "1933년 1월 미국 패서디나 세미나 직후에 찍은 실제 사진이에요. 발표를 경청한 아인슈타인이 르메트르 옆에 나란히 서서 미소를 짓고 있어요."
                },
                {
                    "kicker": "로만 칼라의 사제에서 아인슈타인에게로, 그리고 1951년의 만류",
                    "img": "../assets/study/lemaitre-einstein-1933.jpg",
                    "alt": "조르주 르메트르와 알베르트 아인슈타인의 얼굴 클로즈업 패닝",
                    "cam": {"ox": 62, "oy": 26, "s0": 1.65, "s1": 2.1, "tx0": 4, "ty0": 6, "tx1": -8, "ty1": 6},
                    "durMs": 8000,
                    "text": "1951년 교황청이 빅뱅 이론을 창조의 과학적 증명으로 인용하려 했을 때, 르메트르는 직접 찾아가 물리학과 신학을 섞지 말아 달라며 정중히 만류했습니다.",
                    "kid": "훗날 교황청이 빅뱅 이론을 천지창조의 과학 증거로 쓰려 했을 때, 르메트르는 물리학과 신앙은 서로 대신할 수 없는 다른 질문이라며 직접 설득했어요."
                },
                {
                    "kicker": "1958년 솔베이 물리학 회의의 육성",
                    "svgId": "svg-lemaitre-slate",
                    "cam": {"ox": 50, "oy": 82, "s0": 1.38, "s1": 1.68, "tx0": 0, "ty0": -8, "tx1": 0, "ty1": -12},
                    "durMs": 8000,
                    "text": "“진리로 향하는 두 갈래 길이 있었고 저는 두 길을 모두 따랐습니다. 이 물리학 이론은 유물론자와 신앙인 모두에게 사유의 자유를 온전히 남겨 둡니다.”",
                    "kid": "“진리로 향하는 두 갈래 길이 있었고, 과학과 믿음이 서로의 자리를 침범하지 않을 때 모든 사람이 가장 정직하고 자유로울 수 있습니다.”"
                },
                {
                    "kicker": "빈 의자에 남겨 두는 질문",
                    "img": "../assets/study/lemaitre-einstein-1933.jpg",
                    "alt": "1933년 르메트르와 아인슈타인 전체 사진",
                    "cam": {"ox": 56, "oy": 34, "s0": 1.2, "s1": 1.02, "tx0": 0, "ty0": 0, "tx1": 0, "ty1": 0},
                    "durMs": 7600,
                    "text": "서로 다른 층위의 두 질문을 억지로 하나로 우기지 않았기에 더 넓어진 지평을, 오늘 우리는 어떻게 걸어갈 수 있을까요?",
                    "kid": "서로 다른 두 질문을 억지로 합치지 않고 둘 다 정직하게 존중할 때, 우리의 대화는 얼마나 더 넓어질 수 있을까요?"
                }
            ]
        },

        # 5. 도스토옙스키와 시몬 베유
        {
            "slug": "dostoevsky-weil",
            "no": "V",
            "yearBadge": "1880 · 1942",
            "shortTab": "도스토옙스키 · 시몬 베유",
            "eyebrow": "1880년 상트페테르부르크 · 1942년 마르세유의 노트",
            "name": "도스토옙스키와 시몬 베유",
            "title": "도스토옙스키와 시몬 베유 — 무고한 고통 앞에서 값싼 해답을 거두다",
            "sub": "아이의 눈물 앞에서 섣부른 조화론을 거부한 『카라마조프 가의 형제들』의 물음과, 고통받는 이 곁에 생각을 비우고 머무는 ‘주의 기울임(Attention)’의 기록",
            "coverImg": "../assets/study/dostoevsky-perov-1872.jpg",
            "coverPos": "50% 24%",
            "leadAdult": "세 살배기 아들을 잃고 『카라마조프 가의 형제들』을 쓴 도스토옙스키와 자동차 공장 프레스 라인으로 내려간 철학자 시몬 베유는, 타인의 불행 앞에서 성급한 교리적 설명이나 값싼 위로를 건네는 대신 끝까지 그 아픔의 무게를 지우지 않고 곁에 머무는 정직함을 택했습니다.",
            "leadKid": "어린 아들을 잃고 깊은 슬픔 속에서 글을 쓴 도스토옙스키와, 공장 노동자들과 아픔을 함께 나눈 철학자 시몬 베유는, 슬퍼하는 사람에게 섣불리 ‘다 괜찮아질 거야’라고 쉽게 말하기보다 조용히 곁에 앉아 ‘무엇 때문에 아픈가요’ 하고 귀 기울이는 마음을 일깨워 주었어요.",
            "cinemaLen": "여섯 장면 · 약 46초",
            "plates": [
                {
                    "id": "perov-dostoevsky",
                    "tab": "페로프 「도스토옙스키 초상」 (1872)",
                    "kind": "img",
                    "contain": False,
                    "src": "../assets/study/dostoevsky-perov-1872.jpg",
                    "alt": "바실리 페로프가 1872년에 그린 표도르 도스토옙스키 유화 초상. 어두운 배경 속에서 두 손을 무릎 위에 맞잡고 깊은 생각에 잠겨 있다.",
                    "cap": "바실리 페로프, 「표도르 도스토옙스키 초상」, 1872년 · 모스크바 국립 트레티야코프 미술관 소장 (위키미디어 공용 · 퍼블릭 도메인).",
                    "creditUrl": "https://commons.wikimedia.org/wiki/File:Vasily_Perov_-_%D0%9F%D0%BE%D1%80%D1%82%D1%80%D0%B5%D1%82_%D0%A4.%D0%9C.%D0%94%D0%BE%D1%81%D1%82%D0%BE%D0%B5%D0%B2%D1%81%D0%BA%D0%BE%D0%B3%D0%BE_-_Google_Art_Project.jpg",
                },
                {
                    "id": "weil-photo",
                    "tab": "시몬 베유 생전 초상 사진",
                    "kind": "img",
                    "contain": False,
                    "src": "../assets/study/simone-weil-portrait.jpg",
                    "alt": "안경과 두꺼운 외투 차림의 철학자 시몬 베유 생전 흑백 사진",
                    "cap": "프랑스 철학자 시몬 베유(1909–1943)의 생전 초상 사진. 파리 고등사범학교를 졸업한 뒤 직접 공장 프레스 노동자로 일하며 『중력과 은총』, 『신은 기다린다』의 노트를 남겼다 (퍼블릭 도메인).",
                    "creditUrl": "https://commons.wikimedia.org/wiki/File:Simone_Weil_02.jpg",
                },
                {
                    "id": "weil-1921",
                    "tab": "젊은 시절의 시몬 베유 (1921)",
                    "kind": "img",
                    "contain": False,
                    "src": "../assets/study/simone-weil-1921.jpg",
                    "alt": "열두 살 무렵 또렷한 눈빛으로 정면을 응시하는 시몬 베유 사진",
                    "cap": "어린 시절부터 타인의 굶주림과 고통에 유달리 예민하게 공명했던 시몬 베유의 1921년 초상 사진 (위키미디어 공용 · 퍼블릭 도메인).",
                    "creditUrl": "https://commons.wikimedia.org/wiki/File:Simone_Weil_1921.jpg",
                }
            ],
            "essayHeading": "아이의 눈물 한 방울과 ‘당신은 지금 무엇 때문에 아픈가요’",
            "parasAdult": [
                "1878년 5월, 표도르 도스토옙스키(1821–1881)는 세 살배기 막내아들 알료샤를 갑작스러운 뇌전증 발작으로 잃었습니다. 작은 관 앞에서 무너져 내린 아버지가 그 상실의 한복판에서 써 내려간 마지막 소설이 『카라마조프 가의 형제들』(1880)입니다. 소설 제5권 「반역」과 「대심문관」 장에서 지식인 형 이반은 실제 신문 기사로 모은 아동 학대 사건들을 수도사 동생 알료샤 앞에 하나씩 꺼내 놓으며 묻습니다. 먼 훗날 세상의 모든 모순이 풀리고 영원한 조화가 이루어진다 한들, 그 조화의 주춧돌 아래에 죄 없는 아이가 추운 골방에서 흘린 눈물 한 방울이 값으로 치러져야 한다면 자기는 그 입장권을 정중히 반납하겠다고 말입니다.",
                "이 장면이 세계 문학사에서 비할 데 없는 무게를 지니는 까닭은, 누구보다 깊은 신앙을 품고 있던 작가 도스토옙스키가 무신론자 이반의 항변을 어설픈 호교론이나 교리 문답으로 손쉽게 제압하지 않았다는 데 있습니다. 그는 이반의 논리를 허수아비로 만들지 않고 인간 지성이 던질 수 있는 가장 날카롭고 정직한 칼날로 세워 두었습니다. 비평가들의 비난이 쏟아지자 도스토옙스키는 생의 마지막 비망록 수첩에 이렇게 적었습니다. “이 어리석은 자들은 꿈에도 생각해 보지 못할 만큼 거대한 부정의 힘을 나는 겪어 냈다. 나의 호산나는 거대한 의심의 용광로를 통과해 나왔다.” 소설 속에서 동생 알료샤 역시 형을 말로 논파하는 대신, 고통에 짓눌린 형에게 다가가 말없이 입을 맞추고 곁에 앉습니다.",
                "그로부터 예순 해 뒤, 프랑스의 젊은 철학자 시몬 베유(1909–1943)는 또 다른 자리에서 똑같은 정직함과 마주합니다. 파리 고등사범학교를 수석권으로 졸업한 철학 교수였지만, 책상머리 관념으로 노동자의 삶을 재단할 수 없다며 1934년 휴직계를 내고 르노 자동차 공장의 프레스 기계 앞에 직접 섰습니다. 만성 편두통 속에서 쇳조각에 손을 베이고 영혼까지 마모되는 극한의 불행(malheur)을 몸소 통과한 그녀는, 욥기에서 욥의 친구들이 쏟아냈던 것과 같은 ‘종교적 설명의 폭력’을 누구보다 날카롭게 간파했습니다.",
                "제2차 세계대전의 피란지 마르세유에서 조 에 부스케와 장 마리 페랭 신부에게 건넨 편지와 노트(『신은 기다린다』, 1942)에서 베유는 ‘주의 기울임(Attention)’이라는 낱말을 남깁니다. 상처 입은 사람 앞에서 “다 더 큰 섭리가 있어서 그래”라고 서둘러 의미를 붙여 버리는 말은 사실 타인의 고통을 마주하기 두려워 내 마음을 빨리 안심시키려는 도피일 때가 많습니다. 참된 지성과 사랑은 내 머릿속의 기성 정답을 텅 비운 채 고통받는 사람 앞에 멈춰 서서, 오직 “당신은 지금 무엇 때문에 아픈가요?”라고 묻고 그 대답을 끝까지 견디며 듣는 시선에서 비로소 시작된다는 기록입니다."
            ],
            "parasKid": [
                "러시아의 작가 표도르 도스토옙스키(1821–1881)는 세 살배기 어린 아들을 병으로 떠나보낸 깊은 슬픔 속에서 마지막 소설 『카라마조프 가의 형제들』을 썼어요. 소설 속에서 형 이반은 동생 알료샤에게 “아무 잘못도 없는 어린아이가 흘리는 눈물 한 방울을 모른 척하고서야 어떻게 아름다운 세상을 말할 수 있겠니?”라고 아주 아프고 정직한 질문을 던져요.",
                "도스토옙스키는 믿음이 깊은 작가였지만, 그 아픈 질문을 뻔한 정답으로 쉽게 눌러 버리지 않았어요. 자기 마지막 수첩에 “나의 찬양은 거대한 의심의 용광로를 지나서 나왔다”라고 적었듯이, 정말 아픈 질문 앞에서는 함부로 아는 척 설명하는 대신 동생 알료샤처럼 조용히 곁에 서서 함께 아파하는 모습을 그렸답니다.",
                "반세기 뒤 프랑스의 철학자 시몬 베유(1909–1943)도 같은 마음을 삶으로 보여 주었어요. 대학에서 철학을 가르치던 그녀는 고단하게 일하는 사람들의 아픔을 직접 이해하고 싶어서 자동차 공장에 들어가 무거운 기계를 다루며 함께 땀을 흘렸어요.",
                "시몬 베유는 아파하는 사람 앞에서 “다 좋은 뜻이 있을 거야”라고 성급하게 말해 버리는 태도를 조심하자고 했어요. 내 머릿속의 섣부른 생각을 조용히 비우고 상대방을 온전히 바라보며 “당신은 지금 무엇 때문에 아픈가요?”라고 묻는 깊은 ‘주의 기울임’, 그것이 사람을 살리는 진짜 사랑의 시작이라고 적었답니다."
            ],
            "quoteAdult": "불행한 이를 온전히 바라볼 줄 아는 힘은 아주 드물고 어려운 일이며, 거의 기적에 가깝습니다. 이웃을 향한 사랑은 모든 섣부른 생각을 비우고 오직 이 한마디를 묻는 시선으로 이루어집니다. ‘당신은 지금 무엇 때문에 아픈가요?’ 그 사람이 단순한 숫자가 아니라 우리와 똑같이 살아 있는 한 사람으로서 거기 아파하고 있음을 알아주는 것입니다.",
            "quoteKid": "힘든 사람을 온 마음을 다해 바라보아 주는 일은 참 드물고 귀한 일입니다. 이웃을 사랑한다는 것은 내 성급한 생각을 비우고 ‘당신은 지금 무엇 때문에 아픈가요?’ 하고 묻는 시선입니다. 그 사람이 거기 아파하며 서 있다는 걸 있는 그대로 알아주는 것, 그것이 사랑의 첫걸음입니다.",
            "quoteCite": "시몬 베유, 『신은 기다린다(Attente de Dieu)』 중 「학업의 올바른 사용에 관한 성찰」(1942) · 도스토옙스키, 1880–1881년 비망록 병행",
            "rtLeftLabel": "현실과 돌봄이 묻는 것",
            "rtLeftAdult": "질병과 가난, 부당한 폭력과 고립이 만들어 내는 현실의 고통을 덜기 위해 지금 우리의 제도와 손길이 당장 고치고 책임져야 할 몫은 무엇인가?",
            "rtLeftKid": "아프거나 외로운 이웃의 어려움을 덜어 주기 위해 지금 우리가 실제로 돕고 고쳐 나갈 수 있는 일은 무엇일까?",
            "rtRightLabel": "삶과 신앙이 묻는 것",
            "rtRightAdult": "어떠한 논리적 설명으로도 당장 지워지지 않는 상실의 밤 한가운데서, 값싼 정답을 강요하지 않고 끝까지 곁에 머무는 사랑은 어떤 얼굴을 하고 있는가?",
            "rtRightKid": "어떤 말로도 금방 달랠 수 없는 슬픔 앞에서, 서둘러 가르치려 하지 않고 끝까지 옆자리를 지켜 주는 마음은 어떤 모습일까?",
            "emptyChairAdult": "누군가의 깊은 아픔 앞에서 어색한 침묵을 견디지 못해 내가 먼저 꺼내곤 했던 ‘성급한 위로의 문장’은 무엇이었나요?",
            "emptyChairKid": "슬퍼하는 친구 곁에서 성급한 충고 대신 조용히 손을 잡아 주거나 귀 기울여 들어 주었던 기억이 있나요?",
            "origLangLabel": "프랑스어·러시아어 원문 · Simone Weil, Attente de Dieu (1942) & Ф. М. Достоевский, Записная тетрадь (1880–1881)",
            "origText": "La plénitude de l'amour du prochain, c'est simplement d'être capable de lui demander : « Quel est ton tourment ? » C'est savoir qu'il existe, non pas comme unité dans une collection, non pas comme un exemplaire de la catégorie sociale étiquetée « malheureux », mais en tant qu'homme, exactement semblable à nous, qui a été un jour frappé et marqué d'une marque inimitable par le malheur.\n\n— « И в Европе такой силы атеистических выражений нет и не было. Стало быть, не как мальчик же я верую во Христа и Его исповедую, а через большое горнило сомнений моя осанна прошла… » (Ф. М. Достоевский, 1880–1881)",
            "origKoText": "이웃 사랑의 충만함이란 다만 그에게 이렇게 물을 수 있는 능력일 뿐입니다. “당신의 고통은 무엇입니까?(Quel est ton tourment ?)” 그것은 그가 어떤 집합 속의 한 개체나 ‘불행한 자들’이라는 사회적 분류표가 붙은 표본으로서가 아니라, 우리와 똑같은 한 인간으로서, 어느 날 불행에 타격받아 지울 수 없는 흔적이 새겨진 한 사람으로서 존재한다는 사실을 아는 것입니다.\n\n— “유럽에서도 이토록 강력한 무신론적 표현들은 없었고 있은 적도 없다. 그러니 나는 어린아이처럼 그리스도를 믿고 고백하는 것이 아니라, 거대한 의심의 용광로(горнило сомнений)를 통과하여 나의 호산나가 나온 것이다……” (표도르 도스토옙스키, 1880–1881년 비망록 수첩)",
            "deepSections": [
                {
                    "h": "도스토옙스키가 거부한 ‘유클리드적 신정론(Theodicy)’의 함정",
                    "p": [
                        "『카라마조프 가의 형제들』에서 이반 카라마조프가 비판하는 표적은 고통을 ‘전체 우주의 아름다운 균형을 위한 필수 재료’나 ‘훗날의 보상을 위한 계산서’로 정당화하려는 합리주의적 신정론입니다. 도스토옙스키 역시 그러한 산술적 설명에 동의하지 않았습니다.",
                        "작가가 제시한 응답은 새로운 이론적 변증이 아니라 ‘조시마 장로’와 ‘알료샤’라는 구체적 인간의 실천이었습니다. 타인의 고통을 머릿속 퍼즐로 해설하는 구경꾼의 자리에서 내려와, 모든 사람이 서로에게 책임이 있다는 연대의 자리로 걸어 들어가는 일만이 이반의 질문 앞에 부끄럽지 않게 설 수 있는 유일한 응답임을 소설 전체의 구조로 보여 준 것입니다."
                    ]
                },
                {
                    "h": "시몬 베유의 ‘불행(Malheur)’과 ‘주의 기울임(Attention)’",
                    "p": [
                        "시몬 베유는 단순한 육체적 아픔(douleur)과 인간의 뿌리까지 흔들어 사회적 투명 인간으로 만들어 버리는 ‘불행(malheur)’을 엄밀히 구분했습니다. 극심한 불행에 빠진 사람은 자기 아픔을 조리 있게 말할 힘조차 잃어버리기 쉽고, 주변 사람들은 본능적으로 그 불행에서 시선을 돌리거나 도덕적 훈계로 거리를 두려 합니다.",
                        "베유가 「학업의 올바른 사용에 관한 성찰」에서 기하학 문제를 풀며 기르는 집중력의 최종 목적조차 ‘불행한 이웃에게 온전한 주의를 기울이는 근육을 기르는 일’에 있다고 쓴 까닭이 여기에 있습니다. 내 선입견을 멈추고 타인의 실재를 있는 그대로 받아들이는 지적 정직성이야말로 학문과 윤리와 영성이 하나로 만나는 가장 높은 자리였습니다."
                    ]
                }
            ],
            "biblio": [
                "Fyodor Dostoevsky, The Brothers Karamazov (Братья Карамазовы, 1880), Book V, Ch. 4 ('Rebellion') & Complete Works (PSS), Vol. 27, p. 86 (1880–1881 Notebook).",
                "Simone Weil, Attente de Dieu (Waiting for God), Paris: La Colombe, 1950 (1942년 마르세유 서한 및 에세이 수록).",
                "Simone Weil, La Condition ouvrière (1934–1935년 르노 공장 일기 수록), Gallimard, 1951."
            ],
            "relatedCards": [
                {"t": "르샹봉쉬르리뇽", "href": "../deep/res-chambon.html"},
                {"t": "마리안느와 마가렛", "href": "../deep/kor-sorokdo.html"},
                {"t": "권정생", "href": "../deep/kor-kwon.html"}
            ],
            "cinema": [
                {
                    "kicker": "1872년 페로프의 초상 · 어둠 속에 맞잡은 두 손",
                    "img": "../assets/study/dostoevsky-perov-1872.jpg",
                    "alt": "도스토옙스키의 맞잡은 두 손 클로즈업",
                    "cam": {"ox": 50, "oy": 68, "s0": 1.35, "s1": 1.85, "tx0": 0, "ty0": -6, "tx1": 0, "ty1": -10},
                    "durMs": 7400,
                    "text": "1878년 봄, 세 살배기 아들을 잃은 도스토옙스키가 맞잡은 두 손. 그는 그 상실의 한복판에서 『카라마조프 가의 형제들』을 써 내려갔습니다.",
                    "kid": "어린 아들을 떠나보낸 뒤 깊은 생각에 잠겨 두 손을 맞잡은 도스토옙스키의 초상화예요. 그 슬픔 한복판에서 마지막 소설을 써 내려갔어요."
                },
                {
                    "kicker": "거대한 의심의 용광로를 지나온 질문",
                    "img": "../assets/study/dostoevsky-perov-1872.jpg",
                    "alt": "도스토옙스키의 깊은 이마와 눈빛 클로즈업",
                    "cam": {"ox": 50, "oy": 24, "s0": 1.48, "s1": 2.0, "tx0": 0, "ty0": 6, "tx1": 0, "ty1": 9},
                    "durMs": 7600,
                    "text": "무고한 아이의 눈물 한 방울 위에 세워진 조화라면 사양하겠다는 소설 속 질문 앞에서, 그는 어설픈 교리적 변명으로 그 아픔을 덮지 않았습니다.",
                    "kid": "죄 없는 아이의 눈물을 묻는 아픈 질문 앞에서, 도스토옙스키는 뻔한 정답으로 쉽게 설명해 버리는 대신 조용히 곁에 서서 함께 우는 자리를 남겼어요."
                },
                {
                    "kicker": "1934년 공장 프레스 라인으로 걸어 들어간 철학자",
                    "img": "../assets/study/simone-weil-portrait.jpg",
                    "alt": "시몬 베유의 생전 초상 사진",
                    "cam": {"ox": 50, "oy": 32, "s0": 1.12, "s1": 1.48, "tx0": 0, "ty0": 2, "tx1": 0, "ty1": 4},
                    "durMs": 7400,
                    "text": "반세기 뒤 프랑스의 젊은 철학자 시몬 베유는 대학 강단을 내려와 자동차 공장 프레스 라인에 섰습니다. 책상머리의 값싼 위로가 싫었기 때문입니다.",
                    "kid": "예순 해 뒤 프랑스의 철학자 시몬 베유는 대학 교실을 내려와 자동차 공장에서 함께 땀 흘렸어요. 책상 위에서만 쉽게 말하는 위로를 거두기 위해서였지요."
                },
                {
                    "kicker": "내 생각을 비우고 건네는 시선 · ‘주의 기울임’",
                    "img": "../assets/study/simone-weil-1921.jpg",
                    "alt": "시몬 베유의 맑고 깊은 눈빛 클로즈업",
                    "cam": {"ox": 50, "oy": 40, "s0": 1.18, "s1": 1.56, "tx0": 0, "ty0": 0, "tx1": 0, "ty1": 2},
                    "durMs": 7800,
                    "text": "상처 입은 사람 앞에서 서둘러 ‘다 깊은 뜻이 있겠지’라고 말하는 대신, 내 머릿속 정답을 비우고 온전히 바라보는 힘을 그녀는 ‘주의 기울임’이라 불렀습니다.",
                    "kid": "힘든 사람에게 서둘러 ‘다 뜻이 있을 거야’라고 말하기보다, 내 생각을 비우고 온 마음으로 바라보아 주는 힘을 ‘주의 기울임’이라고 불렀어요."
                },
                {
                    "kicker": "1942년 마르세유의 노트 · 『신은 기다린다』",
                    "img": "../assets/study/simone-weil-portrait.jpg",
                    "alt": "시몬 베유 초상 클로즈업",
                    "cam": {"ox": 50, "oy": 26, "s0": 1.4, "s1": 1.72, "tx0": 0, "ty0": 4, "tx1": 0, "ty1": 6},
                    "durMs": 8200,
                    "text": "“이웃을 향한 사랑은 모든 성급한 생각을 비우고 오직 이 한마디를 묻는 시선입니다. ‘당신은 지금 무엇 때문에 아픈가요?’”",
                    "kid": "“이웃을 사랑한다는 것은 성급한 생각을 비우고 ‘당신은 지금 무엇 때문에 아픈가요?’ 하고 조용히 묻는 시선입니다.”"
                },
                {
                    "kicker": "빈 의자에 남겨 두는 질문",
                    "img": "../assets/study/dostoevsky-perov-1872.jpg",
                    "alt": "도스토옙스키 초상 전체 여운",
                    "cam": {"ox": 50, "oy": 38, "s0": 1.18, "s1": 1.02, "tx0": 0, "ty0": 0, "tx1": 0, "ty1": 0},
                    "durMs": 7600,
                    "text": "고통을 건너는 사람 곁에서 지금 먼저 필요한 것은 막힘없는 해명일까요, 아니면 침묵을 견디며 곁자리를 지키는 시선일까요?",
                    "kid": "마음이 아픈 친구 곁에서 서둘러 가르치려 하는 말 대신, 조용히 옆자리를 지켜 주는 시선은 어떤 모습일까요?"
                }
            ]
        },
    ]


def render_thinker_strip(thinkers: list[dict], current_slug: str) -> str:
    links = [
        f'<a class="ns-tlink" href="index.html" data-keep-kid{" aria-current=\"page\"" if current_slug == "index" else ""}>서재 표지</a>'
    ]
    for t in thinkers:
        cur = ' aria-current="page"' if t["slug"] == current_slug else ""
        links.append(
            f'<a class="ns-tlink" href="{esc(t["slug"])}.html" data-keep-kid{cur}>'
            f'<small>{esc(t["no"])}</small><span>{esc(t["shortTab"])}</span></a>'
        )
    return f'<nav class="ns-thinker-nav" aria-label="밤의 서재 다섯 편 이동"><div class="ns-wrap ns-thinker-strip">{"".join(links)}</div></nav>'


def render_thinker_page(t: dict, thinkers: list[dict], idx: int) -> str:
    prev_t = thinkers[idx - 1] if idx > 0 else None
    next_t = thinkers[idx + 1] if idx < len(thinkers) - 1 else None

    # SVG 템플릿(몰입 극장 공용) 수집
    svg_templates = []
    seen_svg = set()
    for pl in t["plates"]:
        if pl["kind"] == "svg" and pl["svgId"] not in seen_svg:
            seen_svg.add(pl["svgId"])
            svg_templates.append(f'<template id="{esc(pl["svgId"])}">{pl["svgHtml"]}</template>')
    if t["slug"] == "pascal" and "svg-pascal-geometry" not in seen_svg:
        svg_templates.append(f'<template id="svg-pascal-geometry">{pascal_memorial_svg()}</template>')

    # 상단 쇼케이스 탭 + 도판
    tabs_html = ""
    if len(t["plates"]) > 1:
        tabs_html = '<div class="ns-plate-tabs" role="tablist" aria-label="1차 사료 및 수식 도판 전환">' + "".join(
            f'<button type="button" class="ns-plate-tab" role="tab" data-plate-tab="{esc(pl["id"])}" '
            f'aria-selected="{"true" if i == 0 else "false"}">{esc(pl["tab"])}</button>'
            for i, pl in enumerate(t["plates"])
        ) + "</div>"

    plates_html = []
    for i, pl in enumerate(t["plates"]):
        hid = "" if i == 0 else " hidden"
        if pl["kind"] == "img":
            stage_cls = "ns-plate-stage contain-parchment" if pl.get("contain") else "ns-plate-stage"
            cr_link = f' <a href="{esc(pl["creditUrl"])}" target="_blank" rel="noopener">원본 출처 확인 ↗</a>' if pl.get("creditUrl") else ""
            plates_html.append(
                f'<figure class="ns-plate-fig" data-plate-fig="{esc(pl["id"])}"{hid}>'
                f'<div class="{stage_cls}"><img src="{esc(pl["src"])}" alt="{esc(pl["alt"])}" loading="{"eager" if i == 0 else "lazy"}" decoding="async"></div>'
                f'<figcaption class="ns-plate-cap">{esc(pl["cap"])}{cr_link}</figcaption>'
                f'</figure>'
            )
        else:
            sl_cls = f'ns-formula-slate {pl.get("slateClass", "")}'.strip()
            plates_html.append(
                f'<div class="{sl_cls}" data-plate-fig="{esc(pl["id"])}"{hid}>'
                f'<div class="ns-formula-kicker"><span>{esc(pl["kickerLeft"])}</span><span>{esc(pl["kickerRight"])}</span></div>'
                f'<div class="ns-formula-svg-wrap">{pl["svgHtml"]}</div>'
                f'<p class="ns-formula-note">{esc(pl["note"])}</p>'
                f'</div>'
            )

    adult_paras = "".join(f"<p>{esc(p)}</p>" for p in t["parasAdult"])
    kid_paras = "".join(f"<p>{esc(p)}</p>" for p in t["parasKid"])

    deep_blocks = "".join(
        f'<div class="ns-deep-block"><h3>{esc(sec["h"])}</h3>'
        + "".join(f"<p>{esc(p)}</p>" for p in sec["p"])
        + "</div>"
        for sec in t["deepSections"]
    )
    biblio_items = "".join(f"<li>{esc(b)}</li>" for b in t["biblio"])
    rel_cards = "".join(
        f'<a class="ns-rel-pill" href="{esc(rc["href"])}" data-keep-kid>{esc(rc["t"])} →</a>'
        for rc in t["relatedCards"]
    )

    prev_html = (
        f'<a class="ns-pager-a prev" href="{esc(prev_t["slug"])}.html" data-keep-kid>'
        f'<small>← 이전 서재 · {esc(prev_t["yearBadge"])}</small><b>{esc(prev_t["name"])}</b></a>'
        if prev_t
        else '<a class="ns-pager-a prev" href="index.html" data-keep-kid><small>← 표지로</small><b>밤의 서재 다섯 편 목차</b></a>'
    )
    next_html = (
        f'<a class="ns-pager-a next" href="{esc(next_t["slug"])}.html" data-keep-kid>'
        f'<small>다음 서재 · {esc(next_t["yearBadge"])} →</small><b>{esc(next_t["name"])}</b></a>'
        if next_t
        else '<a class="ns-pager-a next" href="../index.html#hub" data-keep-kid><small>카드 책으로 이어 읽기 →</small><b>전권 탐색 허브 세계 지도</b></a>'
    )

    study_json = json.dumps(
        {"slug": t["slug"], "name": t["name"], "cinema": t["cinema"]},
        ensure_ascii=False,
    )

    return f"""<!doctype html>
<html lang="ko" data-kid="0">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow">
<meta name="theme-color" content="#131519">
<link rel="icon" href="../icon.svg" type="image/svg+xml">
<link rel="icon" href="../icon-32.png" sizes="32x32" type="image/png">
<title>{esc(t["name"])} · 밤의 서재 — 질문하는 지성들</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&family=IBM+Plex+Sans+KR:wght@400;500;600;700&display=swap">
<link rel="stylesheet" href="night-study.css?v=1">
</head>
<body>
<header class="ns-topbar">
  <div class="ns-wrap ns-topbar-in">
    <nav class="ns-crumbs" aria-label="경로 이동">
      <a href="../index.html#home" data-keep-kid>← 카드 책으로</a>
      <span class="ns-crumb-sep" aria-hidden="true">·</span>
      <a href="index.html" data-keep-kid>밤의 서재</a>
      <span class="ns-crumb-sep ns-crumb-hide-sm" aria-hidden="true">·</span>
      <span class="ns-crumb-cur ns-crumb-hide-sm">{esc(t["shortTab"])}</span>
    </nav>
    <div class="ns-top-acts">
      <button type="button" class="ns-kid-btn" id="nsKidBtn" aria-pressed="false">쉽게 읽기</button>
      <button type="button" class="ns-top-cinema-btn" data-open-cinema>▶ 전체 화면으로 몰입하기</button>
    </div>
  </div>
</header>
{render_thinker_strip(thinkers, t["slug"])}

<main>
  <!-- 1단: 상단 진품 화보·수식 쇼케이스 & 전체 화면 몰입 진입 -->
  <section class="ns-hero">
    <div class="ns-wrap ns-hero-grid">
      <div>
        <p class="ns-eyebrow">{esc(t["eyebrow"])}</p>
        <h1 class="ns-title">{esc(t["name"])}</h1>
        <p class="ns-sub">{esc(t["sub"])}</p>
        <div class="ns-lead-box">
          <p class="ns-only-adult">{esc(t["leadAdult"])}</p>
          <p class="ns-only-kid">{esc(t["leadKid"])}</p>
        </div>
        <div class="ns-hero-actions">
          <button type="button" class="ns-cinema-cta" data-open-cinema>
            <span>▶ 전체 화면으로 몰입하기</span>
          </button>
          <span class="ns-cinema-meta">암실 클로즈업 감상 · {esc(t["cinemaLen"])}</span>
        </div>
      </div>

      <div class="ns-showcase-stack">
        {tabs_html}
        {"".join(plates_html)}
      </div>
    </div>
  </section>

  <!-- 2단: 본편 서사와 큼직한 1차 사료 육성 인용문 -->
  <section class="ns-essay-sec">
    <div class="ns-wrap">
      <article class="ns-reading-col">
        <h2 class="ns-sec-h2">{esc(t["essayHeading"])}</h2>
        <div class="ns-prose ns-only-adult">
          {adult_paras}
        </div>
        <div class="ns-prose ns-only-kid">
          {kid_paras}
        </div>

        <blockquote class="ns-pullquote">
          <p class="ns-only-adult">{esc(t["quoteAdult"])}”</p>
          <p class="ns-only-kid">{esc(t["quoteKid"])}”</p>
          <cite>— {esc(t["quoteCite"])}</cite>
        </blockquote>
      </article>
    </div>
  </section>

  <!-- 3단: 열린 원탁 비교 + 빈 의자 질문 + 1차 사료 깊이 읽기 접힘 서랍 -->
  <section class="ns-reflect-sec">
    <div class="ns-wrap">
      <div class="ns-reading-col">
        <div class="ns-roundtable-head">
          <span>OPEN ROUNDTABLE · 서로를 침범하지 않는 두 갈래 물음</span>
          <h2>열린 원탁 위의 대화</h2>
        </div>

        <div class="ns-roundtable">
          <div class="ns-rt-col">
            <span class="ns-rt-label">{esc(t["rtLeftLabel"])}</span>
            <p class="ns-rt-q ns-only-adult">{esc(t["rtLeftAdult"])}</p>
            <p class="ns-rt-q ns-only-kid">{esc(t["rtLeftKid"])}</p>
          </div>
          <div class="ns-rt-col">
            <span class="ns-rt-label">{esc(t["rtRightLabel"])}</span>
            <p class="ns-rt-q ns-only-adult">{esc(t["rtRightAdult"])}</p>
            <p class="ns-rt-q ns-only-kid">{esc(t["rtRightKid"])}</p>
          </div>
        </div>

        <div class="ns-empty-chair">
          <span class="ns-empty-chair-k">독자에게 남겨 두는 빈 의자</span>
          <p class="ns-only-adult">“{esc(t["emptyChairAdult"])}”</p>
          <p class="ns-only-kid">“{esc(t["emptyChairKid"])}”</p>
        </div>

        <details class="ns-drawer" id="nsPrimaryDrawer">
          <summary>
            <span class="ns-drawer-sum-left">
              {scroll_svg_icon()}
              <span>1차 사료 원문 대조와 시대 맥락 깊이 읽기</span>
            </span>
            <span class="ns-drawer-hint"></span>
          </summary>
          <div class="ns-drawer-body">
            <div class="ns-orig-compare">
              <div class="ns-orig-col">
                <span>{esc(t["origLangLabel"])}</span>
                <p style="white-space:pre-line">{esc(t["origText"])}</p>
              </div>
              <div class="ns-orig-col ko">
                <span>우리말 전문 대조 번역</span>
                <p style="white-space:pre-line">{esc(t["origKoText"])}</p>
              </div>
            </div>

            {deep_blocks}

            <div class="ns-biblio">
              <h4>근거 1차 사료 및 참고 문헌</h4>
              <ul>{biblio_items}</ul>
              <h4 style="margin-top:16px">함께 펼쳐 볼 카드 책 이야기</h4>
              <div class="ns-related-cards">{rel_cards}</div>
            </div>
          </div>
        </details>

        <nav class="ns-pager" aria-label="이전 및 다음 서재">
          {prev_html}
          {next_html}
        </nav>
      </div>
    </div>
  </section>
</main>

<!-- 전체 화면 몰입 극장 (100vw × 100dvh · 여백/헤더 제로 암실 모드) -->
<div class="ns-cinema" id="nsCinema" role="dialog" aria-modal="true" aria-label="{esc(t["name"])} 전체 화면 몰입 감상" hidden>
  <div class="ns-cin-top">
    <span class="ns-cin-label">밤의 서재 · {esc(t["name"])} ({esc(t["yearBadge"])})</span>
    <div class="ns-cin-top-right">
      <button type="button" class="ns-cin-amb" data-amb="rain" aria-pressed="false">창가 빗소리</button>
      <button type="button" class="ns-cin-amb" data-amb="fire" aria-pressed="false">서재 장작불</button>
      <button type="button" class="ns-cin-close" id="nsCinClose">닫기 (Esc)</button>
    </div>
  </div>

  <div class="ns-cin-stage">
    <div class="ns-cin-viewport">
      <div class="ns-cin-canvas" id="nsCinCanvas"></div>
    </div>
    <div class="ns-cin-vignette" aria-hidden="true"></div>
  </div>

  <div class="ns-cin-bottom">
    <div class="ns-cin-sub-box" aria-live="polite">
      <span class="ns-cin-sub-k" id="nsCinSubK"></span>
      <p class="ns-cin-sub" id="nsCinSub"></p>
    </div>
    <div class="ns-cin-bar">
      <div class="ns-cin-steps" id="nsCinSteps"></div>
      <div class="ns-cin-ctrls">
        <button type="button" class="ns-cin-btn" id="nsCinPrev" aria-label="이전 장면">← 이전</button>
        <button type="button" class="ns-cin-btn" id="nsCinPlay">일시정지</button>
        <button type="button" class="ns-cin-btn" id="nsCinNext" aria-label="다음 장면">다음 →</button>
      </div>
    </div>
  </div>
</div>

{"".join(svg_templates)}
<script>window.STUDY_DATA = {study_json};</script>
<script defer src="night-study.js?v=1"></script>
</body>
</html>
"""


def render_index_page(thinkers: list[dict]) -> str:
    cards_html = []
    for t in thinkers:
        cards_html.append(
            f'<article class="ns-gcard">'
            f'<a class="ns-gcard-media" href="{esc(t["slug"])}.html" data-keep-kid aria-label="{esc(t["name"])} 서재 열기">'
            f'<img src="{esc(t["coverImg"])}" alt="{esc(t["name"])}" loading="lazy" decoding="async" style="object-position:{esc(t["coverPos"])}">'
            f'</a>'
            f'<div class="ns-gcard-body">'
            f'<div>'
            f'<span class="ns-gcard-k">{esc(t["no"])} · {esc(t["eyebrow"])}</span>'
            f'<h2><a href="{esc(t["slug"])}.html" data-keep-kid>{esc(t["title"])}</a></h2>'
            f'<p class="ns-only-adult">{esc(t["leadAdult"])}</p>'
            f'<p class="ns-only-kid">{esc(t["leadKid"])}</p>'
            f'</div>'
            f'<div class="ns-gcard-acts">'
            f'<a class="ns-gbtn pri" href="{esc(t["slug"])}.html" data-keep-kid>서재 펼쳐 읽기 →</a>'
            f'<a class="ns-gbtn" href="{esc(t["slug"])}.html?fullscreen=1" data-keep-kid>▶ 전체 화면 몰입 ({esc(t["cinemaLen"])})</a>'
            f'</div>'
            f'</div>'
            f'</article>'
        )

    return f"""<!doctype html>
<html lang="ko" data-kid="0">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow">
<meta name="theme-color" content="#131519">
<link rel="icon" href="../icon.svg" type="image/svg+xml">
<link rel="icon" href="../icon-32.png" sizes="32x32" type="image/png">
<title>밤의 서재 — 질문하는 지성들 · 처음 만나는 기독교 문화</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&family=IBM+Plex+Sans+KR:wght@400;500;600;700&display=swap">
<link rel="stylesheet" href="night-study.css?v=1">
</head>
<body>
<header class="ns-topbar">
  <div class="ns-wrap ns-topbar-in">
    <nav class="ns-crumbs" aria-label="경로 이동">
      <a href="../index.html#home" data-keep-kid>← 카드 책으로</a>
      <span class="ns-crumb-sep" aria-hidden="true">·</span>
      <span class="ns-crumb-cur">밤의 서재 — 질문하는 지성들</span>
    </nav>
    <div class="ns-top-acts">
      <button type="button" class="ns-kid-btn" id="nsKidBtn" aria-pressed="false">쉽게 읽기</button>
    </div>
  </div>
</header>
{render_thinker_strip(thinkers, "index")}

<main>
  <section class="ns-index-hero">
    <div class="ns-wrap">
      <p class="ns-eyebrow">SPECIAL ARCHIVE · NIGHT STUDY OF QUESTIONING MINDS</p>
      <h1>밤의 서재 — 질문하는 지성들</h1>
      <p class="ns-index-lead ns-only-adult">
        이 다섯 개의 방은 ‘위대한 천재도 믿었으니 따라 믿으라’고 설득하기 위해 지은 공간이 아닙니다.
        교회 안팎의 성급한 단정과 유사과학적 끼워 맞추기, 타인의 불행 앞에서의 값싼 위로에 맞서
        끝까지 지성과 양심의 경계선을 지켰던 다섯 시대의 1차 사료를 고요한 등불 아래 펼쳤습니다.
      </p>
      <p class="ns-index-lead ns-only-kid">
        이 다섯 개의 서재는 정답을 강요하는 곳이 아니에요.
        잘 모르는 것을 아는 척 우기지 않고, 과학의 계산 앞에서도 이웃의 눈물 앞에서도
        끝까지 정직하고 따뜻하려 했던 옛 학자들과 작가들의 실제 편지와 노트를 천천히 만나 보는 방이에요.
      </p>
    </div>
  </section>

  <section class="ns-wrap">
    <div class="ns-gallery">
      {"".join(cards_html)}
    </div>
  </section>
</main>

<script defer src="night-study.js?v=1"></script>
</body>
</html>
"""


def main() -> int:
    STUDY_DIR.mkdir(parents=True, exist_ok=True)

    memorial_ext = ""
    has_memorial = False
    for ext in (".jpg", ".jpeg", ".png", ".webp"):
        if (ASSET_DIR / f"pascal-memorial{ext}").exists():
            has_memorial = True
            memorial_ext = ext
            break

    thinkers = build_thinkers_spec(has_memorial, memorial_ext)

    # 자산 실재 전수 점검
    for t in thinkers:
        cov = SITE / t["coverImg"].replace("../", "")
        assert cov.exists(), f"대표 도판 누락: {cov}"
        for pl in t["plates"]:
            if pl["kind"] == "img":
                p = SITE / pl["src"].replace("../", "")
                assert p.exists(), f"도판 파일 누락: {p}"

    css_no_comments = re.sub(r"/\*.*?\*/", "", (STUDY_DIR / "night-study.css").read_text("utf-8"), flags=re.S)
    assert "border-left" not in css_no_comments, "night-study.css 에 border-left 사용 금지 위반"

    outputs: dict[str, str] = {"index.html": render_index_page(thinkers)}
    for idx, t in enumerate(thinkers):
        outputs[f"{t['slug']}.html"] = render_thinker_page(t, thinkers, idx)

    for fname, content in outputs.items():
        emojis = EMOJI_RE.findall(content)
        assert not emojis, f"{fname} 에 컬러 이모지 감지: {emojis}"
        out_p = STUDY_DIR / fname
        out_p.write_text(content, encoding="utf-8")
        print(f"[BUILT] site/study/{fname} ({len(content):,} chars)")

    print(f"[OK] Night Study archive built cleanly ({len(outputs)} pages, pascal_memorial={has_memorial})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
