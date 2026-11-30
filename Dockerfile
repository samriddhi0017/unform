# syntax=docker/dockerfile:1
# Unform: keyless local/evaluation image. Production runs on Vercel; see docs/docker.md.
# No build args or secrets are needed. Provider keys are read at request time from
# the container environment and never enter an image layer.

ARG NODE_IMAGE=node:24.22.3-alpine3.24

# 1. Install dependencies (root app + npm workspaces) strictly from the lockfile.
FROM ${NODE_IMAGE} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/unform-core/package.json packages/unform-core/
COPY packages/unform-react/package.json packages/unform-react/
RUN npm ci --no-audit --no-fund

# 2. Build the Next.js standalone server. Needs network for next/font/google.
FROM ${NODE_IMAGE} AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 \
    UNFORM_STANDALONE=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# public/ may be empty and therefore absent from a git checkout.
RUN mkdir -p public && npm run build

# 3. Minimal runtime: standalone server + static assets, non-root.
FROM ${NODE_IMAGE} AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000 \
    UNFORM_DATA_DIR=/app/data
# App files stay root-owned (read-only for the runtime user); only the data
# volume and Next's cache directory are writable by `node` (uid 1000).
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
RUN mkdir -p /app/data /app/.next/cache \
 && chown node:node /app/data /app/.next/cache
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --start-interval=2s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "server.js"]
