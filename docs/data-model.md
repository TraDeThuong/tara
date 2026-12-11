# TARA — Data Model Specification (V1)

> **Status:** Active Data Model Specification (Implemented in `apps/api/prisma/schema.prisma`, including Stage 2 initial migration, Stage 3.0 audit refinements `DEC-041`–`DEC-042`, `20261206222110_add_certification_image`, `20261208051931_add_education_logo` `DEC-045`, and planned Stage 3.7 `JournalProfile` + `JournalPost` `DEC-047`).

---

## 1. Cross-Cutting Modeling Principles

1. **UUID Primary Keys (`DEC-024`):** All 17 entities use `UUID` primary keys to prevent sequential ID enumeration (IDOR risk) and keep tenant boundaries clean.
2. **Multi-User SaaS Readiness (`ownerId`):** Every user-owned entity includes an `ownerId` foreign key referencing `User`. All Admin and Career AI queries scope strictly by `ownerId = req.auth.userId` at the backend service boundary.
3. **Backend-Enforced Publishing Lifecycle:** Portfolio and Journal content entities (`Skill`, `WorkExperience`, `Project`, `Education`, `Certification`, `JournalPost`) carry `ContentStatus` (`DRAFT` | `PUBLISHED`), and `JournalProfile` carries `isPublished`. Public endpoints strictly enforce `status = PUBLISHED` (and `isPublished = true`).
4. **Hybrid SQL + Typed `JSONB` (`DEC-025`):** Filterable, sortable, relational, and audit/cost fields use typed SQL columns + composite indexes, while nested structured AI payloads (`structuredRequirementsJson`, `profileSnapshotJson`, `reportJson`, `contentJson`) use PostgreSQL `JSONB` strictly validated by Zod at the application layer.
5. **Immutable Audit & Zero Base-Profile Mutation:** `CompatibilityAnalysis` persists an immutable `profileSnapshotJson` taken at analysis time so historical reports and `evidenceMap` citations remain explainable even if `Profile`, `Skill`, `WorkExperience`, or `Project` records are later edited or deleted.
6. **Separation of Portfolio Media vs. Private JD PDFs:** Public portfolio images live in `MediaAsset` (`modules/media`, public R2 URLs). V1 JD PDFs are extracted transiently in memory and never stored in `MediaAsset`; ingestion metadata and extracted/normalized text live directly on `JobDescription` (`modules/career-ai`).

---

## 2. Enums

| Enum | Values | Used By |
| :--- | :--- | :--- |
| `UserRole` | `OWNER`, `USER` | `User.role` (V1 seeds `OWNER`; `USER` reserved for SaaS) |
| `ContentStatus` | `DRAFT`, `PUBLISHED` | `Skill`, `WorkExperience`, `Project`, `Education`, `Certification`, `JournalPost` |
| `SkillProficiency` | `CORE`, `PROFICIENT`, `EXPLORING` | `Skill.proficiency` |
| `MediaPurpose` | `AVATAR`, `PROJECT_THUMBNAIL`, `PROJECT_GALLERY`, `VIDEO_THUMBNAIL`, `CERTIFICATION_IMAGE`, `EDUCATION_LOGO`, `JOURNAL_COVER` | `MediaAsset.purpose` |
| `MediaStatus` | `PENDING`, `ATTACHED` | `MediaAsset.status` |
| `JdSourceType` | `PASTE`, `PDF`, `URL` | `JobDescription.sourceType` |
| `JdProcessingStatus` | `PENDING`, `PROCESSING`, `NEEDS_REVIEW`, `READY`, `FAILED` | `JobDescription.processingStatus` |
| `EmploymentType` | `FULL_TIME`, `PART_TIME`, `CONTRACT`, `FREELANCE`, `INTERNSHIP` | `JobDescription.employmentType` |
| `ProjectContext` | `PERSONAL`, `ACADEMIC`, `WORK`, `FREELANCE` | `Project.context` (`DEC-051`) |
| `AnalysisConfidence` | `HIGH`, `MEDIUM`, `LOW` | `CompatibilityAnalysis.confidenceLevel` |
| `PortfolioEntityType` | `PROFILE`, `SKILL`, `WORK_EXPERIENCE`, `PROJECT`, `EDUCATION`, `CERTIFICATION`, `JOURNAL_PROFILE`, `JOURNAL_POST` | `PortfolioRevision.entityType` |
| `PortfolioRevisionAction` | `CREATED`, `UPDATED`, `PUBLISHED`, `UNPUBLISHED`, `PROFICIENCY_CHANGED`, `DELETED` | `PortfolioRevision.action` |

