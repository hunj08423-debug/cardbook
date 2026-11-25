#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""「처음 만나는 기독교 문화」 구글 드라이브 신규 추가분 원클릭 증분 동기화 도구 (sync_drive_delta.py)

역할:
  Christ.culture/drive_delta*.zip (또는 --zip 지정 파일)을 읽어 아래 3단계를 한 번에 실행합니다.
  ① 이미 prep/과 그림_받기/에 있는 동일 파일은 건너뛰고, 신규·갱신된 .docx·.xlsx만 추출해
     무손실 .md/.txt/.csv/.json으로 자동 복원합니다(외부 패키지 불필요 · 순수 표준 라이브러리).
  ② 새로 추가·갱신된 need_*.txt에서 deep_src/에 없는 이미지만 골라 그림_받기/safe_commons_batch_get.py로
     안전하게 자동 다운로드합니다.
  ③ cardbook/site/data/hub-graph.json과 양방향 go 마스터 매핑표(prep/go_master_map.md · .json)를
     즉시 최신화합니다. (신규 4판 자료집이 있으면 cards_staged/ 사전 조립도 자동 연동 가능)

절대 원칙:
  - 기존 cardbook/tools/deep/cards/ 원본 폴더는 일절 수정하지 않습니다(읽기 전용 참조만 수행).
  - site/data/index.json, site/data/ch-*.json, kit/build.py, kit/check.py를 수정하지 않습니다.

사용 예시:
  python cardbook/tools/sync_drive_delta.py
  python cardbook/tools/sync_drive_delta.py --zip Christ.culture_delta_1128.zip
  python cardbook/tools/sync_drive_delta.py --dry-run
  python cardbook/tools/sync_drive_delta.py --refresh-only
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import io
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import time
import urllib.parse
import zipfile
from xml.etree import ElementTree as ET

# ---------------------------------------------------------------------------
# 경로 설정 (cardbook/tools/sync_drive_delta.py 기준 자동 탐지)
# ---------------------------------------------------------------------------
TOOLS_DIR = Path(__file__).resolve().parent
REPO = TOOLS_DIR.parent                     # .../Christ.culture/cardbook
ROOT = REPO.parent                          # .../Christ.culture
SITE = REPO / "site"
SITE_DATA = SITE / "data"
DEEP_DIR = REPO / "tools" / "deep"
PREP = DEEP_DIR / "prep"
DUP_ARCHIVE = PREP / "_dup_archive"
CARDS_ORIG = DEEP_DIR / "cards"             # 절대 수정 금지 (읽기 전용)
CARDS_STAGED = DEEP_DIR / "cards_staged"
REPORTS_DIR = DEEP_DIR / "reports"
IMG_DL_DIR = ROOT / "그림_받기"
DEEP_SRC = ROOT / "deep_src"
SAFE_GET_PY = IMG_DL_DIR / "safe_commons_batch_get.py"
STATE_FILE = PREP / ".sync_drive_delta_state.json"

# ---------------------------------------------------------------------------
# 허브 그래프 메타 상수 (build_hub_data.py와 100% 호환 스키마)
# ---------------------------------------------------------------------------
CHAP_KO_TO_ID = {
    1: "christmas", 2: "easter", 3: "art", 4: "word",
    5: "abbey", 6: "east", 7: "reform", 8: "song",
    9: "story", 10: "screen", 11: "care", 12: "korea",
}

ERAS = [
    {"id": "ancient",  "t": "고대 · 초대교회",      "range": "1~4세기 (~400)",       "min": -1000, "max": 400},
    {"id": "medieval", "t": "비잔틴 · 중세",        "range": "5~14세기 (401~1399)",  "min": 401,   "max": 1399},
    {"id": "earlymod", "t": "르네상스 · 종교개혁",  "range": "15~17세기 (1400~1699)","min": 1400,  "max": 1699},
    {"id": "modern",   "t": "근대 · 세계 선교",     "range": "18~19세기 (1700~1899)","min": 1700,  "max": 1899},
    {"id": "contemp",  "t": "근현대 · 오늘",        "range": "20~21세기 (1900~)",    "min": 1900,  "max": 2100},
]

REGIONS = [
    {"id": "west_eu",    "t": "서유럽 · 알프스",         "sub": "독일·프랑스·영국·네덜란드·스위스·북유럽",      "x": 44, "y": 28},
    {"id": "med_rome",   "t": "이탈리아 · 이베리아",     "sub": "로마·볼로냐·피렌체·스페인·포르투갈",          "x": 42, "y": 42},
    {"id": "east_ortho", "t": "동유럽 · 발칸 · 코카서스", "sub": "그리스·콘스탄티노폴리스·러시아·조지아·아르메니아","x": 56, "y": 34},
    {"id": "mena_af",    "t": "성지 · 이집트 · 아프리카", "sub": "예루살렘·시나이·이집트·시리아·에티오피아",     "x": 55, "y": 54},
    {"id": "americas",   "t": "아메리카 · 대서양",       "sub": "미국·멕시코·과테말라·콜롬비아·페루",          "x": 21, "y": 45},
    {"id": "korea_asia", "t": "한반도 · 동아시아",       "sub": "서울·평양·강화·김제·만주·중국·일본",          "x": 80, "y": 40},
    {"id": "global",     "t": "보편 전통 · 여러 지역",   "sub": "전 세계 교회가 함께 나누는 절기·말·이야기",    "x": 68, "y": 68},
]

BEYOND_MAP = {
    "sci-meridian":     {"mod": "meridian", "preset": "bologna",     "badge": "실시간 자오선 햇빛 계산"},
    "lit-pantheon":     {"mod": "meridian", "preset": "pantheon",    "badge": "판테온 오큘러스 햇빛 계산"},
    "house-chapelle":   {"mod": "meridian", "preset": "chapelle",    "badge": "생트샤펠 태양 고도 시뮬레이터"},
    "house-sophia":     {"mod": "meridian", "preset": "sophia",      "badge": "하기아 소피아 40창 햇빛 계산"},
    "sf-sagrada":       {"mod": "meridian", "preset": "sagrada",     "badge": "사그라다 파밀리아 빛 고도"},
    "poly-braille":     {"mod": "braille",  "preset": "lux",         "badge": "6점 점자 직접 타각기"},
    "kor2-parkduseong": {"mod": "braille",  "preset": "hangul",      "badge": "훈맹정음 6점 점자 타각기"},
    "ob-argenteus":     {"mod": "braille",  "preset": "lux",         "badge": "손끝의 성경 · 6점 점자 체험"},
    "book-sinaiticus":  {"mod": "braille",  "preset": "lux",         "badge": "손끝의 성경 · 6점 점자 체험"},
    "wd-xmas":          {"mod": "braille",  "preset": "lux",         "badge": "기호에서 점자까지 · 타각 체험"},
    "epi2-schwibbogen": {"mod": "rotate",   "preset": "schwibbogen", "badge": "창안↔창밖 180° 빛·그림자 회전"},
    "craft-pyramid":    {"mod": "rotate",   "preset": "schwibbogen", "badge": "촛불 그림자·시점 회전"},
    "art2-conques":     {"mod": "rotate",   "preset": "conques",     "badge": "팀파눔 부조 촛불 각도 회전"},
    "ch-wieliczka":     {"mod": "rotate",   "preset": "wieliczka",   "badge": "암염 성당 빛·그림자 회전"},
    "cat-notredame":    {"mod": "rotate",   "preset": "notredame",   "badge": "석조 부조 촛불 입사각 회전"},
    "bet-door":         {"mod": "rotate",   "preset": "betdoor",     "badge": "돌문 결 촛불 각도 비추기"},
}

STATIC_ALIAS_MAP = {
    "ch-sainte": "house-chapelle",
    "arch2-wieliczka": "ch-wieliczka",
    "east-rila": "bal-rila",
    "east-gergeti": "geo-gergeti",
    "east-stantony": "egy-anthony",
    "east-sinai": "egy-sinai",
    "mon-Subiaco": "mon4-subiacospeco",
    "mon-subiaco": "mon4-subiacospeco",
    "mon3-stgall": "mon-stgall",
    "mon5-melklibrary": "mon-melk",
    "mon5-escolania": "mar-montserrat",
    "bk5-argenteus": "ob-argenteus",
    "mus4-foundling": "or-messiah",
    "mus3-mendelssohn": "or-matthew",
    "mus3-pieta": "or-gloria",
    "kor9-ross": "kb-ross",
    "kor8-bibleship": "kb-lee",
    "kor8-jodeoksam": "kch-geumsan",
    "kor8-cheongna": "kch-cheongna",
    "east3-gelati": "geo-gelati",
    "east3-studenica": "bal-studenica",
    "east4-khachkar": "arm-khachkar",
    "art3-brancacci": "ren-brancacci",
    "mus3-lutherhymn": "lu-burg",
    "mus3-wesleyhymn": "wes-charles",
    "ref3-bethlehemchapel": "abb-bethlehem",
    "kor12-christianmuseum": "km-soongsil",
    "pil2-labyrinth": "mon-labyrinth",
}

CURATED_ANCHORS = [
    ("poly-braille", "kor2-parkduseong", "1926년 송암 박두성의 한글 점자 『훈맹정음』으로 가기"),
    ("poly-braille", "ob-argenteus", "보랏빛 양피지 위 은 글씨 「은 성경」으로 가기"),
    ("sci-meridian", "lit-pantheon", "로마 판테온 오큘러스 오순절 장미 꽃비로 가기"),
    ("sci-meridian", "house-chapelle", "빛으로 세운 유리 성서 「생트샤펠」로 가기"),
    ("sci-meridian", "adv-calendar", "날짜를 세며 성탄을 기다리는 「대림절 달력」으로 가기"),
    ("epi2-schwibbogen", "craft-pyramid", "에르츠산맥 광부들의 「성탄 피라미드」로 가기"),
    ("epi2-schwibbogen", "ev-candle", "창가에 촛불을 켜 두는 성탄 전야로 가기"),
    ("art2-conques", "cat-notredame", "파리 「노트르담 대성당」 조각과 장미창으로 가기"),
    ("art2-conques", "art-beaune", "본 구빈원 「최후의 심판」 제단화로 가기"),
    ("ch-wieliczka", "house-lalibela", "통바위를 위에서 아래로 깎아 내린 「랄리벨라 암굴 교회」로 가기"),
]


