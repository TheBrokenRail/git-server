# Git Server

This is a minimal read-only Git web server.

## Features

* Web-based browser (powered by [`cgit`](https://git.zx2c4.com/cgit/)).
* "Smart" Git cloning (powered by [`git-http-backend`](https://git-scm.com/docs/git-http-backend)).
* Powered by [Alpine Linux](https://alpinelinux.org/) Docker container.
* Basic Git LFS support.

## Anti-Features

* This is not "production-ready."
  * It is designed for development and personal use.
  * It is not designed to handle high volumes of traffic.
* This has not been audited for security.
  * It *should* be secure, but that has not been tested.
  * Do not expose this to the internet.

## Git LFS

This assumes the Git LFS objects are compressed with `zstd`.
An existing repository can be compressed using the `run:pack-lfs` script.
All clients must also support `zstd` compression.