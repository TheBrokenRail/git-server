#!/bin/sh

set -e
cd "$(dirname "$0")"

# Build
npm run build:docker

# Start
docker run --rm -it \
    --volume "$(pwd)/../root:/data:ro" \
    --publish 1234:1234 \
    ghcr.io/thebrokenrail/git-server:latest
