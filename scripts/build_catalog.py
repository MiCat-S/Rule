#!/usr/bin/env python3
"""Build a compact JSON catalog of all rule sets for the web frontend."""

from __future__ import annotations

import argparse
import json
import subprocess
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


ROOT = Path(__file__).resolve().parents[1]
RULES_ROOT = ROOT / "rules"
SOURCE_ROOT = ROOT / "source"
METADATA_ROOT = ROOT / "metadata"
DEFAULT_OUTPUT = ROOT / "web" / "public" / "data" / "catalog.json"

TARGETS = ("surge", "loon", "shadowrocket", "mihomo", "quantumult-x", "sing-box")
TARGET_EXT = {
    "surge": ".list",
    "loon": ".list",
    "shadowrocket": ".list",
    "mihomo": ".yaml",
    "quantumult-x": ".list",
}


def stem_from_source(source_rel: str) -> str:
    relative = Path(source_rel).with_suffix("")
    return "-".join(relative.parts)


def count_mihomo_rules(path: Path) -> int:
    count = 0
    with path.open("r", encoding="utf-8", errors="replace") as handle:
        for line in handle:
            if line.lstrip().startswith("- "):
                count += 1
    return count


def count_text_rules(path: Path) -> int:
    count = 0
    with path.open("r", encoding="utf-8-sig", errors="replace") as handle:
        for raw_line in handle:
            line = raw_line.strip()
            if not line or line.startswith(("#", ";")):
                continue
            count += 1
    return count


def read_json_optional(path: Path, default: Any) -> Any:
    if not path.is_file():
        return default
    return json.loads(path.read_text(encoding="utf-8"))


def latest_commit_info(repo_root: Path) -> dict[str, str]:
    try:
        sha = subprocess.check_output(
            ["git", "rev-parse", "--short=12", "HEAD"],
            cwd=repo_root,
            stderr=subprocess.DEVNULL,
            text=True,
        ).strip()
        iso = subprocess.check_output(
            ["git", "log", "-1", "--format=%cI"],
            cwd=repo_root,
            stderr=subprocess.DEVNULL,
            text=True,
        ).strip()
        return {"commit": sha, "updatedAt": iso}
    except (subprocess.CalledProcessError, FileNotFoundError):
        return {
            "commit": "",
            "updatedAt": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        }


