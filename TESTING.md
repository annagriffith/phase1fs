# Better Chat Testing

## Frameworks

- Angular frontend: Angular unit-test builder with Vitest.
- Backend and Socket.IO: Node.js built-in `node:test` with the official `mongodb` driver and `socket.io-client`.
- E2E: Playwright through the installed `playwright` package.

## Prerequisites

- Node.js and npm installed.
- MongoDB running at `mongodb://localhost:27017`.
- The test database is `betterchat_test`; normal development data in `betterchat` is not used by the automated suites.

## Commands

```powershell
npm run test:frontend
npm run test:backend
npm run test:migration
npm run test:e2e
npm run test:all
```

`npm test` remains the existing Angular test command.

## Coverage

The frontend suite uses Vitest, jsdom, Angular TestBed, and mocked API/socket dependencies. It covers session persistence, auth and role guards, login/register behavior, dashboard role UI, profile validation/update, groups/filtering/join requests, group and request views, admin actions, and chat history/send behavior.

The backend suite starts the real Express/Socket.IO server on port `3100`, seeds deterministic users/groups/channels in `betterchat_test`, and drops that database during setup and teardown. It covers registration and duplicate email conflicts, login, profile validation, profile-image persistence, authorization, minimum-age and ban rules, group requests and audit persistence, image upload validation/temp-file cleanup/metadata/broadcasting, Socket.IO authentication, same-room messaging, room isolation, authenticated sender identity, persistence, and presence events.

The migration suite checks safe, idempotent bcrypt migration of legacy password records in a dedicated test database.

The E2E suite starts the real backend against `betterchat_test` on port `3100` and Angular dev server on port `4201`. It uses real browser form entry/clicks, separate browser contexts, actual REST and Socket.IO integration, and UI assertions for registration, login/logout, protected routes, profile editing and decoded images, group membership approval, channel creation, group moderation, two-user chat, live typing, text/image persistence after refresh, and mobile viewport overflow. It writes runtime screenshots under `design/submission-screenshots/`, cleans only upload files referenced by its test database, drops only `betterchat_test`, and terminates only the child processes it spawned.

No suite drops or clears the normal `betterchat` database. The backend and E2E suites share `betterchat_test` and API port `3100`; do not run those suites concurrently. The E2E frontend port is `4201`, so the normal frontend on `4200` is not used.
