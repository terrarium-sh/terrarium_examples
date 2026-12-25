#!/usr/bin/env python3
"""Print a compact table from GuideLLM JSON reports."""
import json
import sys


def number(metrics, name, stat="mean"):
    value = metrics.get(name)
    if isinstance(value, (int, float)):
        return value
    if not isinstance(value, dict):
        return None
    value = value.get("successful", value)
    if not isinstance(value, dict):
        return None
    if stat == "p95":
        return value.get("percentiles", {}).get("p95")
    return value.get(stat)


def rows(path):
    with open(path, encoding="utf-8") as report:
        report = json.load(report)
    context = report["config"]["spec"]["data"][0].get("prompt_tokens", path)
    for bench in report.get("benchmarks", []):
        strategy = bench.get("config", {}).get("strategy", {})
        metrics = bench.get("metrics", {})
        totals = metrics.get("request_totals", {})
        prompt_tokens = number(metrics, "prompt_token_count")
        requests = number(metrics, "requests_per_second")
        yield (
            context,
            strategy.get("streams", "?"),
            f"{totals.get('successful', 0)}/{totals.get('total', '?')}",
            prompt_tokens,
            prompt_tokens * requests if prompt_tokens and requests else None,
            number(metrics, "time_to_first_token_ms"),
            number(metrics, "time_to_first_token_ms", "p95"),
            number(metrics, "inter_token_latency_ms"),
            number(metrics, "inter_token_latency_ms", "p95"),
            number(metrics, "output_tokens_per_second"),
            requests,
        )


def fmt(value, digits=2):
    return "-" if value is None else f"{value:.{digits}f}"


def first_error(path):
    with open(path, encoding="utf-8") as report:
        report = json.load(report)
    for bench in report.get("benchmarks", []):
        errors = bench.get("requests", {}).get("errored") or []
        if not errors:
            continue
        strategy = bench.get("config", {}).get("strategy", {})
        # The error is a repr, so its newlines are a literal backslash-n.
        lines = str(errors[0].get("info", {}).get("error") or "").split("\\n")
        message = " ".join(line for line in lines if not line.startswith("For more information"))[:300]
        print(f"# {path} streams={strategy.get('streams', '?')}: {message}", file=sys.stderr)


def main():
    table = sorted(set(row for path in sys.argv[1:] for row in rows(path)))
    headers = (
        "ctx", "streams", "ok", "in_tok", "in_tok/s", "ttft_ms", "ttft_p95",
        "itl_ms", "itl_p95", "out_tok/s", "req/s",
    )
    lines = [[
        str(row[0]), str(row[1]), row[2], fmt(row[3], 0), fmt(row[4], 1),
        fmt(row[5], 1), fmt(row[6], 1), fmt(row[7], 2), fmt(row[8], 2),
        fmt(row[9], 1), fmt(row[10], 2),
    ] for row in table]
    widths = [max([len(headers[i])] + [len(line[i]) for line in lines]) for i in range(len(headers))]
    for line in [headers] + lines:
        print("  ".join(cell.rjust(width) for cell, width in zip(line, widths)))
    for path in sys.argv[1:]:
        first_error(path)


if __name__ == "__main__":
    main()
