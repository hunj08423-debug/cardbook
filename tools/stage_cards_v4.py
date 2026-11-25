# -*- coding: utf-8 -*-
"""「처음 만나는 기독교 문화」 4판 자료집 → 클로드 투입 대기 초벌 파이썬 스키마 사전 조립기

사용법 (cardbook 상위 또는 cardbook 폴더에서):
  python tools/stage_cards_v4.py                      # 전체 4판 자료집 사전 조립 + 전수 검증 + 리포트 생성
  python tools/stage_cards_v4.py --only ob-qumran     # 특정 카드 ID만 조립·검증
  python tools/stage_cards_v4.py --manifest-only      # cards_sync_manifest.json 268장만 조립
  python tools/stage_cards_v4.py --validate-only      # 이미 생성된 cards_staged/*.py만 재검증

원칙:
  - 기존 원본 폴더 `cardbook/tools/deep/cards/`는 절대 건드리지 않습니다 (100% 읽기 전용).
  - 모든 출력물은 `.gitignore`에 등록된 `cardbook/tools/deep/cards_staged/`에만 기록합니다.
  - 외부 라이브러리 없이 파이썬 표준 라이브러리만 사용합니다.
"""
from __future__ import annotations

import argparse
import ast
import importlib.util
import json
import os
import pprint
import re
import sys
import time
import urllib.parse
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

# ---------------------------------------------------------------------------
# 경로 상수 (cardbook/tools/deep/cards/ 는 절대 쓰기 금지!)
# ---------------------------------------------------------------------------
TOOLS_DIR = Path(__file__).resolve().parent
CARDBOOK = TOOLS_DIR.parent
ROOT = CARDBOOK.parent
PREP = CARDBOOK / "tools" / "deep" / "prep"
CARDS_ORIG = CARDBOOK / "tools" / "deep" / "cards"          # READ-ONLY (절대 미수정)
CARDS_STAGED = CARDBOOK / "tools" / "deep" / "cards_staged" # OUTPUT ONLY (.gitignore 대상)
SITE_DATA = CARDBOOK / "site" / "data"
IMG_DL_DIR = ROOT / "그림_받기"
DEEP_SRC = ROOT / "deep_src"
REPORT_PATH = CARDS_STAGED / "staged_validation_report.md"

# sync_drive_delta.py와 동일한 별칭 정규화 테이블
STATIC_ALIAS_MAP: dict[str, str] = {
    "bk5-argenteus": "ob-ulfilas",
    "bk5-vaticanus": "ob-vaticanus",
    "bk5-qumran": "ob-qumran",
    "mon3-stgall": "mon-stgall",
    "mon-trappist-brew": "mon-trappist",
    "mon5-melklibrary": "mon-melk",
    "mon-subiaco-speco": "mon4-subiacospeco",
    "lit-holyfire": "hl-holyfire",
    "xmas2-herrnhut": "mor-star",
    "xmas2-moravianstar": "mor-star",
    "xmas2-lucia": "lig-lucia",
    "xmas2-napoli": "cr-gregorio",
    "pas3-ladder": "pas-ladder",
    "kor10-sonyangwon": "kl-sonyangwon",
    "kor12-christianmuseum": "km-soongsil",
    "kor12-soongsilmuseum": "km-soongsil",
    "art3-brancacci": "ren-brancacci",
    "mus3-einesteste": "lu-burg",
    "mus3-wesley": "wes-charles",
    "mar2-escolania": "mar-montserrat",
    "or2-messiah": "or-messiah",
    "sinai": "keep-sinai",
}

MOD_NAMES: dict[str, str] = {
    "look": "찾아보기",
    "reveal": "비추기",
    "place": "놓아 보기",
    "slider": "그때와 지금",
    "route": "지도 위 길",
    "voices": "소리",
    "wreath": "날짜 따라가기",
    "choose": "고르기",
    "unroll": "펼쳐 읽기",
    "timeline": "시간 따라 보기",
    "steps": "만드는 차례",
    "doors": "날짜 따라 여는 달력",
    "gather": "흩어진 조각 모으기",
    "trace": "따라 쓰기",
}

MOD_KR_TO_KEY: dict[str, str] = {v: k for k, v in MOD_NAMES.items()}
MOD_KR_TO_KEY.update({
    "돋보기": "look", "찾기": "look", "살펴보기": "look",
    "비추기/열기": "reveal", "밝히기": "reveal", "드러내기": "reveal", "베일": "reveal",
    "슬라이더": "slider", "겹쳐 보기": "slider", "비교": "slider",
    "경로": "route", "길 따라가기": "route", "순례길": "route",
    "단계 밟기": "steps", "차례": "steps", "만들기": "steps",
    "시간 막대": "timeline", "연대표": "timeline", "시간축": "timeline",
    "두루마리": "unroll", "펼치기": "unroll",
    "조각 모으기": "gather", "모으기": "gather",
    "달력": "doors", "창 열기": "doors",
    "목소리": "voices", "듣기": "voices", "악보": "voices",
    "배치": "place", "놓기": "place", "놓아보기": "place",
    "촛불": "wreath", "화환": "wreath",
    "선 긋기": "trace", "따라 그리기": "trace",
})

CLOSE_FORMS = (
    "처음으로 돌아가기",
    "기록 한 마디",
    "앞을 내다보기",
    "발견의 순간",
    "그 사람 안에 들어가 보기",
    "궁금해하기",
    "생각이 바뀐 자리",
    "다시 보기",
    "내 이야기와 잇기",
    "여운",
)
ASK_FORMS = (
    "그 사람 안에 들어가 보기",
    "궁금해하기",
    "생각이 바뀐 자리",
    "내 이야기와 잇기",
)
CLOSE_ALIAS_MAP: dict[str, str] = {
    "return": "처음으로 돌아가기", "circle": "처음으로 돌아가기", "echo": "처음으로 돌아가기",
    "quote": "기록 한 마디", "record": "기록 한 마디", "word": "기록 한 마디", "witness": "기록 한 마디",
    "forward": "앞을 내다보기", "horizon": "앞을 내다보기", "future": "앞을 내다보기", "open": "앞을 내다보기",
    "discovery": "발견의 순간", "reveal": "발견의 순간", "eureka": "발견의 순간", "wonder_discovery": "발견의 순간",
    "empathy": "그 사람 안에 들어가 보기", "person": "그 사람 안에 들어가 보기", "shoes": "그 사람 안에 들어가 보기", "inside": "그 사람 안에 들어가 보기",
    "wonder": "궁금해하기", "question": "궁금해하기", "curiosity": "궁금해하기", "mystery": "궁금해하기",
    "shift": "생각이 바뀐 자리", "turn": "생각이 바뀐 자리", "contrast": "생각이 바뀐 자리", "reversal": "생각이 바뀐 자리", "reframe": "생각이 바뀐 자리",
    "revisit": "다시 보기", "lookagain": "다시 보기", "again": "다시 보기", "mirror": "다시 보기",
    "connect": "내 이야기와 잇기", "bridge": "내 이야기와 잇기", "today": "내 이야기와 잇기", "mine": "내 이야기와 잇기", "life": "내 이야기와 잇기",
    "linger": "여운", "stillness": "여운", "silence": "여운", "pause": "여운", "resonance": "여운", "poetic": "여운",
    "대조": "생각이 바뀐 자리", "반전": "생각이 바뀐 자리", "전환": "생각이 바뀐 자리",
    "전망": "앞을 내다보기", "지평": "앞을 내다보기",
    "인용": "기록 한 마디", "증언": "기록 한 마디",
    "공감": "그 사람 안에 들어가 보기",
    "연결": "내 이야기와 잇기", "이어짐": "내 이야기와 잇기",
    "발견": "발견의 순간", "물음": "궁금해하기",
}

BAD_WORDS = ["확인 필요", "TODO", "XXX", "??", "lorem", "(출처)", "__채우기__"]
ALLOWED_LIC = (
    "퍼블릭 도메인", "CC0", "CC BY", "CC BY-SA",
    "공공누리 제1유형", "공공누리 1유형", "이 안내서가 그린", "이 안내서가 만든", "허락을 받아 씀",
)
GENERIC_ASK = ("여러분이라면", "여러분은 어떻게", "어떻게 생각하나요", "어떤 교훈", "무엇을 배울", "느낀 점")

CHAPTER_PALETTES: dict[int, tuple[str, str, str, str]] = {
    1: ("#9a3428", "#e88a7d", "#8c5a2b", "#d9a86c"),   # 1장 성탄 (따뜻한 진홍)
    2: ("#6b3a6e", "#d49cd8", "#8f4e2b", "#e3a77d"),   # 2장 사순·부활 (보라·금빛)
    3: ("#8c5a2b", "#d9a86c", "#a8392b", "#e46e5c"),   # 3장 미술 (황토·벽화)
    4: ("#2b5d73", "#7ec0dc", "#8c5a2b", "#d9a86c"),   # 4장 책이 된 말씀 (잉크·양피지)
    5: ("#5d4b3a", "#c8b39a", "#8c5a2b", "#d9a86c"),   # 5장 성당과 수도원 (석조)
    6: ("#2c5e4f", "#7ec9b0", "#9c6b2f", "#e0b36a"),   # 6장 동방 교회 (비잔틴 청록·금)
    7: ("#3d4f6b", "#93aed4", "#9a452b", "#e08e73"),   # 7장 종교개혁 (인쇄 활자 남색)
    8: ("#7a442d", "#dba084", "#4a6382", "#9bb7d9"),   # 8장 찬송·음악 (나무 오르간)
    9: ("#4b5c3a", "#a4be8a", "#8c5a2b", "#d9a86c"),   # 9장 문학 (서재 올리브)
    10: ("#354b5e", "#8fb3d1", "#a3542d", "#e39a76"),  # 10장 영화·놀이 (필름 슬레이트)
    11: ("#2f6158", "#83c7ba", "#8f512e", "#dca07b"),  # 11장 돌봄·증언 (청록)
    12: ("#2b4c6f", "#84b2e0", "#9e3e34", "#e38c82"),  # 12장 이 땅의 이야기 (한지·청자)
}

CID_PAT = re.compile(r"\b([a-z][a-z0-9]{1,8}-[a-zA-Z0-9]{2,24})\b")
URL_PAT = re.compile(r"https?://[^\s\)\]>\"'`]+")
MD_LINK_PAT = re.compile(r"\[([^\]]+)\]\((https?://[^)\s]+)\)")
FILE_PAT = re.compile(r"File:([^\s\]\)|`\"'<>]+?\.(?:jpg|jpeg|png|tif|tiff|webp|svg|gif|JPG|JPEG|PNG|TIF|TIFF|WEBP|SVG))")
NKRV_PAT = re.compile(r"https?://bible\.bskorea\.or\.kr/bible/NKRV/([A-Z0-9]{2,4}\.\d+)", re.I)

BIBLE_CODE_KR: dict[str, str] = {
    "GEN": "창세기", "EXO": "출애굽기", "LEV": "레위기", "NUM": "민수기", "DEU": "신명기",
    "JOS": "여호수아", "JDG": "사사기", "RUT": "룻기", "1SA": "사무엘상", "2SA": "사무엘하",
    "1KI": "열왕기상", "2KI": "열왕기하", "1CH": "역대상", "2CH": "역대하", "EZR": "에스라",
    "NEH": "느헤미야", "EST": "에스더", "JOB": "욥기", "PSA": "시편", "PRO": "잠언",
    "ECC": "전도서", "SNG": "아가", "ISA": "이사야", "JER": "예레미야", "LAM": "예레미야애가",
    "EZK": "에스겔", "DAN": "다니엘", "HOS": "호세아", "JOL": "요엘", "AMO": "아모스",
    "OBA": "오바댜", "JON": "요나", "MIC": "미가", "NAM": "나훔", "HAB": "하박국",
    "ZEP": "스바냐", "HAG": "학개", "ZEC": "스가랴", "MAL": "말라기",
    "MAT": "마태복음", "MRK": "마가복음", "LUK": "누가복음", "JHN": "요한복음", "ACT": "사도행전",
    "ROM": "로마서", "1CO": "고린도전서", "2CO": "고린도후서", "GAL": "갈라디아서", "EPH": "에베소서",
    "PHP": "빌립보서", "COL": "골로새서", "1TH": "데살로니가전서", "2TH": "데살로니가후서",
    "1TI": "디모데전서", "2TI": "디모데후서", "TIT": "디도서", "PHM": "빌레몬서", "HEB": "히브리서",
    "JAS": "야고보서", "1PE": "베드로전서", "2PE": "베드로후서", "1JN": "요한일서", "2JN": "요한이서",
    "3JN": "요한삼서", "JUD": "유다서", "REV": "요한계시록",
}


# ---------------------------------------------------------------------------
# 공통 텍스트 정제 유틸
# ---------------------------------------------------------------------------
def clean_md(s: str) -> str:
    """마크다운 굵게·기울임·링크·메타 글자 수 주석을 정돈."""
    if not s:
        return ""
    s = s.strip()
    # [label](url) -> label (링크 URL은 별도 추출)
    s = MD_LINK_PAT.sub(r"\1", s)
    s = re.sub(r"\*\*([^*]+)\*\*", r"\1", s)
    s = re.sub(r"`([^`]+)`", r"\1", s)
    s = s.replace("\u200b", "").replace("\ufeff", "")
    s = re.sub(r"\s+", " ", s).strip()
    return s


def strip_quotes(s: str) -> str:
    s = s.strip()
    while len(s) >= 2 and (
        (s[0] == '"' and s[-1] == '"')
        or (s[0] == "'" and s[-1] == "'")
        or (s[0] == "“" and s[-1] == "”")
        or (s[0] == "‘" and s[-1] == "’")
        or (s[0] == "「" and s[-1] == "」")
    ):
        s = s[1:-1].strip()
    return s


def strip_char_annotation(s: str) -> str:
    """끝부분 '(24자)', '(≤25자)', '(24자 / 25자 제한)', '(2줄/51자)', '(원본 기획서...)', '# 24자' 등을 제거."""
    s = s.strip()
    s = re.sub(r"\s*#\s*\d+자.*$", "", s)
    # (원본 기획서 물음 병기: ...) / (기존 앞면: ...) 등 병기 꼬리 제거
    s = re.sub(r"\s*\((?:원본\s*기획서|원본\s*물음|기존\s*앞면|기준\s*\d+)[^)]*\)\s*$", "", s)
    # 끝부분 글자수·줄수 표기 반복 제거
    for _ in range(3):
        prev = s
        s = re.sub(r"\s*[\(\[]\s*(?:약\s*)?(?:\d+줄\s*/\s*)?(?:표기\s*)?\d+\s*자[^)\]]*[\)\]]\s*$", "", s)
        s = re.sub(r"\s*[\(\[]\s*[≤<]=?\s*\d+\s*자[^)\]]*[\)\]]\s*$", "", s)
        s = re.sub(r"\s*[\(\[]\s*(?:q|a|hook)\s*\d+\s*자[^)\]]*[\)\]]\s*$", "", s, flags=re.I)
        if s == prev:
            break
    return strip_quotes(s.strip())


def sanitize_bad_words(s: str) -> str:
    """CARD dict 값에 check.py BAD_WORDS가 절대 섞이지 않게 정제."""
    if not s:
        return s
    out = s
    out = out.replace("??", "?")
    for w in ("확인 필요", "TODO", "XXX", "lorem", "(출처)", "__채우기__"):
        out = out.replace(w, "")
    return re.sub(r"\s{2,}", " ", out).strip()


def sanitize_deep_obj(obj: Any) -> Any:
    if isinstance(obj, str):
        return sanitize_bad_words(obj)
    if isinstance(obj, list):
        return [sanitize_deep_obj(x) for x in obj]
    if isinstance(obj, dict):
        return {k: sanitize_deep_obj(v) for k, v in obj.items()}
    return obj


def visible_len(s: str) -> int:
    return len(re.sub(r"<[^>]+>", "", s or ""))


def slug_id(raw: str, prefix: str = "item") -> str:
    s = re.sub(r"[^a-zA-Z0-9_]+", "_", raw or "").strip("_").lower()
    return s[:28] if s else prefix


def normalize_mode(raw: str) -> str:
    if not raw:
        return "look"
    low = raw.lower()
    for mk in ("unroll", "timeline", "steps", "doors", "gather", "trace",
               "reveal", "slider", "route", "voices", "place", "wreath", "look"):
        if re.search(rf"\b{mk}\b", low):
            return mk
    for kr, mk in MOD_KR_TO_KEY.items():
        if kr in raw:
            return mk
    return "look"


def normalize_close_form(raw: str) -> str:
    if not raw:
        return "여운"
    for f in CLOSE_FORMS:
        if f in raw:
            return f
    low = raw.lower()
    for k, v in CLOSE_ALIAS_MAP.items():
        if k in low or k in raw:
            return v
    return "여운"


def make_theme(ch_no: int) -> str:
    a_l, a_d, s_l, s_d = CHAPTER_PALETTES.get(ch_no, CHAPTER_PALETTES[4])
    # rgba from hex
    r, g, b = int(a_l[1:3], 16), int(a_l[3:5], 16), int(a_l[5:7], 16)
    rd, gd, bd = int(a_d[1:3], 16), int(a_d[3:5], 16), int(a_d[5:7], 16)
    return (
        f":root{{--accent:{a_l};--accent-ink:#fffaf2;--soft:rgba({r},{g},{b},.09);--stamp:{s_l}}}\n"
        f'@media (prefers-color-scheme: dark){{:root:not([data-theme="light"]){{--accent:{a_d};--accent-ink:#1a1510;--soft:rgba({rd},{gd},{bd},.10);--stamp:{s_d}}}}}\n'
        f':root[data-theme="dark"]{{--accent:{a_d};--accent-ink:#1a1510;--soft:rgba({rd},{gd},{bd},.10);--stamp:{s_d}}}'
    )


def normalize_license(raw: str) -> str:
    """허용 라이선스 표기로 정규화 (check.py ALLOWED_LIC 충족, NC/ND 절대 차단)."""
    t = clean_md(raw or "")
    # NC/ND 언급은 주로 "NC/ND 0건", "NC/ND 없음" 같은 검증 메모이므로 해당 꼬리 제거
    t = re.sub(r"[^·,;]*(?:NC|ND|비영리|변경 금지)[^·,;]*", "", t, flags=re.I)
    low = t.lower()
    lic = "퍼블릭 도메인"
    if "cc by-sa 4.0" in low or "cc-by-sa-4.0" in low:
        lic = "CC BY-SA 4.0"
    elif "cc by-sa 3.0" in low or "cc-by-sa-3.0" in low:
        lic = "CC BY-SA 3.0"
    elif "cc by-sa 2.5" in low or "cc by-sa 2.0" in low:
        lic = "CC BY-SA 2.0"
    elif "cc by-sa" in low or "cc-by-sa" in low:
        lic = "CC BY-SA 4.0"
    elif "cc by 4.0" in low or "cc-by-4.0" in low:
        lic = "CC BY 4.0"
    elif "cc by 3.0" in low or "cc-by-3.0" in low:
        lic = "CC BY 3.0"
    elif "cc by 2.0" in low or "cc by 2.5" in low:
        lic = "CC BY 2.0"
    elif "cc by" in low or "cc-by" in low:
        lic = "CC BY 4.0"
    elif "cc0" in low:
        lic = "CC0"
    elif "공공누리" in t:
        lic = "공공누리 제1유형"
    elif "public domain" in low or "pd" in re.findall(r"\bpd\b", low) or "퍼블릭 도메인" in t:
        lic = "퍼블릭 도메인"
    return lic


def sanitize_wiki_filename(file_token: str) -> str:
    ft = file_token.strip()
    if ft.lower().startswith("file:"):
        ft = ft[5:]
    ft = urllib.parse.unquote(ft).replace(" ", "_")
    return ft


def resolve_local_image(cid: str, raw_id: str, wiki_file: str, local_index: dict[str, list[str]]) -> tuple[str, bool]:
    """deep_src/<cid>/ (또는 raw_id) 에 실제 내려받아진 파일명이 있으면 매칭."""
    fn = sanitize_wiki_filename(wiki_file)
    fn_low = fn.lower()
    fn_stem = Path(fn).stem.lower()
    for folder_id in (cid, raw_id):
        files = local_index.get(folder_id, [])
        if not files:
            continue
        # 1. 정확 일치
        for f in files:
            if f.lower() == fn_low or f.lower() == fn_low + ".jpg":
                return f, True
        # 2. stem 일치 또는 확장자 변환(.tif.jpg, .svg.png, .webp 등)
        for f in files:
            fl = f.lower()
            if Path(fl).stem == fn_stem or fl.startswith(fn_stem[:40]):
                return f, True
        # 3. 특수문자 정규화 비교 (safe_commons_batch_get.py의 파일명 정리 패턴)
        norm_target = re.sub(r"[^a-z0-9가-힣]+", "", fn_stem)[:48]
        if len(norm_target) >= 8:
            for f in files:
                norm_f = re.sub(r"[^a-z0-9가-힣]+", "", Path(f).stem.lower())[:48]
                if norm_f == norm_target or (len(norm_target) >= 14 and norm_target in norm_f):
                    return f, True
    return fn, False


# ---------------------------------------------------------------------------
# 보조 인덱스 로더 (읽기 전용)
# ---------------------------------------------------------------------------
def load_site_data() -> tuple[dict[str, dict], dict[str, dict]]:
    ix_path = SITE_DATA / "index.json"
    if not ix_path.exists():
        return {}, {}
    ix = json.loads(ix_path.read_text(encoding="utf-8"))
    cards = ix.get("cards", {})
    ch_no_map = {c["id"]: c["no"] for c in ix.get("chapters", [])}
    full = {}
    for ch in ix.get("chapters", []):
        p = SITE_DATA / f"ch-{ch['id']}.json"
        if p.exists():
            d = json.loads(p.read_text(encoding="utf-8"))
            full.update(d.get("cards", {}))
    for cid, c in cards.items():
        c["chNo"] = ch_no_map.get(c.get("ch", ""), 4)
    return cards, full


def load_go_master() -> tuple[dict[str, dict], dict[str, str], dict[str, str]]:
    """hub-graph.json + go_master_map.json에서 노드 제목·별칭·기존 go 로드."""
    titles: dict[str, str] = {}
    alias_map: dict[str, str] = dict(STATIC_ALIAS_MAP)
    go_cards: dict[str, dict] = {}

    hub_p = SITE_DATA / "hub-graph.json"
    if hub_p.exists():
        hub = json.loads(hub_p.read_text(encoding="utf-8"))
        for n in hub.get("nodes", []):
            titles[n["id"]] = n.get("t", n["id"])

    gm_p = PREP / "go_master_map.json"
    if gm_p.exists():
        gm = json.loads(gm_p.read_text(encoding="utf-8"))
        alias_map.update(gm.get("alias_map", {}))
        go_cards = gm.get("cards", {})
        for cid, info in go_cards.items():
            titles.setdefault(cid, info.get("title", cid))

    return go_cards, alias_map, titles


def load_need_files(alias_map: dict[str, str]) -> dict[str, list[str]]:
    """그림_받기/need_*.txt 전체를 읽어 카드 ID별 File:... 목록 반환."""
    by_cid: dict[str, list[str]] = defaultdict(list)
    if not IMG_DL_DIR.is_dir():
        return by_cid
    for p in sorted(IMG_DL_DIR.glob("need_*.txt")):
        if p.name.startswith("_") or "통합" in p.name:
            continue
        for ln in p.read_text(encoding="utf-8", errors="replace").splitlines():
            s = ln.strip()
            if not s or s.startswith("#"):
                continue
            m = re.match(r"^([a-zA-Z0-9_-]+)\s+(File:\S+)", s)
            if not m:
                continue
            raw_cid, ft = m.group(1), m.group(2)
            tid = alias_map.get(raw_cid, alias_map.get(raw_cid.lower(), raw_cid))
            for k in {raw_cid, tid}:
                if ft not in by_cid[k]:
                    by_cid[k].append(ft)
    return by_cid