---

## 3. Entity Specifications (17 Entities)

### 3.1 Identity & Sessions (`auth` module)

#### `User`
| Field | Type & Constraints | Notes |
| :--- | :--- | :--- |
| `id` | `UUID` PK | Root owner identifier |
| `email` | `String` UNIQUE | Login email |
| `passwordHash` | `String` | `scrypt` hash (`salt:derivedKey`) |
| `name` | `String` | Display / account name |
| `role` | `UserRole` (default `OWNER`) | Future SaaS role support |
| `isActive` | `Boolean` (default `true`) | Account activation guard |
| `createdAt`, `updatedAt` | `DateTime` | Audit timestamps |

#### `Session`
| Field | Type & Constraints | Notes |
| :--- | :--- | :--- |
| `id` | `UUID` PK | Session record ID |
| `userId` | `UUID` FK → `User.id` (`onDelete: Cascade`) | Session owner |
| `tokenHash` | `String` UNIQUE | SHA-256 hash of `HttpOnly` cookie token |
| `expiresAt` | `DateTime` | Expiration timestamp |
| `userAgent` | `String?` | Optional session metadata |
| `ipAddress` | `String?` | Optional session metadata |
| `createdAt` | `DateTime` | Creation timestamp |

- **Indexes:** `UNIQUE(tokenHash)`, `(userId, expiresAt)`, `(expiresAt)`.

---

### 3.2 Personal Portfolio & Media (`portfolio`, `media` modules)

#### `Profile`
| Field | Type & Constraints | Notes |
| :--- | :--- | :--- |
| `id` | `UUID` PK | Profile ID |
| `ownerId` | `UUID` UNIQUE FK → `User.id` (`onDelete: Cascade`) | 1:1 with `User` in V1 |
| `fullName` | `String` | Public display name |
| `headline` | `String` | Role/headline |
| `bioShort` | `String` | Hero summary |
| `bioLong` | `Text` | Extended bio (Markdown) |
| `location` | `String?` | City/Country or Remote |
| `openToWork` | `Boolean` (default `true`) | Availability badge |
| `contactEmail` | `String?` | Public display contact email |
| `socialLinks` | `JSONB` | Validated `{ github, linkedin, x, website, ... }` |
| `defaultLocale` | `String` (default `'en'`) | i18n-ready base locale |
| `avatarId` | `UUID?` FK → `MediaAsset.id` (`onDelete: SetNull`) | Avatar image reference |
| `createdAt`, `updatedAt` | `DateTime` | Audit timestamps |

#### `Skill`
| Field | Type & Constraints | Notes |
| :--- | :--- | :--- |
| `id` | `UUID` PK | Skill ID (`sourceId` in AI grounding) |
| `ownerId` | `UUID` FK → `User.id` (`onDelete: Cascade`) | Owner scope |
| `name` | `String` | e.g., `TypeScript`, `PostgreSQL` |
| `category` | `String` | e.g., `Frontend`, `Backend`, `AI/ML`, `DevOps` |
| `proficiency` | `SkillProficiency` | `CORE`, `PROFICIENT`, `EXPLORING` |
| `status` | `ContentStatus` (default `DRAFT`) | Backend-enforced visibility |
| `sortOrder` | `Int` (default `0`) | Display order |
| `featured` | `Boolean` (default `false`) | Core Stack / Signature skill (`DEC-050`); max `SKILL_FEATURED_MAX` = 5 per owner (DRAFT included), enforced by the API |
| `createdAt`, `updatedAt` | `DateTime` | Audit timestamps |

- **Indexes:** `UNIQUE(ownerId, name)`, `(ownerId, status, sortOrder)`.

