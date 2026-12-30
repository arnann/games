FROM node:24-bookworm-slim AS deps
WORKDIR /app
RUN npm install --global pnpm@11.25.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

FROM deps AS build
COPY . .
RUN pnpm build && pnpm prune --prod

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3030
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/games ./games
COPY package.json tsconfig.json ./
COPY server ./server
COPY shared ./shared
USER node
EXPOSE 3030
HEALTHCHECK --interval=20s --timeout=4s --start-period=5s CMD ["node", "-e", "fetch('http://127.0.0.1:3030/healthz').then(r=>process.exit(r.ok?0:1))"]
CMD ["node","--import","tsx","server/start.ts","--public"]
