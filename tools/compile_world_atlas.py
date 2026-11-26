#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Natural Earth 공개 지리 벡터 → 경량 로컬 양피지 역사 아틀라스(site/data/world-atlas.json) 컴파일러.

입력 (scratch 캐시):
  - ne_50m_countries.geojson (Natural Earth 1:50m Admin 0 Countries, Public Domain)
  - ne_50m_lakes.geojson     (Natural Earth 1:50m Lakes, Public Domain)
  - ne_10m_coastline.geojson (Natural Earth 1:10m Coastline, Public Domain — 한반도·성지·에게해 고정밀 보강)

출력:
  - cardbook/site/data/world-atlas.json (100% 로컬 정적 구동, 외부 타일/CDN 의존 0)
"""
from __future__ import annotations
import json, math
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
OUT_PATH = REPO / "site" / "data" / "world-atlas.json"
SCRATCH = Path("C:/Users/user/.gemini/antigravity/brain/c0928537-c480-493b-80bf-a41669e0469d/scratch")

COUNTRY_KO = {
    "KOR": "한국", "PRK": "북한", "JPN": "일본", "CHN": "중국", "TWN": "대만", "MNG": "몽골",
    "ITA": "이탈리아", "VAT": "바티칸", "ESP": "스페인", "PRT": "포르투갈", "FRA": "프랑스",
    "DEU": "독일", "GBR": "영국", "IRL": "아일랜드", "NLD": "네덜란드", "BEL": "벨기에",
    "CHE": "스위스", "AUT": "오스트리아", "CZE": "체코", "POL": "폴란드", "HUN": "헝가리",
    "DNK": "덴마크", "NOR": "노르웨이", "SWE": "스웨덴", "FIN": "핀란드", "EST": "에스토니아",
    "RUS": "러시아", "UKR": "우크라이나", "ROU": "루마니아", "BGR": "불가리아", "SRB": "세르비아",
    "MKD": "북마케도니아", "GRC": "그리스", "CYP": "키프로스", "TUR": "튀르키예",
    "GEO": "조지아", "ARM": "아르메니아", "SYR": "시리아", "LBN": "레바논", "ISR": "이스라엘",
    "PSE": "팔레스타인", "JOR": "요르단", "IRQ": "이라크", "IRN": "이란", "EGY": "이집트",
    "ETH": "에티오피아", "ERI": "에리트레아", "SDN": "수단", "TUN": "튀니지", "DZA": "알제리",
    "MAR": "모로코", "COD": "콩고", "UGA": "우간다", "TZA": "탄자니아", "ZAF": "남아프리카",
    "IND": "인도", "PHL": "필리핀", "VNM": "베트남", "IDN": "인도네시아", "AUS": "호주", "NZL": "뉴질랜드",
    "USA": "미국", "CAN": "캐나다", "MEX": "멕시코", "GTM": "과테말라", "SLV": "엘살바도르",
    "COL": "콜롬비아", "PER": "페루", "BOL": "볼리비아", "PRY": "파라과이", "ARG": "아르헨티나",
    "BRA": "브라질", "CHL": "칠레",
}


def rdp(pts: list[tuple[float, float]], eps: float) -> list[tuple[float, float]]:
    """Iterative Ramer-Douglas-Peucker polyline simplification."""
    n = len(pts)
    if n <= 3 or eps <= 0:
        return pts
    keep = bytearray(n)
    keep[0] = 1
    keep[n - 1] = 1
    stack = [(0, n - 1)]
    eps2 = eps * eps
    while stack:
        i, j = stack.pop()
        if j - i <= 1:
            continue
        x1, y1 = pts[i]
        x2, y2 = pts[j]
        dx = x2 - x1
        dy = y2 - y1
        denom = dx * dx + dy * dy
        max_d2 = -1.0
        idx = -1
        for k in range(i + 1, j):
            px, py = pts[k]
            if denom == 0.0:
                d2 = (px - x1) ** 2 + (py - y1) ** 2
            else:
                t = ((px - x1) * dx + (py - y1) * dy) / denom
                if t <= 0.0:
                    qx, qy = x1, y1
                elif t >= 1.0:
                    qx, qy = x2, y2
                else:
                    qx, qy = x1 + t * dx, y1 + t * dy
                d2 = (px - qx) ** 2 + (py - qy) ** 2
            if d2 > max_d2:
                max_d2 = d2
                idx = k
        if max_d2 > eps2 and idx != -1:
            keep[idx] = 1
            stack.append((i, idx))
            stack.append((idx, j))
    return [pts[k] for k in range(n) if keep[k]]


def ring_bbox(pts: list[tuple[float, float]]) -> tuple[float, float, float, float]:
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    return min(xs), min(ys), max(xs), max(ys)


def ring_area_deg2(pts: list[tuple[float, float]]) -> float:
    area = 0.0
    for i in range(len(pts) - 1):
        x1, y1 = pts[i]
        x2, y2 = pts[i + 1]
        area += x1 * y2 - x2 * y1
    return abs(area) * 0.5


def focus_zone_eps(cx: float, cy: float) -> tuple[float, float]:
    """Return (rdp_eps_deg, min_ring_area_deg2) based on historical density zones."""
    # Korean Peninsula & East China Sea / Kyushu
    if 123.5 <= cx <= 132.5 and 32.5 <= cy <= 43.5:
        return 0.022, 0.003
    # Europe + Mediterranean + Holy Land + Nile + Caucasus
    if -11.5 <= cx <= 46.5 and 26.5 <= cy <= 62.0:
        return 0.036, 0.008
    # Ethiopia / Red Sea / Mesopotamia / Japan / East US / Mesoamerica
    if (33.0 <= cx <= 50.0 and 7.0 <= cy <= 28.0) or (128.0 <= cx <= 146.0 and 30.0 <= cy <= 46.0) or (-106.0 <= cx <= -68.0 and 13.0 <= cy <= 46.0):
        return 0.055, 0.025
    # Rest of world
    return 0.11, 0.08


def encode_delta(pts: list[tuple[float, float]], scale: int = 100, closed: bool = True) -> list[int]:
    """Encode [(lon, lat), ...] into compact integer delta array [x0, y0, dx1, dy1, ...]."""
    out: list[int] = []
    px, py = 0, 0
    for idx, (lon, lat) in enumerate(pts):
        qx = int(round(lon * scale))
        qy = int(round(lat * scale))
        if idx == 0:
            out.extend((qx, qy))
            px, py = qx, qy
        else:
            dx = qx - px
            dy = qy - py
            if dx == 0 and dy == 0:
                continue
            out.extend((dx, dy))
            px, py = qx, qy
    if closed and len(out) < 6:
        return []
    if not closed and len(out) < 4:
        return []
    return out


def extract_polygons(geom: dict) -> list[list[list[tuple[float, float]]]]:
    gtype = geom.get("type")
    coords = geom.get("coordinates") or []
    if gtype == "Polygon":
        return [[[ (float(p[0]), float(p[1])) for p in ring ] for ring in coords]]
    if gtype == "MultiPolygon":
        return [[[ (float(p[0]), float(p[1])) for p in ring ] for ring in poly] for poly in coords]
    return []


def extract_lines(geom: dict) -> list[list[tuple[float, float]]]:
    gtype = geom.get("type")
    coords = geom.get("coordinates") or []
    if gtype == "LineString":
        return [[(float(p[0]), float(p[1])) for p in coords]]
    if gtype == "MultiLineString":
        return [[(float(p[0]), float(p[1])) for p in line] for line in coords]
    return []


def main() -> None:
    ne_countries = json.loads((SCRATCH / "ne_50m_countries.geojson").read_text("utf-8"))
    ne_lakes = json.loads((SCRATCH / "ne_50m_lakes.geojson").read_text("utf-8"))
    ne_coast10 = json.loads((SCRATCH / "ne_10m_coastline.geojson").read_text("utf-8"))

    countries_out = []
    for feat in ne_countries["features"]:
        props = feat.get("properties") or {}
        adm = props.get("ADM0_A3") or props.get("ISO_A3") or ""
        if adm == "ATA" or props.get("CONTINENT") == "Antarctica":
            continue
        mapcolor = int(props.get("MAPCOLOR7") or 1) % 5
        polys_raw = extract_polygons(feat.get("geometry") or {})
        enc_polys = []
        bx0, by0, bx1, by1 = 999.0, 999.0, -999.0, -999.0
        best_area = -1.0
        label_pt = [0.0, 0.0]

        for poly in polys_raw:
            if not poly:
                continue
            outer = poly[0]
            x0, y0, x1, y1 = ring_bbox(outer)
            if y1 < -58.0:
                continue
            cx, cy = (x0 + x1) * 0.5, (y0 + y1) * 0.5
            eps, min_area = focus_zone_eps(cx, cy)
            area = ring_area_deg2(outer)
            if area < min_area and adm not in ("VAT", "MLT", "CYP", "ISR", "PSE", "LBN"):
                continue
            simp_outer = rdp(outer, eps)
            enc_outer = encode_delta(simp_outer, scale=100, closed=True)
            if not enc_outer:
                continue
            poly_rings = [enc_outer]
            for hole in poly[1:]:
                if ring_area_deg2(hole) >= min_area * 2.5:
                    eh = encode_delta(rdp(hole, eps), scale=100, closed=True)
                    if eh:
                        poly_rings.append(eh)
            enc_polys.append(poly_rings)
            bx0, by0 = min(bx0, x0), min(by0, y0)
            bx1, by1 = max(bx1, x1), max(by1, y1)
            if area > best_area:
                best_area = area
                # Centroid approximation of largest polygon
                sx = sum(p[0] for p in simp_outer) / len(simp_outer)
                sy = sum(p[1] for p in simp_outer) / len(simp_outer)
                label_pt = [round(sx, 2), round(sy, 2)]

        if not enc_polys:
            continue

        ko_name = COUNTRY_KO.get(adm, "")
        countries_out.append({
            "id": adm,
            "ko": ko_name,
            "c": mapcolor,
            "lp": label_pt,
            "bb": [round(bx0, 1), round(by0, 1), round(bx1, 1), round(by1, 1)],
            "p": enc_polys,
        })

    # Lakes (Caspian, Great Lakes, Tana, Victoria, Galilee/Dead Sea, Baikal, Sevan/Van, Geneva)
    lakes_out = []
    for feat in ne_lakes["features"]:
        props = feat.get("properties") or {}
        scalerank = int(props.get("scalerank") or 9)
        name = (props.get("name") or "").lower()
        keep_lake = scalerank <= 3 or any(w in name for w in ("tana", "galilee", "tiberias", "dead", "sevan", "van", "geneva", "constance", "ladoga", "baikal"))
        if not keep_lake:
            continue
        for poly in extract_polygons(feat.get("geometry") or {}):
            if not poly:
                continue
            outer = poly[0]
            x0, y0, x1, y1 = ring_bbox(outer)
            cx, cy = (x0 + x1) * 0.5, (y0 + y1) * 0.5
            eps, _ = focus_zone_eps(cx, cy)
            enc_outer = encode_delta(rdp(outer, eps * 0.8), scale=100, closed=True)
            if enc_outer:
                lakes_out.append(enc_outer)

    # Ensure Dead Sea & Sea of Galilee crispness at Holy Land zoom if absent in 50m
    dead_sea = [(35.47, 31.76), (35.56, 31.72), (35.58, 31.48), (35.52, 31.28), (35.42, 31.12), (35.37, 31.26), (35.39, 31.52), (35.47, 31.76)]
    galilee = [(35.57, 32.89), (35.64, 32.85), (35.63, 32.74), (35.57, 32.71), (35.52, 32.78), (35.53, 32.86), (35.57, 32.89)]
    lakes_out.append(encode_delta(dead_sea, 100, True))
    lakes_out.append(encode_delta(galilee, 100, True))

    # High-resolution 10m coastline segments for Korean Peninsula & Holy Land/Aegean (rendered when zoomed in!)
    hi_boxes = [
        ("korea", 124.0, 33.0, 131.2, 43.2, 0.010),
        ("levant_aegean", 22.0, 27.5, 36.8, 41.8, 0.016),
    ]
    hi_coasts = {k: [] for k, *_ in hi_boxes}
    for feat in ne_coast10["features"]:
        for line in extract_lines(feat.get("geometry") or {}):
            for key, x0, y0, x1, y1, eps in hi_boxes:
                # Clip polyline into sub-runs inside box (+0.25 deg margin)
                cur: list[tuple[float, float]] = []
                for lon, lat in line:
                    if (x0 - 0.25) <= lon <= (x1 + 0.25) and (y0 - 0.25) <= lat <= (y1 + 0.25):
                        cur.append((lon, lat))
                    else:
                        if len(cur) >= 3:
                            enc = encode_delta(rdp(cur, eps), scale=100, closed=False)
                            if enc:
                                hi_coasts[key].append(enc)
                        cur = []
                if len(cur) >= 3:
                    enc = encode_delta(rdp(cur, eps), scale=100, closed=False)
                    if enc:
                        hi_coasts[key].append(enc)

    atlas = {
        "v": "atlas-ne50-10-v1",
        "scale": 100,
        "source": "Natural Earth 1:50m & 1:10m Public Domain Vector Data",
        "lenses": [
            {"id": "world",    "t": "세계 전체",            "lon": 18.0,  "lat": 24.0, "zoom": 1.05, "desc": "예루살렘에서 로마·콘스탄티노폴리스·유럽·아메리카·아프리카·한반도까지 이어진 2천 년 전권 지도"},
            {"id": "west_eu",  "t": "서유럽·알프스 확대",    "lon": 7.5,   "lat": 48.6, "zoom": 4.5,  "desc": "파리·샤르트르·비텐베르크·뉘른베르크·장크트갈렌·런던·암스테르담 밀집 지역"},
            {"id": "med_east", "t": "지중해·성지·동방 확대", "lon": 26.5,  "lat": 37.2, "zoom": 3.55, "desc": "예루살렘·시나이·알렉산드리아·아토스·콘스탄티노폴리스·로마·아시시·캅카스"},
            {"id": "korea_ea", "t": "한반도·동아시아 확대",  "lon": 127.4, "lat": 37.4, "zoom": 6.4,  "desc": "서울·강화·평양·의주·원산·전주·김제·안동·부산과 북간도·선양·나가사키·베이징"},
            {"id": "am_af",    "t": "아메리카·아프리카 확대","lon": -28.0, "lat": 10.0, "zoom": 1.68, "desc": "멕시코·안티구아·쿠스코·과라니 선교 마을·보스턴과 에티오피아 랄리벨라·탄자니아·콩고"},
        ],
        "waterLabels": [
            {"t": "대 서 양",       "sub": "Oceanus Atlanticus", "lon": -34.0, "lat": 27.0, "minZ": 0.8, "maxZ": 4.2, "sz": 15},
            {"t": "태 평 양",       "sub": "Mare Pacificum",     "lon": 160.0, "lat": 22.0, "minZ": 0.8, "maxZ": 4.0, "sz": 15},
            {"t": "인 도 양",       "sub": "Oceanus Indicus",    "lon": 76.0,  "lat": -12.0,"minZ": 0.8, "maxZ": 4.0, "sz": 14},
            {"t": "지 중 해",       "sub": "Mare Nostrum",       "lon": 18.5,  "lat": 35.3, "minZ": 1.4, "maxZ": 12.0,"sz": 13},
            {"t": "흑 해",          "sub": "Pontus Euxinus",     "lon": 34.5,  "lat": 43.3, "minZ": 2.0, "maxZ": 14.0,"sz": 11.5},
            {"t": "홍 해",          "sub": "Mare Rubrum",        "lon": 38.2,  "lat": 21.2, "minZ": 2.0, "maxZ": 14.0,"sz": 11},
            {"t": "에 게 해",       "sub": "",                   "lon": 25.2,  "lat": 38.4, "minZ": 3.0, "maxZ": 18.0,"sz": 10.5},
            {"t": "북 해",          "sub": "",                   "lon": 3.2,   "lat": 56.2, "minZ": 2.4, "maxZ": 14.0,"sz": 11},
            {"t": "발 트 해",       "sub": "",                   "lon": 19.8,  "lat": 57.5, "minZ": 2.6, "maxZ": 14.0,"sz": 10.5},
            {"t": "동 해",          "sub": "",                   "lon": 131.6, "lat": 38.4, "minZ": 3.0, "maxZ": 22.0,"sz": 12.5},
            {"t": "서 해 (황 해)",  "sub": "",                   "lon": 124.2, "lat": 36.2, "minZ": 3.0, "maxZ": 22.0,"sz": 12},
            {"t": "남 해",          "sub": "",                   "lon": 127.8, "lat": 33.9, "minZ": 4.2, "maxZ": 22.0,"sz": 11},
            {"t": "카 리 브 해",    "sub": "",                   "lon": -75.0, "lat": 15.5, "minZ": 1.3, "maxZ": 8.0, "sz": 11.5},
        ],
        "histRegions": [
            {"t": "성지 · 레반트",   "lon": 35.3,  "lat": 32.1, "minZ": 2.2},
            {"t": "시나이반도",      "lon": 33.9,  "lat": 29.0, "minZ": 2.6},
            {"t": "아나톨리아",      "lon": 33.5,  "lat": 39.2, "minZ": 2.2},
            {"t": "캅카스 고원",     "lon": 44.3,  "lat": 41.2, "minZ": 2.4},
            {"t": "알프스 산맥",     "lon": 9.8,   "lat": 46.6, "minZ": 2.8},
            {"t": "에르츠산맥",      "lon": 13.3,  "lat": 50.6, "minZ": 4.0},
            {"t": "플랑드르",        "lon": 3.8,   "lat": 51.0, "minZ": 3.8},
            {"t": "한반도",          "lon": 127.4, "lat": 36.6, "minZ": 1.6, "maxZ": 4.8},
            {"t": "북간도 · 만주",   "lon": 129.3, "lat": 42.9, "minZ": 3.2},
            {"t": "에티오피아 고원", "lon": 39.0,  "lat": 11.8, "minZ": 1.6},
            {"t": "안데스 고원",     "lon": -72.0, "lat": -13.5,"minZ": 1.5},
        ],
        "countries": countries_out,
        "lakes": lakes_out,
        "hiCoasts": hi_coasts,
    }

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    raw = json.dumps(atlas, ensure_ascii=False, separators=(",", ":"))
    OUT_PATH.write_text(raw, encoding="utf-8")
    print(f"Compiled world-atlas.json -> {len(raw) / 1024:.1f} KB | countries={len(countries_out)} | lakes={len(lakes_out)} | hi_korea={len(hi_coasts['korea'])} | hi_levant={len(hi_coasts['levant_aegean'])}")


if __name__ == "__main__":
    main()
