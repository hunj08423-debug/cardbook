# -*- coding: utf-8 -*-
"""전권 탐색 허브(hub-graph.json) 및 [기준 너머] 체험 쇼케이스(beyond-demos.json) 정적 데이터 빌더.

원칙:
- 기존 cards/*.py, kit/build.py, kit/check.py, site/data/index.json, site/data/ch-*.json을 일절 수정하지 않아요.
- deep_src/ 폴더는 일절 읽거나 건드리지 않아요(다른 에이전트의 도판 다운로드 작업 완벽 보호).
- sync_drive_delta.py 와 통계 키(linkedDeep·builtDeep 등) 및 지리·문화 분류 스키마를 100% 통일해요.
"""
from __future__ import annotations
import json, re, sys, time
from pathlib import Path

TOOLS_DIR = Path(__file__).resolve().parent
if str(TOOLS_DIR) not in sys.path:
    sys.path.insert(0, str(TOOLS_DIR))

from hub_geo_engine import (
    CULTURE_SPHERES,
    HISTORICAL_ROUTES,
    REGIONS,
    VERIFIED_TRANSMISSIONS,
    enrich_nodes_with_geo,
    fix_parse_year,
    infer_chapter_no,
)

REPO = TOOLS_DIR.parent
SITE = REPO / "site"
PREP = REPO / "tools" / "deep" / "prep"
CARDS_ORIG = REPO / "tools" / "deep" / "cards"
CARDS_STAGED = REPO / "tools" / "deep" / "cards_staged"
REPORTS_DIR = REPO / "tools" / "deep" / "reports"

CHAP_KO_TO_ID = {
    1: "christmas", 2: "easter", 3: "art", 4: "word",
    5: "abbey", 6: "east", 7: "reform", 8: "song",
    9: "story", 10: "screen", 11: "care", 12: "korea",
}

ERAS = [
    {"id": "ancient",  "t": "고대 · 초대교회",      "range": "기원전~4세기 (~400)",  "min": -1000, "max": 400},
    {"id": "medieval", "t": "비잔틴 · 중세",        "range": "5~14세기 (401~1399)",  "min": 401,   "max": 1399},
    {"id": "earlymod", "t": "르네상스 · 종교개혁",  "range": "15~17세기 (1400~1699)","min": 1400,  "max": 1699},
    {"id": "modern",   "t": "근대 · 세계 선교",     "range": "18~19세기 (1700~1899)","min": 1700,  "max": 1899},
    {"id": "contemp",  "t": "근현대 · 오늘",        "range": "20~21세기 (1900~)",    "min": 1900,  "max": 2100},
]

BEYOND_MAP = {
    "sci-meridian":     {"mod": "meridian",  "preset": "bologna",     "badge": "실시간 자오선 햇빛 계산"},
    "lit-pantheon":     {"mod": "meridian",  "preset": "pantheon",    "badge": "판테온 오큘러스 햇빛 계산"},
    "house-chapelle":   {"mod": "meridian",  "preset": "chapelle",    "badge": "생트샤펠 색유리 태양 고도"},
    "house-sophia":     {"mod": "meridian",  "preset": "sophia",      "badge": "하기아 소피아 40창 햇빛 계산"},
    "sf-sagrada":       {"mod": "meridian",  "preset": "sagrada",     "badge": "사그라다 파밀리아 빛 고도"},
    "poly-braille":     {"mod": "braille",   "preset": "lux",         "badge": "6점 점자 직접 타각기"},
    "kor2-parkduseong": {"mod": "braille",   "preset": "hangul",      "badge": "훈맹정음 6점 점자 타각기"},
    "epi2-schwibbogen": {"mod": "rotate",    "preset": "schwibbogen", "badge": "창안↔창밖 180° 빛·그림자 회전"},
    "craft-pyramid":    {"mod": "rotate",    "preset": "pyramid",     "badge": "에르츠산맥 창가 촛불·그림자 회전"},
    "art2-conques":     {"mod": "rotate",    "preset": "conques",     "badge": "팀파눔 부조 촛불 각도 회전"},
    "ch-wieliczka":     {"mod": "rotate",    "preset": "wieliczka",   "badge": "암염 성당 빛·그림자 회전"},
    "cat-notredame":    {"mod": "rotate",    "preset": "notredame",   "badge": "노트르담 부조 촛불 입사각 회전"},
    "lent-tenebrae":    {"mod": "tenebrae",  "preset": "tenebrae",    "badge": "테네브레 15촛불 소등 & 조도 변화"},
    "arch-p52":         {"mod": "p52",       "preset": "p52",         "badge": "P52 신용카드 1:1 대조 & 양면 코덱스"},
    "mus-guido":        {"mod": "polyphony", "preset": "guido",       "badge": "귀도의 손 6음계 손바닥 마디 연주"},
    "mus2-tallis":      {"mod": "polyphony", "preset": "tallis",      "badge": "40성부 8합창단 360° 원형 공간음향"},
    "art-rouault":      {"mod": "rouault",   "preset": "rouault",     "badge": "루오 스테인드글라스 검은 납선 실험"},
}

SHOWCASE_IDS = {
    "sci-meridian", "poly-braille", "epi2-schwibbogen", "art2-conques",
    "lent-tenebrae", "arch-p52", "mus-guido", "mus2-tallis", "art-rouault",
}

