# Threat Model

## Project Overview

WinWi is a production CPA/offerwall platform where users create accounts, complete third-party offers, earn USD-denominated balances, and request withdrawals through several payout methods. The production stack is a React/Vite frontend (`artifacts/cpa-platform`) talking to an Express 5 API (`artifacts/api-server`) backed by PostgreSQL/Drizzle. Authentication is implemented by the application itself with database-backed session IDs (`sid` cookie or bearer token), not by managed Replit Auth enforcement, so the API must treat every client request as untrusted and enforce auth and authorization server-side.

Production-scope assumptions for this repository:
- Only production-reachable code is in scope; mockup/sandbox paths are ignored unless reachability is demonstrated.
- `NODE_ENV` is assumed to be `production` in deployed environments.
- Replit provides TLS termination for client-to-server traffic, so transport encryption to end users is assumed.

## Assets

- **User accounts and sessions** — email addresses, password hashes, session IDs, and admin flags. Compromise enables impersonation or privileged API access.
- **User balances and withdrawal records** — stored balances, total earned, pending withdrawals, payout destinations, and fraud flags. These are the platform’s core financial assets.
- **Offer conversion integrity** — click IDs, postback data, network-specific callbacks, and attribution state. If postbacks are spoofed or tampered with, attackers can mint balance or corrupt analytics.
- **Fraud and abuse controls** — IP intelligence, device fingerprints, risk scores, bans, coupon redemption telemetry, and rate limits. These controls protect the business against multi-accounting, botting, and payout abuse.
- **Administrative capabilities** — admin endpoints can ban users, adjust balances, approve withdrawals, configure partner settings, and broadcast notifications.
- **Application secrets and partner credentials** — database credentials, session secret, VAPID keys, AI API keys, and offerwall partner secrets. Exposure can enable impersonation of the platform or unauthorized third-party API access.

## Trust Boundaries

- **Browser/mobile client → API server** — all request bodies, query parameters, headers, cookies, and bearer tokens are attacker-controlled until validated.
- **Public internet → postback handlers** — offerwall callbacks arrive on unauthenticated public routes and must be authenticated as third-party partner traffic, not trusted merely because they hit a postback path.
- **API server → PostgreSQL** — the API holds full write access to balances, users, withdrawals, and admin state. Injection or broken authorization here is high impact.
- **Authenticated user → admin boundary** — admin routes in `routes/admin.ts` expose platform-wide powers and must verify `isAdmin` server-side on every request.
- **API server → external services** — the server calls offerwall partners, Scamalytics, DuckDuckGo, ip-api, AI providers, and web push services. These calls cross trust boundaries and can affect availability, privacy, and integrity.
- **Proxy/load balancer → application** — the app runs behind Replit infrastructure with `trust proxy = 1`, so IP-derived security decisions must account for header spoofing semantics correctly.

## Scan Anchors

- **Production entry points:** `artifacts/api-server/src/index.ts`, `artifacts/api-server/src/app.ts`, `artifacts/cpa-platform/src/main.tsx`, `artifacts/cpa-platform/src/App.tsx`.
- **Highest-risk code areas:** `artifacts/api-server/src/routes/offerwall.ts`, `tracking.ts`, `withdrawals.ts`, `admin.ts`, `auth.ts`, `middlewares/authMiddleware.ts`, `middlewares/fraudMiddleware.ts`, `lib/scamalytics.ts`.
- **Surface split:** public/auth endpoints live mainly in `routes/auth.ts`, `routes/contact.ts`, `routes/health.ts`, postbacks in `routes/offerwall.ts` and `routes/tracking.ts`; authenticated user state in `routes/users.ts`, `withdrawals.ts`, `clans.ts`, `push.ts`, `ai.ts`; admin surface in `routes/admin.ts`.
- **Usually ignore unless production-reachable:** local mockups, experimental sandboxes, and other non-deployed helper paths outside the active artifacts.

## Threat Categories

### Spoofing

WinWi relies on custom session handling plus public partner postback endpoints. The system must ensure every protected route uses a valid server-side session lookup and every postback that can credit or debit balance is authenticated as coming from the expected partner. IP-derived identity signals must not trust attacker-controlled proxy headers.

Required guarantees:
- All authenticated and admin endpoints MUST derive identity from validated server-side session state.
- All balance-affecting postbacks MUST verify a partner-controlled secret, signature, or equivalent origin proof before mutating user balances.
- IP-based controls MUST use a proxy-safe client IP extraction strategy compatible with `trust proxy = 1`.

### Tampering

This application’s core business risk is unauthorized mutation of balances, withdrawals, coupons, and partner attribution data. The client and public internet can submit arbitrary amounts, transaction IDs, headers, and query parameters.

Required guarantees:
- Balance, withdrawal, and coupon state changes MUST be authorized and tied to trusted server-side calculations or trusted partner proofs.
- Transaction deduplication MUST complement, not replace, request authentication.
- Partner callbacks MUST reject unsigned or malformed requests before any financial state change.

### Information Disclosure

The platform stores PII, payout details, fraud telemetry, and administrative data. Exposure of user records, payout destinations, or secrets would enable follow-on fraud and account takeover.

Required guarantees:
- User-facing APIs MUST only return data scoped to the authenticated caller unless the caller is an authorized admin.
- Secrets, session identifiers, payout data, and sensitive fraud metadata MUST not be exposed to clients or logs beyond operational necessity.
- Admin-only analytics and review endpoints MUST remain server-side protected.

### Denial of Service

The API exposes login, AI chat, contact, coupon, and public postback endpoints, several of which trigger database writes or paid third-party requests. Weak IP trust or missing throttling can enable brute force, spam, and cost amplification.

Required guarantees:
- Rate limiting MUST key on trustworthy client identity or proxy-safe IP data.
- Public endpoints that trigger expensive work or writes MUST have abuse controls that cannot be bypassed by header spoofing.
- External service calls MUST use timeouts and fail safely.

### Elevation of Privilege

Admin actions include balance adjustment, withdrawal approval, partner configuration, and user bans. Injection or broken authorization here would let ordinary users acquire platform-wide power or direct financial control.

Required guarantees:
- Admin functions MUST verify admin role server-side on every request.
- Database queries MUST remain parameterized even when raw SQL fragments are used.
- No public or user-level route may accept attacker-controlled identifiers to mutate another user’s balances, withdrawals, or notifications without explicit authorization checks.
