FROM alpine:3.25
LABEL org.opencontainers.image.source="https://github.com/TheBrokenRail/git-server"

# Install Dependencies
RUN apk add --no-cache \
    cgit python3 py3-pygments py3-markdown \
    git git-daemon \
    nodejs \
    tini

# Setup cgit
RUN mkdir -p /var/cache/cgit
COPY config/cgit.conf /etc/cgitrc

# Setup HTTP Server
COPY build /build/
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "/build/index.js"]