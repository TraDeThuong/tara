# Stage 6 — Production Containerization, CI/CD & Cloud Deployment (`Done` — Closed 2026-12-13)

**Goal:** Package and deploy TARA v1 safely to a live production environment over HTTPS with automated CI checks and verified PostgreSQL backups, launching initially with `LLM_PROVIDER=gemini` (`DEC-059`).

**Relevant Prior Decisions:** `DEC-010` / `DEC-018` (Cloudflare R2 Presigned URLs & Custom Domain), `DEC-020` / `DEC-044` (HttpOnly cookie auth & password rotation), `DEC-034` (Disable `/api-docs` in production), `DEC-040` (Same-Origin Nginx Reverse Proxy, `TRUST_PROXY=1`, `NUXT_API_BASE=http://api:4000`), `DEC-046` (Gmail SMTP), `DEC-058` (Redis 7 + BullMQ durable queues & `MemoryCache<T>`), `DEC-059` (Launch V1 on Gemini; defer paid OpenAI benchmark post-launch).

---

- [X] **6.0 Production Infrastructure & Deployment Decisions (Confirm with Owner — `DEC-060`)**

  - [X] Confirm hosting target: **Azure for Students `Standard_B2ats_v2`** (2 vCPU, 1 GB RAM, `East Asia`, Ubuntu 24.04 LTS x64, `64 GiB Premium_LRS P6`), pulling CI-built GHCR images + 2 GB SSD swap + tuned memory limits
  - [X] Confirm domain name & TLS/SSL strategy: free **`*.duckdns.org`** subdomain + **Let's Encrypt / Certbot** on Same-Origin Nginx (swappable to custom domain later)
  - [X] Confirm production secrets & external services setup:
    - [X] Dedicated production R2 bucket **`tara-media-prod`** + CORS for production origin (`r2.dev` public URL initially)
    - [X] Production `OWNER` seed + admin password rotation plan (`/admin/account`)
    - [X] Live Gmail SMTP (`CONTACT_NOTIFY_EMAIL`) and Gemini API key (`LLM_PROVIDER=gemini`, `DEC-059`)
  - [X] Confirm CI/CD provider & deployment trigger: **GitHub Actions** CI on PR/`main` + **GHCR** image publish + manual (`workflow_dispatch`) / tag (`v*`) SSH deploy to Azure VM
  - [X] Confirm PostgreSQL backup storage target, schedule, and retention policy: daily compressed `pg_dump` uploaded off-site to dedicated **`tara-db-backups`** R2 bucket
  - [X] Record confirmed Stage 6 decisions in `docs/decisions.md` (`DEC-060`)

- [X] **6.1 Production Dockerfiles & Build Optimization**

  - [X] Add `.dockerignore` (exclude `node_modules`, `.git`, `.env*`, `*.pem`/`*.key`, `_ai`, `_learning`, `_daily`, `docs`, `e2e`, `infra`, `apps/api/eval-results`, `playwright-report`, `test-results`)
  - [X] Create multi-stage production `Dockerfile` for `apps/api` (build `@tara/contracts` + Prisma Client generation + `apps/api` `dist/`, `pnpm deploy --prod --legacy`, `tsx` for one-off seed, non-root `node` user, `HEALTHCHECK` on `/health`)
  - [X] Create multi-stage production `Dockerfile` for `apps/web` (build `@tara/contracts` + Nuxt 4 `.output/`, minimal Nitro runtime stage, non-root `node` user, `NUXT_API_BASE` runtime env, `HEALTHCHECK` on `/admin/login`)
  - [X] Update `apps/web/Dockerfile` & `docker-compose.prod.yml` `HEALTHCHECK` to lightweight zero-DB `/healthz` (`apps/web/server/routes/healthz.get.ts`) and verify `v1.0.2`/`v1.0.3` container rollout cleanly with `/health` + `/healthz` passing

- [X] **6.2 Production Compose Stack & Same-Origin Nginx Reverse Proxy (`DEC-040`)**

  - [X] Create `docker-compose.prod.yml` orchestrating `postgres` (`postgres:16-alpine` tuned `shared_buffers=128MB`, `256m` limit), `redis` (`redis:7-alpine` `--appendonly yes --maxmemory 64mb --maxmemory-policy noeviction --requirepass`, `96m` limit), `api` (`320m`), `web` (`280m`), `nginx` (`64m`), and on-demand `certbot` profile on an isolated internal Docker network (only Nginx exposes `80`/`443` publicly)
  - [X] Configure Same-Origin Nginx reverse proxy (`infra/nginx/templates/tara-{http,https}.conf.template` + `infra/nginx/entrypoint.sh` auto-switching HTTP bootstrap → HTTPS once Certbot certs exist):
    - [X] Route `/api/*` → `api:4000` (with SSE `proxy_buffering off` + `600s` read timeout for `/api/v1/admin/career-ai/jds/*/analyze` and `/api/v1/admin/insights/events`, `client_max_body_size 8m` matching `5MB` PDF / `2MB` bulk import)
    - [X] Route `/` → `web:3000` and `/health` → `api:4000/health`
    - [X] Security headers (`HSTS`, `nosniff`, `Referrer-Policy`), gzip compression, and `X-Forwarded-For` / `X-Forwarded-Proto` forwarding (`TRUST_PROXY=1`)
  - [X] Prepare `.env.prod.example` matching `env.ts` & `nuxt.config.ts` (`NUXT_API_BASE=http://api:4000`, `NUXT_PUBLIC_API_BASE=""`)
  - [X] Verify full production Compose stack on Azure VPS (`postgres`, `redis`, `api`, `web`, `nginx` all healthy) including `prisma migrate deploy` (12 migrations) & `tsx prisma/seed.ts`

