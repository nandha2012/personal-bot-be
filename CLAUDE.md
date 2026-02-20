# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run start:dev       # Start with hot reload (development)
npm run build           # Compile TypeScript via NestJS CLI
npm run lint            # ESLint with auto-fix
npm run format          # Prettier format all src/ and test/ files

npm test                # Run all unit tests
npm run test:watch      # Unit tests in watch mode
npm run test:cov        # Unit tests with coverage report
npm run test:e2e        # End-to-end tests (test/jest-e2e.json)

# Run a single test file
npx jest src/auth/auth.service.spec.ts
```

## Architecture

The app is a NestJS backend that handles Google OAuth 2.0 and exposes Google Drive data to the frontend at `http://localhost:5173`.

**Module dependency chain:**

```
AppModule
 ├── ConfigModule (global, reads .env)
 ├── AuthModule  → exports AuthService
 └── DriveModule → imports AuthModule, injects AuthService
```

**Auth flow (`AuthModule`):**
- `GET /auth/google` — generates and redirects to Google OAuth consent URL
- `GET /auth/google/callback` — exchanges the `code` query param for tokens via `AuthService.getTokens()`, then redirects to `http://localhost:5173/success`
- `AuthService` wraps `google.auth.OAuth2` and reads credentials from `ConfigService` (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`)

**Drive flow (`DriveModule`):**
- `DriveService.listFiles(refreshToken)` calls the Drive v3 API using an OAuth client configured by `AuthService.getOAuthClient()`

## Environment

Requires a `.env` file (gitignored) with:
```
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://localhost:4000/auth/google/callback
```

`ConfigModule.forRoot({ isGlobal: true })` makes these available everywhere via `ConfigService`.

## Testing conventions

Unit tests use mocked providers — never the real `ConfigService` or dependent services. Pattern:
```typescript
{ provide: SomeDependency, useValue: { methodName: jest.fn() } }
```
