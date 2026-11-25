# -*- coding: utf-8 -*-
"""전권 탐색 허브(hub-graph.json) 및 [기준 너머] 체험 쇼케이스(beyond-demos.json) 정적 데이터 빌더.

원칙:
- 기존 cards/*.py, kit/build.py, kit/check.py, site/data/index.json, site/data/ch-*.json을 일절 수정하지 않아요.
- deep_src/ 폴더는 일절 읽거나 건드리지 않아요(다른 에이전트의 도판 다운로드 작업 완벽 보호).
- site/data/hub-graph.json 과 site/data/beyond-demos.json 만 생성해요.
"""
import json, re
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
SITE = REPO / "site"
PREP = REPO / "tools" / "deep" / "prep"

CHAP_KO_TO_ID = {
    1: "christmas", 2: "easter", 3: "art", 4: "word",
    5: "abbey", 6: "east", 7: "reform", 8: "song",
    9: "story", 10: "screen", 11: "care", 12: "korea",
}

ERAS = [
    {"id": "ancient",  "t": "고대 · 초대교회",      "range": "1~4세기 (~400)",      "min": -1000, "max": 400},
    {"id": "medieval", "t": "비잔틴 · 중세",        "range": "5~14세기 (401~1399)", "min": 401,   "max": 1399},
    {"id": "earlymod", "t": "르네상스 · 종교개혁",  "range": "15~17세기 (1400~1699)", "min": 1400, "max": 1699},
    {"id": "modern",   "t": "근대 · 세계 선교",     "range": "18~19세기 (1700~1899)", "min": 1700, "max": 1899},
    {"id": "contemp",  "t": "근현대 · 오늘",        "range": "20~21세기 (1900~)",   "min": 1900,  "max": 2100},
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

# 고증 매핑 정밀화: 시대·주제가 직접 일치하는 본래 타깃 카드 및 실물 건축·공예 카드에만 한정!
BEYOND_MAP = {
    # 1차 모듈 (자오선·태양고도 / 6점 점자 / 빛·그림자·시점 회전)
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
    # 2차 명품 모듈 4종 (테네브레 / P52 코덱스 / 귀도의 손 & 40성부 공간음향 / 루오 검은 납선)
    "lent-tenebrae":    {"mod": "tenebrae",  "preset": "tenebrae",    "badge": "테네브레 15촛불 소등 & 조도 변화"},
    "arch-p52":         {"mod": "p52",       "preset": "p52",         "badge": "P52 신용카드 1:1 대조 & 양면 코덱스"},
    "mus-guido":        {"mod": "polyphony", "preset": "guido",       "badge": "귀도의 손 6음계 손바닥 마디 연주"},
    "mus2-tallis":      {"mod": "polyphony", "preset": "tallis",      "badge": "40성부 8합창단 360° 원형 공간음향"},
    "art-rouault":      {"mod": "rouault",   "preset": "rouault",     "badge": "루오 스테인드글라스 검은 납선 실험"},
}

SHOWCASE_IDS = {
    "sci-meridian", "poly-braille", "epi2-schwibbogen", "art2-conques", "ch-wieliczka",
    "lent-tenebrae", "arch-p52", "mus-guido", "mus2-tallis", "art-rouault",
}


def parse_year(texts, ch_id=""):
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
        y0 = (c - 1) * 100 + 50
        return y0, f"{c}세기"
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
    if any(k in blob for k in ("그리스", "아토스", "메테오라", "파트모스", "콘스탄티노폴리스", "이스탄불", "비잔틴", "소피아", "러시아", "모스크바", "상트페테르부르크", "우크라이나", "폴란드", "크라쿠프", "비엘리치카", "야스나", "불가리아", "릴라", "보야나", "세르비아", "스투데니차", "데차니", "오흐리드", "루마니아", "보로네츠", "마라무레슈", "조지아", "므츠헤타", "겔라티", "게르게티", "바르지아", "아르메니아", "게가르드", "하흐파트", "타테브", "키프로스", "발칸", "슬라브", "정교회")):
        return "east_ortho"
    if any(k in blob for k in ("이탈리아", "로마", "바티칸", "볼로냐", "피렌체", "라벤나", "밀라노", "나폴리", "베네치아", "아시시", "그레초", "몬테카시노", "수비아코", "오르비에토", "아레초", "시칠리아", "몬레알레", "스페인", "세비야", "톨레도", "바르셀로나", "사그라다", "몬세라트", "산티아고", "아빌라", "만레사", "포르투갈", "파티마")):
        return "med_rome"
    if any(k in blob for k in ("독일", "드레스덴", "뉘른베르크", "라우샤", "에르츠", "아우크스부르크", "마인츠", "비텐베르크", "라이프치히", "보름스", "아헨", "쾰른", "오토보이렌", "비스", "오버아머가우", "프랑스", "파리", "샤르트르", "생트샤펠", "노트르담", "랭스", "아미앵", "클뤼니", "롱샹", "루르드", "콩크", "앙제", "프로방스", "영국", "런던", "캔터베리", "솔즈베리", "케임브리지", "옥스퍼드", "린디스판", "윈체스터", "맨체스터", "탤리스", "아일랜드", "켈스", "더블린", "네덜란드", "암스테르담", "벨기에", "안트베르펜", "플랑드르", "스위스", "제네바", "장크트갈렌", "아인지델른", "오스트리아", "빈", "잘츠부르크", "멜크", "오버른도르프", "체코", "프라하", "보헤미아", "스웨덴", "웁살라", "노르웨이", "보르군", "덴마크", "핀란드")):
        return "west_eu"
    if ch_id == "east":
        return "east_ortho"
    return "global"


def main():
    ix = json.loads((SITE / "data" / "index.json").read_text(encoding="utf-8"))
    chapters = ix["chapters"]
    ch_by_id = {c["id"]: c for c in chapters}
    sets = ix["sets"]
    linked_deep = ix.get("deep", {})

    full_cards, full_items, full_stories = {}, {}, {}
    for ch in chapters:
        d = json.loads((SITE / "data" / f"ch-{ch['id']}.json").read_text(encoding="utf-8"))
        full_cards.update(d.get("cards", {}))
        full_items.update(d.get("items", {}))
        full_stories.update(d.get("stories", {}))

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

    mf_path = PREP / "cards_sync_manifest.json"
    mf = json.loads(mf_path.read_text(encoding="utf-8")) if mf_path.exists() else {}
    comp_cards = mf.get("completed_cards", [])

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

    nodes = {}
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

        for also_ref in (fc.get("also") or []):
            if also_ref in full_items:
                other_cid = ix["items"].get(also_ref, {}).get("card")
                if other_cid and other_cid != cid:
                    raw_edges.append((cid, other_cid, f"함께 보기 · {full_items[also_ref]['t']}", "", "also"))

    for tid, cc in comp_by_target.items():
        if tid in nodes:
            continue
        m_ch = re.search(r"제?(\d+)장", cc.get("chap", ""))
        ch_no = int(m_ch.group(1)) if m_ch else 4
        ch_id = CHAP_KO_TO_ID.get(ch_no, "word")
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
            "deep": f"beyond.html#{tid}" if tid in SHOWCASE_IDS else "",
            "has4v": True,
            "mod": mod,
            "year": y_num,
            "yearLabel": y_lbl,
            "era": era_of(y_num),
            "region": reg,
            "place": cc.get("batch_label", "")[:42],
            "q": cc.get("q", "").strip("“”\" "),
            "kq": cc.get("kq", "").strip("“”\" "),
            "img": "",
            "cv": [50, 45],
            "typ": True,
            "beyond": BEYOND_MAP.get(tid),
        }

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
            if line.startswith("#") or "카드 ID" in line or "'id':" in line or '"id":' in line:
                for cand in id_pat.findall(line):
                    rc = resolve_id(cand)
                    if rc and ("qx" not in line.lower()) and ("go" not in line.lower()):
                        cur_cid = rc
                        break
            if cur_cid and ("go" in line or "↔" in line or "cid" in line):
                for m_c in re.finditer(r"['\"]?cid['\"]?\s*:\s*['\"]([A-Za-z0-9-]+)['\"]", line):
                    dst = resolve_id(m_c.group(1))
                    if dst and dst != cur_cid:
                        mt = re.search(r"['\"]?t['\"]?\s*:\s*['\"]([^'\"]+)['\"]", line)
                        raw_edges.append((cur_cid, dst, mt.group(1) if mt else f"「{nodes[dst]['t']}」 카드로 가기", "", "go"))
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

    hub_payload = {
        "v": "hub-2",
        "counts": {
            "siteCards": sum(1 for n in nodes.values() if n["inSite"]),
            "linkedDeep": len(linked_deep),
            "builtDeep": sum(1 for n in nodes.values() if n["tier"] == "built_deep"),
            "new4v": sum(1 for n in nodes.values() if not n["inSite"]),
            "totalNodes": len(nodes),
            "totalEdges": len(edges),
            "goEdges": sum(1 for e in edges if e["kind"] == "go"),
            "beyondCards": len(BEYOND_MAP),
        },
        "chapters": [{"id": c["id"], "no": c["no"], "t": c["t"], "color": c["color"]} for c in chapters],
        "eras": ERAS,
        "regions": REGIONS,
        "nodes": list(nodes.values()),
        "edges": edges,
    }
    out_hub = SITE / "data" / "hub-graph.json"
    out_hub.write_text(json.dumps(hub_payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    # 1차 + 2차 전체 9개 대표 카드 체험관 데이터 (deep_src 무접근 · 자체 정밀 도해 및 사이트 내 검증 자산 사용)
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
