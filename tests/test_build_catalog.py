import importlib.util
import json
import sys
import tempfile
import unittest
from pathlib import Path


SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "build_catalog.py"
SPEC = importlib.util.spec_from_file_location("build_catalog", SCRIPT)
build_catalog_mod = importlib.util.module_from_spec(SPEC)
assert SPEC.loader is not None
sys.modules[SPEC.name] = build_catalog_mod
SPEC.loader.exec_module(build_catalog_mod)


class BuildCatalogTests(unittest.TestCase):
    def test_builds_catalog_with_local_no_convert_and_upstream(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            (root / "rules" / "surge").mkdir(parents=True)
            (root / "rules" / "mihomo").mkdir(parents=True)
            (root / "rules" / "sing-box").mkdir(parents=True)
            (root / "source" / "no-convert").mkdir(parents=True)
            (root / "metadata").mkdir(parents=True)

            (root / "rules" / "surge" / "claude.list").write_text(
                "DOMAIN-SUFFIX,anthropic.com\n", encoding="utf-8"
            )
            (root / "rules" / "mihomo" / "claude.yaml").write_text(
                "payload:\n  - 'DOMAIN-SUFFIX,anthropic.com'\n", encoding="utf-8"
            )
            (root / "rules" / "sing-box" / "claude.json").write_text(
                '{"version":3,"rules":[{"domain_suffix":[".anthropic.com"]}]}',
                encoding="utf-8",
            )
            (root / "source" / "no-convert" / "claude.list").write_text(
                "# native\nDEST-PORT,123\nPROCESS-NAME,/Applications/Claude.app/\n",
                encoding="utf-8",
            )

            (root / "rules" / "mihomo" / "site-google.yaml").write_text(
                "payload:\n  - DOMAIN,google.com\n  - DOMAIN-SUFFIX,google.dev\n",
                encoding="utf-8",
            )
            (root / "rules" / "sing-box" / "site-google.srs").write_bytes(b"srs")
            (root / "rules" / "sing-box" / "site-ads.srs").write_bytes(b"srs-bin")

            (root / "metadata" / "local-manifest.json").write_text(
                json.dumps({"sources": [{"source": "claude.conf", "rules": 1}]}),
                encoding="utf-8",
            )
            (root / "metadata" / "local-unsupported.json").write_text(
                json.dumps(
                    [
                        {
                            "source": "claude.conf",
                            "target": "sing-box",
                            "rule": "IP-ASN,399358,no-resolve",
                        }
                    ]
                ),
                encoding="utf-8",
            )
            (root / "metadata" / "upstream-conversion.json").write_text(
                json.dumps(
                    {
                        "rules": 2,
                        "binary_only": ["site-ads"],
                        "skipped_domain_regex": {"rule_sets": {"site-google": 2}},
                    }
                ),
                encoding="utf-8",
            )
            (root / "metadata" / "Yuu518-sing-box-rules.json").write_text(
                json.dumps({"repository": "Yuu518/sing-box-rules", "commit": "abc123"}),
                encoding="utf-8",
            )

            catalog = build_catalog_mod.build_catalog(root)
            by_id = {item["id"]: item for item in catalog["items"]}

            self.assertEqual(catalog["meta"]["stats"]["totalRuleSets"], 4)
            self.assertEqual(by_id["claude"]["origin"], "local")
            self.assertEqual(by_id["claude"]["companion"], "no-convert/claude")
            self.assertEqual(len(by_id["claude"]["unsupportedRules"]), 1)
            self.assertEqual(by_id["no-convert/claude"]["rules"], 2)
            self.assertEqual(
                by_id["no-convert/claude"]["nativePath"], "source/no-convert/claude.list"
            )
            self.assertIn("native", by_id["no-convert/claude"]["sizes"])
            self.assertEqual(by_id["site-google"]["rules"], 2)
            self.assertEqual(by_id["site-google"]["skippedDomainRegex"], 2)
            self.assertTrue(by_id["site-ads"]["binaryOnly"])
            self.assertIn("sing-box-srs", by_id["site-ads"]["sizes"])
            self.assertIsNone(by_id["site-ads"]["rules"])


if __name__ == "__main__":
    unittest.main()
