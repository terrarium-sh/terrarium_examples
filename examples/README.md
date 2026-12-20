# Explored Examples

Setups we tried, explored or just checked, but never really used. They worked
when we wrote them, but nobody runs them day to day, so they may lag behind
the projects they run.

## Examples

- [Docs Support Bot](docs_support) — A small Discord bot that answers from one documentation repository with links to its pages, on the pi SDK and OpenCode Go, with two read-only tools that cannot leave the docs.
- [dsh-superagent](dsh_superagent) — Run DeepSeek's dsh-superagent research prototype, a proactive GitHub coding agent, on OpenCode Go's DeepSeek V4.1 Flash, with egress only to its model, GitHub and its package registries.
- [oh-my-pi Dev](omp_dev) — Run oh-my-pi across your projects with a model per job (DeepSeek V4.1 Flash writes, Hy4 flash scouts, Claude Haiku reviews, all on one OpenCode Go key), sticky box rules, a pinned checksummed binary and an egress allowlist.
- [OpenBot](openbot) — Run CopilotKit's OpenBot, a workspace of AI coworkers that browse, run commands and ask before they act, without a container engine: its server, browser computer and web app copied out of the pinned release image onto the box's Alpine, on OpenCode Go's DeepSeek V4.1 Flash.
- [OpenCode v2 Dev](opencode_v2_dev) — Run the OpenCode 2 server over a folder of projects, with config in a host folder and sessions on a persistent volume.
