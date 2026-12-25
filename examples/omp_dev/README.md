# oh-my-pi in a Terra Box

Run [oh-my-pi](https://github.com/can1357/oh-my-pi) (`omp`), a coding agent
built on [pi](https://pi.dev), across all your projects inside a Terra box
configured by [`omp_dev.yaml`](./omp_dev.yaml). It is the small version of a
larger pi agent-team box. It keeps the parts that paid for themselves in daily
use and fits in a few short files you can audit:

| File | What it decides |
| --- | --- |
| [`omp_dev.yaml`](./omp_dev.yaml) | The box: what it installs, mounts and may reach |
| [`omp/config.yml`](./omp/config.yml) | Which model does what, and what omp may call |
| [`omp/RULES.md`](./omp/RULES.md) | How every agent works in the box |
| [`omp/skills/`](./omp/skills) | Two procedures: systematic debugging and test-driven development |

## What you get

- **The right model for each job.** You talk to `deepseek-v4.1-flash` on
  [OpenCode Go](https://opencode.ai), which also writes the code. omp's
  bundled `scout` explores on `hy4-flash`, which costs about half as much and
  is as good on short read-only questions. Its bundled `reviewer` runs on
  Claude Haiku through the same OpenCode Go key, so another model family
  reviews the author's code. One key runs all three.
- **Rules every agent follows.** `RULES.md` is a sticky rule: every request
  carries it, subagents included, and compaction can't drop it. It covers
  never committing or pushing unless you ask, checkpointing uncommitted work
  before risky changes, and the smallest complete change, verified before it's
  called done.
- **Two skills that pay off:** `systematic-debugging` (root cause before a
  fix, one hypothesis at a time) and `test-driven-development`. They are
  adapted from [superpowers](https://github.com/obra/superpowers) (MIT).
- **A dev server you can open:** port 18080 in the box is
  `http://127.0.0.1:18080` on your machine. If another box already uses it,
  change it in `omp_dev.yaml` and `omp/RULES.md`. It hot-reloads on edits made
  on your machine only if it polls for them (Vite: `server.watch.usePolling`).
- **A pinned, checksummed omp.** Setup downloads one exact build and fails if
  its SHA-256 differs.
- **An egress allowlist.** At run time the box reaches the model providers,
  GitHub and npm, and nothing else. omp's update check, problem reports, web
  search, URL reader and browser are off, so it doesn't call hosts the box
  blocks.
- **Settings the agent can't loosen.** `omp/` is mounted read-only, and
  `config.yml` is an overlay that outranks omp's own config files.
- **Sessions that outlive your terminal.** The box runs one tmux session in
  `/projects`. Detach and come back later, with a window per project.
- **Your projects at `/projects`,** read-write, shared with your machine.
  omp's sessions and sign-ins are on the `home` volume, which survives
  restarts and `setup --rebuild`.

## Set it up

Put this folder next to your projects folder. The box can write to everything
in that folder, and a box that can edit its own recipe can grant itself more.
`terra setup` refuses the recipe if this folder is inside the projects folder.

```sh
cp -r examples/omp_dev ~/omp_dev && cd ~/omp_dev   # mounts ../projects; change `projects` in omp_dev.yaml
cp .env.example .env && chmod 600 .env             # then set OPENCODE_API_KEY
terra setup                                        # installs the tools and omp (about a minute)
terra omp_dev                                      # start the box and attach to its tmux session
```

In the box, start omp in a project with `cd my-app && omp`. `Ctrl-b c` opens
another tmux window, and `Ctrl-\` detaches from the box. Running
`terra omp_dev` again comes back to the same windows.

With a Claude subscription, reviews can run on Opus instead. Sign in once with
`omp login anthropic`: open the link it prints in your browser, then paste the
code or the final URL back. The sign-in is kept on the `home` volume. Or put a
token from `claude setup-token` in `.env` as `ANTHROPIC_OAUTH_TOKEN`. Then set
`slow` in `omp/config.yml` as its comment shows. For ChatGPT models, use
`omp login openai-codex-device`.

## Change it

- **Models:** edit `modelRoles` in `omp/config.yml`, then restart omp. Keep
  `slow` on another model family than `default`, so reviews don't share the
  author's blind spots.
- **Rules and skills:** edit `omp/RULES.md`, or add a folder with a
  `SKILL.md` under `omp/skills/`, then restart omp.
- **Packages, network or omp's version:** edit `omp_dev.yaml`, then
  `terra omp_dev stop` and `terra setup`. For a new omp, read `file.sha256`
  and `download` from
  `https://build.stencil.so/api/products/omp/versions/<version>/linux-musl-x86_64`.
- **More hosts:** a project that needs another registry or API gets it in
  `workload.network.allow`.

omp can run any command in the box. The box is the sandbox: review
`omp_dev.yaml` before you use it with files or credentials you need to protect.
Anything in the box can read `OPENCODE_API_KEY`, so give the key a spend limit.
