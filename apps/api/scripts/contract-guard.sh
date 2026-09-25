#!/usr/bin/env bash
# BE-13.3: what a pull request may do to the contract iOS builds against.
#   contract-guard.sh <base openapi.yaml> <new openapi.yaml>
#
# 1. No breaking change on /v1 (oasdiff: removed paths, removed or retyped
#    fields, a new required parameter, ...) - that goes to a new /v2 endpoint.
# 2. A changed contract carries a higher info.version (semver).
set -euo pipefail
BASE="${1:?base openapi.yaml}"
HEAD="${2:?new openapi.yaml}"
# Pinned by digest: the tagged releases do not read OpenAPI 3.1 yet.
OASDIFF_IMAGE="${OASDIFF_IMAGE:-tufin/oasdiff@sha256:0286f138545a39010525df6c1bea67ffafacb384ef800effffa63bbd04718ce5}"

version() { sed -n 's/^  version: *//p' "$1" | head -1; }
without_version() { sed '/^  version: /d' "$1"; }

base_version=$(version "$BASE")
head_version=$(version "$HEAD")

dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
cp "$BASE" "$dir/base.yaml"
cp "$HEAD" "$dir/head.yaml"
if ! docker run --rm -v "$dir:/w:ro" "$OASDIFF_IMAGE" breaking /w/base.yaml /w/head.yaml --fail-on ERR; then
  echo "Breaking change to the /v1 contract. Keep /v1 as it is and add the new shape under /v2."
  exit 1
fi

if cmp -s <(without_version "$BASE") <(without_version "$HEAD"); then
  echo "Contract unchanged ($head_version)."
  exit 0
fi
highest=$(printf '%s\n%s\n' "$base_version" "$head_version" | sort -V | tail -1)
if [ "$head_version" = "$base_version" ] || [ "$highest" != "$head_version" ]; then
  echo "The contract changed but its version did not go up ($base_version -> $head_version)."
  echo "Bump CONTRACT_VERSION in apps/api/src/contract/contract-version.ts (minor: added, patch: wording) and run pnpm contract."
  exit 1
fi
echo "Contract $base_version -> $head_version: compatible."