#### `WorkExperience`
| Field | Type & Constraints | Notes |
| :--- | :--- | :--- |
| `id` | `UUID` PK | Experience ID (`sourceId`) |
| `ownerId` | `UUID` FK → `User.id` (`onDelete: Cascade`) | Owner scope |
| `company` | `String` | Company name |
| `role` | `String` | Job title |
| `location` | `String?` | City / Remote |
| `workMode` | `String?` | e.g., `Remote`, `Hybrid`, `Onsite` |
| `startDate` | `DateTime` | Start date |
| `endDate` | `DateTime?` | Null when `isCurrent = true` |
| `isCurrent` | `Boolean` (default `false`) | Current position flag |
| `summary` | `Text` | Role overview |
| `achievements` | `String[]` | Bullet achievements |
| `techStack` | `String[]` | Tech tags |
| `status` | `ContentStatus` (default `DRAFT`) | Visibility |
| `sortOrder` | `Int` (default `0`) | Display order |
| `createdAt`, `updatedAt` | `DateTime` | Audit timestamps |

- **Indexes:** `(ownerId, status, sortOrder)`.

#### `Project`
| Field | Type & Constraints | Notes |
| :--- | :--- | :--- |
| `id` | `UUID` PK | Project ID (`sourceId`) |
| `ownerId` | `UUID` FK → `User.id` (`onDelete: Cascade`) | Owner scope |
| `title` | `String` | Project name |
| `slug` | `String` | URL slug for detail page |
| `summary` | `String` | Card summary |
| `description` | `Text` | Full Markdown write-up |
| `role` | `String?` | Owner's role (main role in the team for team projects) |
| `context` | `ProjectContext` (default `PERSONAL`) | Personal / academic / company / freelance (`DEC-051`) |
| `organization` | `String?` | School & course, company or client |
| `teamSize` | `Int?` | Team size; `1` or `null` = solo |
| `contributions` | `String[]` | What the owner personally did (max 30) |
| `startDate` | `DateTime?` | Required by the API on create; nullable for legacy rows |
| `endDate` | `DateTime?` | `null` while `isCurrent` |
| `isCurrent` | `Boolean` (default `false`) | Project still in progress |
| `techStack` | `String[]` | Tech tags |
| `repoUrl` | `String?` | Source repository link |
| `liveUrl` | `String?` | Live demo link |
| `demoAccessNote` | `Text?` | Public free-text demo access (demo accounts only, max 2000) |
| `videoUrl` | `String?` | Optional YouTube/Vimeo embed URL |
| `thumbnailId` | `UUID?` FK → `MediaAsset.id` (`onDelete: SetNull`) | Card cover image |
| `videoThumbnailId` | `UUID?` FK → `MediaAsset.id` (`onDelete: SetNull`) | Optional custom video thumbnail |
| `featured` | `Boolean` (default `false`) | Featured highlight flag |
| `status` | `ContentStatus` (default `DRAFT`) | Visibility |
| `sortOrder` | `Int` (default `0`) | Display order |
| `createdAt`, `updatedAt` | `DateTime` | Audit timestamps |

- **Indexes:** `UNIQUE(ownerId, slug)`, `(ownerId, status, featured, sortOrder)`.

#### `ProjectMedia`
| Field | Type & Constraints | Notes |
| :--- | :--- | :--- |
| `id` | `UUID` PK | Gallery item ID |
| `projectId` | `UUID` FK → `Project.id` (`onDelete: Cascade`) | Parent project |
| `mediaAssetId` | `UUID` FK → `MediaAsset.id` (`onDelete: Cascade`) | Image asset |
| `caption` | `String?` | Optional image caption |
| `sortOrder` | `Int` (default `0`) | Gallery order |
| `createdAt` | `DateTime` | Timestamp |

- **Indexes:** `UNIQUE(projectId, mediaAssetId)`, `(projectId, sortOrder)`.

#### `Education`
| Field | Type & Constraints | Notes |
| :--- | :--- | :--- |
| `id` | `UUID` PK | Education ID (`sourceId`) |
| `ownerId` | `UUID` FK → `User.id` (`onDelete: Cascade`) | Owner scope |
| `institution` | `String` | School / University |
| `degree` | `String` | Degree / Program |
| `fieldOfStudy` | `String?` | Major / Focus |
| `startDate` | `DateTime` | Start date |
| `endDate` | `DateTime?` | End date |
| `isCurrent` | `Boolean` (default `false`) | Ongoing flag |
| `highlights` | `String[]` | Achievements / coursework |
| `logoId` | `UUID?` FK → `MediaAsset.id` (`onDelete: SetNull`) | Optional institution logo (`EDUCATION_LOGO`) |
| `status` | `ContentStatus` (default `DRAFT`) | Visibility |
| `sortOrder` | `Int` (default `0`) | Display order |
| `createdAt`, `updatedAt` | `DateTime` | Audit timestamps |

