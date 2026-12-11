"""Export compact static JSON + JS payload for the GitHub Pages web report."""

from __future__ import annotations

import json
import statistics
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PROC = ROOT / "data" / "processed"
SITE_DATA = ROOT / "site" / "data"


def main() -> None:
    SITE_DATA.mkdir(parents=True, exist_ok=True)
    summary = json.loads((PROC / "analysis_summary.json").read_text(encoding="utf-8"))
    quality = json.loads((PROC / "quality_report.json").read_text(encoding="utf-8"))

    # Compute additional county-level aggregates for headlines
    munis = summary["municipalities_2025"]
    panel = summary["panel_by_municipality"]
    b20_sum = sum(panel[m["kommune_kode"]][0]["barn_6_15"] for m in munis)
    b26_sum = sum(m["barn_6_15_2026"] for m in munis)
    pop20_sum = sum(panel[m["kommune_kode"]][0]["folkemengde"] for m in munis)
    pop26_sum = sum(m["folkemengde_2026"] for m in munis)
    declining_child_munis = sum(
        1 for m in munis if (m["barn_6_15_endring_2020_2026_pct"] or 0) < 0
    )
    zero_waitlist_munis = sum(
        1 for m in munis if m["kulturskole_venteliste_pct"] == 0.0
    )
    high_waitlist_munis = [
        m for m in munis if (m["kulturskole_venteliste_pct"] or 0) >= 5.0
    ]

    # Slim per-municipality time series for interactive municipality drill-down
    slim_panel = {}
    for code, rows in panel.items():
        slim_panel[code] = [
            {
                "aar": r["aar"],
                "folkemengde": r["folkemengde"],
                "barn_6_15": r["barn_6_15"],
                "kultur_netto_per_innb_kr": r["kultur_netto_per_innb_kr"],
                "kultur_andel_drift_pct": r["kultur_andel_drift_pct"],
                "bibliotek_netto_per_innb_kr": r["bibliotek_netto_per_innb_kr"],
                "bibliotek_besok_per_innb": r["bibliotek_besok_per_innb"],
                "bibliotek_utlaan_per_innb": r["bibliotek_utlaan_per_innb"],
                "bibliotek_arrangementer": r["bibliotek_arrangementer"],
                "bibliotek_arr_per_1000_innb": r["bibliotek_arr_per_1000_innb"],
                "kulturskole_andel_6_15_pct": r["kulturskole_andel_6_15_pct"],
                "kulturskole_venteliste_pct": r["kulturskole_venteliste_pct"],
                "kulturskole_netto_per_6_15_kr": r["kulturskole_netto_per_6_15_kr"],
            }
            for r in rows
        ]

    payload = {
        "metadata": summary["metadata"],
        "headline_aggregates": {
            "folkemengde_2020": pop20_sum,
            "folkemengde_2026": pop26_sum,
            "folkemengde_endring_2020_2026_pct": round((pop26_sum - pop20_sum) / pop20_sum * 100, 2),
            "barn_6_15_2020": b20_sum,
            "barn_6_15_2026": b26_sum,
            "barn_6_15_endring_2020_2026_pct": round((b26_sum - b20_sum) / b20_sum * 100, 2),
            "kommuner_med_synkende_barnetall": declining_child_munis,
            "kommuner_med_null_venteliste": zero_waitlist_munis,
            "kommuner_med_venteliste_5pst_pluss": len(high_waitlist_munis),
            "median_kultur_kr_innb_2025": round(
                statistics.median(m["kultur_netto_per_innb_kr"] for m in munis), 1
            ),
            "median_kulturskole_andel_2025": round(
                statistics.median(m["kulturskole_andel_6_15_pct"] for m in munis), 1
            ),
            "median_bibliotek_besok_2025": round(
                statistics.median(
                    m["bibliotek_besok_per_innb"]
                    for m in munis
                    if m["bibliotek_besok_per_innb"] is not None
                ),
                1,
            ),
        },
        "benchmarks": summary["benchmarks"],
        "sentralitet_summary_2025": summary["sentralitet_summary_2025"],
        "correlations_2025": summary["correlations_2025"],
        "municipalities_2025": munis,
        "panel_by_municipality": slim_panel,
        "quality_summary_2025": summary["quality_summary_2025"],
        "quality_meta": {
            "population_table_crosscheck_mismatches": quality["population_table_crosscheck_mismatches"],
            "municipalities_found": quality["municipalities_found"],
        },
    }

    json_text = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    (SITE_DATA / "dashboard_data.json").write_text(
        json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    (SITE_DATA / "dashboard_data.js").write_text(
        f"window.TRONDELAG_DATA = {json_text};\n", encoding="utf-8"
    )

    # Print verified breakdown for report authoring
    print("Exported site/data/dashboard_data.json & dashboard_data.js")
    print("\n--- Sentralitetsklasser (eksakt kommuneliste) ---")
    for g in payload["sentralitet_summary_2025"]:
        print(f"  Kl.{g['klasse']} ({g['label']}, n={g['antall_kommuner']}): {', '.join(g['kommuner'])}")

    print("\n--- Headline aggregates ---")
    for k, v in payload["headline_aggregates"].items():
        print(f"  {k}: {v}")

    print("\n--- High waitlist (>=5%) ---")
    for m in sorted(high_waitlist_munis, key=lambda x: x["kulturskole_venteliste_pct"], reverse=True):
        print(f"  {m['kort_navn']}: venteliste={m['kulturskole_venteliste_pct']}%, andel={m['kulturskole_andel_6_15_pct']}%, kl={m['sentralitetsklasse']}")

    print("\n--- Bibliotek arrangementer per 1000 innb (topp 5 / bunn 5) ---")
    arr = sorted(
        [m for m in munis if m["bibliotek_arr_per_1000_innb"] is not None],
        key=lambda x: x["bibliotek_arr_per_1000_innb"],
        reverse=True,
    )
    print("  Topp 5:", [(m["kort_navn"], m["bibliotek_arr_per_1000_innb"], int(m["bibliotek_arrangementer"])) for m in arr[:5]])
    print("  Bunn 5:", [(m["kort_navn"], m["bibliotek_arr_per_1000_innb"], int(m["bibliotek_arrangementer"])) for m in arr[-5:]])

    print("\n--- Trøndelag vs Landet alle år (2020-2025) ---")
    for rt, rn in zip(payload["benchmarks"]["trondelag"], payload["benchmarks"]["landet"]):
        print(
            f"  {rt['aar']}: kultur_kr TR={rt['kultur_netto_per_innb_kr']} NO={rn['kultur_netto_per_innb_kr']} | "
            f"ks% TR={rt['kulturskole_andel_6_15_pct']} NO={rn['kulturskole_andel_6_15_pct']} | "
            f"bib_besok TR={rt['bibliotek_besok_per_innb']} NO={rn['bibliotek_besok_per_innb']} | "
            f"bib_utlaan TR={rt['bibliotek_utlaan_per_innb']} NO={rn['bibliotek_utlaan_per_innb']}"
        )


if __name__ == "__main__":
    main()
