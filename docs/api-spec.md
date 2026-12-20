# TARA — API Specification (V1)

> **Conventions (`DEC-016`, `DEC-017`):**
> - Base prefix: `/api/v1`
> - Public endpoints: `/api/v1/public/*` (read-only `PUBLISHED` data + contact submit; zero draft exposure)
> - Admin & Career AI endpoints: `/api/v1/admin/*` (protected by `requireAuth` `HttpOnly` cookie session + `ownerId = req.auth.userId` scoping)
> - Success envelope: `{ "data": ..., "meta"?: { ... } }`
> - Error envelope: `{ "error": { "code": "...", "message": "...", "details"?: ... } }`

---

## 1. Health & Auth Endpoints

| Method | Endpoint | Auth | Purpose & Contract |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Public | Liveness & DB check (`200 { status: "ok", service: "tara-api", database: "connected" }`, `503` if DB unreachable) |
| `GET` | `/health/queues` | Public | Redis & BullMQ worker check (`200 { status: "ok", redis: "connected", workers: "running" }`, `503` if Redis or a worker is down). Monitoring only; not used by the container healthcheck |
| `GET` | `/api-docs`, `/api-docs.json` | Dev-only (`NODE_ENV !== 'production'`) | Zod-generated OpenAPI `3.0.3` JSON & Swagger UI (`DEC-034`; disabled in production) |
| `POST` | `/api/v1/admin/auth/login` | Public (Rate-limited) | Body `{ email, password }`. Verifies `scrypt` hash, creates `Session`, sets `HttpOnly` cookie, returns `{ data: { user } }`. Errors: `401 INVALID_CREDENTIALS`, `429 RATE_LIMITED`. |
| `POST` | `/api/v1/admin/auth/logout` | `requireAuth` | Deletes active `Session` row, clears cookie, returns `204`. |
| `GET` | `/api/v1/admin/auth/me` | `requireAuth` | Returns `{ data: { user } }`. Error: `401 UNAUTHORIZED`. |
| `POST` | `/api/v1/admin/auth/change-password` | `requireAuth` + `csrfOriginCheck` (Rate-limited 5/15m) | Body `{ currentPassword, newPassword }` (`12–256` chars, must differ). Re-verifies current password, updates `scrypt` hash, deletes **all** user `Session` rows and issues a new one in one transaction, sets rotated `HttpOnly` cookie, returns `{ data: { user } }` (`DEC-044`). Errors: `400 VALIDATION_ERROR`, `400 INVALID_CURRENT_PASSWORD`, `401 UNAUTHORIZED`, `403 CSRF_ORIGIN_MISMATCH`, `429 RATE_LIMITED`. |

---

## 2. Public Portfolio & Contact Endpoints (`/api/v1/public/*`)

*In single-owner V1, public endpoints resolve the default `OWNER` record (`ownerId` scoped internally for future `/u/:slug` SaaS routing). Only `PUBLISHED` records are returned.*

