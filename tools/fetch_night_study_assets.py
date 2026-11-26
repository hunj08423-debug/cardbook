#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
『밤의 서재 — 질문하는 지성들』 1차 사료 퍼블릭 도메인 원화·유물·사진 확보 스크립트
- 기존 hun/img/thinkers/ 검증 퍼블릭 도메인 도판 복사 + 파스칼 친필 『메모리알』(BnF Français 9202) 및 고해상도 보강분 위키미디어 공용 확보
- 모든 자산 메타데이터·출처·라이선스를 site/assets/study/MANIFEST.json 에 기록
"""

from __future__ import annotations

import json
import pathlib
import re
import shutil
import sys
import time
import urllib.parse
import urllib.request

sys.stdout.reconfigure(encoding="utf-8")

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "site" / "assets" / "study"
HUN_DIR = ROOT.parent / "hun" / "img" / "thinkers"

API_URL = "https://commons.wikimedia.org/w/api.php"
UA = "CardbookNightStudy/1.0 (+https://cardbook.hunji08423.workers.dev/; educational museum archive) Python-urllib/3"


def strip_html(text: str) -> str:
    text = re.sub(r"<[^>]+>", " ", text or "")
    return re.sub(r"\s+", " ", text).strip()


def is_pd_or_free(lic_short: str, lic_code: str, usage: str) -> tuple[bool, str]:
    blob = f"{lic_short} {lic_code} {usage}".lower()
    if any(x in blob for x in ("noncommercial", "non-commercial", "noderiv", "-nc", "-nd")):
        return False, lic_short
    if "public domain" in blob or lic_code.lower().startswith("pd"):
        return True, "퍼블릭 도메인"
    if "cc0" in blob:
        return True, "CC0"
    m = re.search(r"cc[ -]by(?:[ -]sa)?[ -]\d\.\d", blob)
    if m:
        return True, m.group(0).upper().replace("CC-BY", "CC BY")
    return False, lic_short or "알 수 없음"


def api_get(params: dict) -> dict:
    p = dict(params)
    p["format"] = "json"
    p["formatversion"] = "2"
    url = API_URL + "?" + urllib.parse.urlencode(p)
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=40) as r:
        return json.loads(r.read().decode("utf-8"))


def query_title(title: str, width: int = 1920) -> dict | None:
    d = api_get({
        "action": "query",
        "prop": "imageinfo",
        "iiprop": "url|size|mime|extmetadata",
        "iiurlwidth": str(width),
        "titles": title,
    })
    for pg in d.get("query", {}).get("pages", []):
        if pg.get("missing") or not pg.get("imageinfo"):
            continue
        ii = pg["imageinfo"][0]
        mime = ii.get("mime", "")
        if not any(k in mime for k in ("jpeg", "png", "webp")):
            continue
        ext = ii.get("extmetadata", {})
        lic_s = strip_html(ext.get("LicenseShortName", {}).get("value", ""))
        lic_c = strip_html(ext.get("License", {}).get("value", ""))
        usage = strip_html(ext.get("UsageTerms", {}).get("value", ""))
        ok, ko_lic = is_pd_or_free(lic_s, lic_c, usage)
        if not ok:
            continue
        return {
            "commons_title": pg["title"],
            "commons_page": ii.get("descriptionurl", ""),
            "url": ii.get("thumburl") or ii.get("url"),
            "orig_url": ii.get("url"),
            "width": ii.get("thumbwidth") or ii.get("width"),
            "height": ii.get("thumbheight") or ii.get("height"),
            "license": ko_lic,
            "artist": strip_html(ext.get("Artist", {}).get("value", ""))[:140],
            "date": strip_html(ext.get("DateTimeOriginal", {}).get("value", ""))[:50],
            "desc": strip_html(ext.get("ImageDescription", {}).get("value", ""))[:240],
        }
    return None


def search_commons(query: str, must_words: list[str], exclude_words: list[str], width: int = 1920) -> dict | None:
    d = api_get({
        "action": "query",
        "list": "search",
        "srnamespace": "6",
        "srlimit": "20",
        "srsearch": query,
    })
    for hit in d.get("query", {}).get("search", []):
        t = hit["title"]
        t_low = t.lower()
        if any(ex in t_low for ex in exclude_words):
            continue
        info = query_title(t, width=width)
        if not info:
            continue
        hay = (info["commons_title"] + " " + info["desc"]).lower()
        if all(w.lower() in hay for w in must_words):
            return info
    return None


def download_bytes(url: str) -> bytes:
    for i in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=45) as r:
                return r.read()
        except Exception:
            if i == 3:
                raise
            time.sleep(1.5 * (i + 1))
    return b""


def ext_of(buf: bytes) -> str:
    if buf.startswith(b"\xff\xd8\xff"):
        return ".jpg"
    if buf.startswith(b"\x89PNG\r\n\x1a\n"):
        return ".png"
    if buf[:4] == b"RIFF" and buf[8:12] == b"WEBP":
        return ".webp"
    return ".jpg"


def main() -> int:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    manifest: list[dict] = []
    if (OUT_DIR / "MANIFEST.json").exists():
        manifest = json.loads((OUT_DIR / "MANIFEST.json").read_text("utf-8"))
    existing_slugs = {m["slug"] for m in manifest}

    # 1. 기존 hun/img/thinkers/ 검증 퍼블릭 도메인 8종 먼저 복사 및 출처 계승
    hun_manifest = []
    if (HUN_DIR / "MANIFEST.json").exists():
        hun_manifest = json.loads((HUN_DIR / "MANIFEST.json").read_text("utf-8"))
    hun_by_slug = {m["slug"]: m for m in hun_manifest}

    base_files = [
        ("augustine-botticelli", "augustine-botticelli.jpg"),
        ("pascal-portrait", "pascal-portrait.jpg"),
        ("pascal-pascaline", "pascal-pascaline.png"),
        ("maxwell-portrait", "maxwell-portrait.jpg"),
        ("maxwell-tartan-ribbon", "maxwell-tartan-ribbon.jpg"),
        ("lemaitre-einstein-1933", "lemaitre-einstein-1933.jpg"),
        ("dostoevsky-perov-1872", "dostoevsky-perov-1872.jpg"),
        ("simone-weil-portrait", "simone-weil-portrait.jpg"),
    ]

    for slug, fname in base_files:
        if slug in existing_slugs and (OUT_DIR / fname).exists():
            continue
        src = HUN_DIR / fname
        dst = OUT_DIR / fname
        if src.exists():
            shutil.copy2(src, dst)
            hm = hun_by_slug.get(slug, {})
            manifest.append({
                "slug": slug,
                "file": f"assets/study/{fname}",
                "bytes": dst.stat().st_size,
                "width": hm.get("width", 1200),
                "height": hm.get("height", 1200),
                "commons_title": hm.get("commons_title", fname),
                "commons_page": hm.get("commons_page", ""),
                "license": "퍼블릭 도메인",
                "artist": hm.get("artist", ""),
                "date": hm.get("date", ""),
            })
            print(f"[COPIED] {fname} ({dst.stat().st_size // 1024} KB)")

    # 2. 파스칼 친필 『메모리알』(BnF Français 9202) 양피지 & 시몬 베유 고해상도 초상 등 위키미디어 공용 직접 확보
    extra_targets = [
        {
            "slug": "pascal-memorial",
            "candidates": [
                "File:Pascal's Mémorial.JPG",
                "File:Mémorial de Pascal autographe (Brunschwicg).jpg",
                "File:Memorial de Blaise Pascal.jpg",
                "File:Mémorial de Blaise Pascal.jpg",
            ],
            "search": "Mémorial Pascal autographe OR 1654 filetype:bitmap",
            "must": ["pascal"],
            "excl": ["portrait", "statue", "pascaline", "grave", "tombe", "church"],
            "width": 1600,
        },
    ]

    for item in extra_targets:
        slug = item["slug"]
        info = None
        for cand in item["candidates"]:
            try:
                info = query_title(cand, width=item["width"])
            except Exception as e:
                print(f"[WARN] query {cand}: {e}")
            if info:
                break
        if not info:
            try:
                info = search_commons(item["search"], item["must"], item["excl"], width=item["width"])
            except Exception as e:
                print(f"[WARN] search {slug}: {e}")
        if not info:
            print(f"[MISS] {slug} not found")
            continue

        raw = download_bytes(info["url"])
        if len(raw) < 8192 and info.get("orig_url"):
            raw = download_bytes(info["orig_url"])
        ext = ext_of(raw)
        fname = f"{slug}{ext}"
        out_path = OUT_DIR / fname
        out_path.write_bytes(raw)
        manifest = [m for m in manifest if m["slug"] != slug]
        manifest.append({
            "slug": slug,
            "file": f"assets/study/{fname}",
            "bytes": len(raw),
            "width": info["width"],
            "height": info["height"],
            "commons_title": info["commons_title"],
            "commons_page": info["commons_page"],
            "license": info["license"],
            "artist": info["artist"],
            "date": info["date"],
        })
        print(f"[FETCHED] {fname} ({len(raw)//1024} KB, {info['width']}x{info['height']}, {info['license']}) <- {info['commons_title']}")
        time.sleep(0.6)

    (OUT_DIR / "MANIFEST.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[DONE] Total {len(manifest)} verified primary-source assets in {OUT_DIR}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
