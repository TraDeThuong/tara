# TARA — Product Specification

## 1. Vision & Stage

- **Product Name:** TARA
- **Description:** Personal Portfolio & AI Career Platform.
- **Initial Stage Scope:** Built exclusively for a single personal user (the owner). Do not design multi-tenant or public SaaS workflows unless explicitly requested later.

## 2. Core Functional Pillars

### Part 1: Personal Portfolio & Admin CMS
- **Public Portfolio Website:**
  - Introduce personal profile / bio
  - Showcase skills
  - Showcase work experience
  - Showcase projects
- **Admin CMS:**
  - Manage portfolio content directly through an Admin web interface without modifying source code.

### Part 2: AI Career Assistant
- Integrate LLM APIs (OpenAI, Gemini, etc.) to:
  1. Analyze a Job Description (JD).
  2. Compare/match the JD against the owner's personal profile data.
  3. Evaluate compatibility / fit score.
  4. Explain strengths and weaknesses / gaps relative to the role.
  5. Recommend skill development priorities.
  6. Generate a tailored CV aligned with each specific job position.

## 3. Open Questions (To Be Confirmed Before Implementation)

The following product details have not yet been finalized and must be confirmed with the owner before building:
- **Portfolio & CMS:**
  - Exact content sections and data fields (e.g., education, certifications, social links, project media, drafts/publish workflow).
  - Admin authentication approach (e.g., single-owner login, session/JWT, password or OAuth).
- **AI Career Assistant:**
  - Input formats for JD (plain text, URL, PDF) and CV output/export format (Markdown, HTML print-to-PDF, DOCX, etc.).
  - Primary LLM provider(s) for MVP and whether provider switching is needed immediately.
  - Persistence requirements (saving JD analyses, compatibility reports, and generated CV versions).