- [X] **6.3 Cloud Provisioning, Domain, HTTPS/SSL & R2 Production Cutover**

  - [X] Provision Azure for Students `Standard_B2ats_v2` (`East Asia`, Ubuntu 24.04 LTS, `20.255.50.203`, 2 GB SSD swap, `vm.overcommit_memory = 1` for Redis AOF, UFW `22`/`80`/`443`, Docker Engine + Compose plugin)
  - [X] Point `thanhtra-tara.duckdns.org` → `20.255.50.203` and issue Let's Encrypt TLS certificates via Certbot (`https://thanhtra-tara.duckdns.org`, HTTP `301` → HTTPS, `HSTS`, `nosniff`, `/api-docs` `404`, `/api/v1/*` vs `/api/_nuxt_icon/*` routing verified)
  - [X] Configure production R2 buckets (`tara-media-prod` with CORS + `r2.dev`; private `taradb-backups` with 30-day lifecycle rule) and `/opt/tara/.env.prod` (`chmod 600`)
  - [ ] Owner rotates initial `OWNER` password via `https://thanhtra-tara.duckdns.org/admin/account` (owner already navigated there; rotate R2 token pasted in session chat if not yet rolled)

- [X] **6.4 CI/CD Pipeline**

  - [X] Add `.github/workflows/ci.yml` on PRs and `main` (`pnpm typecheck`, `pnpm test`, PostgreSQL + Redis service containers for `pnpm --filter api test:db`, `pnpm build`, and `pnpm test:e2e`)
  - [X] Add `.github/workflows/deploy.yml` + `infra/scripts/deploy-prod.sh` (disk-executed deploy script avoiding SSH heredoc stdin truncation; manual `workflow_dispatch` + `v*` tags: build & push `tara-api` and `tara-web` to GHCR, sync Compose/Nginx/scripts, run `prisma migrate deploy`, recreate containers + Nginx, and verify `/health` + `/healthz`)
  - [X] Configure GitHub repository Secrets (`VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY`) and verify green `CI` + `Build & Deploy Production` (`v1.0.2` / `v1.0.3`) runs

- [X] **6.5 PostgreSQL Automated Backup & Verified Restore**

  - [X] Add `infra/scripts/backup-postgres.sh` (`pg_dump | gzip -9`, safe `.env` parser, local retention pruning, off-site upload to `taradb-backups` R2 bucket) and `infra/scripts/restore-postgres.sh` (scratch DB drill or live restore + row-count check)
  - [X] Install daily backup cron + weekly Certbot renewal cron on VPS and execute a full **restore drill** against a scratch database (`tara_restore_test`: `User = 1`, dropped cleanly afterwards)

- [X] **6.6 Production Launch Verification Gate & Learning Notes**

  - [X] End-to-end production smoke verification over live HTTPS domain (`https://thanhtra-tara.duckdns.org`):
    - [X] Public Portfolio (`/`), Public Journal (`/journal`), `/admin/login`, unauth `/admin` → `/admin/login` redirect (`0` console/page errors, `0` horizontal overflow on Desktop `1440×900` & Mobile `390×844`)
    - [X] Authenticated Playwright walkthrough across all 8 Admin pages (`/admin`, `/admin/skills`, `/admin/projects`, `/admin/journal`, `/admin/inbox`, `/admin/career-ai`, `/admin/insights` ECharts `<canvas>`, `/admin/account`), CSRF `403` bad-origin check, Career AI `/profile-digest` `200`, R2 presign → direct `PUT` → `r2.dev` `HEAD 200` → `DELETE 204` (`0` console/page errors, `/api/_nuxt_icon/*.json` `200`)
    - [X] Confirm `/api-docs` is disabled in production (`404`) and `TRUST_PROXY=1` forwards real client `X-Forwarded-For` IP
  - [X] Record Stage 6 learning notes in `_learning/stage-6/01-production-docker-nginx-https-cicd-and-backups.md` (Production Docker, Linux & Nginx, SSL/TLS, CI/CD, PostgreSQL backup/restore)
  - [X] Update `_ai/tasks/stage-6.md`, `_ai/journey.md`, and `_ai/handoff.md` on Stage 6 completion
