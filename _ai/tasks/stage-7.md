# Stage 7 — Observability, Operations & Post-Launch Iteration (`In Progress` — Started 2026-12-19)

**Goal:** Know when production is broken, slow, or producing poor AI output, then fix the problems that real data shows. This stage does **not** train models; RAG, Python, and ML/DL belong to Stage 8.

**Relevant Prior Decisions:** `DEC-040` (same-origin Nginx), `DEC-046` (Gmail SMTP), `DEC-058` (BullMQ queues), `DEC-060` (1 GB RAM VPS, CI/CD, backups), `DEC-064` (scoring engine 3.0), `DEC-065` (hybrid routing, inactive), `DEC-066` (Gemini-only production, second egress IP).

**Rule:** The owner confirmed the recommended options in Step `7.0` (`DEC-067`). Check each service's limits, data region, and retention before creating an account or sending it data.

## Baseline (code audit, 2026-12-19)

| Area | Already in place | Gap |
| :--- | :--- | :--- |
| Logs | `pino` JSON logs, `X-Request-Id`, secret redaction (`shared/logging/logger.ts`) | No log rotation set in `docker-compose.prod.yml`; Nginx does not pass a request ID; logs are readable only over SSH |
| Health | `/health` (API + PostgreSQL), `/healthz` (web), Docker healthchecks | Nothing outside the VM checks them; `/health` does not cover Redis or the BullMQ workers |
| Errors | Central `errorHandler`, `unhandledRejection` / `uncaughtException` logging | No alert; browser and Nuxt SSR errors are not collected |
| Scheduled jobs | Daily backup and weekly Certbot renewal crons | A failed or skipped run is silent |
| LLM usage | Model, tokens, latency, and cost stored with each successful result | Failed calls are not stored; a fallback or repair retry is merged into one total; there is no cross-feature view |
| AI quality | `eval:career-ai` harness and gates (`docs/test-strategy.md` §2–3) | Results stay in local files; gates 3a and 3d still fail on some JDs |

---

- [X] **7.0 Tooling & Privacy Decisions (Confirm with Owner)**

  - [X] **LLM tracing host**
    - Recommended: **Langfuse Cloud**. Its JS SDK is built on OpenTelemetry, so Langfuse and OpenTelemetry are not competing choices.
    - Alternatives: self-hosted Langfuse (needs several services, including ClickHouse, so it cannot share the 1 GB VM); an in-house PostgreSQL table (no third party, but the trace UI must be built).
  - [X] **What traces may contain**
    - Recommended: **metadata only in production** (task, model, prompt version, tokens, latency, cost, fallback, error code, record ID). Full prompts and outputs only for eval runs on the fictional golden profile. To inspect a production result, use the record ID to open it in TARA's own database.
    - Alternatives: redacted content (redaction can miss personal data in a CV or JD); full content (easiest debugging, but real CV and JD text goes to another company).
  - [X] **Uptime and cron monitoring** (service: Better Stack)
    - Recommended: a hosted uptime monitor plus heartbeat checks for cron jobs, with email alerts. It must run outside the VM, otherwise it goes down with the site.
  - [X] **Error monitoring**
    - Recommended: **Sentry** on `apps/api` first, with personal data collection off; add `apps/web` only if memory allows.
    - Alternative: email alerts for `error`/`fatal` logs through the existing SMTP setup (no new service, but no grouping or history).
  - [X] Check current free-tier limits, data region, and retention of each chosen service (published sources disagree on Sentry retention: 7, 14, or 30 days)
  - [X] Owner created the accounts: Better Stack, Sentry project `tara-api` (EU, data scrubbing on), Langfuse project `tara-prod` (EU). No API keys are stored yet
  - [X] Record the confirmed choices in `docs/decisions.md` (`DEC-067`)

- [X] **7.1 Operations Baseline**

  - [X] Add log rotation (`max-size`, `max-file`) to every service in `docker-compose.prod.yml` (3 × 10 MB each)
  - [X] Generate the request ID in Nginx and forward it to `api` and `web`, so one ID follows a request through all logs (`rid=` in the Nginx log, `req.id` in the API log)
  - [X] Report Redis and BullMQ worker status without making a Redis outage restart the API or take the public portfolio offline (`GET /health/queues`; `/health` unchanged)
  - [X] Deploy these changes and verify them in production (`9b5f9fe`, 2026-12-20: CI and deploy green; `/`, `/health`, `/healthz`, `/health/queues` return 200; Nginx request IDs returned). The SSR request ID was found in both the Nginx and API logs for one homepage visit
  - [X] Record baseline RAM, swap, and disk use on the VM before adding any SDK. Measured 2026-12-20, about 5 minutes after the deploy and with almost no traffic, so measure again after a day:
    - Host: 887 MiB RAM, 445 used, 441 available; swap 185 MiB of 2 GiB; disk 13 GB of 61 GB (21%)
    - Containers (used / limit, MiB): api 89/320, web 53/280, postgres 24/256, redis 9/96, nginx 5/64
  - [X] Reboot the VM in an agreed window and confirm that all containers, both public IPs, and the Gemini egress rule recover (`DEC-066` left this untested). Passed 2026-12-20 after a fresh off-site backup: all 5 containers were up within about a minute, SSH worked on both IPs, `tara-egress` was active, container egress was `85.211.246.122`, and `/health/queues` returned 200. No real Gemini call was made in this test

