#!/usr/bin/env bash
# Smoke-test one example: set its box up from a copy with dummy credentials, boot it and check that it works
# as far as it can without a model provider.
#
# Usage: ci/smoke.sh official/pi_durable
set -euo pipefail

ci=$(cd "$(dirname "$0")" && pwd)
src=$1
name=$(basename "$src")
tmp=$(mktemp -d)

cleanup() {
	status=$?
	[ "$status" = 0 ] || terra "$name" logs || true
	terra "$name" rm --purge --force || true
	cd / && rm -rf "$tmp"
	exit "$status"
}
cp -r "$src" "$tmp/$name"
mkdir "$tmp/projects" # omp_dev mounts ../projects
cd "$tmp/$name"
trap cleanup EXIT # only from here on: terra finds boxes by the current folder, and this one is ours

# 32 zero bytes in base64: also valid where a real encryption key is expected. Never the .env of the folder itself.
if [ -f .env.example ]; then sed 's/^\([A-Z_]*\)=$/\1=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=/' .env.example > .env; fi
# OpenBot exits when CopilotKit refuses its key, but waits, with the rest of the box up, while it can't be reached.
if [ "$name" = openbot ]; then sed -i 's|^INTELLIGENCE_API_URL=.*|INTELLIGENCE_API_URL=http://127.0.0.1:9|' .env; fi

recipe=./$name.yaml
if [ -f terra.yaml ]; then recipe=$name; fi
terra "$recipe" setup --trust-recipe

boot() {
	terra "$name" -d
	sleep 5 # a workload that can't start has exited by now, and taken the box with it
}
box() { terra "$name" exec -T -- "$@" < /dev/null; }
# get EXPECTED URL: wait up to 2 minutes for a published port to answer with that text.
get() {
	curl -sS --max-time 10 --retry 60 --retry-delay 2 --retry-all-errors -o "$tmp/body" "$2"
	grep -q "$1" "$tmp/body" || { head -c 2000 "$tmp/body" && return 1; }
}

case $name in
codex_dev)
	boot
	box codex --version
	;;
containers)
	boot
	get 'Welcome to nginx' http://127.0.0.1:8080
	;;
docs_support)
	# Discord is the last thing the bot connects to, after it cloned the docs and found its model.
	timeout 120 terra "$name" --foreground < /dev/null > "$tmp/output" 2>&1 || true
	cat "$tmp/output"
	grep -q 'An invalid token was provided' "$tmp/output"
	;;
dsh_superagent)
	boot
	get 'dsh web authentication required' http://127.0.0.1:3082
	box sh -c 'test -s ~/.dsh/state/superagent/orchestrator.sqlite' # the bundle loaded, with our profile patch
	;;
gofast_dev)
	boot
	box gof help
	;;
omp_dev)
	boot
	box tmux has-session -t main
	box omp config get modelRoles | grep opencode-go/ # our settings are in effect
	;;
openbot)
	boot
	# The Bots' computer and the engine: 401 without this boot's tokens.
	for port in 4100 4215; do
		box curl -sS --retry 60 --retry-delay 2 --retry-all-errors -o /dev/null -w '%{http_code}\n' "http://127.0.0.1:$port" | grep 401
	done
	;;
opencode_v2_dev)
	boot
	get '<title>OpenCode' http://127.0.0.1:4096
	;;
pi_durable)
	boot
	terra "$name" put "$ci/fake-model.mjs" /tmp/fake-model.mjs
	# One whole turn against the fake model, beside the workload and with its own database.
	box sh -c 'node /tmp/fake-model.mjs & until nc -z 127.0.0.1 18999; do sleep 1; done
		echo ping | AGENT_DB=/tmp/ci.sqlite OPENAI_BASE_URL=http://127.0.0.1:18999/v1 node /opt/agent/app/agent.mjs; kill $!' | grep pong
	;;
*)
	echo "smoke.sh: no check for $name; add one" >&2
	exit 1
	;;
esac
# Still up after its checks (docs_support has already exited, as it should).
[ "$name" = docs_support ] || box true
echo "smoke.sh: $name works"
