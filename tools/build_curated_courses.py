#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
첫 방문자용 '6대 테마 추천 순례 코스' & '12장 순례자 도장 여권' 정적 데이터 빌더
- 기존 cards/*.py, kit/build.py, kit/check.py, prep/, cards_staged/, deep_src/ 일체 무접촉
- 오직 site/data/index.json, site/data/ch-*.json, site/data/hub-graph.json(읽기 전용)만 참조하여
  실제 개통·검증된 카드들로만 구성된 site/data/curated-courses.json 생성
"""

from __future__ import annotations

import json
import pathlib
import sys
from datetime import datetime, timezone

sys.stdout.reconfigure(encoding="utf-8")

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
DATA_DIR = SITE / "data"
OUT_PATH = DATA_DIR / "curated-courses.json"

STAMP_SPECS = {
    1:  {"motif": "candle",        "motifKo": "대림 촛불",     "ink": "#AE3328", "place": "베들레헴 · 함부르크"},
    2:  {"motif": "palm",          "motifKo": "종려가지",      "ink": "#7A2E3A", "place": "예루살렘 · 세비야"},
    3:  {"motif": "stained_glass", "motifKo": "색유리 창",     "ink": "#233A7C", "place": "파리 · 피렌체 · 서울"},
    4:  {"motif": "scroll",        "motifKo": "두루마리",      "ink": "#8A5A1E", "place": "쿰란 · 시나이 · 마인츠"},
    5:  {"motif": "arch",          "motifKo": "아치 회랑",     "ink": "#355843", "place": "파리 · 장크트갈렌 · 로마"},
    6:  {"motif": "dome",          "motifKo": "동방 돔",       "ink": "#9C4A22", "place": "이스탄불 · 시나이 · 키이우"},
    7:  {"motif": "type_block",    "motifKo": "인쇄 활자",     "ink": "#3A465E", "place": "비텐베르크 · 제네바"},
    8:  {"motif": "organ",         "motifKo": "파이프오르간",  "ink": "#6B3D68", "place": "라이프치히 · 런던"},
    9:  {"motif": "storybook",     "motifKo": "이야기책",      "ink": "#7A4B2A", "place": "피렌체 · 옥스퍼드 · 툴라"},
    10: {"motif": "projector",     "motifKo": "활동사진기",    "ink": "#2B5B61", "place": "로마 · 코펜하겐 · 파리"},
    11: {"motif": "lantern",       "motifKo": "밤길 등불",     "ink": "#A8541F", "place": "르샹봉 · 몰로카이 · 이암"},
    12: {"motif": "hanok_tile",    "motifKo": "한옥 기와",     "ink": "#274B5E", "place": "강화 · 김제 · 명동 · 만주"},
}

COURSES_SPEC = [
    {
        "id": "advent-candles",
        "no": 1,
        "icon": "🕯️",
        "title": "대림절을 여는 촛불과 기다림 5선",
        "shortTitle": "촛불과 기다림",
        "badge": "11월 29일 대림절 시작 맞춤",
        "audience": "첫 방문자 · 차분한 겨울 입문",
        "minutes": 15,
        "kidAuto": False,
        "accent": "#AE3328",
        "desc": "어두워지는 초겨울 저녁, 하루에 창 하나를 열고 초 한 자루를 밝히며 성탄을 기다리던 사람들의 따뜻한 풍습과 노래를 따라갑니다.",
        "steps": [
            {"id": "adv-calendar",     "why": "스물네 개의 작은 창문을 하루 하나씩 열며 기다림을 세는 법부터 가볍게 시작해 보세요."},
            {"id": "lig-wreath",       "why": "함부르크 고아원 아이들의 질문에 답하려고 수레바퀴 위에 스물네 자루 초를 꽂은 첫 화환 이야기예요."},
            {"id": "adv-annunciation", "why": "피렌체 수도원 복도 끝, 두 손을 가슴에 모은 천사와 마리아의 고요한 눈맞춤 앞에 잠시 멈춰 섭니다."},
            {"id": "cus-greccio",      "why": "800년 전 겨울 숲속 동굴에 건초를 깔고 마을 사람들과 처음 성탄 구유를 차린 밤으로 걸어갑니다."},
            {"id": "sil-score",        "why": "오르간이 고장 난 시골 성당에서 기타 반주로 처음 울려 퍼진 「고요한 밤 거룩한 밤」으로 여정을 맺습니다."},
        ],
    },
    {
        "id": "winter-table-kids",
        "no": 2,
        "icon": "🍞",
        "title": "아이와 함께 떠나는 겨울 식탁과 선물 5선",
        "shortTitle": "겨울 식탁과 선물",
        "badge": "어린이 눈높이(?kid=1) 자동 켜짐",
        "audience": "초등학생 · 가족 · 주일학교",
        "minutes": 14,
        "kidAuto": True,
        "accent": "#B38B3D",
        "desc": "하얀 설탕 가루 빵과 빙글빙글 도는 성탄 피라미드, 과자 집과 호두까기 인형까지! 쉬운 말과 질문으로 자동 전환되어 아이와 함께 읽고 손으로 만져 보기 좋습니다.",
        "steps": [
            {"id": "adv-stollen",    "why": "하얀 가루 설탕을 덮어쓴 겨울 빵 슈톨렌이 왜 강보에 싸인 아기를 닮았는지 식탁 위에서 만나 봐요."},
            {"id": "craft-pyramid",  "why": "전기도 건전지도 없는데 촛불의 따뜻한 공기만으로 날개가 돌아가는 나무 피라미드를 직접 돌려 보세요."},
            {"id": "adv-nicholas",   "why": "빨간 옷의 산타클로스가 되기 훨씬 전, 밤마다 창문 너머로 몰래 선물을 건넨 성 니콜라오를 만나요."},
            {"id": "tb-gingerbread", "why": "생강과 계피 향기가 가득한 과자 집이 어떻게 겨울 장터와 아이들의 단골 성탄 놀이가 되었을까요?"},
            {"id": "mk-nutcracker",  "why": "독일 광산 마을 목수 할아버지들이 겨울밤 손끝으로 깎아 낸 호두까기 인형 병정으로 마무리해요."},
        ],
    },
    {
        "id": "cathedral-light-rest",
        "no": 3,
        "icon": "🔔",
        "title": "눈 감고 귀로 쉬어 가는 성당과 빛 5선",
        "shortTitle": "성당과 빛의 쉼표",
        "badge": "종교 배경 없이 누리는 예술 휴식",
        "audience": "비신자 · 어르신 · 예술·건축 산책",
        "minutes": 16,
        "kidAuto": False,
        "accent": "#233A7C",
        "desc": "교리를 몰라도 괜찮습니다. 천 년 된 파란 색유리 창으로 스미는 햇살과 둥근 지붕 아래 울리는 맑은 합창 속에 잠시 눈과 귀를 쉬어 가는 코스입니다.",
        "steps": [
            {"id": "house-chapelle", "why": "돌벽을 지우고 1,113장의 스테인드글라스로 사방을 감싼 파리 생트샤펠의 보석빛 상자 안으로 들어갑니다."},
            {"id": "mad-chartres",   "why": "800년 전 큰불 속에서도 살아남은 샤르트르 대성당의 깊고 투명한 코발트빛 파란 유리를 올려다봅니다."},
            {"id": "cat-notredame",  "why": "2019년 큰 화재의 아픔을 딛고 장인들의 손끝으로 다시 문을 연 파리 노트르담 대성당을 걸어 봅니다."},
            {"id": "house-sophia",   "why": "하늘에 금사슬로 매단 듯 둥글게 떠 있는 이스탄불 아야 소피아의 거대한 돔과 빛줄기를 마주합니다."},
            {"id": "sil-kings",      "why": "촛불만 밝힌 케임브리지 예배당에서 소년 독창자의 첫 소절로 시작되는 겨울 합창을 들으며 숨을 고릅니다."},
        ],
    },
    {
        "id": "stars-science-books",
        "no": 4,
        "icon": "🔭",
        "title": "별빛과 과학, 천 년의 책을 지킨 손길 5선",
        "shortTitle": "별빛·과학과 옛 책",
        "badge": "혜성·양피지·활자의 역사 추적",
        "audience": "청소년 · 역사·과학 호기심 독자",
        "minutes": 16,
        "kidAuto": False,
        "accent": "#8A5A1E",
        "desc": "밤하늘의 핼리 혜성을 화폭에 옮긴 화가부터 사막 동굴 항아리 속 두루마리, 은빛 잉크 사본과 구텐베르크의 금속 활자까지 인류 지성사의 결정적 장면들을 엮었습니다.",
        "steps": [
            {"id": "bet-giotto",      "why": "1301년 실제로 밤하늘을 가로지른 핼리 혜성을 보고 베들레헴의 꼬리별로 그려 넣은 조토의 눈을 따라갑니다."},
            {"id": "ob-qumran",       "why": "1946년 사해 절벽 동굴에 던진 돌멩이 소리로 세상에 다시 나온 2,000년 전 양피지 두루마리를 펼쳐 봅니다."},
            {"id": "book-sinaiticus", "why": "시나이산 기슭 사막 수도원이 1,600년 동안 품어 온 가장 오래된 완본 신약 성경의 낱장을 들여다봅니다."},
            {"id": "ob-argenteus",    "why": "자주색으로 물들인 송아지 가죽 위에 은빛과 금빛 잉크로 한 글자씩 새긴 6세기 ‘은 성경’을 만납니다."},
            {"id": "pr-gutenberg",    "why": "마인츠의 금속 활자 인쇄기가 어떻게 필사본의 시대를 넘어 누구나 책을 읽는 세상을 열었는지 확인합니다."},
        ],
    },
    {
        "id": "korea-tile-hangeul",
        "no": 5,
        "icon": "🌿",
        "title": "기와지붕과 한글로 피어난 이 땅의 이야기 6선",
        "shortTitle": "기와지붕과 한글",
        "badge": "한국 명화·유리화·한옥·한글 대표선",
        "audience": "온 세대 · 우리 문화유산 산책",
        "minutes": 17,
        "kidAuto": False,
        "accent": "#274B5E",
        "desc": "갓 쓰고 도포 입은 예수 그림과 한국 성당의 빛깔, 300년 우리말 성경의 역사부터 팔작 기와지붕 강화성당과 ㄱ자 한옥 김제 금산교회까지 이 땅에 스민 이야기를 걷습니다.",
        "steps": [
            {"id": "aa-kimkichang", "why": "한국전쟁 피란지 군산에서 귀가 들리지 않는 화가 김기창이 갓과 한복, 기와·초가 마을로 그려 낸 연작을 깊이 읽기로 만납니다."},
            {"id": "aa-leenamgyu",  "why": "서양 성당 유리를 흉내 내지 않고 한국 추상회화의 깊은 푸른빛과 붉은빛으로 성당 창을 채운 이남규의 유리화를 감상합니다."},
            {"id": "bb-300",        "why": "선교사가 들어오기 훨씬 전인 1801년 한글 『성경직해』부터 오늘날까지 이어진 우리말 성경 300년의 발자취를 따라갑니다."},
            {"id": "kp-ganghwa",    "why": "1900년 강화도 언덕 위에 백두산 소나무와 팔작 기와지붕으로 세운 배 모양 한옥 성당의 앞면 이야기를 펼쳐 봅니다."},
            {"id": "kch-geumsan",   "why": "남녀가 한 지붕 아래 서로를 배려하며 예배드린 ㄱ자 한옥 예배당과, 주인과 마부가 나란히 장로가 된 감동 실화를 읽습니다."},
            {"id": "kb-ross",       "why": "압록강 너머 만주에서 조선 청년들이 한 글자씩 한글 활자를 손으로 심어 펴낸 첫 한글 복음서의 탄생 순간을 만납니다."},
        ],
    },
    {
        "id": "night-neighbors-care",
        "no": 6,
        "icon": "🤝",
        "title": "어두운 밤, 이웃의 곁을 지킨 사람들 5선",
        "shortTitle": "이웃의 곁을 지킨 손",
        "badge": "돌봄 · 평화 · 연대의 실화",
        "audience": "비신자 · 교사 · 인문·평화 이야기",
        "minutes": 16,
        "kidAuto": False,
        "accent": "#A8541F",
        "desc": "총성이 멈춘 참호의 성탄 밤부터 전쟁터에서 천 년의 책 상자를 구한 피란민들, 쫓기던 아이 수천 명을 숨겨 준 산골 마을까지 어둠 속에서 등불이 된 사람들을 만납니다.",
        "steps": [
            {"id": "sil-truce",    "why": "1914년 제1차 세계대전 참호에서 적군 병사들이 총을 내려놓고 노랫소리를 따라 마주 걸어 나온 기적 같은 실화입니다."},
            {"id": "keep-najeeb",  "why": "2014년 무장 세력이 들이닥치던 밤, 이라크 수도사와 피란민 이웃들이 차 트렁크에 옛 책 상자를 싣고 지켜 낸 이야기입니다."},
            {"id": "mon-nonnberg", "why": "영화 「사운드 오브 뮤직」 뒤에 숨은 진짜 트랍 가족과 논베르크 수녀원이 폭력의 시대에 양심을 지킨 선택을 따라갑니다."},
            {"id": "res-chambon",  "why": "전쟁 중 쫓기던 아이들이 문을 두드릴 때마다 온 산골 마을 주민이 당연하다는 듯 방을 내어 준 르샹봉 마을 실화입니다."},
            {"id": "res-sendler",  "why": "아이 2,500명을 몰래 구해 내고 언젠가 부모를 찾아 주려고 유리병에 본명을 적어 사과나무 아래 묻어 둔 이레나의 용기를 읽습니다."},
        ],
    },
]

SISTER_SPACES = [
    {
        "id": "hun",
        "icon": "💬",
        "title": "질문 받기 연습실 · 함께 느끼는 방",
        "sub": "아이와 어른이 서두르지 않고 질문을 주고받으며 마음을 여는 대화 연습 공간",
        "href": "../hun/",
        "kidParam": False,
    },
    {
        "id": "vcs-ko",
        "icon": "🎨",
        "title": "성경 미술 주석 VCS 한국어판",
        "sub": "동서양 명화와 성경 본문을 나란히 펼쳐 그림 속 상징과 맥락을 깊이 읽는 미술 주석",
        "href": "../vcs-ko/",
        "kidParam": False,
    },
    {
        "id": "bible-journey",
        "icon": "🌌",
        "title": "별밤 성경 여정",
        "sub": "밤하늘 별자리처럼 이어진 성경 이야기 길을 차분히 걸어 보는 자매 여정 공간",
        "href": "../bible-journey/",
        "kidParam": True,
    },
]


def main() -> None:
    idx = json.loads((DATA_DIR / "index.json").read_text("utf-8"))
    hub = json.loads((DATA_DIR / "hub-graph.json").read_text("utf-8")) if (DATA_DIR / "hub-graph.json").exists() else {"nodes": []}
    hub_by_id = {n["id"]: n for n in hub.get("nodes", [])}

    cards = idx["cards"]
    deep_map = idx.get("deep", {})
    chs_by_id = {c["id"]: c for c in idx["chapters"]}

    # 각 장 상세 JSON 로드 (읽기 전용: scenes 유무와 첫 문장 확인용)
    ch_details = {}
    for ch in idx["chapters"]:
        ch_file = DATA_DIR / f"ch-{ch['id']}.json"
        if ch_file.exists():
            ch_details[ch["id"]] = json.loads(ch_file.read_text("utf-8"))

    # 1. 12장 도장 메타데이터 구축
    chapters_out = []
    for ch in idx["chapters"]:
        no = ch["no"]
        spec = STAMP_SPECS[no]
        ch_card_ids = [cid for cid, c in cards.items() if c["ch"] == ch["id"]]
        deep_card_ids = [cid for cid in ch_card_ids if cid in deep_map and (SITE / deep_map[cid]).exists()]
        chapters_out.append({
            "no": no,
            "id": ch["id"],
            "title": ch["t"],
            "color": ch["color"],
            "totalCards": len(ch_card_ids),
            "deepCards": len(deep_card_ids),
            "motif": spec["motif"],
            "motifKo": spec["motifKo"],
            "ink": spec["ink"],
            "place": spec["place"],
            "cardIds": ch_card_ids,
        })

    # 2. 6대 테마 추천 순례 코스 검증 및 컴파일
    seen_ids = set()
    courses_out = []
    errors = []

    for cs in COURSES_SPEC:
        steps_out = []
        deep_count = 0
        for idx_step, st in enumerate(cs["steps"], start=1):
            cid = st["id"]
            if cid not in cards:
                errors.append(f"[{cs['id']}] 미존재/미개통 카드 ID: {cid}")
                continue
            if cid in seen_ids:
                errors.append(f"[{cs['id']}] 코스 간 중복 카드 ID: {cid}")
            seen_ids.add(cid)

            c = cards[cid]
            ch = chs_by_id[c["ch"]]
            det = ch_details.get(c["ch"], {}).get("cards", {}).get(cid, {})
            hnode = hub_by_id.get(cid, {})

            # 이미지 실재 검증 (hub-graph img 또는 img/<cid>.webp / .jpg)
            img_rel = hnode.get("img") or ""
            if not img_rel or not (SITE / img_rel).exists():
                for ext in ("webp", "jpg", "png"):
                    cand = f"img/{cid}.{ext}"
                    if (SITE / cand).exists():
                        img_rel = cand
                        break
            if c.get("typ") or not img_rel or not (SITE / img_rel).exists():
                errors.append(f"[{cs['id']}] 대표 도판 파일 없음: {cid} ({img_rel})")

            # deep/*.html 실재 검증 vs 앞면 이야기 슬라이드 검증
            deep_rel = deep_map.get(cid, "")
            has_deep = bool(deep_rel and (SITE / deep_rel).exists())
            scenes_cnt = len(det.get("scenes") or [])
            if has_deep:
                deep_count += 1
            elif scenes_cnt == 0 and not det.get("wow"):
                errors.append(f"[{cs['id']}] 빈 카드 감지: {cid}")

            steps_out.append({
                "step": idx_step,
                "id": cid,
                "title": c["t"],
                "tag": c.get("tag", ""),
                "chId": c["ch"],
                "chNo": ch["no"],
                "chTitle": ch["t"],
                "img": img_rel,
                "cv": c.get("cv", [50, 50]),
                "q": c.get("q", ""),
                "kq": c.get("kq", c.get("q", "")),
                "line": det.get("line", ""),
                "place": hnode.get("place_label") or hnode.get("place") or "",
                "hasDeep": has_deep,
                "deepHref": deep_rel if has_deep else "",
                "frontHref": f"#c-{cid}",
                "modeLabel": "깊이 읽기 · 2분 영화" if has_deep else f"{ch['no']}장 카드 이야기",
                "why": st["why"],
            })

        cover_step = steps_out[0] if steps_out else {}
        courses_out.append({
            "id": cs["id"],
            "no": cs["no"],
            "icon": cs["icon"],
            "title": cs["title"],
            "shortTitle": cs["shortTitle"],
            "badge": cs["badge"],
            "audience": cs["audience"],
            "minutes": cs["minutes"],
            "kidAuto": cs["kidAuto"],
            "accent": cs["accent"],
            "desc": cs["desc"],
            "stepCount": len(steps_out),
            "deepCount": deep_count,
            "coverImg": cover_step.get("img", ""),
            "coverCv": cover_step.get("cv", [50, 50]),
            "steps": steps_out,
        })

    if errors:
        for e in errors:
            print("ERROR:", e, file=sys.stderr)
        sys.exit(1)

    payload = {
        "version": 1,
        "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "summary": {
            "courseCount": len(courses_out),
            "totalSteps": sum(c["stepCount"] for c in courses_out),
            "deepSteps": sum(c["deepCount"] for c in courses_out),
            "chapterCount": len(chapters_out),
        },
        "courses": courses_out,
        "chapters": chapters_out,
        "sisterSpaces": SISTER_SPACES,
    }

    OUT_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(
        f"OK: wrote {OUT_PATH.relative_to(ROOT)} "
        f"(courses={len(courses_out)}, steps={payload['summary']['totalSteps']}, "
        f"deepSteps={payload['summary']['deepSteps']}, size={OUT_PATH.stat().st_size:,} bytes)"
    )


if __name__ == "__main__":
    main()
