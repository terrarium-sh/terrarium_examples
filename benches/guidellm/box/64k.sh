#!/bin/sh
set -eu
here=$(dirname "$0")
sh "$here/run.sh" 65536 "$@"
python3 "$here/summary.py" /results/ctx-65536.json
