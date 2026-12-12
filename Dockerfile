# Multi-stage production Dockerfile for Osake (Next.js standalone)
FROM node:22-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

FROM base AS deps
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Baked into client bundles, sitemap, robots and OG URLs at build time.
ARG NEXT_PUBLIC_SITE_URL=http://localhost:3000
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_IMAGE_BASE_URL=
ENV NEXT_PUBLIC_IMAGE_BASE_URL=$NEXT_PUBLIC_IMAGE_BASE_URL
ARG LOW_MEMORY_BUILD=
ENV LOW_MEMORY_BUILD=$LOW_MEMORY_BUILD
ENV NEXT_TELEMETRY_DISABLED=1
RUN if [ "$LOW_MEMORY_BUILD" = "1" ]; then NODE_OPTIONS="--max-old-space-size=512" pnpm build; else pnpm build; fi

# When images are served from Cloudflare R2 / CDN, omit local cocktail photos from the runtime image.
RUN if [ -n "$NEXT_PUBLIC_IMAGE_BASE_URL" ]; then rm -rf /app/public/images/cocktails /app/.next/standalone/public/images/cocktails; fi

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3   CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