# ---------------------------------------------------------------------------
# 공통 유틸리티
# ---------------------------------------------------------------------------
def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def normalize_text(text: str) -> str:
    return text.replace("\r\n", "\n").replace("\r", "\n")


def write_if_changed(dest: Path, content: str | bytes, dry_run: bool = False) -> str:
    """파일이 없거나 내용이 바뀌었을 때만 저장하고 상태('new'|'updated'|'skipped') 반환."""
    raw = content.encode("utf-8") if isinstance(content, str) else content
    if dest.exists():
        try:
            if sha256_file(dest) == sha256_bytes(raw):
                return "skipped"
            status = "updated"
        except Exception:
            status = "updated"
    else:
        status = "new"

    if not dry_run:
        dest.parent.mkdir(parents=True, exist_ok=True)
        tmp = dest.with_name(dest.name + ".tmp")
        tmp.write_bytes(raw)
        os.replace(tmp, dest)
    return status


def load_sync_state() -> dict:
    if STATE_FILE.exists():
        try:
            return json.loads(STATE_FILE.read_text(encoding="utf-8"))
        except Exception:
            pass
    return {"version": 1, "entries": {}, "last_run": ""}


def save_sync_state(state: dict, dry_run: bool = False) -> None:
    if dry_run:
        return
    state["last_run"] = time.strftime("%Y-%m-%dT%H:%M:%S%z")
    PREP.mkdir(parents=True, exist_ok=True)
    STATE_FILE.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding="utf-8")


# ---------------------------------------------------------------------------
# 순수 표준 라이브러리 무손실 DOCX → Markdown / Text 복원기
# ---------------------------------------------------------------------------
W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
R_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
REL_NS = "http://schemas.openxmlformats.org/package/2006/relationships"
W = f"{{{W_NS}}}"
R = f"{{{R_NS}}}"


def _parse_docx_rels(dz: zipfile.ZipFile) -> dict[str, str]:
    rels: dict[str, str] = {}
    if "word/_rels/document.xml.rels" not in dz.namelist():
        return rels
    root = ET.fromstring(dz.read("word/_rels/document.xml.rels"))
    for rel in root.findall(f"{{{REL_NS}}}Relationship"):
        rid = rel.attrib.get("Id", "")
        target = rel.attrib.get("Target", "")
        if rid and target:
            rels[rid] = target
    return rels


def _parse_docx_heading_styles(dz: zipfile.ZipFile) -> dict[str, int]:
    """styles.xml에서 Heading/Title 스타일 ID → 마크다운 헤딩 레벨(1~6) 매핑."""
    mapping: dict[str, int] = {
        "Title": 1, "Heading1": 1, "Heading2": 2, "Heading3": 3,
        "Heading4": 4, "Heading5": 5, "Heading6": 6,
    }
    if "word/styles.xml" not in dz.namelist():
        return mapping
    try:
        root = ET.fromstring(dz.read("word/styles.xml"))
        for st in root.findall(f"{W}style"):
            sid = st.attrib.get(f"{W}styleId", "")
            name_el = st.find(f"{W}name")
            sname = (name_el.attrib.get(f"{W}val", "") if name_el is not None else "") or sid
            m = re.match(r"heading\s*([1-6])", sname, re.I)
            if m:
                mapping[sid] = int(m.group(1))
            elif sname.lower() == "title":
                mapping[sid] = 1
            else:
                ppr = st.find(f"{W}pPr")
                ol = ppr.find(f"{W}outlineLvl") if ppr is not None else None
                if ol is not None:
                    val = ol.attrib.get(f"{W}val", "")
                    if val.isdigit() and int(val) < 6:
                        mapping[sid] = int(val) + 1
    except Exception:
        pass
    return mapping


def _extract_run_text(run_el: ET.Element, in_table: bool = False) -> str:
    parts: list[str] = []
    for child in run_el:
        tag = child.tag
        if tag == f"{W}t":
            parts.append(child.text or "")
        elif tag == f"{W}tab":
            parts.append("    ")
        elif tag in (f"{W}br", f"{W}cr"):
            parts.append("<br>" if in_table else "\n")
    return "".join(parts)


def _extract_para_text(p_el: ET.Element, rels: dict[str, str], preserve_links: bool = True, in_table: bool = False) -> str:
    parts: list[str] = []
    for child in p_el:
        tag = child.tag
        if tag == f"{W}r":
            parts.append(_extract_run_text(child, in_table=in_table))
        elif tag == f"{W}hyperlink":
            rid = child.attrib.get(f"{R}id", "")
            url = rels.get(rid, "")
            label = "".join(_extract_run_text(r, in_table=in_table) for r in child.findall(f"{W}r")).strip()
            if preserve_links and url and label:
                if label == url or label.startswith("http://") or label.startswith("https://"):
                    parts.append(url)
                elif f"({url})" in label:
                    parts.append(label)
                else:
                    parts.append(f"[{label}]({url})")
            elif label:
                parts.append(label)
            elif url:
                parts.append(url)
        elif tag == f"{W}smartTag" or tag == f"{W}sdt":
            for r in child.findall(f".//{W}r"):
                parts.append(_extract_run_text(r, in_table=in_table))
    return "".join(parts)


def docx_bytes_to_markdown(raw_bytes: bytes, plain_text: bool = False) -> str:
    """DOCX 바이트를 무손실 Markdown(또는 plain_text=True 시 순수 텍스트)으로 복원."""
    with zipfile.ZipFile(io.BytesIO(raw_bytes)) as dz:
        rels = _parse_docx_rels(dz)
        style_levels = _parse_docx_heading_styles(dz)
        doc_xml = dz.read("word/document.xml")

    root = ET.fromstring(doc_xml)
    body = root.find(f"{W}body")
    if body is None:
        return ""

    out_lines: list[str] = []
    for child in body:
        if child.tag == f"{W}p":
            txt = _extract_para_text(child, rels, preserve_links=not plain_text, in_table=False).rstrip()
            if not txt.strip():
                if out_lines and out_lines[-1] != "":
                    out_lines.append("")
                continue

            if plain_text:
                out_lines.append(txt)
                continue

            # 헤딩 / 목록 판별
            ppr = child.find(f"{W}pPr")
            pstyle = ""
            ilvl: int | None = None
            has_num = False
            if ppr is not None:
                ps = ppr.find(f"{W}pStyle")
                if ps is not None:
                    pstyle = ps.attrib.get(f"{W}val", "")
                np = ppr.find(f"{W}numPr")
                if np is not None:
                    has_num = True
                    lv = np.find(f"{W}ilvl")
                    ilvl = int(lv.attrib.get(f"{W}val", "0")) if (lv is not None and lv.attrib.get(f"{W}val", "").isdigit()) else 0

            h_lvl = style_levels.get(pstyle, 0)
            stripped = txt.lstrip()
            if h_lvl > 0 and not stripped.startswith("#"):
                out_lines.append(f"{'#' * h_lvl} {stripped}")
            elif has_num and not re.match(r"^(?:[-*•]|\d+[.)])\s", stripped):
                indent = "  " * min(ilvl or 0, 4)
                out_lines.append(f"{indent}- {stripped}")
            else:
                out_lines.append(txt)

        elif child.tag == f"{W}tbl":
            rows: list[list[str]] = []
            for tr in child.findall(f"{W}tr"):
                row_cells: list[str] = []
                for tc in tr.findall(f"{W}tc"):
                    cell_paras = []
                    for p in tc.findall(f"{W}p"):
                        pt = _extract_para_text(p, rels, preserve_links=not plain_text, in_table=True).strip()
                        if pt:
                            cell_paras.append(pt)
                    cell_txt = "<br>".join(cell_paras) if not plain_text else " ".join(cell_paras)
                    cell_txt = cell_txt.replace("|", r"\|")
                    row_cells.append(cell_txt)
                if any(c.strip() for c in row_cells):
                    rows.append(row_cells)

            if not rows:
                continue
            if plain_text:
                for r in rows:
                    out_lines.append("\t".join(r))
                out_lines.append("")
                continue

            ncols = max(len(r) for r in rows)
            norm_rows = [r + [""] * (ncols - len(r)) for r in rows]
            if out_lines and out_lines[-1] != "":
                out_lines.append("")
            out_lines.append("| " + " | ".join(norm_rows[0]) + " |")
            out_lines.append("| " + " | ".join(["---"] * ncols) + " |")
            for r in norm_rows[1:]:
                out_lines.append("| " + " | ".join(r) + " |")
            out_lines.append("")

    # 연속 빈 줄 정리 (최대 1줄)
    cleaned: list[str] = []
    for ln in out_lines:
        if ln == "" and (not cleaned or cleaned[-1] == ""):
            continue
        cleaned.append(ln)
    return "\n".join(cleaned).strip() + "\n"


def clean_need_text(raw_text: str) -> str:
    """Google Docs에서 추출한 need_*.txt의 이스케이프 기호를 정제해 표준 포맷으로 복원."""
    lines: list[str] = []
    for raw_ln in normalize_text(raw_text).splitlines():
        ln = raw_ln.strip()
        if not ln:
            if lines and lines[-1] != "":
                lines.append("")
            continue
        if ln.startswith("#"):
            lines.append(ln)
            continue
        # 마크다운 코드펜스나 백틱 제거
        if ln.startswith("```"):
            continue
        ln = ln.strip("`").strip()
        # Google Docs 마크다운 이스케이프 복원
        ln = ln.replace(r"\_", "_").replace(r"\-", "-").replace(r"\(", "(").replace(r"\)", ")")
        lines.append(ln)
    return "\n".join(lines).strip() + "\n"