| Method | Endpoint | Request / Validation | Response | Error Cases |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/public/portfolio` | None | `{ data: { profile, skills[], experiences[], projects[], education[], certifications[] } }` (all `PUBLISHED`, ordered by `sortOrder`; served via `MemoryCache` with instant invalidation on Admin writes per `DEC-041`) | `404 PROFILE_NOT_FOUND` |
| `GET` | `/api/v1/public/projects/:slug` | `params.slug` (Zod string) | `{ data: { project (incl. gallery & optional videoUrl/videoThumbnail) } }` | `404 PROJECT_NOT_FOUND` (if missing or `DRAFT`) |
| `GET` | `/api/v1/public/journal` | None | `{ data: { journalProfile (when isPublished), posts[] (PUBLISHED JournalPostSummaryDto, omitting content) } }` (served via `MemoryCache` with instant invalidation on Admin Journal writes per `DEC-047`) | — |
| `GET` | `/api/v1/public/journal/posts/:slug` | `params.slug` (Zod string) | `{ data: { post (JournalPostDetailDto incl. coverImage & content) } }` | `404 JOURNAL_POST_NOT_FOUND` (if missing or `DRAFT`) |
| `POST` | `/api/v1/public/contact` | Body `{ senderName, senderEmail, subject, message }` (Zod length/email limits + rate limit) | `201 { data: { id, createdAt } }` | `400 VALIDATION_ERROR`, `429 RATE_LIMITED` |

---

## 3. Admin Portfolio, Media & Contact Inbox (`/api/v1/admin/*`)

*All routes require `requireAuth` and enforce `WHERE ownerId = req.auth.userId`.*

### 3.1 Profile & Portfolio CRUD
- `GET / PUT /api/v1/admin/profile` — Get or update `Profile` (including `avatarId` transitioning `MediaAsset` `PENDING` → `ATTACHED`).
- `GET / POST /api/v1/admin/skills` & `PATCH / DELETE /api/v1/admin/skills/:id` — Manage skills (`proficiency`, `status`, `sortOrder`, `featured`). Setting `featured: true` beyond 5 featured skills (create, update or bulk) → `409 FEATURED_LIMIT_REACHED` (`DEC-050`).
- `GET / POST /api/v1/admin/experiences` & `PATCH / DELETE /api/v1/admin/experiences/:id` — Manage `WorkExperience` (`status`, `sortOrder`).
- `GET / POST /api/v1/admin/projects` & `GET / PATCH / DELETE /api/v1/admin/projects/:id` — Manage `Project`, `thumbnailId`, `videoUrl` (YouTube/Vimeo whitelist), `videoThumbnailId`, `gallery` (`ProjectMedia` array), and `context` / `organization` / `teamSize` / `contributions` / `startDate` (required on create) / `endDate` / `isCurrent` / `demoAccessNote` (`DEC-051`).
- `GET / POST /api/v1/admin/education` & `PATCH / DELETE /api/v1/admin/education/:id` — Manage `Education` (including optional `logoId` referencing an `EDUCATION_LOGO` `MediaAsset`, transitioning `PENDING` → `ATTACHED`).
- `GET / POST /api/v1/admin/certifications` & `PATCH / DELETE /api/v1/admin/certifications/:id` — Manage `Certification` (including optional `imageId` referencing a `CERTIFICATION_IMAGE` `MediaAsset`, transitioning `PENDING` → `ATTACHED`).
- `POST /api/v1/admin/{skills|experiences|projects|education|certifications}/bulk` (`DEC-049`) — Structured import: body `{ items: [...] }` (1–50 strict `*ImportItem` objects, no media fields, in-batch duplicate skill `name` / project `slug` rejected). All-or-nothing transaction, one `CREATED` revision per item, `201` with the created DTOs in request order. Errors: `400 VALIDATION_ERROR` / `409 CONFLICT` with `details[].path` like `items.3.name`; `413 PAYLOAD_TOO_LARGE` above `2mb`.
- `GET /api/v1/admin/portfolio/revisions` (`?entityType&entityId&page&limit`) — Read-only append-only `PortfolioRevision` history (`beforeJson`/`afterJson`, `action`, `summary`, `createdAt`) recorded automatically on Admin CMS writes (`DEC-030`).
- Common Error Cases: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 NOT_FOUND` (when ID missing or belongs to another `ownerId`), `409 CONFLICT` (duplicate skill name or project slug).

### 3.2 Media Upload (`Cloudflare R2`)
| Method | Endpoint | Request | Response | Error Cases |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/admin/media/presign` | `{ filename, mimeType, sizeBytes, purpose }` (MIME whitelist `jpeg/png/webp`, max `5MB`) | `201 { data: { assetId, uploadUrl, publicUrl, expiresIn } }` | `400 VALIDATION_ERROR`, `415 UNSUPPORTED_MEDIA_TYPE` |
| `DELETE` | `/api/v1/admin/media/:id` | `params.id` (UUID) | `204` (deletes DB refs + R2 object) | `404 NOT_FOUND`, `409 ASSET_IN_USE` |

### 3.3 Contact Inbox
- `GET /api/v1/admin/contact-messages` (`?isRead=true|false&page&limit`) → `{ data: messages[], meta: { total, unreadCount } }`
- `GET /api/v1/admin/contact-messages/:id` → `{ data: message }`
- `PATCH /api/v1/admin/contact-messages/:id/read` (`{ isRead: boolean }`) → `{ data: message }`
- `DELETE /api/v1/admin/contact-messages/:id` → `204`

### 3.4 Personal Journal & Blog (`DEC-047`)
- `GET / PUT /api/v1/admin/journal/profile` — Get or update singleton `JournalProfile` (`headline`, `subheadline`, `storyMarkdown`, `valuesJson`, `futureMarkdown`, `horizonsJson`, `isPublished`); records `PortfolioRevision` (`JOURNAL_PROFILE`) and invalidates Journal `MemoryCache`.
- `GET / POST /api/v1/admin/journal/posts` — List all owner `JournalPost` records (incl. `DRAFT`) or create a new post (auto-computes `readingTimeMinutes`, sets `publishedAt` on publish, attaches optional `coverImageId` `JOURNAL_COVER` `MediaAsset` via 3-phase R2 flow, records `PortfolioRevision` `JOURNAL_POST`, invalidates cache).
- `GET / PATCH / DELETE /api/v1/admin/journal/posts/:id` — Read, update, publish/unpublish, or delete a `JournalPost` (handles R2 cover replacement/cleanup post-commit, records `PortfolioRevision`, invalidates cache).
- Common Error Cases: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 CSRF_ORIGIN_MISMATCH`, `404 NOT_FOUND`, `409 CONFLICT` (duplicate post slug).

---

## 4. AI Career Assistant Endpoints (`/api/v1/admin/career-ai/*`)

*All routes require `requireAuth`, `ownerId` scoping, and AI zone rate limiting.*

### 4.1 JD Ingestion & Management
| Method | Endpoint | Request | Response | Validation / Errors |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/admin/career-ai/jds` | `{ sourceType: 'PASTE', rawText, title?, company?, sourceUrl?, location?, employmentType? }` | `201 { data: jobDescription }` (`processingStatus: 'READY' \| 'NEEDS_REVIEW'`) | `400 VALIDATION_ERROR` (empty or >25k chars) |
| `POST` | `/api/v1/admin/career-ai/jds/upload-pdf` | `multipart/form-data` (`file`: `.pdf` <=5MB, optional metadata) | `201 { data: jobDescription }` (with `extractionMetaJson` & warnings, status `NEEDS_REVIEW` or `READY`) | `400 PDF_NO_TEXT_LAYER`, `413 PAYLOAD_TOO_LARGE`, `415 INVALID_PDF_SIGNATURE`, `422 PDF_EXTRACTION_FAILED` |
| `POST` | `/api/v1/admin/career-ai/jds/fetch-url` | `{ url, title?, company?, location?, employmentType? }` | `201 { data: jobDescription }` (normalized text + `extractionMetaJson`) | `400 INVALID_URL`, `403 SSRF_BLOCKED`, `422 URL_BLOCKED` / `URL_JS_REQUIRED`, `504 URL_TIMEOUT` |
| `GET` | `/api/v1/admin/career-ai/jds` | Query `?page&limit&status` | `{ data: jds[], meta }` | `401 UNAUTHORIZED` |
| `GET` | `/api/v1/admin/career-ai/jds/:id` | `params.id` (UUID) | `{ data: { jd, latestAnalysis?, cvVersionsCount } }` | `404 JD_NOT_FOUND` |
| `PATCH` | `/api/v1/admin/career-ai/jds/:id` | `{ title?, company?, location?, employmentType?, normalizedText?, confirmReady?: boolean }` | `{ data: jd }` (recomputes `contentHash`; invalidates stale `structuredRequirementsJson` if text changed; when `confirmReady: true`, transitions to `READY` and eagerly structures/caches `structuredRequirementsJson` per `DEC-042`) | `400 VALIDATION_ERROR`, `404 JD_NOT_FOUND`, `502 LLM_PROVIDER_ERROR` |
| `POST` | `/api/v1/admin/career-ai/jds/:id/structure` | Optional `{ forceRestructure?: boolean }` | `{ data: jd }` (explicitly populates/refreshes cached `structuredRequirementsJson` + structuring token/cost telemetry) | `404 JD_NOT_FOUND`, `422 LLM_SCHEMA_INVALID`, `502 LLM_PROVIDER_ERROR` |
| `DELETE` | `/api/v1/admin/career-ai/jds/:id` | `params.id` (UUID) | `204` (cascades analyses & CV versions) | `404 JD_NOT_FOUND` |

### 4.2 Compatibility Analysis
| Method | Endpoint | Request | Response | Validation / Errors |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/career-ai/profile-digest` | — | `{ data: { status, currentSnapshotHash, currentRawTokensEstimate, compactFallbackTokensEstimate, digest } }` (`DEC-053`) | `401 UNAUTHORIZED` |
| `POST` | `/api/v1/admin/career-ai/profile-digest/refresh` | Optional `{ force?: boolean }` | `{ data: profileDigestStatus }` (rebuilds pre-compiled compact profile digest via fast-tier LLM) | `400 PROFILE_SNAPSHOT_EMPTY`, `422 LLM_SCHEMA_INVALID`, `429 RATE_LIMITED` / `LLM_RATE_LIMITED`, `503 LLM_OVERLOADED`, `504 LLM_TIMEOUT` |
| `POST` | `/api/v1/admin/career-ai/jds/:id/analyze` | Header `Idempotency-Key?`, optional `Accept: text/event-stream` (SSE progress events), body `{ forceReanalyze?: boolean }` | `201 { data: analysis }` (`200` on cache/idempotency reuse, or SSE progress stream ending with `done` payload; includes `overallScore`, `categoryScoresJson`, full derived 18-section `reportJson`, `profileSnapshotJson`, token/latency/`estimatedCostUsd` meta) | `400 JD_NOT_READY`, `404 JD_NOT_FOUND`, `409 IDEMPOTENCY_KEY_CONFLICT`, `422 LLM_SCHEMA_INVALID`, `429 RATE_LIMITED` / `LLM_RATE_LIMITED`, `502 LLM_PROVIDER_ERROR`, `503 LLM_OVERLOADED`, `504 LLM_TIMEOUT` |
| `GET` | `/api/v1/admin/career-ai/jds/:id/analyses` | `params.id` (UUID) | `{ data: analysesSummary[] }` (sorted newest first) | `404 JD_NOT_FOUND` |
| `GET` | `/api/v1/admin/career-ai/analyses/:analysisId` | `params.analysisId` (UUID) | `{ data: analysis }` (full 18-section report + immutable snapshot) | `404 ANALYSIS_NOT_FOUND` |

### 4.3 Tailored CV Versions & Export
| Method | Endpoint | Request | Response | Validation / Errors |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/admin/career-ai/jds/:id/cvs/generate` | Header `Idempotency-Key?` + `{ compatibilityAnalysisId?, templateId?: 'classic-ats'\|'modern-clean', title? }` | `201 { data: cvVersion }` (new monotonic `versionNumber`, grounded `contentJson`; `200` when replaying the same `Idempotency-Key`) | `400 JD_NOT_READY`/`PROFILE_REQUIRED`, `404 JD_NOT_FOUND`/`ANALYSIS_NOT_FOUND`, `409 IDEMPOTENCY_KEY_CONFLICT`/`CV_VERSION_CONFLICT`, `422 LLM_SCHEMA_INVALID`/`CV_CONTENT_INVALID`, `429 RATE_LIMITED`, `502 LLM_PROVIDER_ERROR` |
| `GET` | `/api/v1/admin/career-ai/jds/:id/cvs` | `params.id` (UUID) | `{ data: cvVersionsSummary[] }` | `404 JD_NOT_FOUND` |
| `GET` | `/api/v1/admin/career-ai/cvs/:versionId` | `params.versionId` (UUID) | `{ data: cvVersion }` (used by editor & live preview) | `404 CV_VERSION_NOT_FOUND` |
| `PATCH` | `/api/v1/admin/career-ai/cvs/:versionId` | `{ title?, templateId?, contentJson? }` (validated against `CvContentSchema`) | `{ data: cvVersion }` (never mutates base Profile; `groundedSourceIds` recomputed) | `400 VALIDATION_ERROR`, `400 CV_SOURCE_ID_INVALID` (references an entity the version was not grounded in), `404 CV_VERSION_NOT_FOUND` |
| `POST` | `/api/v1/admin/career-ai/cvs/:versionId/export-event` | `{ format: 'PRINT_PDF' \| 'MARKDOWN' }` | `{ data: { lastExportedAt, markdown?: string } }` (V1 Print-to-PDF renders in Nuxt `@media print` view; `markdown` returned deterministically for Copy/Download; **DOCX endpoint `/export?format=docx` deferred to v1.1**) | `404 CV_VERSION_NOT_FOUND` |

### 4.4 Portfolio & Journal Insights (`/api/v1/admin/insights/*`, `DEC-054`)
*All routes require `requireAuth` and evaluate strictly `PUBLISHED` Portfolio + Journal data.*

| Method | Endpoint | Request | Response | Validation / Errors |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/insights` | — | `{ data: { syncState, isLlmConfigured, currentSnapshotHash, deterministic, latestReadyAssessment, latestAttempt, history[], evidenceLookup[] } }` (live Tier 1 metrics + latest `READY` AI assessment + score timeline) | `401 UNAUTHORIZED` |
| `GET` | `/api/v1/admin/insights/history` | Query `?limit` (`1–50`, default `20`) | `{ data: historyPoints[] }` (`READY` checkpoints newest-first) | `401 UNAUTHORIZED` |
| `GET` | `/api/v1/admin/insights/assessments/:assessmentId` | `params.assessmentId` (UUID) | `{ data: assessment }` (full deterministic + AI snapshot for a historical checkpoint) | `401 UNAUTHORIZED`, `404 PORTFOLIO_ASSESSMENT_NOT_FOUND` |
| `GET` | `/api/v1/admin/insights/events` | `Accept: text/event-stream` | SSE stream emitting `connected` and `sync` events (`QUEUED` / `RUNNING` / `UP_TO_DATE` / `FAILED`) with `15s` keepalive heartbeats | `401 UNAUTHORIZED` |
| `POST` | `/api/v1/admin/insights/refresh` | Optional `{ force?: boolean }` (`csrfOriginCheck` + `careerAiLimiter`) | `{ data: assessment \| null }` (runs or reuses matching-hash assessment) | `400 PORTFOLIO_PUBLISHED_EMPTY`, `401 UNAUTHORIZED`, `403 CSRF_ORIGIN_MISMATCH`, `429 RATE_LIMITED`, `503 LLM_OVERLOADED` |

*Future v1.1 Career AI Endpoint (Not in V1):* `POST /api/v1/admin/career-ai/growth-review` — analyzes `PortfolioRevision` history over a time window via `LLMProvider` (`DEC-030`).
