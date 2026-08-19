# Multi-Tenant Auth Base App

A Node.js/Express starter for multi-tenant apps with OAuth login (Google
"Gmail" login + GitHub as a second example provider) and JWT-based API auth.
Built to be extended, not to be a finished product.

## Stack

- **Express** – HTTP server
- **Passport** – OAuth (`passport-google-oauth20`, `passport-github2`)
- **JWT** (`jsonwebtoken`) – stateless API auth after login
- **In-memory repository layer** – swap for Postgres/Mongo/etc. later (see below)
- **Jest + Supertest** – unit and integration tests

## How multi-tenancy works

- Every `User` record has a `tenantId`. The same email or OAuth identity can
  exist independently in two different tenants.
- Tenants are resolved per-request by `src/middleware/tenantResolver.js`,
  either from an `x-tenant-id` header (default, good for APIs/testing) or
  from a subdomain (`acme.yourapp.com`) — set `TENANT_RESOLUTION=subdomain`.
- JWTs embed `tenantId`. `requireAuth` middleware rejects a token whose
  `tenantId` doesn't match the resolved tenant, so a token minted for one
  tenant can never be reused against another.

## How login works

1. Client hits `GET /auth/google?tenant=<slug>` (or `/auth/github?tenant=<slug>`).
2. The tenant is looked up and encoded into the OAuth `state` param, so it
   survives the redirect round-trip without needing cookies.
3. Provider redirects to `GET /auth/google/callback`. The strategy's verify
   callback decodes `state`, then calls `findOrCreateUser()`
   (`src/controllers/authController.js`) which:
   - looks up an existing user by `(tenantId, provider, providerId)`
   - falls back to matching by `(tenantId, email)` — so logging in with a
     second provider using the same email links to the same account
   - creates a new user if neither matches
4. The callback issues a JWT (`issueTokenForUser`) and returns it as JSON.
   Swap this for a redirect to your frontend with the token in a query
   param or fragment if you have a SPA.
5. Subsequent API calls send `Authorization: Bearer <token>` plus
   `x-tenant-id: <slug>`; `requireAuth` verifies both.

## Project layout

```
src/
  app.js                  Express app assembly (no listen — testable)
  server.js               Starts the app
  config/passport.js      Registers OAuth strategies
  controllers/authController.js   findOrCreateUser + token issuance (unit-testable, no HTTP)
  middleware/tenantResolver.js    Resolves req.tenant
  middleware/auth.js              Verifies JWT, enforces tenant match
  models/db.js             In-memory store (swap this for a real DB)
  models/Tenant.js         Tenant repository
  models/User.js           User repository (tenant-scoped)
  routes/auth.js           OAuth init + callback routes
  routes/tenant.js         Tenant CRUD (minimal)
  routes/user.js           Protected user routes
  utils/jwt.js             sign/verify
  utils/oauthState.js      Encodes tenant context into OAuth `state`
tests/
  unit/                    Repository, middleware, controller, util tests
  integration/             Full-app route tests via supertest
  helpers/setup.js         Test DB reset + tenant seeding helper
```

## Setup

```bash
npm install
cp .env.example .env
```

Fill in `.env`:
- `JWT_SECRET` / `SESSION_SECRET` — any random strings for local dev.
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` — from the
  [Google Cloud Console](https://console.cloud.google.com/apis/credentials).
  Set the authorized redirect URI to `http://localhost:3000/auth/google/callback`.
  This covers Gmail and any Google Workspace account.
- `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` — optional, from
  [GitHub OAuth Apps](https://github.com/settings/developers), same idea.

A provider is only registered if its client ID/secret are set, so you can
run with just Google configured.

```bash
npm run dev     # start with auto-reload
npm test        # run the test suite
npm run test:coverage
```

## Trying it locally

```bash
# 1. Create a tenant
curl -X POST localhost:3000/tenants -H 'Content-Type: application/json' \
  -d '{"name":"Acme Inc","slug":"acme"}'

# 2. Start login (opens in browser, not curl)
open "http://localhost:3000/auth/google?tenant=acme"

# 3. After the redirect, you get { token, user }. Use it:
curl localhost:3000/users/me -H "x-tenant-id: acme" -H "Authorization: Bearer <token>"
```

## Adding another provider

1. `npm install passport-<provider>`
2. Add a `passport.use('<provider>', new Strategy(...))` block in
   `src/config/passport.js`, following the Google/GitHub pattern: decode
   `state` for `tenantId`, map the provider's profile to
   `{providerId, email, displayName, avatarUrl}`, call `findOrCreateUser()`.
3. Add `'<provider>': { scope: [...] }` to `SUPPORTED_PROVIDERS` in
   `src/routes/auth.js`.

No other code needs to change — routing, tenant resolution, and JWT issuance
are provider-agnostic.

## Swapping the in-memory store for a real database

`src/models/db.js`, `Tenant.js`, and `User.js` are the only files that know
data is in-memory. Replace their internals with calls to your ORM/driver of
choice (Prisma, Sequelize, a raw driver, etc.) while keeping the same method
signatures (`create`, `findById`, `findByProviderId`, `findByEmail`, ...),
and nothing else in the app has to change.

## Notes / things to harden before production

- Tenant creation (`POST /tenants`) is wide open — gate it behind an admin
  role or invite flow.
- Add refresh tokens / token revocation if you need logout-everywhere or
  long-lived sessions.
- Add rate limiting on `/auth/*`.
- The OAuth `state` param here only carries `tenantId` — for CSRF
  protection in production, also include and verify a per-request nonce.