# ---------------------------------------------------------------------------
# 순수 표준 라이브러리 무손실 XLSX → CSV + JSON 복원기
# ---------------------------------------------------------------------------
X_NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
X = f"{{{X_NS}}}"


def _col_letters_to_idx(col_ref: str) -> int:
    m = re.match(r"([A-Z]+)", col_ref.upper())
    if not m:
        return 0
    idx = 0
    for ch in m.group(1):
        idx = idx * 26 + (ord(ch) - ord("A") + 1)
    return idx - 1


def xlsx_bytes_to_data(raw_bytes: bytes, filename: str) -> dict:
    """XLSX 바이트를 기존 prep/*.json과 100% 동일한 구조로 복원."""
    with zipfile.ZipFile(io.BytesIO(raw_bytes)) as xz:
        # 1) Shared strings
        shared: list[str] = []
        if "xl/sharedStrings.xml" in xz.namelist():
            sroot = ET.fromstring(xz.read("xl/sharedStrings.xml"))
            for si in sroot.findall(f"{X}si"):
                txt = "".join(t.text or "" for t in si.findall(f".//{X}t"))
                shared.append(txt)

        # 2) Sheet rels
        sheet_targets: dict[str, str] = {}
        if "xl/_rels/workbook.xml.rels" in xz.namelist():
            rroot = ET.fromstring(xz.read("xl/_rels/workbook.xml.rels"))
            for rel in rroot.findall(f"{{{REL_NS}}}Relationship"):
                rid = rel.attrib.get("Id", "")
                tgt = rel.attrib.get("Target", "").lstrip("/")
                if not tgt.startswith("xl/"):
                    tgt = "xl/" + tgt
                sheet_targets[rid] = tgt

        # 3) Workbook sheet order
        wb_root = ET.fromstring(xz.read("xl/workbook.xml"))
        sheets_meta: list[tuple[str, str]] = []
        for idx, sh in enumerate(wb_root.findall(f".//{X}sheet"), 1):
            sname = sh.attrib.get("name", f"Sheet{idx}")
            rid = sh.attrib.get(f"{R}id", "")
            tgt = sheet_targets.get(rid, f"xl/worksheets/sheet{idx}.xml")
            sheets_meta.append((sname, tgt))

        sheets_out: dict[str, dict] = {}
        for sname, tgt in sheets_meta:
            if tgt not in xz.namelist():
                continue
            ws_root = ET.fromstring(xz.read(tgt))
            raw_rows: list[list[str]] = []
            max_cols = 0
            for row_el in ws_root.findall(f".//{X}sheetData/{X}row"):
                row_map: dict[int, str] = {}
                cur_col = 0
                for c_el in row_el.findall(f"{X}c"):
                    cref = c_el.attrib.get("r", "")
                    col_i = _col_letters_to_idx(cref) if cref else cur_col
                    cur_col = col_i + 1
                    ctype = c_el.attrib.get("t", "")
                    val = ""
                    if ctype == "s":
                        v_el = c_el.find(f"{X}v")
                        if v_el is not None and v_el.text is not None and v_el.text.isdigit():
                            si_i = int(v_el.text)
                            val = shared[si_i] if 0 <= si_i < len(shared) else ""
                    elif ctype == "inlineStr":
                        val = "".join(t.text or "" for t in c_el.findall(f".//{X}t"))
                    elif ctype == "b":
                        v_el = c_el.find(f"{X}v")
                        val = "TRUE" if (v_el is not None and v_el.text == "1") else "FALSE"
                    else:
                        v_el = c_el.find(f"{X}v")
                        if v_el is not None and v_el.text is not None:
                            val = v_el.text
                    row_map[col_i] = val
                if row_map:
                    row_len = max(row_map.keys()) + 1
                    max_cols = max(max_cols, row_len)
                    row_arr = [row_map.get(i, "") for i in range(row_len)]
                    if any(x.strip() for x in row_arr):
                        raw_rows.append(row_arr)

            # 열 길이 정규화
            norm_rows = [r + [""] * (max_cols - len(r)) for r in raw_rows]
            headers = norm_rows[0] if norm_rows else []
            records = []
            for r in norm_rows[1:]:
                rec = {}
                for h, v in zip(headers, r):
                    if h:
                        rec[h] = v
                records.append(rec)

            sheets_out[sname] = {
                "row_count": len(norm_rows),
                "headers": headers,
                "records": records,
                "raw_rows": norm_rows,
            }

    return {"file": filename, "sheets": sheets_out}


def sheet_rows_to_csv_bytes(raw_rows: list[list[str]]) -> bytes:
    buf = io.StringIO()
    writer = csv.writer(buf, lineterminator="\r\n")
    for r in raw_rows:
        writer.writerow(r)
    return buf.getvalue().encode("utf-8-sig")


# ---------------------------------------------------------------------------
# Stage ①: 드라이브 ZIP 증분 추출 및 무손실 복원
# ---------------------------------------------------------------------------
def is_duplicate_or_trash(basename: str) -> bool:
    if basename.startswith(("~$", ".", "__")):
        return True
    if "[폐기_초안]" in basename or re.search(r"\(\d+\)\.(?:docx|xlsx|md|txt)$", basename):
        return True
    return False


def normalize_docx_target_name(basename: str) -> tuple[str, Path, bool]:
    """DOCX 파일명을 (대상 파일명, 대상 폴더, is_need_txt)로 정규화."""
    # 예: need_148.txt.docx -> need_148.txt (그림_받기)
    # 예: need_157.docx -> need_157.txt (그림_받기)
    # 예: 묶음_148_자료집.md.docx -> 묶음_148_자료집.md (prep)
    # 예: 00_클로드_인계_통합패키지_안내서.docx -> 00_클로드_인계_통합패키지_안내서.md (prep)
    stem = basename[:-5] if basename.lower().endswith(".docx") else basename
    if re.match(r"^need_", stem, re.I):
        if not stem.lower().endswith(".txt"):
            stem = re.sub(r"\.md$", "", stem, flags=re.I) + ".txt"
        return stem, IMG_DL_DIR, True
    if stem.lower().endswith(".md"):
        return stem, PREP, False
    if stem.lower().endswith(".txt"):
        return stem, PREP, False
    return stem + ".md", PREP, False


