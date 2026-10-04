# Better Chat Testing

## Frameworks

- Angular frontend: Angular unit-test builder with Vitest.
- Backend and Socket.IO: Mocha with Chai assertions, the official `mongodb` driver and `socket.io-client`.
- E2E user workflows: Cypress, launched by an isolated Node.js harness.
- Concurrent two-user Socket.IO E2E: Playwright, retained for two simultaneous authenticated browser contexts.

Cypress is the course-aligned browser workflow runner. Playwright is retained only for the actual two-browser scenario: it keeps two independently authenticated users connected while checking immediate message delivery, typing/presence, and room isolation. Replacing that case with a single controlled browser would lose the current concurrent-user verification.

## Prerequisites

- Node.js and npm installed.
- MongoDB running at `mongodb://localhost:27017`.
- The test database is `betterchat_test`; normal development data in `betterchat` is not used by the automated suites.

## Commands

```powershell
npm run test:frontend
npm run test:backend
npm run test:migration
npm run test:cypress
npm run test:playwright
npm run test:e2e
npm run test:all
```

`npm test` remains the existing Angular test command.

## Coverage

The frontend suite uses Vitest, jsdom, Angular TestBed, and mocked API/socket dependencies. It covers session persistence, auth and role guards, login/register behavior, dashboard role UI, profile validation/update, groups/filtering/join requests, group and request views, admin actions, and chat history/send behavior.

The Mocha backend suite starts the real Express/Socket.IO server on port `3100`, seeds deterministic users/groups/channels in `betterchat_test`, and drops that database during setup and teardown. It covers registration and duplicate email conflicts, login, profile validation, profile-image persistence, authorization, minimum-age and ban rules, group requests and audit persistence, image upload validation/temp-file cleanup/metadata/broadcasting, Socket.IO authentication, same-room messaging, room isolation, authenticated sender identity, persistence, and presence events. Chai provides strict value assertions; Node's `assert.rejects` is retained only to assert expected asynchronous socket rejection.

The migration suite checks safe, idempotent bcrypt migration of legacy password records in a dedicated test database.

The Cypress suite starts the real backend against `betterchat_test` on port `3100` and Angular dev server on port `4201`. It tests registration, login/logout, protected routes, profile editing and decoded images, group membership approval, channel creation, group moderation, Super Admin access, regular-user denial, and mobile layout. The Playwright suite uses two simultaneous browser contexts to verify real-time messages both directions, typing/presence, room access, image delivery, sender avatars, and persisted messages after reload. Playwright creates the documented screenshots under `design/submission-screenshots/`; each harness cleans only image files referenced by its seeded test data, drops only `betterchat_test`, and stops only child processes it started.

Most recent completed run: Angular 39 passed; Mocha backend 20 passed; migration 1 passed; Cypress 5 passed; Playwright 7 passed; production build passed with configured size-budget warnings. The backend count includes a regression test proving an already-connected removed channel member immediately loses room access (no later broadcasts, typing, or sends), plus six focused additions for profile persistence/password hashing, authenticated Groups GET and disabled create, own-group admin scope, join approval/rejection persistence and authorization, channel creation/assignment/removal with socket access revocation, and Super Admin group-request approval.

No suite drops or clears the normal `betterchat` database. The backend, Cypress, and Playwright suites share `betterchat_test` and API port `3100`; `npm run test:e2e` runs Cypress then Playwright sequentially. Do not run them concurrently. E2E uses frontend port `4201`, so the normal frontend on `4200` is not used. Both E2E runners verify their required ports are free before seeding or dropping the test database.
