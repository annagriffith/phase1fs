# Better Chat Testing

## Frameworks

- Angular frontend: Angular unit-test builder with Vitest.
- Backend and Socket.IO: Mocha with Chai assertions, the official `mongodb` driver and `socket.io-client`.
- E2E user workflows: Cypress, launched by an isolated Node.js harness.

Concurrent Socket.IO behavior is tested with Mocha and multiple `socket.io-client` connections supplying user IDs looked up by the server. The backend tests check room delivery/isolation, typing and presence, image broadcasts, and revocation while the sockets remain connected. Cypress covers browser workflows. The ID is client-supplied and spoofable; these tests verify database lookup and permission behavior, not proof of account ownership.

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
npm run test:e2e
npm run test:all
```

`npm test` remains the existing Angular test command.

## Coverage

The frontend suite uses Vitest, jsdom, Angular TestBed, and mocked API/socket dependencies. It covers session persistence, auth and role guards, login/register behavior, dashboard role UI, profile validation/update, groups/filtering/join requests, group and request views, admin actions, and chat history/send behavior.

The Mocha backend suite starts the real Express/Socket.IO server on port `3100`, seeds deterministic users/groups/channels in `betterchat_test`, and drops that database during setup and teardown. It covers registration and duplicate email conflicts, bcrypt login, profile validation, profile-image persistence, requester-ID lookup and database-backed authorization, minimum-age and ban rules, group requests and audit persistence, image upload validation/temp-file cleanup/metadata/broadcasting, Socket.IO user-ID lookup, same-room messaging, room isolation, database-derived sender fields, persistence, presence, and revocation. Chai provides strict value assertions; Node's `assert.rejects` is retained only to assert expected asynchronous socket rejection.

The migration suite checks safe, idempotent bcrypt migration of legacy password records in a dedicated test database.

The Cypress suite starts the real backend against `betterchat_test` on port `3100` and Angular dev server on port `4201`. It tests registration, login/logout, protected routes, profile editing and decoded images, group membership approval, channel creation, group moderation, Super Admin access, regular-user denial, and mobile layout. It refreshes the desktop/mobile captures under `design/submission-screenshots/`; the two-user chat screenshots use a second `socket.io-client` peer alongside the browser user. Socket requester IDs are client-supplied and spoofable.

Most recent completed run: Angular 38 passed; Mocha backend 20 passed; migration 1 passed; Cypress 5 passed. The backend suite includes a multi-socket regression proving removed members remain connected but cannot type/send/receive, peers receive one typing-off and one leave event, and unrelated rooms are unaffected. Requester IDs are client-supplied and spoofable; tests verify lookup and permission behavior, not proof of account ownership.

No suite drops or clears the normal `betterchat` database. The backend and Cypress suites use `betterchat_test` and API port `3100`; `npm run test:e2e` runs Cypress. Cypress uses frontend port `4201`, so the normal frontend on `4200` is not used. Runners verify required test ports are free before seeding or dropping the test database. The migration suite uses its separate isolated `betterchat_password_migration_test` database.
