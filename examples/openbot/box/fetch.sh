#!/bin/sh
# Copy OpenBot out of its published image, without a container engine: the server, the computer and
# the web app (/app), the browser recorder (/recorder), the glibc the two Bun binaries link against,
# which the box's Alpine (musl) lacks, and the hash-pinned list of the Bots' Python packages
# (/tmp/computer-python.txt). Every blob is checked against its digest.
#
# Usage: fetch.sh ghcr.io/OWNER/NAME@sha256:<digest of the multi-platform index>
set -eu

ref=$1
repo=${ref#ghcr.io/}
repo=${repo%@*}
digest=${ref#*@}
case $(uname -m) in
x86_64) arch=amd64 lib=x86_64-linux-gnu loader=/lib64/ld-linux-x86-64.so.2 chrome=chrome-linux64 ;;
aarch64) arch=arm64 lib=aarch64-linux-gnu loader=/lib/ld-linux-aarch64.so.1 chrome=chrome-linux-arm64 ;;
*) echo "fetch.sh: no OpenBot image for $(uname -m)" >&2 && exit 1 ;;
esac

token=$(curl -fsS "https://ghcr.io/token?scope=repository:$repo:pull" | jq -r .token)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

# get KIND DIGEST ACCEPT: download one manifest or blob to $tmp/blob and check it is that digest.
get() {
  curl -fsSL --retry 3 -H "Authorization: Bearer $token" -H "Accept: $3" \
    -o "$tmp/blob" "https://ghcr.io/v2/$repo/$1/$2"
  echo "${2#sha256:}  $tmp/blob" | sha256sum -c -s || { echo "fetch.sh: $2 does not match its digest" >&2 && exit 1; }
}

get manifests "$digest" application/vnd.oci.image.index.v1+json
manifest=$(jq -r --arg a "$arch" '.manifests[] | select(.platform.os == "linux" and .platform.architecture == $a) | .digest' "$tmp/blob")
get manifests "$manifest" application/vnd.oci.image.manifest.v1+json
jq -r '.layers[].digest' "$tmp/blob" > "$tmp/layers"

# Layers in order, so a later one's copy of a file wins, as it does in the image.
want="^(app/|recorder/|tmp/computer-python\.txt$|usr/lib/$lib/(ld-linux[^/]*|libc\.so\.6|libm\.so\.6|libpthread\.so\.0|libdl\.so\.2)$)"
while read -r layer; do
  get blobs "$layer" '*/*'
  tar -tzf "$tmp/blob" | grep -E "$want" | grep -v '^app/windows-kit' > "$tmp/files" || continue
  # A whiteout deletes a file from an earlier layer; nothing here handles that, so stop rather than guess.
  if grep -q '/\.wh\.' "$tmp/files"; then echo "fetch.sh: $layer deletes files; update fetch.sh" >&2 && exit 1; fi
  tar -xzf "$tmp/blob" -C / --no-recursion -T "$tmp/files"
done < "$tmp/layers"

# glibc beside musl: the binaries ask for this loader, which finds the libraries in /usr/lib/$lib.
mkdir -p "$(dirname "$loader")"
ln -sf "/usr/lib/$lib/$(basename "$loader")" "$loader"

# The computer launches Playwright's Chromium and ffmpeg by revision; hand it Alpine's builds.
browsers=/app/agent-computer/node_modules/playwright-core/browsers.json
rev() { jq -r --arg n "$1" '.browsers[] | select(.name == $n) | .revision' "$browsers"; }
mkdir -p "/ms-playwright/chromium-$(rev chromium)/$chrome" "/ms-playwright/ffmpeg-$(rev ffmpeg)"
ln -sf /usr/lib/chromium/chromium "/ms-playwright/chromium-$(rev chromium)/$chrome/chrome"
ln -sf /usr/bin/ffmpeg "/ms-playwright/ffmpeg-$(rev ffmpeg)/ffmpeg-linux"

# Fail here rather than at the first start if the binaries can't load: BUN_BE_BUN runs the Bun inside.
BUN_BE_BUN=1 /app/bin/openbot --version