STATIC_ALIAS_MAP = {
    "ch-sainte": "house-chapelle", "arch2-wieliczka": "ch-wieliczka",
    "east-rila": "bal-rila", "east-gergeti": "geo-gergeti",
    "east-stantony": "egy-anthony", "east-sinai": "egy-sinai",
    "mon-Subiaco": "mon4-subiacospeco", "mon-subiaco": "mon4-subiacospeco",
    "mon3-stgall": "mon-stgall", "mon5-melklibrary": "mon-melk",
    "mon5-escolania": "mar-montserrat", "bk5-argenteus": "ob-argenteus",
    "mus4-foundling": "or-messiah", "mus3-mendelssohn": "or-matthew",
    "mus3-pieta": "or-gloria", "kor9-ross": "kb-ross",
    "kor8-bibleship": "kb-lee", "kor8-jodeoksam": "kch-geumsan",
    "kor8-cheongna": "kch-cheongna", "east3-gelati": "geo-gelati",
    "east3-studenica": "bal-studenica", "east4-khachkar": "arm-khachkar",
    "art3-brancacci": "ren-brancacci", "mus3-lutherhymn": "lu-burg",
    "mus3-wesleyhymn": "wes-charles", "ref3-bethlehemchapel": "abb-bethlehem",
    "kor12-christianmuseum": "km-soongsil", "pil2-labyrinth": "mon-labyrinth",
}

BAD_ID_PREFIXES = ("need-", "img-", "step-", "qx-", "qs-", "plan-", "commons-", "utf-", "cc-")


def era_of(year: int) -> str:
    for e in ERAS:
        if e["min"] <= year <= e["max"]:
            return e["id"]
    return "contemp" if year > 1900 else "ancient"


def discover_extra_prep_cards(existing_ids: set[str], alias_map: dict[str, str]) -> dict[str, dict]:
    extra: dict[str, dict] = {}
    cid_pat = re.compile(r"\b([a-z][a-z0-9]{1,8}-[a-zA-Z0-9]{2,22})\b")
    for md_path in sorted(PREP.glob("묶음_*자료집*.md")):
        m_bn = re.search(r"묶음_(\d+)", md_path.name)
        bnum = int(m_bn.group(1)) if m_bn else 0
        if bnum < 99 and "4판" not in md_path.name:
            continue
        txt = md_path.read_text(encoding="utf-8", errors="replace")
        m_ch = re.search(r"제?\s*(\d{1,2})\s*장", txt[:1200])
        doc_ch = int(m_ch.group(1)) if m_ch else 4

        for m in re.finditer(r"^#{1,3}\s+(?:\[?\d+(?:/\d+)?\]?\.?\s*|카드\s*\d+\.?\s*|\d+-\d+\.\s*)([^\n]+)$", txt, re.M):
            hdr = m.group(1)
            if any(skip in hdr for skip in ("위키미디어", "요약 블록", "데이터 블록", "검증표", "출처", "commons_get", "need_")):
                continue
            mc = cid_pat.search(hdr)
            if not mc:
                continue
            raw_id = mc.group(1)
            if raw_id.startswith(BAD_ID_PREFIXES) or raw_id == "plan-file":
                continue
            tid = alias_map.get(raw_id, alias_map.get(raw_id.lower(), raw_id))
            if tid in existing_ids or tid in extra:
                continue
            mt = re.search(r"「([^」]+)」", hdr)
            title = mt.group(1).strip() if mt else raw_id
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
                "id": raw_id, "target_id": tid, "title": title, "sub": "",
                "chap": f"제{ch_no}장", "batch_key": str(bnum), "batch_label": f"묶음 {bnum}",
                "mode": m_mode.group(1) if m_mode else "",
                "q": re.sub(r"\s*\(\d+자[^)]*\)$", "", m_q.group(1).strip()) if m_q else "",
                "kq": m_kq.group(1).strip() if m_kq else "",
                "general_plot": snippet[:350],
            }
    return extra