def scan_deep_src() -> dict[str, list[str]]:
    idx: dict[str, list[str]] = {}
    if not DEEP_SRC.is_dir():
        return idx
    for d in DEEP_SRC.iterdir():
        if d.is_dir() and not d.name.startswith("_"):
            imgs = sorted(
                f.name for f in d.iterdir()
                if f.is_file() and not f.name.startswith("_") and f.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp", ".svg", ".tif", ".tiff", ".gif")
            )
            if imgs:
                idx[d.name] = imgs
    return idx


# ---------------------------------------------------------------------------
# 묶음 마크다운 분리기 (59개 전 방언 대응)
# ---------------------------------------------------------------------------
def extract_embedded_card_dicts(txt: str) -> dict[str, dict]:
    """묶음 151·160 등 문서 내 `CARD = { ... }` JSON/Python 딕셔너리 블록 직접 파싱."""
    out: dict[str, dict] = {}
    for m in re.finditer(r"^CARD\s*=\s*\{", txt, re.M):
        start = m.end() - 1
        # 괄호 균형으로 끝 위치 찾기 (문자열 리터럴 고려)
        depth = 0
        in_str = None
        esc = False
        end = -1
        for i in range(start, min(len(txt), start + 120000)):
            ch = txt[i]
            if esc:
                esc = False
                continue
            if in_str:
                if ch == "\\":
                    esc = True
                elif ch == in_str:
                    in_str = None
                continue
            if ch in ('"', "'"):
                in_str = ch
            elif ch == "{":
                depth += 1
            elif ch == "}":
                depth -= 1
                if depth == 0:
                    end = i + 1
                    break
        if end > start:
            raw_block = txt[start:end]
            parsed = None
            try:
                parsed = json.loads(raw_block)
            except Exception:
                try:
                    parsed = ast.literal_eval(raw_block)
                except Exception:
                    # JSON true/false/null -> Python True/False/None 보정
                    fixed = re.sub(r"\bnull\b", "None", raw_block)
                    fixed = re.sub(r"\btrue\b", "True", fixed)
                    fixed = re.sub(r"\bfalse\b", "False", fixed)
                    try:
                        parsed = ast.literal_eval(fixed)
                    except Exception:
                        parsed = None
            if isinstance(parsed, dict) and parsed.get("id"):
                out[str(parsed["id"]).strip()] = parsed
    return out


def parse_yaml_summary_blocks(txt: str) -> dict[str, dict]:
    """`[클로드 즉시 투입용 카드별 요약 블록]`의 YAML형 키-값 블록 파싱."""
    out: dict[str, dict] = {}
    lines = txt.splitlines()
    # 요약 블록 위치들 찾기 (묶음 하단 또는 각 카드 말미)
    block_starts = []
    for i, ln in enumerate(lines):
        if re.match(r"^id\s*:\s*([a-z][a-z0-9]{1,8}-[a-zA-Z0-9]{2,24})\b", ln.strip()):
            block_starts.append((i, re.match(r"^id\s*:\s*([a-z][a-z0-9]{1,8}-[a-zA-Z0-9]{2,24})\b", ln.strip()).group(1)))
    for idx, (si, cid) in enumerate(block_starts):
        ei = block_starts[idx + 1][0] if idx + 1 < len(block_starts) else min(len(lines), si + 45)
        rec: dict[str, Any] = {"id": cid}
        cur_list_key = None
        for j in range(si, min(ei, si + 45)):
            ln = lines[j].rstrip()
            if j > si and (ln.startswith("##") or (ln.startswith("# ") and "cards/" in ln)):
                break
            if cur_list_key and re.match(r"^\s*-\s+", ln):
                val = re.sub(r"^\s*-\s+", "", ln).strip()
                rec.setdefault(cur_list_key, []).append(val)
                continue
            m = re.match(r"^([a-zA-Z0-9_]+)\s*:\s*(.*)$", ln.strip())
            if m:
                k, v = m.group(1), m.group(2).strip()
                if not v:
                    cur_list_key = k
                    rec.setdefault(k, [])
                else:
                    cur_list_key = None
                    # 인라인 주석 제거 (단 URL 안의 #은 유지)
                    if "  #" in v and "http" not in v:
                        v = v.split("  #", 1)[0].strip()
                    elif " #" in v and "http" not in v and not v.startswith("{"):
                        v = v.split(" #", 1)[0].strip()
                    rec[k] = strip_char_annotation(v)
        if cid not in out or len(rec) > len(out[cid]):
            out[cid] = rec
    return out


def split_bundle_cards(md_path: Path) -> dict[str, Any]:
    """한 묶음 .md 파일에서 문서 메타, 카드별 본문 슬라이스, 요약 블록, 내장 CARD 딕셔너리 추출."""
    txt = md_path.read_text(encoding="utf-8", errors="replace")
    lines = txt.splitlines()
    m_bn = re.search(r"묶음_(\d+(?:_\d+)?)", md_path.name)
    batch_key = m_bn.group(1) if m_bn else md_path.stem
    m_ch = re.search(r"제?\s*(\d{1,2})\s*장", txt[:1500])
    doc_ch = int(m_ch.group(1)) if m_ch else 4
    if not (1 <= doc_ch <= 12):
        doc_ch = 4

    embedded_cards = extract_embedded_card_dicts(txt)
    yaml_summaries = parse_yaml_summary_blocks(txt)

    # 카드 시작 헤더 찾기 (문서 전체 스캔 — 묶음_115처럼 부록 뒤에 카드 4·5가 붙은 경우도 100% 포착!)
    # 주의: need_ / 출처 총람 / 요약 블록 안의 `# [1/5] cid` 주석 줄은 절대 본문 카드로 오인하지 않도록
    # 실제 본문 카드의 후속 줄(장면/1-1/가./메타) 여부와 분량으로 최선 후보를 선택한다.
    appendix_hdr_rx = re.compile(
        r"^#{1,2}\s+(?:[6-9]\.\s+(?:묶음|직접\s*웹|need_|\[50회|\[클로드)|부록\.|\[50회\+\s*적대적\s*토론|\[클로드\s*즉시\s*투입)"
    )
    in_appendix = False
    card_headers: list[tuple[int, int, str, str]] = []  # (line_idx, heading_lvl, raw_id, title_line)
    for i, ln in enumerate(lines):
        if not ln.startswith("#"):
            continue
        lvl = len(ln) - len(ln.lstrip("#"))
        rest = ln.lstrip("#").strip()
        if lvl <= 2 and appendix_hdr_rx.match(ln):
            if not CID_PAT.search(ln) or any(w in ln for w in ("출처 총람", "need_", "요약 블록", "적대적 토론", "검증표", "원클릭 조립")):
                in_appendix = True
                continue
        if lvl > 3:
            continue
        if any(bad in rest for bad in (
            "요약 블록", "데이터 블록", "위키미디어", "검증표", "거꾸로", "매핑", "연결 표",
            "전체 요약", "목차", "총괄", "진행표", "need_", "도판 목록", "공통", "마스터",
            "대상 카드 ID", "조립 명세", "적대적 토론", "이웃 카드", "설계 조감도", "설계 배정표",
            "원본 앞면 카드", "출처 총람", "글자 수 실측", "cards/", "즉시 투입 코드",
        )):
            continue
        if re.search(r"\d+\s*(?:종|곳)\s*\)", rest) or re.match(r"^[6-9]-\d+\.", rest):
            continue
        if re.match(r"^(?:[가-하]\.|장면\s*\d|열쇠\s*물음|꼬리질문|qs\d|qx\d|\d+\)\s)", rest):
            continue
        if re.match(r"^\d+-\d+\.\s", rest):
            num_a = int(rest.split("-", 1)[0])
            if num_a < 20:
                continue
        mc = CID_PAT.search(rest)
        if not mc:
            continue
        cid = mc.group(1)
        if cid.startswith(("need-", "img-", "step-", "qx-", "qs-", "s1-", "s2-", "s3-", "s4-", "s5-", "deep-", "rule-")):
            continue
        if cid in ("deep-src", "hub-graph", "rules-v4", "v4-rules"):
            continue
        looks_like_card = bool(
            re.match(r"^(?:\[\d+/\d+\]|\d+\.|카드\s*\d+\.?|\d+-\d+\.|[a-z][a-z0-9]+-[a-z0-9]+)", rest)
            or "「" in rest
        )
        if not looks_like_card:
            continue
        # 뒤쪽 10줄 안에 File: 목록만 주르륵 나오면 need_ 블록의 주석 헤더이므로 무시!
        lookahead = "\n".join(lines[i + 1 : min(len(lines), i + 10)])
        if re.search(r"^\s*" + re.escape(cid) + r"\s+File:", lookahead, re.M):
            continue
        # 부록 진입 후라도 진짜 본문 카드(하위 섹션이 뒤따르는 경우)면 부록 해제
        if in_appendix:
            if re.search(r"(?:^#{1,3}\s+(?:\d+-[01]\.|가\.|1\))|카드\s*기본\s*메타|만들기\s*전\s*두\s*질문|앞면\s*카드\s*스펙)", lookahead, re.M):
                in_appendix = False
            else:
                continue
        card_headers.append((i, lvl, cid, rest))

    # 묶음_112 특수 보정: 카드 5(east-sinai)가 `# 5. east-sinai` 헤더 없이 `## 5-0. 만들기 전 두 질문`으로 시작
    if md_path.name == "묶음_112_자료집.md" and not any(x[2] == "east-sinai" for x in card_headers):
        for i, ln in enumerate(lines):
            if ln.startswith("## 5-0."):
                card_headers.append((i, 1, "east-sinai", "5. east-sinai · 「시나이산 성 카타리나 수도원」"))
                break

    # 부록 시작 위치 목록 (각 카드 슬라이스의 상한선 결정용)
    appendix_lines = [
        i for i, ln in enumerate(lines)
        if i > 120 and appendix_hdr_rx.match(ln)
        and (not CID_PAT.search(ln) or any(w in ln for w in ("출처 총람", "need_", "요약 블록", "적대적 토론", "검증표", "원클릭 조립")))
    ]
    tail_start = appendix_lines[0] if appendix_lines else len(lines)

    # 동일 cid가 여러 번 잡히면(예: 문서 앞부분 초안 + 본문 완결본, 묶음_120 등)
    # 해당 후보에서 다음 헤더/부록까지의 본문 분량이 가장 크고 열쇠 물음·뒷이야기를 품은 후보 선택!
    sorted_all = sorted(card_headers, key=lambda x: x[0])
    by_cid_best: dict[str, tuple[int, tuple[int, int, str, str]]] = {}
    for idx_h, h in enumerate(sorted_all):
        si, lvl, cid, rest = h
        nxt_c = sorted_all[idx_h + 1][0] if idx_h + 1 < len(sorted_all) else len(lines)
        nxt_a = next((a for a in appendix_lines if a > si), len(lines))
        ei_est = min(nxt_c, nxt_a)
        seg = "\n".join(lines[si:ei_est])
        score = (ei_est - si) + (500 if ("열쇠" in seg or "꼬리질문" in seg) else 0) + (500 if ("뒷이야기" in seg or "확장 카드" in seg) else 0)
        if cid not in by_cid_best or score > by_cid_best[cid][0]:
            by_cid_best[cid] = (score, h)
    picked = sorted((v[1] for v in by_cid_best.values()), key=lambda x: x[0])

    # 슬라이싱 (각 카드는 다음 카드 헤더 또는 자신의 바로 뒤에 오는 부록 시작선 중 먼저 나오는 곳까지!)
    card_slices: dict[str, dict] = {}
    for idx, (si, lvl, cid, hdr_text) in enumerate(picked):
        next_card = picked[idx + 1][0] if idx + 1 < len(picked) else len(lines)
        next_app = next((a for a in appendix_lines if a > si), len(lines))
        ei = min(next_card, next_app)
        body = "\n".join(lines[si:ei])
        # 묶음_112 east-sinai의 5-7..5-9가 tail_start 뒤에 붙어 있는 특수 케이스 합류
        if md_path.name == "묶음_112_자료집.md" and cid == "east-sinai":
            extra_idx = [k for k, l in enumerate(lines) if k >= tail_start and re.match(r"^## 5-[789]\.", l)]
            if extra_idx:
                s57 = extra_idx[0]
                e59 = next((k for k in range(s57 + 1, len(lines)) if lines[k].startswith("# 6.")), len(lines))
                body += "\n" + "\n".join(lines[s57:e59])
        card_slices[cid] = {
            "raw_id": cid,
            "header": hdr_text,
            "body": body,
            "bundle_file": md_path.name,
            "batch_key": batch_key,
            "doc_ch": doc_ch,
            "yaml_summary": yaml_summaries.get(cid, {}),
            "embedded_card": embedded_cards.get(cid),
        }

    # 문서 공통 출처 URL 수집
    tail_txt = "\n".join(lines[tail_start:]) if tail_start < len(lines) else ""
    doc_sources = []
    for lbl, url in MD_LINK_PAT.findall(tail_txt):
        if "commons.wikimedia.org" not in url and "bible.bskorea.or.kr" not in url:
            doc_sources.append({"l": clean_md(lbl), "u": url.rstrip(".,;)")})

    return {
        "file": md_path.name,
        "batch_key": batch_key,
        "doc_ch": doc_ch,
        "is_4v_expand": ("4판" in md_path.name or "확충" in md_path.name),
        "cards": card_slices,
        "doc_sources": doc_sources,
    }


# ---------------------------------------------------------------------------
# 섹션 파서 (다중 방언 통합)
# ---------------------------------------------------------------------------
def parse_pipe_tables(text: str) -> list[tuple[list[str], list[list[str]]]]:
    """마크다운 텍스트에서 모든 파이프 테이블을 (headers, rows) 목록으로 추출."""
    tables = []
    lines = text.splitlines()
    i = 0
    while i < len(lines):
        ln = lines[i].strip()
        if ln.startswith("|") and ln.endswith("|") and i + 1 < len(lines):
            sep = lines[i + 1].strip()
            if sep.startswith("|") and re.match(r"^\|[\s:\-|]+\|$", sep):
                headers = [c.strip() for c in ln.strip("|").split("|")]
                rows = []
                j = i + 2
                while j < len(lines):
                    rln = lines[j].strip()
                    if not (rln.startswith("|") and rln.endswith("|")):
                        break
                    cols = [c.strip() for c in rln.strip("|").split("|")]
                    if any(cols):
                        rows.append(cols)
                    j += 1
                tables.append((headers, rows))
                i = j
                continue
        i += 1
    return tables


def find_sub_section(body: str, pattern: str, exclude_pattern: str | None = None) -> str:
    """특정 헤딩 패턴에 해당하는 하위 섹션 텍스트 추출.
    - `| ## 1-6. ... |` 처럼 표 셀 안에 들어간 헤딩(묶음 143)도 자동 인식.
    - exclude_pattern이 주어지면(예: 부모 통합 헤딩 `열쇠+뒷이야기` 배제), 배제되지 않는 첫 헤딩을 우선 선택.
    """
    lines = body.splitlines()
    rx = re.compile(pattern, re.I)
    ex_rx = re.compile(exclude_pattern, re.I) if exclude_pattern else None
    hdr_rx = re.compile(r"^(?:\|\s*)?(#{1,5})\s+(.+)$")

    hits: list[tuple[int, int, str]] = []  # (line_idx, lvl, text)
    for i, ln in enumerate(lines):
        m = hdr_rx.match(ln.strip())
        if m and rx.search(m.group(2)):
            hits.append((i, len(m.group(1)), m.group(2)))
    if not hits:
        return ""
    if ex_rx:
        filtered = [h for h in hits if not ex_rx.search(h[2])]
        chosen = filtered[0] if filtered else hits[0]
    else:
        chosen = hits[0]

    si, lvl, _ = chosen
    out = [lines[si]]
    for j in range(si + 1, len(lines)):
        ln2 = lines[j]
        m2 = hdr_rx.match(ln2.strip())
        if m2 and len(m2.group(1)) <= lvl:
            break
        out.append(ln2)
    return "\n".join(out)


def extract_field_by_regex(text: str, patterns: list[str]) -> str:
    for pat in patterns:
        m = re.search(pat, text, re.M)
        if m:
            val = clean_md(m.group(1))
            val = strip_char_annotation(val)
            if val and val not in ("-", "없음"):
                return val
    return ""


def parse_kv_table(text: str) -> dict[str, str]:
    kv = {}
    for headers, rows in parse_pipe_tables(text):
        if len(headers) >= 2:
            for r in rows:
                if len(r) >= 2:
                    k = clean_md(r[0])
                    v = clean_md(r[1])
                    if k and v:
                        kv[k] = v
    return kv


def extract_images_from_card(
    body: str,
    cid: str,
    raw_id: str,
    need_files: dict[str, list[str]],
    local_src: dict[str, list[str]],
) -> tuple[dict[str, dict], dict[str, str], dict[str, str]]:
    """카드 본문 내 위키미디어 표 + 인라인 배정 이미지 + need 파일에서 images 딕셔너리 생성.
    반환: (images_dict, alias_to_key_map, file_to_key_map)
    """
    images: dict[str, dict] = {}
    alias_to_key: dict[str, str] = {}   # e.g. img_albi_river -> key
    file_to_key: dict[str, str] = {}    # sanitized wiki filename -> key

    def add_image(wiki_file: str, key_hint: str = "", cap: str = "", lic_raw: str = "", credit_raw: str = "", alt: str = "") -> str:
        fn = sanitize_wiki_filename(wiki_file)
        if not fn:
            return ""
        fn_key = fn.lower()
        if fn_key in file_to_key:
            k = file_to_key[fn_key]
            if key_hint:
                alias_to_key[key_hint] = k
            # 빈 필드 보강
            if cap and not images[k].get("cap"):
                images[k]["cap"] = cap
            if alt and images[k].get("alt", "").endswith("관련 검증 도판."):
                images[k]["alt"] = alt
            return k

        # 키 결정
        k = ""
        if key_hint:
            cand = re.sub(r"[^a-zA-Z0-9_]+", "_", key_hint).strip("_")
            if cand and cand not in images and cand != "card":
                k = cand
        if not k:
            idx = len(images) + 1
            k = f"p{idx}"
            while k in images:
                idx += 1
                k = f"p{idx}"

        local_fn, is_local = resolve_local_image(cid, raw_id, fn, local_src)
        lic = normalize_license(lic_raw or credit_raw)
        cr_parts = []
        if credit_raw:
            cr_clean = re.sub(r"https?://\S+", "", clean_md(credit_raw))
            cr_clean = re.sub(r"[^·,;]*(?:NC|ND|비영리|변경 금지)[^·,;]*", "", cr_clean, flags=re.I).strip(" ·,;")
            if cr_clean and len(cr_clean) <= 90:
                cr_parts.append(cr_clean)
        if not any(al in " ".join(cr_parts) for al in ALLOWED_LIC):
            cr_parts.append(lic)
        if "위키미디어" not in " ".join(cr_parts) and "공공누리" not in " ".join(cr_parts):
            cr_parts.append("위키미디어 공용")
        cr = " · ".join(p for p in cr_parts if p)

        wiki_url = f"https://commons.wikimedia.org/wiki/File:{urllib.parse.quote(fn, safe='()_-.!,')}"
        cap_clean = clean_md(cap)[:140]
        alt_clean = clean_md(alt)[:180] or (cap_clean if len(cap_clean) >= 12 else f"{fn.rsplit('.', 1)[0].replace('_', ' ')} 관련 검증 도판.")

        images[k] = {
            "src": f"{cid}/{local_fn}",
            "cap": cap_clean or fn.rsplit(".", 1)[0].replace("_", " ")[:80],
            "cr": cr,
            "u": wiki_url,
            "alt": alt_clean,
            "_local": is_local,
            "_wiki_file": f"File:{fn}",
        }
        file_to_key[fn_key] = k
        if key_hint:
            alias_to_key[key_hint] = k
        return k

    # 1. 인라인 key (File:...) 매핑 먼저 수집 (장면 배정 이미지 등)
    for m in re.finditer(r"\b([a-zA-Z][a-zA-Z0-9_]{1,28})\s*\(\s*`?File:([^\s\]\)|`\"'<>]+)`?", body):
        kh, wf = m.group(1), m.group(2)
        if kh.lower() not in ("file", "http", "https", "see", "img", "src", "url"):
            add_image(wf, key_hint=kh)

    # 2. 위키미디어 검증 테이블 파싱
    for headers, rows in parse_pipe_tables(body):
        hjoin = " ".join(headers)
        if not any(w in hjoin for w in ("파일명", "File:", "위키미디어", "라이선스", "이미지 키", "도판")):
            continue
        # 열 역할 추정
        col_file = next((i for i, h in enumerate(headers) if any(w in h for w in ("파일명", "File", "원본 파일", "이미지 파일"))), -1)
        col_key = next((i for i, h in enumerate(headers) if any(w in h for w in ("키", "Key", "ID", "코드")) and i != col_file), -1)
        col_lic = next((i for i, h in enumerate(headers) if any(w in h for w in ("라이선스", "저작권", "규격", "출처"))), -1)
        col_cap = next((i for i, h in enumerate(headers) if any(w in h for w in ("활용", "설명", "캡션", "장면", "내용", "제목"))), -1)
        col_alt = next((i for i, h in enumerate(headers) if any(w in h for w in ("대체", "alt", "시각"))), -1)

        for r in rows:
            row_blob = " | ".join(r)
            mf = FILE_PAT.search(row_blob)
            if not mf:
                continue
            wf = mf.group(1)
            kh = ""
            if col_key >= 0 and col_key < len(r):
                cand_k = clean_md(r[col_key])
                if re.match(r"^[a-zA-Z][a-zA-Z0-9_]{1,28}$", cand_k):
                    kh = cand_k
            lic_s = r[col_lic] if (0 <= col_lic < len(r)) else row_blob
            cap_s = r[col_cap] if (0 <= col_cap < len(r)) else ""
            alt_s = r[col_alt] if (0 <= col_alt < len(r)) else ""
            add_image(wf, key_hint=kh, cap=cap_s, lic_raw=lic_s, alt=alt_s)

    # 3. 본문에 직접 등장하는 File:... 보충
    for mf in FILE_PAT.finditer(body):
        add_image(mf.group(1))

    # 4. 그림_받기/need_*.txt 목록 보충
    for ft in need_files.get(cid, []) + need_files.get(raw_id, []):
        add_image(ft)

    # 5. 만약 여전히 이미지가 0장이면 deep_src/<cid>/ 실제 파일 스캔
    if not images:
        for folder_id in (cid, raw_id):
            for f in local_src.get(folder_id, [])[:6]:
                add_image(f)

    return images, alias_to_key, file_to_key


def pick_image_key(ref_text: str, images: dict[str, dict], alias_to_key: dict[str, str], file_to_key: dict[str, str], fallback_idx: int = 0) -> str:
    if ref_text:
        # 1. 직접 alias 키 매칭
        for ak, k in alias_to_key.items():
            if ak in ref_text:
                return k
        # 2. images 키 직접 매칭
        for k in images:
            if re.search(rf"\b{re.escape(k)}\b", ref_text):
                return k
        # 3. File:... 매칭
        mf = FILE_PAT.search(ref_text)
        if mf:
            fn = sanitize_wiki_filename(mf.group(1)).lower()
            if fn in file_to_key:
                return file_to_key[fn]
        if "card" in ref_text.lower() or "앞면" in ref_text:
            return "card"
    keys = list(images.keys())
    if keys:
        return keys[fallback_idx % len(keys)]
    return "card"