def process_zip_stream(
    zfile: zipfile.ZipFile,
    zip_label: str,
    state: dict,
    stats: dict,
    touched_needs: set[Path],
    touched_bundles: set[Path],
    dry_run: bool = False,
    force: bool = False,
    depth: int = 0,
) -> None:
    entries_state: dict = state.setdefault("entries", {})

    for info in zfile.infolist():
        if info.is_dir():
            continue
        inner_path = info.filename.replace("\\", "/")
        if "__MACOSX/" in inner_path or "/." in inner_path:
            continue
        basename = inner_path.rsplit("/", 1)[-1]
        if not basename or basename.startswith("~$"):
            continue

        ext = Path(basename).suffix.lower()

        # 중첩 ZIP 처리 (그림_미리받기_패키지_*.zip 등 · 최대 깊이 2)
        if ext == ".zip" and depth < 2:
            if any(k in basename for k in ("미리받기", "동기화", "패키지", "delta", "델타")):
                try:
                    sub_bytes = zfile.read(info)
                    with zipfile.ZipFile(io.BytesIO(sub_bytes)) as sub_z:
                        process_zip_stream(
                            sub_z, f"{zip_label}!{basename}", state, stats,
                            touched_needs, touched_bundles, dry_run=dry_run, force=force, depth=depth + 1,
                        )
                except Exception as ex:
                    stats["errors"].append(f"중첩 ZIP 오류 ({basename}): {ex}")
            continue

        # 중복/폐기 초안 아카이브 격리
        if is_duplicate_or_trash(basename):
            stats["archived_dups"] += 1
            continue

        raw_bytes = zfile.read(info)
        src_hash = sha256_bytes(raw_bytes)
        state_key = f"{basename}"

        # 1) DOCX 무손실 복원
        if ext == ".docx":
            out_name, out_dir, is_need = normalize_docx_target_name(basename)
            dest = out_dir / out_name
            prev = entries_state.get(state_key)
            if not force and prev and prev.get("src_sha256") == src_hash and dest.exists():
                stats["skipped"] += 1
                continue

            try:
                if is_need:
                    txt = clean_need_text(docx_bytes_to_markdown(raw_bytes, plain_text=True))
                    res = write_if_changed(dest, txt, dry_run=dry_run)
                    if res in ("new", "updated"):
                        touched_needs.add(dest)
                else:
                    md = docx_bytes_to_markdown(raw_bytes, plain_text=False)
                    res = write_if_changed(dest, md, dry_run=dry_run)
                    if res in ("new", "updated") and re.match(r"^묶음_.*자료집.*\.md$", out_name):
                        touched_bundles.add(dest)
                    # 원본카드정보는 .txt 병행 복원 (기존 prep/ 규칙 유지)
                    if "원본카드정보" in out_name and out_name.endswith(".md"):
                        txt_plain = docx_bytes_to_markdown(raw_bytes, plain_text=True)
                        write_if_changed(out_dir / (out_name[:-3] + ".txt"), txt_plain, dry_run=dry_run)
                    # 기준서 4판 DOCX는 tools/deep/RULES_v4.docx에도 최신 동기화
                    if "깊은_카드_제작_기준서_4판" in basename:
                        write_if_changed(DEEP_DIR / "RULES_v4.docx", raw_bytes, dry_run=dry_run)

                stats[res] += 1
                if res != "skipped":
                    stats["changed_files"].append(f"[{res.upper()}] {dest.relative_to(ROOT)}")
                entries_state[state_key] = {
                    "src_sha256": src_hash,
                    "target": str(dest.relative_to(ROOT)),
                    "source_zip": zip_label,
                    "synced_at": time.strftime("%Y-%m-%dT%H:%M:%S"),
                }
            except Exception as ex:
                stats["errors"].append(f"DOCX 복원 실패 ({basename}): {ex}")

        # 2) XLSX 무손실 복원 (.xlsx + .csv + .json)
        elif ext == ".xlsx":
            stem = Path(basename).stem
            dest_xlsx = PREP / basename
            dest_json = PREP / f"{stem}.json"
            dest_csv = PREP / f"{stem}.csv"
            prev = entries_state.get(state_key)
            if not force and prev and prev.get("src_sha256") == src_hash and dest_json.exists() and dest_csv.exists():
                stats["skipped"] += 1
                continue

            try:
                data = xlsx_bytes_to_data(raw_bytes, basename)
                r1 = write_if_changed(dest_xlsx, raw_bytes, dry_run=dry_run)
                r2 = write_if_changed(dest_json, json.dumps(data, ensure_ascii=False, indent=2), dry_run=dry_run)
                sheets = list(data["sheets"].items())
                r3 = "skipped"
                if sheets:
                    r3 = write_if_changed(dest_csv, sheet_rows_to_csv_bytes(sheets[0][1]["raw_rows"]), dry_run=dry_run)
                    if len(sheets) > 1:
                        for s_idx, (sname, sdata) in enumerate(sheets[1:], 2):
                            safe_sn = re.sub(r'[\\/:*?"<>|]+', "_", sname)
                            write_if_changed(PREP / f"{stem}_{s_idx}_{safe_sn}.csv", sheet_rows_to_csv_bytes(sdata["raw_rows"]), dry_run=dry_run)

                res = "new" if "new" in (r1, r2, r3) else ("updated" if "updated" in (r1, r2, r3) else "skipped")
                stats[res] += 1
                if res != "skipped":
                    stats["changed_files"].append(f"[{res.upper()}] {dest_json.relative_to(ROOT)} (+csv/xlsx)")
                entries_state[state_key] = {
                    "src_sha256": src_hash,
                    "target": str(dest_json.relative_to(ROOT)),
                    "source_zip": zip_label,
                    "synced_at": time.strftime("%Y-%m-%dT%H:%M:%S"),
                }
            except Exception as ex:
                stats["errors"].append(f"XLSX 복원 실패 ({basename}): {ex}")

        # 3) 직접 포함된 .txt / .md / .json / .csv (예: 중첩 동기화 패키지)
        elif ext in (".txt", ".md", ".json", ".csv"):
            if re.match(r"^need_.*\.txt$", basename, re.I):
                dest = IMG_DL_DIR / basename
                txt = clean_need_text(raw_bytes.decode("utf-8-sig", errors="replace"))
                res = write_if_changed(dest, txt, dry_run=dry_run)
                if res in ("new", "updated"):
                    touched_needs.add(dest)
            elif basename in ("cards_sync_manifest.json", "Antigravity_클로드_동기화_브리핑_완전판.md") or ext in (".md", ".json", ".csv"):
                dest = PREP / basename
                res = write_if_changed(dest, raw_bytes, dry_run=dry_run)
                if res in ("new", "updated") and re.match(r"^묶음_.*자료집.*\.md$", basename):
                    touched_bundles.add(dest)
            else:
                continue

            stats[res] += 1
            if res != "skipped":
                stats["changed_files"].append(f"[{res.upper()}] {dest.relative_to(ROOT)}")
            entries_state[state_key] = {
                "src_sha256": src_hash,
                "target": str(dest.relative_to(ROOT)),
                "source_zip": zip_label,
                "synced_at": time.strftime("%Y-%m-%dT%H:%M:%S"),
            }


# ---------------------------------------------------------------------------
# Stage ②: 신규 need_*.txt에서 deep_src/ 누락 이미지만 선별 안전 다운로드
# ---------------------------------------------------------------------------
def clean_file_title(raw_title: str) -> str:
    t = raw_title.strip()
    t = t.replace(r"\_", "_").replace(r"\-", "-").replace(r"\(", "(").replace(r"\)", ")")
    t = urllib.parse.unquote(t)
    if not t.lower().startswith("file:"):
        t = "File:" + t
    else:
        t = "File:" + t[5:].strip()
    return t


def safe_local_filename(commons_title: str) -> str:
    name = commons_title[5:] if commons_title.lower().startswith("file:") else commons_title
    name = name.strip().replace(" ", "_")
    for bad in ['<', '>', ':', '"', '/', '\\', '|', '?', '*']:
        name = name.replace(bad, "_")
    return name


def image_exists_in_deep_src(cid: str, ftitle: str) -> bool:
    card_dir = DEEP_SRC / cid
    if not card_dir.is_dir():
        return False
    local_name = safe_local_filename(ftitle)
    candidates = [
        card_dir / local_name,
        card_dir / (Path(local_name).stem + ".jpg"),
        card_dir / (Path(local_name).stem + ".jpeg"),
        card_dir / (Path(local_name).stem + ".png"),
        card_dir / (Path(local_name).stem + ".webp"),
    ]
    for p in candidates:
        if p.is_file() and p.stat().st_size > 0:
            return True
    return False


def collect_missing_images(need_files: list[Path]) -> tuple[int, int, list[tuple[str, str]]]:
    """need_*.txt 목록에서 deep_src/에 없는 (cid, File:...)만 중복 없이 추출."""
    total = 0
    have = 0
    missing: list[tuple[str, str]] = []
    seen_pairs: set[tuple[str, str]] = set()

    for nf in sorted(need_files):
        if not nf.exists():
            continue
        for raw_ln in nf.read_text(encoding="utf-8-sig", errors="replace").splitlines():
            ln = raw_ln.strip()
            if not ln or ln.startswith("#"):
                continue
            m = re.match(r"^([A-Za-z0-9_-]+)\s+(File:.+)$", ln, re.I)
            if not m:
                continue
            cid = m.group(1).strip()
            ftitle = clean_file_title(m.group(2))
            pair = (cid, ftitle)
            if pair in seen_pairs:
                continue
            seen_pairs.add(pair)
            total += 1
            # 별칭 대상 폴더에 이미 있는지도 확인
            alias_cid = STATIC_ALIAS_MAP.get(cid)
            if image_exists_in_deep_src(cid, ftitle) or (alias_cid and image_exists_in_deep_src(alias_cid, ftitle)):
                have += 1
            else:
                missing.append(pair)
    return total, have, missing


def run_incremental_image_download(
    need_files: list[Path],
    delay: float = 1.8,
    dry_run: bool = False,
    skip_download: bool = False,
) -> dict:
    total, have, missing = collect_missing_images(need_files)
    summary = {"need_files": len(need_files), "total": total, "already_have": have, "missing": len(missing), "ran_downloader": False}
    print(f"\n[2/3] 도판 누락 점검 ({len(need_files)}개 need 파일): 전체 {total}건 중 보유 {have}건 건너뜀 / 누락 {len(missing)}건")

    if not missing:
        print("  -> 누락 이미지 0건! 다운로더 호출을 건너뜁니다.")
        return summary

    delta_plan = IMG_DL_DIR / "_need_delta_missing.txt"
    plan_lines = [
        f"# sync_drive_delta.py 자동 생성 누락 도판 목록 ({time.strftime('%Y-%m-%d %H:%M:%S')})",
        f"# 대상 need 파일: {', '.join(p.name for p in sorted(need_files))}",
        f"# 누락 대상: {len(missing)}건 (기존 보유 {have}건 제외)",
        "",
    ] + [f"{cid} {ft}" for cid, ft in missing]

    if not dry_run:
        IMG_DL_DIR.mkdir(parents=True, exist_ok=True)
        delta_plan.write_text("\n".join(plan_lines) + "\n", encoding="utf-8")

    if dry_run or skip_download:
        print(f"  -> {'[DRY-RUN]' if dry_run else '[SKIP-DOWNLOAD]'} 누락 목록 {len(missing)}건 확인 완료 (다운로드 생략)")
        return summary

    if not SAFE_GET_PY.exists():
        print(f"  [경고] 안전 다운로더를 찾을 수 없습니다: {SAFE_GET_PY}")
        return summary

    cmd = [
        sys.executable,
        str(SAFE_GET_PY),
        "--plan-file", str(delta_plan),
        "--out-dir", str(DEEP_SRC),
        "--delay", str(delay),
    ]
    print(f"  -> 안전 다운로더 실행: {' '.join(cmd)}")
    proc = subprocess.run(cmd, check=False)
    summary["ran_downloader"] = True
    summary["downloader_rc"] = proc.returncode
    return summary


# ---------------------------------------------------------------------------
# Stage ③: hub-graph.json 및 양방향 go 마스터 매핑표 즉시 최신화
# ---------------------------------------------------------------------------
def parse_year(texts: list[str], ch_id: str = "") -> tuple[int, str]:
    blob = " · ".join(t for t in texts if t)
    if not blob:
        return (1890 if ch_id == "korea" else 1500), ""
    m_bc = re.search(r"기원전\s*(\d{1,4})\s*년", blob)
    if m_bc:
        y = -int(m_bc.group(1))
        return y, f"기원전 {abs(y)}년"
    m_bcc = re.search(r"기원전\s*(\d{1,2})\s*세기", blob)
    if m_bcc:
        c = int(m_bcc.group(1))
        return -(c * 100 - 50), f"기원전 {c}세기"
    years = [int(m.group(1)) for m in re.finditer(r"(?<!\d)([1-9]\d{2}|1\d{3}|20[0-2]\d)\s*년?", blob)]
    valid_y = [y for y in years if 60 <= y <= 2026]
    if valid_y:
        non_cite = [y for y in valid_y if y < 2024] or valid_y
        y0 = non_cite[0]
        return y0, f"{y0}년"
    m_c = re.search(r"(?<!\d)([1-9]|1\d|20|21)\s*세기", blob)
    if m_c:
        c = int(m_c.group(1))
        return (c - 1) * 100 + 50, f"{c}세기"
    defaults = {
        "christmas": (1600, "전통 절기"), "easter": (1200, "전통 전례"),
        "art": (1450, "중세·르네상스"), "word": (450, "고대·중세 사본"),
        "abbey": (1250, "중세 성당·수도원"), "east": (1050, "동방 교회 전통"),
        "reform": (1550, "16~17세기"), "song": (1740, "18세기 성악·찬송"),
        "story": (1880, "근현대 문학"), "screen": (1995, "현대 영화·놀이"),
        "care": (1890, "근현대 증언"), "korea": (1905, "개화기·근현대 한국"),
    }
    return defaults.get(ch_id, (1500, ""))


