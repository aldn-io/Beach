#!/usr/bin/env bash
# Usage: scripts/smoke-test.sh <image> <commit>
set -euo pipefail

image=${1:?missing image}
commit=${2:?missing commit}
name="beach-smoke-$$"
base="http://127.0.0.1:3000"

cleanup() {
  local status=$?
  if [ "$status" -ne 0 ]; then
    docker logs "$name" 2>&1 | tail -50 || true
  fi
  docker rm -f "$name" >/dev/null 2>&1 || true
}
trap cleanup EXIT

fail() {
  echo "FAIL: $*" >&2
  exit 1
}

docker run -d --name "$name" -p 127.0.0.1:3000:3000 "$image" >/dev/null

for _ in $(seq 1 30); do
  curl -fs "$base/version" >/dev/null && break
  sleep 1
done
version=$(curl -fs "$base/version") || fail "/version does not answer"
echo "/version: $version"
[[ $version == *"\"image\":\"$image\""* ]] || fail "/version does not report image $image"
[[ $version == *"\"commit\":\"$commit\""* ]] || fail "/version does not report commit $commit"

page=$(curl -fs "$base/") || fail "/ does not answer"
[[ $page == *'<canvas id="view"'* ]] || fail "/ is not the beach"
for extension in js css; do
  asset=$(grep -o "/assets/[^\"]*\.$extension" <<<"$page" | head -1 || true)
  [ -n "$asset" ] || fail "/ links no $extension file"
  curl -fs -o /dev/null "$base$asset" || fail "$asset is missing"
done

echo "OK: $image serves the beach"
