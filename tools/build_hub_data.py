# -*- coding: utf-8 -*-
"""전권 탐색 허브(hub-graph.json) 및 [기준 너머] 체험 쇼케이스(beyond-demos.json) 정적 데이터 빌더.

원칙:
- 기존 cards/*.py, kit/build.py, kit/check.py, site/data/index.json, site/data/ch-*.json을 일절 수정하지 않아요.
- site/data/hub-graph.json 과 site/data/beyond-demos.json, site/ext/img/* 만 생성해요.
"""
import json, os, re, glob, shutil
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
ROOT = REPO.parent
SITE = REPO / "site"
PREP = REPO / "tools" / "deep" / "prep"
DEEP_SRC = ROOT / "deep_src"
EXT_IMG = SITE / "ext" / "img"

CHAP_KO_TO_ID = {
    1: "christmas", 2: "easter", 3: "art", 4: "word",
    5: "abbey", 6: "east", 7: "reform", 8: "song",
    9: "story", 10: "screen", 11: "care", 12: "korea",
}

ERAS = [
    {"id": "ancient",  "t": "고대 · 초대교회",      "range": "1~4세기 (~400)",    "min": -1000, "max": 400},
    {"id": "medieval", "t": "비잔틴 · 중세",        "range": "5~14세기 (401~1399)", "min": 401,   "max": 1399},
    {"id": "earlymod", "t": "르네상스 · 종교개혁",  "range": "15~17세기 (1400~1699)", "min": 1400, "max": 1699},
    {"id": "modern",   "t": "근대 · 세계 선교",     "range": "18~19세기 (1700~1899)", "min": 1700, "max": 1899},
    {"id": "contemp",  "t": "근현대 · 오늘",        "range": "20~21세기 (1900~)",  "min": 1900,  "max": 2100},
]

REGIONS = [
    {"id": "west_eu",    "t": "서유럽 · 알프스",         "sub": "독일·프랑스·영국·네덜란드·스위스·북유럽", "x": 44, "y": 28},
    {"id": "med_rome",   "t": "이탈리아 · 이베리아",     "sub": "로마·볼로냐·피렌체·스페인·포르투갈",     "x": 42, "y": 42},
    {"id": "east_ortho", "t": "동유럽 · 발칸 · 코카서스", "sub": "그리스·콘스탄티노폴리스·러시아·조지아·아르메니아", "x": 56, "y": 34},
    {"id": "mena_af",    "t": "성지 · 이집트 · 아프리카", "sub": "예루살렘·시나이·이집트·시리아·에티오피아", "x": 55, "y": 54},
    {"id": "americas",   "t": "아메리카 · 대서양",       "sub": "미국·멕시코·과테말라·콜롬비아·페루",     "x": 21, "y": 45},
    {"id": "korea_asia", "t": "한반도 · 동아시아",       "sub": "서울·평양·강화·김제·만주·중국·일본",     "x": 80, "y": 40},
    {"id": "global",     "t": "보편 전통 · 여러 지역",   "sub": "전 세계 교회가 함께 나누는 절기·말·이야기", "x": 68, "y": 68},
]

BEYOND_MAP = {
    "sci-meridian":     {"mod": "meridian", "preset": "bologna",    "badge": "실시간 자오선 햇빛 계산"},
    "lit-pantheon":     {"mod": "meridian", "preset": "pantheon",   "badge": "판테온 오큘러스 햇빛 계산"},
    "house-chapelle":   {"mod": "meridian", "preset": "chapelle",   "badge": "생트샤펠 태양 고도 시뮬레이터"},
    "house-sophia":     {"mod": "meridian", "preset": "sophia",     "badge": "하기아 소피아 40창 햇빛 계산"},
    "sf-sagrada":       {"mod": "meridian", "preset": "sagrada",    "badge": "사그라다 파밀리아 빛 고도"},
    "poly-braille":     {"mod": "braille",  "preset": "lux",        "badge": "6점 점자 직접 타각기"},
    "kor2-parkduseong": {"mod": "braille",  "preset": "hangul",     "badge": "훈맹정음 6점 점자 타각기"},
    "ob-argenteus":     {"mod": "braille",  "preset": "lux",        "badge": "손끝의 성경 · 6점 점자 체험"},
    "book-sinaiticus":  {"mod": "braille",  "preset": "lux",        "badge": "손끝의 성경 · 6점 점자 체험"},
    "wd-xmas":          {"mod": "braille",  "preset": "lux",        "badge": "기호에서 점자까지 · 타각 체험"},
    "epi2-schwibbogen": {"mod": "rotate",   "preset": "schwibbogen","badge": "창안↔창밖 180° 빛·그림자 회전"},
    "craft-pyramid":    {"mod": "rotate",   "preset": "schwibbogen","badge": "촛불 그림자·시점 회전"},
    "art2-conques":     {"mod": "rotate",   "preset": "conques",    "badge": "팀파눔 부조 촛불 각도 회전"},
    "ch-wieliczka":     {"mod": "rotate",   "preset": "wieliczka",  "badge": "암염 성당 빛·그림자 회전"},
    "cat-notredame":    {"mod": "rotate",   "preset": "notredame",  "badge": "석조 부조 촛불 입사각 회전"},
    "bet-door":         {"mod": "rotate",   "preset": "betdoor",    "badge": "돌문 결 촛불 각도 비추기"},
}