def main() -> None:
    ix = json.loads((SITE / "data" / "index.json").read_text(encoding="utf-8"))
    chapters = ix["chapters"]
    ch_by_id = {c["id"]: c for c in chapters}
    sets = ix["sets"]
    linked_deep = ix.get("deep", {})

    full_cards, full_items = {}, {}
    for ch in chapters:
        d = json.loads((SITE / "data" / f"ch-{ch['id']}.json").read_text(encoding="utf-8"))
        full_cards.update(d.get("cards", {}))
        full_items.update(d.get("items", {}))

    built_deep = {}
    for hp in sorted((SITE / "deep").glob("*.html")):
        if hp.stem == "index":
            continue
        cid = "keep-sinai" if hp.stem == "sinai" else hp.stem
        built_deep[cid] = linked_deep.get(cid, f"deep/{hp.name}")

    deep_meta = {}
    raw_edges = []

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
                    raw_edges.append((cid, go["cid"].strip(), go.get("t", ""), qx.get("q", ""), "go"))
        except Exception:
            pass

    def _extract_where_from_py(py_txt: str) -> tuple[str, str]:
        m_tup = re.search(r"'where'\s*:\s*[\(\[]\s*'([^']+)'\s*,\s*'([^']+)'\s*[\)\]]", py_txt)
        if m_tup:
            return m_tup.group(1).strip(), m_tup.group(2).strip()
        m_html = re.search(r"'where'\s*:\s*['\"]<b>([^<]+)</b>", py_txt)
        if m_html:
            parts = [p.strip() for p in m_html.group(1).split("·") if p.strip()]
            if len(parts) >= 2:
                return parts[0], " · ".join(parts[1:])
            if parts:
                return parts[0], ""
        return "", ""

    if CARDS_ORIG.is_dir():
        for cp in sorted(CARDS_ORIG.glob("*.py")):
            cid = cp.stem
            txt = cp.read_text(encoding="utf-8", errors="replace")
            wy, wp = _extract_where_from_py(txt)
            if wy:
                deep_meta.setdefault(cid, {})["where_y"] = wy
            if wp:
                deep_meta.setdefault(cid, {})["where_p"] = wp
            for m_go in re.finditer(r"'go'\s*:\s*\{([^{}]+)\}", txt):
                inner = m_go.group(1)
                mc = re.search(r"'cid'\s*:\s*'([a-zA-Z0-9-]+)'", inner)
                mt = re.search(r"'t'\s*:\s*'([^']+)'", inner)
                if mc:
                    raw_edges.append((cid, mc.group(1), mt.group(1) if mt else "", "", "go"))

    if CARDS_STAGED.is_dir():
        for sp in sorted(CARDS_STAGED.glob("*.py")):
            cid = sp.stem
            txt = sp.read_text(encoding="utf-8", errors="replace")
            wy, wp = _extract_where_from_py(txt)
            if wy and "where_y" not in deep_meta.get(cid, {}):
                deep_meta.setdefault(cid, {})["where_y"] = wy
            if wp and "where_p" not in deep_meta.get(cid, {}):
                deep_meta.setdefault(cid, {})["where_p"] = wp

    mf_path = PREP / "cards_sync_manifest.json"
    mf = json.loads(mf_path.read_text(encoding="utf-8")) if mf_path.exists() else {}
    comp_cards = mf.get("completed_cards", [])

    alias_map = dict(STATIC_ALIAS_MAP)
    comp_by_target = {}
    for cc in comp_cards:
        raw_id = cc["id"].strip()
        tid = cc["target_id"].strip()
        alias_map[raw_id] = tid
        alias_map[raw_id.lower()] = tid
        if tid not in comp_by_target or "4판확충" in cc.get("batch_label", ""):
            comp_by_target[tid] = cc

    nodes = {}
    for cid, c in ix["cards"].items():
        fc = full_cards.get(cid, {})
        it_id = fc.get("item")
        it = full_items.get(it_id, {}) if it_id else {}
        dm = deep_meta.get(cid, {})
        cc4 = comp_by_target.get(cid)
        ch_id = c["ch"]
        ch_obj = ch_by_id[ch_id]

        y_num, y_lbl = fix_parse_year([it.get("y", ""), dm.get("where_y", ""), c.get("by", ""), c.get("t", "")], ch_id, cid)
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
            "region": "west_eu", "place": place_str[:48], "q": c["q"], "kq": c["kq"],
            "img": f"img/c/{cid}.webp", "cv": c.get("cv", [50, 50]), "typ": bool(c.get("typ")),
            "beyond": BEYOND_MAP.get(cid),
        }

        for also_ref in (fc.get("also") or []):
            if also_ref in full_items:
                other_cid = ix["items"].get(also_ref, {}).get("card")
                if other_cid and other_cid != cid:
                    raw_edges.append((cid, other_cid, f"함께 보기 · {full_items[also_ref]['t']}", "", "also"))

    extra_cards = discover_extra_prep_cards(set(nodes.keys()) | set(comp_by_target.keys()), alias_map)
    all_4v_new = dict(comp_by_target)
    all_4v_new.update(extra_cards)

    for tid, cc in all_4v_new.items():
        if tid in ("plan-file",) or tid.startswith(BAD_ID_PREFIXES):
            continue
        if tid in nodes:
            nodes[tid]["has4v"] = True
            if not nodes[tid]["mod"] and cc.get("mode"):
                m0 = cc["mode"].split()[0].strip("()")
                if m0 not in ("-", "미상"):
                    nodes[tid]["mod"] = m0
            continue
        m_ch = re.search(r"제?(\d+)장", cc.get("chap", ""))
        parsed_ch_no = int(m_ch.group(1)) if m_ch else 4
        ch_no = infer_chapter_no(tid, parsed_ch_no)
        ch_id = CHAP_KO_TO_ID.get(ch_no, "word")
        t_clean = cc["title"].strip("「」 ")
        sub_clean = cc.get("sub", "").strip()
        dm = deep_meta.get(tid, {})
        y_num, y_lbl = fix_parse_year([dm.get("where_y", ""), t_clean, sub_clean], ch_id, tid)
        mod_tokens = (cc.get("mode") or "").split()
        mod = mod_tokens[0].strip("()") if mod_tokens else ""
        if mod in ("-", "미상"):
            mod = ""

        nodes[tid] = {
            "id": tid, "t": t_clean, "sub": sub_clean[:50], "ch": ch_id, "chNo": ch_no,
            "set": f"b-{cc.get('batch_key', '4v')}", "setName": cc.get("batch_label", "4판 신규 묶음"),
            "inSite": False, "tier": "new_4v",
            "deep": f"beyond.html#{tid}" if tid in SHOWCASE_IDS else "",
            "has4v": True, "mod": mod, "year": y_num, "yearLabel": y_lbl, "era": era_of(y_num),
            "region": "west_eu", "place": dm.get("where_p", "")[:48],
            "q": cc.get("q", "").strip("“”\" "), "kq": cc.get("kq", "").strip("“”\" "),
            "img": "", "cv": [50, 45], "typ": True, "beyond": BEYOND_MAP.get(tid),
        }

    # Enrich all nodes with exact [lat, lon], place_label, culture_sphere, and geo_context!
    enrich_nodes_with_geo(nodes)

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

    for md_path in sorted(PREP.glob("묶음_*자료집*.md")):
        txt = md_path.read_text(encoding="utf-8", errors="replace")
        cur_cid = None
        for line in txt.splitlines():
            if line.startswith("#") or "카드 ID" in line or "'id':" in line or '"id":' in line or line.startswith("id:"):
                for cand in id_pat.findall(line):
                    rc = resolve_id(cand)
                    if rc and ("qx" not in line.lower()) and ("go" not in line.lower()) and ("연결" not in line):
                        cur_cid = rc
                        break
            if cur_cid and line.startswith("|") and ("꾸러미" in line or "qx" in line.lower()):
                cols = [c.strip() for c in line.strip("|").split("|")]
                if cols:
                    for cand in id_pat.findall(cols[-1]):
                        dst = resolve_id(cand)
                        if dst and dst != cur_cid:
                            raw_edges.append((cur_cid, dst, f"「{nodes[dst]['t']}」 카드로 가기", "", "go"))
            if cur_cid and ("go" in line or "↔" in line or "cid" in line or "연결 카드" in line):
                for m_c in re.finditer(r"['\"]?cid['\"]?\s*:\s*['\"]([A-Za-z0-9_-]+)['\"]", line):
                    dst = resolve_id(m_c.group(1))
                    if dst and dst != cur_cid:
                        mt = re.search(r"['\"]?t['\"]?\s*:\s*['\"]([^'\"]+)['\"]", line)
                        raw_edges.append((cur_cid, dst, mt.group(1) if mt else f"「{nodes[dst]['t']}」 카드로 가기", "", "go"))
                if re.search(r"(?:양방향\s*카드\s*연결|연결\s*카드)\s*\(?go\)?", line):
                    for cand in id_pat.findall(line):
                        dst = resolve_id(cand)
                        if dst and dst != cur_cid:
                            raw_edges.append((cur_cid, dst, f"「{nodes[dst]['t']}」 카드로 가기", "", "go"))
                if "↔" in line:
                    found_in_line = []
                    for cand in id_pat.findall(line):
                        rc = resolve_id(cand)
                        if rc and rc not in found_in_line:
                            found_in_line.append(rc)
                    for a, b in zip(found_in_line, found_in_line[1:]):
                        if a != b:
                            raw_edges.append((a, b, f"「{nodes[b]['t']}」 이야기와 맞닿은 길", "", "go"))
                            raw_edges.append((b, a, f"「{nodes[a]['t']}」 이야기와 맞닿은 길", "", "go"))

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
                        raw_edges.append((cid, dst, mt.group(1) if mt else f"「{nodes[dst]['t']}」 카드로 가기", "", "go"))

    rev_report = REPORTS_DIR / "거꾸로_후보.md"
    if rev_report.exists():
        cur_recv = None
        for line in rev_report.read_text(encoding="utf-8", errors="replace").splitlines():
            if line.startswith("### "):
                mc = id_pat.search(line)
                cur_recv = resolve_id(mc.group(1)) if mc else None
            elif cur_recv and "←" in line:
                for cand in id_pat.findall(line):
                    snd = resolve_id(cand)
                    if snd and snd != cur_recv:
                        raw_edges.append((cur_recv, snd, f"「{nodes[snd]['t']}」 카드로 가기", "", "go"))
                        break

    curated_anchors = [
        ("poly-braille", "kor2-parkduseong", "1926년 송암 박두성의 한글 점자 『훈맹정음』으로 가기"),
        ("sci-meridian", "lit-pantheon", "로마 판테온 오큘러스 오순절 장미 꽃비로 가기"),
        ("sci-meridian", "house-chapelle", "빛으로 세운 유리 성서 「생트샤펠」로 가기"),
        ("epi2-schwibbogen", "craft-pyramid", "에르츠산맥 광부들의 「성탄 피라미드」로 가기"),
        ("epi2-schwibbogen", "ev-candle", "창가에 촛불을 켜 두는 성탄 전야로 가기"),
        ("art2-conques", "cat-notredame", "파리 「노트르담 대성당」 조각과 장미창으로 가기"),
        ("ch-wieliczka", "house-lalibela", "통바위를 위에서 아래로 깎아 내린 「랄리벨라 암굴 교회」로 가기"),
        ("lent-tenebrae", "hw-seville", "세비야 성주간 행렬로 이어 보기"),
        ("lent-tenebrae", "sil-chapel", "촛불이 밝히는 성탄 밤 예배당으로 이어 보기"),
        ("arch-p52", "book-sinaiticus", "가장 오래된 신약 전권 「시나이 사본」으로 가기"),
        ("arch-p52", "ob-qumran", "사막 동굴 항아리 속 「사해 문서」로 가기"),
        ("mus-guido", "sil-score", "여섯 줄 가락을 기록한 「고요한 밤 악보」로 가기"),
        ("mus-guido", "mus2-tallis", "40성부로 확장된 탤리스 「스펨 인 알리움」으로 가기"),
        ("mus2-tallis", "house-sophia", "거대한 돔 울림통 「하기아 소피아」로 가기"),
        ("art-rouault", "house-chapelle", "샤르트르·생트샤펠 색유리 납선 예술로 가기"),
        ("art-rouault", "aa-leenamgyu", "빛을 빚은 한국 유리화 「이남규 스테인드글라스」로 가기"),
    ]
    for s, t, lbl in curated_anchors:
        if s in nodes and t in nodes:
            raw_edges.append((s, t, lbl, "", "go"))

    pair_map = {}
    for s_raw, t_raw, lbl, why, kind in raw_edges:
        s = resolve_id(s_raw)
        t = resolve_id(t_raw)
        if not s or not t or s == t:
            continue
        key = (s, t) if s < t else (t, s)
        if key not in pair_map:
            pair_map[key] = {"a": key[0], "b": key[1], "ab": False, "ba": False, "la": "", "lb": "", "why": why[:60] if why else "", "kind": kind}
        rec = pair_map[key]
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

    # Overlay primary-source-verified historical transmissions (strictly origin year < destination year!)
    verified_pair_why: dict[tuple[str, str], str] = {}
    for src_raw, dst_raw, basis in VERIFIED_TRANSMISSIONS:
        src = resolve_id(src_raw)
        dst = resolve_id(dst_raw)
        if not src or not dst:
            raise ValueError(f"Unresolved VERIFIED_TRANSMISSIONS pair: {src_raw} -> {dst_raw}")
        if nodes[src]["year"] >= nodes[dst]["year"]:
            raise ValueError(
                f"Chronology violation in VERIFIED_TRANSMISSIONS: {src} ({nodes[src]['year']}) -> {dst} ({nodes[dst]['year']})"
            )
        verified_pair_why[(src, dst)] = basis
        key = (src, dst) if src < dst else (dst, src)
        if key not in pair_map:
            pair_map[key] = {
                "a": key[0], "b": key[1],
                "ab": (src == key[0]), "ba": (src != key[0]),
                "la": "", "lb": "", "why": "", "kind": "hist",
            }
        pair_map[key]["hist"] = {"from": src, "to": dst, "why": basis}

    # Compile and strictly validate the 10 curated historical routes
    compiled_routes = []
    for rt in HISTORICAL_ROUTES:
        stops_out = []
        stop_ids = set()
        for idx_s, st in enumerate(rt["stops"], start=1):
            sid = resolve_id(st["id"])
            if not sid:
                raise ValueError(f"Route {rt['id']} stop {st['id']} not found in nodes")
            sn = nodes[sid]
            if sn.get("lat") is None or sn.get("lon") is None:
                raise ValueError(f"Route {rt['id']} stop {sid} has no geographic coordinates")
            stop_ids.add(sid)
            stops_out.append({
                "step": idx_s,
                "id": sid,
                "role": st["role"],
                "note": st["note"],
            })
        links_out = []
        raw_links = rt.get("links") or [
            (rt["stops"][i]["id"], rt["stops"][i + 1]["id"])
            for i in range(len(rt["stops"]) - 1)
        ]
        for u_raw, v_raw in raw_links:
            u = resolve_id(u_raw)
            v = resolve_id(v_raw)
            if not u or not v or u not in stop_ids or v not in stop_ids:
                raise ValueError(f"Invalid route link {u_raw} -> {v_raw} in {rt['id']}")
            if nodes[u]["year"] >= nodes[v]["year"]:
                raise ValueError(
                    f"Route chronology violation in {rt['id']}: {u} ({nodes[u]['year']}) -> {v} ({nodes[v]['year']})"
                )
            why_txt = verified_pair_why.get((u, v), "")
            if not why_txt:
                raise ValueError(f"Route link {u} -> {v} in {rt['id']} missing from VERIFIED_TRANSMISSIONS")
            links_out.append({"from": u, "to": v, "why": why_txt})
        compiled_routes.append({
            "id": rt["id"],
            "no": rt["no"],
            "title": rt["title"],
            "eraSpan": rt["eraSpan"],
            "summary": rt["summary"],
            "cam": rt["cam"],
            "stops": stops_out,
            "links": links_out,
        })

    edges = []
    deg = {cid: 0 for cid in nodes}
    for rec in sorted(pair_map.values(), key=lambda x: (x["a"], x["b"])):
        a, b = rec["a"], rec["b"]
        deg[a] += 1
        deg[b] += 1
        edge_obj = {
            "a": a, "b": b,
            "bi": bool(rec["ab"] and rec["ba"]),
            "dir": "bi" if (rec["ab"] and rec["ba"]) else ("ab" if rec["ab"] else "ba"),
            "la": rec["la"] or f"「{nodes[b]['t']}」 이야기와 함께 읽기",
            "lb": rec["lb"] or f"「{nodes[a]['t']}」 이야기와 함께 읽기",
            "why": rec["why"], "kind": rec["kind"],
        }
        if "hist" in rec:
            edge_obj["hist"] = rec["hist"]
        edges.append(edge_obj)

    for cid, n in nodes.items():
        n["deg"] = deg.get(cid, 0)

    built_deep_cnt = sum(1 for n in nodes.values() if n["tier"] == "built_deep")
    linked_deep_cnt = len(linked_deep) or built_deep_cnt
    hist_edge_cnt = sum(1 for e in edges if "hist" in e)

    hub_payload = {
        "v": "hub-4",
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "counts": {
            "siteCards": sum(1 for n in nodes.values() if n["inSite"]),
            "linkedDeep": linked_deep_cnt,
            "builtDeep": built_deep_cnt,
            "new4v": sum(1 for n in nodes.values() if not n["inSite"]),
            "totalNodes": len(nodes),
            "totalEdges": len(edges),
            "goEdges": sum(1 for e in edges if e["kind"] == "go"),
            "biGoEdges": sum(1 for e in edges if e["kind"] == "go" and e["bi"]),
            "histEdges": hist_edge_cnt,
            "histRoutes": len(compiled_routes),
            "beyondCards": len(BEYOND_MAP),
            "mappedCards": sum(1 for n in nodes.values() if n.get("lat") is not None),
            "globalCards": sum(1 for n in nodes.values() if n.get("lat") is None),
        },
        "chapters": [{"id": c["id"], "no": c["no"], "t": c["t"], "color": c["color"]} for c in chapters],
        "eras": ERAS,
        "regions": REGIONS,
        "cultureSpheres": CULTURE_SPHERES,
        "historicalRoutes": compiled_routes,
        "nodes": list(nodes.values()),
        "edges": edges,
    }
    out_hub = SITE / "data" / "hub-graph.json"
    out_hub.write_text(json.dumps(hub_payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    beyond_demos = {
        "cards": [
            {
                "id": "sci-meridian",
                "group": "1차 · 천문·점자·회전",
                "chNo": 4, "chTitle": "책이 된 말씀",
                "batch": "묶음 108 · 과학과 시간, 병원을 낳은 수도원",
                "title": "볼로냐 산 페트로니오 대성당의 자오선",
                "subtitle": "부활절 날짜를 바로잡으려 성당 지붕에 뚫은 작은 햇빛 구멍",
                "where": "1576년 · 1655년 · 이탈리아 볼로냐 산 페트로니오 대성당",
                "lead": "춘분과 부활절 날짜가 계절과 어긋나자, 천문학자 카시니는 1655년 성당 지붕 27.07미터 높이에 작은 구멍을 뚫고 바닥에 66.8미터 황동 자오선을 깔았어요. 오늘 실제 날짜에 볼로냐 정오의 햇빛이 어디에 닿는지 직접 움직여 보세요.",
                "leadKid": "성당 천장 구멍으로 정오 햇빛 동그라미가 내려와! 오늘 낮 12시에는 바닥 황동선 어디에 닿을까?",
                "mod": "meridian", "preset": "bologna",
                "facts": [
                    {"k": "천장 채광공 높이 · 황동선 길이", "v": "높이 27.07 m · 바닥 선 66.8 m (지구 둘레의 60만분의 1)"},
                    {"k": "천문사적 성취", "v": "태양 원반 크기의 계절 변화로 케플러 제2법칙(지구의 타원 공전)을 실증"},
                ],
                "sources": [
                    {"t": "볼로냐 산 페트로니오 대성당 공식 해설 — 카시니의 자오선(La Meridiana)", "u": "https://www.basilicadisanpetronio.org/basilica/arte-e-storia/la-meridiana/"},
                ],
            },
            {
                "id": "poly-braille",
                "group": "1차 · 천문·점자·회전",
                "chNo": 4, "chTitle": "책이 된 말씀",
                "batch": "묶음 107 · 다국어 대성경과 손끝의 성경",
                "title": "루이 브라이의 여섯 점과 손끝으로 읽는 성경",
                "subtitle": "열다섯 살 소년이 어둠 속에서 뚫어 낸 여섯 개의 점",
                "where": "1824년 파리 왕립맹아학교 · 1926년 서울 송암 박두성 훈맹정음",
                "lead": "열다섯 살 소년 루이 브라이는 1824년 손가락 끝 한 마디 안에 들어오는 ‘가로 2열 × 세로 3행’ 여섯 점 체계를 완성했어요. 파리 성당 오르간 반주자였던 그의 오르간 화음과 함께 ‘빛(LUX · 훈맹정음 빛)’을 직접 찍어 보세요.",
                "leadKid": "깜깜한 밤에도 손끝으로 읽는 여섯 개의 볼록한 점이야! 직접 눌러서 ‘빛’ 글자를 찍어 볼까?",
                "mod": "braille", "preset": "lux",
                "facts": [
                    {"k": "점자 한 칸 규격", "v": "가로 2열 × 세로 3행 = 6점 (63가지 조합)"},
                    {"k": "한국의 이어짐", "v": "1926년 송암 박두성의 한글 점자 『훈맹정음』 및 1957년 『점자 성경전서』 전 25권 완간"},
                ],
                "sources": [
                    {"t": "프랑스 쿠브레 루이 브라이 생가 박물관 아카이브", "u": "https://museelouisbraille.com/"},
                    {"t": "한국민족문화대백과사전 — 송암 박두성과 『훈맹정음』", "u": "https://encykorea.aks.ac.kr/Article/E0020653"},
                ],
            },
            {
                "id": "epi2-schwibbogen",
                "group": "1차 · 천문·점자·회전",
                "chNo": 1, "chTitle": "기다림과 성탄",
                "batch": "묶음 127 · 성탄 끝자락과 겨울 등불",
                "title": "광부의 빛 아치 슈비보겐",
                "subtitle": "깊은 갱도에서 올라올 가족을 위해 창가에 켜 둔 열한 개의 촛불",
                "where": "1740년 독일 작센 에르츠산맥 요한게오르겐슈타트",
                "lead": "한겨울 해가 일찍 저무는 독일 에르츠산맥 광산 마을에서, 광부 가족들은 갱도 입구의 둥근 하늘을 닮은 촛대 아치를 창가에 켜 두었어요. 방 안 그림자를 움직여 보고, 눈 내리는 바깥 골목길 시점으로 180도 뒤집어 보세요.",
                "leadKid": "창가 촛불 아치를 눈 내리는 바깥 밤길에서 바라보면 집으로 돌아오는 등불이 된대! 창밖으로 뒤집어 볼까?",
                "mod": "rotate", "preset": "schwibbogen",
                "facts": [
                    {"k": "현존 최고 실물", "v": "1740년 대장장이 요한 텔러 제작 철제 슈비보겐 (슈바르첸베르크 성 박물관)"},
                ],
                "sources": [
                    {"t": "독일 슈바르첸베르크 성 박물관(Perla Castrum) 공식 안내", "u": "https://www.schwarzenberg.de/de/perla-castrum.html"},
                ],
            },
            {
                "id": "art2-conques",
                "group": "1차 · 천문·점자·회전",
                "chNo": 3, "chTitle": "그림과 유리",
                "batch": "묶음 128 · 실로 짠 성경과 순례길 팀파눔",
                "title": "콩크 생트푸아 대성당 팀파눔",
                "subtitle": "산골 순례길 성당 문 위, 촛불 각도에 따라 살아나는 124명 돌 부조",
                "where": "12세기 초 · 프랑스 남부 콩크(산티아고 순례길)",
                "lead": "해 질 녘 횃불과 촛불을 든 중세 순례자들이 성당 문 앞에 섰을 때, 반원형 돌판(팀파눔)에 깎인 124명의 인물과 글자 띠는 빛이 비껴드는 각도에 따라 깊은 음영을 드리우며 살아 움직였어요.",
                "leadKid": "성당 문 위 돌 조각에 촛불을 왼쪽, 오른쪽에서 비추면 그림자가 어떻게 달라질까?",
                "mod": "rotate", "preset": "conques",
                "facts": [
                    {"k": "조각 제원", "v": "가로 6.7 m · 높이 3.6 m 로마네스크 반원형 석조 부조 · 124인상"},
                ],
                "sources": [
                    {"t": "콩크 관광청 문화유산 아카이브 — 생트푸아 수도원 성당 서쪽 팀파눔", "u": "https://www.tourisme-conques.fr/fr/patrimoine-mondial/le-tympan"},
                ],
            },
            {
                "id": "lent-tenebrae",
                "group": "2차 신규 · 전례·고고학·음향·광학",
                "chNo": 2, "chTitle": "고난과 부활",
                "batch": "묶음 101 · 재의 수요일부터 성금요일까지",
                "title": "테네브레 촛대와 미제레레",
                "subtitle": "열다섯 초가 하나씩 꺼지며 깊어지는 어둠과 마지막 한 줄기 빛",
                "where": "중세 수도원 성주간 전례 · 바티칸 시스티나 성당",
                "lead": "라틴어로 ‘어둠(Tenebrae)’이라 부르는 성주간 밤 예배에서는 삼각형 나무 촛대에 꽂힌 열다섯 자루 초를 시편 한 편이 끝날 때마다 하나씩 껐어요. 열네 자루를 차례로 꺼서 성당 조도를 낮추고, 꼭대기 15번째 초가 제대 뒤로 숨었다가 『미제레레』 화음 속에 돌아오는 순간을 체험해 보세요.",
                "leadKid": "세모 모양 촛대에 꽂힌 초 열다섯 개를 하나씩 끌 때마다 방 안이 점점 어두워져! 맨 꼭대기 마지막 초는 왜 끝까지 끄지 않을까?",
                "mod": "tenebrae", "preset": "tenebrae",
                "facts": [
                    {"k": "삼각 촛대 구성", "v": "양쪽 빗변 밀랍초 14자루 + 꼭대기 흰 초(그리스도의 초) 1자루 = 총 15자루"},
                    {"k": "음악사 일화", "v": "촛불이 모두 꺼진 어둠 속에서 울리던 알레그리 『미제레레』(1638)를 열네 살 모차르트가 한 번 듣고 기억해 악보로 옮긴 일화로 유명해요"},
                ],
                "sources": [
                    {"t": "가톨릭 백과사전(New Advent) — 테네브레 전례와 삼각 촛대(Hearse)", "u": "https://www.newadvent.org/cathen/14506a.htm"},
                ],
            },
            {
                "id": "arch-p52",
                "group": "2차 신규 · 전례·고고학·음향·광학",
                "chNo": 4, "chTitle": "책이 된 말씀",
                "batch": "묶음 106 · 모래와 동굴이 지킨 성경 고고학",
                "title": "요한복음 파피루스 조각 P52",
                "subtitle": "신용카드만 한 갈색 풀종이 앞뒷면에 남은 2세기 글씨와 ‘책(코덱스)’의 증거",
                "where": "서기 125~150년 무렵 필사 · 영국 맨체스터 존 라이랜즈 도서관 소장",
                "lead": "지갑 속 신용카드(85.6×53.98mm)와 거의 같은 크기(89×60mm)인 이 작은 파피루스 조각은 오늘날 전해지는 가장 오래된 신약성경 사본 조각이에요. 왜 두루마리가 아니라 일찌감치 ‘접은 책(코덱스)’이었는지, 신용카드 1:1 중첩과 앞뒷면 3D 투과 뒤집기로 직접 확인해 보세요.",
                "leadKid": "엄마 아빠 지갑 속 카드만 한 옛날 풀종이 조각에 앞뒤로 글씨가 적혀 있대! 신용카드를 대어 보고 앞뒤로 뒤집어 볼까?",
                "mod": "p52", "preset": "p52",
                "facts": [
                    {"k": "실물 제원 · 잔존 글자", "v": "세로 8.9 cm × 가로 6.0 cm · 앞면 7줄 + 뒷면 7줄 · 그리스어 대문자 114글자"},
                    {"k": "코덱스(책) 결정적 증거", "v": "앞면(요한 18:31-33) 바로 뒷면에 18:37-38이 적혀 있어, 한 쪽 약 18줄짜리 접은 책이었음이 수학적으로 증명돼요"},
                ],
                "sources": [
                    {"t": "맨체스터 대학교 디지털 컬렉션 — Rylands Greek P. 457 (Papyrus 52) 공식 고해상도 원문", "u": "https://www.digitalcollections.manchester.ac.uk/view/MS-GREEK-P-00457"},
                ],
            },
            {
                "id": "mus-guido",
                "group": "2차 신규 · 전례·고고학·음향·광학",
                "chNo": 8, "chTitle": "노래가 된 믿음",
                "batch": "묶음 115 · 도레미와 파이프오르간, 바흐의 서명",
                "title": "아레초의 귀도와 ‘귀도의 손’ 계이름",
                "subtitle": "성 요한 찬미가 첫 글자와 왼손 손바닥 마디에서 태어난 ‘도레미파솔라’",
                "where": "1025년 무렵 · 이탈리아 아레초 대성당 · 폼포사 수도원",
                "lead": "악보 없이 귀로만 외워 부르느라 몇 년씩 걸리던 중세 수도원에서, 수도사 아레초의 귀도는 네 줄 악보(노란 C줄·붉은 F줄)를 긋고 성 요한 찬미가의 여섯 구절 첫 음절(Ut·Re·Mi·Fa·Sol·La)을 계이름으로 삼았어요. 왼손 마디를 직접 짚어 6음계를 울려 보세요.",
                "leadKid": "우리가 부르는 ‘도레미파솔라’가 천 년 전 수도사 아저씨의 손바닥 마디 놀이에서 시작됐대! 손가락 마디를 톡톡 눌러 소리 내 볼까?",
                "mod": "polyphony", "preset": "guido",
                "facts": [
                    {"k": "계이름의 기원", "v": "성 요한 찬미가 『Ut queant laxis』 각 구절 첫 음이 C-D-E-F-G-A 한 계단씩 올라가는 원리 (훗날 Ut → Do로 변경)"},
                ],
                "sources": [
                    {"t": "브리태니커 백과사전 — Guido d’Arezzo와 귀도의 손(Guidonian Hand)", "u": "https://www.britannica.com/biography/Guido-dArezzo-Italian-musician"},
                ],
            },
            {
                "id": "mus2-tallis",
                "group": "2차 신규 · 전례·고고학·음향·광학",
                "chNo": 8, "chTitle": "노래가 된 믿음",
                "batch": "묶음 132 · 도형 음표 합창과 40성부 소리의 성당",
                "title": "토머스 탤리스 40성부 『스펨 인 알리움』",
                "subtitle": "다섯 성부 여덟 합창단이 둥글게 둘러서서 파도처럼 주고받는 소리의 건축",
                "where": "1570년 무렵 · 영국 런던 넌서치 궁전 팔각 홀 추정",
                "lead": "르네상스 영국 작곡가 토머스 탤리스는 무려 마흔 개의 독립된 목소리(5성부 합창단 8개)가 한 사람도 겹치지 않고 둥글게 서서 노래하는 『스펨 인 알리움』을 썼어요. 원형 8개 합창단을 켜고 끄며 왼쪽에서 오른쪽으로 휘감아 도는 입체 음향(Stereo Panner)을 들어 보세요.",
                "leadKid": "여덟 팀의 합창단이 나를 둥글게 에워싸고 왼쪽부터 오른쪽으로 파도타기하듯 노래한대! 한가운데 서서 귀 기울여 볼까?",
                "mod": "polyphony", "preset": "tallis",
                "facts": [
                    {"k": "성부 편성", "v": "8개 합창단 × 5성부(소프라노·알토·테너·바리톤·베이스) = 독립 40성부"},
                ],
                "sources": [
                    {"t": "대영도서관(British Library) 소장 초기 필사보 Egerton MS 3512 해설", "u": "https://www.bl.uk/"},
                ],
            },
            {
                "id": "art-rouault",
                "group": "2차 신규 · 전례·고고학·음향·광학",
                "chNo": 3, "chTitle": "그림과 유리",
                "batch": "묶음 104 · 북유럽 거장과 숨은 예배당, 검은 윤곽선",
                "title": "조르주 루오와 스테인드글라스 검은 납선",
                "subtitle": "열네 살 색유리 공방 소년이 평생 화폭에 새긴 굵은 검은 테두리의 광학 비밀",
                "where": "1885년 파리 색유리 수리 공방 · 1945년 아시 성당 스테인드글라스",
                "lead": "왜 조르주 루오의 그림에는 유난히 굵고 검은 테두리가 그어져 있을까요? 열네 살 때 중세 색유리 수리 공방에서 일한 그는, 유리 조각 사이의 ‘검은 납선(Plomb)’이 빛의 번짐을 막아 빨강과 파랑을 보석처럼 타오르게 한다는 사실을 몸으로 배웠어요. 납선 슬라이더를 직접 껐다 켜 보세요.",
                "leadKid": "알록달록한 색유리 사이에 까만 테두리를 그으면 똑같은 색깔인데도 갑자기 보석처럼 반짝인대! 까만 선을 지웠다가 다시 그어 볼까?",
                "mod": "rouault", "preset": "rouault",
                "facts": [
                    {"k": "광학 원리", "v": "색유리 인접면의 빛 번짐(Halation) 차단 및 명도·채도 동시 대비(Simultaneous Contrast) 극대화"},
                ],
                "sources": [
                    {"t": "파리 퐁피두 센터(Centre Pompidou) 조르주 루오 컬렉션 및 생애 아카이브", "u": "https://www.centrepompidou.fr/"},
                ],
            },
        ]
    }
    out_beyond = SITE / "data" / "beyond-demos.json"
    out_beyond.write_text(json.dumps(beyond_demos, ensure_ascii=False, indent=2), encoding="utf-8")

    print("Generated:", out_hub, f"({out_hub.stat().st_size // 1024} KB)")
    print("Counts:", json.dumps(hub_payload["counts"], ensure_ascii=False))
    print("Generated:", out_beyond, f"({out_beyond.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