- [X] **7.2 Uptime, Cron & Error Alerts**

  - [X] Monitor `/health`, `/healthz`, and the public home page over HTTPS (3 Better Stack monitors, every 3 minutes)
  - [X] Add a monitor for `/health/queues` (4 monitors, all Up on 2026-12-20). TLS expiry is covered by the certificate heartbeat; the current certificate ends 2027-03-14
  - [X] Add a heartbeat to `infra/scripts/backup-postgres.sh` (only after the off-site upload succeeds) and to the Certbot renewal cron
    - [X] Scripts written and tested with stubs: `heartbeat.sh`, `backup-postgres.sh`, `renew-certificate.sh` (also checks the expiry of the served certificate), `check-disk.sh`
    - [X] Owner created 3 heartbeats, set `HEARTBEAT_*_URL` on the VM, and installed the crontab from `docs/operations.md`; each script ran once by hand on 2026-12-20 and all 3 heartbeats show Up (first unattended cron runs still to be seen)
  - [X] Alert on high disk use (`check-disk.sh`, 80%; 22% used on 2026-12-20)
  - [X] Add error monitoring as confirmed in `7.0`, covering unhandled API errors and jobs that fail after their last retry; apply the same redaction rules as `REDACT_PATHS`
    - [X] Code and tests (`apps/api/src/shared/observability/error-tracking.ts`): no default SDK integrations, allowlisted event fields, scrubbed messages, invalid DSN or Sentry outage never stops the API
    - [X] Owner set `SENTRY_DSN` on the VM; deployed `18b571e`; a test error sent from the API container arrived in Sentry (project `tara`, 0 users recorded). API memory 148 MiB after about 7 hours of uptime (89 MiB right after the `7.1` deploy, so not directly comparable); host available 482 MiB
    - [X] Inspect the detail page of a stored event: only error type, message, code location, release, environment, and source
    - [X] Fix Sentry email alerts: the default rule ran but no email arrived; after the owner edited its recipient, the test notification arrived
  - [X] Trigger each alert once on purpose and confirm the owner receives it (2026-12-20: outage email during the `7.1` deploy, Sentry test notification, and a simulated full disk through `TARA disk`; all heartbeats use the same email channel)
  - [X] Write `docs/operations.md`: what each alert means, the first commands to run, rollback, restore, and the egress IP procedure

- [ ] **7.3 LLM Tracing**

  - [X] Add one tracing wrapper in `llm-provider.factory.ts` (`withTracing`, backed by `shared/observability/llm-tracing.ts`), so all 5 tasks (`JD_STRUCTURING`, `COMPATIBILITY_ANALYSIS`, `TAILORED_CV`, `PROFILE_DIGEST`, `PORTFOLIO_INSIGHTS`) are covered without changing the business modules
  - [X] Record each attempt inside the adapters as a child span: primary call, transient retry, fallback, and schema repair, including failures
  - [X] Count Gemini reasoning tokens: the adapter read only `candidatesTokenCount`; it now adds `thoughtsTokenCount`. Gemini output tokens and costs saved before this change are underestimated if the model reasoned
  - [X] Make tracing optional and fail-safe: no keys means no tracing, and a Langfuse outage must not fail or slow a request
  - [X] Flush pending traces during graceful shutdown (waits at most 2 s)
  - [X] Add tests: content never leaves in metadata-only mode, a tracing failure is ignored, and fallback attempts are recorded (`llm-tracing.test.ts`, 8 tests against fake Gemini and Langfuse servers)
  - [X] No Langfuse SDK: traces are sent as OTLP/JSON with `fetch`, which avoids six packages on the 1 GB VM. Not retried: a trace is lost if Langfuse is down at that moment
  - [X] Keys added, deployed (`cf08528`, 2026-12-20; CI and deploy green), and a real `COMPATIBILITY_ANALYSIS` trace arrived with empty input and output. API memory shortly after the deploy: 96 MiB; host 457 MiB available
  - [ ] Confirm that the other four tasks also appear as they are used. `JD_STRUCTURING` and `PORTFOLIO_INSIGHTS` seen 2026-12-20; `TAILORED_CV` seen 2026-12-21; `PROFILE_DIGEST` not yet
  - [ ] Decide whether traces need a record ID. They do not carry one yet, because business modules do not pass it; for now, match a trace to its TARA record by task, model, and time
  - [X] Build one view per task: call count, error rate, fallback rate, P95 latency, tokens, and cost. `dist/scripts/llm-report.js` reads Langfuse (`docs/operations.md`); deployed in `309ce3c` and run in production
  - [X] Correct the `gemini-3.5-flash-lite` price ($0.30 / $2.50, was $0.10 / $0.40). Costs saved before this change are too low by a factor of about 3 to 6

