"""Inspect SSB Statistikkbanken metadata for Trøndelag cultural analysis tables."""

from __future__ import annotations

import json
import urllib.error
import urllib.request
from pathlib import Path

TABLES = ["13135", "14523", "14524", "11758", "07459", "11342"]
BASE_URL = "https://data.ssb.no/api/v0/no/table/{table_id}"
KLASS_SENTRALITET = "https://data.ssb.no/api/klass/v1/classifications/128.json"
OUT_DIR = Path(__file__).resolve().parent.parent / "data" / "raw" / "metadata"


def fetch_json(url: str) -> dict:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "trondelag-kulturanalyse/0.1 (portfolio-analysis)",
            "Accept": "application/json",
        },
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        return json.loads(resp.read().decode("utf-8"))


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for tid in TABLES:
        url = BASE_URL.format(table_id=tid)
        try:
            meta = fetch_json(url)
        except Exception as exc:
            print(f"[ERROR] Table {tid}: {exc}")
            continue
        (OUT_DIR / f"meta_{tid}.json").write_text(
            json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        print(f"\n=== Table {tid}: {meta.get('title')} ===")
        for var in meta.get("variables", []):
            code = var.get("code")
            text = var.get("text")
            vals = var.get("values", [])
            vtexts = var.get("valueTexts", [])
            print(f"  - {code} ({text}): {len(vals)} values")
            if code.lower() in {"tid"}:
                print(f"      years: {vals[:3]} ... {vals[-8:]}")
            elif code.lower() in {"region", "kokkommuneregion0000"}:
                trondelag = [
                    (v, t)
                    for v, t in zip(vals, vtexts)
                    if str(v).startswith("50") or "trøndelag" in t.lower() or v in {"EAK", "EKG", "0", "00"}
                ]
                print(f"      Trøndelag/ref matches ({len(trondelag)}): {trondelag[:10]} ... {trondelag[-5:]}")
            else:
                for v, t in list(zip(vals, vtexts))[:15]:
                    print(f"      {v}: {t}")
                if len(vals) > 15:
                    print(f"      ... ({len(vals) - 15} more)")

    print("\n=== KLASS Sentralitet (128) ===")
    try:
        klass = fetch_json(KLASS_SENTRALITET)
        (OUT_DIR / "klass_128.json").write_text(
            json.dumps(klass, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        print(f"  Name: {klass.get('name')}")
        versions = klass.get("versions", [])
        for v in versions[:5]:
            print(f"  Version: {v.get('name')} ({v.get('validFrom')}..{v.get('validTo')}) -> {v.get('_links', {}).get('self', {}).get('href')}")
    except Exception as exc:
        print(f"[ERROR] KLASS 128: {exc}")


if __name__ == "__main__":
    main()
