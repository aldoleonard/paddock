# SECURITY.md: PadDock Application Security Architecture & Verification Blueprint

| Document Attribute | Specification |
| :--- | :--- |
| Product | PadDock: Console Gaming Lounge Booking, Live Floor-Plan, Operator POS & Mini-Tournament Platform |
| Document Version | `1.0.0` (OWASP Top 10-Aligned AppSec Specification, PostgreSQL GiST Concurrency Locks, Midtrans SHA-512 Webhooks & CSP/HSTS Hardening) |
| Reference Standards | OWASP Top 10:2021 (`A01`, `A02`, `A03`, `A04`, `A05`, `A07`, `A09`), Principle of Least Privilege, Defense-in-Depth |

---

## 1. Security Architecture & Trust Boundaries

PadDock treats all client-supplied inputs (browser forms, Server Action arguments, query parameters, QR payloads, cookies, and external Midtrans webhook payloads) as untrusted. Security enforcement spans four explicit trust boundaries so bypassing an outer layer never compromises booking integrity, cash/balance ledger accuracy, or account confidentiality.

### 1.1 Request Lifecycle & Trust Boundary Diagram

```text
[ TRUST BOUNDARY 0: UNTRUSTED CLIENT / EXTERNAL PAYMENT GATEWAY ]
  Next.js App Router Client (Public / Customer / Operator / Admin) & Midtrans Webhook
   - Client-side validation (UX convenience only, never trusted as a security gate)
   - Server Actions, REST API calls, HttpOnly Session Cookie, Midtrans SHA-512 webhook payload
                              |
                              | HTTPS Request
                              v
[ TRUST BOUNDARY 1: NEXT.JS EDGE PERIMETER & SECURITY HEADERS ]
  next.config.ts + src/middleware.ts
   - Strict HTTP Security Headers: CSP, HSTS, X-Frame-Options: DENY, nosniff, Referrer-Policy, Permissions-Policy
   - poweredByHeader: false (no framework fingerprinting)
   - Route-level RBAC gate on /dashboard, /bookings, /packages, /profile, /operator/*, /admin/*
                              |
                              v
[ TRUST BOUNDARY 2: AUTHENTICATION, RBAC & INPUT VALIDATION LAYER ]
  src/lib/auth.ts + src/lib/rate-limit.ts + src/server/validators/*
   1. NextAuth v5 JWT session verification (HttpOnly, SameSite=Lax, Secure in HTTPS)
   2. Live DB account-status guard inside requireRole(): rejects deactivated users (isActive === false)
   3. Login rate limiter: max 10 attempts / 15 minutes per email
   4. Authoritative Zod schema validation on every Server Action and API route
   5. Midtrans Webhook Guard: SHA-512 signature verified via crypto.timingSafeEqual
                              |
                              v
[ TRUST BOUNDARY 3: DOMAIN SERVICES & POSTGRESQL ATOMIC LAYER ]
  src/server/services/* + PostgreSQL 16 (Docker :5434)
   - Anti-IDOR ownership checks (booking.userId === actor.id for CUSTOMER actions)
   - Deterministic Booking & Tournament state transitions (src/lib/state-machine.ts)
   - PostgreSQL EXCLUDE USING gist constraint preventing overlapping bookings & tournament unit blocks
   - Atomic prisma.$transaction() with row-level locks on HourBalanceLedger & FnbMenuItem stock
   - Append-only AuditLog, HourBalanceLedger, and Shift reconciliation records
```

---

## 2. OWASP Top 10 Threat Model & Concrete PadDock Mitigations

