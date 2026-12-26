#!/bin/sh

set -e

# Start
docker run --rm -it \
    --volume "$(dirname "$0")/../root:/data:ro" \
    --publish 1234:1234 \
    ghcr.io/thebrokenrail/git-server:latest
