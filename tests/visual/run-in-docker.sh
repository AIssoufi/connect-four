#!/bin/sh
# Runs the visual test in the Docker image of Playwright, the one of the CI, so that its captures
# match those of the CI: fonts render a little differently on each system. The arguments go to
# Playwright: `pnpm test:visual:docker --update-snapshots` writes the new captures to approve.
# The dependencies for Linux go into Docker volumes of their own, apart from the node_modules of
# the computer.
set -eu

# The image of the CI, whose version is that of @playwright/test: tests/visual/image.test.js
# checks both.
IMAGE='mcr.microsoft.com/playwright:v1.65.2-noble'

cd "$(dirname "$0")/../.."

exec docker run --rm --init --ipc=host \
  --volume "$PWD:/work" \
  --volume connect-four-visual-modules:/work/node_modules \
  --volume connect-four-visual-store:/root/.local/share/pnpm \
  --workdir /work \
  "$IMAGE" \
  sh -c 'npm install --global --silent "$(node -p "require(\"./package.json\").packageManager")" \
    && pnpm install --frozen-lockfile --silent \
    && pnpm exec playwright test "$@"' visual "$@"