def era_of(year: int) -> str:
    for e in ERAS:
        if e["min"] <= year <= e["max"]:
            return e["id"]
    return "contemp" if year > 1900 else "ancient"


def parse_region(texts: list[str], ch_id: str = "") -> str:
    blob = " ".join(t for t in texts if t)
    if ch_id == "korea" or any(k in blob for k in ("한국", "대한민국", "조선", "서울", "평양", "강화", "김제", "익산", "대구", "연세대", "전주", "광주", "부산", "원산", "의주", "만주", "서간도", "북간도", "제중원", "숭실", "배재", "이화", "양화진", "안동", "거창", "태백", "신안", "정주", "오산", "박두성", "훈맹정음", "이수정", "언더우드", "윤동주", "김기창", "이남규", "김준근", "옥한흠", "밀양")):
        return "korea_asia"
    if any(k in blob for k in ("일본", "나가사키", "도쿄", "홋카이도", "중국", "베이징", "시안", "둔황", "대만", "아시아", "와타나베", "엔도", "미우라", "푸런")):
        return "korea_asia"
    if any(k in blob for k in ("미국", "멕시코", "과테말라", "안티구아", "콜롬비아", "페루", "쿠스코", "브라질", "아메리카", "캐나다", "하와이", "몰로카이", "보스턴", "매사추세츠", "위스콘신", "샌프란시스코", "뉴욕", "시카고", "오자크", "과달루페", "포사다스")):
        return "americas"
    if any(k in blob for k in ("예루살렘", "베들레헴", "나사렛", "사해", "쿰란", "시나이", "이집트", "알렉산드리아", "카이로", "콥트", "와디", "옥시링쿠스", "에티오피아", "랄리벨라", "악숨", "곤다르", "타나", "시리아", "마알룰라", "안티오키아", "레바논", "카디샤", "마론", "요르단", "마다바", "알레포", "유프라테스", "두라", "아프리카", "탄자니아", "마콘데", "콩고", "리빙스턴")):
        return "mena_af"
    if any(k in blob for k in ("그리스", "아토스", "메테오라", "파트모스", "콘스탄티노폴리스", "이스탄불", "비잔틴", "소피아", "러시아", "모스크바", "상트페테르부르크", "우크라이나", "폴란드", "크라쿠프", "비엘리치카", "야스나", "체스", "불가리아", "릴라", "보야나", "세르비아", "스투데니차", "데차니", "오흐리드", "루마니아", "보로네츠", "마라무레슈", "조지아", "므츠헤타", "겔라티", "게르게티", "바르지아", "아르메니아", "게가르드", "하흐파트", "타테브", "키프로스", "발칸", "슬라브", "정교회")):
        return "east_ortho"
    if any(k in blob for k in ("이탈리아", "로마", "바티칸", "볼로냐", "피렌체", "라벤나", "밀라노", "나폴리", "베네치아", "아시시", "그레초", "몬테카시노", "수비아코", "오르비에토", "시칠리아", "몬레알레", "스페인", "세비야", "톨레도", "바르셀로나", "사그라다", "몬세라트", "산티아고", "아빌라", "만레사", "포르투갈", "파티마")):
        return "med_rome"
    if any(k in blob for k in ("독일", "드레스덴", "뉘른베르크", "라우샤", "에르츠", "아우크스부르크", "마인츠", "비텐베르크", "라이프치히", "보름스", "아헨", "쾰른", "오토보이렌", "비스", "오버아머가우", "프랑스", "파리", "샤르트르", "생트샤펠", "노트르담", "랭스", "아미앵", "클뤼니", "롱샹", "루르드", "콩크", "앙제", "본(", "프로방스", "영국", "런던", "캔터베리", "솔즈베리", "케임브리지", "옥스퍼드", "린디스판", "윈체스터", "아일랜드", "켈스", "더블린", "네덜란드", "암스테르담", "벨기에", "안트베르펜", "플랑드르", "스위스", "제네바", "장크트갈렌", "아인지델른", "오스트리아", "빈", "잘츠부르크", "멜크", "오버른도르프", "체코", "프라하", "보헤미아", "스웨덴", "웁살라", "노르웨이", "보르군", "덴마크", "핀란드", "헬싱키", "뉴질랜드", "크라이스트처치")):
        return "west_eu"
    if ch_id == "east":
        return "east_ortho"
    return "global"


def discover_extra_prep_cards(existing_ids: set[str], alias_map: dict[str, str]) -> dict[str, dict]:
    """cards_sync_manifest.json 생성 이후 prep/에 새로 들어온 4판 묶음 카드들을 자동 스캔해 보충."""
    extra: dict[str, dict] = {}
    cid_pat = re.compile(r"\b([a-z][a-z0-9]{1,8}-[a-zA-Z0-9]{2,22})\b")
    for md_path in sorted(PREP.glob("묶음_*자료집*.md")):
        m_bn = re.search(r"묶음_(\d+)", md_path.name)
        bnum = int(m_bn.group(1)) if m_bn else 0
        if bnum < 99 and "4판" not in md_path.name:
            continue
        txt = md_path.read_text(encoding="utf-8", errors="replace")
        # 문서 상단 장 번호 추출
        m_ch = re.search(r"제?\s*(\d{1,2})\s*장", txt[:1200])
        doc_ch = int(m_ch.group(1)) if m_ch else 4

        # 요약 블록 또는 카드 대제목에서 카드 메타 추출
        for m in re.finditer(r"^#{1,3}\s+(?:\[?\d+(?:/\d+)?\]?\.?\s*|카드\s*\d+\.?\s*|\d+-\d+\.\s*)([^\n]+)$", txt, re.M):
            hdr = m.group(1)
            if any(skip in hdr for skip in ("위키미디어", "요약 블록", "데이터 블록", "검증표", "출처")):
                continue
            mc = cid_pat.search(hdr)
            if not mc:
                continue
            raw_id = mc.group(1)
            if raw_id.startswith(("need-", "img-", "step-", "qx-", "qs-")):
                continue
            tid = alias_map.get(raw_id, alias_map.get(raw_id.lower(), raw_id))
            if tid in existing_ids or tid in extra:
                continue
            mt = re.search(r"「([^」]+)」", hdr)
            title = mt.group(1).strip() if mt else raw_id
            # 카드 섹션 근처에서 mode, q, kq, chapter 탐색
            pos = m.end()
            snippet = txt[pos : pos + 3500]
            m_mode = re.search(r"(?:mode|중심\s*방식)[^a-zA-Z]{0,20}\b(reveal|slider|route|voices|place|wreath|look|unroll|timeline|steps|doors|gather|trace)\b", snippet)
            m_q = re.search(r"(?:짧은\s*물음|앞면\s*(?:어른\s*)?물음|\bq\b)[^\n:]*[:|]\s*[\"“']?([^\"”'\n|]{6,60})", snippet)
            m_kq = re.search(r"(?:아이\s*물음|\bkq\b)[^\n:]*[:|]\s*[\"“']?([^\"”'\n|]{6,90})", snippet)
            m_local_ch = re.search(r"제?\s*(\d{1,2})\s*장", snippet[:600])
            ch_no = int(m_local_ch.group(1)) if m_local_ch else doc_ch
            if not (1 <= ch_no <= 12):
                ch_no = doc_ch
            extra[tid] = {
                "id": raw_id,
                "target_id": tid,
                "title": title,
                "sub": "",
                "chap": f"제{ch_no}장",
                "batch_key": str(bnum),
                "batch_label": f"묶음 {bnum}",
                "mode": m_mode.group(1) if m_mode else "",
                "q": re.sub(r"\s*\(\d+자[^)]*\)$", "", m_q.group(1).strip()) if m_q else "",
                "kq": m_kq.group(1).strip() if m_kq else "",
                "general_plot": snippet[:300],
            }
    return extra


