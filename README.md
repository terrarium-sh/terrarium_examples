# Terrarium Examples

Example configurations for [🪴 Terrarium](https://github.com/terrarium-sh/terrarium).

The recipes target terra v0.8.0-beta or later (`setup.network`/`workload.network`, `HOST:GUEST:MODE` mounts).

A box set up under 0.7.x must be re-set up from its converted recipe: `terra setup` in a project with `terra.yaml` (which refuses recipe paths), or `terra ./recipe.yaml setup` without one.

- [Official examples](official/README.md) — setups we use, or have used at some point.
- [Unofficial examples](unofficial/README.md) — setups third parties use, kept in their own repositories.
- [Explored examples](examples/README.md) — setups we tried, explored or just checked, but never really used.
- [GuideLLM Benchmarks](benches/guidellm/README.md) — run GuideLLM against an OpenAI-compatible endpoint at 32k/64k contexts with 2-8 concurrent streams.
