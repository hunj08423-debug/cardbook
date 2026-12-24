#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
첫 방문자용 '여섯 갈래 산책(큐레이션 코스)' & '12장 순례자의 작은 여권' 정적 데이터 빌더
- 기존 cards/*.py, kit/build.py, kit/check.py, prep/, cards_staged/, deep_src/ 일체 무접촉
- 시스템 이모지 0건, 내부 코드(?kid=1)·타깃 계층 분류어 0건, 미술관 도록 수준의 에디토리얼 메타데이터 생성
"""

from __future__ import annotations

import json
import pathlib
import re
import sys
from datetime import datetime, timezone

sys.stdout.reconfigure(encoding="utf-8")

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
DATA_DIR = SITE / "data"
OUT_PATH = DATA_DIR / "curated-courses.json"

ROMAN = {1: "I", 2: "II", 3: "III", 4: "IV", 5: "V", 6: "VI"}
COUNT_KO = {4: "네 이야기", 5: "다섯 이야기", 6: "여섯 이야기", 7: "일곱 이야기"}

STAMP_SPECS = {
    1:  {"roman": "I",    "motif": "candle",        "motifKo": "대림 촛불",   "shape": "round",  "ink": "#9E3426", "place": "베들레헴 · 함부르크"},
    2:  {"roman": "II",   "motif": "palm",          "motifKo": "종려가지",    "shape": "square", "ink": "#23201C", "place": "예루살렘 · 세비야"},
    3:  {"roman": "III",  "motif": "stained_glass", "motifKo": "색유리 창",   "shape": "round",  "ink": "#9E3426", "place": "파리 · 피렌체 · 서울"},
    4:  {"roman": "IV",   "motif": "scroll",        "motifKo": "두루마리",    "shape": "square", "ink": "#9E3426", "place": "쿰란 · 시나이 · 마인츠"},
    5:  {"roman": "V",    "motif": "arch",          "motifKo": "아치 회랑",   "shape": "round",  "ink": "#23201C", "place": "파리 · 장크트갈렌 · 로마"},
    6:  {"roman": "VI",   "motif": "dome",          "motifKo": "동방 돔",     "shape": "square", "ink": "#9E3426", "place": "이스탄불 · 시나이 · 키이우"},
    7:  {"roman": "VII",  "motif": "type_block",    "motifKo": "인쇄 활자",   "shape": "square", "ink": "#23201C", "place": "비텐베르크 · 제네바"},
    8:  {"roman": "VIII", "motif": "organ",         "motifKo": "파이프오르간","shape": "round",  "ink": "#9E3426", "place": "라이프치히 · 런던"},
    9:  {"roman": "IX",   "motif": "storybook",     "motifKo": "이야기책",    "shape": "square", "ink": "#23201C", "place": "피렌체 · 옥스퍼드 · 툴라"},
    10: {"roman": "X",    "motif": "projector",     "motifKo": "활동사진기",  "shape": "round",  "ink": "#23201C", "place": "로마 · 코펜하겐 · 파리"},
    11: {"roman": "XI",   "motif": "lantern",       "motifKo": "밤길 등불",   "shape": "round",  "ink": "#9E3426", "place": "르샹봉 · 몰로카이 · 이암"},
    12: {"roman": "XII",  "motif": "hanok_tile",    "motifKo": "한옥 기와",   "shape": "square", "ink": "#9E3426", "place": "강화 · 김제 · 명동 · 만주"},
}

# 2026-12-24 지훈 님 요청 · 아이판에서 막대의 설명이 어른 말투였어요. 아이용 설명은 카드 ID로 찾아요(아래 단계 목록은 건드리지 않아요)
KID_WHY = {
    "adv-calendar": "옛날 독일의 한 엄마가 판지에 과자를 24개 붙여 줬대. 왜 그랬을까? 창문 달력을 보면서 같이 알아보자.",
    "lig-wreath": "아이들이 성탄은 언제 오냐고 자꾸 묻자, 한집에 살던 비헤른이 바퀴에 초를 꽂고 날마다 하나씩 더 켰대.",
    "ren-annunciation": "마리아가 두 팔을 모으고 아기 소식을 듣고 있어. 왼쪽 동산에는 누가 있는지 찾아봐.",
    "cus-greccio": "프란치스코 성인이 무릎을 꿇고 구유에서 아기를 안아 올리는 그림이야.",
    "sil-chapel": "‘고요한 밤’을 처음 부른 옛 성당이 이 자리에 있었어. 강물에 망가져서 지금은 다른 건물이야.",
    "adv-stollen": "옛날에는 성탄절을 기다리는 동안 버터를 못 썼어. 교황님이 써도 된다는 편지를 보냈대.",
    "adv-nicholas": "어느 밤, 가난한 집 창문으로 금 주머니가 들어왔대. 몰래 던진 사람이 이 할아버지래.",
    "tb-gingerbread": "옛날 수녀님들은 생강빵을 약으로 구웠대. 어떤 도시는 해마다 생강빵으로 마을을 지어.",
    "eve-oplatek": "폴란드에서는 성탄절 전날 저녁, 뜻밖에 찾아올지 모를 손님을 위해 빈자리를 하나 차려 둔대.",
    "tb-vasilopita": "그리스에서 새해 첫날 잘라 먹는 빵이야. 첫 조각은 예수님 몫으로 남겨 둔대.",
    "house-chapelle": "파란 천장에 금빛 별을 그려 넣은 예배당이야. 옛날에는 곡식 창고로 쓰인 적도 있대.",
    "gl-chartres": "샤르트르 성당에는 큰불에서 살아남은 파란 유리창이 있어. 옛날 사람들은 창을 그림책처럼 읽었대.",
    "cat-notredame": "장인들이 옛날 방법 그대로 성당을 고쳤어. 탑 꼭대기까지 가는 계단은 424개나 된대.",
    "house-sophia": "교회로 지은 건물이 이슬람 사원도 되고 박물관도 됐어. 지금은 다시 이슬람 사원이야.",
    "sil-kings": "해마다 성탄절 전날, 여기서 부르는 노래를 세계 여러 곳 사람들이 라디오로 들어.",
    "bet-giotto": "별을 따라온 박사님들 그림이야. 이걸 그린 화가의 이름을 붙인 우주 탐사선도 있대!",
    "ob-qumran": "동굴에서 성경 속 이사야서 두루마리도 나왔어. 천 년쯤 뒤에 베껴 쓴 것과 나란히 읽어 볼까?",
    "book-sinaiticus": "글씨가 기둥 네 개처럼 늘어서 있어. 그중 짧은 기둥에서 성경 속 책 하나가 끝나.",
    "ob-argenteus": "한 주교님이 글자를 만들어 성경을 고트족 말로 바꿔 썼대. 이 책은 200년쯤 뒤에 베낀 거야.",
    "pr-gutenberg": "찍은 글자 사이에 사람이 손으로 칠한 글자도 있어. 빨간색과 파란색을 찾아봐.",
    "aa-kimkichang": "소리를 듣지 못하는 화가가 전쟁을 피해 간 군산에서 예수님 이야기를 그림 서른 장에 담았어.",
    "aa-leenamgyu": "이남규는 오스트리아에서 색유리 창 만드는 법을 배웠어. 명동성당에는 이 화가가 만든 창이 있지.",
    "bb-300": "옛날 우리나라 사람들이 성경을 어떻게 읽고 나눴는지 알려 주는 책이야. 손으로 베끼고 외웠대.",
    "kp-ganghwa": "기와지붕 끝에 작은 십자가가 서 있어. 성당 안은 서양 성당처럼 길쭉하게 생겼어.",
    "kch-geumsan": "‘ㄱ’자로 꺾인 교회야. 옛날에는 남자와 여자가 따로 앉고, 사이에 커튼을 쳤대.",
    "kb-ross": "스코틀랜드 선교사와 조선 사람들이 함께 성경을 우리말로 옮겼어. 책 장수들이 걸어서 퍼뜨렸대.",
    "sil-truce": "싸우던 군인들이 성탄절 전날 밤에 노래를 주고받았대. 성탄절에도 싸움이 계속된 곳이 있었어.",
    "keep-najeeb": "차가 더 갈 수 없게 되자, 신부님은 길에서 만난 사람들에게 책 상자를 하나씩 맡겼어.",
    "mon-nonnberg": "마리아는 아픈 아이를 가르치러 어느 집에 갔다가, 그 아이의 아빠와 결혼했어.",
    "res-chambon": "쫓기던 사람이 문을 두드리자 ‘어서 들어오세요!’ 하고 맞아 준 산골 마을이야.",
    "res-sendler": "이레나는 갇혀 있던 아이들을 숨겨 줬어. 붙잡혔을 때도 아이들 이름을 말하지 않았대.",
}

COURSES_SPEC = [
    {
        "id": "advent-candles",
        "no": 1,
        "emblem": "candle",
        "featured": True,
        "seasonalNote": "이번 계절의 첫 산책 · 11월 29일 대림절 시작",
        "title": "대림절을 여는 촛불과 기다림",
        "shortTitle": "촛불과 기다림",
        "atmosphere": "초겨울 저녁 · 촛불과 고요한 노래",
        "readingHint": "",
        "minutes": 15,
        "kidAuto": False,
        "coverCardId": "lig-wreath",
        "coverCv": [50, 52],
        "desc": "해가 일찍 저무는 초겨울 저녁, 하루에 작은 창 하나를 열고 초 한 자루를 더 밝히며 성탄을 기다리던 사람들의 풍습과 나직한 노래를 따라갑니다.",
        "steps": [
            {"id": "adv-calendar",     "why": "성탄을 기다리는 아이들에게 한 어머니가 과자 24개를 붙여 주었습니다. 그 과자가 하루에 하나씩 여는 창으로 이어진 이야기부터 차분히 문을 엽니다."},
            # 2026-12-25 지훈 님 요청 · 카드 글과 달라서 고침(초의 수는 해마다 달랐고, 고아원이 아니라 가난한 아이들을 돌보던 집이에요)
            {"id": "lig-wreath",       "why": "성탄절은 언제 오느냐고 묻는 아이들을 위해, 비헤른 목사가 수레바퀴에 날마다 하나씩 켤 초를 꽂았다는 첫 대림절 화환의 이야기를 만납니다."},
            {"id": "adv-annunciation", "why": "피렌체 수도원 계단 끝, 두 손을 가슴에 모은 천사와 마리아의 고요한 인사 앞에 잠시 멈춰 섭니다."},
            {"id": "cus-greccio",      "why": "팔백 년 전 겨울 산골 동굴에 건초를 깔고 마을 사람들과 처음 성탄 구유를 차린 밤으로 걸어갑니다."},
            {"id": "sil-score",        "why": "오르간이 멈춘 시골 성당에서 기타 여섯 줄에 실려 처음 울려 퍼진 「고요한 밤」 악보로 여정을 맺습니다."},
        ],
    },
    {
        "id": "winter-table-kids",
        "no": 2,
        "emblem": "wheat",
        "featured": False,
        "seasonalNote": "",
        "title": "아이와 함께 떠나는 겨울 식탁과 선물",
        "shortTitle": "겨울 식탁과 선물",
        "atmosphere": "겨울 부엌과 장터 · 따뜻한 빵과 나무 인형",
        "readingHint": "아이와 함께 읽기",
        "minutes": 14,
        "kidAuto": True,
        "coverCardId": "tb-gingerbread",
        "coverCv": [56, 48],
        "desc": "하얀 설탕 가루를 덮은 겨울 빵부터 촛불 온기로 돌아가는 나무 피라미드, 계피 향 가득한 과자 집과 광산 마을 목수가 깎은 호두까기 인형까지 식탁과 창가의 온기를 모았습니다.",
        "steps": [
            {"id": "adv-stollen",    "why": "하얀 가루 설탕을 덮어쓴 겨울 빵 슈톨렌이 왜 강보에 싸인 아기를 닮았는지 식탁 위에서 만나 봅니다."},
            {"id": "craft-pyramid",  "why": "전기도 태엽도 없이 촛불의 따뜻한 공기만으로 날개가 천천히 돌아가는 나무 피라미드를 살펴봅니다."},
            # 2026-12-25 지훈 님 요청 · 카드 글과 달라서 고침(밤마다가 아니라, 가난한 집에 몰래 금 주머니를 주었다고 전하는 이야기예요)
            {"id": "adv-nicholas",   "why": "빨간 옷의 산타클로스가 되기 훨씬 전, 가난한 집 창문으로 밤에 몰래 금 주머니를 던져 넣었다고 전하는 성 니콜라오를 만납니다."},
            {"id": "tb-gingerbread", "why": "수도원 부엌에서 구워지던 생강과 계피 과자가 어떻게 겨울 장터의 달콤한 과자 집이 되었는지 따라갑니다."},
            {"id": "mk-nutcracker",  "why": "독일 광산 마을 목수들이 긴 겨울밤 손끝으로 깎아 낸 호두까기 나무 병정 이야기로 갈무리합니다."},
        ],
    },
    {
        "id": "cathedral-light-rest",
        "no": 3,
        "emblem": "rose_window",
        "featured": False,
        "seasonalNote": "",
        "title": "눈 감고 귀로 쉬어 가는 성당과 빛",
        "shortTitle": "성당과 빛의 쉼표",
        "atmosphere": "고딕 성당과 둥근 지붕 · 색유리 빛과 합창",
        "readingHint": "",
        "minutes": 16,
        "kidAuto": False,
        "coverCardId": "house-chapelle",
        "coverCv": [50, 34],
        "desc": "팔백 년 가까운 세월을 건넌 파란 색유리 창으로 스미는 오후의 햇살과, 아득히 높은 둥근 지붕 아래 울려 퍼지는 맑은 합창 속에 잠시 눈과 귀를 쉬어 갑니다.",
        "steps": [
            {"id": "house-chapelle", "why": "돌벽을 지우고 1,113장 색유리로 사방을 감싼 파리 생트샤펠의 보석 상자 같은 빛 속으로 들어갑니다."},
            {"id": "mad-chartres",   "why": "팔백 년 전 큰불 속에서도 살아남은 샤르트르 대성당의 깊고 투명한 코발트빛 파란 유리를 올려다봅니다."},
            {"id": "cat-notredame",  "why": "화재의 상처를 딛고 장인들의 손끝으로 다시 종소리를 울린 파리 노트르담 대성당을 천천히 거닙니다."},
            {"id": "house-sophia",   "why": "하늘에 금사슬로 매단 듯 둥글게 떠 있는 이스탄불 아야 소피아의 거대한 돔과 빛줄기를 마주합니다."},
            {"id": "sil-kings",      "why": "촛불만 밝힌 케임브리지 예배당에서 소년 독창자의 첫 소절로 시작되는 겨울 합창에 귀를 기울입니다."},
        ],
    },
    {
        "id": "stars-science-books",
        "no": 4,
        "emblem": "astrolabe",
        "featured": False,
        "seasonalNote": "",
        "title": "별빛과 과학, 천 년의 책을 지킨 손길",
        "shortTitle": "별빛·과학과 옛 책",
        "atmosphere": "사막 동굴과 인쇄소 · 밤하늘 혜성과 천 년의 책",
        "readingHint": "",
        "minutes": 16,
        "kidAuto": False,
        "coverCardId": "bet-giotto",
        "coverCv": [52, 22],
        "desc": "조토가 그린 베들레헴의 별은 정말 핼리 혜성이었을까요? 그림 속 꼬리별에서 출발해 사막 동굴의 두루마리와 시나이 사본, 자줏빛 양피지에 은으로 쓴 복음서, 구텐베르크가 금속 활자로 찍은 성경을 만나 봐요.",
        "steps": [
            {"id": "bet-giotto",      "why": "나무 지붕 위를 보세요. 별에서 불꽃 같은 꼬리가 길게 뻗어 있어요. 조토는 왜 별을 이렇게 그렸을까요?"},
            {"id": "ob-qumran",       "why": "목동이 던진 돌멩이 하나에 쨍그랑, 동굴 안에서 질그릇 깨지는 소리가 났대요. 그곳에서 나온 이사야 두루마리를 천 년쯤 뒤의 사본과 겹쳐 봅니다."},
            {"id": "book-sinaiticus", "why": "시나이산 기슭 수도원에 오래 머문 성경이에요. 글씨가 네 기둥처럼 늘어섰는데, 왜 셋째 기둥만 짧을까요?"},
            {"id": "ob-argenteus",    "why": "자주색으로 물들인 송아지 가죽 위에 은빛과 금빛 잉크로 한 글자씩 새긴 6세기 은 성경을 만납니다."},
            {"id": "pr-gutenberg",    "why": "마인츠의 금속 활자 인쇄기가 필사본의 시대를 넘어 누구나 책을 읽는 세상을 연 순간을 확인합니다."},
        ],
    },
    {
        "id": "korea-tile-hangeul",
        "no": 5,
        "emblem": "hanok",
        "featured": False,
        "seasonalNote": "",
        "title": "기와지붕과 한글로 피어난 이 땅의 이야기",
        "shortTitle": "기와지붕과 한글",
        "atmosphere": "한옥 처마와 인쇄방 · 기와지붕과 우리말 성경",
        "readingHint": "",
        "minutes": 17,
        "kidAuto": False,
        "coverCardId": "kp-ganghwa",
        "coverCv": [52, 56],
        "desc": "갓 쓰고 도포 입은 수묵담채 성화와 한국 성당의 깊은 색유리, 삼백 년 우리말 성경의 발자취부터 팔작 기와지붕 강화성당과 ㄱ자 한옥 김제 금산교회까지 이 땅의 결을 따라 걷습니다.",
        "steps": [
            {"id": "aa-kimkichang", "why": "한국전쟁 피란지 군산에서 화가 김기창이 갓과 한복, 기와·초가 마을 풍경 속에 담아낸 연작을 깊이 읽습니다."},
            {"id": "aa-leenamgyu",  "why": "한국 추상회화의 고요한 푸른빛과 붉은빛을 두꺼운 색유리와 납선으로 빚어낸 이남규의 유리화를 감상합니다."},
            # 2026-12-25 지훈 님 요청 · 카드 글과 달라서 고침(책은 1900년까지만 다뤄요)
            {"id": "bb-300",        "why": "한문으로 읽던 성경을 누가 우리말로 옮겼을까요? 정중호의 책을 따라, 17세기부터 1900년까지 성경을 읽고 옮긴 사람들을 만납니다."},
            {"id": "kp-ganghwa",    "why": "1900년 강화도 언덕 위에 백두산 소나무와 팔작 기와지붕으로 세운 배 모양 한옥 성당의 풍경을 펼칩니다."},
            {"id": "kch-geumsan",   "why": "한 지붕 아래 서로를 배려한 ㄱ자 한옥 예배당과, 주인과 마부가 나란히 장로로 섬긴 금산교회 이야기를 읽습니다."},
            {"id": "kb-ross",       "why": "압록강 너머 만주 인쇄방에서 조선 청년들이 한글 활자를 한 자씩 손으로 심어 찍어 낸 첫 복음서를 만납니다."},
        ],
    },
    {
        "id": "night-neighbors-care",
        "no": 6,
        "emblem": "lantern",
        "featured": False,
        "seasonalNote": "",
        "title": "어두운 밤, 이웃의 곁을 지킨 사람들",
        "shortTitle": "이웃의 곁을 지킨 손",
        "atmosphere": "참호의 성탄과 산골 마을 · 어둠을 지킨 등불",
        "readingHint": "",
        "minutes": 16,
        "kidAuto": False,
        "coverCardId": "sil-truce",
        "coverCv": [28, 30],
        # 2026-12-24 지훈 님 요청(07 검수) · C01: 구한 필사본은 13~19세기의 것이라 카드 안의 말과 어긋나요(AFP 2015)
        # 2026-12-25 지훈 님 승인(08:35): 르샹봉의 마그다는 문을 열며 ‘그럼요, 들어오세요’라고 말했으니 ‘말없이’를 뺌
        "desc": "1914년 성탄에 몇몇 참호 사이로 오간 노랫소리부터 포화 속에서 수백 년 된 책이 담긴 상자를 구한 피란민들, 쫓기던 아이들에게 문을 열어 준 산골 마을까지 어둠 속의 등불들을 만납니다.",
        "steps": [
            {"id": "sil-truce",    "why": "1914년 성탄 전날 밤, 맞은편 참호에서 들려온 노래에 노래로 답한 병사들이 있었어요. 이튿날에도 총소리가 이어진 곳이 있었어요."},
            # 2026-12-24 지훈 님 요청(07 검수) · C02: 차에 상자를 실은 사람은 수도사이고, 피란민들은 검문소에서 받아 들었어요(알레테이아 2017)
            {"id": "keep-najeeb",  "why": "2014년 포화가 덮치던 밤, 이라크 수도사가 차 트렁크에 실은 고문서 상자를 피란민 이웃들이 나누어 들고 지켜 낸 이야기입니다."},
            {"id": "mon-nonnberg", "why": "영화 「사운드 오브 뮤직」의 진짜 가족입니다. 신앙을 깎아내리는 나치 편에 서지 않으려고 집도 친구도 두고 떠난 길을, 논베르크 수녀원에서부터 따라갑니다."},
            # 2026-12-25 지훈 님 요청 · 카드 글과 달라서 고침(언제나, 온 마을이 그랬다고 단정하지 않아요. 카드 검수(2026-12-24)에서 정한 글이에요)
            {"id": "res-chambon",  "why": "겨울 저녁 문을 두드린 유대인 여인을 ‘그럼요, 들어오세요’ 하고 맞은 산골 마을 르샹봉을 걷습니다."},
            # 2026-12-25 지훈 님 요청 · 카드 글과 달라서 고침(역사학자들은 약 500명으로 보고, 이름을 적어 묻은 명단은 확인되지 않았어요)
            {"id": "res-sendler",  "why": "물에 빠진 사람을 보면 뛰어들어야 한다고 배웠다는 사회복지사 이레나가, 담 안에 갇힌 유대인 아이들에게 새 이름과 숨을 집을 찾아 줍니다."},
        ],
    },
]

SISTER_SPACES = [
    {
        "id": "hun",
        "title": "그림과 질문 노트",
        "sub": "그림 앞에서 천천히 질문을 건네고 생각을 적는 노트",
        "href": "../hun/",
        "kidParam": False,
    },
    {
        "id": "vcs-ko",
        "title": "성경 미술 주석",
        "sub": "명화와 성서 본문을 나란히 펼쳐 읽는 미술 도록",
        "href": "../vcs-ko/",
        "kidParam": False,
    },
    {
        "id": "bible-journey",
        "title": "별밤 성경 여정",
        "sub": "밤하늘 별자리처럼 이어진 성서 이야기 산책",
        "href": "../bible-journey/",
        "kidParam": True,
    },
]

# 시스템 컬러 이모지 원천 차단용 정규식
EMOJI_RE = re.compile(r"[\U0001F300-\U0001FAFF\u2600-\u27BF]")


def main() -> None:
    idx = json.loads((DATA_DIR / "index.json").read_text("utf-8"))
    hub = json.loads((DATA_DIR / "hub-graph.json").read_text("utf-8")) if (DATA_DIR / "hub-graph.json").exists() else {"nodes": []}
    hub_by_id = {n["id"]: n for n in hub.get("nodes", [])}

    cards = idx["cards"]
    deep_map = idx.get("deep", {})
    chs_by_id = {c["id"]: c for c in idx["chapters"]}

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
            "roman": spec["roman"],
            "id": ch["id"],
            "title": ch["t"],
            "color": ch["color"],
            "totalCards": len(ch_card_ids),
            "deepCards": len(deep_card_ids),
            "motif": spec["motif"],
            "motifKo": spec["motifKo"],
            "shape": spec["shape"],
            "ink": spec["ink"],
            "place": spec["place"],
            "cardIds": ch_card_ids,
        })

    # 2. 여섯 갈래 산책 코스 검증 및 컴파일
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

            img_rel = hnode.get("img") or ""
            if not img_rel or not (SITE / img_rel).exists():
                for ext in ("webp", "jpg", "png"):
                    cand = f"img/c/{cid}.{ext}"
                    if (SITE / cand).exists():
                        img_rel = cand
                        break
                    cand2 = f"img/{cid}.{ext}"
                    if (SITE / cand2).exists():
                        img_rel = cand2
                        break
            if c.get("typ") or not img_rel or not (SITE / img_rel).exists():
                errors.append(f"[{cs['id']}] 대표 도판 파일 없음: {cid} ({img_rel})")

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
                "why": st["why"],
                "kwhy": KID_WHY.get(cid, ""),  # 2026-12-24 지훈 님 요청 · 아이판에서 막대의 설명이 어른 말투였어요.
            })

        cover_cid = cs.get("coverCardId") or (steps_out[0]["id"] if steps_out else "")
        cover_match = next((s for s in steps_out if s["id"] == cover_cid), steps_out[0] if steps_out else {})
        step_cnt = len(steps_out)

        courses_out.append({
            "id": cs["id"],
            "no": cs["no"],
            "roman": ROMAN.get(cs["no"], str(cs["no"])),
            "emblem": cs["emblem"],
            "featured": bool(cs.get("featured")),
            "seasonalNote": cs.get("seasonalNote", ""),
            "title": cs["title"],
            "shortTitle": cs["shortTitle"],
            "atmosphere": cs["atmosphere"],
            "readingHint": cs.get("readingHint", ""),
            "countKo": COUNT_KO.get(step_cnt, f"{step_cnt}편"),
            "minutes": cs["minutes"],
            "kidAuto": cs["kidAuto"],
            "desc": cs["desc"],
            "stepCount": step_cnt,
            "deepCount": deep_count,
            "coverCardId": cover_cid,
            "coverTitle": cover_match.get("title", ""),
            "coverImg": cover_match.get("img", ""),
            "coverCv": cs.get("coverCv") or cover_match.get("cv", [50, 50]),
            "steps": steps_out,
        })

    payload = {
        "version": 2,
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

    serialized = json.dumps(payload, ensure_ascii=False, indent=2)
    if EMOJI_RE.search(serialized):
        errors.append("시스템 컬러 이모지가 JSON 출력에 잔류해 있습니다.")
    for forbidden in ("?kid=1", "비신자", "초등학생", "어르신", "주일학교", "5선", "6선", "자동 켜짐", "자동 전환", "질문 받기 연습실"):
        if forbidden in serialized:
            errors.append(f"금지어 잔류 감지: {forbidden}")

    if errors:
        for e in errors:
            print("ERROR:", e, file=sys.stderr)
        sys.exit(1)

    OUT_PATH.write_text(serialized, encoding="utf-8")
    print(
        f"OK: wrote {OUT_PATH.relative_to(ROOT)} "
        f"(v2, courses={len(courses_out)}, steps={payload['summary']['totalSteps']}, "
        f"deepSteps={payload['summary']['deepSteps']}, size={OUT_PATH.stat().st_size:,} bytes)"
    )


if __name__ == "__main__":
    main()
