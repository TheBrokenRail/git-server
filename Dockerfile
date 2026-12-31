# Constants
ARG BASE="alpine:3.25"
ARG REPO="https://github.com/TheBrokenRail/git-server"
ARG CGIT_VERSION="156e859aad4c98a169ce4c49e839cae41a28f432"
ARG CGIT_PREFIX="/cgit"
ARG LUA_VERSION="lua5.3"

# First Phase
FROM ${BASE} AS builder

# Install Dependencies
ARG LUA_VERSION
RUN apk add --no-cache \
    git \
    make \
    gcc musl-dev \
    openssl-dev zlib-dev "${LUA_VERSION}-dev"

# Build cgit
ARG CGIT_VERSION
ARG CGIT_PREFIX
RUN cd /root && \
    git clone https://github.com/zx2c4/cgit.git && \
    cd cgit && \
    git checkout "${CGIT_VERSION}" && \
    git submodule update --init --recursive && \
    make install "-j$(nproc)" \
        NO_ICONV=YesPlease \
        NO_GETTEXT=YesPlease \
        NO_TCLTK=YesPlease \
        NO_SVN_TESTS=YesPlease \
        NO_REGEX=NeedsStartEnd \
        "LUA_PKGCONFIG=${LUA_VERSION}" \
        "CGIT_SCRIPT_PATH=${CGIT_PREFIX}" \
        "prefix=${CGIT_PREFIX}"

# Second Phase
FROM ${BASE}

# Link Image To GitHub
ARG REPO
LABEL org.opencontainers.image.source="${REPO}"

# Install Dependencies
ARG LUA_VERSION
RUN apk add --no-cache \
    "${LUA_VERSION}" python3 py3-pygments py3-markdown \
    git git-daemon \
    nodejs \
    tini

# Setup cgit
ARG CGIT_PREFIX
COPY --from=builder "/${CGIT_PREFIX}" "/${CGIT_PREFIX}/"
ENV CGIT_CACHE="/var/cache/cgit"
RUN mkdir -p "${CGIT_CACHE}"
COPY config/cgit.conf /etc/cgitrc

# Setup HTTP Server
COPY build /build/
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "/build/index.js"]