def build_catalog(repo_root: Path = ROOT) -> dict[str, Any]:
    rules_root = repo_root / "rules"
    source_root = repo_root / "source"
    metadata_root = repo_root / "metadata"

    local_manifest = read_json_optional(metadata_root / "local-manifest.json", {})
    local_unsupported = read_json_optional(metadata_root / "local-unsupported.json", [])
    upstream_conversion = read_json_optional(metadata_root / "upstream-conversion.json", {})
    upstream_meta = read_json_optional(metadata_root / "Yuu518-sing-box-rules.json", {})

    local_by_stem: dict[str, dict[str, Any]] = {}
    for entry in local_manifest.get("sources", []):
        source_rel = str(entry["source"])
        local_by_stem[stem_from_source(source_rel)] = {
            "source": source_rel,
            "rules": int(entry["rules"]),
        }

    unsupported_by_stem: dict[str, list[dict[str, str]]] = {}
    for entry in local_unsupported:
        stem = stem_from_source(str(entry["source"]))
        unsupported_by_stem.setdefault(stem, []).append(
            {"target": str(entry["target"]), "rule": str(entry["rule"])}
        )

    skipped_regex_map: dict[str, int] = {
        str(k): int(v)
        for k, v in upstream_conversion.get("skipped_domain_regex", {})
        .get("rule_sets", {})
        .items()
    }
    binary_only_set: set[str] = set(upstream_conversion.get("binary_only", []))

    # Collect compact file sizes per stem (repo paths are deterministic from target + stem)
    sizes_by_stem: dict[str, dict[str, int]] = {}
    mihomo_paths: dict[str, Path] = {}
    target_counts: dict[str, int] = {t: 0 for t in TARGETS}
    target_counts["sing-box-json"] = 0
    target_counts["sing-box-srs"] = 0

    for target, ext in TARGET_EXT.items():
        directory = rules_root / target
        if not directory.is_dir():
            continue
        for path in sorted(directory.iterdir()):
            if not path.is_file() or path.suffix != ext:
                continue
            stem = path.stem
            sizes_by_stem.setdefault(stem, {})[target] = path.stat().st_size
            target_counts[target] += 1
            if target == "mihomo":
                mihomo_paths[stem] = path

    sing_box_dir = rules_root / "sing-box"
    sing_box_stems: set[str] = set()
    if sing_box_dir.is_dir():
        for path in sorted(sing_box_dir.iterdir()):
            if not path.is_file() or path.suffix not in {".json", ".srs"}:
                continue
            stem = path.stem
            key = "sing-box-json" if path.suffix == ".json" else "sing-box-srs"
            sizes_by_stem.setdefault(stem, {})[key] = path.stat().st_size
            target_counts[key] += 1
            sing_box_stems.add(stem)
    target_counts["sing-box"] = len(sing_box_stems)

    # Scan source/no-convert/
    no_convert_dir = source_root / "no-convert"
    no_convert_by_stem: dict[str, str] = {}
    no_convert_items: list[dict[str, Any]] = []
    if no_convert_dir.is_dir():
        for path in sorted(
            (p for p in no_convert_dir.rglob("*") if p.is_file()),
            key=lambda p: p.relative_to(no_convert_dir).as_posix().lower(),
        ):
            rel_in_nc = path.relative_to(no_convert_dir)
            stem = "-".join(rel_in_nc.with_suffix("").parts)
            item_id = f"no-convert/{stem}"
            rel_repo = path.relative_to(repo_root).as_posix()
            no_convert_by_stem[stem.lower()] = item_id
            no_convert_items.append(
                {
                    "id": item_id,
                    "name": rel_in_nc.as_posix(),
                    "origin": "no-convert",
                    "source": path.relative_to(source_root).as_posix(),
                    "nativePath": rel_repo,
                    "rules": count_text_rules(path),
                    "sizes": {"native": path.stat().st_size},
                }
            )

    items: list[dict[str, Any]] = []
    origin_counts = {
        "local": 0,
        "no-convert": len(no_convert_items),
        "upstream-site": 0,
        "upstream-ip": 0,
    }
    total_rules = sum(item["rules"] for item in no_convert_items)

    for stem in sorted(sizes_by_stem.keys(), key=lambda s: s.lower()):
        size_map = sizes_by_stem[stem]
        if stem in local_by_stem:
            origin = "local"
            rule_count: int | None = local_by_stem[stem]["rules"]
            source_rel: str | None = local_by_stem[stem]["source"]
        elif stem.startswith("ip-"):
            origin = "upstream-ip"
            source_rel = None
            rule_count = (
                count_mihomo_rules(mihomo_paths[stem]) if stem in mihomo_paths else None
            )
        else:
            origin = "upstream-site"
            source_rel = None
            rule_count = (
                count_mihomo_rules(mihomo_paths[stem]) if stem in mihomo_paths else None
            )

        origin_counts[origin] += 1
        if rule_count is not None:
            total_rules += rule_count

        item: dict[str, Any] = {
            "id": stem,
            "name": stem,
            "origin": origin,
            "rules": rule_count,
            "sizes": size_map,
        }
        if source_rel is not None:
            item["source"] = source_rel
        if stem.lower() in no_convert_by_stem and origin == "local":
            item["companion"] = no_convert_by_stem[stem.lower()]
        if stem in skipped_regex_map:
            item["skippedDomainRegex"] = skipped_regex_map[stem]
        if stem in binary_only_set:
            item["binaryOnly"] = True
        if stem in unsupported_by_stem:
            item["unsupportedRules"] = unsupported_by_stem[stem]

        items.append(item)

    origin_order = {"local": 0, "no-convert": 1, "upstream-site": 2, "upstream-ip": 3}
    all_items = items + no_convert_items
    all_items.sort(key=lambda x: (origin_order[x["origin"]], x["id"].lower()))

    commit_info = latest_commit_info(repo_root)

    return {
        "meta": {
            "repository": "MiCat-S/Rule",
            "branch": "main",
            "commit": commit_info["commit"],
            "updatedAt": commit_info["updatedAt"],
            "upstream": {
                "repository": upstream_meta.get("repository", "Yuu518/sing-box-rules"),
                "branch": upstream_meta.get("branch", "rule_set"),
                "commit": upstream_meta.get("commit", ""),
                "source": upstream_meta.get("source", ""),
                "ruleSets": upstream_meta.get("rule_sets", 0),
                "jsonFiles": upstream_meta.get("json_files", 0),
                "binaryFiles": upstream_meta.get("binary_files", 0),
                "binaryOnly": upstream_meta.get("binary_only", 0),
                "files": upstream_meta.get("files", 0),
                "bytes": upstream_meta.get("bytes", 0),
            },
            "stats": {
                "totalRuleSets": len(all_items),
                "totalRules": total_rules,
                "upstreamRules": upstream_conversion.get("rules", 0),
                "localCount": origin_counts["local"],
                "noConvertCount": origin_counts["no-convert"],
                "upstreamSiteCount": origin_counts["upstream-site"],
                "upstreamIpCount": origin_counts["upstream-ip"],
                "skippedDomainRegexCount": len(skipped_regex_map),
                "binaryOnlyCount": len(binary_only_set),
                "unsupportedLocalCount": len(local_unsupported),
                "byTarget": target_counts,
            },
            "reports": {
                "localUnsupported": local_unsupported,
                "binaryOnly": sorted(binary_only_set),
                "skippedDomainRegex": dict(
                    sorted(skipped_regex_map.items(), key=lambda kv: (-kv[1], kv[0]))
                ),
            },
        },
        "items": all_items,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--output",
        type=Path,
        default=DEFAULT_OUTPUT,
        help="Destination path for catalog JSON",
    )
    args = parser.parse_args()

    catalog = build_catalog(ROOT)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(
        json.dumps(catalog, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    stats = catalog["meta"]["stats"]
    print(
        f"wrote {args.output} "
        f"({stats['totalRuleSets']} rule sets, {stats['totalRules']} rules, "
        f"{args.output.stat().st_size:,} bytes)"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
