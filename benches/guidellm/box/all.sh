#!/bin/sh
set -eu
here=$(dirname "$0")
pause=${GUIDELLM_PAUSE:-60}
rm -f /results/ctx-32768.json /results/ctx-65536.json
echo "==> 32k"
sh "$here/run.sh" 32768 "$@"
sleep "$pause"
echo "==> 64k"
sh "$here/run.sh" 65536 "$@"
echo "==> summary"
python3 "$here/summary.py" /results/ctx-32768.json /results/ctx-65536.json
