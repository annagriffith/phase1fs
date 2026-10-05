# Better Chat Testing

## Tools

- Angular frontend tests use Vitest and Angular TestBed.
- Express and Socket.IO integration tests use Mocha and Chai.
- Browser workflows use Cypress.

## Run

Start MongoDB at `mongodb://localhost:27017`, then run:

```powershell
npm run test:frontend
npm run test:backend
npm run test:e2e
npm run test:all
```

The backend and Cypress suites seed test passwords in the isolated database. Backend tests cover Socket.IO room delivery, isolation, messages, typing, presence, persistence, and membership revocation. Cypress checks login/logout, guarded pages, profile and image editing, groups, channel administration, chat images, roles, and mobile layout.

The automated suites use the separate `betterchat_test` database, API port `3100`, and frontend port `4201`. They check that the test ports are free before starting and remove only the test database afterward. The normal `betterchat` database and the static submission screenshots are not used or changed by the tests.

Latest verified run: 41 frontend tests, 20 backend tests, and 5 Cypress workflows (66 automated tests total); `npm run test:all` passed.

The normal user ID sent by the client is looked up in MongoDB for REST and Socket.IO requests; it identifies a requester but does not prove who is using the browser. The test database does not use normal account records. Password strings are compared directly in this course-scope implementation. See [Known Limitations](phase2.md#22-known-limitations).
