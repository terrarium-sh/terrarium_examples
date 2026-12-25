# Terrarium Examples

Example configurations for [🪴 Terrarium](https://github.com/terrarium-sh/terrarium).

The recipes target terra v0.9.0-beta or later.

`terra setup` shows a new or changed recipe and asks before it applies it. In a script, pass the hash you reviewed: `--trust-recipe=HASH`.

A box set up under 0.8.x keeps working once you restart it, except `opencode_v2_dev`: terra 0.9 refuses its nested mounts. Take the new recipe and run its setup again; the volume is kept.

- [Official examples](official/README.md) — setups we use, or have used at some point.
- [Unofficial examples](unofficial/README.md) — setups third parties use, kept in their own repositories.
- [Explored examples](examples/README.md) — setups we tried, explored or just checked, but never really used.
- [GuideLLM Benchmarks](benches/guidellm/README.md) — run GuideLLM against an OpenAI-compatible endpoint at 32k/64k contexts with 2-8 concurrent streams.

CI sets up and boots every official and explored example, without a model provider. To check one yourself, run `ci/smoke.sh official/pi_durable`. A new example needs its own check in [`ci/smoke.sh`](ci/smoke.sh).
