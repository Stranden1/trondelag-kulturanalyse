"""Build validated Trøndelag cultural analysis panel and summary statistics from raw SSB JSON-stat2."""

from __future__ import annotations

import csv
import json
import math
import statistics
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "data" / "raw"
PROC_DIR = ROOT / "data" / "processed"

KOSTRA_YEARS = ["2020", "2021", "2022", "2023", "2024", "2025"]
POP_YEARS = ["2020", "2021", "2022", "2023", "2024", "2025", "2026"]


def parse_jsonstat2(path: Path) -> dict[tuple[str, ...], float | None]:
    """Parse an SSB JSON-stat2 file into a lookup keyed by dimension value codes."""
    data = json.loads(path.read_text(encoding="utf-8"))
    dims = data["id"]
    sizes = data["size"]
    values = data["value"]

    dim_codes: list[list[str]] = []
    for d in dims:
        cat_index = data["dimension"][d]["category"]["index"]
        if isinstance(cat_index, dict):
            ordered = sorted(cat_index.items(), key=lambda kv: kv[1])
            dim_codes.append([k for k, _ in ordered])
        else:
            dim_codes.append(list(cat_index))

    # Compute row-major strides
    strides = [1] * len(sizes)
    for i in range(len(sizes) - 2, -1, -1):
        strides[i] = strides[i + 1] * sizes[i + 1]

    # Support both list and dict (sparse) JSON-stat2 value formats
    def get_val(idx: int) -> float | None:
        if isinstance(values, dict):
            v = values.get(str(idx))
        else:
            v = values[idx]
        if v is None:
            return None
        return float(v)

    result: dict[tuple[str, ...], float | None] = {}
    total = math.prod(sizes)
    for idx in range(total):
        rem = idx
        key_parts = []
        for d_i, stride in enumerate(strides):
            pos, rem = divmod(rem, stride)
            key_parts.append(dim_codes[d_i][pos])
        result[tuple(key_parts)] = get_val(idx)
    return result


def load_sentralitet() -> dict[str, dict[str, Any]]:
    raw = json.loads((RAW_DIR / "klass_sentralitet_2025.json").read_text(encoding="utf-8"))
    mapping: dict[str, dict[str, Any]] = {}
    for item in raw.get("correspondenceItems", []):
        src = item.get("sourceCode")
        tgt = item.get("targetCode")
        tgt_name = item.get("targetName")
        if src and tgt:
            mapping[str(src)] = {
                "klasse": int(tgt),
                "label": str(tgt_name),
            }
    return mapping


def clean_name(ssb_name: str) -> str:
    """Keep official display name while providing a short primary label for tables/charts."""
    return ssb_name.strip()


def short_name(ssb_name: str) -> str:
    if " - " in ssb_name:
        parts = ssb_name.split(" - ")
        # Preserve Sami-first official names like Snåase - Snåsa, Raarvihke - Røyrvik
        if parts[0] in {"Snåase", "Raarvihke"}:
            return ssb_name
        return parts[0]
    return ssb_name


def pearson_r(xs: list[float], ys: list[float]) -> float | None:
    if len(xs) < 3 or len(xs) != len(ys):
        return None
    mx = statistics.mean(xs)
    my = statistics.mean(ys)
    num = sum((x - mx) * (y - my) for x, y in zip(xs, ys))
    den_x = math.sqrt(sum((x - mx) ** 2 for x in xs))
    den_y = math.sqrt(sum((y - my) ** 2 for y in ys))
    if den_x == 0 or den_y == 0:
        return None
    return round(num / (den_x * den_y), 3)


def spearman_rho(xs: list[float], ys: list[float]) -> float | None:
    if len(xs) < 3 or len(xs) != len(ys):
        return None

    def ranks(vals: list[float]) -> list[float]:
        indexed = sorted(enumerate(vals), key=lambda p: p[1])
        out = [0.0] * len(vals)
        i = 0
        while i < len(indexed):
            j = i
            while j + 1 < len(indexed) and indexed[j + 1][1] == indexed[i][1]:
                j += 1
            avg_rank = (i + j) / 2.0 + 1.0
            for k in range(i, j + 1):
                out[indexed[k][0]] = avg_rank
            i = j + 1
        return out

    return pearson_r(ranks(xs), ranks(ys))


