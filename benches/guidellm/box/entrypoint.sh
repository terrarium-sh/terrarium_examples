#!/bin/sh
# Plain-sh entrypoint: each context is a script; all.sh runs the normal matrix.
set -eu
cd /home/terri

cat <<'EOF'
GuideLLM benchmark (GuideLLM 0.9.0)

  sh /opt/bench/all.sh    32k then 64k, with a cooldown
  sh /opt/bench/32k.sh    one context
  sh /opt/bench/64k.sh

Each run uses GuideLLM's concurrent profile with streams 2,4,8,
128 output tokens, and a combined table at the end.
Extra GuideLLM flags are passed through the scripts.

Settings in bench.yaml: GUIDELLM_STREAMS, GUIDELLM_REQUESTS,
GUIDELLM_OUTPUT_TOKENS, GUIDELLM_PROCESSOR,
GUIDELLM_PAUSE (cooldown seconds), OPENAI_BASE_URL, OPENAI_MODEL.
OPENAI_API_KEY is in .env.
EOF

printf 'endpoint: %s\nmodel: %s\n' "$OPENAI_BASE_URL" "$OPENAI_MODEL"
guidellm --version
printf '\n'
exec sh
