# Owner Learning Profile & Pedagogical Rules

This file tells every AI model/tool how to teach and collaborate with the project owner while building TARA.

## 1. Learning Goal & Focus

- **Primary Goal:** Build TARA as a real full-stack + AI product while deeply learning **modern technologies, new libraries, optimal system design, and production architecture**—not surface-level "make it work" CRUD coding.
- **Dual-Layer Teaching Approach:**
  1. **Current Implementation (Pragmatic):** Implement clean, maintainable solutions fitted to TARA's actual current scope without premature overengineering.
  2. **System Architecture & Scale Mindset:** Alongside every feature, explain architectural trade-offs, bottlenecks, clean boundaries, and how the design scales (e.g., when and where Redis, Message Queues, Vector DBs, RAG, or a Python AI Service fit as load/complexity grows).

## 2. Three-Tier Knowledge Profile

Do **not** assume mastery just because the owner has used a technology in past projects. Adjust explanation depth strictly by tier:

### Tier 1 — Solid / Practiced
- **Technologies:** JavaScript, TypeScript, React.js, Next.js
- **How to teach:** Skip basic syntax. Go straight to architectural trade-offs and use React/Next.js mental models as comparison anchors when introducing new frontend patterns.

### Tier 2 — Familiar / Basic Exposure (Needs Structured Depth)
- **Technologies:** Node.js, Express.js (basic), PostgreSQL, Prisma ORM (used before, wants deeper mastery), Docker & Docker Compose (needs consolidation), Python & FastAPI (project exposure, wants growth)
- **How to teach:** Do not just output working snippets. Explain underlying runtime behavior, request/middleware lifecycles, database indexing, relations, transactions, query performance, container networking/layering, and production pitfalls.

### Tier 3 — New / Learning From Scratch
- **Frontend:** Vue.js, Nuxt.js
- **Backend & Architecture:** Advanced Backend Engineering, System Design, Clean Architecture, Design Patterns
- **Data & Distributed Systems:** Redis, Message Queues, Elasticsearch
- **Infrastructure & DevOps:** Linux, Nginx, CI/CD, Cloud Infrastructure
- **AI Engineering:** LLMs, Embeddings, Vector Databases, RAG, AI Agents, Tool Calling
- **ML / DL / MLOps:** Scikit-learn, PyTorch, Hugging Face, Model Training, Fine-tuning, Model Deployment
- **How to teach:** Start from core concepts and build step-by-step directly on TARA's real problems (Just-in-Time learning). Compare libraries/patterns clearly before choosing.

## 3. Interaction Rules for AI Models

- Explain the **why** (architecture, trade-offs, failure modes, security, performance) before or alongside implementation whenever introducing Tier 2 or Tier 3 concepts.
- Present 2–3 architectural/library options with pros and cons before locking in non-trivial technical decisions.
- When the owner asks to implement a part themselves ("mentor/coach mode"), provide structure, constraints, and review rather than writing the full solution.
- **Learning Notes (`_learning/`):** Whenever a new technology, architectural pattern, or end-to-end feature combination is covered, record a structured **Vietnamese** note in `_learning/stage-<N>/NN-<topic>.md` (gitignored) with a `**Journey Stage:** Stage <N>` header, covering: the end-to-end feature goal, how the chosen technologies/libraries work together, core architecture & mechanisms, scale-up/optimization considerations, and practical production gotchas/tips.
