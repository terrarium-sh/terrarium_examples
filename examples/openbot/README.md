# OpenBot in a Terra Box

[OpenBot](https://github.com/CopilotKit/openbot) is CopilotKit's self-hostable
workspace for AI coworkers: Bots that browse in a Chromium of their own, run
commands, make documents, and ask before they send, buy or delete anything.
This box runs its personal edition (one person, no sign-in) from
[`openbot.yaml`](./openbot.yaml), without a container engine. Setup copies the
server, the Bots' computer and the web app out of OpenBot's published image
(v1.3.4, pinned by digest) and runs them on the box's own Alpine. The model is
DeepSeek V4.1 Flash on [OpenCode Go](https://opencode.ai) by default.

## What runs where

| Process | Runs as | Does |
| --- | --- | --- |
| `/app/bin/openbot server` | `terri` (the workload) | The API and the web app on port 3001, the only port published |
| `/app/bin/openbot-computer` | `pwuser` | The Bots' Chromium on Xvfb, their files and their shell, on loopback |
| `openbot-engine.mjs` (Node) | `engineuser` | The LangGraph engine new Bots run on, on loopback |
| PostgreSQL 19 with pgvector | `postgres` | The database, on loopback with a generated password |

[`box/openbot-box`](box/openbot-box) starts them the way the image's s6
services do. [`box/fetch.sh`](box/fetch.sh) copies the files.

- **From the image:** `/app`, `/recorder` and the five glibc libraries that the
  two Bun binaries link against. They sit beside Alpine's musl, which the
  binaries can't use. Every layer is checked against its digest.
- **From Alpine:** Chromium (standing in for Playwright's build), Xvfb, ffmpeg,
  Node, PostgreSQL and the fonts. The Bots' Python libraries (pandas, openpyxl,
  python-docx, pdfplumber, matplotlib and the rest) come from the image's own
  hash-pinned list, installed with [uv](https://docs.astral.sh/uv/).
- **Secrets stay apart.** A Bot's commands run as `pwuser`, which can't read
  the model key, the Intelligence key, the database password or the tokens the
  processes share. The tokens are new on every boot.
- **Network.** Setup reaches Alpine's mirror, GitHub's container registry and
  PyPI, and never sees your keys. The running box has `unrestricted-public`
  egress. The Bots browse and search the open web, and the server reaches your
  model and CopilotKit Intelligence. Your LAN, the host and cloud-metadata
  addresses stay unreachable, and the computer's own egress policy applies on
  top.
- **Where your data is.** The `data` volume at `/var/lib/openbot` holds the
  database (settings, audit trail, encrypted credentials), the Bots' files and
  their browser profiles, logins included. It survives `terra setup --rebuild`.
  **Conversations and memory live in CopilotKit Intelligence**, CopilotKit's
  managed service unless you host your own. OpenBot doesn't start without it.
  Web searches go to Parallel, Exa and Firecrawl, which the personal edition
  turns on by itself.

## Set it up

1. Get a CopilotKit Intelligence project key. The free Developer plan covers
   it. On your own machine, with Node:

   ```sh
   npx --yes copilotkit@latest login            # add --device where there is no browser
   npx --yes copilotkit@latest project select   # prints the project's runtime key, cpk-...
   ```

2. Copy this folder somewhere of your own and fill in `.env`:

   ```sh
   cp -r examples/openbot ~/openbot && cd ~/openbot
   cp .env.example .env && chmod 600 .env
   ```

   Set `CPK_INTELLIGENCE_API_KEY` to that key and `OPENAI_API_KEY` to your
   OpenCode Go key (with a spend limit). Set `KEY_ENCRYPTION_KEY` to the output
   of `openssl rand -base64 32`, and `OPENBOT_INSTALL_TOKEN` to the output of
   `openssl rand -hex 32`. Keep `KEY_ENCRYPTION_KEY`: without it the
   credentials OpenBot stored can't be read.

3. Create the box and start it:

   ```sh
   terra setup   # a few minutes: Alpine packages, about 1.2 GB of image layers, the Python packages
   terra -d
   ```

4. Open
   `http://127.0.0.1:3001/api/install/enter?token=<OPENBOT_INSTALL_TOKEN>&to=/`
   once. It leaves a cookie, and from then on <http://127.0.0.1:3001> opens
   OpenBot. Requests without the token are refused, so other programs on your
   machine can't use it.

`terra openbot` attaches to the server's log, and `Ctrl-\` detaches. If the
server refuses to start (say, on a key Intelligence doesn't accept), its last
line names the setting to fix and the box stops.

## Day to day

| Command | What it does |
| --- | --- |
| `terra openbot` | Attach to the server's log |
| `terra openbot stop` | Stop the box; the database shuts down cleanly first |
| `terra openbot exec --root -T -- sh -c 'PGPASSWORD=$(cat /var/lib/openbot/postgres/password) pg_dump -h 127.0.0.1 -U openbot openbot' > openbot.sql` | Back up the database |
| `terra openbot rm` | Delete the box **and the data volume** |

**Another model.** Any OpenAI-compatible API works: set `OPENAI_BASE_URL` and
`BOT_MODEL` in `.env`. For OpenAI itself, delete both lines. The model must
appear in the endpoint's `/models` list.

**A newer OpenBot.** Each release lists its image in `container-images.json`:

```sh
version=v1.3.4   # the release you want
curl -fsSL "https://github.com/CopilotKit/openbot/releases/download/$version/container-images.json" | jq -r .images.openbot.reference
```

Put that reference in `vars.image` in `openbot.yaml`, then run `terra openbot
stop && terra setup`. The server migrates the database as it starts, and a
migration can't be undone, so back up first.

## Know the limits

- **Personal edition only:** no sign-in, no Slack or Teams, and one computer
  that every Bot shares. The team edition needs a sign-in provider and is not
  covered here.
- **Not the image's exact stack.** It uses Alpine's Chromium 159 where
  Playwright ships 160, PostgreSQL 19 where the image has 16, and Python 3.14
  where it has 3.12. LibreOffice isn't installed. On arm64 the Bots go without
  matplotlib, which has no musl wheel for that architecture.
- **Chromium runs without its own sandbox**, as it does in the image. The box
  is the boundary.
- **`fetch.sh` relies on the image's layout:** `/app`, `/recorder` and
  Ubuntu's glibc paths. A release that moves them needs a change there, and
  `fetch.sh` stops rather than guess when a layer deletes files.
