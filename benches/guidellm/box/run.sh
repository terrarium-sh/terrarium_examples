#!/bin/sh
# Run GuideLLM for one prompt-token context. Extra arguments go to GuideLLM.
set -eu
ctx="$1"
shift

target=${OPENAI_BASE_URL%/}
case "$target" in
    */v1) target=${target%/v1} ;;
esac
session=$(cat /proc/sys/kernel/random/uuid 2>/dev/null || date +%s%N)
export GUIDELLM_SESSION="$session"

backend_args=$(python3 - <<'PY'
import json
import os

headers = {
    "User-Agent": "guidellm/0.3.1",
    "x-opencode-session": os.environ["GUIDELLM_SESSION"],
}
key = os.environ.get("OPENAI_API_KEY", "")
if key:
    headers["Authorization"] = f"Bearer {key}"
print(json.dumps({"headers": headers}))
PY
)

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

echo "GuideLLM: prompt_tokens=$ctx streams=$streams requests=$GUIDELLM_REQUESTS output_tokens=$GUIDELLM_OUTPUT_TOKENS warmup=${GUIDELLM_WARMUP:-0.1}"
exec env PYTHONPATH=/opt/bench HF_HOME=/opt/hf HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1 HF_DATASETS_OFFLINE=1 GUIDELLM__PREFERRED_ROUTE=chat_completions GUIDELLM__LOGGING__CONSOLE_LOG_LEVEL=CRITICAL \
guidellm benchmark run \
    --target "$target" \
    --model "$OPENAI_MODEL" \
    --backend-args "$backend_args" \
    --processor "${GUIDELLM_PROCESSOR:-/opt/hf/gpt2}" \
    --data "prompt_tokens=$ctx,output_tokens=$GUIDELLM_OUTPUT_TOKENS,samples=$GUIDELLM_REQUESTS" \
    --rate-type concurrent \
    --rate "$streams" \
    --max-requests "$GUIDELLM_REQUESTS" \
    --warmup-percent "${GUIDELLM_WARMUP:-0.1}" \
    --output-path "/results/ctx-$ctx.json" \
    "$@"
