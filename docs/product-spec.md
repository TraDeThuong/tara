# TARA — Product Specification (V1)

## 1. Vision & Scope Strategy

- **Product Name:** TARA
- **Description:** Personal Portfolio & AI Career Platform.
- **V1 Operating Mode & Multi-User Readiness:**
  - V1 operates as a **single-owner personal platform** (no public self-service signup, billing, or SaaS onboarding flows in V1).
  - Core entities across both Portfolio/CMS and AI Career Assistant include explicit ownership (`ownerId`) and backend query scoping from day one so TARA can evolve into a multi-user SaaS platform in future versions without major schema or authorization rewrites.
- **Language Direction:** English-first content and presentation targeted at international tech recruiters, while keeping data/UI boundaries ready for future multi-language (i18n) support.

---

## 2. Core Functional Pillars (V1)

### Part 1: Personal Portfolio & Admin CMS (`Confirmed`)

#### 2.1 Public Portfolio Sections
1. **Profile / Bio:** Personal introduction, headline/role, summary/bio, location, availability status (`openToWork`), avatar, email/contact info, and social links (GitHub, LinkedIn, etc.).
2. **Skills:** Grouped by category, including a **Proficiency Level** (`CORE`, `PROFICIENT`, `EXPLORING`), display order, and an optional `featured` Core Stack highlight (up to 5 signature skills surfaced in the Hero and Skills header, `DEC-050`). Serves both public presentation and AI Career Assistant matching.
3. **Work Experience:** Company, role/title, period (`startDate`, `endDate`, `isCurrent`), location/work mode, summary & key achievements, and tech stack tags.
4. **Projects:** Title, slug, short summary, detailed description (Markdown), role, tech stack tags, repository URL, live demo URL, featured flag, display order, cover thumbnail, optional image gallery, and optional **Video Demo**:
   - Embeds video via external **YouTube or Vimeo URL** (no direct video upload to object storage in V1).
   - Supports an optional custom video thumbnail.
   - Rendered on the Project Detail view only when a video URL is present.
5. **Education:** Institution, degree/program, field of study, period, description/highlights, and optional institution logo (`EDUCATION_LOGO`, `DEC-045`).
6. **Certifications:** Name, issuer, issue/expiry dates, credential ID/URL, and optional certificate image (`CERTIFICATION_IMAGE`) with Lightbox viewer.
7. **Contact Form:**
   - Visitors submit `Name`, `Email`, `Subject`, and `Message`.
   - Persisted in PostgreSQL (`ownerId`-scoped), with optional non-blocking Google Gmail SMTP email notification including `Reply-To` (`DEC-046`).
   - Excluded from V1: CRM pipelines, automated email campaigns, or Live Chat.
8. **Personal Journal & Blog (`/journal` & `/journal/[slug]` — `DEC-047`):**
   - **`/journal` (Fixed Personal Showcase + Article Feed):** Standalone English-first SSR route decoupled from `/` scroll-snap, combining a personal narrative & core mindset Bento cards (`JournalProfile`), future direction prose paired with an interactive Horizon Trajectory HUD, and a category-filterable feed of published blog articles.
   - **`/journal/[slug]` (Focused SSR Article Reader):** Clean `.tara-prose` Markdown reader with category, `publishedAt`, server-computed `readingTimeMinutes`, and optional R2 cover image (`404` on missing or `DRAFT` slugs).

#### 2.2 Content Lifecycle (`DRAFT` / `PUBLISHED`)
- `Skill`, `WorkExperience`, `Project`, `Education`, `Certification`, and `JournalPost` records use a `DRAFT` / `PUBLISHED` status; `JournalProfile` uses an `isPublished` visibility flag.
- **Backend enforcement:** Public API endpoints strictly filter and return only `PUBLISHED` records (and `isPublished = true` for `JournalProfile`). Draft content is accessible only through authenticated Admin endpoints.

#### 2.3 Admin CMS & Media Management
- Dedicated authenticated Admin interface to manage all portfolio content without modifying source code:
  - CRUD, `DRAFT`/`PUBLISHED` toggle, and ordering for Skills, Work Experience, Projects, Education, and Certifications.
  - Profile/Bio management.
  - **Structured YAML/JSON Import (`DEC-049`):** Paste-into-form single-item import (create/edit) and all-or-nothing bulk creation (`1–50` items) for Skills, Work Experience, Projects, Education, and Certifications.
  - **2-Tab Journal CMS (`/admin/journal`):** Tab 1 (`Personal Story & Horizon`) edits singleton `JournalProfile` story, Bento values, and future horizon trajectory nodes; Tab 2 (`Journal Posts`) provides streamlined Markdown CRUD for `JournalPost` articles (`DEC-047`).
  - **Append-Only Revision Timeline (`PortfolioRevision`):** Every Admin CMS create/update/publish/proficiency-upgrade/delete action records a timestamped revision (`beforeJson`/`afterJson` + summary) so text edits can be reviewed and future learning-progress AI analytics have clean historical data from day one (`DEC-030`).
  - **Contact Inbox:** View message list, inspect details, mark as read/unread, and delete messages.
