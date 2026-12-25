# Docs Support Bot in a Terra Box

A Discord bot that answers questions in the channels you pick, from one
documentation repository, with links to the published pages. It runs the
[pi](https://pi.dev) SDK (`@earendil-works/pi-coding-agent`) on
[OpenCode Go](https://opencode.ai) inside a Terra box configured by
[`docs_support.yaml`](./docs_support.yaml).

It is the small version of a production support agent: about 230 lines you
can read in one sitting.

- [`app/bot.mjs`](app/bot.mjs): Discord in, one pi conversation per channel,
  replies out.
- [`app/docs.mjs`](app/docs.mjs): the docs clone and the two tools the model
  gets.
- [`app/SYSTEM.md`](app/SYSTEM.md): how the bot answers.

## What it can and can't do

- **Two tools, both read-only.** `docs_search` runs ripgrep over the clone's
  Markdown. `docs_read` opens one Markdown file and returns its page URL.
  Anything else is refused ([tests](app/docs.test.mjs)):
  - a path that leaves the clone, symlinks included, so the model can't read
    `/proc/self/environ`;
  - hidden paths such as `.git`, whose config can hold a token.

  The bot removes its tokens from its environment once it has read them, and
  it won't answer unless the model has exactly these two tools. The model gets
  no shell, no writes and no web.
- **No instructions from the docs repository.** The bot loads no `AGENTS.md`,
  skills or extensions, only `SYSTEM.md`.
- **Replies never ping.** Each answer replies to the latest message without
  notifying its author or anyone it names.
- **It ignores** DMs, other bots, its own messages and channels you didn't
  list. Threads in a listed channel count.
- **Moderators can stop it.** `!pause` in a channel or one of its threads
  stops answers in all of them, and `!resume` starts them again. The list
  survives restarts. If it can't be read, every channel stays paused.
- **Five network destinations at run time:** Discord (`discord.com`,
  `gateway.discord.gg`, `*.discord.gg`), the model (`opencode.ai`) and
  `github.com` for the docs. Setup alone reaches the Alpine and npm
  registries, and it never sees your tokens.
- **Its own disk.** The `state` volume at `/var/lib/bot` holds the docs clone
  and the pause list. Conversations are in memory: a restart starts each
  channel afresh.

The docs refresh every 6 hours, and at every start. A failed refresh keeps
the last clone. A changed `DOCS_REPO` is followed on the next refresh.

## Set it up

1. Create a Discord bot in the
   [Developer Portal](https://discord.com/developers/applications). Under
   **Bot**, enable **Message Content Intent**. Invite it with **View
   Channel**, **Send Messages**, **Send Messages in Threads**, **Read
   Message History** and **Add Reactions** (for the `!pause`/`!resume`
   acknowledgement), and nothing more. Don't give it Administrator.

2. Copy this folder somewhere of your own and fill in `.env`:

   ```sh
   cp -r examples/docs_support ~/docs_support && cd ~/docs_support
   cp .env.example .env && chmod 600 .env
   ```

   Set `DISCORD_TOKEN`, `OPENCODE_API_KEY` (with a spend limit),
   `CHANNEL_IDS` and `MODERATOR_IDS`. The example points at the
   [Tez Capital docs](https://docs.tez.capital/). For your own, set
   `DOCS_REPO`, `DOCS_URL` and `DOCS_PATH`. If the repository isn't on GitHub,
   add its host to `workload.network.allow`.

   Page links follow the Hugo layout: `DOCS_PATH/guide/setup.md` becomes
   `DOCS_URL/guide/setup/`, and `_index.md` becomes its folder. If your site
   is built differently, change `pageUrl` in `app/docs.mjs`.

3. Create the box, then try a question without Discord:

   ```sh
   terra setup
   terra -d
   terra docs_support exec -- node /opt/bot/app/bot.mjs --ask "How do I install it?"
   ```

   `terra -d` starts the bot itself in the background. `terra docs_support`
   attaches to its log; `Ctrl-\` detaches.

## Change it

`app/` is mounted read-only, so nothing in the box can rewrite the bot. Edit
it on the host and restart: `terra docs_support stop`, then `terra -d`. A
change to `package.json` needs a new lock (`npm install --package-lock-only`
in `app/`) and, with the box stopped, `terra setup --rebuild`.

To run the tests: `cd app && npm test` (Node 24, git and ripgrep).

The model is `deepseek-v4.1-flash`. Set `MODEL=hy4-flash` in `.env` for
about half the price. It answers single questions as well, but it is weaker
over a long channel conversation.
