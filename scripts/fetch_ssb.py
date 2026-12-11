"""Fetch reproducible raw SSB Statistikkbanken (PxWebApi) & KLASS data for Trøndelag."""

from __future__ import annotations

import hashlib
import json
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
META_DIR = ROOT / "data" / "raw" / "metadata"
RAW_DIR = ROOT / "data" / "raw"

YEARS_KOSTRA = ["2020", "2021", "2022", "2023", "2024", "2025"]
YEARS_POP = ["2020", "2021", "2022", "2023", "2024", "2025", "2026"]

KLASS_SENTRALITET_URL = (
    "https://data.ssb.no/api/klass/v1/classifications/131/correspondsAt.json"
    "?targetClassificationId=128&date=2025-01-01"
)


def load_active_trondelag_codes() -> list[tuple[str, str]]:
    meta = json.loads((META_DIR / "meta_13135.json").read_text(encoding="utf-8"))
    var = meta["variables"][0]
    active = [
        (c, t)
        for c, t in zip(var["values"], var["valueTexts"])
        if c.startswith("50") and "(" not in t
    ]
    assert len(active) == 38, f"Expected 38 Trøndelag municipalities, got {len(active)}"
    return active


def post_ssb(table_id: str, query_items: list[dict]) -> tuple[bytes, dict]:
    url = f"https://data.ssb.no/api/v0/no/table/{table_id}"
    payload = {"query": query_items, "response": {"format": "json-stat2"}}
    body = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=body,
        method="POST",
        headers={
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "trondelag-kulturanalyse/1.0",
        },
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        raw = resp.read()
    return raw, payload


def get_url(url: str) -> bytes:
    req = urllib.request.Request(
        url,
        headers={
            "Accept": "application/json",
            "User-Agent": "trondelag-kulturanalyse/1.0",
        },
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        return resp.read()


def sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def main() -> None:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    active = load_active_trondelag_codes()
    kostra_regions = [c for c, _ in active] + ["EKA50", "EAK"]
    pop_regions = [c for c, _ in active] + ["50", "0"]

    age_codes_07459 = [f"{a:03d}" for a in range(106)]

    jobs: list[tuple[str, str, list[dict]]] = [
        (
            "13135",
            "Utvalgte nøkkeltall for kultur (KOSTRA)",
            [
                {"code": "KOKkommuneregion0000", "selection": {"filter": "item", "values": kostra_regions}},
                {"code": "ContentsCode", "selection": {"filter": "all", "values": ["*"]}},
                {"code": "Tid", "selection": {"filter": "item", "values": YEARS_KOSTRA}},
            ],
        ),
        (
            "14523",
            "Kulturskoler - Tjenestetall (KOSTRA)",
            [
                {"code": "KOKkommuneregion0000", "selection": {"filter": "item", "values": kostra_regions}},
                {"code": "ContentsCode", "selection": {"filter": "all", "values": ["*"]}},
                {"code": "Tid", "selection": {"filter": "item", "values": YEARS_KOSTRA}},
            ],
        ),
        (
            "14524",
            "Kulturskoler - Økonomitall (KOSTRA)",
            [
                {"code": "KOKkommuneregion0000", "selection": {"filter": "item", "values": kostra_regions}},
                {"code": "ContentsCode", "selection": {"filter": "all", "values": ["*"]}},
                {"code": "Tid", "selection": {"filter": "item", "values": YEARS_KOSTRA}},
            ],
        ),
        (
            "11758",
            "Aktivitet i folkebibliotek (KOSTRA)",
            [
                {"code": "KOKkommuneregion0000", "selection": {"filter": "item", "values": kostra_regions}},
                {"code": "ContentsCode", "selection": {"filter": "all", "values": ["*"]}},
                {"code": "Tid", "selection": {"filter": "item", "values": YEARS_KOSTRA}},
            ],
        ),
        (
            "11342",
            "Areal og befolkning",
            [
                {"code": "Region", "selection": {"filter": "item", "values": pop_regions}},
                {"code": "ContentsCode", "selection": {"filter": "all", "values": ["*"]}},
                {"code": "Tid", "selection": {"filter": "item", "values": YEARS_POP}},
            ],
        ),
        (
            "07459",
            "Befolkning etter alder og kjønn",
            [
                {"code": "Region", "selection": {"filter": "item", "values": pop_regions}},
                {"code": "Kjonn", "selection": {"filter": "item", "values": ["1", "2"]}},
                {"code": "Alder", "selection": {"filter": "all", "values": ["*"]}},
                {"code": "ContentsCode", "selection": {"filter": "item", "values": ["Personer1"]}},
                {"code": "Tid", "selection": {"filter": "item", "values": YEARS_POP}},
            ],
        ),
    ]

    manifest = {
        "fetched_at_utc": datetime.now(timezone.utc).isoformat(),
        "municipalities_count": len(active),
        "municipalities": [{"code": c, "name": t} for c, t in active],
        "sources": {},
    }

    for tid, desc, q in jobs:
        print(f"Fetching SSB table {tid}: {desc} ...")
        raw, payload = post_ssb(tid, q)
        out_path = RAW_DIR / f"ssb_{tid}.json"
        out_path.write_bytes(raw)
        parsed = json.loads(raw.decode("utf-8"))
        manifest["sources"][f"ssb_{tid}"] = {
            "table_id": tid,
            "description": desc,
            "url": f"https://data.ssb.no/api/v0/no/table/{tid}",
            "updated": parsed.get("updated"),
            "label": parsed.get("label"),
            "size": parsed.get("size"),
            "bytes": len(raw),
            "sha256": sha256_hex(raw),
            "query": payload,
        }
        print(f"  OK ({len(raw):,} bytes, updated={parsed.get('updated')})")
        time.sleep(0.4)

    print("Fetching KLASS Sentralitetsindeks correspondence (131 -> 128) ...")
    try:
        klass_raw = get_url(KLASS_SENTRALITET_URL)
        (RAW_DIR / "klass_sentralitet_2025.json").write_bytes(klass_raw)
        klass_parsed = json.loads(klass_raw.decode("utf-8"))
        items = klass_parsed.get("correspondenceItems", [])
        manifest["sources"]["klass_sentralitet"] = {
            "description": "KLASS korrespondanse Kommuner (131) -> Sentralitet (128) per 2025-01-01",
            "url": KLASS_SENTRALITET_URL,
            "item_count": len(items),
            "bytes": len(klass_raw),
            "sha256": sha256_hex(klass_raw),
        }
        print(f"  OK ({len(items)} correspondence items)")
    except Exception as exc:
        print(f"  [WARN] KLASS correspondence failed: {exc}")

    (RAW_DIR / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print("\nSaved manifest.json successfully.")


if __name__ == "__main__":
    main()