- **Media Management:**
  - Backed by **Cloudflare R2** using **Presigned URLs** for direct client-to-storage uploads (Avatar, Project Thumbnail, Project Gallery, Education Logo, Certification Image, and Journal Post Cover via `JOURNAL_COVER`).
  - PostgreSQL stores asset metadata via `MediaAsset` (`ownerId`-scoped), accessed behind a `StorageProvider` abstraction.

---

### Part 2: AI Career Assistant (`Updated V1 Spec`)

#### 2.4 Job Description (JD) Input & Processing Pipeline
V1 supports three input paths with optional metadata (`title`, `company`, `sourceUrl`, `location`, `employmentType`):
1. **Direct Paste:** Paste JD text directly; validated and normalized for whitespace/formatting and length limits.
2. **PDF Upload:** Upload a text-based JD PDF (`<= 5MB`), validated by MIME + `%PDF-` signature, and extracted on the backend.
   - Detects multi-page/multi-column/font-garbled/empty or low-quality extraction results (e.g., scanned PDFs without a text layer).
   - Returns clear diagnostics and falls back to manual text paste/edit (no OCR in V1; raw PDFs are extracted transiently in memory without storing inside public `MediaAsset`).
3. **URL Fetch:** Fetch job posting content from a submitted URL.
   - Enforces strict SSRF protections, redirect validation, protocol limits, timeouts, size caps, and HTML sanitization (no JS execution / headless browser in V1).
   - Returns clear fallback guidance to paste JD text when target sites block crawlers or require client-side JS rendering.

**Unified Pipeline & User Review:**
`Input → Validation → Extraction → Normalization → Quality Check → Persistence (NEEDS_REVIEW / READY) → User Review/Edit → JD Structuring → Ready for Analysis`
- Users can inspect and edit extracted JD text and metadata before running Compatibility Analysis.

#### 2.5 Deep Evidence-Mapped Compatibility Analysis
Compatibility Analysis is a core structured engine (not a generic chatbot), producing an **18-section structured report** (`CompatibilityReport`) grounded against an immutable snapshot of the owner's profile (`Profile`, `Skill`, `WorkExperience`, `Project`, `Education`, `Certification`):

1. **Structured JD Requirement Extraction:** Classifies extracted requirements into categories (Overview, Responsibilities, Required/Preferred Technical Skills, Experience, Education, Certifications, Language, Soft Skills, Other, Seniority), distinguishing `MANDATORY` vs. `PREFERRED` and `EXPLICIT` vs. `INFERRED` (inferred items are never promoted to mandatory).
2. **Deterministic Hybrid Scoring (0–100):**
   - Evaluates criteria across 5 starter weighted categories: Technical Skills (35%), Work Experience (25%), Project Experience (20%), Education & Certifications (10%), Language & Other Requirements (10%).
   - Empty/unrequested categories (`NOT_APPLICABLE`) are excluded and remaining weights are re-normalized so scores are never unfairly penalized.
   - Distinguishes five requirement match states: `MATCHED`, `PARTIALLY_MATCHED`, `NOT_EVIDENCED`, `NOT_MET`, and `NOT_APPLICABLE` (never conflating `NOT_EVIDENCED` with `NOT_MET`).
3. **18-Section Detailed Report & Skill Roadmap:** Executive Summary, Overall Score, Category Scores, Matched/Partial/Missing Requirements, Experience Gap Analysis, Technical Skills Gap Analysis, Project Relevance Analysis, Education & Certification Match, Language & Soft Skills Assessment, Strengths, Weaknesses, Improvement Recommendations, Skill Development Roadmap (distinguishing core JD gaps vs. supporting skills with prerequisites and learning order), Application Recommendations, Evidence Mapping (`sourceType`, `sourceId`, snippet, requirement link), and Confidence / Insufficient Data Warnings.
4. **Strict Anti-Fabrication & Immutable History:** Never invents experience, upgrades `EXPLORING` to `CORE`, or claims a skill solely from a passing project tag without sufficient evidence. Persists an immutable `profileSnapshotJson` on each analysis so historical reports remain explainable even if the base profile changes later.