def rebuild_hub_and_go_master(dry_run: bool = False) -> dict:
    """site/data/hub-graph.json과 양방향 go 마스터 매핑표(prep/go_master_map.*)를 즉시 최신화."""
    print("\n[3/3] hub-graph.json 및 양방향 go 마스터 매핑표 최신화 중...")

    ix_path = SITE_DATA / "index.json"
    if not ix_path.exists():
        print(f"  [경고] {ix_path}가 없어 허브 빌드를 건너뜁니다.")
        return {}

    ix = json.loads(ix_path.read_text(encoding="utf-8"))
    chapters = ix["chapters"]
    ch_by_id = {c["id"]: c for c in chapters}
    sets = ix["sets"]

    full_cards, full_items = {}, {}
    for ch in chapters:
        ch_p = SITE_DATA / f"ch-{ch['id']}.json"
        if ch_p.exists():
            d = json.loads(ch_p.read_text(encoding="utf-8"))
            full_cards.update(d.get("cards", {}))
            full_items.update(d.get("items", {}))

    built_deep: dict[str, str] = {}
    if (SITE / "deep").is_dir():
        for hp in sorted((SITE / "deep").glob("*.html")):
            if hp.stem == "index":
                continue
            cid = "keep-sinai" if hp.stem == "sinai" else hp.stem
            built_deep[cid] = f"deep/{hp.name}"

    deep_meta: dict[str, dict] = {}
    raw_edges: list[tuple[str, str, str, str, str, str]] = []  # (src, dst, label, why, kind, source_origin)

    # A) built deep HTMLs (read-only)
    if (SITE / "deep").is_dir():
        for hp in sorted((SITE / "deep").glob("*.html")):
            if hp.stem in ("index", "sinai"):
                continue
            cid = hp.stem
            txt = hp.read_text(encoding="utf-8", errors="replace")
            if "const DATA = " not in txt:
                continue
            try:
                j0 = txt.index("const DATA = ") + len("const DATA = ")
                data, _ = json.JSONDecoder().raw_decode(txt, j0)
                mods = list((data.get("mods") or {}).keys())
                central_mod = next((m for m in mods if m != "choose"), mods[0] if mods else "")
                deep_meta[cid] = {"mod": central_mod}
                for qx in data.get("qx") or []:
                    go = qx.get("go")
                    if isinstance(go, dict) and go.get("cid"):
                        raw_edges.append((cid, go["cid"].strip(), go.get("t", ""), qx.get("q", ""), "go", "site/deep"))
            except Exception:
                pass

    # B) tools/deep/cards/*.py (STRICTLY READ-ONLY!)
    if CARDS_ORIG.is_dir():
        for cp in sorted(CARDS_ORIG.glob("*.py")):
            cid = cp.stem
            txt = cp.read_text(encoding="utf-8", errors="replace")
            m_w = re.search(r"'where'\s*:\s*\(\s*'([^']+)'\s*,\s*'([^']+)'\s*\)", txt)
            if m_w:
                deep_meta.setdefault(cid, {})["where_y"] = m_w.group(1)
                deep_meta.setdefault(cid, {})["where_p"] = m_w.group(2)
            for m_go in re.finditer(r"'go'\s*:\s*\{([^{}]+)\}", txt):
                inner = m_go.group(1)
                mc = re.search(r"'cid'\s*:\s*'([a-zA-Z0-9-]+)'", inner)
                mt = re.search(r"'t'\s*:\s*'([^']+)'", inner)
                if mc:
                    raw_edges.append((cid, mc.group(1), mt.group(1) if mt else "", "", "go", "cards/*.py"))

    # C) Load manifest + discover extra prep/ 4판 bundles
    mf_path = PREP / "cards_sync_manifest.json"
    mf = json.loads(mf_path.read_text(encoding="utf-8")) if mf_path.exists() else {}
    comp_cards = mf.get("completed_cards", [])

    alias_map: dict[str, str] = dict(STATIC_ALIAS_MAP)
    comp_by_target: dict[str, dict] = {}
    for cc in comp_cards:
        raw_id = cc["id"].strip()
        tid = cc["target_id"].strip()
        alias_map[raw_id] = tid
        alias_map[raw_id.lower()] = tid
        # 4판확충/기존ID 트랙을 우선 유지
        if tid not in comp_by_target or "4판확충" in cc.get("batch_label", ""):
            comp_by_target[tid] = cc

    # Build Nodes
    nodes: dict[str, dict] = {}
    for cid, c in ix["cards"].items():
        fc = full_cards.get(cid, {})
        it_id = fc.get("item")
        it = full_items.get(it_id, {}) if it_id else {}
        dm = deep_meta.get(cid, {})
        cc4 = comp_by_target.get(cid)
        ch_id = c["ch"]
        ch_obj = ch_by_id[ch_id]

        y_num, y_lbl = parse_year([dm.get("where_y", ""), it.get("y", ""), c.get("by", ""), c.get("t", "")], ch_id)
        reg = parse_region([dm.get("where_p", ""), it.get("p", ""), c.get("by", ""), c.get("t", ""), c.get("tag", "")], ch_id)
        place_str = dm.get("where_p") or it.get("p") or c.get("by", "")
        mod_raw = dm.get("mod") or ((cc4.get("mode") or "").split()[0] if (cc4 and (cc4.get("mode") or "").split()) else "")
        mod = mod_raw.strip("()")
        if mod in ("-", "미상"):
            mod = ""

        tier = "built_deep" if cid in built_deep else ("front_4v" if cc4 else "front_only")
        nodes[cid] = {
            "id": cid, "t": c["t"], "sub": c["tag"], "ch": ch_id, "chNo": ch_obj["no"],
            "set": c["set"], "setName": sets[c["set"]]["k"], "inSite": True, "tier": tier,
            "deep": built_deep.get(cid, ""), "has4v": bool(cc4), "mod": mod,
            "year": y_num, "yearLabel": y_lbl or it.get("y", ""), "era": era_of(y_num),
            "region": reg, "place": place_str[:48], "q": c["q"], "kq": c["kq"],
            "img": f"img/c/{cid}.webp", "cv": c.get("cv", [50, 50]), "typ": bool(c.get("typ")),
            "beyond": BEYOND_MAP.get(cid),
        }

        for also_ref in (fc.get("also") or []):
            if also_ref in full_items:
                other_cid = ix["items"].get(also_ref, {}).get("card")
                if other_cid and other_cid != cid:
                    raw_edges.append((cid, other_cid, f"함께 보기 · {full_items[also_ref]['t']}", "", "also", "site/data"))

    # Add manifest 4판 new cards + newly arrived extra prep/ 4판 cards
    extra_cards = discover_extra_prep_cards(set(nodes.keys()) | set(comp_by_target.keys()), alias_map)
    all_4v_new = dict(comp_by_target)
    all_4v_new.update(extra_cards)

    for tid, cc in all_4v_new.items():
        if tid in nodes:
            nodes[tid]["has4v"] = True
            if not nodes[tid]["mod"] and cc.get("mode"):
                m0 = cc["mode"].split()[0].strip("()")
                if m0 not in ("-", "미상"):
                    nodes[tid]["mod"] = m0
            continue
        m_ch = re.search(r"제?(\d+)장", cc.get("chap", ""))
        ch_no = int(m_ch.group(1)) if m_ch else 4
        ch_id = CHAP_KO_TO_ID.get(ch_no, "word")
        t_clean = cc["title"].strip("「」 ")
        sub_clean = cc.get("sub", "").strip()
        plot_txt = cc.get("general_plot", "")
        y_num, y_lbl = parse_year([t_clean, sub_clean, plot_txt[:220]], ch_id)
        reg = parse_region([t_clean, sub_clean, cc.get("batch_label", ""), plot_txt[:240]], ch_id)
        mod_tokens = (cc.get("mode") or "").split()
        mod = mod_tokens[0].strip("()") if mod_tokens else ""
        if mod in ("-", "미상"):
            mod = ""

        nodes[tid] = {
            "id": tid, "t": t_clean, "sub": sub_clean[:50], "ch": ch_id, "chNo": ch_no,
            "set": f"b-{cc.get('batch_key', '4v')}", "setName": cc.get("batch_label", "4판 신규 묶음"),
            "inSite": False, "tier": "new_4v",
            "deep": f"beyond.html#{tid}" if tid in ("sci-meridian", "poly-braille", "epi2-schwibbogen", "art2-conques", "ch-wieliczka") else "",
            "has4v": True, "mod": mod, "year": y_num, "yearLabel": y_lbl, "era": era_of(y_num),
            "region": reg, "place": cc.get("batch_label", "")[:42],
            "q": cc.get("q", "").strip("“”\" "), "kq": cc.get("kq", "").strip("“”\" "),
            "img": "", "cv": [50, 45], "typ": True, "beyond": BEYOND_MAP.get(tid),
        }

    # Resolve helper
    id_pat = re.compile(r"\b([a-z][a-z0-9]{1,8}-[a-zA-Z0-9]{2,22})\b")

    def resolve_id(raw: str) -> str | None:
        if raw in nodes:
            return raw
        if raw in alias_map and alias_map[raw] in nodes:
            return alias_map[raw]
        rl = raw.lower()
        if rl in nodes:
            return rl
        if rl in alias_map and alias_map[rl] in nodes:
            return alias_map[rl]
        return None

    unresolved_targets: dict[str, set[str]] = {}

    # D) Parse go links from prep/묶음_*자료집*.md
    for md_path in sorted(PREP.glob("묶음_*자료집*.md")):
        txt = md_path.read_text(encoding="utf-8", errors="replace")
        cur_cid: str | None = None
        for line in txt.splitlines():
            if line.startswith("#") or "카드 ID" in line or "'id':" in line or '"id":' in line or line.startswith("id:"):
                for cand in id_pat.findall(line):
                    rc = resolve_id(cand)
                    if rc and ("qx" not in line.lower()) and ("go" not in line.lower()) and ("연결" not in line):
                        cur_cid = rc
                        break

            # 파이프 테이블 qx 행의 마지막 열 go 감지: | 꾸러미 1 · #3 | ... | xmas-buche |
            if cur_cid and line.startswith("|") and ("꾸러미" in line or "qx" in line.lower()):
                cols = [c.strip() for c in line.strip("|").split("|")]
                if cols:
                    last_col = cols[-1]
                    for cand in id_pat.findall(last_col):
                        dst = resolve_id(cand)
                        if dst and dst != cur_cid:
                            raw_edges.append((cur_cid, dst, f"「{nodes[dst]['t']}」 카드로 가기", "", "go", md_path.name))
                        elif not dst and not cand.startswith(("need-", "img-", "step-", "qx-", "qs-")):
                            unresolved_targets.setdefault(cand, set()).add(cur_cid)

            if cur_cid and ("go" in line or "↔" in line or "cid" in line or "연결 카드" in line):
                for m_c in re.finditer(r"['\"]?cid['\"]?\s*:\s*['\"]([A-Za-z0-9_-]+)['\"]", line):
                    raw_dst = m_c.group(1)
                    dst = resolve_id(raw_dst)
                    if dst and dst != cur_cid:
                        mt = re.search(r"['\"]?t['\"]?\s*:\s*['\"]([^'\"]+)['\"]", line)
                        raw_edges.append((cur_cid, dst, mt.group(1) if mt else f"「{nodes[dst]['t']}」 카드로 가기", "", "go", md_path.name))
                    elif not dst:
                        unresolved_targets.setdefault(raw_dst, set()).add(cur_cid)
                # 양방향 카드 연결 (go): cid1, cid2 형태
                if re.search(r"(?:양방향\s*카드\s*연결|연결\s*카드)\s*\(?go\)?", line):
                    for cand in id_pat.findall(line):
                        dst = resolve_id(cand)
                        if dst and dst != cur_cid:
                            raw_edges.append((cur_cid, dst, f"「{nodes[dst]['t']}」 카드로 가기", "", "go", md_path.name))
                # A ↔ B 양방향 선언
                if "↔" in line:
                    found_in_line: list[str] = []
                    for cand in id_pat.findall(line):
                        rc = resolve_id(cand)
                        if rc and rc not in found_in_line:
                            found_in_line.append(rc)
                    for a, b in zip(found_in_line, found_in_line[1:]):
                        if a != b:
                            raw_edges.append((a, b, f"「{nodes[b]['t']}」 이야기와 맞닿은 길", "", "go", md_path.name))
                            raw_edges.append((b, a, f"「{nodes[a]['t']}」 이야기와 맞닿은 길", "", "go", md_path.name))

    # E) Parse go links from cards_staged/*.py (if already staged)
    if CARDS_STAGED.is_dir():
        for sp in sorted(CARDS_STAGED.glob("*.py")):
            cid = sp.stem
            if cid not in nodes:
                continue
            txt = sp.read_text(encoding="utf-8", errors="replace")
            for m_go in re.finditer(r"'go'\s*:\s*\{([^{}]+)\}", txt):
                inner = m_go.group(1)
                mc = re.search(r"'cid'\s*:\s*'([a-zA-Z0-9-]+)'", inner)
                mt = re.search(r"'t'\s*:\s*'([^']+)'", inner)
                if mc:
                    dst = resolve_id(mc.group(1))
                    if dst and dst != cid:
                        raw_edges.append((cid, dst, mt.group(1) if mt else f"「{nodes[dst]['t']}」 카드로 가기", "", "go", "cards_staged"))

    # F) tools/deep/reports/거꾸로_후보.md
    rev_report = REPORTS_DIR / "거꾸로_후보.md"
    if rev_report.exists():
        cur_recv: str | None = None
        for line in rev_report.read_text(encoding="utf-8", errors="replace").splitlines():
            if line.startswith("### "):
                mc = id_pat.search(line)
                cur_recv = resolve_id(mc.group(1)) if mc else None
            elif cur_recv and "←" in line:
                for cand in id_pat.findall(line):
                    snd = resolve_id(cand)
                    if snd and snd != cur_recv:
                        raw_edges.append((cur_recv, snd, f"「{nodes[snd]['t']}」 카드로 가기", "", "go", "거꾸로_후보.md"))
                        break

    # G) Curated anchors
    for s, t, lbl in CURATED_ANCHORS:
        if s in nodes and t in nodes:
            raw_edges.append((s, t, lbl, "", "go", "curated"))

    # Deduplicate & merge bidirectional pairs
    pair_map: dict[tuple[str, str], dict] = {}
    for s_raw, t_raw, lbl, why, kind, origin in raw_edges:
        s = resolve_id(s_raw)
        t = resolve_id(t_raw)
        if not s or not t or s == t:
            continue
        key = (s, t) if s < t else (t, s)
        if key not in pair_map:
            pair_map[key] = {
                "a": key[0], "b": key[1], "ab": False, "ba": False,
                "la": "", "lb": "", "why": why[:60] if why else "",
                "kind": kind, "origins": set(),
            }
        rec = pair_map[key]
        rec["origins"].add(origin)
        if kind == "go":
            rec["kind"] = "go"
        if s == key[0]:
            rec["ab"] = True
            if lbl and not rec["la"]:
                rec["la"] = lbl
        else:
            rec["ba"] = True
            if lbl and not rec["lb"]:
                rec["lb"] = lbl
        if why and not rec["why"]:
            rec["why"] = why[:60]

    edges: list[dict] = []
    deg = {cid: 0 for cid in nodes}
    for rec in sorted(pair_map.values(), key=lambda x: (x["a"], x["b"])):
        a, b = rec["a"], rec["b"]
        deg[a] += 1
        deg[b] += 1
        edges.append({
            "a": a, "b": b,
            "bi": bool(rec["ab"] and rec["ba"]),
            "dir": "bi" if (rec["ab"] and rec["ba"]) else ("ab" if rec["ab"] else "ba"),
            "la": rec["la"] or f"「{nodes[b]['t']}」 카드로 이어 보기",
            "lb": rec["lb"] or f"「{nodes[a]['t']}」 카드에서 이어진 이야기",
            "why": rec["why"], "kind": rec["kind"],
        })

    for cid, n in nodes.items():
        n["deg"] = deg.get(cid, 0)

    # Write site/data/hub-graph.json
    hub_payload = {
        "v": "hub-1",
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "counts": {
            "siteCards": sum(1 for n in nodes.values() if n["inSite"]),
            "builtDeep": sum(1 for n in nodes.values() if n["tier"] == "built_deep"),
            "new4v": sum(1 for n in nodes.values() if not n["inSite"]),
            "totalNodes": len(nodes),
            "totalEdges": len(edges),
            "goEdges": sum(1 for e in edges if e["kind"] == "go"),
            "biGoEdges": sum(1 for e in edges if e["kind"] == "go" and e["bi"]),
            "beyondCards": len(BEYOND_MAP),
        },
        "chapters": [
            {"id": c["id"], "no": c["no"], "t": c["t"], "color": c["color"]}
            for c in chapters
        ],
        "eras": ERAS,
        "regions": REGIONS,
        "nodes": list(nodes.values()),
        "edges": edges,
    }
    out_hub = SITE_DATA / "hub-graph.json"
    hub_status = write_if_changed(
        out_hub,
        json.dumps(hub_payload, ensure_ascii=False, separators=(",", ":")),
        dry_run=dry_run,
    )

    # 만약 feature-ui 브랜치 등에 build_hub_data.py가 함께 있으면 showcase 이미지/beyond-demos.json도 유지
    build_hub_py = TOOLS_DIR / "build_hub_data.py"
    if build_hub_py.exists() and not dry_run:
        # build_hub_data.py는 hub-graph.json을 덮어쓰므로, beyond-demos.json이 없을 때만 참고
        pass

    # Build 양방향 go 마스터 매핑표 (prep/go_master_map.json & prep/go_master_map.md)
    go_edges = [e for e in edges if e["kind"] == "go"]
    bi_edges = [e for e in go_edges if e["bi"]]
    oneway_edges = [e for e in go_edges if not e["bi"]]

    card_index: dict[str, dict] = {}
    reverse_todo_by_card: dict[str, list[dict]] = {}

    for e in go_edges:
        a, b = e["a"], e["b"]
        for x in (a, b):
            card_index.setdefault(x, {
                "title": nodes[x]["t"], "chNo": nodes[x]["chNo"], "tier": nodes[x]["tier"],
                "bi": [], "out_only": [], "in_only": [],
            })
        if e["bi"]:
            card_index[a]["bi"].append({"cid": b, "t": e["la"]})
            card_index[b]["bi"].append({"cid": a, "t": e["lb"]})
        elif e["dir"] == "ab":
            card_index[a]["out_only"].append({"cid": b, "t": e["la"]})
            card_index[b]["in_only"].append({"cid": a, "t": f"「{nodes[a]['t']}」 카드로 가기"})
            reverse_todo_by_card.setdefault(b, []).append({"cid": a, "t": f"「{nodes[a]['t']}」 카드로 가기", "from_title": nodes[a]["t"]})
        else:
            card_index[b]["out_only"].append({"cid": a, "t": e["lb"]})
            card_index[a]["in_only"].append({"cid": b, "t": f"「{nodes[b]['t']}」 카드로 가기"})
            reverse_todo_by_card.setdefault(a, []).append({"cid": b, "t": f"「{nodes[b]['t']}」 카드로 가기", "from_title": nodes[b]["t"]})

    go_master_json = {
        "generated_at": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "summary": {
            "total_nodes": len(nodes),
            "site_cards": hub_payload["counts"]["siteCards"],
            "new_4v_cards": hub_payload["counts"]["new4v"],
            "total_go_pairs": len(go_edges),
            "bidirectional_pairs": len(bi_edges),
            "oneway_pairs_needing_reverse": len(oneway_edges),
            "cards_with_go": len(card_index),
            "unresolved_target_ids": len(unresolved_targets),
        },
        "alias_map": alias_map,
        "cards": card_index,
        "reverse_patch_by_target": reverse_todo_by_card,
        "unresolved_targets": {k: sorted(v) for k, v in sorted(unresolved_targets.items())},
    }

    out_go_json = PREP / "go_master_map.json"
    go_j_status = write_if_changed(
        out_go_json,
        json.dumps(go_master_json, ensure_ascii=False, indent=2),
        dry_run=dry_run,
    )

    # Markdown 마스터 매핑표 작성
    md_lines = [
        "# 「처음 만나는 기독교 문화」 전권 양방향 `go` 마스터 매핑표",
        f"- 갱신 시각: {go_master_json['generated_at']}",
        f"- 전체 노드: **{len(nodes)}장** (기존 사이트 {hub_payload['counts']['siteCards']}장 + 4판 신규 {hub_payload['counts']['new4v']}장)",
        f"- `go` 연결 총계: **{len(go_edges)}쌍** — 양방향 개통 완료 **{len(bi_edges)}쌍** · 단방향 역연결 보강 후보 **{len(oneway_edges)}쌍** · 미등록 대상 ID **{len(unresolved_targets)}건**",
        "",
        "## 1. 중복 통합 · 별칭(Alias) 정규화 매핑표",
        "| 구 후보 / 별칭 ID | 확정 투입 대상 ID (`target_id`) | 대상 카드 제목 |",
        "| --- | --- | --- |",
    ]
    for raw_k, tgt_v in sorted(STATIC_ALIAS_MAP.items()):
        t_name = nodes[tgt_v]["t"] if tgt_v in nodes else "(미등록)"
        md_lines.append(f"| `{raw_k}` | `{tgt_v}` | {t_name} |")

    md_lines += [
        "",
        "## 2. 카드별 양방향 `go` 연결 현황 (상위 연결 순 · 전체 수록)",
        "| 카드 ID | 제목 | 장 | 양방향 개통 (`↔`) | 나가는 단방향 (`→`) | 들어오는 단방향 (`←` 역패치 후보) |",
        "| --- | --- | --- | --- | --- | --- |",
    ]
    for cid, info in sorted(
        card_index.items(),
        key=lambda kv: (-(len(kv[1]["bi"]) + len(kv[1]["out_only"]) + len(kv[1]["in_only"])), kv[0]),
    ):
        bi_s = ", ".join(f"`{x['cid']}`" for x in info["bi"][:8]) + (" …" if len(info["bi"]) > 8 else "")
        out_s = ", ".join(f"`{x['cid']}`" for x in info["out_only"][:6]) + (" …" if len(info["out_only"]) > 6 else "")
        in_s = ", ".join(f"`{x['cid']}`" for x in info["in_only"][:6]) + (" …" if len(info["in_only"]) > 6 else "")
        md_lines.append(f"| `{cid}` | {info['title']} | {info['chNo']}장 | {bi_s or '-'} | {out_s or '-'} | {in_s or '-'} |")

    if unresolved_targets:
        md_lines += [
            "",
            "## 3. 아직 노드 미등록 `go` 대상 ID (향후 신규 묶음 예정 또는 오타 점검용)",
            "| 미등록 대상 ID | 참조 중인 출발 카드 ID |",
            "| --- | --- |",
        ]
        for uk, srcs in sorted(unresolved_targets.items(), key=lambda kv: (-len(kv[1]), kv[0]))[:80]:
            md_lines.append(f"| `{uk}` | {', '.join(f'`{s}`' for s in sorted(srcs)[:8])} |")

    out_go_md = PREP / "go_master_map.md"
    go_m_status = write_if_changed(out_go_md, "\n".join(md_lines) + "\n", dry_run=dry_run)

    print(f"  -> hub-graph.json ({hub_status}): 노드 {len(nodes)}장 · 엣지 {len(edges)}쌍 (go {len(go_edges)}쌍 / 양방향 {len(bi_edges)}쌍)")
    print(f"  -> go_master_map.json ({go_j_status}) & go_master_map.md ({go_m_status})")
    return hub_payload["counts"]