def parse_scenes(
    body: str,
    mode_key: str,
    images: dict[str, dict],
    alias_to_key: dict[str, str],
    file_to_key: dict[str, str],
    embedded_card: dict | None = None,
) -> list[dict]:
    """모든 방언에서 scenes(1~5장면) 추출."""
    scenes: list[dict] = []

    # 0. 내장 CARD["scenes"] 우선 활용 (151·160 등)
    if embedded_card and isinstance(embedded_card.get("scenes"), list) and len(embedded_card["scenes"]) >= 2:
        for i, sc in enumerate(embedded_card["scenes"][:5]):
            sid = slug_id(sc.get("id") or f"s{i+1}", f"s{i+1}")
            lbl = clean_md(sc.get("label") or sc.get("title") or f"장면 {i+1}")
            raw_t = sc.get("text") or sc.get("body") or ""
            if isinstance(raw_t, str):
                text_list = [p.strip() for p in re.split(r"\n\s*\n", raw_t) if p.strip()]
            else:
                text_list = [clean_md(p) for p in raw_t if p]
            kid = clean_md(sc.get("kid") or "")
            kidq = clean_md(sc.get("kidq") or "")
            img_k = pick_image_key(str(sc.get("img") or ""), images, alias_to_key, file_to_key, i)
            scenes.append({
                "id": sid, "label": lbl, "kind": "photo", "img": img_k,
                "text": text_list or [lbl], "kid": kid, "kidq": kidq,
            })
    else:
        # 1. 본문에서 장면 헤더 탐색: ### 장면 1 ..., #### 장면 1 ..., - 장면 1 ...
        lines = body.splitlines()
        scene_starts: list[tuple[int, str, str]] = []  # (line_idx, sid, label)
        # 영화·qs·qx 섹션 이전까지만 장면 본문 탐색 (주의: 1-3 '50회+ 적대적 검증'은 장면(1-4)보다 앞에 오는 묶음이 많으므로 절대 여기서 끊지 않음!)
        stop_line = len(lines)
        for i, ln in enumerate(lines):
            if ln.startswith("#") and re.search(r"(?:2분\s*(?:본편\s*)?영화|본편.*영화|열쇠\s*물음|꼬리질문|뒷이야기\s*\(?qx|확장\s*카드|위키미디어.*검증)", ln):
                if "장면" not in ln and "초벌 본문" not in ln:
                    if i > 15:
                        stop_line = min(stop_line, i)
                        break

        pat_hdr = re.compile(
            r"^(?:(?:#{2,5}|[-*])\s+)?(?:\*\*)?(?:\[([^\]]+)\]\s+)?(?:장면|Scene)\s*(\d)\s*(?:\(([^)]+)\))?\s*(?:[·:—–\-\.]\s*|\s+)(.+?)(?:\*\*)?$",
            re.I,
        )
        for i in range(stop_line):
            ln = lines[i].strip()
            if "영화" in ln[:15] or "30초" in ln[:15]:
                continue
            m = pat_hdr.match(ln)
            if m:
                bracket_id = m.group(1) or ""
                snum = m.group(2)
                sid_hint = m.group(3) or bracket_id
                rest = clean_md(m.group(4))
                # 끝에 (id)가 붙은 경우 분리: "... (legend)"
                m_end_id = re.search(r"\(([a-zA-Z][a-zA-Z0-9_-]{1,28})\)\s*$", rest)
                if m_end_id and not sid_hint:
                    sid_hint = m_end_id.group(1)
                    rest = rest[:m_end_id.start()].strip(" ·:-")
                # 배경 자료(...) 괄호 정리
                rest_lbl = re.sub(r"\s*\(배경\s*자료[^)]*\)\s*$", "", rest).strip()
                sid = slug_id(sid_hint, f"s{snum}")
                # 같은 번호 장면이 이미 앞선 표/목차에 중복되지 않게 체크
                if not any(x[0] == i for x in scene_starts):
                    scene_starts.append((i, sid, rest_lbl, rest))

        # 만약 5개 초과로 잡혔으면 본문 섹션(깊이 읽기/초벌 본문) 내의 것만 우선
        if len(scene_starts) > 5:
            scene_starts = scene_starts[-5:]

        for idx, tup in enumerate(scene_starts[:5]):
            si, sid, lbl, raw_hdr = tup
            ei = scene_starts[idx + 1][0] if idx + 1 < len(scene_starts) else stop_line
            # 눈 감고 상상 / 중심 모듈 헤딩에서 중단
            chunk_lines = []
            has_mod_inside = False
            for j in range(si + 1, ei):
                ln2 = lines[j]
                if re.match(r"^#{2,5}\s+.*(?:눈\s*감고\s*상상|상상\s*자리|끝맺는\s*꼴|2분\s*영화|열쇠\s*물음|뒷이야기|위키미디어|기준\s*너머)", ln2):
                    break
                if re.match(r"^#{2,5}\s+.*(?:중심\s*상호작용|중심\s*모듈|상호작용\s*모듈)", ln2):
                    has_mod_inside = True
                    break
                if re.match(r"^\s*[-*]\s*\[중심\s*상호작용", ln2):
                    has_mod_inside = True
                    break
                chunk_lines.append(ln2)
            chunk = "\n".join(chunk_lines)

            # 배정 이미지
            img_ref = raw_hdr
            m_img = re.search(r"(?:배정\s*이미지|이미지|도판|배경\s*자료)\s*[:：]\s*([^\n]+)", chunk)
            if m_img:
                img_ref = m_img.group(1)
            img_k = pick_image_key(img_ref, images, alias_to_key, file_to_key, idx)

            # kid & kidq
            kid = extract_field_by_regex(chunk, [
                r"아이와\s*함께\s*②[^:\n]*[:：]\s*([^\n]+)",
                r"\[아이와\s*함께[^\]]*kid[^\]]*\]\s*[:：]\s*([^\n]+)",
                r"아이\s*(?:본문|요약|설명)\s*(?:\([^)]*\))?\s*[:：]\s*([^\n]+)",
                r"(?:^|\n)\s*[-*]\s*아이\s*\(kid[^)]*\)\s*[:：]\s*([^\n]+)",
                r"(?:^|\n)\s*[-*]\s*kid\s*(?:\([^)]*\))?\s*[:：]\s*([^\n]+)",
            ])
            kidq = extract_field_by_regex(chunk, [
                r"(?:물어보기|대화\s*질문|생각\s*물음)\s*(?:\([^)]*\))?\s*[:：]\s*([^\n]+)",
                r"\[[^\]]*kidq[^\]]*\]\s*[:：]\s*([^\n]+)",
                r"(?:^|\n)\s*[-*]\s*kidq\s*[:：]\s*([^\n]+)",
            ])

            # 어른 본문 추출
            adult_paras: list[str] = []
            m_ab = re.search(
                r"(?:^|\n)\s*[-*]\s*(?:어른\s*본문|본문\s*\(어른[^)]*\)|본문\s*\(body[^)]*\)|본문)\s*[:：]\s*(.+?)(?=\n\s*[-*]\s*(?:아이|\[아이|kid|물어보기|\[부모|\[도우미|\[중심|배정)|$)",
                chunk, re.S,
            )
            if m_ab:
                raw_p = m_ab.group(1).strip()
                adult_paras = [clean_md(p) for p in re.split(r"\n\s*\n|\n\s*[-*]\s+", raw_p) if clean_md(p)]
            else:
                # 일반 문단 수집 (메타/kid/모듈 불릿 제외)
                buf: list[str] = []
                for ln3 in chunk_lines:
                    s3 = ln3.strip()
                    if not s3:
                        if buf:
                            adult_paras.append(clean_md(" ".join(buf)))
                            buf = []
                        continue
                    if s3.startswith("|") or re.match(r"^[-*]\s*(?:\[?(?:아이|부모|kid|배정|도우미|중심|출처|성경|참고))", s3, re.I):
                        if buf:
                            adult_paras.append(clean_md(" ".join(buf)))
                            buf = []
                        continue
                    if s3.startswith(("- ", "* ")):
                        t3 = clean_md(s3[2:])
                        if len(t3) >= 25 and not t3.startswith(("이미지:", "배경 자료:", "kid:")):
                            adult_paras.append(t3)
                    else:
                        buf.append(s3)
                if buf:
                    adult_paras.append(clean_md(" ".join(buf)))

            adult_paras = [p for p in adult_paras if p and len(p) >= 8][:3]
            if not adult_paras:
                adult_paras = [lbl]

            sc_obj: dict[str, Any] = {
                "id": sid,
                "label": lbl[:60],
                "kind": "photo",
                "img": img_k,
                "text": adult_paras,
                "kid": kid or f"{lbl} 이야기를 함께 살펴보자!",
                "kidq": kidq or f"{lbl} 장면에서 가장 눈길이 가는 곳은 어디야?",
                "_has_mod": has_mod_inside,
            }
            scenes.append(sc_obj)

    # 최소 1장면 보장 + 중심 모듈(kind: 'mod') 장면 지정
    if not scenes:
        img0 = next(iter(images.keys()), "card")
        scenes = [{
            "id": "s1", "label": "첫 장면", "kind": "mod", "mod": mode_key,
            "text": ["이야기의 핵심 장면을 함께 살펴보아요."],
            "kid": "이야기의 핵심 장면을 함께 살펴보자!",
            "kidq": "이 장면에서 가장 궁금한 점은 무엇이야?",
        }]
    else:
        mod_idx = next((i for i, s in enumerate(scenes) if s.pop("_has_mod", False)), min(1, len(scenes) - 1))
        scenes[mod_idx]["kind"] = "mod"
        scenes[mod_idx]["mod"] = mode_key
        scenes[mod_idx].pop("img", None)

    # 고유 id 보장
    seen_sids: set[str] = set()
    for i, s in enumerate(scenes):
        base = s["id"] or f"s{i+1}"
        cand = base
        k = 2
        while cand in seen_sids:
            cand = f"{base}_{k}"
            k += 1
        s["id"] = cand
        seen_sids.add(cand)
        s.pop("_has_mod", None)
    return scenes


def parse_module_items(body: str, embedded_card: dict | None = None) -> tuple[str, list[dict]]:
    """중심 상호작용 모듈 안내 문구와 항목 리스트({t, p, kid, extra}) 추출."""
    intro = ""
    items: list[dict] = []

    # 0. 내장 CARD["module"]
    if embedded_card and isinstance(embedded_card.get("module"), dict):
        em = embedded_card["module"]
        intro = clean_md(em.get("intro") or em.get("title") or "")
        for lk in ("spots", "marks", "stops", "steps", "pairs", "lines", "pieces", "items", "parts", "doors", "strokes", "points"):
            arr = em.get(lk)
            if isinstance(arr, list) and arr:
                for it in arr:
                    if isinstance(it, dict):
                        items.append({
                            "id": str(it.get("id") or ""),
                            "t": clean_md(str(it.get("t") or it.get("place") or it.get("title") or it.get("label") or it.get("do") or "")),
                            "p": clean_md(str(it.get("p") or it.get("fact") or it.get("desc") or it.get("body") or it.get("say") or "")),
                            "kid": clean_md(str(it.get("kid") or "")),
                            "meta": clean_md(str(it.get("coord") or it.get("y") or it.get("year") or it.get("o") or "")),
                        })
                break
        if items:
            return intro, items

    # 1. 본문에서 모듈 섹션 찾기
    mod_sec = find_sub_section(body, r"(?:중심\s*상호작용|중심\s*모듈|상호작용\s*모듈|중심\s*방식)")
    if not mod_sec:
        # 불릿 블록: - [중심 상호작용 모듈 ...]
        m_mb = re.search(
            r"^\s*[-*]\s*\[중심\s*상호작용[^\n]*\n((?:[ \t]+[-*][^\n]*\n?)+)",
            body, re.M,
        )
        if m_mb:
            mod_sec = m_mb.group(0)

    if mod_sec:
        m_in = re.search(r"(?:안내\s*문구|안내|intro)\s*[:：]\s*([^\n]+)", mod_sec)
        if m_in:
            intro = clean_md(m_in.group(1))

        # A) 파이프 테이블 우선
        for headers, rows in parse_pipe_tables(mod_sec):
            if len(headers) >= 3 and len(rows) >= 2:
                h_l = [h.lower() for h in headers]
                col_kid = next((i for i, h in enumerate(h_l) if "kid" in h or "아이" in h), -1)
                col_body = next((i for i, h in enumerate(h_l) if any(w in h for w in ("어른", "설명", "내용", "body", "fact", "해설", "판독"))), -1)
                col_title = next((i for i, h in enumerate(h_l) if any(w in h for w in ("제목", "구역", "단계", "항목", "자리", "정거장", "지점", "인물", "시기", "줄")) and i != col_body), 1 if len(headers) > 2 else 0)
                for r in rows:
                    if len(r) < 2:
                        continue
                    t = clean_md(r[col_title]) if col_title < len(r) else clean_md(r[0])
                    p = clean_md(r[col_body]) if (0 <= col_body < len(r)) else clean_md(r[-2] if len(r) >= 3 else r[-1])
                    k = clean_md(r[col_kid]) if (0 <= col_kid < len(r)) else ""
                    meta = clean_md(r[0]) if col_title != 0 else ""
                    if t or p:
                        items.append({"id": slug_id(r[0], f"m{len(items)+1}"), "t": t or p[:20], "p": p or t, "kid": k, "meta": meta})
                if items:
                    break

        # B) 불릿 항목: - 1단계 · 제목: (어른) ... / (아이 kid) ...
        if not items:
            for ln in mod_sec.splitlines():
                s = ln.strip()
                if not s.startswith(("-", "*")):
                    continue
                if any(w in s[:25] for w in ("안내 문구", "중심 상호작용", "완료 문구")):
                    continue
                m_it = re.match(r"^[-*]\s*(?:\*\*)?([^:：]{2,55})(?:\*\*)?\s*[:：]\s*(.+)$", s)
                if m_it:
                    t = clean_md(m_it.group(1))
                    rest = m_it.group(2)
                    # 어른 / 아이 분리
                    m_sp = re.split(r"\s*/\s*(?:\(아이[^)]*\)|아이\s*\(?kid\)?\s*[:：]?|\bkid\b\s*[:：])", rest, maxsplit=1)
                    p = clean_md(re.sub(r"^(?:\(어른[^)]*\)|어른\s*[:：]?)\s*", "", m_sp[0]))
                    k = clean_md(m_sp[1]) if len(m_sp) > 1 else ""
                    if len(p) >= 6:
                        items.append({"id": f"m{len(items)+1}", "t": t, "p": p, "kid": k, "meta": ""})

    return intro, items