def parse_year(texts, ch_id=""):
    blob = " · ".join(t for t in texts if t)
    if not blob:
        return (1890 if ch_id == "korea" else 1500), ""
    # Explicit BC / 기원전
    m_bc = re.search(r"기원전\s*(\d{1,4})\s*년", blob)
    if m_bc:
        y = -int(m_bc.group(1))
        return y, f"기원전 {abs(y)}년"
    m_bcc = re.search(r"기원전\s*(\d{1,2})\s*세기", blob)
    if m_bcc:
        c = int(m_bcc.group(1))
        return -(c * 100 - 50), f"기원전 {c}세기"
    # 3~4 digit years (100 ~ 2026)
    years = [int(m.group(1)) for m in re.finditer(r"(?<!\d)([1-9]\d{2}|1\d{3}|20[0-2]\d)\s*년?", blob)]
    valid_y = [y for y in years if 60 <= y <= 2026]
    if valid_y:
        # Prefer earliest historical anchor year unless it looks like a pure citation year
        non_cite = [y for y in valid_y if y < 2024] or valid_y
        y0 = non_cite[0]
        return y0, f"{y0}년"
    # Century (e.g. 4세기, 12세기)
    m_c = re.search(r"(?<!\d)([1-9]|1\d|20|21)\s*세기", blob)
    if m_c:
        c = int(m_c.group(1))
        y0 = (c - 1) * 100 + 50
        return y0, f"{c}세기"
    # Chapter-based sensible fallback
    defaults = {
        "christmas": (1600, "전통 절기"),
        "easter": (1200, "전통 전례"),
        "art": (1450, "중세·르네상스"),
        "word": (450, "고대·중세 사본"),
        "abbey": (1250, "중세 성당·수도원"),
        "east": (1050, "동방 교회 전통"),
        "reform": (1550, "16~17세기"),
        "song": (1740, "18세기 성악·찬송"),
        "story": (1880, "근현대 문학"),
        "screen": (1995, "현대 영화·놀이"),
        "care": (1890, "근현대 증언"),
        "korea": (1905, "개화기·근현대 한국"),
    }
    return defaults.get(ch_id, (1500, ""))


def era_of(year):
    for e in ERAS:
        if e["min"] <= year <= e["max"]:
            return e["id"]
    return "contemp" if year > 1900 else "ancient"


def parse_region(texts, ch_id=""):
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
    if any(k in blob for k in ("독일", "드레스덴", "뉘른베르크", "라우샤", "에르츠", "아우크스부르크", "마인츠", "비텐베르크", "라이프치히", "보름스", "아헨", "쾰른", "오토보이렌", "비스", "오버아머가우", "프랑스", "파리", "샤르트르", "생트샤펠", "노트르담", "랭스", "아미앵", "클뤼니", "롱샹", "루르드", "콩크", "앙제", "본(", "프로방스", "영국", "런던", "캔터베리", "솔즈베리", "케임브리지", "옥스퍼드", "린디스판", "윈체스터", "아일랜드", "켈스", "더블린", "네덜란드", "암스테르담", "벨기에", "안트베르펜", "플랑드르", "스위스", "제네바", "장크트갈렌", "아인지델른", "오스트리아", "빈", "잘츠부르크", "멜크", "오버른도르프", "체코", "프라하", "보헤미아", "스웨덴", "웁살라", "노르웨이", "보르군", "덴마크", "핀란드")):
        return "west_eu"
    if ch_id == "east":
        return "east_ortho"
    return "global"


