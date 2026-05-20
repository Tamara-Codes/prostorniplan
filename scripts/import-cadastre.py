#!/usr/bin/env python3
"""
Import Croatian cadastral parcels from DGU's INSPIRE Atom ZIP feeds.

Source: https://oss.uredjenazemlja.hr/oss/public/atom/ko-{MBKO}.zip
Format: ZIP containing katastarske_cestice.gml (GML 2.x with EPSG:3765 polygons)
Output: data/cached-parcels/{MBKO}.json — per-KO file keyed by
        "{MBKO}-{broj}" with {geometry, area, label}

Run:
    /home/tamara/miniconda3/bin/python3 scripts/import-cadastre.py

Re-run quarterly when DGU refreshes the Atom feed (or set up a cron).
"""

from __future__ import annotations

import io
import json
import os
import re
import sys
import time
import zipfile
from pathlib import Path
from urllib.request import Request, urlopen
from xml.etree import ElementTree as ET

from pyproj import Transformer

REPO_ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = REPO_ROOT / "data" / "cached-parcels"
ZIP_DIR = Path("/tmp/rijeka-cadastre/zips")

# Rijeka KO codes — extend this list to scan more cities
RIJEKA_KOS = [
    ("324779", "Stari grad"),
    ("338460", "Sušak"),
    ("324523", "Drenova"),
    ("324850", "Zamet"),
]

ATOM_URL = "https://oss.uredjenazemlja.hr/oss/public/atom/ko-{mbko}.zip"

NS = {
    "gml": "http://www.opengis.net/gml",
    "oss": "http://oss",
    "wfs": "http://www.opengis.net/wfs",
}

transformer = Transformer.from_crs("EPSG:3765", "EPSG:4326", always_xy=True)


def fetch_zip(mbko: str) -> Path:
    """Download the ZIP for one KO if not cached."""
    ZIP_DIR.mkdir(parents=True, exist_ok=True)
    out = ZIP_DIR / f"ko-{mbko}.zip"
    if out.exists() and out.stat().st_size > 1000:
        return out
    print(f"  downloading {ATOM_URL.format(mbko=mbko)}", flush=True)
    req = Request(ATOM_URL.format(mbko=mbko), headers={"User-Agent": "Mozilla/5.0"})
    with urlopen(req, timeout=60) as r:
        data = r.read()
    out.write_bytes(data)
    return out


def parse_coords(coord_text: str) -> list[list[float]]:
    """
    GML 2.x coordinates element: "x1,y1 x2,y2 x3,y3 ..."
    Returns list of [lng, lat] in EPSG:4326.
    """
    pairs = coord_text.split()
    points: list[list[float]] = []
    for p in pairs:
        x_str, y_str = p.split(",", 1)
        x = float(x_str)
        y = float(y_str)
        lng, lat = transformer.transform(x, y)
        points.append([round(lng, 7), round(lat, 7)])
    return points


def parse_polygon(polygon_elem: ET.Element) -> dict | None:
    """Parse a single gml:Polygon → GeoJSON Polygon dict."""
    outer = polygon_elem.find(".//gml:outerBoundaryIs/gml:LinearRing/gml:coordinates", NS)
    if outer is None or not outer.text:
        return None
    rings = [parse_coords(outer.text)]
    for inner in polygon_elem.findall(".//gml:innerBoundaryIs/gml:LinearRing/gml:coordinates", NS):
        if inner.text:
            rings.append(parse_coords(inner.text))
    return {"type": "Polygon", "coordinates": rings}


def parse_geom(geom_elem: ET.Element) -> dict | None:
    """Parse oss:GEOM child element — usually a Polygon, sometimes MultiPolygon."""
    poly = geom_elem.find("gml:Polygon", NS)
    if poly is not None:
        return parse_polygon(poly)
    mp = geom_elem.find("gml:MultiPolygon", NS)
    if mp is not None:
        polys: list[list[list[list[float]]]] = []
        for member in mp.findall("gml:polygonMember/gml:Polygon", NS):
            inner = parse_polygon(member)
            if inner:
                polys.append(inner["coordinates"])
        if not polys:
            return None
        return {"type": "MultiPolygon", "coordinates": polys}
    return None


def text_of(elem: ET.Element, tag: str) -> str | None:
    node = elem.find(f"oss:{tag}", NS)
    return node.text if node is not None and node.text else None


def import_ko(mbko: str, naziv: str) -> int:
    """Download, parse, and write one KO. Returns parcel count."""
    print(f"[{mbko}] {naziv}", flush=True)
    zip_path = fetch_zip(mbko)
    with zipfile.ZipFile(zip_path) as zf:
        with zf.open("katastarske_cestice.gml") as gml_file:
            gml_bytes = gml_file.read()

    print(f"  parsing {len(gml_bytes):,} bytes of GML", flush=True)
    root = ET.fromstring(gml_bytes)

    parcels: dict[str, dict] = {}
    skipped = 0
    for member in root.iter(f"{{{NS['gml']}}}featureMember"):
        cestice = member.find("oss:CESTICE", NS)
        if cestice is None:
            continue
        broj = text_of(cestice, "BROJ_CESTICE")
        ko_code = text_of(cestice, "MATICNI_BROJ_KO") or mbko
        area_str = text_of(cestice, "POVRSINA_GRAFICKA")
        geom_elem = cestice.find("oss:GEOM", NS)
        if not broj or geom_elem is None:
            skipped += 1
            continue
        geometry = parse_geom(geom_elem)
        if not geometry:
            skipped += 1
            continue
        try:
            area = float(area_str) if area_str else None
            if area is not None:
                area = round(area, 2)
        except ValueError:
            area = None
        key = f"{ko_code}-{broj}"
        parcels[key] = {
            "geometry": geometry,
            "area": area,
            "label": broj,
        }

    if skipped:
        print(f"  skipped {skipped} features (no geometry or broj)", flush=True)

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out_path = OUT_DIR / f"{mbko}.json"
    out_path.write_text(json.dumps(parcels, ensure_ascii=False))
    size_mb = out_path.stat().st_size / 1_048_576
    print(f"  wrote {len(parcels):,} parcels → {out_path.relative_to(REPO_ROOT)} ({size_mb:.2f} MB)", flush=True)
    return len(parcels)


def main():
    print(f"Importing {len(RIJEKA_KOS)} KOs into {OUT_DIR.relative_to(REPO_ROOT)}")
    start = time.time()
    total = 0
    for mbko, naziv in RIJEKA_KOS:
        total += import_ko(mbko, naziv)
    print(f"\nDone — {total:,} parcels total in {time.time() - start:.1f}s")


if __name__ == "__main__":
    main()
