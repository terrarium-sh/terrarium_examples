#!/bin/sh
set -eu
here=$(dirname "$0")
sh "$here/run.sh" 32768 "$@"
python3 "$here/summary.py" /results/ctx-32768.json
