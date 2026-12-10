# Build with NODE_BASE_IMAGE set to an official Node 20 image pinned by sha256 digest.
ARG NODE_BASE_IMAGE
FROM ${NODE_BASE_IMAGE}
USER root
RUN mkdir -p /opt/nexora-runner && chown 10001:10001 /opt/nexora-runner
WORKDIR /opt/nexora-runner
ENV HOME=/tmp NPM_CONFIG_CACHE=/npm-cache
USER 10001:10001
