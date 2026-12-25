#!/bin/sh
# Run GuideLLM for one prompt-token context. Extra arguments go to GuideLLM.
set -eu
ctx="$1"
shift

GUIDELLM_SESSION=$(cat /proc/sys/kernel/random/uuid 2>/dev/null || date +%s%N)
export GUIDELLM_SESSION

# GuideLLM's default does not verify TLS certificates.
backend=$(python3 - <<'PY'
import json
import os

headers = {
    "User-Agent": "guidellm/0.9.0",
    "x-opencode-session": os.environ["GUIDELLM_SESSION"],
}
print(json.dumps({
    "kind": "openai_http",
    "target": os.environ["OPENAI_BASE_URL"],
    "model": os.environ["OPENAI_MODEL"],
    "verify": True,
    # The check is GET /health, which many endpoints (OpenCode Go too) lack.
    "validate_backend": False,
    "extras": {"headers": headers},
}))
PY
)
# Through the environment: not on the command line, and masked in the report.
[ -z "${OPENAI_API_KEY:-}" ] || export GUIDELLM__SPEC__BACKEND__API_KEY="$OPENAI_API_KEY"

mkdir -p /results
rm -f "/results/ctx-$ctx.json"

# Keep the matrix at 8 streams or fewer, even if an older box still has 16
# in its applied recipe environment.
streams=
old_ifs=$IFS
IFS=,
for stream in ${GUIDELLM_STREAMS:-2,4,8}; do
    [ "$stream" -le 8 ] && streams="${streams:+$streams,}$stream"
done
IFS=$old_ifs
[ -n "$streams" ] || streams=2,4,8

echo "GuideLLM: prompt_tokens=$ctx streams=$streams requests=$GUIDELLM_REQUESTS output_tokens=$GUIDELLM_OUTPUT_TOKENS"
# The -u keeps GuideLLM from warning about this script's own settings.
exec env -u GUIDELLM_STREAMS -u GUIDELLM_REQUESTS -u GUIDELLM_OUTPUT_TOKENS \
    -u GUIDELLM_PROCESSOR -u GUIDELLM_PAUSE -u GUIDELLM_SESSION \
    HF_HOME=/opt/hf HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1 HF_DATASETS_OFFLINE=1 \
guidellm run \
    --backend "$backend" \
    --tokenizer "kind=huggingface_auto,model=${GUIDELLM_PROCESSOR:-/opt/hf/gpt2}" \
    --data "kind=synthetic_text,prompt_tokens=$ctx,output_tokens=$GUIDELLM_OUTPUT_TOKENS" \
    --data-loader "kind=pytorch,samples=$GUIDELLM_REQUESTS" \
    --profile kind=concurrent \
    --override profile.streams "$streams" \
    --constraint "kind=max_requests,count=$GUIDELLM_REQUESTS" \
    --output "kind=json,path=/results/ctx-$ctx.json" \
    "$@"
