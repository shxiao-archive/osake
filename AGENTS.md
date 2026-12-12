# Osake Workspace Rules

## Release & Deploy Workflow

Every completed code or data change in this repository must be verified, pushed to `origin/main`, and deployed to `aliyun`:

1. **Verify locally**: run `pnpm test` and `pnpm exec tsc --noEmit` (plus `pnpm build` for route/UI changes).
2. **Push to GitHub**: commit all intended changes and push to `origin/main`.
3. **Sync R2 images (when cocktail images change)**: run `pnpm images:sync-r2` if `public/images/cocktails/` has new or updated assets.
4. **Deploy to `aliyun` (`/opt/osake`)**:
   - `/opt/osake` is not a git checkout; upload a `git archive` tarball of `HEAD` (excluding `public/images/cocktails` when unmodified since `NEXT_PUBLIC_IMAGE_BASE_URL` serves from R2) and extract into `/opt/osake`, preserving the server's `.env` and `docker-compose.override.yml`.
   - If `db/seed.sql` changed, apply it idempotently: `docker compose exec -T postgres psql -U osake -d osake < db/seed.sql`.
   - Rebuild and restart containers: `docker compose up -d --build`.
5. **Verify production**: confirm `http://127.0.0.1:3000/api/health` and `https://osake.shxiao.xyz/api/health` return HTTP `200` with `"dataSource":"postgres"`, and `osake-app` / `osake-postgres` are `healthy`.