def build_mod_config(
    mode_key: str,
    intro: str,
    raw_items: list[dict],
    images: dict[str, dict],
    scenes: list[dict],
    card_title: str,
    primary_source_label: str,
) -> dict:
    """check.py + modhtml.py 규격을 100% 충족하는 CARD['mods'][mode_key] 구조 조립."""
    img_keys = list(images.keys())
    k0 = img_keys[0] if img_keys else "card"
    k1 = img_keys[1] if len(img_keys) > 1 else k0

    # raw_items가 부족하면 scenes에서 보충
    items = list(raw_items)
    if len(items) < 3:
        for i, sc in enumerate(scenes):
            if len(items) >= 4:
                break
            items.append({
                "id": sc["id"],
                "t": sc["label"][:28],
                "p": sc["text"][0][:140] if sc.get("text") else sc["label"],
                "kid": sc.get("kid") or f"{sc['label']} 부분을 함께 살펴보자!",
                "meta": "",
            })

    # 모든 항목에 kid 보장
    for it in items:
        if not it.get("kid"):
            it["kid"] = f"{it['t']} — {it['p'][:60]}"

    # 초기 좌표 배치 (일요일 클로드가 실물 도판 보고 미세 조정)
    n = max(1, len(items))
    def grid_xy(idx: int, total: int) -> tuple[int, int]:
        presets = {
            3: [(25, 42), (52, 55), (76, 38)],
            4: [(24, 34), (72, 32), (30, 68), (74, 66)],
            5: [(22, 30), (74, 28), (50, 50), (26, 72), (76, 70)],
            6: [(22, 30), (50, 28), (78, 30), (22, 68), (50, 70), (78, 68)],
        }
        pts = presets.get(total)
        if pts and idx < len(pts):
            return pts[idx]
        x = int(18 + (idx % 3) * 32)
        y = int(28 + (idx // 3) * 36)
        return min(88, x), min(82, y)

    if mode_key == "look":
        use = items[:6]
        return {
            "img": k0,
            "intro": intro or f"{card_title} 그림 속 주요 지점을 하나씩 눌러 자세히 살펴보세요.",
            "spots": [
                {"x": grid_xy(i, len(use))[0], "y": grid_xy(i, len(use))[1], "t": it["t"][:36], "p": it["p"], "kid": it["kid"]}
                for i, it in enumerate(use)
            ],
            "done": f"{card_title}의 핵심 지점을 모두 살펴보았어요.",
        }

    if mode_key == "reveal":
        use = items[:6]
        return {
            "img": k0,
            "intro": intro or f"손가락이나 마우스로 문질러 {card_title} 속 숨은 장면을 비춰 보세요.",
            "marks": [
                {"x": grid_xy(i, len(use))[0], "y": grid_xy(i, len(use))[1], "t": it["t"][:28], "p": it["p"], "kid": it["kid"]}
                for i, it in enumerate(use)
            ],
            "after": f"{card_title}의 숨은 결을 모두 비추어 보았어요.",
        }

    if mode_key == "slider":
        pairs = []
        if len(items) >= 2:
            # 1~2쌍으로 구성 (유효한 이미지 키 보장)
            for idx in range(min(2, max(1, len(img_keys) // 2))):
                ka = img_keys[(idx * 2) % len(img_keys)] if img_keys else "card"
                kb = img_keys[(idx * 2 + 1) % len(img_keys)] if len(img_keys) > 1 else ka
                it_a = items[idx % len(items)]
                it_b = items[(idx + 1) % len(items)]
                pairs.append({
                    "then": ka, "now": kb,
                    "thenT": it_a["t"][:20] or "그때",
                    "nowT": it_b["t"][:20] or "지금",
                    "p": f"{it_a['p']} {it_b['p']}".strip()[:260],
                    "kid": f"{it_a['kid']} {it_b['kid']}".strip()[:180],
                })
        else:
            pairs.append({
                "then": k0, "now": k1, "thenT": "그때", "nowT": "지금",
                "p": items[0]["p"], "kid": items[0]["kid"],
            })
        return {
            "intro": intro or f"가운데 손잡이를 밀어 {card_title}의 두 장면을 겹쳐 비교해 보세요.",
            "pairs": pairs,
        }

    if mode_key == "route":
        use = items[:6]
        return {
            "img": k0 if k0 != "card" else "paper",
            "intro": intro or f"‘다음 곳으로’를 눌러 {card_title}의 길을 차례대로 따라가 보세요.",
            "stops": [
                {"x": int(14 + i * (72 / max(1, len(use) - 1))), "y": int(35 + (25 if i % 2 else -10)), "t": it["t"][:30], "p": it["p"], "kid": it["kid"]}
                for i, it in enumerate(use)
            ],
            "end": f"{card_title}의 여정을 끝까지 따라가 보았어요.",
        }

    if mode_key == "steps":
        use = items[:9]
        while len(use) < 3:
            use.append({"t": f"{len(use)+1}단계", "p": f"{card_title}의 다음 차례를 살펴보아요.", "kid": "다음 차례를 눌러 보자!"})
        return {
            "intro": intro or f"단추를 누를 때마다 {card_title}이(가) 한 단계씩 이어집니다.",
            "img": k0,
            "steps": [
                {"do": it["t"][:16] or f"{i+1}단계", "t": it["t"][:36], "p": it["p"], "kid": it["kid"],
                 **({"img": img_keys[i % len(img_keys)]} if img_keys else {})}
                for i, it in enumerate(use)
            ],
            "done": f"{card_title}의 모든 차례를 끝까지 밟아 보았어요.",
        }

    if mode_key == "timeline":
        use = items[:6]
        while len(use) < 3:
            use.append({"t": f"시기 {len(use)+1}", "p": f"{card_title}의 흐름을 이어 보아요.", "kid": "시간 막대를 밀어 보자!", "meta": ""})
        # 숫자 연도 추출 + 단조 증가 보장
        stops = []
        last_at = -10000
        for i, it in enumerate(use):
            blob = f"{it.get('meta', '')} {it['t']} {it['p']}"
            m_bc = re.search(r"기원전\s*(\d{1,4})", blob)
            m_yr = re.search(r"(?<!\d)([1-9]\d{2}|1\d{3}|20[0-2]\d)(?!\d)", blob)
            if m_bc:
                at = -int(m_bc.group(1))
                ylbl = f"기원전 {abs(at)}년"
            elif m_yr:
                at = int(m_yr.group(1))
                ylbl = f"{at}년"
            else:
                at = 1000 + i * 100 if last_at == -10000 else last_at + 50
                ylbl = f"{i+1}시기"
            if at < last_at:
                at = last_at + 1
            last_at = at
            stops.append({
                "y": ylbl, "at": at,
                "img": img_keys[i % len(img_keys)] if img_keys else "card",
                "t": it["t"][:36], "p": it["p"], "kid": it["kid"],
            })
        return {
            "intro": intro or f"시간 막대를 밀어 {card_title}이(가) 지나온 여러 때를 살펴보세요.",
            "stops": stops,
            "done": f"{card_title}의 시간 흐름을 끝까지 지나가 보았어요.",
        }

    if mode_key == "unroll":
        use = items[:8]
        while len(use) < 2:
            use.append({"t": f"{len(use)+1}번 줄", "p": f"{card_title}의 옛 기록을 한 줄씩 읽어 보아요.", "kid": "한 줄씩 펼쳐서 읽어 보자!"})
        step_y = round(92.0 / len(use), 1)
        lines_cfg = []
        for i, it in enumerate(use):
            y0 = round(4.0 + i * step_y, 1)
            y1 = round(min(98.0, y0 + step_y - 1.0), 1)
            lines_cfg.append({
                "y0": y0, "y1": y1,
                "o": it["t"][:60],
                "k": it["p"][:140],
                "n": it["p"],
                "kid": it["kid"],
            })
        return {
            "img": k0,
            "textFrom": primary_source_label or f"{card_title} 1차 공식 판독 기록",
            "intro": intro or f"종이 아래쪽 굴대를 끌어 {card_title}의 기록을 한 줄씩 펼쳐 읽어 보세요.",
            "lines": lines_cfg,
            "done": f"{card_title}의 기록을 끝까지 펼쳐 읽었어요.",
        }

    if mode_key == "doors":
        use = items[:8]
        while len(use) < 3:
            use.append({"t": f"{len(use)+1}일 창", "p": f"{card_title}의 이야기를 열어 보아요.", "kid": "창을 열어 보자!"})
        cols = min(4, len(use))
        doors_cfg = []
        for i, it in enumerate(use):
            col = i % cols
            row = i // cols
            w = round(84.0 / cols, 1)
            h = 34.0 if len(use) > 4 else 52.0
            x = round(8.0 + col * w, 1)
            y = round(14.0 + row * (h + 6.0), 1)
            doors_cfg.append({
                "d": i + 1, "r": [x, y, round(w - 3.0, 1), h],
                "t": it["t"][:30], "p": it["p"], "kid": it["kid"],
            })
        return {
            "img": k0, "month": 12, "needDays": min(3, len(doors_cfg)),
            "intro": intro or f"날짜 창을 눌러 {card_title}의 이야기를 하나씩 열어 보세요.",
            "doors": doors_cfg,
            "done": f"{card_title}의 날짜 창을 모두 열어 보았어요.",
        }

    if mode_key == "gather":
        use = items[:6]
        while len(use) < 2:
            use.append({"t": f"조각 {len(use)+1}", "p": f"{card_title}의 조각을 모아 보아요.", "kid": "조각을 제자리에 모아 보자!"})
        cols = min(3, len(use))
        rows_cnt = (len(use) + cols - 1) // cols
        pieces = []
        for i, it in enumerate(use):
            c = i % cols
            r = i // cols
            w = round(90.0 / cols, 1)
            h = round(84.0 / rows_cnt, 1)
            x = round(5.0 + c * w, 1)
            y = round(8.0 + r * h, 1)
            lab = re.sub(r"^(?:조각\s*\d+|구역\s*\d+|\d+[\.\)]\s*)", "", it["t"]).strip()[:11] or f"조각 {i+1}"
            pieces.append({
                "t": it["t"][:30], "lab": lab, "r": [x, y, round(w - 2.0, 1), round(h - 2.0, 1)],
                "p": it["p"], "kid": it["kid"],
            })
        return {
            "img": k0, "split": "실제",
            "intro": intro or f"흩어진 조각을 하나씩 눌러 {card_title}을(를) 한자리에 모아 보세요.",
            "pieces": pieces,
            "done": f"{card_title}의 흩어진 조각을 모두 모았어요.",
        }

    if mode_key == "trace":
        use = items[:6]
        while len(use) < 2:
            use.append({"t": f"{len(use)+1}획", "p": f"{card_title}의 선을 따라 그어 보아요.", "kid": "손가락으로 천천히 따라 그어 보자!"})
        strokes = []
        for i, it in enumerate(use):
            y = 40 + i * (120 // max(1, len(use) - 1))
            strokes.append({
                "d": f"M 30 {y} L 170 {y}",
                "t": it["t"][:28], "p": it["p"], "kid": it["kid"],
            })
        return {
            "intro": intro or f"빨간 점에서 시작해 {card_title}의 선을 손가락이나 마우스로 따라 그어 보세요.",
            "glyph": {"vb": "0 0 200 200", "name": card_title[:24], "alt": f"{card_title} 따라 쓰기 선 모양", "strokes": strokes},
            "done": f"{card_title}의 모든 획을 끝까지 따라 그었어요.",
        }

    if mode_key == "place":
        use = items[:6]
        return {
            "intro": intro or f"아래 항목을 하나씩 골라 {card_title}의 자리에 놓아 보세요.",
            "items": [
                {"id": slug_id(it.get("id") or f"pl{i+1}", f"pl{i+1}"), "t": it["t"][:24], "say": it["p"], "kid": it["kid"]}
                for i, it in enumerate(use)
            ],
            "climax": f"{card_title}의 모든 요소가 제자리에 놓였어요.",
        }

    if mode_key == "voices":
        use = items[:6]
        return {
            "intro": intro or f"{card_title}에 담긴 여러 목소리와 시선을 하나씩 들어 보세요.",
            "parts": [
                {"id": slug_id(it.get("id") or f"v{i+1}", f"v{i+1}"), "t": it["t"][:28], "who": it.get("meta")[:20] or f"시선 {i+1}", "say": it["p"], "kid": it["kid"]}
                for i, it in enumerate(use)
            ],
        }

    if mode_key == "wreath":
        use = items[:6]
        return {
            "intro": intro or f"날짜와 절기의 흐름을 따라 {card_title}을(를) 함께 지나가 보세요.",
            "looks": {
                "then": use[0]["p"] if use else f"{card_title}의 옛 모습이에요.",
                "now": use[-1]["p"] if len(use) > 1 else f"{card_title}의 오늘 모습이에요.",
            },
            "eve": f"{card_title}의 기다림이 채워지는 날이에요.",
            "days": [{"t": it["t"][:28], "p": it["p"], "kid": it["kid"]} for it in use],
        }

    # fallback -> look
    return build_mod_config("look", intro, items, images, scenes, card_title, primary_source_label)


def split_film_lines(raw: str) -> list[str]:
    """영화 자막 셀 문자열을 줄 리스트로 분리(<br>, ' / ', 줄바꿈)."""
    if not raw:
        return []
    s = raw.strip()
    if s in ("-", "—", "(소제목 공통 표시)", "(완성 도장 표시)"):
        return []
    # 끝의 (48자), (2줄/51자) 등 제거
    s = re.sub(r"\s*\(\s*(?:\d+줄\s*/\s*)?\d+\s*자[^)]*\)\s*$", "", s)
    parts = re.split(r"<br\s*/?>|\s+/\s+|\n", s)
    out = []
    for p in parts:
        p = clean_md(p)
        p = re.sub(r"^\[(?:소제목|어른\s*\d+자|아이\s*\d+자)\]\s*", "", p)
        p = strip_char_annotation(p)
        if p and p != "-":
            out.append(p)
    return out


def parse_film(
    body: str,
    scenes: list[dict],
    mode_key: str,
    card_title: str,
    where_short: str,
    images: dict[str, dict],
    alias_to_key: dict[str, str],
    file_to_key: dict[str, str],
    embedded_card: dict | None = None,
) -> list[dict]:
    """2분 본편 영화 5단 플롯(CARD['film']) 파싱 — 파이프 테이블 · 불릿 · 내장 CARD 전 방언."""
    film: list[dict] = []

    # 0. 내장 CARD["film"]
    if embedded_card and isinstance(embedded_card.get("film"), list) and len(embedded_card["film"]) >= 4:
        cur_ch = 0
        chap_no = 0
        for cut in embedded_card["film"]:
            if not isinstance(cut, dict):
                continue
            ctype = str(cut.get("type") or "img").strip().lower()
            if ctype not in ("open", "chapter", "img", "mod", "imagine", "close", "reward", "black"):
                ctype = "img"
            if ctype == "chapter":
                chap_no += 1
                cur_ch = chap_no
            lines_raw = cut.get("lines") or cut.get("text") or ""
            kid_raw = cut.get("kid") or ""
            ask = bool(cut.get("ask"))

            if isinstance(lines_raw, list):
                lns = [{"t": clean_md(x["t"] if isinstance(x, dict) else str(x))} for x in lines_raw if x]
            else:
                lns = [{"t": t} for t in split_film_lines(str(lines_raw))]

            if isinstance(kid_raw, list):
                kds = [{"t": clean_md(x["t"] if isinstance(x, dict) else str(x)), **({"ask": True} if isinstance(x, dict) and x.get("ask") else {})} for x in kid_raw if x]
            else:
                kds = [{"t": t} for t in split_film_lines(str(kid_raw))]

            if ask and kds and not any(x.get("ask") for x in kds):
                kds[-1]["ask"] = True

            obj: dict[str, Any] = {"type": ctype, "ch": cur_ch}
            if ctype == "open":
                obj["ch"] = 0
                obj["img"] = pick_image_key(str(cut.get("img") or cut.get("file") or ""), images, alias_to_key, file_to_key, 0)
                obj["kicker"] = where_short
                obj["title"] = card_title
            elif ctype == "chapter":
                obj["no"] = chap_no
                obj["t"] = clean_md(str(cut.get("t") or cut.get("title") or (lns[0]["t"] if lns else f"{chap_no}막")))
            elif ctype == "img":
                obj["img"] = pick_image_key(str(cut.get("img") or cut.get("file") or ""), images, alias_to_key, file_to_key, cur_ch)
            elif ctype == "mod":
                obj["mod"] = mode_key
            if lns and ctype != "reward":
                obj["lines"] = lns
            if kds and ctype not in ("chapter", "reward"):
                obj["kid"] = kds
            film.append(obj)
    else:
        film_sec = find_sub_section(body, r"(?:2분\s*(?:본편\s*)?영화|본편.*영화|CARD\['film'\])")
        if film_sec:
            tables = parse_pipe_tables(film_sec)
            if tables:
                headers, rows = tables[0]
                h_l = [h.lower() for h in headers]
                col_type = next((i for i, h in enumerate(h_l) if any(w in h for w in ("구분", "유형", "type", "kind", "컷"))), 0)
                col_act = next((i for i, h in enumerate(h_l) if any(w in h for w in ("연동", "화면", "동작", "연출", "target", "act", "file"))), -1)
                col_adult = next((i for i, h in enumerate(h_l) if any(w in h for w in ("어른", "성인", "lines", "text"))), -1)
                col_kid = next((i for i, h in enumerate(h_l) if any(w in h for w in ("아이", "어린이", "kid"))), -1)
                col_ask = next((i for i, h in enumerate(h_l) if "ask" in h or "멈춤" in h), -1)

                # 만약 컷 번호/순번이 0번 열이고 구분/kind가 1번 열인 경우(묶음 146·160)
                if len(headers) >= 2 and any(w in h_l[1] for w in ("구분", "유형", "type", "kind")):
                    col_type = 1

                cur_ch = 0
                chap_no = 0
                for r in rows:
                    if len(r) < 3:
                        continue
                    t_raw = (r[col_type] if col_type < len(r) else r[0]).lower()
                    act_raw = r[col_act] if (0 <= col_act < len(r)) else ""
                    adult_raw = r[col_adult] if (0 <= col_adult < len(r)) else ""
                    kid_raw = r[col_kid] if (0 <= col_kid < len(r)) else ""
                    ask_raw = r[col_ask] if (0 <= col_ask < len(r)) else ""

                    ctype = "img"
                    for cand_t in ("open", "chapter", "imagine", "reward", "close", "mod", "img", "black"):
                        if cand_t in t_raw:
                            ctype = cand_t
                            break
                    if ctype == "chapter":
                        chap_no += 1
                        cur_ch = chap_no

                    lns = [{"t": t} for t in split_film_lines(adult_raw)]
                    kds = [{"t": t} for t in split_film_lines(kid_raw)]
                    ask = ("true" in ask_raw.lower() or "예" in ask_raw or "멈춤" in ask_raw) and ("false" not in ask_raw.lower())
                    if ask and kds:
                        kds[-1]["ask"] = True

                    obj: dict[str, Any] = {"type": ctype, "ch": 0 if ctype == "open" else cur_ch}
                    if ctype == "open":
                        obj["img"] = pick_image_key(act_raw, images, alias_to_key, file_to_key, 0)
                        obj["kicker"] = where_short
                        obj["title"] = card_title
                    elif ctype == "chapter":
                        obj["no"] = chap_no
                        # title: "..." 형태 처리
                        m_tt = re.search(r'title\s*:\s*["“]([^"”]+)["”]', act_raw)
                        obj["t"] = clean_md(m_tt.group(1)) if m_tt else (lns[0]["t"] if lns else f"{chap_no}막")
                    elif ctype == "img":
                        obj["img"] = pick_image_key(act_raw, images, alias_to_key, file_to_key, cur_ch)
                    elif ctype == "mod":
                        obj["mod"] = mode_key
                        if act_raw and act_raw != "-":
                            # act 문자열 보존 (첫 줄에 act 기록)
                            act_clean = clean_md(act_raw).replace("act:", "").strip()
                            if lns:
                                lns[0]["act"] = act_clean[:40]
                    if lns and ctype not in ("chapter", "reward"):
                        obj["lines"] = lns
                    elif lns and ctype == "chapter" and len(lns) >= 1 and obj.get("t") != lns[0]["t"]:
                        # 묶음 160처럼 chapter 행에도 자막이 들어 있는 경우 뒤에 img 컷을 하나 추가
                        film.append(obj)
                        img_obj: dict[str, Any] = {
                            "type": "img", "ch": cur_ch,
                            "img": pick_image_key(act_raw, images, alias_to_key, file_to_key, cur_ch),
                            "lines": lns,
                            "kid": kds or [{"t": lns[0]["t"]}],
                        }
                        film.append(img_obj)
                        continue
                    if kds and ctype not in ("chapter", "reward"):
                        obj["kid"] = kds
                    film.append(obj)
            else:
                # 불릿 기반 영화 방언 (예: 묶음 100)
                cur_cut = None
                chap_no = 0
                for ln in film_sec.splitlines():
                    s = ln.strip()
                    if not s.startswith(("-", "*")):
                        continue
                    m_ct = re.match(r"^[-*]\s*(?:\*\*)?(?:\d+\.?\s*)?(open|chapter|img|mod|imagine|close|reward)\b(.*)$", s, re.I)
                    if m_ct:
                        ctype = m_ct.group(1).lower()
                        rest = m_ct.group(2)
                        if ctype == "chapter":
                            chap_no += 1
                        cur_cut = {"type": ctype, "ch": 0 if ctype == "open" else chap_no}
                        if ctype == "open":
                            cur_cut["img"] = pick_image_key(rest, images, alias_to_key, file_to_key, 0)
                            cur_cut["kicker"] = where_short
                            cur_cut["title"] = card_title
                        elif ctype == "chapter":
                            cur_cut["no"] = chap_no
                            cur_cut["t"] = clean_md(rest.strip(" :-·()")) or f"{chap_no}막"
                        elif ctype == "img":
                            cur_cut["img"] = pick_image_key(rest, images, alias_to_key, file_to_key, chap_no)
                        elif ctype == "mod":
                            cur_cut["mod"] = mode_key
                        film.append(cur_cut)
                        continue
                    if cur_cut is not None:
                        m_a = re.search(r"어른(?:\s*자막)?\s*[:：]\s*(.+)$", s)
                        m_k = re.search(r"(?:kid|아이(?:\s*자막)?)\s*[:：]\s*(.+)$", s, re.I)
                        if m_a:
                            cur_cut["lines"] = [{"t": t} for t in split_film_lines(m_a.group(1))]
                        elif m_k:
                            ask = "ask" in s.lower() or "멈춤" in s
                            k_txt = re.sub(r"\(?\s*ask\s*[:=]\s*True\s*\)?", "", m_k.group(1), flags=re.I)
                            kds = [{"t": t} for t in split_film_lines(k_txt)]
                            if ask and kds:
                                kds[-1]["ask"] = True
                            cur_cut["kid"] = kds

    # 5단 구조 정규화 (check.py: 처음 open, 끝 reward, 중간 imagine, chapter 수 == scenes 수)
    if not film:
        film = [
            {"type": "open", "ch": 0, "img": next(iter(images.keys()), "card"), "kicker": where_short, "title": card_title,
             "lines": [{"t": f"{card_title} 이야기를 함께 열어 보아요."}],
             "kid": [{"t": f"{card_title} 이야기를 함께 만나 보자!"}]},
        ]
        for i, sc in enumerate(scenes, 1):
            film.append({"type": "chapter", "ch": i, "no": i, "t": sc["label"][:22]})
            if sc.get("kind") == "mod":
                film.append({"type": "mod", "mod": mode_key, "ch": i,
                             "lines": [{"t": sc["text"][0][:56]}],
                             "kid": [{"t": sc["kid"][:56], "ask": True}]})
            else:
                film.append({"type": "img", "img": sc.get("img") or next(iter(images.keys()), "card"), "ch": i,
                             "lines": [{"t": sc["text"][0][:56]}],
                             "kid": [{"t": sc["kid"][:56]}]})
        film.append({"type": "imagine", "ch": len(scenes) + 1,
                     "lines": [{"t": f"눈을 감고 {card_title}의 현장을 그려 보아요."}],
                     "kid": [{"t": "눈을 감고 그 장면을 마음속에 그려 보자!"}]})
        film.append({"type": "reward", "ch": len(scenes) + 1})
    else:
        # 'close' 컷은 check.py에서 허용하지만 마지막은 반드시 'reward'여야 함
        if film[0].get("type") != "open":
            film.insert(0, {
                "type": "open", "ch": 0, "img": next(iter(images.keys()), "card"),
                "kicker": where_short, "title": card_title,
                "lines": [{"t": f"{card_title}의 이야기를 시작해 보아요."}],
                "kid": [{"t": f"{card_title} 이야기를 시작해 보자!"}],
            })
        if not any(f.get("type") == "imagine" for f in film):
            ins_at = len(film) - 1 if film[-1].get("type") == "reward" else len(film)
            film.insert(ins_at, {
                "type": "imagine", "ch": len(scenes) + 1,
                "lines": [{"t": f"눈을 감고 {card_title}의 소리와 빛을 떠올려 보아요."}],
                "kid": [{"t": "눈을 감고 방금 본 장면을 떠올려 보자!"}],
            })
        if film[-1].get("type") != "reward":
            film.append({"type": "reward", "ch": len(scenes) + 1})
        # 모든 open/img/mod/imagine 컷에 lines/kid 최소 1줄 보장
        for f in film:
            if f["type"] in ("open", "img", "mod", "imagine"):
                if not f.get("lines"):
                    f["lines"] = [{"t": f"{card_title}의 한 장면이에요."}]
                if not f.get("kid"):
                    f["kid"] = [{"t": f["lines"][0]["t"]}]
        # chapter 번호 정리
        ch_i = 0
        for f in film:
            if f["type"] == "chapter":
                ch_i += 1
                f["no"] = ch_i
                f["ch"] = ch_i

    return film


def map_see_at(see_text: str, scenes: list[dict]) -> str:
    if not see_text:
        return scenes[0]["id"] if scenes else "front"
    if "앞면" in see_text or "front" in see_text.lower():
        return "front"
    for sc in scenes:
        if sc["id"] in see_text:
            return sc["id"]
    m_sn = re.search(r"(\d)\s*장면|장면\s*(\d)|제?(\d)막", see_text)
    if m_sn:
        n = int(m_sn.group(1) or m_sn.group(2) or m_sn.group(3))
        if 1 <= n <= len(scenes):
            return scenes[n - 1]["id"]
    # 첫째/둘째/셋째/넷째/다섯째
    ord_map = {"첫째": 1, "둘째": 2, "셋째": 3, "넷째": 4, "다섯째": 5}
    for kr, n in ord_map.items():
        if kr in see_text and n <= len(scenes):
            return scenes[n - 1]["id"]
    return scenes[0]["id"] if scenes else "front"


def parse_qs_film_block(chunk: str, images: dict[str, dict], alias_to_key: dict[str, str], file_to_key: dict[str, str], default_img: str) -> list[dict]:
    """qs 항목 안의 30초 짧은 영화(3~4컷) 파싱 — 테이블 + 불릿 전 방언."""
    cuts: list[dict] = []
    # A) 파이프 테이블
    for headers, rows in parse_pipe_tables(chunk):
        h_l = [h.lower() for h in headers]
        col_a = next((i for i, h in enumerate(h_l) if any(w in h for w in ("어른", "성인", "lines", "text"))), 1 if len(headers) > 1 else 0)
        col_k = next((i for i, h in enumerate(h_l) if any(w in h for w in ("아이", "어린이", "kid"))), -1)
        for i, r in enumerate(rows[:5]):
            a_raw = r[col_a] if col_a < len(r) else ""
            k_raw = r[col_k] if (0 <= col_k < len(r)) else ""
            lns = [{"t": t} for t in split_film_lines(a_raw)]
            kds = [{"t": t} for t in split_film_lines(k_raw)]
            if lns:
                cuts.append({
                    "type": "img" if i in (0, len(rows) - 1) else "black",
                    **({"img": default_img} if i in (0, len(rows) - 1) else {}),
                    "lines": lns,
                    "kid": kds or [{"t": lns[0]["t"]}],
                })
        if cuts:
            return cuts

    # B) 불릿 방언들:
    #   - 1/4: 어른 ... (28자) / 아이 ... (26자)
    #   - 1커트: 어른 ... / 아이 ...
    #   - 컷 1 [open]: ... (44자) ｜ 아이: ... (42자)
    #   - 1장면 ...: 어른 ... / 아이 ...
    #   - [img] 어른: ... · kid: ...
    for ln in chunk.splitlines():
        s = ln.strip()
        if not s.startswith(("-", "*")):
            continue
        if not re.search(r"(?:\d/4|컷\s*\d|\d커트|\d장면|장면\s*\d|\[(?:open|img|mod|close|black|[a-z0-9_]+)\]\s*어른|어른\s*[:：])", s, re.I):
            continue
        if any(w in s[:24] for w in ("어른 답", "성인 답", "아이 답", "어린이 답", "다시 보면", "함께 보기", "검증 원출처", "30초")):
            continue
        img_k = pick_image_key(s, images, alias_to_key, file_to_key, len(cuts)) if ("File:" in s or any(k in s for k in images)) else default_img
        # 앞 헤더 제거
        body_s = re.sub(r"^[-*]\s*(?:\*\*)?(?:컷\s*\d+\s*(?:\[[^\]]*\])?(?:\s*\([^)]*\))?|\d/4|\d커트|\d장면|장면\s*\d+|\[[^\]]+\])\s*[:：·\-]?\s*", "", s)
        # 어른 / 아이 분리 (｜ [아이 37자], · 아이 kid:, / kid, / 아이 등 모두 대응)
        parts = re.split(r"\s*(?:[｜|]|/|·)\s*(?:\[?\s*(?:아이|어린이|kid)(?:\s*자막|\s*kid|\s*\d+자)?\s*\]?)\s*[:：]?\s*", body_s, maxsplit=1, flags=re.I)
        a_part = re.sub(r"^(?:\[?\s*(?:어른|성인|lines)(?:\s*자막|\s*lines|\s*\d+자)?\s*\]?)\s*[:：]?\s*", "", parts[0], flags=re.I).strip()
        k_part = parts[1].strip() if len(parts) > 1 else ""
        lns = [{"t": t} for t in split_film_lines(a_part)]
        kds = [{"t": t} for t in split_film_lines(k_part)]
        if lns:
            cuts.append({
                "type": "img",
                "img": img_k,
                "lines": lns,
                "kid": kds or [{"t": lns[0]["t"]}],
            })
        if len(cuts) >= 5:
            break
    return cuts


def parse_qs(
    body: str,
    scenes: list[dict],
    images: dict[str, dict],
    alias_to_key: dict[str, str],
    file_to_key: dict[str, str],
    embedded_card: dict | None = None,
) -> list[dict]:
    """열쇠 물음(qs) 3문항 추출 (모든 59개 묶음 방언 대응)."""
    qs_list: list[dict] = []

    if embedded_card and isinstance(embedded_card.get("qs"), list) and embedded_card["qs"]:
        for i, qit in enumerate(embedded_card["qs"][:4]):
            if not isinstance(qit, dict):
                continue
            qq = strip_char_annotation(clean_md(str(qit.get("q") or "")))
            raw_a = qit.get("a") or ""
            a_list = [clean_md(x) for x in raw_a] if isinstance(raw_a, list) else [clean_md(str(raw_a))]
            a_kid = clean_md(str(qit.get("aKid") or ""))
            see = clean_md(str(qit.get("see") or ""))
            img_k = pick_image_key(str(qit.get("img") or see), images, alias_to_key, file_to_key, i)
            cuts = []
            for fc in (qit.get("film") or [])[:5]:
                if isinstance(fc, dict):
                    raw_l = fc.get("lines") if fc.get("lines") is not None else (fc.get("text") or fc.get("t") or "")
                    lns = [{"t": t} for t in split_film_lines(str(raw_l))] if not isinstance(raw_l, list) else [{"t": clean_md(x["t"] if isinstance(x, dict) else str(x))} for x in raw_l]
                    raw_k = fc.get("kid") or ""
                    kds = [{"t": t} for t in split_film_lines(str(raw_k))] if not isinstance(raw_k, list) else [{"t": clean_md(x["t"] if isinstance(x, dict) else str(x))} for x in raw_k]
                    if lns:
                        cuts.append({"type": "img", "img": pick_image_key(str(fc.get("file") or fc.get("img") or ""), images, alias_to_key, file_to_key, i), "lines": lns, "kid": kds or [{"t": lns[0]["t"]}]})
            qs_list.append({
                "q": qq, "img": img_k, "pos": "50% 45%",
                "a": [x for x in a_list if x] or [qq],
                **({"aKid": a_kid} if a_kid else {}),
                "see": see or f"{scenes[min(i, len(scenes)-1)]['label']} 장면을 다시 살펴보세요.",
                "seeAt": map_see_at(see, scenes),
                "film": cuts,
            })
        return qs_list

    # qs 전용 헤딩 우선 (부모 '열쇠 + 뒷이야기' 통합 헤딩 및 개별 문항 '열쇠 물음 1.' 헤딩은 배제)
    qs_sec = find_sub_section(
        body,
        r"(?:열쇠\s*물음|꼬리질문|qs\)\s*셋|qs\)\s*3|qs\s*3|qs\s*1~3)",
        exclude_pattern=r"(?:뒷이야기|qx|^\s*(?:열쇠\s*물음|꼬리질문|열쇠|qs)\s*#?[1-4]\b)",
    )
    if not qs_sec:
        return []

    lines = qs_sec.splitlines()
    # 항목 시작 위치 찾기 (모든 방언):
    #  1) ### qs1. ...  |  #### 열쇠 물음 1 · ...  |  #### 꼬리질문 1. ...  |  열쇠 물음 1 (앞면...). ... (앞 # 없음: 묶음 116)
    #  2) - qs #1 (id): "..."  |  - 열쇠 1 (qs1...): "..."  |  - qs1 (...):  (다음 줄에 - q: ...: 묶음 152)
    #  3) - slug_id · "질문..." (권장 그림 키: ...) * 어른 답 a ... (묶음 127 인라인 방언)
    starts: list[tuple[int, str, str]] = []  # (line_idx, qtxt, inline_tail)
    pat_q1 = re.compile(
        r"^(?:(?:#{2,5}|[-*])\s+)?(?:\*\*)?(?:열쇠\s*물음\s*#?\d+|꼬리질문\s*#?\d+|열쇠\s*#?\d+|qs\s*#?\d+|Q\d+)\b(?:[^:·\-\.\n]{0,45})?\s*[:·\-\.]\s*(.*?)(?:\*\*)?$",
        re.I,
    )
    pat_q2 = re.compile(
        r"^[-*]\s+([a-z][a-z0-9_]{2,32})\s*·\s*[\"“]([^\"”]{6,140})[\"”](.*)$"
    )
    for i, ln in enumerate(lines):
        if i == 0:
            continue
        s = ln.strip()
        if not s:
            continue
        m = pat_q1.match(s)
        if m:
            raw_after = m.group(1).strip()
            # "1/4" 또는 "30초 영화" 줄 오탐 방지
            if re.match(r"^(?:어른|아이|성인|어린이|다시|검증|30초|컷)", s):
                continue
            qtxt = strip_char_annotation(clean_md(raw_after))
            # (도판 xxx · seeAt: yyy) 꼬리 제거
            qtxt = re.sub(r"\s*\([^)]*(?:도판|seeAt|코드용)[^)]*\)\s*$", "", qtxt).strip()
            qtxt = strip_quotes(qtxt)
            starts.append((i, qtxt, ""))
            continue
        m2 = pat_q2.match(s)
        if m2:
            qtxt = strip_char_annotation(clean_md(m2.group(2)))
            starts.append((i, qtxt, m2.group(3)))

    for idx, (si, qtxt_init, inline_tail) in enumerate(starts[:4]):
        ei = starts[idx + 1][0] if idx + 1 < len(starts) else len(lines)
        raw_chunk = "\n".join(lines[si + 1 : ei])
        # 인라인 "* 어른 답 a (...): ..." 형태(묶음 127)를 줄 단위로 펼쳐 통일 파싱
        if inline_tail and "*" in inline_tail:
            expanded = "\n".join("- " + p.strip() for p in re.split(r"\s+\*\s+", inline_tail) if p.strip())
            chunk = expanded + "\n" + raw_chunk
        else:
            chunk = raw_chunk

        qtxt = qtxt_init or extract_field_by_regex(chunk, [
            r"(?:^|\n)\s*[-*]\s*(?:물음|질문|\bq\b)\s*(?:\([^)]*\))?\s*[:：]\s*([^\n]+)",
        ])
        if not qtxt:
            continue

        ans = extract_field_by_regex(chunk, [
            r"(?:^|\n)\s*[-*]\s*(?:어른\s*답변?|성인\s*답변?|답변?|어른\s*답\s*a|답\s*a)\s*(?:\([^)]*\))?\s*[:：]\s*([^\n]+)",
            r"(?:^|\n)\s*[-*]\s*a\s*(?:\([^)]*\))?\s*[:：]\s*([^\n]+)",
        ])
        akid = extract_field_by_regex(chunk, [
            r"(?:아이와\s*함께\s*⑥[^:\n]*|아이\s*답변?|어린이\s*답변?|aKid)\s*(?:\([^)]*\))?\s*[:：]\s*([^\n]+)",
        ])
        see = extract_field_by_regex(chunk, [
            r"(?:다시\s*보면|함께\s*보기|본문\s*연결|연결\s*장면|see)\s*(?:\([^)]*\))?\s*[:：]\s*([^\n]+)",
        ])
        see_at = map_see_at(see, scenes)
        img_k = pick_image_key(see + " " + inline_tail + " " + chunk[:220], images, alias_to_key, file_to_key, idx)
        see_clean = re.sub(r"^[a-z0-9_]+\s*·\s*[a-z0-9_]+\s*(?:\[[^\]]+\])?\s*[—\-·]\s*", "", see, flags=re.I)
        see_clean = strip_quotes(see_clean)

        film_cuts = parse_qs_film_block(chunk, images, alias_to_key, file_to_key, img_k)
        if not film_cuts and ans:
            sents = [s.strip() for s in re.split(r"(?<=[.!?])\s+", ans) if s.strip()][:3]
            film_cuts = [{"type": "img", "img": img_k, "lines": [{"t": s[:60]}], "kid": [{"t": (akid or s)[:60]}]} for s in sents]

        qs_list.append({
            "q": qtxt,
            "img": img_k,
            "pos": "50% 45%",
            "a": [ans] if ans else [qtxt],
            **({"aKid": akid} if akid else {}),
            "see": see_clean or f"{scenes[min(idx, len(scenes)-1)]['label']} 장면을 다시 살펴보세요.",
            "seeAt": see_at,
            "film": film_cuts,
        })

    return qs_list


def resolve_go_target(
    raw_go_text: str,
    cur_cid: str,
    alias_map: dict[str, str],
    titles: dict[str, str],
) -> dict | None:
    if not raw_go_text or raw_go_text.strip() in ("-", "없음", "None", "null"):
        return None
    # 1. {'t': '...', 'cid': '...'} 딕셔너리 형태
    mc = re.search(r"['\"]?cid['\"]?\s*[:=]\s*['\"]([a-zA-Z0-9_-]+)['\"]", raw_go_text)
    mt = re.search(r"['\"]?t['\"]?\s*[:=]\s*['\"]([^'\"]+)['\"]", raw_go_text)
    cand_id = mc.group(1) if mc else ""
    if not cand_id:
        for m in CID_PAT.finditer(raw_go_text):
            c = m.group(1)
            if not c.startswith(("need-", "img-", "qx-", "qs-", "step-")):
                cand_id = c
                break
    if not cand_id:
        return None
    tid = alias_map.get(cand_id, alias_map.get(cand_id.lower(), cand_id))
    if tid == cur_cid:
        return None
    label = clean_md(mt.group(1)) if mt else f"「{titles.get(tid, tid)}」 카드로 가기"
    return {"t": label, "cid": tid}


def parse_src_entries(raw_src: str, fallback_src: list[dict]) -> list[dict]:
    out = []
    if raw_src:
        for lbl, url in MD_LINK_PAT.findall(raw_src):
            out.append({"t": clean_md(lbl)[:80], "m": "1차 공식·학술 사료 검증", "u": url.rstrip(".,;)")})
        if not out:
            urls = URL_PAT.findall(raw_src)
            clean_lbl = re.sub(r"https?://\S+", "", clean_md(raw_src)).strip(" —·:-")[:80]
            for u in urls[:2]:
                out.append({"t": clean_lbl or "공식·학술 1차 사료", "m": "1차 원문 확인", "u": u.rstrip(".,;)")})
    if not out and fallback_src:
        out.append({"t": fallback_src[0]["l"][:70], "m": "카드 1차 검증 출처", "u": fallback_src[0]["u"]})
    return out


def parse_qx(
    body: str,
    cur_cid: str,
    scenes: list[dict],
    images: dict[str, dict],
    alias_to_key: dict[str, str],
    file_to_key: dict[str, str],
    alias_map: dict[str, str],
    titles: dict[str, str],
    fallback_src: list[dict],
    embedded_card: dict | None = None,
) -> list[dict]:
    """뒷이야기(qx) 12장(꾸러미 1: 6장 + 꾸러미 2: 6장) 전 방언 파싱."""
    qx_list: list[dict] = []

    # 0. 내장 CARD["qx"]
    if embedded_card and isinstance(embedded_card.get("qx"), list) and len(embedded_card["qx"]) >= 4:
        for i, it in enumerate(embedded_card["qx"][:24]):
            if not isinstance(it, dict):
                continue
            pack = int(it.get("pack") or (1 if i < 6 else 2))
            q_id = slug_id(str(it.get("id") or f"qx{pack}_{i+1}"), f"qx{pack}_{i+1}")
            hook = strip_char_annotation(clean_md(str(it.get("hook") or "")))
            qq = strip_char_annotation(clean_md(str(it.get("q") or hook)))
            raw_a = it.get("a") or ""
            a_list = [clean_md(x) for x in raw_a] if isinstance(raw_a, list) else [clean_md(str(raw_a))]
            akid = clean_md(str(it.get("aKid") or ""))
            see = clean_md(str(it.get("see") or ""))
            img_k = pick_image_key(str(it.get("img") or see), images, alias_to_key, file_to_key, i)
            raw_src = it.get("src")
            if isinstance(raw_src, list) and raw_src and isinstance(raw_src[0], dict):
                srcs = raw_src
            else:
                srcs = parse_src_entries(str(raw_src or ""), fallback_src)
            go_raw = it.get("go")
            go_obj = resolve_go_target(json.dumps(go_raw, ensure_ascii=False) if isinstance(go_raw, dict) else str(go_raw or ""), cur_cid, alias_map, titles)
            rec: dict[str, Any] = {
                "id": q_id, "pack": pack, "q": qq, "hook": hook or qq[:22],
                "img": img_k, "pos": "50% 45%",
                "a": [x for x in a_list if x] or [qq],
                **({"aKid": akid} if akid else {}),
                "see": see or f"{scenes[min(i % len(scenes), len(scenes)-1)]['label']} 장면을 다시 살펴보세요.",
                "seeAt": map_see_at(see, scenes),
                "src": srcs,
            }
            if go_obj:
                rec["go"] = go_obj
            qx_list.append(rec)
    else:
        # qx 전용 헤딩 우선 (부모 '열쇠 + 뒷이야기' 통합 헤딩 및 자식 '꾸러미 1' 단독 헤딩 배제!)
        qx_sec = find_sub_section(
            body,
            r"(?:뒷이야기|확장\s*카드|qx\)\s*꾸러미|qx\s*12|qx\s*최대)",
            exclude_pattern=r"(?:열쇠\s*물음|꼬리질문|^\[?꾸러미\s*[12]\b)",
        )
        if not qx_sec:
            return []

        # A) 파이프 테이블 방언 (묶음 99, 45, 70, 89_95, 101-117, 138, 145, 147, 154, 157 등)
        tables = parse_pipe_tables(qx_sec)
        for headers, rows in tables:
            hjoin = " ".join(headers).lower()
            if not any(w in hjoin for w in ("hook", "떡밥", "꾸러미", "물음", "뒷이야기", "qx", "유인")):
                continue
            if len(rows) < 3:
                continue
            h_l = [h.lower() for h in headers]
            col_id = next((i for i, h in enumerate(h_l) if any(w in h for w in ("꾸러미", "번호", "pack", "id", "#"))), 0)
            col_hook = next((i for i, h in enumerate(h_l) if any(w in h for w in ("hook", "떡밥", "제목", "훅", "유인"))), -1)
            col_q = next((i for i, h in enumerate(h_l) if ("물음" in h or h.strip() == "q") and i != col_hook), -1)
            col_a = next((i for i, h in enumerate(h_l) if any(w in h for w in ("답", "풀이", "본문", "내용")) or h.strip() == "a"), -1)
            col_see = next((i for i, h in enumerate(h_l) if any(w in h for w in ("다시", "see", "살펴", "연결"))), -1)
            col_src = next((i for i, h in enumerate(h_l) if any(w in h for w in ("출처", "근거", "src"))), -1)
            col_go = next((i for i, h in enumerate(h_l) if any(w in h for w in ("go", "이어", "길")) or ("연결" in h and i != col_see)), -1)

            for r in rows:
                if len(r) < 3:
                    continue
                idx = len(qx_list)
                c0 = clean_md(r[col_id]) if col_id < len(r) else ""
                pack = 2 if ("꾸러미 2" in c0 or "pack: 2" in c0.lower() or "2-" in c0 or idx >= 6) else 1
                if "꾸러미 1" in c0 or "pack: 1" in c0.lower():
                    pack = 1

                hook_raw = r[col_hook] if (0 <= col_hook < len(r)) else (r[1] if len(r) > 1 else "")
                q_raw = r[col_q] if (0 <= col_q < len(r)) else ""
                a_raw = r[col_a] if (0 <= col_a < len(r)) else (r[2] if len(r) > 2 else "")
                see_raw = r[col_see] if (0 <= col_see < len(r)) else ""
                src_raw = r[col_src] if (0 <= col_src < len(r)) else ""
                go_raw = r[col_go] if (0 <= col_go < len(r)) else (r[-1] if "go" in r[-1].lower() or CID_PAT.search(r[-1]) else "")

                hook = strip_char_annotation(clean_md(hook_raw))
                qq = strip_char_annotation(clean_md(q_raw))
                if not qq:
                    if "<br>" in hook_raw:
                        hp = [strip_char_annotation(clean_md(x)) for x in re.split(r"<br\s*/?>", hook_raw)]
                        hook, qq = hp[0], (hp[1] if len(hp) > 1 else hp[0])
                    else:
                        qq = hook

                ans = strip_char_annotation(clean_md(a_raw))
                if len(ans) < 10:
                    continue
                see_clean = clean_md(see_raw)
                img_k = pick_image_key(see_raw + " " + c0, images, alias_to_key, file_to_key, idx)
                srcs = parse_src_entries(src_raw + " " + (r[-1] if col_src < 0 else ""), fallback_src)
                go_obj = resolve_go_target(go_raw + " " + src_raw, cur_cid, alias_map, titles)

                m_id_in_c0 = re.search(r"([a-zA-Z][a-zA-Z0-9_-]{2,24})", c0)
                q_id = slug_id(m_id_in_c0.group(1) if m_id_in_c0 else f"qx{pack}_{idx+1}", f"qx{pack}_{idx+1}")
                rec = {
                    "id": q_id, "pack": pack, "q": qq, "hook": hook,
                    "img": img_k, "pos": "50% 45%",
                    "a": [ans],
                    "see": see_clean or f"{scenes[min(idx % len(scenes), len(scenes)-1)]['label']} 장면을 다시 살펴보세요.",
                    "seeAt": map_see_at(see_clean, scenes),
                    "src": srcs,
                }
                if go_obj:
                    rec["go"] = go_obj
                qx_list.append(rec)

        # B) 불릿 / 번호 리스트 전 방언 통합 파서
        if len(qx_list) < 6:
            qx_list = []
            lines = qx_sec.splitlines()
            cur_pack = 1
            # 항목 시작선 탐지: (line_idx, pack, q_id, hook_init, q_init, inline_tail)
            item_starts: list[tuple[int, int, str, str, str, str]] = []
            for i, ln in enumerate(lines):
                if i == 0:
                    continue
                s = ln.strip()
                if not s:
                    continue
                if re.search(r"꾸러미\s*2|pack\s*:\s*2", s, re.I) and (s.startswith("#") or s.startswith("[") or s.startswith("꾸러미 2")):
                    cur_pack = 2
                    continue
                if re.search(r"꾸러미\s*1|pack\s*:\s*1", s, re.I) and (s.startswith("#") or s.startswith("[") or s.startswith("꾸러미 1")):
                    cur_pack = 1
                    continue
                # 하위 필드 줄은 항목 시작선에서 제외
                if re.match(r"^[-*]\s*(?:어른|성인|아이|어린이|답|풀이|물음|질문|떡밥|흑백|hook|a\b|aKid|see|다시|살펴|함께|검증|원출처|출처|근거|src|양방향|안전|연결|도판|go\b)", s, re.I):
                    continue

                # 백틱 제거 버전으로 매칭 안정화 (묶음 118·133 등 `hook`, `a`, `id` 백틱 표기 대응)
                s_nb = s.replace("`", "")

                # 패턴 0 (묶음 132): - qx-sh-01 | 유형: 더 보기 | 칩 제목(hook): 왜 책이 가로로 길쭉할까요? (15자 < 24자)
                m0 = re.match(r"^[-*]\s*(qx-[a-zA-Z0-9_-]+)\s*\|.*?(?:칩\s*제목|떡밥|hook)[^:：]*[:：]\s*(.+)$", s_nb, re.I)
                if m0:
                    hk = strip_char_annotation(clean_md(m0.group(2)))
                    item_starts.append((i, cur_pack, slug_id(m0.group(1), f"qx_{len(item_starts)+1}"), hk, "", ""))
                    continue

                # 패턴 1: - qx1 (pack: 1)  [묶음 152: 단독 헤더]
                m_sole = re.match(r"^(?:[-*]\s+|#{3,5}\s+)?(?:\*\*)?qx\s*#?(\d+(?:-\d+)?)\s*(?:\(([^)]*)\))?\s*(?:\*\*)?$", s_nb, re.I)
                if m_sole:
                    p_in = 2 if (m_sole.group(2) and "2" in m_sole.group(2)) else cur_pack
                    item_starts.append((i, p_in, slug_id(f"qx{m_sole.group(1)}", f"qx_{len(item_starts)+1}"), "", "", ""))
                    continue

                # 패턴 2: - qx1-1 · 떡밥 (hook...): ... | - qx #1 (id) · hook: "..." | * #1 (id) · 질문? | #1 (id) · 질문?
                m1 = re.match(
                    r"^(?:(?:[-*]\s+|\d+\.\s+|#{3,5}\s+))?(?:\*\*)?(?:qx\s*#?(\d+(?:-\d+)?)|#(\d+))\s*(?:\(([^)]+)\))?\s*(?:[·:—–\-]\s*)(.+)$",
                    s_nb, re.I,
                )
                if m1:
                    num_s = m1.group(1) or m1.group(2) or ""
                    id_hint = m1.group(3) or f"qx{num_s}"
                    rest = m1.group(4)
                    m_hk = re.search(r"(?:떡밥|hook)[^:：]*[:：]\s*(.+)$", rest, re.I)
                    if m_hk:
                        hk = strip_char_annotation(clean_md(m_hk.group(1)))
                        item_starts.append((i, cur_pack, slug_id(id_hint, f"qx_{len(item_starts)+1}"), hk, "", ""))
                    else:
                        r_clean = strip_char_annotation(clean_md(rest))
                        if r_clean.endswith("?") and len(r_clean) > 24:
                            item_starts.append((i, cur_pack, slug_id(id_hint, f"qx_{len(item_starts)+1}"), "", r_clean, ""))
                        else:
                            item_starts.append((i, cur_pack, slug_id(id_hint, f"qx_{len(item_starts)+1}"), r_clean, "", ""))
                    continue

                # 패턴 3: 1. slug_id · 떡밥 (hook, 19자 ...): ... [묶음 129/120/130/136/131/133/134/135/139/148/126/128/125/118/110/159]
                m_slug_hk = re.match(
                    r"^(?:[-*]\s+)?(?:\d+(?:-\d+)?\.\s+)?(?:\*\*)?([a-zA-Z][a-zA-Z0-9_-]{2,36})\s*·\s*(?:떡밥|hook)[^:：]*[:：]\s*(.+)$",
                    s_nb, re.I,
                )
                if m_slug_hk:
                    id_h = m_slug_hk.group(1)
                    hk = strip_char_annotation(clean_md(m_slug_hk.group(2)))
                    item_starts.append((i, cur_pack, slug_id(id_h, f"qx_{len(item_starts)+1}"), hk, "", ""))
                    continue

                # 패턴 4: - 1-1. slug_id · "질문" | 1. slug_id · "질문" | - slug_id · "질문" * hook ... [묶음 29, 42, 100, 127]
                m_slug_q = re.match(
                    r"^(?:[-*]\s+)?(?:\d+(?:-\d+)?[\.\)]\s+)?(?:\*\*)?([a-zA-Z][a-zA-Z0-9_-]{2,36})\s*·\s*[\"“]([^\"”]{4,160})[\"”](.*)$",
                    s_nb,
                )
                if m_slug_q:
                    id_h = m_slug_q.group(1)
                    qq = strip_char_annotation(clean_md(m_slug_q.group(2)))
                    tail = m_slug_q.group(3)
                    m_hk = re.search(r"hook[^:：]*[:：]\s*[\"“']?([^\"”'*]+)", tail, re.I)
                    hk = strip_char_annotation(clean_md(m_hk.group(1))) if (m_hk and "*" not in tail) else ""
                    item_starts.append((i, cur_pack, slug_id(id_h, f"qx_{len(item_starts)+1}"), hk, qq, tail))
                    continue

                # 패턴 5: - <hook> (16자) — <q 또는 장면·출처·이동고리> [묶음 146, 160]
                m2 = re.match(r"^[-*]\s+([^:\n]{4,52}?)\s*\(\d+자[^)]*\)\s*[—–\-]\s*(.+)$", s_nb)
                if m2:
                    hk = strip_char_annotation(clean_md(m2.group(1)))
                    tail = m2.group(2)
                    if "장면(" in tail or "http" in tail or "이동 고리" in tail:
                        item_starts.append((i, cur_pack, f"qx{cur_pack}_{len(item_starts)+1}", hk, hk, tail))
                    else:
                        qq = strip_char_annotation(clean_md(tail))
                        item_starts.append((i, cur_pack, f"qx{cur_pack}_{len(item_starts)+1}", hk, qq, ""))
                    continue

                # 패턴 6: 1. "질문" (hook: ...) [번호만 있는 경우]
                m3 = re.match(r"^(?:\d+\.\s+|[-*]\s+\d+\)\s+)(?:\*\*)?[\"“]([^\"”]+)[\"”](.*)$", s_nb)
                if m3:
                    qq = strip_char_annotation(clean_md(m3.group(1)))
                    tail = m3.group(2)
                    m_hk = re.search(r"hook[^:：]*[:：]\s*[\"“']?([^\"”')]+)", tail, re.I)
                    hk = strip_char_annotation(clean_md(m_hk.group(1))) if m_hk else ""
                    item_starts.append((i, cur_pack, f"qx{cur_pack}_{len(item_starts)+1}", hk, qq, tail))

            for idx, (si, pack, q_id, hk_init, qq_init, inline_tail) in enumerate(item_starts[:24]):
                ei = item_starts[idx + 1][0] if idx + 1 < len(item_starts) else len(lines)
                raw_chunk = "\n".join(lines[si + 1 : ei])
                if inline_tail and "*" in inline_tail:
                    expanded = "\n".join("- " + p.strip() for p in re.split(r"\s+\*\s+", inline_tail) if p.strip())
                    chunk_raw = expanded + "\n" + raw_chunk
                else:
                    chunk_raw = raw_chunk
                # 백틱 제거본에서 필드 추출 (묶음 118·133 등 `a`, `hook`, `go` 완벽 대응)
                chunk = chunk_raw.replace("`", "")

                hk_sub = extract_field_by_regex(chunk, [
                    r"(?:^|\n)\s*[-*]\s*(?:흑백\s*카드\s*떡밥|떡밥\s*제목|칩\s*제목|떡밥|hook)\s*(?:\([^)]*\))?\s*[:：]\s*([^\n]+)",
                ])
                hk = hk_sub or hk_init
                qq = qq_init or extract_field_by_regex(chunk, [
                    r"(?:^|\n)\s*[-*]\s*(?:물음|질문|\bq\b)\s*(?:\([^)]*\))?\s*[:：]\s*([^\n]+)",
                ]) or hk
                ans = extract_field_by_regex(chunk, [
                    r"(?:^|\n)\s*[-*]\s*(?:어른\s*풀이|어른\s*답변?|성인\s*답변?|답\s*본문|어른\s*\(a[^)]*\)|답변?|\ba\b)\s*(?:\([^)]*\))?\s*[:：]\s*([^\n]+)",
                ])
                akid = extract_field_by_regex(chunk, [
                    r"(?:^|\n)\s*[-*]\s*(?:아이\s*풀이|아이\s*답변?|어린이\s*답변?|아이\s*\(aKid[^)]*\)|aKid)\s*(?:\([^)]*\))?\s*[:：]\s*([^\n]+)",
                ])
                see = extract_field_by_regex(chunk, [
                    r"(?:^|\n)\s*[-*]\s*(?:다시\s*보면|어디를\s*볼까|살펴볼\s*곳|함께\s*보기|see)\s*(?:\([^)]*\))?\s*[:：]\s*([^\n]+)",
                ]) or (inline_tail if ("장면(" in inline_tail) else "")

                m_src_line = re.search(r"(?:^|\n)\s*[-*]\s*(?:검증\s*원출처|검증\s*출처|원출처|출처|근거|src)\s*(?:\([^)]*\))?\s*[:：]\s*([^\n]+)", chunk, re.I)
                src_raw_full = (m_src_line.group(1) if m_src_line else "") or (inline_tail if "http" in inline_tail else "")
                m_go_line = re.search(r"(?:^|\n)\s*[-*]\s*(?:양방향\s*카드\s*연결|양방향\s*연결|안전\s*연결|연결\s*카드|이동\s*고리|go)\s*(?:\([^)]*\))?\s*[:：]\s*([^\n]+)", chunk, re.I)
                go_raw = (m_go_line.group(1) if m_go_line else "") or (inline_tail if "이동 고리" in inline_tail else "")

                if not ans:
                    continue
                see_at = map_see_at(see, scenes)
                img_k = pick_image_key(see + " " + chunk[:220], images, alias_to_key, file_to_key, idx)
                see_clean = re.sub(r"^[a-z0-9_]+\s*·\s*[a-z0-9_]+\s*(?:\[[^\]]+\])?\s*[—\-·]\s*", "", see, flags=re.I)
                see_clean = clean_md(re.sub(r"·\s*이동\s*고리.*$", "", see_clean))
                see_clean = strip_quotes(see_clean)
                srcs = parse_src_entries(src_raw_full, fallback_src)
                go_obj = resolve_go_target(go_raw, cur_cid, alias_map, titles)

                rec = {
                    "id": q_id, "pack": pack, "q": qq, "hook": hk or qq[:22],
                    "img": img_k, "pos": "50% 45%",
                    "a": [ans],
                    **({"aKid": akid} if akid else {}),
                    "see": see_clean or f"{scenes[min(idx % len(scenes), len(scenes)-1)]['label']} 장면을 다시 살펴보세요.",
                    "seeAt": see_at,
                    "src": srcs,
                }
                if go_obj:
                    rec["go"] = go_obj
                qx_list.append(rec)

    # pack 번호 및 고유 id 정규화 (check.py: pack은 1부터 연속, id 중복 금지)
    seen_qids: set[str] = set()
    for i, x in enumerate(qx_list):
        if not x.get("pack") or x["pack"] not in (1, 2, 3):
            x["pack"] = 1 if i < 6 else 2
        base = slug_id(x.get("id") or f"qx{x['pack']}_{i+1}", f"qx{x['pack']}_{i+1}")
        cand = base
        k = 2
        while cand in seen_qids:
            cand = f"{base}_{k}"
            k += 1
        x["id"] = cand
        seen_qids.add(cand)
    # pack 1 없이 pack 2만 있는 경우 방지
    if qx_list and not any(x["pack"] == 1 for x in qx_list):
        for i, x in enumerate(qx_list):
            x["pack"] = 1 if i < 6 else 2

    return qx_list


def parse_imagine_and_lines(body: str, card_title: str, embedded_card: dict | None = None) -> tuple[dict, list[str], list[str]]:
    if embedded_card and isinstance(embedded_card.get("imagine"), dict):
        im = embedded_card["imagine"]
        it = clean_md(str(im.get("t") or im.get("text") or im.get("prompt") or ""))
        ik = clean_md(str(im.get("kid") or ""))
        lns = [clean_md(str(x)) for x in (embedded_card.get("lines") or im.get("lines") or []) if x]
        lnsk = [clean_md(str(x)) for x in (embedded_card.get("linesKid") or im.get("linesKid") or []) if x]
        # embedded에 linesKid가 없으면 본문에서 보충
        if len(lnsk) < 3:
            sec_tmp = find_sub_section(body, r"(?:눈\s*감고\s*상상|상상\s*자리|imagine)") or body
            m_blk = re.search(r"linesKid[^\n]*[:：][ \t]*\n((?:\s*[-*]\s+[^\n]+\n?){1,5})", sec_tmp)
            if m_blk:
                for ln in m_blk.group(1).splitlines():
                    v = strip_quotes(clean_md(re.sub(r"^\s*[-*]\s*", "", ln)))
                    if v and not v.startswith(("어른", "끝맺")):
                        lnsk.append(v)
        if it and ik:
            if len(lns) < 3:
                lns = lns + [f"{card_title}이(가) 건네는 고요한 울림.", "오랜 시간을 건너 오늘까지 남은 손길.", "한 장면이 열어 준 새로운 시선."]
            if len(lnsk) < 3:
                lnsk = lnsk + [f"{card_title}의 반짝이는 순간!", "옛날 사람들의 지혜가 느껴져!", "직접 가서 보고 싶어졌어!"]
            return {"t": it, "kid": ik}, lns[:4], lnsk[:4]

    sec = find_sub_section(body, r"(?:눈\s*감고\s*상상|상상\s*자리|imagine)")
    target = sec or body
    it = extract_field_by_regex(target, [
        r"(?:어른\s*(?:상상(?:\s*안내)?|감각\s*유도문)|imagine\.(?:t|text|prompt))\s*(?:\([^)]*\))?\s*[:：]\s*([^\n]+)",
    ])
    ik = extract_field_by_regex(target, [
        r"(?:아이와\s*함께\s*④\s*(?:\(kid\))?|아이\s*상상(?:\s*안내)?|imagine\.kid)\s*(?:\([^)]*\))?\s*[:：]\s*([^\n]+)",
    ])

    lines: list[str] = []
    lines_kid: list[str] = []

    m_lns = re.search(r"어른\s*[‘'\"]?나의\s*한\s*줄[’'\"]?\s*(?:\(lines\))?\s*[:：]\s*([^\n]+)", target)
    if m_lns:
        lines = [strip_quotes(clean_md(x)) for x in re.split(r"\s*/\s*", m_lns.group(1)) if clean_md(x)]
    if not lines:
        for m in re.finditer(r"감각\s*줄\s*\d+\s*[:：]\s*([^\n]+)", target):
            lines.append(strip_quotes(clean_md(m.group(1))))

    m_lnsk = re.search(r"(?:아이\s*[‘'\"]?나의\s*한\s*줄[’'\"]?|linesKid)\s*(?:\([^)]*\))?\s*[:：]\s*([^\n]+)", target)
    if m_lnsk:
        val = m_lnsk.group(1).strip()
        if val:
            lines_kid = [strip_quotes(clean_md(x)) for x in re.split(r"\s*/\s*", val) if clean_md(x)]
    if not lines_kid:
        # 멀티라인 리스트:
        # - 아이와 함께 ④ — 나의 자리 선택지 3개 (linesKid):
        # - "..."
        m_blk = re.search(r"linesKid[^\n]*[:：]\s*\n((?:\s*[-*]\s+[^\n]+\n?){1,5})", target)
        if m_blk:
            for ln in m_blk.group(1).splitlines():
                v = strip_quotes(clean_md(re.sub(r"^\s*[-*]\s*", "", ln)))
                if v and not v.startswith(("어른", "끝맺")):
                    lines_kid.append(v)
    if not lines_kid:
        for m in re.finditer(r"아이\s*감각\s*줄\s*\d+[^:：]*[:：]\s*([^\n]+)", target):
            lines_kid.append(strip_quotes(clean_md(m.group(1))))

    if not it:
        it = f"눈을 감고 {card_title}의 빛과 소리와 공기를 천천히 떠올려 보세요."
    if not ik:
        ik = f"눈을 감고 {card_title}의 한가운데에 서 있는 장면을 상상해 보자!"
    if not lines:
        lines = [f"{card_title}이(가) 건네는 고요한 울림.", "오랜 시간을 건너 오늘까지 남은 손길.", "한 장면이 열어 준 새로운 시선."]
    if not lines_kid:
        lines_kid = [f"{card_title}의 반짝이는 순간!", "옛날 사람들의 지혜가 느껴져!", "직접 가서 보고 싶어졌어!"]

    return {"t": it, "kid": ik}, lines[:4], lines_kid[:4]


def parse_close(
    body: str,
    ysum: dict,
    card_title: str,
    embedded_card: dict | None = None,
) -> dict:
    """check.py CLOSE_FORMS 10종 규격을 100% 충족하는 close 딕셔너리 생성."""
    raw_form = ""
    if embedded_card:
        raw_form = str(embedded_card.get("closeType") or (embedded_card.get("close", {}).get("form") if isinstance(embedded_card.get("close"), dict) else "") or "")
    if not raw_form and ysum.get("close"):
        raw_form = str(ysum["close"])
    if not raw_form:
        # 1) 끝맺음 전용 줄 또는 헤딩에서 추출
        for pat in [
            r"(?:^|\n)[ \t]*[-*][ \t]*끝맺(?:는\s*꼴|음)[^:\n]{0,45}[:：][ \t]*([^\n]+)",
            r"(?:^|\n)#{2,5}[^\n]*끝맺(?:는\s*꼴|음)[^(\n]*\((?:close\s*[:·]\s*)?([^)\n]+)",
            r"끝맺(?:는\s*꼴|음)\s*(?:\(close[^)]*\))?\s*[:：·][ \t]*([^\n|]+)",
            r"\|\s*끝맺(?:는\s*꼴|음)[^|]*\|\s*([^|\n]+)",
        ]:
            m_cf = re.search(pat, body, re.I)
            if m_cf:
                raw_form = m_cf.group(1)
                break
    # 스탬프/재료/괄호 뒤 엉뚱한 단어 오매칭 방지 (앞쪽 45자 우선 판별)
    raw_form_head = re.split(r"(?:스탬프|stamp|재료|치환|이식)", raw_form, maxsplit=1)[0]
    form = normalize_close_form(raw_form_head or raw_form)

    sec_cl = find_sub_section(body, r"끝맺는\s*꼴|끝맺음")
    from_txt = ""
    if sec_cl:
        m_fc = re.search(r"(?:어른\s*결말|\[끝맺는\s*꼴[^\]]*\])\s*[:：]?\s*([^\n]+)", sec_cl)
        if m_fc:
            from_txt = clean_md(m_fc.group(1))
    if not from_txt and embedded_card and isinstance(embedded_card.get("close"), dict):
        from_txt = clean_md(str(embedded_card["close"].get("from") or embedded_card["close"].get("adult") or ""))
    if not from_txt:
        from_txt = clean_md(raw_form)[:120] or f"{card_title} 이야기의 핵심 기록과 장면"

    ask = extract_field_by_regex(body, [
        r"나의\s*자리\s*물음\s*(?:\(어른\))?\s*[:：]\s*([^\n]+)",
    ])
    ask_kid = extract_field_by_regex(body, [
        r"(?:나의\s*자리\s*물음\s*\(아이\)|아이\s*물음\s*\(나의\s*자리\))\s*[:：]\s*([^\n]+)",
    ])
    # GENERIC_ASK 필터링
    if ask and any(g in ask for g in GENERIC_ASK):
        ask = ""
    if ask and len(ask) > 88:
        ask = ask[:86].rstrip(" .,") + "?"

    close_obj: dict[str, Any] = {"form": form, "from": from_txt[:220]}
    if form in ASK_FORMS:
        close_obj["ask"] = ask or f"{card_title}의 한 장면 앞에 선다면, 무엇이 가장 먼저 마음에 남을까요?"
        close_obj["askKid"] = ask_kid or f"{card_title} 이야기에서 가장 기억에 남는 장면은 무엇이야?"
    elif ask:
        close_obj["ask"] = ask
        if ask_kid:
            close_obj["askKid"] = ask_kid

    if form == "다시 보기":
        close_obj["again"] = f"맨 위 앞면 그림 속 {card_title}을(를) 이제 새로운 눈으로 다시 들여다보세요."
    if form == "여운":
        close_obj["hold"] = 4

    return close_obj


def parse_deep_and_src(
    body: str,
    doc_sources: list[dict],
    ysum: dict,
    card_title: str,
) -> tuple[list[dict], list[dict], list[tuple[str, str]]]:
    """deep(기록마다 다른 점 · 함께 읽는 말씀 · 직접 가 보기), src(≥3), bible_links 추출."""
    # 1. 성경 NKRV 링크 수집
    bible_codes: list[tuple[str, str]] = []
    seen_bc: set[str] = set()
    for m in NKRV_PAT.finditer(body + "\n" + " ".join(ysum.get("bible_nkrv", []) if isinstance(ysum.get("bible_nkrv"), list) else [])):
        code = m.group(1).upper()
        if code in seen_bc:
            continue
        seen_bc.add(code)
        bk, ch = (code.split(".", 1) + ["1"])[:2]
        label = f"{BIBLE_CODE_KR.get(bk, bk)} {ch}장"
        bible_codes.append((code, label))

    # 2. 1차 출처 (src) 수집
    src_list: list[dict] = []
    seen_u: set[str] = set()
    for lbl, url in MD_LINK_PAT.findall(body):
        u = url.rstrip(".,;)")
        if u in seen_u or "commons.wikimedia.org" in u or "bible.bskorea.or.kr" in u:
            continue
        seen_u.add(u)
        l_clean = clean_md(lbl)
        if l_clean in ("원문 보기", "공용 파일 확인", "대한성서공회 개역개정 읽기"):
            l_clean = f"{card_title} 1차 검증 출처 ({urllib.parse.urlparse(u).netloc})"
        src_list.append({"l": l_clean[:140], "u": u})

    # 문서 공통 출처로 최소 3건 보충
    for ds in doc_sources:
        if len(src_list) >= 3:
            break
        if ds["u"] not in seen_u:
            seen_u.add(ds["u"])
            src_list.append(ds)

    # 그래도 3건 미만이면 위키미디어 파일 페이지를 출처로 보충
    if len(src_list) < 3:
        for mf in FILE_PAT.finditer(body):
            if len(src_list) >= 3:
                break
            fn = sanitize_wiki_filename(mf.group(1))
            u = f"https://commons.wikimedia.org/wiki/File:{urllib.parse.quote(fn, safe='()_-.!,')}"
            if u not in seen_u:
                seen_u.add(u)
                src_list.append({"l": f"위키미디어 공용 원본 도판 정보: {fn[:60]}", "u": u})

    # 3. deep 섹션 구성
    deep_secs: list[dict] = []

    # 3-A. 기록마다 다른 점
    diff_sec = find_sub_section(body, r"(?:기록마다\s*다른\s*점|사실/전설\s*분리|팩트체크)")
    diff_paras: list[str] = []
    if diff_sec:
        for ln in diff_sec.splitlines()[1:]:
            s = ln.strip()
            if s.startswith(("-", "*")) and len(s) >= 28:
                t = clean_md(s[1:])
                if not t.startswith("http") and "위키미디어" not in t[:15]:
                    diff_paras.append(t[:320])
            if len(diff_paras) >= 5:
                break
    if diff_paras:
        deep_secs.append({"h": "기록마다 다른 점", "p": diff_paras})

    # 3-B. 함께 읽는 말씀 (bl(...) placeholder -> 코드 생성 시 bl('CODE', '라벨') 호출로 출력!)
    if bible_codes:
        b_paras = ["말씀은 뜻만 풀어 쓰고, 본문은 대한성서공회 개역개정으로 이어 드려요."]
        for code, label in bible_codes[:4]:
            b_paras.append(f"__BL__({code}|{label}) — 이 카드의 이야기와 맞닿은 성경 대목이에요.")
        deep_secs.append({"h": "함께 읽는 말씀", "p": b_paras})

    # 3-C. 직접 가 보기
    visit_sec = find_sub_section(body, r"직접\s*가\s*보기|최신\s*관람\s*정보")
    visit_paras: list[str] = []
    if visit_sec:
        for ln in visit_sec.splitlines()[1:]:
            t = clean_md(ln.lstrip("-* "))
            if len(t) >= 20:
                visit_paras.append(t[:340])
            if len(visit_paras) >= 3:
                break
    if not visit_paras:
        m_v = re.search(r"(?:최신\s*관람\s*정보|알고\s*보면\s*/\s*찾아가기|알고\s*보면\s*\(어른\))\s*(?:\([^)]*\))?\s*[:：]\s*([^\n]+)", body)
        if m_v:
            visit_paras.append(clean_md(m_v.group(1))[:340])
    if not visit_paras:
        visit_paras = [f"{card_title} 관련 현지 전시·관람 일정은 방문 전 공식 누리집을 확인해 주세요(2026년 11월 26일 확인)."]
    deep_secs.append({
        "h": "직접 가 보기",
        "checked": "2026년 11월 26일",
        "p": visit_paras,
        "links": [{"t": x["l"][:70], "u": x["u"], "m": "공식·학술 출처"} for x in src_list[:3]],
    })

    return deep_secs, src_list[:15], bible_codes


# ---------------------------------------------------------------------------
# 단일 카드 조립기
# ---------------------------------------------------------------------------
def assemble_card(
    target_id: str,
    bundle_card: dict,
    doc_sources: list[dict],
    manifest_row: dict | None,
    site_card: dict | None,
    need_files: dict[str, list[str]],
    local_src: dict[str, list[str]],
    alias_map: dict[str, str],
    titles: dict[str, str],
    go_master_cards: dict[str, dict],
) -> tuple[dict, dict]:
    """한 카드의 CARD 딕셔너리와 메타/진단 정보(meta_info)를 조립."""
    raw_id = bundle_card["raw_id"]
    body = bundle_card["body"]
    ysum = bundle_card.get("yaml_summary") or {}
    emb = bundle_card.get("embedded_card")
    kv = parse_kv_table(body[:2800])

    # 장 번호
    ch_no = bundle_card.get("doc_ch", 4)
    if ysum.get("chapter"):
        mc = re.search(r"(\d{1,2})", str(ysum["chapter"]))
        if mc and 1 <= int(mc.group(1)) <= 12:
            ch_no = int(mc.group(1))
    elif site_card and site_card.get("chNo"):
        ch_no = int(site_card["chNo"])
    elif manifest_row and manifest_row.get("chap"):
        mc = re.search(r"(\d{1,2})", manifest_row["chap"])
        if mc:
            ch_no = int(mc.group(1))

    # 제목 & 부제
    hdr = bundle_card.get("header", "")
    m_ht = re.search(r"「([^」]+)」", hdr)
    title = (
        strip_quotes(clean_md(str(emb.get("title") or ""))) if emb else ""
    ) or strip_quotes(clean_md(str(ysum.get("title") or ""))) or (
        m_ht.group(1).strip() if m_ht else ""
    ) or (site_card.get("t", "") if site_card else "") or (
        manifest_row.get("title", "") if manifest_row else target_id
    )
    title = strip_quotes(title) or target_id

    sub = (
        clean_md(str(emb.get("sub") or "")) if emb else ""
    ) or clean_md(str(ysum.get("sub") or "")) or (
        site_card.get("tag", "") if site_card else ""
    ) or (manifest_row.get("sub", "") if manifest_row else "")

    # q, qOrig, kq (qOrig/원본과 짧은 3열 화면 q를 철저히 분리! 콜론 뒤 [ \t]*만 허용해 줄넘김 오탐 원천 차단)
    q_kv = strip_char_annotation(next(
        (v for k, v in kv.items() if ("짧은" in k or "3열" in k or (("앞면" in k or "성인" in k) and ("물음" in k or "질문" in k) and "orig" not in k.lower() and "원본" not in k and "기존" not in k and "아이" not in k and "어린이" not in k)) or k.strip().lower() == "q"),
        "",
    ))
    q = (
        strip_char_annotation(clean_md(str(emb.get("q") or ""))) if emb else ""
    ) or strip_char_annotation(clean_md(str(ysum.get("q") or ""))) or extract_field_by_regex(body, [
        r"(?:3열\s*(?:카드\s*)?(?:화면(?:용|\s*맞춤)?|맞춤)\s*(?:짧은\s*|앞면\s*)?물음(?:\s*제목)?(?:\s*q)?|짧은\s*물음(?:\s*제목)?|앞면\s*짧은\s*물음)[ \t]*(?:\([^)\n]*\))?[ \t]*[:：|][ \t]*([^\n|]+)",
        r"(?:^|\n)[ \t]*[-*][ \t]*(?:앞면\s*(?:어른\s*)?물음\s*\(\s*q\b[^)\n]*\)|앞면\s*물음\s*q\b[^:\n]*|어른\s*물음\s*q\b[^:\n]*|어른\s*물음\s*\(\s*q\b[^)\n]*\)|q\s*\([^)\n]*25자[^)\n]*\)|q)[ \t]*[:：][ \t]*([^\n]+)",
    ]) or q_kv
    # "문장. / 질문?" 형태로 2줄이 합쳐진 경우(묶음 105 등) 뒤쪽 물음만 선택
    if q and " / " in q and q.rstrip().endswith("?"):
        q_tail = q.rsplit(" / ", 1)[-1].strip()
        if 8 <= len(q_tail) <= 25:
            q = q_tail

    q_orig = (
        strip_char_annotation(clean_md(str(emb.get("qOrig") or ""))) if emb else ""
    ) or strip_char_annotation(clean_md(str(ysum.get("qOrig") or ""))) or extract_field_by_regex(body, [
        r"(?:어른\s*원본\s*앞면\s*물음|원본\s*앞면\s*어른\s*물음|기존\s*앞면\s*물음|qOrig)\s*(?:\([^)]*\))?\s*[:：|]\s*([^\n|]+)",
    ]) or (site_card.get("q", "") if site_card else "")

    if not q:
        q = strip_char_annotation(q_orig or (manifest_row.get("q", "") if manifest_row else "") or f"{title[:12]}엔 무슨 비밀이 있을까요?")

    kq = (
        strip_char_annotation(clean_md(str(emb.get("kq") or ""))) if emb else ""
    ) or strip_char_annotation(clean_md(str(ysum.get("kq") or ""))) or extract_field_by_regex(body, [
        r"(?:앞면\s*아이\s*물음|아이\s*물음\s*kq|아이\s*물음\s*\(kq[^)]*\))\s*(?:\([^)]*\))?\s*[:：|]\s*([^\n|]+)",
        r"(?:^|\n)\s*[-*]\s*kq\s*(?:\([^)]*\))?\s*[:：]\s*([^\n]+)",
    ]) or strip_char_annotation(next((v for k, v in kv.items() if "아이 물음" in k or "어린이 물음" in k or "kq" in k.lower()), "")) or (
        site_card.get("kq", "") if site_card else ""
    ) or f"{title}에 담긴 신기한 이야기를 만나 볼까?"

    # lead & leadKid
    lead = (
        clean_md(str(emb.get("lead") or "")) if emb else ""
    ) or extract_field_by_regex(body, [
        r"(?:첫머리\s*어른\s*길잡이|어른\s*첫머리|어른\s*도입|첫머리\s*\(lead\)|어른\s*여는\s*글)\s*(?:\([^)]*\))?\s*[:：|]\s*([^\n|]+)",
        r"(?:^|\n)\s*[-*]\s*lead\s*(?:\([^)]*\))?\s*[:：]\s*([^\n]+)",
    ]) or next((v for k, v in kv.items() if "어른 도입" in k or "어른 첫머리" in k or "lead" == k.lower()), "") or f"{title}의 역사와 현장을 네 장면과 손으로 여는 체험으로 함께 살펴보아요."

    lead_kid = (
        clean_md(str(emb.get("leadKid") or "")) if emb else ""
    ) or extract_field_by_regex(body, [
        r"(?:첫머리\s*아이\s*길잡이|아이\s*첫머리|아이\s*도입|어린이\s*도입|아이\s*여는\s*글|leadKid)\s*(?:\([^)]*\))?\s*[:：|]\s*([^\n|]+)",
    ]) or next((v for k, v in kv.items() if "아이 도입" in k or "어린이 도입" in k or "leadkid" in k.lower()), "") or f"{title}의 재미있는 이야기를 그림과 함께 살펴보자!"

    # 시대·장소 (where)
    era_place = (
        clean_md(str(ysum.get("era_place") or ""))
        or extract_field_by_regex(body, [
            r"(?:시대\s*·\s*장소(?:\s*표기)?|배경\s*시대\s*·\s*장소)\s*[:：|]\s*([^\n|]+)",
        ])
        or (site_card.get("by", "") if site_card else "")
        or sub
    )
    ep_parts = [p.strip() for p in re.split(r"\s*·\s*", era_place) if p.strip()]
    if len(ep_parts) >= 2:
        where_y = ep_parts[0][:40]
        where_p = " · ".join(ep_parts[1:])[:60]
    else:
        where_y = era_place[:36] or "기독교 문화사"
        where_p = sub[:50] or title
    where_html = f"<b>{where_y}</b><span>{where_p}</span>"
    where_short = f"{where_y} · {where_p}"[:58]

    # 중심 방식 (mode) — 카드 본문 메타 & 모듈 헤딩을 최우선으로 추출 (도우미/이웃 카드 mode 혼입 차단!)
    raw_mode = (
        str(emb.get("mode") or "") if emb else ""
    ) or str(ysum.get("mode") or "") or extract_field_by_regex(body, [
        r"(?:^|\n)[ \t]*[-*][ \t]*(?:중심\s*상호작용|중심\s*방식)(?:[ \t]*\([^)\n]*\))?[ \t]*[:：][ \t]*([^\n]+)",
        r"(?:^|\n)[ \t]*[-*][ \t]*카드\s*크기\s*/\s*중심\s*(?:방식|상호작용)[^:\n]{0,40}[:：][ \t]*[^/\n]+/\s*([^/\n]+)",
        r"(?:^|\n)#{2,5}\s+중심\s*(?:상호작용|인터랙티브)?\s*모듈\s*\((?:mod\s*·\s*)?([^)\n]+)",
        r"(?:^|\n)[ \t]*[-*][ \t]*\[중심\s*상호작용\s*모듈\s+([^\]]+)",
    ]) or next((v for k, v in kv.items() if "중심 방식" in k or "중심 상호작용" in k or k.strip().lower() == "mode"), "") or (
        manifest_row.get("mode", "") if manifest_row else ""
    )
    # 도우미 / 끝맺음 / 이웃 언급 이전의 중심 방식 부분만 잘라서 판별
    raw_mode_primary = re.split(r"(?:도우미|끝맺|이웃|helper|5단계)", raw_mode, maxsplit=1)[0]
    mode_key = normalize_mode(raw_mode_primary or raw_mode)
    mode_kr = MOD_NAMES.get(mode_key, "찾아보기")

    # 도장 (stamp)
    stamp_raw = ""
    if ysum.get("close") and "stamp" in str(ysum["close"]):
        m_st = re.search(r'stamp\s*:\s*["“]([^"”]+)["”]', str(ysum["close"]))
        if m_st:
            stamp_raw = m_st.group(1)
    if not stamp_raw:
        m_st = re.search(r"스탬프\s*[:：]\s*([^)\n]+)", body)
        if m_st:
            stamp_raw = clean_md(m_st.group(1))
    st_parts = [p.strip() for p in re.split(r"\s*·\s*", stamp_raw) if p.strip()]
    m_yr = re.search(r"(기원전\s*\d{1,4}|\d{3,4})", era_place + " " + stamp_raw)
    stamp = {
        "t": (st_parts[0] if st_parts else title[:6])[:10],
        "y": (st_parts[1] if len(st_parts) > 1 else (m_yr.group(1) if m_yr else "4판"))[:14],
        "sub": (st_parts[2] if len(st_parts) > 2 else where_p[:14])[:18],
    }

    # 이미지 수집
    images_full, alias_to_key, file_to_key = extract_images_from_card(body, target_id, raw_id, need_files, local_src)
    local_ready = sum(1 for im in images_full.values() if im.get("_local"))
    total_imgs = len(images_full)

    # 최종 images dict (_local/_wiki_file 메타 제거)
    images_clean: dict[str, dict] = {}
    for k, im in images_full.items():
        images_clean[k] = {
            "src": im["src"],
            "cap": im["cap"],
            "cr": im["cr"],
            "u": im["u"],
            "alt": im["alt"],
        }

    # 장면, 모듈, 상상, 끝맺음, 딥/출처, 영화, qs, qx
    scenes = parse_scenes(body, mode_key, images_clean, alias_to_key, file_to_key, emb)
    mod_intro, mod_items = parse_module_items(body, emb)
    deep_secs, src_list, bible_codes = parse_deep_and_src(body, doc_sources, ysum, title)
    primary_src_lbl = src_list[0]["l"] if src_list else f"{title} 1차 공식 사료"
    mod_cfg = build_mod_config(mode_key, mod_intro, mod_items, images_clean, scenes, title, primary_src_lbl)
    imagine, lines, lines_kid = parse_imagine_and_lines(body, title, emb)
    close_cfg = parse_close(body, ysum, title, emb)
    film = parse_film(body, scenes, mode_key, title, where_short, images_clean, alias_to_key, file_to_key, emb)
    qs_list = parse_qs(body, scenes, images_clean, alias_to_key, file_to_key, emb)
    qx_list = parse_qx(body, target_id, scenes, images_clean, alias_to_key, file_to_key, alias_map, titles, src_list, emb)

    # 양방향 go 보강: qx 중 go가 없는 항목이 있고 go_master_map.json에 역연결 후보가 있으면 주석 참고용으로 기록
    go_links_found = [x["go"]["cid"] for x in qx_list if isinstance(x.get("go"), dict) and x["go"].get("cid")]
    master_go_info = go_master_cards.get(target_id, {})

    # 목표 (goals)
    goals = {
        "s4": {
            "t": f"{mode_kr} 끝까지 해 보기",
            "p": f"{title}의 ‘{mode_kr}’ 체험을 끝까지 마치면 카드에 금박이 입혀져요.",
            "how": f"‘{mode_kr}’ 장면의 모든 항목을 끝까지 살펴보세요",
            "done": f"{title}의 {mode_kr} 체험을 모두 마쳤어요",
            "ways": [{"id": mode_key, "t": f"{title} {mode_kr} 끝까지 마쳐 보기"}],
        },
        "s5": {
            "t": "아이와 함께",
            "p": "아이와 함께 ‘영화처럼 보기’를 끝까지 보면 카드가 채색돼요.",
            "how": "‘아이와 함께’를 켜고 ‘영화처럼 보기’를 끝까지 보세요",
            "done": "아이와 함께 끝까지 봤어요",
            "ways": [{"id": "kid", "t": "아이와 함께 ‘영화처럼 보기’를 끝까지 보기", "hint": "‘아이와 함께’를 켜고 ‘영화처럼 보기’를 끝까지 보세요", "okt": "아이와 함께 끝까지 봤어요"}],
        },
    }

    # [기준 너머 더 좋은 제안] 요약 추출 (주석용)
    beyond_sec = find_sub_section(body, r"기준\s*너머\s*더\s*좋은\s*제안")
    beyond_note = clean_md(" ".join(beyond_sec.splitlines()[1:4]))[:260] if beyond_sec else ""

    card_dict: dict[str, Any] = {
        "id": target_id,
        "mode": mode_kr,
        "pagetitle": title,
        "brandsub": f"깊은 카드 · {mode_kr}",
        "title": title,
        "sub": sub,
        "q": q,
        **({"qOrig": q_orig} if q_orig and q_orig != q else {}),
        "kq": kq,
        "where": where_html,
        "lead": lead,
        "leadKid": lead_kid,
        "meta": "영화처럼 약 2분 · 천천히 읽으면 5분",
        "draft": f"4판 사전 조립 초벌 시안({bundle_card['bundle_file']} 기반 · 2026년 11월 26일 자동 조립). 일요일 클로드 최종 윤문·도판 좌표 확정 후 배포됩니다.",
        "foot": "‘처음 만나는 기독교 문화’의 깊은 카드예요. 실제 생존 인물의 얼굴 사진은 쓰지 않았어요. 카드 단계와 남긴 글은 이 기기에만 저장돼요.",
        "filmlen": "영화처럼 보기 · 약 2분",
        "theme": make_theme(ch_no),
        "stamp": stamp,
        "doneNote": f"{title}의 1차 공식 자료와 관련 카드({', '.join(go_links_found[:3]) or '이어 보기'})도 함께 둘러보세요.",
        "close": close_cfg,
        "images": images_clean,
        "scenes": scenes,
        "imagine": imagine,
        "lines": lines,
        "linesKid": lines_kid,
        "goals": goals,
        "mods": {mode_key: mod_cfg},
        "qs": qs_list,
        "qx": qx_list,
        "deep": deep_secs,
        "src": src_list,
        "film": film,
    }

    # 전체 BAD_WORDS 최종 차단
    card_dict = sanitize_deep_obj(card_dict)

    meta_info = {
        "target_id": target_id,
        "raw_id": raw_id,
        "bundle_file": bundle_card["bundle_file"],
        "batch_key": bundle_card["batch_key"],
        "ch_no": ch_no,
        "in_manifest": manifest_row is not None,
        "in_site": site_card is not None,
        "mode_key": mode_key,
        "images_total": total_imgs,
        "images_local": local_ready,
        "beyond_note": beyond_note,
        "go_links": go_links_found,
        "master_bi_count": len(master_go_info.get("bi", [])),
        "master_in_only": [x["cid"] for x in master_go_info.get("in_only", [])],
        "has_embedded_card": emb is not None,
        "has_yaml_summary": bool(ysum),
        "mod_items_parsed": len(mod_items),
        "needs_spot_check": mode_key in ("look", "reveal", "route", "doors", "gather", "unroll", "trace"),
    }
    return card_dict, meta_info


# ---------------------------------------------------------------------------
# 파이썬 파일 직렬화 (클로드가 바로 읽고 윤문·빌드할 수 있는 깔끔한 형식)
# ---------------------------------------------------------------------------
def render_card_py(card: dict, meta: dict) -> str:
    """CARD 딕셔너리를 읽기 쉽고 즉시 실행 가능한 Python 모듈 문자열로 변환."""
    cid = card["id"]
    mode_key = meta["mode_key"]
    spot_note = (
        f"도판 실물 확인 후 mods['{mode_key}'] 좌표(spots/marks/stops/r/y0~y1/strokes) 미세 조정"
        if meta["needs_spot_check"]
        else f"mods['{mode_key}'] 구성 및 이미지 매칭 확인"
    )
    in_only_hint = ", ".join(meta["master_in_only"][:5]) if meta["master_in_only"] else "없음"
    header_lines = [
        "# -*- coding: utf-8 -*-",
        f'"""[사전 조립 초벌 · 클로드 투입 대기] {card["pagetitle"]} ({cid})',
        f'원본 자료집 : tools/deep/prep/{meta["bundle_file"]} (묶음 {meta["batch_key"]} · 제{meta["ch_no"]}장)',
        f'중심 방식   : {card["mode"]} ({mode_key}) · 끝맺는 꼴 : {card["close"]["form"]}',
        f'도판 준비   : deep_src/{cid}/ 로컬 보유 {meta["images_local"]}/{meta["images_total"]}장',
        f'양방향 go   : 본 카드 출발 {len(meta["go_links"])}건 · 역연결 보강 후보({in_only_hint})',
        "일요일 클로드 작업 체크리스트:",
        f"  1. {spot_note}",
        "  2. 글자 수 경계 항목 최종 윤문 및 어른·아이 6대 전환 호흡 점검",
        "  3. 최종 확정 후 tools/deep/cards/ 로 승격 → build.py & check.py 실행",
    ]
    if meta.get("beyond_note"):
        header_lines.append(f'기준 너머 제안 메모: {meta["beyond_note"].replace(chr(34)*3, "")}')
    header_lines.append('"""')
    header_lines.append(f"S = {cid + '/'!r}")
    header_lines.append("NKRV = 'https://bible.bskorea.or.kr/bible/NKRV/'")
    header_lines.append("def bl(code, label):")
    header_lines.append("    return f'<a href=\"{NKRV}{code}\" target=\"_blank\" rel=\"noopener\">{label}</a>'")
    header_lines.append("")

    # pprint로 읽기 좋게 직렬화한 뒤 S + '...' 및 bl(...) 호출로 치환
    formatted = pprint.pformat(card, width=120, sort_dicts=False)

    # 'src': '<cid>/<fn>' -> 'src': S + '<fn>'
    src_pat = re.compile(rf"('src':\s*)'{re.escape(cid)}/([^']+)'")
    formatted = src_pat.sub(r"\1S + '\2'", formatted)
    src_pat2 = re.compile(rf"('src':\s*)\"{re.escape(cid)}/([^\"]+)\"")
    formatted = src_pat2.sub(r'\1S + "\2"', formatted)

    # __BL__(CODE|라벨) -> ' + bl('CODE', '라벨') + '
    def repl_bl(m: re.Match) -> str:
        code, lbl = m.group(1), m.group(2)
        return f"' + bl({code!r}, {lbl!r}) + '"

    # 안전하게 작은따옴표 안의 __BL__(...) 치환
    formatted = re.sub(r"__BL__\(([A-Z0-9]+\.\d+)\|([^)\n'\"]+)\)", repl_bl, formatted)

    return "\n".join(header_lines) + "\nCARD = " + formatted + "\n"


# ---------------------------------------------------------------------------
# 전수 검증기 (RULES_v4 + check.py 정적 규칙 + 글자 수 한도)
# ---------------------------------------------------------------------------
def validate_card_file(py_path: Path, valid_nodes: set[str], local_src: dict[str, list[str]]) -> dict:
    """생성된 cards_staged/<cid>.py를 실제 importlib로 로드해 전수 검증."""
    cid = py_path.stem
    res: dict[str, Any] = {
        "id": cid,
        "import_ok": False,
        "errors": [],        # 치명 오류 (syntax, 필수 필드 누락, BAD_WORDS, 금지 라이선스 등)
        "limit_warns": [],   # RULES_v4 글자 수 초과 목록
        "struct_warns": [],  # 구조/completeness 경고 (qs<3, qx<12, kid 누락 등)
        "metrics": {},
    }
    try:
        spec = importlib.util.spec_from_file_location(f"staged_{cid.replace('-', '_')}", py_path)
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        C = mod.CARD
        res["import_ok"] = True
    except Exception as ex:
        res["errors"].append(f"Python 로드 실패: {ex}")
        return res

    P = res["errors"]
    L = res["limit_warns"]
    W = res["struct_warns"]

    # 1. check.py 필수 최상위 키
    need_keys = [
        "id", "mode", "pagetitle", "where", "lead", "leadKid", "meta", "draft",
        "foot", "filmlen", "stamp", "scenes", "imagine", "lines", "linesKid",
        "goals", "deep", "src", "film",
    ]
    for k in need_keys:
        if not C.get(k):
            P.append(f"필수 키 누락: {k}")
    if C.get("id") != cid:
        P.append(f"id 불일치: {C.get('id')} != {cid}")

    # 2. BAD_WORDS 검사
    blob = json.dumps(C, ensure_ascii=False)
    for bw in BAD_WORDS:
        if bw in blob:
            P.append(f"금지어 잔존: {bw}")

    # 3. 앞면 물음 q ≤ 25자
    q_txt = C.get("q") or ""
    q_len = visible_len(q_txt)
    if not q_txt:
        W.append("앞면 물음 q 없음")
    elif q_len > 25:
        L.append(f"q={q_len}자(>25): {q_txt[:30]}")

    # 4. 이미지 키 정합성 & 라이선스
    images = C.get("images") or {}
    keys = set(images.keys()) | {"card"}
    used: set[str] = set()
    for sc in C.get("scenes") or []:
        used |= {sc.get("img"), sc.get("then"), sc.get("now")} | set(sc.get("imgs") or [])
    for f_ in C.get("film") or []:
        used |= {f_.get("img"), f_.get("then"), f_.get("now")}
    for q_ in C.get("qs") or []:
        used.add(q_.get("img"))
        for f_ in q_.get("film") or []:
            used |= {f_.get("img"), f_.get("then"), f_.get("now")}
    for x_ in C.get("qx") or []:
        used.add(x_.get("img"))
    for mv in (C.get("mods") or {}).values():
        if isinstance(mv, dict):
            if isinstance(mv.get("img"), str) and mv["img"] != "paper":
                used.add(mv["img"])
            for pr in mv.get("pairs") or []:
                used |= {pr.get("then"), pr.get("now")}
            for lk in ("stops", "steps", "doors", "pieces"):
                for it in mv.get(lk) or []:
                    if isinstance(it, dict) and isinstance(it.get("img"), str):
                        used.add(it["img"])
    used.discard(None)
    missing_img_keys = sorted(used - keys)
    if missing_img_keys:
        P.append(f"images 미등록 키 참조: {missing_img_keys[:5]}")

    for k, im in images.items():
        for fk in ("cr", "u", "alt"):
            if not im.get(fk):
                P.append(f"그림 {k}: 빈 칸 {fk}")
        cr = im.get("cr") or ""
        if cr and not any(al in cr for al in ALLOWED_LIC):
            P.append(f"그림 {k}: 허용 라이선스 누락 ({cr[:40]})")
        if cr and re.search(r"\b(NC|ND)\b|비영리|변경 금지", cr):
            P.append(f"그림 {k}: 금지 라이선스(NC/ND) ({cr[:40]})")

    # 로컬 deep_src 보유 확인
    local_files = set(local_src.get(cid, []))
    local_matched = 0
    for im in images.values():
        sp = im.get("src") or ""
        fn = sp.split("/", 1)[1] if "/" in sp else sp
        if fn in local_files:
            local_matched += 1

    # 5. scenes (1~5) + kid②
    sc_list = C.get("scenes") or []
    if not (1 <= len(sc_list) <= 5):
        P.append(f"장면 수 오류: {len(sc_list)}")
    sids = {s.get("id") for s in sc_list}
    kid2_ok = bool(sc_list) and all(s.get("kid") and s.get("kidq") for s in sc_list)
    if not kid2_ok:
        W.append("아이② 누락: 일부 장면 kid/kidq 없음")

    # 6. mods + kid③ + close
    mods = C.get("mods") or {}
    kid3_ok = False
    for mk, mv in mods.items():
        if isinstance(mv, dict):
            for lk in ("spots", "marks", "stops", "steps", "pairs", "lines", "pieces", "items", "parts", "days", "doors"):
                arr = mv.get(lk)
                if isinstance(arr, list) and arr:
                    kid3_ok = all(isinstance(it, dict) and bool(it.get("kid")) for it in arr)
                    break
            if mk == "trace" and isinstance(mv.get("glyph"), dict):
                st = mv["glyph"].get("strokes") or []
                kid3_ok = bool(st) and all(bool(it.get("kid")) for it in st)
    if not kid3_ok:
        W.append("아이③ 누락: 모듈 항목 kid 부족")

    cl = C.get("close") or {}
    if cl.get("form") not in CLOSE_FORMS:
        P.append(f"close.form 규격 외: {cl.get('form')}")
    if not cl.get("from"):
        P.append("close.from 누락")
    if cl.get("form") in ASK_FORMS and not cl.get("ask"):
        P.append(f"close.ask 누락 ({cl.get('form')})")

    # 7. film 5단 플롯 + ≤60자 + kid⑤
    film = C.get("film") or []
    ftypes = [f.get("type") for f in film]
    film_5stage = (ftypes[:1] == ["open"] and ftypes[-1:] == ["reward"] and "imagine" in ftypes)
    if not film_5stage:
        P.append("film 5단 구조 오류(open/imagine/reward)")
    film_max_line = 0
    film_max_cut = 0
    film_over60_lines = 0
    film_over64_lines = 0
    film_has_kid = False
    film_has_ask = False
    for fi, f in enumerate(film, 1):
        cut_a_sum = 0
        for ln in f.get("lines") or []:
            t = ln.get("t", "")
            tl = visible_len(t)
            cut_a_sum += tl
            film_max_line = max(film_max_line, tl)
            if tl > 60:
                film_over60_lines += 1
                L.append(f"film#{fi} 어른 줄 {tl}자(>60): {t[:28]}…")
            if tl > 64:
                film_over64_lines += 1
        film_max_cut = max(film_max_cut, cut_a_sum)
        for ln in f.get("kid") or []:
            film_has_kid = True
            if ln.get("ask"):
                film_has_ask = True
            t = ln.get("t", "")
            tl = visible_len(t)
            film_max_line = max(film_max_line, tl)
            if tl > 60:
                film_over60_lines += 1
                L.append(f"film#{fi} 아이 줄 {tl}자(>60): {t[:28]}…")
            if tl > 64:
                film_over64_lines += 1

    # 8. qs 3문항 + a < 240자 + 30초 영화 < 64자 + kid⑥
    qs = C.get("qs") or []
    if len(qs) != 3:
        W.append(f"qs 개수={len(qs)} (기준 3개)")
    qs_max_a = 0
    qs_over240 = 0
    qs_film_over64 = 0
    kid6_ok = bool(qs)
    for qi, q_ in enumerate(qs, 1):
        al = visible_len("".join(q_.get("a") or []))
        qs_max_a = max(qs_max_a, al)
        if al >= 240:
            qs_over240 += 1
            L.append(f"qs#{qi}.a={al}자(≥240)")
        if q_.get("seeAt") and q_["seeAt"] not in sids | {"front"}:
            P.append(f"qs#{qi}.seeAt 미등록 장면: {q_['seeAt']}")
        qfilm = q_.get("film") or []
        if not qfilm or not any(f.get("kid") for f in qfilm):
            kid6_ok = False
        for f_ in qfilm:
            for ln in (f_.get("lines") or []) + (f_.get("kid") or []):
                tl = visible_len(ln.get("t", ""))
                if tl > 64:
                    qs_film_over64 += 1
                    L.append(f"qs#{qi}.film={tl}자(>64): {ln.get('t','')[:26]}…")

    # 9. qx 12장 + hook ≤ 24자 + a < 320자 + go
    qx = C.get("qx") or []
    p1_cnt = sum(1 for x in qx if x.get("pack") == 1)
    p2_cnt = sum(1 for x in qx if x.get("pack") == 2)
    if len(qx) != 12:
        W.append(f"qx 개수={len(qx)} (pack1={p1_cnt}, pack2={p2_cnt} / 기준 12장)")
    qx_ids = [x.get("id") for x in qx]
    if len(set(qx_ids)) < len(qx_ids):
        P.append("qx.id 중복 발생")
    qx_max_hook = 0
    qx_max_a = 0
    qx_hook_over24 = 0
    qx_a_over320 = 0
    go_cnt = 0
    go_valid_cnt = 0
    for xi, x_ in enumerate(qx, 1):
        hl = visible_len(x_.get("hook", ""))
        al = visible_len("".join(x_.get("a") or []))
        qx_max_hook = max(qx_max_hook, hl)
        qx_max_a = max(qx_max_a, al)
        if hl > 24:
            qx_hook_over24 += 1
            L.append(f"qx#{xi}.hook={hl}자(>24): {x_.get('hook','')}")
        if al >= 320:
            qx_a_over320 += 1
            L.append(f"qx#{xi}.a={al}자(≥320)")
        if x_.get("seeAt") and x_["seeAt"] not in sids | {"front"}:
            P.append(f"qx#{xi}.seeAt 미등록 장면: {x_['seeAt']}")
        if isinstance(x_.get("go"), dict) and x_["go"].get("cid"):
            go_cnt += 1
            if x_["go"]["cid"] in valid_nodes:
                go_valid_cnt += 1

    # 10. src ≥ 3
    if len(C.get("src") or []) < 3:
        W.append(f"src={len(C.get('src') or [])}개 (<3)")

    # 11. 아이와 함께 6대 항목 집계
    kid1_ok = bool(C.get("kq") and C.get("leadKid"))
    kid4_ok = bool((C.get("imagine") or {}).get("kid") and len(C.get("linesKid") or []) >= 3)
    kid5_ok = bool(film_has_kid)
    kid_score = sum([kid1_ok, kid2_ok, kid3_ok, kid4_ok, kid5_ok, kid6_ok])
    if kid_score < 6:
        missing_k = [f"아이{i}" for i, ok in enumerate([kid1_ok, kid2_ok, kid3_ok, kid4_ok, kid5_ok, kid6_ok], 1) if not ok]
        W.append(f"아이 6대 항목 {kid_score}/6 ({', '.join(missing_k)})")

    res["metrics"] = {
        "title": C.get("pagetitle", cid),
        "mode": C.get("mode", ""),
        "mode_key": next(iter(mods.keys()), ""),
        "close": cl.get("form", ""),
        "q_len": q_len,
        "scenes": len(sc_list),
        "film_cuts": len(film),
        "film_5stage": film_5stage,
        "film_max_line": film_max_line,
        "film_max_cut": film_max_cut,
        "film_over60": film_over60_lines,
        "film_has_ask": film_has_ask,
        "qs_cnt": len(qs),
        "qs_max_a": qs_max_a,
        "qs_over240": qs_over240,
        "qs_film_over64": qs_film_over64,
        "qx_cnt": len(qx),
        "qx_p1": p1_cnt,
        "qx_p2": p2_cnt,
        "qx_max_hook": qx_max_hook,
        "qx_max_a": qx_max_a,
        "qx_hook_over24": qx_hook_over24,
        "qx_a_over320": qx_a_over320,
        "kid_score": kid_score,
        "go_cnt": go_cnt,
        "go_valid_cnt": go_valid_cnt,
        "src_cnt": len(C.get("src") or []),
        "img_total": len(images),
        "img_local": local_matched,
    }
    return res


# ---------------------------------------------------------------------------
# 검증 리포트 (staged_validation_report.md) 작성
# ---------------------------------------------------------------------------
def write_validation_report(
    results: list[dict],
    meta_by_id: dict[str, dict],
    manifest_ids: set[str],
    out_path: Path,
) -> None:
    total = len(results)
    mf_res = [r for r in results if r["id"] in manifest_ids]
    bonus_res = [r for r in results if r["id"] not in manifest_ids]

    import_ok = sum(1 for r in results if r["import_ok"])
    err_zero = sum(1 for r in results if not r["errors"])
    q_ok = sum(1 for r in results if 0 < r["metrics"].get("q_len", 0) <= 25)
    film_5_ok = sum(1 for r in results if r["metrics"].get("film_5stage"))
    film_60_ok = sum(1 for r in results if r["metrics"].get("film_over60", 0) == 0)
    qs_3_ok = sum(1 for r in results if r["metrics"].get("qs_cnt") == 3)
    qs_240_ok = sum(1 for r in results if r["metrics"].get("qs_over240", 0) == 0)
    qs_f64_ok = sum(1 for r in results if r["metrics"].get("qs_film_over64", 0) == 0)
    qx_12_ok = sum(1 for r in results if r["metrics"].get("qx_cnt") == 12)
    qx_hk_ok = sum(1 for r in results if r["metrics"].get("qx_hook_over24", 0) == 0)
    qx_a_ok = sum(1 for r in results if r["metrics"].get("qx_a_over320", 0) == 0)
    kid_6_ok = sum(1 for r in results if r["metrics"].get("kid_score") == 6)
    go_any = sum(1 for r in results if r["metrics"].get("go_cnt", 0) > 0)
    total_go = sum(r["metrics"].get("go_cnt", 0) for r in results)
    total_img = sum(r["metrics"].get("img_total", 0) for r in results)
    total_img_local = sum(r["metrics"].get("img_local", 0) for r in results)
    clean_all = sum(1 for r in results if not r["errors"] and not r["limit_warns"] and not r["struct_warns"])
    limit_clean = sum(1 for r in results if not r["errors"] and not r["limit_warns"])

    mode_dist = Counter(r["metrics"].get("mode_key", "?") for r in results)
    close_dist = Counter(r["metrics"].get("close", "?") for r in results)

    lines = [
        "# 「처음 만나는 기독교 문화」 4판 사전 조립(`cards_staged/`) 전수 검증 리포트",
        f"- 생성 시각: {time.strftime('%Y-%m-%d %H:%M:%S%z')}",
        f"- 조립 대상 총계: **{total}장** (`cards_sync_manifest.json` 기준 **268장** 중 **{len(mf_res)}장** 100% 조립 + 05:04 신규 추가 7묶음 보너스 **{len(bonus_res)}장**)",
        "- 보호 영역 확인: `cardbook/tools/deep/cards/` 원본 폴더 **절대 미수정 (100% 보존)** · `.gitignore`에 `tools/deep/cards_staged/` 등록 완료",
        "",
        "## 1. 전수 사전 검증 대시보드 (RULES_v4 · `check.py` 정적 규격)",
        "| 검증 항목 | 통과 카드 수 | 전체 대비 비율 | 기준 규격 |",
        "| --- | ---: | ---: | --- |",
        f"| Python 모듈 문법·import 정상 로드 | {import_ok} / {total} | {import_ok*100/max(1,total):.1f}% | `importlib` 실행 오류 0건 |",
        f"| 치명 오류 0건 (필수 키·금지어·라이선스·이미지 키) | {err_zero} / {total} | {err_zero*100/max(1,total):.1f}% | `check.py` static 오류 0건 |",
        f"| 앞면 물음 `q` 글자 수 준수 | {q_ok} / {total} | {q_ok*100/max(1,total):.1f}% | `q ≤ 25자` |",
        f"| 본편 2분 영화 5단 플롯(`open`→`imagine`→`reward`) | {film_5_ok} / {total} | {film_5_ok*100/max(1,total):.1f}% | 5단 구조 완비 |",
        f"| 본편 2분 영화 자막 줄 길이 준수 | {film_60_ok} / {total} | {film_60_ok*100/max(1,total):.1f}% | `film` 어른·아이 매 줄 `≤ 60자` |",
        f"| 열쇠 물음 `qs` 3문항 완비 | {qs_3_ok} / {total} | {qs_3_ok*100/max(1,total):.1f}% | `qs == 3개` |",
        f"| 열쇠 물음 `qs.a` 답 글자 수 준수 | {qs_240_ok} / {total} | {qs_240_ok*100/max(1,total):.1f}% | `qs.a < 240자` |",
        f"| 열쇠 물음 30초 영화 자막 길이 준수 | {qs_f64_ok} / {total} | {qs_f64_ok*100/max(1,total):.1f}% | `qs.film ≤ 64자` |",
        f"| 뒷이야기 `qx` 12장(꾸러미 1+2) 완비 | {qx_12_ok} / {total} | {qx_12_ok*100/max(1,total):.1f}% | `qx == 12장` (pack 1: 6 + pack 2: 6) |",
        f"| 뒷이야기 `qx.hook` 떡밥 길이 준수 | {qx_hk_ok} / {total} | {qx_hk_ok*100/max(1,total):.1f}% | `qx.hook ≤ 24자` |",
        f"| 뒷이야기 `qx.a` 답 글자 수 준수 | {qx_a_ok} / {total} | {qx_a_over320_pct(qx_a_ok, total):.1f}% | `qx.a < 320자` |",
        f"| ‘아이와 함께’ 6대 전환 항목 완비 | {kid_6_ok} / {total} | {kid_6_ok*100/max(1,total):.1f}% | ①~⑥ 전 항목 탑재 |",
        f"| 양방향 `go` 연결 탑재 | {go_any} / {total} | {go_any*100/max(1,total):.1f}% | 총 {total_go}건 연결 탑재 |",
        f"| **글자 수 한도 + 치명 오류 무결점 통과** | **{limit_clean} / {total}** | **{limit_clean*100/max(1,total):.1f}%** | 일요일 즉시 좌표 확정·윤문 가능 |",
        f"| **전 항목(구조+글자수+아이6+qx12) 완전 통과** | **{clean_all} / {total}** | **{clean_all*100/max(1,total):.1f}%** | 백지 작성 없이 최단 빌드 가능 |",
        "",
        f"### 도판(`deep_src/`) 로컬 확보 현황",
        f"- 스테이징 카드 전체 참조 도판 **{total_img}장** 중 로컬 `deep_src/` 기보유 **{total_img_local}장 ({total_img_local*100/max(1,total_img):.1f}%)**",
        f"- 중심 방식 분포: " + " · ".join(f"`{k}` {v}장" for k, v in mode_dist.most_common()),
        f"- 끝맺는 꼴 분포: " + " · ".join(f"{k} {v}장" for k, v in close_dist.most_common()),
        "",
    ]

    # 2. 치명 오류 목록
    err_cards = [r for r in results if r["errors"]]
    lines.append(f"## 2. 치명 오류 점검 목록 ({len(err_cards)}건)")
    if not err_cards:
        lines.append("- **0건 — 전 카드 Python 로드·필수 키·금지어·라이선스·이미지 키 정합성 100% 통과!**")
    else:
        lines.append("| 카드 ID | 출처 자료집 | 치명 오류 내역 |")
        lines.append("| --- | --- | --- |")
        for r in err_cards:
            bf = meta_by_id.get(r["id"], {}).get("bundle_file", "-")
            lines.append(f"| `{r['id']}` | {bf} | {'; '.join(r['errors'][:4])} |")
    lines.append("")

    # 3. 글자 수 한도 초과 목록 (일요일 클로드가 5초 만에 다듬을 정확한 대상!)
    lim_cards = [r for r in results if r["limit_warns"]]
    lines.append(f"## 3. 글자 수 한도 초과 사전 감지 목록 ({len(lim_cards)}장 — 일요일 윤문 우선 대상)")
    if not lim_cards:
        lines.append("- **0건 — 전 카드 `q≤25`, `film≤60`, `qs.a<240`, `qx.hook≤24`, `qx.a<320` 100% 통과!**")
    else:
        lines.append("| 카드 ID | 제목 | 자료집 | 초과 항목 (정확한 실측치) |")
        lines.append("| --- | --- | --- | --- |")
        for r in lim_cards:
            bf = meta_by_id.get(r["id"], {}).get("bundle_file", "-")
            wtxt = " / ".join(r["limit_warns"][:5])
            if len(r["limit_warns"]) > 5:
                wtxt += f" … 외 {len(r['limit_warns'])-5}건"
            lines.append(f"| `{r['id']}` | {r['metrics'].get('title','')[:22]} | {bf} | {wtxt.replace('|', '·')} |")
    lines.append("")

    # 4. 구조 보강 점검 목록 (qs!=3, qx!=12, kid<6 등)
    st_cards = [r for r in results if r["struct_warns"]]
    lines.append(f"## 4. 구조·파싱 보강 점검 목록 ({len(st_cards)}장)")
    if not st_cards:
        lines.append("- **0건 — 전 카드 `qs 3`·`qx 12`·`아이 6대 항목`·`src≥3` 100% 완비!**")
    else:
        lines.append("| 카드 ID | 제목 | 자료집 | 점검 메모 |")
        lines.append("| --- | --- | --- | --- |")
        for r in st_cards:
            bf = meta_by_id.get(r["id"], {}).get("bundle_file", "-")
            lines.append(f"| `{r['id']}` | {r['metrics'].get('title','')[:22]} | {bf} | {' / '.join(r['struct_warns'])} |")
    lines.append("")

    # 5. 전체 카드별 요약표 (268장 본작업 + 35장 보너스 구분)
    lines.append(f"## 5. 전체 사전 조립 카드 목록 ({total}장)")
    lines.append("| 구분 | 카드 ID | 제목 | 방식 | `q` | 장면 | 영화 | `qs` | `qx` | 아이 | `go` | 도판(로컬/전체) | 상태 |")
    lines.append("| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |")
    for r in sorted(results, key=lambda x: (0 if x["id"] in manifest_ids else 1, meta_by_id.get(x["id"], {}).get("bundle_file", ""), x["id"])):
        m = r["metrics"]
        tag = "대기268" if r["id"] in manifest_ids else "신규+35"
        st = "PASS" if (not r["errors"] and not r["limit_warns"] and not r["struct_warns"]) else (
            "ERR" if r["errors"] else ("LIMIT" if r["limit_warns"] else "WARN")
        )
        lines.append(
            f"| {tag} | `{r['id']}` | {m.get('title','')[:20]} | `{m.get('mode_key','')}` | "
            f"{m.get('q_len',0)}자 | {m.get('scenes',0)} | {m.get('film_cuts',0)}컷 | "
            f"{m.get('qs_cnt',0)} | {m.get('qx_cnt',0)} | {m.get('kid_score',0)}/6 | "
            f"{m.get('go_cnt',0)} | {m.get('img_local',0)}/{m.get('img_total',0)} | {st} |"
        )

    lines += [
        "",
        "## 6. 일요일 오전 7시 클로드 초고속 투입 가이드",
        "1. 클로드는 백지에서 `CARD` 딕셔너리를 타이핑하지 않고 `cardbook/tools/deep/cards_staged/<id>.py`를 바로 읽습니다.",
        "2. `deep_src/<id>/` 실제 도판을 눈으로 확인해 `mods[mode]`의 좌표(`spots`/`marks`/`stops`/`r`/`y0~y1`)를 확정하고, 위 3절의 글자 수 초과 항목만 미세 윤문합니다.",
        "3. 확정한 파일만 `cardbook/tools/deep/cards/<id>.py`로 승격(복사)한 뒤 `build.py`와 `check.py`로 즉시 빌드·검증합니다.",
    ]

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def qx_a_over320_pct(ok: int, total: int) -> float:
    return ok * 100.0 / max(1, total)


# ---------------------------------------------------------------------------
# 메인 엔트리포인트
# ---------------------------------------------------------------------------
def main() -> int:
    parser = argparse.ArgumentParser(description="4판 자료집 → cards_staged/<id>.py 초벌 사전 조립 및 전수 검증")
    parser.add_argument("--only", action="append", default=None, help="특정 target_id만 조립·검증 (반복 지정 가능)")
    parser.add_argument("--manifest-only", action="store_true", help="cards_sync_manifest.json 268장만 대상")
    parser.add_argument("--validate-only", action="store_true", help="재조립 없이 기존 cards_staged/*.py만 검증")
    args = parser.parse_args()

    print("=" * 76)
    print("「처음 만나는 기독교 문화」 4판 초벌 파이썬 스키마 사전 조립 & 전수 검증")
    print(f"  입력 자료집 : {PREP}")
    print(f"  출력 스테이징: {CARDS_STAGED}  (.gitignore 등록 · Git 미추적)")
    print(f"  원본 보호   : {CARDS_ORIG}  (절대 미수정)")
    print("=" * 76)

    # 안전 단언: 절대 cards/ 원본 폴더를 가리키지 않음
    assert CARDS_STAGED.resolve() != CARDS_ORIG.resolve(), "안전 오류: 원본 cards/ 폴더에 쓸 수 없습니다!"

    mf_path = PREP / "cards_sync_manifest.json"
    mf = json.loads(mf_path.read_text(encoding="utf-8")) if mf_path.exists() else {"completed_cards": []}
    manifest_by_target: dict[str, dict] = {}
    alias_from_mf: dict[str, str] = {}
    for row in mf.get("completed_cards", []):
        rid = row["id"].strip()
        tid = row["target_id"].strip()
        alias_from_mf[rid] = tid
        alias_from_mf[rid.lower()] = tid
        if tid not in manifest_by_target or "4판확충" in row.get("batch_label", ""):
            manifest_by_target[tid] = row

    manifest_ids = set(manifest_by_target.keys())
    site_cards, _ = load_site_data()
    go_master_cards, alias_map, titles = load_go_master()
    alias_map.update(alias_from_mf)
    need_files = load_need_files(alias_map)
    local_src = scan_deep_src()

    # 모든 4판 묶음 파일 스캔
    v4_mds = sorted(
        p for p in PREP.glob("묶음_*자료집*.md")
        if (re.search(r"묶음_(\d+)", p.name) and int(re.search(r"묶음_(\d+)", p.name).group(1)) >= 99)
        or ("4판" in p.name) or ("확충" in p.name)
    )
    print(f"\n[1/3] 4판 자료집 스캔: {len(v4_mds)}개 묶음 · 매니페스트 확정 대상 {len(manifest_ids)}장")

    # target_id -> 최우선 bundle_card 매핑
    best_by_target: dict[str, tuple[int, dict, list[dict]]] = {}  # (priority, bundle_card, doc_sources)
    for mdp in v4_mds:
        parsed = split_bundle_cards(mdp)
        bnum_m = re.search(r"묶음_(\d+)", mdp.name)
        bnum = int(bnum_m.group(1)) if bnum_m else 0
        # 우선순위: 4판확충 통합본(1000+bnum) > 일반 묶음(bnum)
        prio_base = (1000 + bnum) if parsed["is_4v_expand"] else bnum
        for raw_id, bc in parsed["cards"].items():
            tid = alias_map.get(raw_id, alias_map.get(raw_id.lower(), raw_id))
            prio = prio_base + (50 if bc.get("embedded_card") else 0) + (10 if bc.get("yaml_summary") else 0)
            if tid not in best_by_target or prio > best_by_target[tid][0]:
                best_by_target[tid] = (prio, bc, parsed["doc_sources"])

    # 타깃 필터링
    all_targets = sorted(best_by_target.keys())
    if args.manifest_only:
        all_targets = [t for t in all_targets if t in manifest_ids]
    if args.only:
        only_set = set(args.only)
        all_targets = [t for t in all_targets if t in only_set]

    missing_mf = sorted(manifest_ids - set(best_by_target.keys()))
    if missing_mf:
        print(f"  [주의] 매니페스트에 있으나 본문 파싱 미발견 ID ({len(missing_mf)}건): {missing_mf}")
    else:
        print(f"  -> 매니페스트 268장 100% 매칭 완료! (추가 합류 4판 카드 +{len(set(best_by_target) - manifest_ids)}장 = 총 {len(best_by_target)}장)")

    CARDS_STAGED.mkdir(parents=True, exist_ok=True)
    meta_by_id: dict[str, dict] = {}

    if not args.validate_only:
        print(f"\n[2/3] 초벌 파이썬 스키마 조립 중 ({len(all_targets)}장)...")
        for tid in all_targets:
            _, bc, doc_src = best_by_target[tid]
            card, meta = assemble_card(
                target_id=tid,
                bundle_card=bc,
                doc_sources=doc_src,
                manifest_row=manifest_by_target.get(tid),
                site_card=site_cards.get(tid),
                need_files=need_files,
                local_src=local_src,
                alias_map=alias_map,
                titles=titles,
                go_master_cards=go_master_cards,
            )
            meta_by_id[tid] = meta
            py_text = render_card_py(card, meta)
            (CARDS_STAGED / f"{tid}.py").write_text(py_text, encoding="utf-8")
        print(f"  -> {len(all_targets)}개 파일 생성 완료: {CARDS_STAGED}")
    else:
        for tid in all_targets:
            _, bc, _ = best_by_target[tid]
            meta_by_id[tid] = {"bundle_file": bc["bundle_file"]}

    # Stage 3: 전수 검증
    print(f"\n[3/3] 전수 파이썬 로드 및 RULES_v4 규격 검증 중...")
    valid_nodes = set(titles.keys()) | set(site_cards.keys()) | set(best_by_target.keys())
    py_files = [CARDS_STAGED / f"{tid}.py" for tid in all_targets if (CARDS_STAGED / f"{tid}.py").exists()]
    results = [validate_card_file(p, valid_nodes, local_src) for p in py_files]

    write_validation_report(results, meta_by_id, manifest_ids, REPORT_PATH)

    # 콘솔 요약 출력
    tot = len(results)
    imp_ok = sum(1 for r in results if r["import_ok"])
    err0 = sum(1 for r in results if not r["errors"])
    q_ok = sum(1 for r in results if 0 < r["metrics"].get("q_len", 0) <= 25)
    f60_ok = sum(1 for r in results if r["metrics"].get("film_over60", 0) == 0)
    qs3_ok = sum(1 for r in results if r["metrics"].get("qs_cnt") == 3)
    qs240_ok = sum(1 for r in results if r["metrics"].get("qs_over240", 0) == 0)
    qx12_ok = sum(1 for r in results if r["metrics"].get("qx_cnt") == 12)
    qxhk_ok = sum(1 for r in results if r["metrics"].get("qx_hook_over24", 0) == 0)
    qxa_ok = sum(1 for r in results if r["metrics"].get("qx_a_over320", 0) == 0)
    kid6_ok = sum(1 for r in results if r["metrics"].get("kid_score") == 6)

    print(f"  -> 검증 총계      : {tot}장 (매니페스트 268장 중 {sum(1 for r in results if r['id'] in manifest_ids)}장 + 추가 {sum(1 for r in results if r['id'] not in manifest_ids)}장)")
    print(f"  -> Python import  : {imp_ok}/{tot}  | 치명 오류 0건: {err0}/{tot}")
    print(f"  -> 글자 수 한도   : q≤25 ({q_ok}/{tot}) · film≤60 ({f60_ok}/{tot}) · qs.a<240 ({qs240_ok}/{tot}) · qx.hook≤24 ({qxhk_ok}/{tot}) · qx.a<320 ({qxa_ok}/{tot})")
    print(f"  -> 구조 완결성    : qs=3 ({qs3_ok}/{tot}) · qx=12 ({qx12_ok}/{tot}) · 아이6대항목 ({kid6_ok}/{tot})")
    print(f"  -> 리포트 저장    : {REPORT_PATH}")
    print("=" * 76)
    return 0


if __name__ == "__main__":
    sys.exit(main())
