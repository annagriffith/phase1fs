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
npm run test:bootstrap
npm run test:backend
npm run test:e2e
npm run test:all
```

`npm test` remains the existing Angular test command.

## Coverage

The frontend suite checks session persistence and malformed-session cleanup, authentication and role guards, and registration validation.

The bootstrap suite checks creation from an empty `betterchat_test`, idempotent startup behavior, and preservation of an existing Super Admin.

The backend suite starts the real Express/Socket.IO server on port `3100`, seeds deterministic users/groups/channels in `betterchat_test`, and clears that database during teardown. It covers registration and duplicate email conflicts, login, profile validation, profile-image persistence, authorization, minimum-age and ban rules, group requests and audit persistence, image upload validation/metadata/broadcasting, Socket.IO room authorization, same-room messaging, room isolation, and presence events.

The E2E suite starts the real backend against `betterchat_test` and Angular dev server on port `4200`. It covers login, protected-route redirects, group navigation, and sending a chat message. It cleans the test database and terminates child processes after completion.

No suite drops or clears the normal `betterchat` database.