- **Indexes:** `(ownerId, status, sortOrder)`.

#### `Certification`
| Field | Type & Constraints | Notes |
| :--- | :--- | :--- |
| `id` | `UUID` PK | Certification ID (`sourceId`) |
| `ownerId` | `UUID` FK → `User.id` (`onDelete: Cascade`) | Owner scope |
| `name` | `String` | Certification title |
| `issuer` | `String` | Issuing organization |
| `issueDate` | `DateTime` | Issue date |
| `expiryDate` | `DateTime?` | Optional expiration |
| `credentialId` | `String?` | Credential ID |
| `credentialUrl` | `String?` | Verification link |
| `imageId` | `UUID?` FK → `MediaAsset.id` (`onDelete: SetNull`) | Optional verification image/screenshot |
| `status` | `ContentStatus` (default `DRAFT`) | Visibility |
| `sortOrder` | `Int` (default `0`) | Display order |
| `createdAt`, `updatedAt` | `DateTime` | Audit timestamps |

- **Indexes:** `(ownerId, status, sortOrder)`.

#### `MediaAsset`
| Field | Type & Constraints | Notes |
| :--- | :--- | :--- |
| `id` | `UUID` PK | Asset ID |
| `ownerId` | `UUID` FK → `User.id` (`onDelete: Cascade`) | Owner scope |
| `storageProvider` | `String` (default `'r2'`) | `StorageProvider` adapter key |
| `storageKey` | `String` UNIQUE | Object key in bucket |
| `publicUrl` | `String` | Resolved via `R2_PUBLIC_BASE_URL` |
| `mimeType` | `String` | Whitelisted image MIME type |
| `sizeBytes` | `Int` | File byte size |
| `purpose` | `MediaPurpose` | Portfolio image upload intent |
| `status` | `MediaStatus` (default `PENDING`) | `PENDING` → `ATTACHED` on entity save |
| `createdAt`, `updatedAt` | `DateTime` | Audit timestamps |

- **Indexes:** `UNIQUE(storageKey)`, `(ownerId, status, createdAt)`.
- **Verification & Deletion Rules (`DEC-041`):**
  1. Before transitioning `PENDING` → `ATTACHED`, backend verifies object existence and `ContentLength <= 5MB` on R2 via `HeadObjectCommand` (outside any DB transaction).
  2. When an entity update replaces or removes an existing `MediaAsset` (`avatarId`, `thumbnailId`, `videoThumbnailId`, `Certification.imageId`, `Education.logoId`, `JournalPost.coverImageId`, or `ProjectMedia` gallery item) or deletes the asset explicitly, backend removes DB rows inside `prisma.$transaction` first and calls `StorageProvider.deleteObject(storageKey)` post-commit so R2 never accumulates hidden orphan binaries.
  3. Stale `PENDING` assets (`>24h`) are purged periodically by `shared/jobs/maintenance.ts`.

#### `PortfolioRevision` *(Append-Only Change Timeline — `DEC-030`)*
| Field | Type & Constraints | Notes |
| :--- | :--- | :--- |
| `id` | `UUID` PK | Revision ID |
| `ownerId` | `UUID` FK → `User.id` (`onDelete: Cascade`) | Owner scope |
| `entityType` | `PortfolioEntityType` | `PROFILE`, `SKILL`, `WORK_EXPERIENCE`, `PROJECT`, `EDUCATION`, `CERTIFICATION`, `JOURNAL_PROFILE`, `JOURNAL_POST` |
| `entityId` | `UUID` | Target entity UUID (kept even after entity deletion for historical continuity) |
| `action` | `PortfolioRevisionAction` | `CREATED`, `UPDATED`, `PUBLISHED`, `UNPUBLISHED`, `PROFICIENCY_CHANGED`, `DELETED` |
| `summary` | `String` | Human/AI-readable summary (e.g., `"Added skill Docker (EXPLORING)"`) |
| `beforeJson` | `JSONB?` | Previous text/metadata snapshot (`null` on `CREATED`) |
| `afterJson` | `JSONB?` | New text/metadata snapshot (`null` on `DELETED`) |
| `createdAt` | `DateTime` | Revision timestamp |

- **Indexes:** `(ownerId, createdAt)`, `(ownerId, entityType, entityId, createdAt)`.
- **Retention Note:** Stores text/metadata diffs only (old R2 image binaries are still deleted on replacement/removal to preserve free storage). Feeds Admin history inspection in V1 and future LLM Learning & Growth Review in v1.1.