- [ ] **7.4 AI Quality Iteration**

  - [ ] Decide the Gemini primary model. **Measured 2026-12-20:** `gemini-3.8-flash` failed all 10 attempts in 7 calls (4 overloads, 6 timeouts, 109 s lost) and every call fell back. Recommended to the owner: use `flash-lite` directly; waiting for confirmation. Background: With Gemini-only production (`DEC-066`), `gemini-3.8-flash` gets about 17 s but has needed 19–88 s, so most analyses are expected to wait and then fall back to `flash-lite`. First production trace (2026-12-20): two `503` overloads on `gemini-3.8-flash`, then `flash-lite` answered; 23 s in total, about 11 s of it lost. The owner postponed a 10-call local benchmark, so collect real traces first. Measure the real fallback rate, then choose with the owner: use `flash-lite` directly, or allow a longer timeout
  - [ ] Send eval runs to the tracing tool with their gate scores, so models and prompt versions can be compared. Code and tests done (metadata only, one session per run); not yet tried against the real Langfuse because the keys are only on the VM
  - [ ] Add an owner-reviewed evaluation case based on the real profile, kept out of Git. `eval:career-ai --private` runs the real profile on three real JDs; the owner still has to review the draft expectations. `DEC-066` showed that the fictional profile alone missed a 78 vs 52 scoring gap
  - [X] Owner feedback (2026-12-20): a trainee JD scored 77, "a bit harsh", with generic advice. Causes: "Linux, Docker, or distributed systems" was scored as if all three were required, and the roadmap ignored gaps found by the server. Fixed in scoring engine `3.1.0` and prompt `v1.5.0` (`docs/ai-design.md` §3.2.5)
  - [X] Deploy engine `3.1.0` (`f2b873e`, 2026-12-20; CI and deploy green, health checks 200)
  - [ ] Owner re-analyzes the same JD and reviews the score and advice
  - [ ] Investigate gate 3a (score stability: `jd-02`, `jd-05`, `jd-09`) and gate 3d (`jd-09` related-degree label). Both passed on 2026-12-20 with two runs on `flash-lite` only (`docs/test-strategy.md` §3.3); confirm with three runs on the chosen model. **Three runs (2026-12-20) fail 3a** (`docs/test-strategy.md` §3.4). Engine `3.2.0` (Vietnamese level words, temperature `0`) reduces the spread but does not fix it. Proposed next: evaluate three times in parallel and take the majority status per requirement, at about 3× the analysis cost; owner decides
  - [ ] Owner reviews real Career AI and Insights outputs for accuracy (open since Stage 5). On 2026-12-20 the owner called the AI output acceptable for now; a re-analysis on engine `3.1.0`, a tailored CV, and Insights have not been reported on yet. Later that day the owner reported that tailored CVs are too generic; they filter content in TARA and design the final CV in Canva. Rebuilt around citable facts (`DEC-068`, prompt `v2.0.0`); the owner still has to review a new CV in production

- [ ] **7.5 Verification Gate & Closeout**

  - [ ] `pnpm typecheck`, `pnpm test`, `pnpm --filter api test:db`, `pnpm build`, and `pnpm test:e2e` pass
  - [ ] Compare RAM, swap, and response times with the `7.1` baseline
  - [ ] Inspect stored traces and error events: no secrets, CV text, JD text, or contact messages
  - [ ] Observe production for 7 days; review every alert and fix or document its cause. Proposed window: 2026-12-20 to 2026-12-27
  - [ ] Write Vietnamese learning notes in `_learning/stage-7/` as each topic is completed
  - [ ] Update `_ai/journey.md`, `_ai/handoff.md`, `README.md`, `docs/architecture.md`, and `docs/test-strategy.md`

## Exit Criteria

1. The owner is alerted when the site goes down, a backup is missed, or an unhandled API error occurs; each alert has been tested.
2. Every production LLM call, including failures and fallbacks, is visible with its model, latency, tokens, and cost.
3. The Gemini primary model is chosen from measured data. Gates 3a and 3d either pass or have a limitation accepted by the owner.
4. Production completes the 7-day observation period with no unexplained outage.

## Out of Scope

- Prometheus, Grafana, Loki, or a self-hosted OpenTelemetry Collector: too heavy for a 1 GB VM with one user.
- Model training, embeddings, RAG, and the Python service (Stage 8).
- Recruiter visit tracking (Stage 9).