# ---------------------------------------------------------------------------
# 메인 엔트리포인트
# ---------------------------------------------------------------------------
def main() -> int:
    parser = argparse.ArgumentParser(description="구글 드라이브 신규 추가분(drive_delta*.zip) 원클릭 증분 동기화")
    parser.add_argument("--zip", dest="zips", action="append", default=None, help="특정 ZIP 경로 지정(여러 번 지정 가능). 미지정 시 Christ.culture/drive_delta*.zip 자동 탐색")
    parser.add_argument("--all-needs", action="store_true", help="신규 변경분뿐 아니라 그림_받기/need_*.txt 전체의 누락 이미지를 점검")
    parser.add_argument("--refresh-only", action="store_true", help="ZIP 추출·다운로드 없이 hub-graph.json과 go 마스터 매핑표만 즉시 갱신")
    parser.add_argument("--skip-download", action="store_true", help="이미지 다운로드를 건너뛰고 누락 목록만 생성")
    parser.add_argument("--delay", type=float, default=1.8, help="위키미디어 다운로드 간격(초, 기본 1.8)")
    parser.add_argument("--force", action="store_true", help="캐시를 무시하고 ZIP 내 모든 파일을 다시 비교·복원")
    parser.add_argument("--seed-baseline", type=str, default=None, help="기존 전체 백업 ZIP의 해시만 상태 캐시에 등록(파일 미수정)해 향후 델타 중복 추출 방지")
    parser.add_argument("--stage", action="store_true", help="신규 4판 자료집이 추가되면 stage_cards_v4.py로 cards_staged/도 함께 갱신")
    parser.add_argument("--dry-run", action="store_true", help="실제 파일 쓰기·다운로드 없이 시뮬레이션만 수행")
    args = parser.parse_args()

    print("=" * 76)
    print("「처음 만나는 기독교 문화」 드라이브 신규 추가분 원클릭 증분 동기화")
    print(f"  프로젝트 루트 : {ROOT}")
    print(f"  자료집(prep)  : {PREP}")
    print(f"  도판목록      : {IMG_DL_DIR}")
    print(f"  도판원본      : {DEEP_SRC}")
    print("  보호 영역     : cardbook/tools/deep/cards/ (절대 미수정 · 읽기 전용)")
    print("=" * 76)

    state = load_sync_state()

    if args.seed_baseline:
        base_zp = Path(args.seed_baseline).expanduser().resolve()
        seeded = 0
        if base_zp.exists():
            entries_state = state.setdefault("entries", {})
            with zipfile.ZipFile(base_zp, "r") as bz:
                for info in bz.infolist():
                    if info.is_dir():
                        continue
                    bn = info.filename.replace("\\", "/").rsplit("/", 1)[-1]
                    if not bn or is_duplicate_or_trash(bn):
                        continue
                    ext = Path(bn).suffix.lower()
                    target: Path | None = None
                    if ext == ".docx":
                        out_name, out_dir, _ = normalize_docx_target_name(bn)
                        target = out_dir / out_name
                    elif ext == ".xlsx":
                        target = PREP / f"{Path(bn).stem}.json"
                    if target and target.exists():
                        entries_state[bn] = {
                            "src_sha256": sha256_bytes(bz.read(info)),
                            "target": str(target.relative_to(ROOT)),
                            "source_zip": base_zp.name,
                            "synced_at": time.strftime("%Y-%m-%dT%H:%M:%S"),
                        }
                        seeded += 1
            save_sync_state(state, dry_run=args.dry_run)
            print(f"[기준 캐시 등록] {base_zp.name}에서 기존 보유 파일 {seeded}건의 SHA-256 해시를 등록했습니다.")
        else:
            print(f"[경고] 기준 ZIP을 찾지 못했습니다: {base_zp}")
        if not args.zips and not args.refresh_only:
            return 0
    stats = {"new": 0, "updated": 0, "skipped": 0, "archived_dups": 0, "changed_files": [], "errors": []}
    touched_needs: set[Path] = set()
    touched_bundles: set[Path] = set()

    if not args.refresh_only:
        if args.zips:
            zip_paths = [Path(z).expanduser().resolve() for z in args.zips]
        else:
            zip_paths = sorted(ROOT.glob("drive_delta*.zip"), key=lambda p: p.stat().st_mtime)

        print(f"\n[1/3] 드라이브 델타 ZIP 탐색: {len(zip_paths)}개 발견")
        if not zip_paths:
            print("  -> Christ.culture/drive_delta*.zip 파일이 아직 없습니다. (신규 파일을 묶어 넣어두면 자동 인식합니다)")
        for zp in zip_paths:
            if not zp.exists():
                print(f"  [경고] 파일 없음: {zp}")
                continue
            print(f"  -> 처리 중: {zp.name} ({zp.stat().st_size / (1024 * 1024):.2f} MB)")
            try:
                with zipfile.ZipFile(zp, "r") as zf:
                    process_zip_stream(
                        zf, zp.name, state, stats, touched_needs, touched_bundles,
                        dry_run=args.dry_run, force=args.force,
                    )
            except Exception as ex:
                stats["errors"].append(f"ZIP 열기 실패 ({zp.name}): {ex}")

        print(f"  -> 복원 요약: 신규 {stats['new']} · 갱신 {stats['updated']} · 동일 건너뜀 {stats['skipped']} · 중복초안 무시 {stats['archived_dups']} · 오류 {len(stats['errors'])}")
        for cf in stats["changed_files"][:30]:
            print(f"     {cf}")
        if len(stats["changed_files"]) > 30:
            print(f"     ... 외 {len(stats['changed_files']) - 30}건")
        for er in stats["errors"]:
            print(f"     [오류] {er}")

        save_sync_state(state, dry_run=args.dry_run)

        # Stage ②: 신규 need_*.txt (또는 --all-needs) 누락 도판만 안전 다운로드
        if args.all_needs:
            target_needs = sorted(
                p for p in IMG_DL_DIR.glob("need_*.txt")
                if not p.name.startswith("_") and "통합" not in p.name
            )
        else:
            target_needs = sorted(touched_needs)

        if target_needs:
            run_incremental_image_download(
                target_needs, delay=args.delay, dry_run=args.dry_run, skip_download=args.skip_download
            )
        else:
            print("\n[2/3] 신규·갱신된 need_*.txt 없음 — 도판 다운로드 단계 건너뜀 (--all-needs로 전체 점검 가능)")

    # Stage ③: hub-graph.json + 양방향 go 마스터 매핑표 최신화
    rebuild_hub_and_go_master(dry_run=args.dry_run)

    # 선택 Stage ④: 신규 4판 자료집 스테이징 연동
    stage_py = TOOLS_DIR / "stage_cards_v4.py"
    if (args.stage or touched_bundles) and stage_py.exists() and not args.dry_run and not args.refresh_only:
        print(f"\n[보너스] 신규·갱신 4판 자료집 {len(touched_bundles)}건 감지 → cards_staged/ 자동 사전 조립 갱신 실행")
        subprocess.run([sys.executable, str(stage_py)], check=False)

    print("\n" + "=" * 76)
    print("증분 동기화 파이프라인 완료!")
    print("=" * 76)
    return 1 if stats["errors"] else 0


if __name__ == "__main__":
    sys.exit(main())