---

### 3.3 Contact (`contact` module)

#### `ContactMessage`
| Field | Type & Constraints | Notes |
| :--- | :--- | :--- |
| `id` | `UUID` PK | Message ID |
| `ownerId` | `UUID` FK → `User.id` (`onDelete: Cascade`) | Recipient portfolio owner |
| `senderName` | `String` | Visitor name |
| `senderEmail` | `String` | Visitor email |
| `subject` | `String` | Inquiry subject |
| `message` | `Text` | Message body |
| `isRead` | `Boolean` (default `false`) | Inbox read state |
| `readAt` | `DateTime?` | Timestamp marked read |
| `createdAt` | `DateTime` | Submission timestamp |

- **Indexes:** `(ownerId, isRead, createdAt)`.

---

### 3.4 Personal Journal & Blog (`journal` module — `DEC-047`)

#### `JournalProfile` *(Singleton Personal Story & Future Horizon Showcase)*
| Field | Type & Constraints | Notes |
| :--- | :--- | :--- |
| `id` | `UUID` PK | Journal profile ID |
| `ownerId` | `UUID` UNIQUE FK → `User.id` (`onDelete: Cascade`) | 1:1 with `User` in V1 |
| `headline` | `String` | Showcase hero headline |
| `subheadline` | `String?` | Short subtitle / framing statement |
| `storyMarkdown` | `Text` | Personal story & introduction (Markdown) |
| `valuesJson` | `JSONB` | Zod-validated array of Bento core values / working-style items (`JournalValueItem[]`) |
| `futureMarkdown` | `Text` | Personal future direction prose (Markdown) |
| `horizonsJson` | `JSONB` | Zod-validated array of trajectory nodes for the interactive Horizon HUD (`JournalHorizonNode[]`) |
| `isPublished` | `Boolean` (default `true`) | Public visibility flag for `/journal` showcase |
| `createdAt`, `updatedAt` | `DateTime` | Audit timestamps |

#### `JournalPost` *(Streamlined Blog Articles)*
| Field | Type & Constraints | Notes |
| :--- | :--- | :--- |
| `id` | `UUID` PK | Article ID |
| `ownerId` | `UUID` FK → `User.id` (`onDelete: Cascade`) | Owner scope |
| `title` | `String` | Article title |
| `slug` | `String` | URL slug for `/journal/[slug]` |
| `excerpt` | `String` | Short summary rendered on `/journal` cards |
| `content` | `Text` | Full Markdown body |
| `category` | `String` | e.g., `Career`, `Engineering`, `Learning`, `Life` |
| `coverImageId` | `UUID?` FK → `MediaAsset.id` (`onDelete: SetNull`) | Optional cover image (`JOURNAL_COVER`) |
| `readingTimeMinutes` | `Int` | Server-computed reading time from English word count |
| `featured` | `Boolean` (default `false`) | Featured highlight flag |
| `status` | `ContentStatus` (default `DRAFT`) | Backend-enforced visibility |
| `publishedAt` | `DateTime?` | Timestamp set on first publish |
| `createdAt`, `updatedAt` | `DateTime` | Audit timestamps |

- **Indexes:** `UNIQUE(ownerId, slug)`, `(ownerId, status, featured, publishedAt)`.

---

### 3.5 AI Career Assistant (`career-ai` module — Expanded in Audit)

