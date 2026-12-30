# DEVELOPMENT_RULES.md — VISTORA Coding Standards & AI Memory Protocol

> **Last Updated:** 2026-12-03
> **Mandatory for every AI coding agent and developer working on VISTORA.**

---

## 1. Mandatory AI Memory Maintenance Protocol

Every coding session MUST follow this workflow:
1. **Before coding:** Read `.ai/CURRENT_STATE.md`, `.ai/PROJECT_CONTEXT.md`, `.ai/DECISIONS.md`, and `.ai/TASKS.md` to restore exact context without relying on chat history.
2. **Never assume unconfirmed requirements:** Check `.ai/DECISIONS.md` (`OPEN-*` items). If a business/technical choice is still open, ask the user or log a temporary flagged default in `DECISIONS.md` before building against it.
3. **Update `.ai/` continuously (in the same turn/commit as code changes):**
   - **Feature completed / stopped:** Update `CURRENT_STATE.md` (exact stopping point, completed, remaining, blockers, precise next action), `PROGRESS.md`, `TASKS.md`, and `DEVELOPMENT_LOG.md`.
   - **File created / moved / deleted:** Update `FILE_MAP.md`.
   - **Database table / column / RLS / migration changed:** Update `DATABASE_SCHEMA.md`.
   - **Technical or design decision made:** Record in `DECISIONS.md`.
   - **Bug discovered or fixed:** Log root cause and fix in `BUGS_AND_ISSUES.md`.
   - **Tests run:** Record exact commands and results in `TESTING.md`.
   - **Deployment / env / hosting changes:** Update `DEPLOYMENT.md`.

---

## 2. Engineering & Code Quality Standards

- **Phase Discipline:** Build strictly in the defined 6-phase order unless the owner explicitly re-orders a task. Do not jump ahead and leave half-wired placeholders.
- **No Duplicated Logic:** Share validation schemas, currency/date formatters, error shapes, and UI primitives across Storefront, Admin, and Staff panels.
- **Clean Architecture:**
  - Frontend: Keep API calls in `lib/api`, state in dedicated hooks/stores, and presentational components free of raw fetch logic.
  - Backend: Follow `routes -> controllers -> services -> db` layering. Keep controllers thin and services pure/testable.
- **Strict Validation & Error Handling:** Validate every request body/query/param (e.g., via Zod). Return consistent JSON error envelopes `{ success: false, error: { code, message, details? } }`.
- **Money & Quantities:** Store monetary values in INR `numeric(12,2)`. Always compute subtotals, coupons, shipping, and GST on the backend. Never trust client-supplied prices or totals.
- **No Fabricated Data:** Per `ref/DESIGN.md` §16.3, never ship fake customer reviews, fake ratings, fake stock urgency counters, or placeholder stock photos in production.

---

## 3. UI/UX & Accessibility Rules (`ref/DESIGN.md`)

- **Design Tokens First:** All colours, typography, spacing (4px scale), radii, and transitions must reference central design tokens—no scattered magic hex values.
- **Visual Restraint:** Preserve warm editorial luxury. No neon gradients, no prominent glassmorphism, no heavy drop shadows on product cards.
- **Accessibility Baseline:** Target **WCAG 2.2 AA**:
  - Verified contrast ratios (≥4.5:1 body text, ≥3:1 large text).
  - Semantic HTML, logical heading hierarchy, visible keyboard focus rings, accessible `aria-label`s on icon buttons.
  - No hover-only critical actions (touch-friendly ≥44×44 px targets).
  - Respect `prefers-reduced-motion`.
- **Responsive Integrity:** Zero horizontal overflow at all breakpoints (`≤375px` through `≥1440px`).

---

## 4. Security Rules

- Never expose `SUPABASE_SERVICE_ROLE_KEY`, payment gateway secrets, or admin credentials to `client/`.
- Never bypass Express business endpoints with direct client DB writes to protected/transactional tables.
- Enforce both Express RBAC middleware AND Supabase RLS policies.
- Sanitize inputs, enforce rate limits on auth/checkout/quiz/contact endpoints, and verify payment webhooks cryptographically.
- Never commit `.env` files, real API keys, or PII dumps to Git.


---

## Phase 3 / Phase 5 Security & Payment Rules (2026-12-07)
1. **Never trust client amounts or client payment-success flags:** Always create Razorpay orders from DB-calculated `final_amount * 100` paise and verify HMAC-SHA256 signatures (`timingSafeEqual`) + Razorpay REST payment fetch (`status === 'captured'`).
2. **Preserve raw webhook bytes:** Never disable `express.json({ verify })` raw body capture; reject invalid/missing `x-razorpay-signature` with HTTP `400` and deduplicate via `payment_webhook_events.event_id`.
3. **Never downgrade `paid` or over-refund:** Enforce `ALLOWED_PAYMENT_TRANSITIONS` and validate `amount <= (paidAmount - alreadyRefunded)` before calling Razorpay `/refund`.
4. **Never store/log raw card numbers, UPI PINs, or payment secrets:** Store only masked method summaries (`vpa_masked`, `card_last4`, `card_network`) and keep all secrets in server env vars.
