FROM node:20-alpine
ENV NODE_ENV=production
WORKDIR /srv/nexora
COPY services/build-orchestrator/src ./src
USER node
EXPOSE 8080
CMD ["node", "src/server.mjs"]