#### `JobDescription`
| Field | Type & Constraints | Notes |
| :--- | :--- | :--- |
| `id` | `UUID` PK | JD record ID |
| `ownerId` | `UUID` FK → `User.id` (`onDelete: Cascade`) | Owner scope |
| `title` | `String?` | Role title (optional/editable) |
| `company` | `String?` | Company name (optional/editable) |
| `location` | `String?` | Job location / Remote (optional) |
| `employmentType` | `EmploymentType?` | Full-time, Part-time, Contract, etc. |
| `sourceType` | `JdSourceType` | `PASTE`, `PDF`, `URL` |
| `sourceUrl` | `String?` | Original job posting URL (if `URL` or optional ref) |
| `rawExtractedText` | `Text` | Unmodified text captured from paste/PDF/URL |
| `normalizedText` | `Text` | Cleaned & user-reviewed text used for structuring/analysis |
| `contentHash` | `String` | SHA-256 of `normalizedText` (cache/invalidation key for structuring) |
| `processingStatus` | `JdProcessingStatus` (default `NEEDS_REVIEW`) | `PENDING`, `PROCESSING`, `NEEDS_REVIEW`, `READY`, `FAILED` |
| `extractionMetaJson` | `JSONB?` | `{ parserVersion, fileName?, fileSizeBytes?, fileSha256?, pageCount?, fetchedHttpStatus?, qualityWarnings[] }` |
| `extractionErrorCode` | `String?` | Machine code when `FAILED` or partial (`PDF_NO_TEXT_LAYER`, `URL_BLOCKED`, etc.) |
| `extractionErrorMessage` | `String?` | Safe user-facing guidance |
| `structuredRequirementsJson` | `JSONB?` | Cached Zod-validated `StructuredJd` requirements extracted from `normalizedText` |
| `requirementsSchemaVersion` | `String?` | Schema version of `structuredRequirementsJson` |
| `structuringProvider` | `String?` | LLM adapter used for cached JD structuring (`DEC-042`) |
| `structuringModel` | `String?` | Model identifier used for JD structuring |
| `structuringPromptVersion` | `String?` | Prompt version used for JD structuring |
| `structuringInputTokens` | `Int?` | Input tokens consumed during JD structuring |
| `structuringOutputTokens` | `Int?` | Output tokens consumed during JD structuring |
| `structuringLatencyMs` | `Int?` | Structuring duration (ms) |
| `structuringCostUsd` | `Decimal(10,6)?` | Point-in-time estimated USD cost of JD structuring |
| `createdAt`, `updatedAt` | `DateTime` | Audit timestamps |

- **Indexes:** `(ownerId, createdAt)`, `(ownerId, processingStatus, createdAt)`, `(ownerId, contentHash)`.

#### `CompatibilityAnalysis`
| Field | Type & Constraints | Notes |
| :--- | :--- | :--- |
| `id` | `UUID` PK | Analysis report ID |
| `ownerId` | `UUID` FK → `User.id` (`onDelete: Cascade`) | Owner scope |
| `jobDescriptionId` | `UUID` FK → `JobDescription.id` (`onDelete: Cascade`) | Target JD |
| `overallScore` | `Int` | Deterministic weighted score `0–100` |
| `confidenceLevel` | `AnalysisConfidence` | `HIGH`, `MEDIUM`, `LOW` |
| `schemaVersion` | `String` | Report contract version (e.g., `'1.0.0'`) |
| `categoryScoresJson` | `JSONB` | Deterministic category scores + effective normalized weights (`techSkills`, `workExp`, `projects`, `eduCerts`, `langOther`) |
| `reportJson` | `JSONB` | Zod-validated 18-section structured report (executive summary, requirement evaluations, skill/exp/project/edu/lang gaps, `evidenceMap`, strengths/weaknesses, skill roadmap, application recommendations, `insufficientDataWarnings`) |
| `profileSnapshotJson` | `JSONB` | **Immutable snapshot** of Profile, Skills, WorkExperience, Projects, Education, Certifications at analysis time (preserves `sourceId`s & explainability after profile edits/deletes) |
| `profileSnapshotHash` | `String` | SHA-256 of canonical profile snapshot (for idempotency/dedup checks) |
| `jdContentHash` | `String` | Snapshot of `JobDescription.contentHash` used for this run |
| `structuredJdHash` | `String?` | SHA-256 of the exact canonical `StructuredJd` evaluated (re-structuring re-numbers `REQ-xx`); part of the reuse key (`DEC-055`) |
| `scoringEngineVersion` | `String?` | Deterministic engine version (`2.0.0`); part of the reuse key so engine upgrades never serve stale scores; `null` = legacy row (`DEC-055`) |
| `idempotencyKey` | `String?` | Optional client request key preventing duplicate LLM calls on double-click/retry |
| `provider` | `String` | Adapter name (e.g., `'openai'`) |
| `model` | `String` | Model identifier (e.g., `'gpt-4.1'`) |
| `promptVersion` | `String` | Prompt contract version |
| `inputTokens` | `Int` | Prompt tokens |
| `outputTokens` | `Int` | Completion tokens |
| `latencyMs` | `Int` | Total LLM + scoring duration (ms) |
| `estimatedCostUsd` | `Decimal(10,6)?` | Point-in-time estimated USD cost (`DEC-042`) |
| `createdAt` | `DateTime` | Generation timestamp |