def safe_div(a: float | None, b: float | None, scale: float = 1.0) -> float | None:
    if a is None or b is None or b == 0:
        return None
    return round((a / b) * scale, 2)


def safe_pct_change(old: float | None, new: float | None) -> float | None:
    if old is None or new is None or old == 0:
        return None
    return round(((new - old) / old) * 100.0, 2)


def build() -> dict[str, Any]:
    PROC_DIR.mkdir(parents=True, exist_ok=True)
    manifest = json.loads((RAW_DIR / "manifest.json").read_text(encoding="utf-8"))
    municipalities = manifest["municipalities"]
    sentralitet = load_sentralitet()

    t13135 = parse_jsonstat2(RAW_DIR / "ssb_13135.json")
    t14523 = parse_jsonstat2(RAW_DIR / "ssb_14523.json")
    t14524 = parse_jsonstat2(RAW_DIR / "ssb_14524.json")
    t11758 = parse_jsonstat2(RAW_DIR / "ssb_11758.json")
    t11342 = parse_jsonstat2(RAW_DIR / "ssb_11342.json")
    t07459 = parse_jsonstat2(RAW_DIR / "ssb_07459.json")

    # Aggregate 07459 age buckets per (region, year)
    age_stats: dict[tuple[str, str], dict[str, int]] = {}
    pop_regions = [m["code"] for m in municipalities] + ["50", "0"]
    for reg in pop_regions:
        for yr in POP_YEARS:
            total = 0
            age_6_15 = 0
            age_0_19 = 0
            age_67_plus = 0
            for sex in ("1", "2"):
                for a in range(106):
                    acode = "105+" if a == 105 else f"{a:03d}"
                    v = t07459.get((reg, sex, acode, "Personer1", yr))
                    if v is None:
                        continue
                    iv = int(round(v))
                    total += iv
                    if 6 <= a <= 15:
                        age_6_15 += iv
                    if a <= 19:
                        age_0_19 += iv
                    if a >= 67:
                        age_67_plus += iv
            age_stats[(reg, yr)] = {
                "befolkning_alder_sum": total,
                "barn_6_15": age_6_15,
                "unge_0_19": age_0_19,
                "eldre_67_pluss": age_67_plus,
            }

    # Build tidy panel rows for 38 municipalities + Trøndelag + Landet
    entities = [
        {"code": m["code"], "pop_code": m["code"], "name": clean_name(m["name"]), "short_name": short_name(m["name"]), "level": "kommune"}
        for m in municipalities
    ] + [
        {"code": "EKA50", "pop_code": "50", "name": "Trøndelag - Trööndelage", "short_name": "Trøndelag (fylke)", "level": "fylke"},
        {"code": "EAK", "pop_code": "0", "name": "Landet", "short_name": "Hele landet", "level": "landet"},
    ]

    panel_rows: list[dict[str, Any]] = []
    for ent in entities:
        kcode = ent["code"]
        pcode = ent["pop_code"]
        sent = sentralitet.get(kcode, {})
        for yr in KOSTRA_YEARS:
            pop = t11342.get((pcode, "Folkemengde", yr))
            land_km2 = t11342.get((pcode, "LandArealKm2", yr))
            tetthet = t11342.get((pcode, "FolkeLandArealKm2", yr))
            ages = age_stats.get((pcode, yr), {})
            barn_6_15 = ages.get("barn_6_15")
            eldre_67 = ages.get("eldre_67_pluss")
            unge_0_19 = ages.get("unge_0_19")

            bib_arr = t11758.get((kcode, "KOSallearrang0000", yr))
            bib_deltakere = t11758.get((kcode, "KOSdeltakerealle0000", yr))
            bib_besok_tot = t11758.get((kcode, "KOSbesoktotalt0000", yr))
            bib_antall = t11758.get((kcode, "KOSantallbibliot0000", yr))

            row = {
                "kommune_kode": kcode,
                "kommune_navn": ent["name"],
                "kort_navn": ent["short_name"],
                "nivaa": ent["level"],
                "aar": int(yr),
                "sentralitetsklasse": sent.get("klasse"),
                "sentralitet_label": sent.get("label"),
                "folkemengde": int(round(pop)) if pop is not None else None,
                "landareal_km2": round(land_km2, 1) if land_km2 is not None else None,
                "befolkningstetthet": round(tetthet, 1) if tetthet is not None else None,
                "barn_6_15": barn_6_15,
                "andel_barn_6_15_pct": safe_div(barn_6_15, pop, 100.0),
                "andel_unge_0_19_pct": safe_div(unge_0_19, pop, 100.0),
                "andel_eldre_67_pluss_pct": safe_div(eldre_67, pop, 100.0),
                # 13135 KOSTRA Kultur
                "kultur_andel_drift_pct": t13135.get((kcode, "KOSdriftkultur0000", yr)),
                "idrett_andel_drift_pct": t13135.get((kcode, "KOSdriftidrett0000", yr)),
                "barn_unge_andel_drift_pct": t13135.get((kcode, "KOSdriftbarn0000", yr)),
                "kultur_netto_per_innb_kr": t13135.get((kcode, "KOSdriftinnb0000", yr)),
                "allmenn_kultur_per_innb_kr": t13135.get((kcode, "KOSdriftallmenni0000", yr)),
                "kultur_investering_per_innb_kr": t13135.get((kcode, "KOSinvinnb0000", yr)),
                "bibliotek_netto_per_innb_kr": t13135.get((kcode, "KOSdriftbiblinnb0000", yr)),
                "bibliotek_besok_per_innb": t13135.get((kcode, "KOSbesokbiblinnb0000", yr)),
                "bibliotek_utlaan_per_innb": t13135.get((kcode, "KOSutlaaninnb0000", yr)),
                "kulturskole_andel_6_15_pct": t13135.get((kcode, "KOSmusikkandelba0000", yr)),
                "kino_besok_per_forestilling": t13135.get((kcode, "KOSbesokforestil0000", yr)),
                # 14523 & 14524 Kulturskole
                "kulturskole_venteliste_pct": t14523.get((kcode, "KOSmusikkandelve0000", yr)),
                "kulturskole_elever_totalt": t14523.get((kcode, "KOSmusikkelev0000", yr)),
                "kulturskole_elevplasser": t14523.get((kcode, "KOSmusikkelevpla0000", yr)),
                "kulturskole_aarsverk": t14523.get((kcode, "KOSmusikkaarsver0000", yr)),
                "kulturskole_brutto_per_elev_kr": t14524.get((kcode, "KOSbruttoelev0000", yr)),
                "kulturskole_netto_per_6_15_kr": t14524.get((kcode, "KOSutgmusikk6150000", yr)),
                # 11758 Bibliotek aktivitet
                "bibliotek_besok_totalt": bib_besok_tot,
                "bibliotek_arrangementer": bib_arr,
                "bibliotek_arr_deltakere": bib_deltakere,
                "bibliotek_antall": bib_antall,
                "bibliotek_arr_per_1000_innb": safe_div(bib_arr, pop, 1000.0),
                "bibliotek_deltakere_per_innb": safe_div(bib_deltakere, pop, 1.0),
            }
            panel_rows.append(row)

    # Write CSV
    csv_path = PROC_DIR / "trondelag_kultur_panel.csv"
    fieldnames = list(panel_rows[0].keys())
    with csv_path.open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(panel_rows)

    # Data quality report across the 38 municipalities
    muni_rows = [r for r in panel_rows if r["nivaa"] == "kommune"]
    key_indicators = [
        "kultur_netto_per_innb_kr",
        "kultur_andel_drift_pct",
        "bibliotek_netto_per_innb_kr",
        "bibliotek_besok_per_innb",
        "bibliotek_utlaan_per_innb",
        "bibliotek_arrangementer",
        "kulturskole_andel_6_15_pct",
        "kulturskole_venteliste_pct",
        "kulturskole_netto_per_6_15_kr",
        "kino_besok_per_forestilling",
    ]
    quality_by_year: dict[str, dict[str, Any]] = {}
    for yr in KOSTRA_YEARS:
        yrows = [r for r in muni_rows if r["aar"] == int(yr)]
        ind_cov = {}
        for ind in key_indicators:
            present = [r for r in yrows if r[ind] is not None]
            missing = [r["kort_navn"] for r in yrows if r[ind] is None]
            ind_cov[ind] = {
                "present": len(present),
                "total": len(yrows),
                "missing_count": len(missing),
                "missing_municipalities": missing,
            }
        quality_by_year[yr] = ind_cov

    # Population cross-check: 11342 Folkemengde vs 07459 sum of ages
    pop_mismatches = []
    for r in muni_rows:
        age_sum = age_stats[(r["kommune_kode"], str(r["aar"]))]["befolkning_alder_sum"]
        if r["folkemengde"] != age_sum:
            pop_mismatches.append((r["kort_navn"], r["aar"], r["folkemengde"], age_sum))

    quality_report = {
        "municipalities_expected": 38,
        "municipalities_found": len({r["kommune_kode"] for r in muni_rows}),
        "years": KOSTRA_YEARS,
        "population_table_crosscheck_mismatches": len(pop_mismatches),
        "coverage_by_year": quality_by_year,
    }
    (PROC_DIR / "quality_report.json").write_text(
        json.dumps(quality_report, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    # Determine latest best-covered year (check 2025 vs 2024 coverage!)
    latest_year = 2025
    rows_2025 = [r for r in muni_rows if r["aar"] == 2025]
    rows_2024 = [r for r in muni_rows if r["aar"] == 2024]
    rows_2020 = {r["kommune_kode"]: r for r in muni_rows if r["aar"] == 2020}

    # Build per-municipality snapshot for 2025 with 2020-2025 change & 2020-2026 demographic shift
    muni_snapshots = []
    for r in rows_2025:
        code = r["kommune_kode"]
        r20 = rows_2020[code]
        pop26 = t11342.get((code, "Folkemengde", "2026"))
        b20 = age_stats[(code, "2020")]["barn_6_15"]
        b26 = age_stats[(code, "2026")]["barn_6_15"]
        e20 = age_stats[(code, "2020")]["eldre_67_pluss"]
        e26 = age_stats[(code, "2026")]["eldre_67_pluss"]

        snap = dict(r)
        snap["folkemengde_2026"] = int(round(pop26)) if pop26 is not None else None
        snap["barn_6_15_2026"] = b26
        snap["folkemengde_endring_2020_2026_pct"] = safe_pct_change(r20["folkemengde"], pop26)
        snap["barn_6_15_endring_2020_2026_pct"] = safe_pct_change(b20, b26)
        snap["eldre_67_endring_2020_2026_pct"] = safe_pct_change(e20, e26)
        snap["kultur_utgift_endring_2020_2025_pct"] = safe_pct_change(
            r20["kultur_netto_per_innb_kr"], r["kultur_netto_per_innb_kr"]
        )
        snap["kulturskole_andel_endring_2020_2025_pp"] = (
            round(r["kulturskole_andel_6_15_pct"] - r20["kulturskole_andel_6_15_pct"], 1)
            if r["kulturskole_andel_6_15_pct"] is not None and r20["kulturskole_andel_6_15_pct"] is not None
            else None
        )
        snap["bibliotek_utlaan_endring_2020_2025_pct"] = safe_pct_change(
            r20["bibliotek_utlaan_per_innb"], r["bibliotek_utlaan_per_innb"]
        )
        muni_snapshots.append(snap)

    # Group by Sentralitetsklasse (2025)
    by_sent: dict[int, list[dict[str, Any]]] = {}
    for s in muni_snapshots:
        kl = s["sentralitetsklasse"]
        if kl is not None:
            by_sent.setdefault(kl, []).append(s)

    sent_summary = []
    for kl in sorted(by_sent):
        grp = by_sent[kl]
        def med(field: str) -> float | None:
            vals = [x[field] for x in grp if x[field] is not None]
            return round(statistics.median(vals), 1) if vals else None

        def avg(field: str) -> float | None:
            vals = [x[field] for x in grp if x[field] is not None]
            return round(statistics.mean(vals), 1) if vals else None

        sent_summary.append({
            "klasse": kl,
            "label": grp[0]["sentralitet_label"],
            "antall_kommuner": len(grp),
            "kommuner": [x["kort_navn"] for x in grp],
            "samlet_folkemengde": sum(x["folkemengde"] or 0 for x in grp),
            "median_kultur_kr_innb": med("kultur_netto_per_innb_kr"),
            "snitt_kultur_kr_innb": avg("kultur_netto_per_innb_kr"),
            "median_kultur_andel_pct": med("kultur_andel_drift_pct"),
            "median_bibliotek_besok_innb": med("bibliotek_besok_per_innb"),
            "snitt_bibliotek_besok_innb": avg("bibliotek_besok_per_innb"),
            "median_bibliotek_utlaan_innb": med("bibliotek_utlaan_per_innb"),
            "median_bibliotek_arr_per_1000": med("bibliotek_arr_per_1000_innb"),
            "median_kulturskole_andel_pct": med("kulturskole_andel_6_15_pct"),
            "snitt_kulturskole_andel_pct": avg("kulturskole_andel_6_15_pct"),
            "median_kulturskole_venteliste_pct": med("kulturskole_venteliste_pct"),
            "snitt_kulturskole_venteliste_pct": avg("kulturskole_venteliste_pct"),
            "median_kulturskole_kr_6_15": med("kulturskole_netto_per_6_15_kr"),
            "median_barn_6_15_endring_2020_2026_pct": med("barn_6_15_endring_2020_2026_pct"),
        })

    # Correlations (Spearman & Pearson) across 38 municipalities in 2025
    def corr_pair(f1: str, f2: str, log_f1: bool = False) -> dict[str, Any]:
        pairs = [
            (math.log10(s[f1]) if log_f1 else float(s[f1]), float(s[f2]))
            for s in muni_snapshots
            if s[f1] is not None and s[f2] is not None and (not log_f1 or s[f1] > 0)
        ]
        xs = [p[0] for p in pairs]
        ys = [p[1] for p in pairs]
        return {
            "x": f1 + (" (log10)" if log_f1 else ""),
            "y": f2,
            "n": len(pairs),
            "spearman_rho": spearman_rho(xs, ys),
            "pearson_r": pearson_r(xs, ys),
        }

    correlations = [
        corr_pair("folkemengde", "kultur_netto_per_innb_kr", log_f1=True),
        corr_pair("folkemengde", "kulturskole_andel_6_15_pct", log_f1=True),
        corr_pair("folkemengde", "kulturskole_venteliste_pct", log_f1=True),
        corr_pair("kultur_netto_per_innb_kr", "bibliotek_besok_per_innb"),
        corr_pair("bibliotek_netto_per_innb_kr", "bibliotek_besok_per_innb"),
        corr_pair("bibliotek_netto_per_innb_kr", "bibliotek_utlaan_per_innb"),
        corr_pair("kulturskole_netto_per_6_15_kr", "kulturskole_andel_6_15_pct"),
        corr_pair("sentralitetsklasse", "barn_6_15_endring_2020_2026_pct"),
    ]

    # Benchmarks (Trøndelag vs Landet over time)
    benchmarks = {
        "trondelag": [r for r in panel_rows if r["kommune_kode"] == "EKA50"],
        "landet": [r for r in panel_rows if r["kommune_kode"] == "EAK"],
    }

    summary = {
        "metadata": {
            "generated_from_manifest": manifest["fetched_at_utc"],
            "latest_kostra_year": latest_year,
            "latest_pop_year": 2026,
            "municipalities_count": len(muni_snapshots),
            "sources": {k: {"description": v["description"], "updated": v.get("updated")} for k, v in manifest["sources"].items()},
        },
        "benchmarks": benchmarks,
        "sentralitet_summary_2025": sent_summary,
        "correlations_2025": correlations,
        "municipalities_2025": muni_snapshots,
        "panel_by_municipality": {
            m["code"]: [r for r in muni_rows if r["kommune_kode"] == m["code"]]
            for m in municipalities
        },
        "quality_summary_2025": quality_by_year["2025"],
        "quality_summary_2024": quality_by_year["2024"],
    }

    (PROC_DIR / "analysis_summary.json").write_text(
        json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    return summary


def print_highlights(summary: dict[str, Any]) -> None:
    print("=== DATA QUALITY CHECK (2025 vs 2024, N=38 kommuner) ===")
    for ind, q25 in summary["quality_summary_2025"].items():
        q24 = summary["quality_summary_2024"][ind]
        print(f"  {ind:34s} | 2025: {q25['present']:2d}/38 | 2024: {q24['present']:2d}/38 | missing 2025: {q25['missing_municipalities'][:5]}")

    tr25 = summary["benchmarks"]["trondelag"][-1]
    no25 = summary["benchmarks"]["landet"][-1]
    tr20 = summary["benchmarks"]["trondelag"][0]
    no20 = summary["benchmarks"]["landet"][0]
    print("\n=== TRØNDELAG VS LANDET (2020 -> 2025) ===")
    for k in [
        "kultur_netto_per_innb_kr",
        "kultur_andel_drift_pct",
        "bibliotek_netto_per_innb_kr",
        "bibliotek_besok_per_innb",
        "bibliotek_utlaan_per_innb",
        "kulturskole_andel_6_15_pct",
        "kulturskole_venteliste_pct",
        "kulturskole_netto_per_6_15_kr",
    ]:
        print(f"  {k:32s} | Trøndelag: {tr20[k]} -> {tr25[k]} | Landet: {no20[k]} -> {no25[k]}")

    print("\n=== SENTRALITETSKLASSE (2025 MEDIANER I TRØNDELAG) ===")
    for row in summary["sentralitet_summary_2025"]:
        print(
            f"  Kl.{row['klasse']} (n={row['antall_kommuner']:2d}, pop={row['samlet_folkemengde']:6d}) | "
            f"Kultur kr/innb={row['median_kultur_kr_innb']} | "
            f"Bib.besøk={row['median_bibliotek_besok_innb']} | "
            f"Kultursk%={row['median_kulturskole_andel_pct']} | "
            f"Venteliste%={row['median_kulturskole_venteliste_pct']} | "
            f"Barn 6-15 endr 20-26={row['median_barn_6_15_endring_2020_2026_pct']}%"
        )

    print("\n=== KORRELASJONER (2025, 38 KOMMUNER) ===")
    for c in summary["correlations_2025"]:
        print(f"  {c['x']:32s} vs {c['y']:32s} | n={c['n']:2d} | rho={c['spearman_rho']} | r={c['pearson_r']}")

    snaps = summary["municipalities_2025"]
    print("\n=== TOPP / BUNN 2025 ===")
    for field, label in [
        ("kultur_netto_per_innb_kr", "Kulturutgifter kr/innb"),
        ("kulturskole_andel_6_15_pct", "Kulturskoleandel 6-15 år (%)"),
        ("kulturskole_venteliste_pct", "Kulturskole venteliste (%)"),
        ("bibliotek_besok_per_innb", "Bibliotekbesøk per innb"),
        ("barn_6_15_endring_2020_2026_pct", "Endring barn 6-15 år 2020-2026 (%)"),
    ]:
        valid = sorted([s for s in snaps if s[field] is not None], key=lambda x: x[field], reverse=True)
        top3 = [(x["kort_navn"], x[field]) for x in valid[:3]]
        bot3 = [(x["kort_navn"], x[field]) for x in valid[-3:]]
        print(f"  {label}:")
        print(f"    Topp 3: {top3}")
        print(f"    Bunn 3: {bot3}")


if __name__ == "__main__":
    s = build()
    print_highlights(s)