#### 2.6 Tailored CV Generation, Editing, Versioning & Export (`Confirmed DEC-014`)
- **Per-JD Tailored CVs:** Generate tailored CVs aligned to a specific JD and its compatibility analysis without ever mutating or overwriting base Profile/Portfolio records.
- **Strict Grounding:** AI may rephrase, reorder, and emphasize existing profile facts, but must never fabricate experiences, achievements, dates, or skills.
- **Templates:** **2 curated, ATS-friendly templates** in V1 (`classic-ats` single-column and `modern-clean`).
- **Live Editing & Preview:** Structured **form-based section/bullet editing** (no freeform drag-and-drop canvas) paired with **live template preview** directly in the Admin UI before exporting.
- **Versioning:** Manage multiple CV versions per JD; every AI regeneration creates a **new version** (`versionNumber` incremented monotonically); manual edits update the active version.
- **Export Formats (V1):** Support **Print-to-PDF** (dedicated print-ready Nuxt view using `@media print` CSS producing selectable-text, ATS-parseable PDFs with zero server/Chromium overhead) and **Copy Markdown**. **DOCX export is deferred to v1.1** post-launch.

#### 2.7 Frontend UX Flow (Career AI Workspace)
1. Choose JD input method (Paste / PDF / URL) + optional metadata.
2. Submit & observe clear loading/progress/error/partial-success states.
3. Inspect & edit extracted JD text + confirm metadata.
4. Trigger Compatibility Analysis → view Executive Summary, Category Scores, Requirement-by-Requirement detail, Evidence drawer/links, Skill Gaps & Roadmap.
5. Generate Tailored CV → edit via form, switch between 2 ATS templates, preview live, export via Print-to-PDF or Copy Markdown, and browse JD / Analysis / CV Version history.

#### 2.8 LLM Provider Strategy (V1)
- V1 uses **one primary LLM provider** configured on the backend via environment variables (`LLMProvider` interface + single active adapter; API keys never exposed to `apps/web`).
- No provider-switching UI is included in V1.
- Final production model/provider selection is benchmarked objectively against the **V1 AI Evaluation Dataset** (FE/BE/Full-stack/SE/BA across Intern–Mid levels) rather than selected by guesswork (distinct from personal consumer ChatGPT/Gemini/Claude subscriptions vs. API billing).

---

## 3. V1 Scope vs. Future Scope

| Area | V1 Scope (Current Build) | Future Scope (v2+ / Later) |
| :--- | :--- | :--- |
| **Tenancy & Users** | Single-owner UX; `ownerId` + query scoping in DB/API | Public signup, multi-user SaaS workspaces, billing, public username routing |
| **Localization** | English-first content & UI (`defaultLocale` ready) | Multi-language (i18n) UI and translated portfolio records |
| **Portfolio Media** | R2 Presigned URLs (images in `MediaAsset`); YouTube/Vimeo embed URLs | Direct video upload/transcoding, CDN transformations |
| **Contact** | DB-persisted Contact Form + Admin Inbox | Email notifications/auto-replies, CRM integrations, Live Chat |
| **JD Ingestion** | Paste + transient in-memory text PDF extraction + SSRF-safe static HTML fetch + User Review | OCR for scanned PDFs, private R2 `JdDocument` storage, headless scraper, async background Queue |
| **CV Builder** | Structured JSON CV + form edit + 2 curated ATS templates + Print-to-PDF & Markdown export | DOCX export (v1.1), server-side Playwright PDF, freeform drag-and-drop template designer |
| **Learning Progress** | Append-only `PortfolioRevision` history recorded on Admin CMS changes | **AI Learning & Growth Review (v1.1):** LLM evaluation of skill/project progression over time |
| **AI & ML** | Single primary LLM provider via backend env; deterministic hybrid scoring | Multi-provider UI switcher, Python/FastAPI AI Service, RAG/Vector DB, async queues, custom ML/DL models |

---

## 4. Stage 1 Sign-Off Summary

All V1 Product & Technical Specification choices are **confirmed** (`DEC-007`–`DEC-029`):
1. **Primary LLM Provider (`DEC-022`):** OpenAI (`gpt-4o-mini` dev / `gpt-4.1` prod candidate) confirmed as provisional V1 adapter behind `LLMProvider`, to be benchmarked objectively against Gemini/Claude using the V1 Evaluation Dataset (`docs/test-strategy.md`) at the start of Stage 4.
2. **Scoring Policy (`DEC-023`, `DEC-028`):** Deterministic hybrid scoring (`MATCHED = 1.0`, `PARTIALLY_MATCHED = 0.5`, `NOT_EVIDENCED = 0.0` on mandatory items with explicit insufficient-data warnings, `NOT_MET = 0.0`, `NOT_APPLICABLE` excluded with weight re-normalization) + immutable `profileSnapshotJson` on every `CompatibilityAnalysis`.
3. **JD PDF Policy (`DEC-027`):** Transient in-memory PDF extraction + persisted text/hash/metadata on `JobDescription` (strictly separated from public portfolio `MediaAsset`).