- **Indexes:** `(ownerId, jobDescriptionId, createdAt)`, `UNIQUE(ownerId, idempotencyKey)` (nullable unique), `(ownerId, jdContentHash, profileSnapshotHash)`.

#### `TailoredCvVersion`
| Field | Type & Constraints | Notes |
| :--- | :--- | :--- |
| `id` | `UUID` PK | CV version ID |
| `ownerId` | `UUID` FK → `User.id` (`onDelete: Cascade`) | Owner scope |
| `jobDescriptionId` | `UUID` FK → `JobDescription.id` (`onDelete: Cascade`) | Target JD |
| `compatibilityAnalysisId` | `UUID?` FK → `CompatibilityAnalysis.id` (`onDelete: SetNull`) | Source analysis (optional) |
| `versionNumber` | `Int` | Monotonic per JD (`1, 2, 3...`) |
| `title` | `String` | Version label (e.g., `Backend Engineer v2`) |
| `templateId` | `String` | `'classic-ats'` \| `'modern-clean'` |
| `schemaVersion` | `String` | `CvContent` contract version (`'1.0.0'`) |
| `contentJson` | `JSONB` | Zod-validated `CvContent` grounded via `sourceId`s |
| `idempotencyKey` | `String?` | Prevents duplicate generation charges on retry |
| `lastExportedAt` | `DateTime?` | Tracks latest Print-to-PDF / Markdown export action |
| `provider` | `String?` | LLM metadata on AI-generated versions |
| `model` | `String?` | Model name |
| `promptVersion` | `String?` | Prompt contract version |
| `inputTokens` | `Int?` | Prompt tokens |
| `outputTokens` | `Int?` | Completion tokens |
| `latencyMs` | `Int?` | Generation duration (ms) |
| `estimatedCostUsd` | `Decimal(10,6)?` | Point-in-time estimated USD cost (`DEC-042`) |
| `createdAt`, `updatedAt` | `DateTime` | Audit timestamps |

- **Indexes:** `UNIQUE(jobDescriptionId, versionNumber)`, `UNIQUE(ownerId, idempotencyKey)`, `(ownerId, jobDescriptionId, createdAt)`.

#### `PortfolioAssessment` (`DEC-054`)
| Field | Type & Constraints | Notes |
| :--- | :--- | :--- |
| `id` | `UUID` PK | Assessment checkpoint ID |
| `ownerId` | `UUID` FK → `User.id` (`onDelete: Cascade`) | Owner scope |
| `publishedSnapshotHash` | `String` | SHA-256 of canonical **PUBLISHED-only** Portfolio + Journal snapshot |
| `schemaVersion` | `String` | Insights contract version (`'1.0.0'`) |
| `promptVersion` | `String` | AI portfolio audit prompt version |
| `status` | `PortfolioAssessmentStatus` | `QUEUED`, `RUNNING`, `READY`, `FAILED` |
| `triggerSource` | `String` | `'AUTO_PUBLISH'` \| `'MANUAL'` |
| `overallScore` | `Int` | Blended `0–100` readiness (`40% completenessScore + 60% aiReadinessScore`) |
| `completenessScore` | `Int` | Deterministic rule-based `0–100` completeness score |
| `aiReadinessScore` | `Int?` | LLM qualitative readiness score (`0–100`, populated when `READY`) |
| `deterministicMetricsJson` | `JSONB` | Snapshot of Tier 1 deterministic inventory, skill proof matrix, depth metrics, Journal metrics, and audit checklist |
| `aiReportJson` | `JSONB?` | Grounded `PortfolioAssessmentAiReport` (recruiter positioning, pillar scores, strengths/gaps with verified `evidenceIds`, Journal thought leadership, action plan) |
| `errorCode`, `errorMessage` | `String?` | Populated on `FAILED` runs without discarding earlier `READY` checkpoints |
| `provider`, `model` | `String?` | LLM provider/model telemetry |
| `inputTokens`, `outputTokens`, `latencyMs` | `Int?` | Token & latency telemetry |
| `estimatedCostUsd` | `Decimal(10,6)?` | Point-in-time estimated USD cost |
| `createdAt`, `updatedAt` | `DateTime` | Audit timestamps |

- **Indexes:** `(ownerId, createdAt)`, `(ownerId, status, createdAt)`, `(ownerId, publishedSnapshotHash, status)`.