def main():
    ix = json.loads((SITE / "data" / "index.json").read_text(encoding="utf-8"))
    chapters = ix["chapters"]
    ch_by_id = {c["id"]: c for c in chapters}
    sets = ix["sets"]

    # Load full card & item details from ch-*.json
    full_cards, full_items, full_stories = {}, {}, {}
    for ch in chapters:
        d = json.loads((SITE / "data" / f"ch-{ch['id']}.json").read_text(encoding="utf-8"))
        full_cards.update(d.get("cards", {}))
        full_items.update(d.get("items", {}))
        full_stories.update(d.get("stories", {}))

    # Map built deep HTML pages
    built_deep = {}
    for hp in sorted((SITE / "deep").glob("*.html")):
        if hp.stem == "index":
            continue
        cid = "keep-sinai" if hp.stem == "sinai" else hp.stem
        built_deep[cid] = f"deep/{hp.name}"

    # Extract DATA from built deep HTMLs (for mod, where, qx.go)
    deep_meta = {}
    raw_edges = []  # (src, dst, label, why, kind)

    for hp in sorted((SITE / "deep").glob("*.html")):
        if hp.stem in ("index", "sinai"):
            continue
        cid = hp.stem
        txt = hp.read_text(encoding="utf-8")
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

    # Also read tools/deep/cards/*.py (read-only!) for where & unbuilt 4 cards' qx.go
    for cp in sorted((REPO / "tools" / "deep" / "cards").glob("*.py")):
        cid = cp.stem
        txt = cp.read_text(encoding="utf-8")
        m_w = re.search(r"'where'\s*:\s*\(\s*'([^']+)'\s*,\s*'([^']+)'\s*\)", txt)
        if m_w:
            deep_meta.setdefault(cid, {})["where_y"] = m_w.group(1)
            deep_meta.setdefault(cid, {})["where_p"] = m_w.group(2)
        for m_go in re.finditer(r"'go'\s*:\s*\{([^{}]+)\}", txt):
            inner = m_go.group(1)
            mc = re.search(r"'cid'\s*:\s*'([a-z0-9-]+)'", inner)
            mt = re.search(r"'t'\s*:\s*'([^']+)'", inner)
            if mc:
                raw_edges.append((cid, mc.group(1), mt.group(1) if mt else "", "", "go"))

    # Load 4th-edition manifest if available
    mf_path = PREP / "cards_sync_manifest.json"
    mf = json.loads(mf_path.read_text(encoding="utf-8")) if mf_path.exists() else {}
    comp_cards = mf.get("completed_cards", [])

    # Alias map for remapped IDs
    alias_map = {
        "ch-sainte": "house-chapelle",
        "arch2-wieliczka": "ch-wieliczka",
        "east-rila": "bal-rila",
        "east-gergeti": "geo-gergeti",
        "east-stantony": "egy-anthony",
        "east-sinai": "egy-sinai",
        "mon-Subiaco": "mon4-subiacospeco",
        "mon-subiaco": "mon4-subiacospeco",
    }
    comp_by_target = {}
    for cc in comp_cards:
        raw_id = cc["id"].strip()
        tid = cc["target_id"].strip()
        alias_map[raw_id] = tid
        alias_map[raw_id.lower()] = tid
        comp_by_target[tid] = cc

    # Build Nodes dictionary
    nodes = {}
    # 1) All 477 front-site cards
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
        mod = dm.get("mod") or (cc4.get("mode", "").split()[0] if cc4 else "")
        if mod in ("-", "미상"):
            mod = ""

        tier = "built_deep" if cid in built_deep else ("front_4v" if cc4 else "front_only")
        nodes[cid] = {
            "id": cid,
            "t": c["t"],
            "sub": c["tag"],
            "ch": ch_id,
            "chNo": ch_obj["no"],
            "set": c["set"],
            "setName": sets[c["set"]]["k"],
            "inSite": True,
            "tier": tier,
            "deep": built_deep.get(cid, ""),
            "has4v": bool(cc4),
            "mod": mod,
            "year": y_num,
            "yearLabel": y_lbl or it.get("y", ""),
            "era": era_of(y_num),
            "region": reg,
            "place": place_str[:48],
            "q": c["q"],
            "kq": c["kq"],
            "img": f"img/c/{cid}.webp",
            "cv": c.get("cv", [50, 50]),
            "typ": bool(c.get("typ")),
            "beyond": BEYOND_MAP.get(cid),
        }

        # Add shared item / also links as soft edges
        for also_ref in (fc.get("also") or []):
            if also_ref in full_items:
                other_cid = ix["items"].get(also_ref, {}).get("card")
                if other_cid and other_cid != cid:
                    raw_edges.append((cid, other_cid, f"함께 보기 · {full_items[also_ref]['t']}", "", "also"))

    # 2) Add 223 unique 4th-edition new cards (not in 477) so full-book go graph has zero broken targets!
    for tid, cc in comp_by_target.items():
        if tid in nodes:
            continue
        m_ch = re.search(r"제?(\d+)장", cc.get("chap", ""))
        ch_no = int(m_ch.group(1)) if m_ch else 4
        ch_id = CHAP_KO_TO_ID.get(ch_no, "word")
        ch_obj = ch_by_id[ch_id]
        t_clean = cc["title"].strip("「」 ")
        sub_clean = cc.get("sub", "").strip()
        plot_txt = cc.get("general_plot", "")
        y_num, y_lbl = parse_year([t_clean, sub_clean, plot_txt[:220]], ch_id)
        reg = parse_region([t_clean, sub_clean, cc.get("batch_label", ""), plot_txt[:240]], ch_id)
        mod = (cc.get("mode") or "").split()[0].strip("()")
        if mod in ("-", "미상"):
            mod = ""

        nodes[tid] = {
            "id": tid,
            "t": t_clean,
            "sub": sub_clean[:50],
            "ch": ch_id,
            "chNo": ch_no,
            "set": f"b-{cc.get('batch_key', '4v')}",
            "setName": cc.get("batch_label", "4판 신규 묶음"),
            "inSite": False,
            "tier": "new_4v",
            "deep": f"beyond.html#{tid}" if tid in ("sci-meridian", "poly-braille", "epi2-schwibbogen", "art2-conques", "ch-wieliczka") else "",
            "has4v": True,
            "mod": mod,
            "year": y_num,
            "yearLabel": y_lbl,
            "era": era_of(y_num),
            "region": reg,
            "place": cc.get("batch_label", "")[:42],
            "q": cc.get("q", "").strip("“”\" "),
            "kq": cc.get("kq", "").strip("“”\" "),
            "img": "",  # Filled below if showcase image copied
            "cv": [50, 45],
            "typ": True,
            "beyond": BEYOND_MAP.get(tid),
        }

    # 3) Parse go links from restored prep/묶음_*_자료집*.md!
    known_ids = set(nodes.keys()) | set(alias_map.keys())
    id_pat = re.compile(r"\b([a-z][a-z0-9]{1,8}-[a-zA-Z0-9]{2,22})\b")

    def resolve_id(raw):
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

    for md_path in sorted(PREP.glob("묶음_*_자료집*.md")):
        txt = md_path.read_text(encoding="utf-8")
        cur_cid = None
        for line in txt.splitlines():
            # Detect section headers switching to a specific card ID
            if line.startswith("#") or "카드 ID" in line or "'id':" in line or '"id":' in line:
                for cand in id_pat.findall(line):
                    rc = resolve_id(cand)
                    if rc and ("qx" not in line.lower()) and ("go" not in line.lower()):
                        cur_cid = rc
                        break
            # Detect explicit go target on line
            if cur_cid and ("go" in line or "↔" in line or "cid" in line):
                # Explicit 'cid': 'xxx' or "cid": "xxx"
                for m_c in re.finditer(r"['\"]?cid['\"]?\s*:\s*['\"]([A-Za-z0-9-]+)['\"]", line):
                    dst = resolve_id(m_c.group(1))
                    if dst and dst != cur_cid:
                        mt = re.search(r"['\"]?t['\"]?\s*:\s*['\"]([^'\"]+)['\"]", line)
                        raw_edges.append((cur_cid, dst, mt.group(1) if mt else f"「{nodes[dst]['t']}」 카드로 가기", "", "go"))
                # Bidirectional arrow lines: cidA(...) ↔ cidB(...)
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

    # Also check tools/deep/reports/거꾸로_후보.md if present
    rev_report = REPO / "tools" / "deep" / "reports" / "거꾸로_후보.md"
    if rev_report.exists():
        for line in rev_report.read_text(encoding="utf-8").splitlines():
            found = []
            for cand in id_pat.findall(line):
                rc = resolve_id(cand)
                if rc and rc not in found:
                    found.append(rc)
            if len(found) >= 2:
                raw_edges.append((found[0], found[1], f"「{nodes[found[1]]['t']}」 카드로 가기", "", "go"))

    # Curated high-value cross-chapter anchor links guaranteed to exist
    curated_anchors = [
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
    for s, t, lbl in curated_anchors:
        if s in nodes and t in nodes:
            raw_edges.append((s, t, lbl, "", "go"))

    # Deduplicate directed edges and merge into clean undirected/bidirectional pairs
    pair_map = {}  # tuple(sorted((a,b))) -> edge dict
    for s_raw, t_raw, lbl, why, kind in raw_edges:
        s = resolve_id(s_raw)
        t = resolve_id(t_raw)
        if not s or not t or s == t:
            continue
        key = (s, t) if s < t else (t, s)
        if key not in pair_map:
            pair_map[key] = {
                "a": key[0],
                "b": key[1],
                "ab": False,
                "ba": False,
                "la": "",
                "lb": "",
                "why": why[:60] if why else "",
                "kind": kind,
            }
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

    edges = []
    deg = {cid: 0 for cid in nodes}
    for rec in pair_map.values():
        a, b = rec["a"], rec["b"]
        deg[a] += 1
        deg[b] += 1
        edges.append({
            "a": a,
            "b": b,
            "bi": bool(rec["ab"] and rec["ba"]),
            "dir": "bi" if (rec["ab"] and rec["ba"]) else ("ab" if rec["ab"] else "ba"),
            "la": rec["la"] or f"「{nodes[b]['t']}」 카드로 이어 보기",
            "lb": rec["lb"] or f"「{nodes[a]['t']}」 카드에서 이어진 이야기",
            "why": rec["why"],
            "kind": rec["kind"],
        })

    for cid, n in nodes.items():
        n["deg"] = deg.get(cid, 0)

    # Copy clean showcase images from deep_src -> site/ext/img/
    EXT_IMG.mkdir(parents=True, exist_ok=True)
    showcase_specs = [
        {
            "id": "sci-meridian",
            "src_dir": "sci-meridian",
            "prefer": [
                "San_Petronio_al_solstizio_d_estate_la_meridiana_di_Cassini_2.jpg",
                "Bologna-San_Petronio-Meridiana_di_Cassini.jpg",
                "Cassini_s_Meridian_Line_Basilica_di_San_Petronio_Bologna_26682302855.jpg",
            ],
            "out": "sci-meridian.jpg",
        },
        {
            "id": "poly-braille",
            "src_dir": "poly-braille",
            "prefer": [
                "Reading_Braille.jpg",
                "Braille_book.jpg",
                "Braille_house04.jpg",
            ],
            "out": "poly-braille.jpg",
        },
        {
            "id": "epi2-schwibbogen",
            "src_dir": "epi2-schwibbogen",
            "prefer": [
                "Erzgebirgischer_Schwibbogen_001.jpg",
                "Schwibbogen_Fenster.jpg",
                "Erzgebirgischer_Schwibbogen_002.jpg",
            ],
            "out": "epi2-schwibbogen.jpg",
        },
        {
            "id": "epi2-schwibbogen-out",
            "src_dir": "epi2-schwibbogen",
            "prefer": [
                "Schwibbogen_Fenster.jpg",
                "Erzgebirgischer_Schwibbogen_002.jpg",
            ],
            "out": "epi2-schwibbogen-window.jpg",
        },
        {
            "id": "art2-conques",
            "src_dir": "art2-conques",
            "prefer": [
                "Conques_12_Abbatiale_Sainte-Foy_-_Ext_rieur_-_Tympan_du_portail_occidental_-_02.jpg",
                "Tympan_de_l_abbatiale_Sainte-Foy_de_Conques.jpg",
                "Abbaye_Ste_Foy_Conques_04_-_Le_Porche.jpg",
            ],
            "out": "art2-conques.jpg",
        },
        {
            "id": "ch-wieliczka",
            "src_dir": "ch-wieliczka",
            "prefer": [
                "Wieliczka-kinga.jpg",
                "Kaplica_w._Kingi_3868813123.jpg",
                "Wieliczka.Kopalnia_soli.Kaplica_w.Kingi.O_tarz.jpg",
            ],
            "out": "ch-wieliczka.jpg",
        },
        {
            "id": "kor2-parkduseong",
            "src_dir": "kor2-parkduseong",
            "prefer": [
                "Japanese_and_Korean_braille_sample_text.png",
                "Braille_book.jpg",
            ],
            "out": "kor2-parkduseong.jpg",
        },
        {
            "id": "lit-pantheon",
            "src_dir": "lit-pantheon",
            "prefer": [
                "Interior_oculus_of_the_Rome_Pantheon.jpg",
                "Giovanni_Paolo_Panini_Interior_of_the_Pantheon_Rome_c._1734_NGA_165.jpg",
            ],
            "out": "lit-pantheon.jpg",
        },
    ]

    showcase_credits = {}
    for sp in showcase_specs:
        d = DEEP_SRC / sp["src_dir"]
        if not d.is_dir():
            continue
        sources_json = {}
        if (d / "_sources.json").is_file():
            try:
                sources_json = json.loads((d / "_sources.json").read_text(encoding="utf-8"))
            except Exception:
                pass
        chosen = None
        for cand in sp["prefer"]:
            p = d / cand
            if p.is_file() and 0 < p.stat().st_size <= 8 * 1024 * 1024:
                chosen = p
                break
        if not chosen:
            cands = sorted(
                [x for x in d.iterdir() if x.is_file() and not x.name.startswith("_") and x.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp")],
                key=lambda x: x.stat().st_size,
            )
            if cands:
                chosen = cands[0]
        if chosen:
            dst = EXT_IMG / sp["out"]
            shutil.copy2(chosen, dst)
            rec = sources_json.get(chosen.name, {})
            lic = rec.get("license") or "CC BY-SA / 퍼블릭 도메인"
            artist = (rec.get("artist") or "").replace("Unknown authorUnknown author", "작자 미상").strip()
            cr_parts = [p for p in [f"사진: {artist}" if artist else "", lic, "위키미디어 공용"] if p]
            showcase_credits[sp["id"]] = {
                "img": f"ext/img/{sp['out']}",
                "cr": " · ".join(cr_parts),
                "u": rec.get("page") or "https://commons.wikimedia.org/",
                "desc": rec.get("desc", ""),
            }
            if sp["id"] in nodes:
                nodes[sp["id"]]["img"] = f"ext/img/{sp['out']}"
                nodes[sp["id"]]["typ"] = False

    # Write site/data/hub-graph.json
    hub_payload = {
        "v": "hub-1",
        "counts": {
            "siteCards": sum(1 for n in nodes.values() if n["inSite"]),
            "builtDeep": sum(1 for n in nodes.values() if n["tier"] == "built_deep"),
            "new4v": sum(1 for n in nodes.values() if not n["inSite"]),
            "totalNodes": len(nodes),
            "totalEdges": len(edges),
            "goEdges": sum(1 for e in edges if e["kind"] == "go"),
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
    out_hub = SITE / "data" / "hub-graph.json"
    out_hub.write_text(json.dumps(hub_payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    # Write site/data/beyond-demos.json for standalone showcase & deep card injection
    beyond_demos = {
        "cards": [
            {
                "id": "sci-meridian",
                "chNo": 4,
                "chTitle": "책이 된 말씀",
                "batch": "묶음 108 · 과학과 시간, 병원을 낳은 수도원",
                "title": "볼로냐 산 페트로니오 대성당의 자오선",
                "subtitle": "부활절 날짜를 바로잡으려 성당 지붕에 뚫은 작은 햇빛 구멍",
                "where": "1576년 · 1655년 · 이탈리아 볼로냐 산 페트로니오 대성당",
                "lead": "성당 안이 왜 거대한 해시계가 되었을까요? 춘분과 부활절 날짜가 계절과 어긋나자, 천문학자 조반니 도메니코 카시니는 1655년 성당 지붕 27.07미터 높이에 손바닥보다 작은 구멍을 뚫고 바닥에 66.8미터 황동 자오선을 깔았어요. 오늘 실제 날짜에 볼로냐 정오의 햇빛이 성당 바닥 어디에 내려앉는지 직접 움직여 보세요.",
                "leadKid": "성당 천장 꼭대기에 뚫린 작은 구멍으로 햇빛 동그라미가 내려와! 오늘 낮 12시에는 바닥 자오선 어디에 햇빛이 닿을까?",
                "mod": "meridian",
                "preset": "bologna",
                "media": showcase_credits.get("sci-meridian", {}),
                "facts": [
                    {"k": "천장 채광공 높이", "v": "27.07 m (볼로냐 위도 44°29′38″N)"},
                    {"k": "바닥 황동선 길이", "v": "66.8 m (지구 둘레의 정확히 60만분의 1)"},
                    {"k": "역사적 발견", "v": "지구가 태양 둘레를 타원으로 돌며 겨울에 더 빨라진다는 케플러 제2법칙을 눈으로 입증"},
                ],
                "sources": [
                    {"t": "볼로냐 산 페트로니오 대성당 공식 해설 — 카시니의 자오선(La Meridiana)", "u": "https://www.basilicadisanpetronio.org/basilica/arte-e-storia/la-meridiana/"},
                    {"t": "볼로냐 대학교 천문역사박물관 — 1655년 조반니 도메니코 카시니의 관측 기록", "u": "https://sma.unibo.it/it/il-sistema-museale/museo-della-specola"},
                ],
            },
            {
                "id": "poly-braille",
                "chNo": 4,
                "chTitle": "책이 된 말씀",
                "batch": "묶음 107 · 다국어 대성경과 손끝의 성경",
                "title": "루이 브라이의 여섯 점과 손끝으로 읽는 성경",
                "subtitle": "열다섯 살 소년이 어둠 속에서 뚫어 낸 여섯 개의 점",
                "where": "1824년 파리 왕립맹아학교 · 1926년 서울 송암 박두성 훈맹정음",
                "lead": "세 살 때 아버지의 가죽 공방 송곳에 눈을 다친 소년 루이 브라이는, 열다섯 살이던 1824년 손가락 끝 한 마디 안에 쏙 들어오는 ‘가로 2열 × 세로 3행’ 여섯 점 체계를 완성했어요. 그는 평생 파리 성당의 파이프오르간 반주자로도 봉직했답니다. 오르간 화음과 진동으로 여섯 점 ‘빛(LUX · 빛)’을 직접 찍어 보세요.",
                "leadKid": "불이 꺼진 깜깜한 밤에도 손가락 끝으로 읽을 수 있는 여섯 개의 볼록한 점이야! 직접 톡톡 눌러서 ‘빛’이라는 글자를 찍어 볼까?",
                "mod": "braille",
                "preset": "lux",
                "media": showcase_credits.get("poly-braille", {}),
                "facts": [
                    {"k": "점자 한 칸 규격", "v": "가로 2열 × 세로 3행 = 6점 (총 63가지 조합)"},
                    {"k": "한국의 이어짐", "v": "1926년 11월 4일 송암 박두성이 반포한 한글 6점 점자 『훈맹정음』과 1957년 『점자 성경전서』 25권 완간"},
                    {"k": "부피의 차이", "v": "한 손에 잡히는 일반 성경 1권을 점자로 찍으면 큼직한 책 25권(아연판 2,381장)이 돼요"},
                ],
                "sources": [
                    {"t": "프랑스 쿠브레 루이 브라이 생가 박물관 공식 아카이브", "u": "https://museelouisbraille.com/"},
                    {"t": "한국민족문화대백과사전 — 송암 박두성과 『훈맹정음』(1926)", "u": "https://encykorea.aks.ac.kr/Article/E0020653"},
                ],
            },
            {
                "id": "epi2-schwibbogen",
                "chNo": 1,
                "chTitle": "기다림과 성탄",
                "batch": "묶음 127 · 성탄 끝자락과 겨울 등불",
                "title": "광부의 빛 아치 슈비보겐",
                "subtitle": "깊은 갱도에서 올라올 가족을 위해 창가에 켜 둔 열한 개의 촛불",
                "where": "1740년 독일 작센 에르츠산맥 요한게오르겐슈타트",
                "lead": "한겨울 해가 오후 세 시면 저무는 독일 에르츠산맥 광산 마을에서, 광부들은 어두운 갱도 입구의 둥근 하늘 테두리를 닮은 촛대 ‘슈비보겐(빛의 아치)’을 만들어 창가에 놓았어요. 방 안 벽에 드리운 그림자 각도를 움직여 보고, 단추를 눌러 눈보라 치는 바깥 골목길 시점으로 180도 뒤집어 보세요.",
                "leadKid": "창가에 촛불 아치를 켜 두면 방 안에서는 그림자가 춤추고, 눈 내리는 바깥 밤길에서는 집으로 돌아오는 등불이 된대! 창밖으로 나가서 바라볼까?",
                "mod": "rotate",
                "preset": "schwibbogen",
                "media": showcase_credits.get("epi2-schwibbogen", {}),
                "mediaAlt": showcase_credits.get("epi2-schwibbogen-out", {}),
                "facts": [
                    {"k": "현존 최고(最古) 실물", "v": "1740년 대장장이 요한 텔러가 만든 철제 슈비보겐 (슈바르첸베르크 성 박물관 소장)"},
                    {"k": "시점 전환의 의미", "v": "방 안 장식이 아니라, 눈보라 속 밤길을 걷는 광부와 이웃에게 건네는 창가의 인사"},
                ],
                "sources": [
                    {"t": "독일 슈바르첸베르크 성 박물관(Museum Schloss Schwarzenberg) — 1740년 슈비보겐 컬렉션", "u": "https://www.schwarzenberg.de/de/perla-castrum.html"},
                ],
            },
            {
                "id": "art2-conques",
                "chNo": 3,
                "chTitle": "그림과 유리",
                "batch": "묶음 128 · 실로 짠 성경과 순례길 팀파눔",
                "title": "콩크 생트푸아 대성당 팀파눔",
                "subtitle": "산골 순례길 성당 문 위, 124명 인물이 살아 움직이는 돌 부조",
                "where": "12세기 초 · 프랑스 남부 콩크(산티아고 순례길 길목)",
                "lead": "글을 읽지 못하던 중세 순례자들이 해 질 녘 횃불과 촛불을 들고 성당 문 앞에 섰을 때, 문 위 반원형 돌판(팀파눔)에 새겨진 124명의 인물은 빛의 각도에 따라 깊은 그림자를 드리우며 살아 움직였어요. 손가락으로 촛불 위치를 좌우로 돌려 돌결의 입체 음영을 비춰 보세요.",
                "leadKid": "성당 문 위에 돌로 깎은 사람들이 백 명도 넘게 모여 있어! 촛불을 왼쪽, 오른쪽으로 움직이면 그림자가 어떻게 바뀔까?",
                "mod": "rotate",
                "preset": "conques",
                "media": showcase_credits.get("art2-conques", {}),
                "facts": [
                    {"k": "조각 규모", "v": "가로 6.7 m · 높이 3.6 m 반원형 석조 부조 · 124개 인물상"},
                    {"k": "비껴 비추기(Raking Light)", "v": "정면 낮빛에서는 평평해 보이는 미세한 정 자국과 글자 띠가 옆에서 비춘 촛불 각도에서 선명하게 드러나요"},
                ],
                "sources": [
                    {"t": "프랑스 문화부 유산 아카이브 — 콩크 생트푸아 수도원 성당 서쪽 팀파눔", "u": "https://www.tourisme-conques.fr/fr/patrimoine-mondial/le-tympan"},
                ],
            },
            {
                "id": "ch-wieliczka",
                "chNo": 5,
                "chTitle": "성당과 수도원, 순례길",
                "batch": "묶음 109 · 나무와 소금, 바위 절벽으로 지은 성당",
                "title": "비엘리치카 소금 광산 성 킹가 성당",
                "subtitle": "지하 101미터 암염을 광부들이 정으로 깎아 만든 소금 예배당",
                "where": "1895~1963년 조각 · 폴란드 크라쿠프 근교 비엘리치카 지하 101m",
                "lead": "지하 101미터 어두운 소금 광산 한가운데, 광부 형제들과 후배 광부들이 70년에 걸쳐 회색 암염 벽을 파내어 성당을 만들고 소금 결정으로 샹들리에까지 엮었어요. 광원 각도를 돌려 반투명한 소금 부조와 샹들리에 빛의 반사를 살펴보세요.",
                "leadKid": "땅속 101미터 아래에 바닥도, 벽에 새긴 그림도, 반짝이는 샹들리에도 모두 소금으로 만든 성당이 있대!",
                "mod": "rotate",
                "preset": "wieliczka",
                "media": showcase_credits.get("ch-wieliczka", {}),
                "facts": [
                    {"k": "지하 깊이 · 공간 규모", "v": "지하 101 m · 길이 54 m · 폭 18 m · 높이 12 m"},
                    {"k": "유네스코 등재", "v": "1978년 유네스코 세계유산 제1차 등재 유산 12곳 중 하나"},
                ],
                "sources": [
                    {"t": "폴란드 비엘리치카 소금 광산 공식 아카이브 — 성 킹가 예배당(Kaplica św. Kingi)", "u": "https://www.kopalnia.pl/"},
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