| OWASP Category | Concrete Threat Vector in PadDock | Targeted Modules | Concrete Mitigation & Implementation Anchor |
| :--- | :--- | :--- | :--- |
| **A01: Broken Access Control & IDOR** | • `CUSTOMER` calling Operator POS or Admin catalog/report Server Actions.<br>• Horizontal IDOR: `CUSTOMER` A viewing, cancelling, or ordering F&B on `CUSTOMER` B's booking.<br>• Deactivated staff account retaining an active JWT cookie. | Middleware, Server Actions, Booking & F&B Services | • `src/middleware.ts` enforces role-based route protection.<br>• `requireRole()` (`src/lib/auth.ts`) re-verifies live `User.isActive` and `User.role` in PostgreSQL on every protected Server Action.<br>• Service-layer ownership checks verify `booking.userId === actor.id` before returning or mutating customer bookings. |
| **A02: Cryptographic Failures** | • Plaintext password storage.<br>• Forged Midtrans payment settlement webhooks.<br>• Secrets or `.env` committed to Git. | Auth, Midtrans Webhook, Env Config | • Passwords hashed via `bcryptjs`; `passwordHash` is never returned to clients.<br>• Midtrans webhook signatures (`SHA-512(order_id + status_code + gross_amount + server_key)`) verified with constant-time `crypto.timingSafeEqual` (`src/lib/midtrans.ts`).<br>• Startup Zod validation (`src/lib/env.ts`) blocks insecure production flags (`DEMO_MODE` + `MIDTRANS_IS_PRODUCTION`, `PAYMENT_SIMULATOR_ENABLED` + `MIDTRANS_IS_PRODUCTION`). |
| **A03: Injection (SQLi & CSV Formula Injection)** | • SQL Injection via search inputs, booking code lookups, or filters.<br>• CSV Formula Injection (`=CMD\|...`, `+`, `-`, `@`) when Admin exports transactions or shift reports. | Prisma Queries, Admin CSV Export | • 100% Prisma ORM parameterized queries with zero raw string interpolation.<br>• Zod validation on all inputs.<br>• **Anti-CSV Injection (CWE-1236):** `src/lib/csv.ts` neutralizes leading `=`, `+`, `-`, `@`, `\t`, `\r` cells before streaming CSV exports. |
| **A04: Insecure Design (Double Booking & Balance Double-Spend)** | • Two users booking the same PS5 unit for overlapping hours simultaneously.<br>• Concurrent balance bookings draining `HourBalanceLedger` below zero.<br>• Tournament over-capacity registration race conditions. | Booking Service, Balance Ledger, Tournament Service | • PostgreSQL `EXCLUDE USING gist` constraint enforces zero overlapping unit time ranges at the database level.<br>• `prisma.$transaction()` locks balance and capacity checks atomically.<br>• Deterministic state machine (`src/lib/state-machine.ts`) rejects illegal status transitions. |
| **A05: Security Misconfiguration & HTTP Headers** | • Clickjacking, MIME sniffing, or unauthorized script injection.<br>• Framework fingerprinting via `X-Powered-By`. | `next.config.ts` | • `poweredByHeader: false`, `compress: true`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Strict-Transport-Security` (HSTS 2 years), `Permissions-Policy: camera=(self), microphone=(), geolocation=()`, and `Content-Security-Policy` whitelisting Midtrans Sandbox/Production. |
| **A07: Identification, Auth & Rate Limiting** | • Brute-force credential stuffing on `/login`.<br>• Session hijacking via client-accessible cookies. | Auth, Login Form | • Login rate limiter (`checkRateLimit`, max 10 attempts / 15 min per email in `src/lib/auth.ts`).<br>• NextAuth v5 `HttpOnly`, `SameSite=Lax` cookies (`Secure` automatically over HTTPS).<br>• Optional Google OAuth (`next-auth/providers/google`) for verified 1-click customer sign-in. |
| **A09: Security Logging & Audit Integrity** | • Silent cash tampering during operator shift closing or unlogged admin overrides. | `AuditLog`, `Shift`, `HourBalanceLedger` | • Append-only `HourBalanceLedger` and `AuditLog` capturing `actorId`, `action`, `entityType`, and `metadata`.<br>• Shift reconciliation records `expectedCash`, `actualCash`, `variance`, and `closingNote` permanently for Admin variance alerts. |

---

## 3. Verifiable Security Test Cases (`npm test`)

Automated unit and security tests live in `tests/unit/` and `tests/integration/`:

| Test Suite | Security Control Verified |
| :--- | :--- |
| `tests/unit/midtrans-signature.test.ts` | Constant-time `SHA-512` Midtrans webhook signature verification & tamper rejection. |
| `tests/unit/csv.test.ts` | CWE-1236 CSV formula injection neutralization (`=`, `+`, `-`, `@`). |
| `tests/unit/state-machine.test.ts` | Booking & tournament FSM transition guards and terminal-state locks. |
| `tests/unit/time-and-auth.test.ts` | WIB timezone bounds, auth helpers, and role home-route mapping. |
| `tests/integration/booking-concurrency.test.ts` | Concurrent double-booking prevention via PostgreSQL GiST exclusion constraint. |
| `tests/integration/tournament-concurrency.test.ts` | Concurrent tournament slot capacity & unit block enforcement. |

---

## 4. Production Deployment Hardening Notes

Before deploying PadDock to a public internet-facing environment:

1. **Rotate Secrets:** Generate a fresh `AUTH_SECRET` (`openssl rand -base64 32`) and use production `DATABASE_URL` and `MIDTRANS_SERVER_KEY`. Never commit `.env`.
2. **Disable Demo & Simulator Flags:** Set `DEMO_MODE="false"` and `PAYMENT_SIMULATOR_ENABLED="false"` in production (enforced automatically by `src/lib/env.ts` when `MIDTRANS_IS_PRODUCTION="true"`).
3. **HTTPS & Connection Pooling:** Deploy behind TLS/HTTPS (Vercel / Cloudflare / Nginx) and enable PostgreSQL connection pooling (`PgBouncer`) for serverless/high-concurrency workloads.
4. **Dependency Hygiene:** Run `npm audit` regularly before releases.