---

## 4. Audit Delta Summary (Changes vs. Initial 1.6 Draft)

| Entity | Change Made | Reason & Trade-off |
| :--- | :--- | :--- |
| `JobDescription` | Added `location`, `employmentType`, `rawExtractedText` vs `normalizedText`, `contentHash`, `processingStatus`, `extractionMetaJson`, `extractionErrorCode`/`Message`, `structuredRequirementsJson`, `requirementsSchemaVersion`. | Supports Paste/PDF/URL unified pipeline, user review before analysis, quality warnings, and cached JD structuring without creating 10 extra child tables (`DEC-026`). Kept transient in-memory PDF extraction instead of polluting public `MediaAsset` (`DEC-027`). |
| `CompatibilityAnalysis` | Added `confidenceLevel`, `schemaVersion`, `categoryScoresJson`, `profileSnapshotJson`, `profileSnapshotHash`, `jdContentHash`, `idempotencyKey`. | Enables deterministic category score inspection, **immutable historical explainability** even when base Profile changes later, and idempotency against double LLM billing (`DEC-028`). |
| `TailoredCvVersion` | Added `schemaVersion`, `idempotencyKey`, `lastExportedAt`. | Protects versioned `CvContent` contracts, prevents duplicate generation charges, and avoids premature binary export tables since V1 uses Print-to-PDF & Copy Markdown (`DEC-014`). |
| `PortfolioRevision` | Added append-only timeline entity (`beforeJson`/`afterJson`, `action`, `summary`). | Accumulates timestamped portfolio evolution data from day one for text history inspection and v1.1 LLM Learning & Growth Review without adding 6 separate revision tables (`DEC-030`). |

---

## 5. Transaction Boundaries & Concurrency Safety

> **Hard Rule (`DEC-042`):** **Never execute external network I/O (LLM API calls, R2 `HeadObject` / `DeleteObject`, or URL fetches) inside `prisma.$transaction`.** Always run slow or external network operations outside the transaction so PostgreSQL connections in `pg.Pool` are held for `<50ms` and never hit Prisma's interactive transaction timeout.

1. **Entity Save + Revision + Media Attachment (`prisma.$transaction`):** First run `HeadObjectCommand` outside the transaction for any newly referenced `PENDING` `MediaAsset`. Then inside `prisma.$transaction`, atomically write the entity change, append a `PortfolioRevision` record (`DEC-030`), verify `ownerId === req.auth.userId`, transition newly attached `MediaAsset.status` (`PENDING` → `ATTACHED`), update `ProjectMedia` ordering, and delete any replaced/unreferenced `MediaAsset` DB rows. After commit, call `StorageProvider.deleteObject(storageKey)` for deleted assets and invalidate the public portfolio `MemoryCache`.
2. **JD Edit Invalidation (`prisma.$transaction`):** When a user edits `JobDescription.normalizedText`, backend recomputes `contentHash` and clears stale `structuredRequirementsJson` (and structuring usage fields) if the hash changed.
3. **CV Version Allocation (`prisma.$transaction`):** Generate and validate `CvContent` via `LLMProvider` **outside** the transaction first; then open a short `prisma.$transaction` solely to compute `MAX(versionNumber) + 1` for `jobDescriptionId` and insert `TailoredCvVersion` (with conflict retry on `P2002` / `UNIQUE(jobDescriptionId, versionNumber)`).
4. **Media Deletion Consistency:** Remove DB references and `MediaAsset` row inside a transaction first, then invoke `StorageProvider.deleteObject(storageKey)` post-commit so the UI never references a broken R2 object.

---

## 6. Future Extensibility (v2+)

- **Private JD PDF Storage (v2):** If long-term PDF binary retention is needed later, add a dedicated `JdDocument` table inside `career-ai` pointing to a private R2 bucket (never `MediaAsset`).
- **Multi-User SaaS Public Routing:** Add `publicSlug` / `username` (unique) to `User` or `Profile` to serve `/u/:slug` without touching entity ownership (`ownerId` is already present everywhere).
- **Multi-Language (i18n):** Add translation tables or locale maps keyed by entity UUIDs without altering V1 core tables.
- **RAG / Vector Search (Stage 8):** Enable `pgvector` and add embedding tables referencing `Project.id`, `WorkExperience.id`, `Skill.id`, `JobDescription.id`, and `JournalPost.id` without migrating V1 schema structures.
