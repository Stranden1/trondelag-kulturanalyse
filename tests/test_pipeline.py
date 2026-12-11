"""Automated data quality and calculation tests for Trøndelag Kulturanalyse."""

from __future__ import annotations

import csv
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PROC = ROOT / "data" / "processed"
RAW = ROOT / "data" / "raw"


class TestTrondelagDataset(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.summary = json.loads((PROC / "analysis_summary.json").read_text(encoding="utf-8"))
        cls.quality = json.loads((PROC / "quality_report.json").read_text(encoding="utf-8"))
        cls.manifest = json.loads((RAW / "manifest.json").read_text(encoding="utf-8"))
        with (PROC / "trondelag_kultur_panel.csv").open(encoding="utf-8-sig") as f:
            cls.rows = list(csv.DictReader(f))

    def test_exact_38_municipalities_and_benchmarks(self) -> None:
        self.assertEqual(self.quality["municipalities_found"], 38)
        self.assertEqual(len(self.summary["municipalities_2025"]), 38)
        codes = {r["kommune_kode"] for r in self.rows if r["nivaa"] == "kommune"}
        self.assertEqual(len(codes), 38)
        self.assertTrue(all(c.startswith("50") for c in codes))
        self.assertEqual(len(self.summary["benchmarks"]["trondelag"]), 6)
        self.assertEqual(len(self.summary["benchmarks"]["landet"]), 6)

    def test_population_crosscheck_exact_zero_mismatches(self) -> None:
        self.assertEqual(self.quality["population_table_crosscheck_mismatches"], 0)

    def test_all_municipalities_have_sentralitet_2_to_6(self) -> None:
        for m in self.summary["municipalities_2025"]:
            self.assertIn(m["sentralitetsklasse"], {2, 3, 4, 5, 6}, f"Bad sentralitet for {m['kort_navn']}")

    def test_missing_values_preserved_as_none_not_zero(self) -> None:
        by_name = {m["kort_navn"]: m for m in self.summary["municipalities_2025"]}
        self.assertIsNone(by_name["Indre Fosen"]["bibliotek_besok_per_innb"])
        self.assertIsNone(by_name["Åfjord"]["bibliotek_besok_per_innb"])
        self.assertIsNone(by_name["Inderøy"]["bibliotek_utlaan_per_innb"])

    def test_manifest_has_sha256_for_all_sources(self) -> None:
        self.assertGreaterEqual(len(self.manifest["sources"]), 7)
        for name, src in self.manifest["sources"].items():
            self.assertEqual(len(src["sha256"]), 64, f"Missing SHA-256 for {name}")

    def test_site_export_complete_and_valid(self) -> None:
        site_dir = ROOT / "site"
        for rel in ("index.html", "styles.css", "app.js", "data/dashboard_data.json", "data/dashboard_data.js"):
            p = site_dir / rel
            self.assertTrue(p.exists() and p.stat().st_size > 100, f"Missing or empty {rel}")
        json_text = (site_dir / "data" / "dashboard_data.json").read_text(encoding="utf-8")
        self.assertNotIn("NaN", json_text)
        self.assertNotIn("Infinity", json_text)
        site_data = json.loads(json_text)
        self.assertEqual(len(site_data["municipalities_2025"]), 38)
        self.assertEqual(len(site_data["panel_by_municipality"]), 38)
        self.assertEqual(len(site_data["sentralitet_summary_2025"]), 5)


if __name__ == "__main__":
    unittest.main()
