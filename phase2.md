# Better Chat - Phase 2

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Technology Stack](#2-technology-stack)
3. [Architecture](#3-architecture)
4. [Repository Structure](#4-repository-structure)
5. [Version Control](#5-version-control)
6. [Angular Architecture](#6-angular-architecture)
7. [Roles and Permissions](#7-roles-and-permissions)
8. [MongoDB Data Structures](#8-mongodb-data-structures)
9. [REST API](#9-rest-api)
10. [Socket.IO API](#10-socketio-api)
11. [Image Support](#11-image-support)
12. [Validation and Error Handling](#12-validation-and-error-handling)
13. [Authentication and Authorization](#13-authentication-and-authorization)
14. [Real-Time Chat Workflow](#14-real-time-chat-workflow)
15. [Testing](#15-testing)
16. [Installation and Running](#16-installation-and-running)
17. [Current Initialization](#17-current-initialization)
18. [Phase 2 Functional Requirements](#18-phase-2-functional-requirements)
19. [Current Screens and Storyboards](#19-current-screens-and-storyboards)
20. [Phase 1 to Phase 2](#20-phase-1-to-phase-2)
21. [Security and Design Considerations](#21-security-and-design-considerations)
22. [Known Limitations](#22-known-limitations)

## 1. Project Overview

Better Chat is a campus-style community and channel chat application for the 3813ICT Full Stack Development assessment. Phase 2 continues the existing Phase 1 Angular and Express application. It does not create a separate application or replace the existing group, moderation, request, and administration workflows.

Users can register, log in, maintain a profile, discover groups, request membership, access channels, and participate in real-time text and image chat. Group-specific administrators manage membership, requests, channels, and moderation. The Super Admin reviews system-level requests and audit information.

Phase 1 provided the Angular application, REST API, role rules, group workflows, and JSON persistence. Phase 2 migrated normal persistence to MongoDB, added validation and safer errors, added Socket.IO rooms and persistent messages, added image messages, improved the Angular UI, and added automated tests.

## 2. Technology Stack

Versions below are taken from `package.json`.

| Technology | Version or source | Use |
| --- | --- | --- |
| Angular | `^22.0.0` | Standalone frontend application |
| TypeScript | `~6.0.2` | Angular source language |
| Express | `^5.2.1` | REST API and controlled image route |
| Node.js | Runtime; tested with the local Node installation | Backend runtime and Cypress isolation harness |
| MongoDB driver | `^7.6.0` | Official Node.js driver for database access |
| MongoDB | Local server at `mongodb://localhost:27017` | Persistent application data |
| Socket.IO | `^4.8.3` | Real-time server rooms and events |
| socket.io-client | `^4.8.3` | Angular real-time client |
| Multer | `^2.4.0` | Multipart image upload parsing |
| dotenv | `^18.0.3` | Optional `.env` configuration |
| Vitest | `^4.1.11` | Angular test runner through the Angular unit-test builder |
| Mocha / Chai | `^11.8.0` / `^4.5.0` | Backend and migration test runner/assertions |
| Cypress | `^16.1.1` | Browser E2E for sequential user workflows |
| Playwright | `^1.63.0` | Concurrent-browser E2E for simultaneous two-user chat |

MongoDB access uses the official `mongodb` package. Mongoose is not used.

## 3. Architecture

```text
+-----------------------+
| Angular 22 client     |
| Pages, services,      |
| guards and signals    |
+-----------+-----------+
            |
            | REST HTTP and Socket.IO
            v
+-----------------------+
| Node.js + Express     |
| REST routes, upload   |
| validation and auth   |
+-----------+-----------+
            |
            v
+-----------------------+       +-------------------------+
| MongoDB betterchat   |       | server/uploads/        |
| users, groups,       |       | generated image files  |
| requests, messages  |       +-------------------------+
+-----------------------+
```

Angular uses `ApiService` for REST calls and `SocketService` for Socket.IO. Express keeps the Phase 1 endpoint paths and response shapes where practical. MongoDB stores application records and image metadata. Uploaded image bytes remain in the controlled `server/uploads/` directory; only their generated URL and metadata are stored in MongoDB.

The server starts one HTTP server. Express handles REST and static `/uploads/...` requests, while Socket.IO is attached to the same HTTP server and uses channel rooms named `channel:<groupId>:<channelId>`.

## 4. Repository Structure

```text
src/app/                 Angular pages, models, services, guards and shell
src/app/pages/           Login, dashboard, groups, administration and chat pages
src/app/services/        API, session and Socket.IO services
src/app/models/          User, group, channel, request and audit interfaces
server/                  Express server and MongoDB-backed runtime modules
server/data/data.json    Legacy Phase 1 migration source; stored user passwords are bcrypt hashes
server/uploads/          Runtime-generated image files, ignored by Git
cypress/                 Cypress sequential browser workflow specs
test/                    Mocha backend/migration tests and Playwright concurrent-user E2E
cypress.config.cjs       Cypress browser-run configuration
TESTING.md               Test framework and command notes
phase2.md               Phase 2 technical documentation
```

## 5. Version Control

Development was divided into genuine incremental commits for MongoDB setup, persistence migration, validation/security, Socket.IO chat, image chat, UI/accessibility, automated testing, and final audit/documentation. The current history can be inspected with `git log --oneline`; no backdated or fabricated commits were created.

## 6. Angular Architecture

The Angular application uses standalone components and route configuration in `src/app/app.routes.ts`.

| Component or service | File | Responsibility |
| --- | --- | --- |
| LoginPage | `src/app/pages/login/login.page.ts` | Login form, client validation, session creation, error display |
| RegisterPage | `src/app/pages/register/register.page.ts` | Registration form and client validation |
| DashboardPage | `src/app/pages/dashboard.page.ts` | User landing page, groups, request summaries, admin overview |
| GroupsPage | `src/app/pages/groups/groups.page.ts` | Search groups, membership state, join requests, channel proposals |
| GroupOverviewPage | `src/app/pages/group-overview/group-overview.page.ts` | Group details, channels, reports, ban requests |
| RequestGroupPage | `src/app/pages/request-group.page.ts` | New group request form |
| RequestsPage | `src/app/pages/requests.page.ts` | Current user's request history and filtering |
| ProfilePage | `src/app/pages/profile/profile.page.ts` | Private profile display and update |
| GroupAdminPage | `src/app/pages/group-admin.page.ts` | Group settings, members, requests, moderation, channels |
| AdminGroupRequestsPage | `src/app/pages/admin-group-requests.page.ts` | Super Admin group-request review |
| SuperAdminPage | `src/app/pages/super-admin/super-admin.page.ts` | Users, reports, deletion workflows, audit log |
| ChatRoomPage | `src/app/pages/chat-room/chat-room.page.ts` | Real-time text/image history, composer, presence notifications |
| AuthenticatedShellComponent | `src/app/authenticated-shell.component.ts` | Shared authenticated navigation and role-aware links |
| ApiService | `src/app/services/api.service.ts` | HTTP API methods; requests receive bearer auth through the shared interceptor |
| SessionService | `src/app/services/session.service.ts` | Password-free `currentUser` and JWT token localStorage session handling |
| Auth interceptor | `src/app/services/auth.interceptor.ts` | Adds `Authorization: Bearer <token>` to API calls |
| SocketService | `src/app/services/socket.service.ts` | JWT-authenticated socket connection, room actions, observables, listener cleanup |
| authGuard | `src/app/auth.guard.ts` | Requires a local current user |
| roleGuard | `src/app/auth.guard.ts` | Checks required route roles |
| groupAdminGuard | `src/app/auth.guard.ts` | Checks group-specific `adminIds` through the API |

Signals are used for page state such as messages, groups, errors, loading, and pending counts. `computed` is used for derived dashboard/group state. The chat page uses `Subscription` cleanup in `ngOnDestroy` and disconnects its socket when leaving.

### Routes

| Route | Component | Guards |
| --- | --- | --- |
| `/` | Login or Dashboard | `rootGuard` validates an existing token-backed session; unauthenticated visitors go to Login |
| `/login` | LoginPage | None |
| `/register` | RegisterPage | None |
| `/dashboard` | DashboardPage | `authGuard` |
| `/profile` | ProfilePage | `authGuard` |
| `/groups` | GroupsPage | `authGuard` |
| `/groups/:groupId` | GroupOverviewPage | `authGuard` |
| `/request-group` | RequestGroupPage | `authGuard` |
| `/requests` | RequestsPage | `authGuard` |
| `/group-admin/:groupId` | GroupAdminPage | `authGuard`, `groupAdminGuard` |
| `/admin/group-requests` | AdminGroupRequestsPage | `authGuard`, `roleGuard` (`superAdmin`) |
| `/super-admin` | SuperAdminPage | `authGuard`, `roleGuard` (`superAdmin`) |
| `/chat-room/:groupId/:channelId` | ChatRoomPage | `authGuard` |
| `**` | Redirect to `/login` | None |

## 7. Roles and Permissions

- **Regular User:** Can register, log in, edit their own profile, browse groups, request membership, request groups, propose channels, report eligible members, submit ban/account-deletion requests where allowed, and access authorized channels.
- **Group Admin:** Not a global role. A user is a Group Admin only when their ID appears in that group's `adminIds`. They can manage that group's members, settings, requests, channels, reports, and bans.
- **Super Admin:** The global user whose `role` is `superAdmin`. Super Admin routes review group creation, account deletion, group deletion, user reports, users, banned emails, and audit logs.

Important rules include:

- A user must be a member of a group/channel to access its protected details or chat.
- Current age is derived from `dateOfBirth` before a join request can succeed and again before approval. Legacy MongoDB records with only the old Phase 1 `age` field are normalized to a compatible date on read.
- A banned group user cannot rejoin that group.
- Group admins can promote and demote admins in their own group.
- The final group admin cannot be removed or demoted.
- A requester cannot approve their own relevant channel or moderation request where the existing workflow prohibits it.
- Group and account deletion are request-based workflows requiring the appropriate administrator.
- Backend authorization is enforced independently of Angular guards.

## 8. MongoDB Data Structures

The database name defaults to `betterchat`, configurable with `MONGODB_DB`. Startup initializes these collections in `server/mongo-store.js` and `server/chat-socket.js`.

### `users`

Purpose: user accounts and authentication/profile data.

| Field | Type | Notes |
| --- | --- | --- |
| `id` | number | Preserved Phase 1 numeric ID; unique |
| `email` | string | Lowercase login email; unique |
| `password` | string | bcryptjs password hash; raw passwords are never stored |
| `firstName`, `lastName` | string | Profile/display fields |
| `dateOfBirth` | string (`YYYY-MM-DD`) | Canonical birth date; current age is derived for age restrictions |
| `role` | string | `user` or `superAdmin` |
| `banned` | boolean | Global banned flag |
| `profileImageUrl` | string, optional | Generated `/uploads/...` URL for the user's profile image |

Indexes: unique `id`, unique `email`, and a partial unique `role` index allowing only one document with `role: "superAdmin"`.

### `groups`

Purpose: group settings and relationships.

Fields include numeric `id`, `name`, `description`, `minimumAge`, `themeColor`, `memberIds`, `adminIds`, `channelIds`, and `bannedUserIds`. Relationship arrays contain numeric user or channel IDs. Index: unique `id`.

### `channels`

Purpose: channels belonging to groups.

Fields include numeric `id`, numeric `groupId`, `name`, `description`, and numeric `memberIds`. Indexes: unique `id`, `groupId`.

### `requests`

Purpose: approval workflows.

`type` values currently include `createGroup`, `joinGroup`, `createChannel`, `banMember`, `userReport`, `deleteUser`, and `deleteGroup`. Other fields are conditional, including `requesterId`, `groupId`, `targetUserId`, `proposedName`, `description`, `reason`, `message`, `status`, review fields, and timestamps. Indexes: unique `id`, and `{ type, status, groupId }`.

### `auditLogs`

Purpose: history of important profile, group, channel, membership, moderation, and deletion actions.

Fields include numeric `id`, `action`, `actorUserId`, `targetType`, `targetId`, `details`, and ISO `createdAt`. Indexes: unique `id`, `createdAt` descending.

### `bannedEmails`

Purpose: prevents permanently deleted account emails from being registered again.

Each document contains `{ "email": "blocked@example.test" }`. Index: unique `email`.

### `chatMessages`

Purpose: persistent text and image message metadata.

| Field | Type | Notes |
| --- | --- | --- |
| `id` | number | Numeric message ID; unique |
| `groupId`, `channelId` | number | Numeric relationship IDs |
| `senderId` | number | User ID from server-side session/socket auth |
| `senderName` | string | Server-derived display name |
| `senderProfileImageUrl` | string, optional | Sender's persisted profile image URL |
| `type` | string | `text` or `image` |
| `content` | string | Text content or image URL |
| `imageUrl` | string | Present for image messages |
| `caption` | string | Optional image caption |
| `mimeType` | string | Present for image messages |
| `createdAt` | string | ISO timestamp |

Indexes: unique `id`, and `{ groupId, channelId, createdAt }` for channel history.

Representative image document:

```json
{
  "id": 42,
  "groupId": 10,
  "channelId": 10,
  "senderId": 3,
  "senderName": "Example Member",
  "type": "image",
  "content": "/uploads/generated-file.png",
  "imageUrl": "/uploads/generated-file.png",
  "caption": "Example image",
  "mimeType": "image/png",
  "createdAt": "2026-09-24T00:00:00.000Z"
}
```

## 9. REST API

Protected requests use `Authorization: Bearer <token>`. The signed token contains the numeric user ID as its subject. Express verifies its signature and expiry, then loads the current account from MongoDB for every request. Client-provided `x-user-id`, `requesterId`, or role values are not authentication and do not establish identity. Password hashes are omitted from user responses.

### Endpoint inventory

| Method | Endpoint | Authentication/role | Purpose |
| --- | --- | --- | --- |
| GET | `/api/test` | Public | Health check |
| POST | `/api/login` | Public | Log in |
| POST | `/api/register` | Public | Register a regular user |
| GET | `/api/users/:userId/profile` | Same user | Read private profile |
| PUT | `/api/users/:userId/profile` | Same user | Update private profile |
| GET | `/api/groups` | Bearer token | List groups |
| POST | `/api/groups` | Bearer token; returns 405 | Direct group creation is disabled |
| DELETE | `/api/groups/:groupId/members/:userId` | Group Admin | Remove group member |
| GET | `/api/groups/my/:userId` | Same user | List user's groups |
| GET | `/api/groups/:groupId` | Member, Group Admin, or Super Admin | Group details |
| POST | `/api/groups/:groupId/join-request` | Authenticated user | Request group membership |
| GET | `/api/requests/user/:userId` | Same user | User request history |
| GET | `/api/groups/:groupId/join-requests` | Group Admin | Pending join requests |
| POST | `/api/groups/:groupId/join-requests/:requestId/approve` | Group Admin | Approve join request |
| POST | `/api/groups/:groupId/join-requests/:requestId/reject` | Group Admin | Reject join request |
| POST | `/api/requests/group` | Authenticated user | Submit group creation request |
| GET | `/api/admin/group-requests` | Super Admin | List pending group requests |
| POST | `/api/admin/group-requests/:requestId/approve` | Super Admin | Approve group request and create group |
| POST | `/api/admin/group-requests/:requestId/reject` | Super Admin | Reject group request |
| PUT | `/api/groups/:groupId` | Group Admin | Update group settings |
| POST | `/api/groups/:groupId/admins/:userId/promote` | Group Admin | Promote member |
| POST | `/api/groups/:groupId/admins/:userId/demote` | Group Admin | Demote admin, unless final admin |
| GET | `/api/groups/:groupId/channels` | Group member | List group channels |
| GET | `/api/groups/:groupId/channels/:channelId` | Channel member | Channel details and users |
| POST | `/api/groups/:groupId/channel-requests` | Group member | Propose a channel |
| GET | `/api/groups/:groupId/channel-requests` | Group Admin | List channel proposals |
| POST | `/api/groups/:groupId/channel-requests/:requestId/approve` | Group Admin | Approve channel proposal |
| POST | `/api/groups/:groupId/channel-requests/:requestId/reject` | Group Admin | Reject channel proposal |
| POST | `/api/groups/:groupId/channels` | Group Admin | Create channel directly |
| PUT | `/api/groups/:groupId/channels/:channelId` | Group Admin | Edit channel |
| DELETE | `/api/groups/:groupId/channels/:channelId` | Group Admin | Delete channel |
| POST | `/api/groups/:groupId/channels/:channelId/members/:userId` | Group Admin | Add channel member |
| DELETE | `/api/groups/:groupId/channels/:channelId/members/:userId` | Group Admin | Remove channel member |
| POST | `/api/groups/:groupId/ban-requests` | Group member | Submit ban request |
| GET | `/api/groups/:groupId/ban-requests` | Group Admin | List pending ban requests |
| POST | `/api/groups/:groupId/ban-requests/:requestId/approve` | Group Admin | Approve permanent group ban |
| POST | `/api/groups/:groupId/ban-requests/:requestId/reject` | Group Admin | Reject ban request |
| POST | `/api/groups/:groupId/reports` | Group member | Report another member |
| GET | `/api/groups/:groupId/reports` | Group Admin | List group reports |
| POST | `/api/groups/:groupId/reports/:requestId/approve` | Group Admin | Approve group report |
| POST | `/api/groups/:groupId/reports/:requestId/reject` | Group Admin | Reject group report |
| GET | `/api/admin/user-reports` | Super Admin | List system-level reports |
| POST | `/api/admin/user-reports/:requestId/review` | Super Admin | Review report |
| POST | `/api/groups/:groupId/delete-user-requests` | Group Admin | Request account deletion |
| GET | `/api/admin/delete-user-requests` | Super Admin | List account deletion requests |
| POST | `/api/admin/delete-user-requests/:requestId/approve` | Super Admin | Approve account deletion |
| POST | `/api/admin/delete-user-requests/:requestId/reject` | Super Admin | Reject account deletion |
| POST | `/api/groups/:groupId/delete-requests` | Group Admin | Request group deletion |
| GET | `/api/admin/delete-group-requests` | Super Admin | List group deletion requests |
| POST | `/api/admin/delete-group-requests/:requestId/approve` | Super Admin | Approve group deletion |
| POST | `/api/admin/delete-group-requests/:requestId/reject` | Super Admin | Reject group deletion |
| GET | `/api/admin/users` | Super Admin | List users and memberships |
| GET | `/api/admin/audit-logs` | Super Admin | List audit logs |
| GET | `/api/admin/banned-emails` | Super Admin | List blocked emails |
| POST | `/api/chat/images` | Authorized channel member | Upload and broadcast an image message |
| POST | `/api/users/:userId/profile-image` | Same user | Upload and persist a profile image |
| GET | `/uploads/:generatedFilename` | Public static file route | Serve a generated uploaded image |

### Request and response conventions

JSON mutation bodies use the fields shown by the route purpose. Group requests use `proposedName`, `description`, `minimumAge`, `themeColor`, and optional `message`. Channel mutations use `name` and `description`. Moderation/rejection requests use `reason` or `rejectionReason` as appropriate. Chat image uploads use multipart fields `image`, `groupId`, `channelId`, and optional `caption`; profile image uploads use multipart field `image`.

The inventory above lists every current API route with its general purpose and authorization. It is a high-level inventory rather than a complete per-route contract: rows do not separately enumerate all path/query parameters, exact JSON schemas, success response shapes, and route-specific error responses. These general conventions are not a substitute for those missing route-by-route details. `POST /api/groups` returns `405 Method Not Allowed`.

Normal success responses are `200`; creation responses are commonly `201`. Common errors are:

- `400`: invalid IDs, blank/oversized fields, invalid age, invalid color, unsupported image, or malformed request.
- `401`: bearer authentication is missing, invalid, expired, or refers to a deleted account.
- `403`: the authenticated account is banned or lacks the required role, membership, or permission.
- `404`: group, channel, user, request, or endpoint is missing.
- `409`: duplicate email, duplicate pending request, or already-reviewed request.
- `413`: image exceeds 5 MB.
- `500`: unexpected server/database failure; the browser receives a safe message.

Examples include `Email is already registered.`, `User is below the minimum age for this group.`, `Group Admin access required.`, `The final group admin cannot be demoted.`, and `Image must be smaller than 5 MB.`

## 10. Socket.IO API

Socket.IO is attached to the same HTTP server as Express. The room format is `channel:<groupId>:<channelId>`.

| Event | Direction | Payload | Purpose |
| --- | --- | --- | --- |
| `connect` | Server -> Client (Socket.IO lifecycle) | None | Socket.IO connection established after server handshake authentication |
| `connect_error` | Server -> Client (Socket.IO lifecycle) | Error | Connection/authentication failure |
| `join-channel` | Client -> Server | `{ groupId, channelId }` plus acknowledgement | Authorize and join a channel room; return history |
| `channel-history` | Server -> Client | Array of message documents | Latest 100 messages in chronological order |
| `user-joined` | Server -> Room | `{ userId, userName, groupId, channelId }` | Notify existing room members |
| `typing` | Client -> Server | `{ isTyping }` plus optional acknowledgement | Update the authenticated sender's typing status in the active channel |
| `user-typing` | Server -> Room | `{ userId, userName, groupId, channelId, isTyping }` | Show or clear another channel member's typing indicator |
| `send-message` | Client -> Server | `{ type: "text", content }` plus acknowledgement | Validate, persist, and broadcast text |
| `chat-message` | Server -> Room | Text or image message document | Deliver a completed message to room members |
| `leave-channel` | Client -> Server | Optional acknowledgement | Leave active room and notify others |
| `user-left` | Server -> Room | `{ userId, userName, groupId, channelId }` | Notify room members of leave/disconnect |
| `socket-error` | Server -> Client | `{ code, message }` | User-friendly socket error |
| `disconnect` | Socket lifecycle | None | Server handles leave notification |

The client sends its signed JWT in `socket.handshake.auth.token`. Socket.IO verifies the token signature and loads the current account from MongoDB before accepting the connection. Channel membership is then checked before joining. Sender identity is derived from the authenticated socket, not message payload fields. Text messages are validated and stored before `chat-message` is emitted. Image messages are uploaded through authenticated REST, stored, and emitted through the same `chat-message` room event. Users in unrelated rooms do not receive the event.

## 11. Image Support

1. Angular validates the selected file type and 5 MB size limit for profile images and chat images.
2. `ApiService.uploadChatImage` sends multipart form data to `POST /api/chat/images`.
3. Multer checks the declared MIME type and writes a temporary generated UUID filename under `server/uploads/`.
4. The server validates IDs, caption, authenticated user, group/channel membership, and ban rules.
5. The server checks the actual file signature for JPEG, PNG, GIF, or WebP rather than trusting the browser MIME type alone.
6. The file is renamed to a generated UUID with the detected safe extension; rejected temporary files are removed.
7. MongoDB stores an `image` message document with the generated `/uploads/...` URL and metadata.
8. Socket.IO broadcasts the completed message to the existing channel room.
9. Angular resolves relative image URLs against the selected API origin, and renders bounded dimensions, alt text, caption support, and an unavailable-image fallback.

Profile images use the same secure upload path. The generated URL is stored on the user document, shown on the Profile page, returned in authorized channel-user data, and included beside chat messages as `senderProfileImageUrl`.

The upload route exposes only `/uploads`, not the whole server directory. Failed uploads are deleted where practical. Runtime upload files are ignored by Git.

## 12. Validation and Error Handling

### Client-side

Angular checks registration, login, profile, group, channel, moderation, chat, and image fields before requests. Examples include email presence/shape, ages from 1 to 120, passwords from 8 to 128 characters, non-blank names/descriptions, 1000-character text messages, 500-character reasons/captions, and supported image types under 5 MB.

### Server-side

Express remains authoritative. It trims and bounds text, validates email, age, colors, IDs, request reasons, channel/group fields, and image signatures. It rechecks authorization from MongoDB-backed state rather than trusting frontend role or identity values. Unexpected failures are logged server-side while safe JSON messages are returned.

## 13. Authentication and Authorization

Login finds the normalized email in MongoDB and uses `bcryptjs.compare` against the stored hash. Successful login returns `{ user, token }`; the token is an HS256 JWT with the user ID subject, an issuer, and an eight-hour expiration. `SessionService` stores the password-free user and token in localStorage. Registration and profile password changes hash through the same bcrypt helper.

`JWT_SECRET` must be configured as an environment variable with at least 32 characters. The server fails startup clearly if it is missing or too short. `.env.example` contains only a placeholder; set a private random value in ignored `.env` for local development. Do not use the example value as a production secret.

Reusable Express middleware verifies bearer tokens, obtains the subject, reloads that account from MongoDB, and attaches the verified user to the request. Only health, login, and registration are public. Every other `/api` route requires a valid token. Existing authorization remains separate: Super Admin operations check the database user's role, Group Admin operations check the current group's `adminIds`, and profile routes enforce that the authenticated user matches the target ID. Angular guards improve navigation UX only; backend checks are authoritative. Logout removes the user and token and disconnects the active chat socket.

Socket.IO uses the same JWT secret and token verification rules. Socket identity is loaded from MongoDB at connection time, and sender fields are generated from that authenticated account. Passwords are stored with bcryptjs using 12 rounds, not plaintext or a general-purpose fast hash.

Existing Phase 2 databases may still have plaintext password values. Before using the new login flow against an existing development database, set `MONGODB_DB` to the intended database and run `npm run migrate:passwords`. The script hashes only values that do not already match bcrypt format, prints counts only, and is safe to rerun. It refuses database names that look like test databases unless `--allow-test-database` is explicitly supplied. This change has not run the migration against the normal development database.

The combined `npm start` development launcher creates a private, random JWT secret for that API process when `.env` does not define one; this development-only secret is not persisted and sessions end when the API restarts. For a stable local session secret, add a random `JWT_SECRET` to ignored `.env`. Running `npm run start:api` directly requires that value to be configured.

## 14. Real-Time Chat Workflow

```text
User types text
  -> ChatRoomPage
  -> SocketService
  -> Socket.IO server
  -> authorization and validation
  -> chatMessages insert in MongoDB
  -> channel room broadcast
  -> other authorized users receive chat-message
```

When a user joins, the server checks access, joins the room, queries up to 100 messages from MongoDB, reverses them into chronological order, and emits `channel-history`. This history remains after Node restarts because message documents are persisted in MongoDB. Image messages follow the REST upload flow before using the same room broadcast.

## 15. Testing

| Test area | Test file | What is tested |
| --- | --- | --- |
| Angular frontend | `src/app/app.spec.ts` | App shell and router outlet |
| Session service | `src/app/services/session.service.spec.ts` | Session storage and malformed-session cleanup |
| Guards | `src/app/auth.guard.spec.ts` | Authentication and role redirects |
| Angular component behavior | `src/app/frontend-pages.spec.ts` | TestBed DOM rendering/interactions for login, dashboard roles, profile, groups, requests, group administration, Super Admin, and chat |
| Auth interceptor | `src/app/services/auth.interceptor.spec.ts` | Bearer token on local API ports 3000/3100 and exclusion of unrelated hosts |
| Registration behavior | `src/app/pages/register/register.page.spec.ts` | Required controls, validation, registration success/navigation, and duplicate-account errors |
| Password migration | `test/password-migration.test.js` | Mocha/Chai: legacy hashing, preservation of existing hashes, count-only output, rerun safety |
| Backend REST/MongoDB | `test/backend.test.js` | 20 Mocha/Chai integration cases: registration/password hashes, JWT authorization, profile isolation and persisted updates, Groups GET/405, group-admin scope, membership approval/rejection state, channel CRUD/member access, already-connected socket revocation after channel removal, Super Admin group approval, age/bans, requests/audit, uploads, and Socket.IO persistence/isolation |
| Image upload | `test/backend.test.js` | Invalid, oversized, unauthorized, valid metadata and file cleanup |
| Socket.IO | `test/backend.test.js` | JWT socket auth, missing/tampered token rejection, authenticated sender identity, room join, delivery, isolation, persistence, presence |
| Cypress E2E | `cypress/e2e/workflows.cy.js` | 5 real-browser workflows: registration/auth/logout/route protection, profile/image decoding, group membership, channel creation, moderation, role authorization, mobile layout |
| Playwright E2E | `test/e2e.test.js` | 7 real-browser workflows including two-context chat, typing/presence, room access, text/image delivery, avatar decoding, and persistence after reload |

Commands actually configured in `package.json`:

```powershell
npm test
npm run test:frontend
npm run test:backend
npm run test:migration
npm run test:cypress
npm run test:playwright
npm run test:e2e
npm run test:all
npm run build
```

Backend, Cypress, and Playwright suites use `betterchat_test`, seed deterministic records with bcrypt hashes, use test-only JWT secrets, and drop only that test database during teardown. They use API port 3100; Cypress and Playwright use frontend port 4201. The aggregate command runs them sequentially and runners verify isolated ports are free before seeding. The migration suite uses a separate `betterchat_password_migration_test` database and explicitly opts into test mode. No automated suite is configured to use the normal `betterchat` database. The most recent run passed frontend 39, backend 20, migration 1, Cypress 5, and Playwright 7 tests; `npm run build` passed with size-budget warnings. Run `npm run test:all` when ports 3100 and 4201 are free.

## 16. Installation and Running

### Prerequisites

- Node.js and npm.
- MongoDB running at `mongodb://localhost:27017`.

### Install and configure

```powershell
npm install
```

Optional `.env` values are:

```text
MONGODB_URI=mongodb://localhost:27017
MONGODB_DB=betterchat
```

The repository provides `.env.example`; `.env` is ignored by Git.

### Migrate Phase 1 data

The legacy JSON source remains at `server/data/data.json` for the explicit Phase 1 import workflow. Its user password fields are bcrypt hashes, so importing does not require plaintext credentials:

```powershell
npm run migrate
```

The migration preserves numeric IDs and is rerunnable: source documents replace matching MongoDB documents with the same numeric ID, and records absent from the JSON source are not deleted. Banned email addresses are upserted by email.

### Run

```powershell
npm start
```

Or start separately:

```powershell
npm run start:api
npm run start:frontend
```

The backend normally uses `http://localhost:3000`; Angular normally uses `http://localhost:4200`. The server also accepts a `PORT` environment variable for isolated test startup.

## 17. Current Initialization

The application starts with the existing MongoDB data configured by `MONGODB_DB`. Opening `/` follows the normal session flow: a valid JWT session is sent to the Dashboard, while a missing or invalid session is sent to Login. Super Admin accounts are existing database records; the application does not create administrator accounts automatically during startup.

## 18. Phase 2 Functional Requirements

| Area | Implemented behavior |
| --- | --- |
| Accounts | Registration, login, logout, private profile updates |
| Groups | Browse, request creation, Super Admin approval, membership |
| Age | Minimum-age validation during join and approval |
| Group Admin | Group-specific settings, members, requests, channels, promotions, demotions |
| Super Admin | Group requests, reports, deletion workflows, users, audit logs, banned emails |
| Channels | Proposals, direct admin creation, editing, deletion, member assignment |
| Moderation | Reports, permanent group bans, account deletion requests |
| Persistence | MongoDB collections and official driver; JSON retained as backup/reference |
| Text chat | Socket.IO rooms, validation, MongoDB history, join/leave events |
| Images | Profile images plus validated multipart image messages, local generated files, MongoDB metadata, and room broadcast |
| Validation | Angular UX checks plus authoritative server checks |
| Automated tests | Angular/Vitest, Mocha/Chai backend integration, Cypress browser workflows, and Playwright concurrent-user E2E |

## 19. Current Screens and Storyboards

| Screen | User | Purpose | Major actions |
| --- | --- | --- | --- |
| Login | All users | Authenticate | Sign in, navigate to registration |
| Register | New users | Create account | Enter profile, age, password |
| Dashboard | Authenticated users | Workspace summary | View groups/requests or admin actions |
| Groups | Authenticated users | Discover groups | Search, join, request group, open channels |
| Group Overview | Group members | View one group | Open channels, report/ban eligible members |
| Request Group | Authenticated users | Propose a group | Submit details for review |
| Requests | Authenticated users | Track own requests | Filter request history |
| Group Admin | Group Admins | Manage one group | Members, requests, channels, moderation |
| Super Admin | Super Admin | Manage system requests | Users, reports, deletions, audit logs |
| Chat Room | Authorized channel members | Real-time conversation | Read history, send text, attach image |

The original Phase 1 design boards remain at `design/storyboards/sb.png` and `design/desktop/11.png`, `design/desktop/22.png`, and `design/desktop/33.png`. Revised implemented flows are documented in [design/storyboards/phase2-current-flows.md](design/storyboards/phase2-current-flows.md). Real Chromium screenshots captured by `test/e2e.test.js` are stored in `design/submission-screenshots/` at the Playwright desktop viewport. They use the isolated seeded test application, not the live database.

| Runtime screen/state | Capture |
| --- | --- |
| Login | [01-login.png](design/submission-screenshots/01-login.png) |
| Registration | [02-registration.png](design/submission-screenshots/02-registration.png) |
| Dashboard | [03-dashboard.png](design/submission-screenshots/03-dashboard.png) |
| Groups | [04-groups.png](design/submission-screenshots/04-groups.png) |
| Group overview and channels | [05-group-overview.png](design/submission-screenshots/05-group-overview.png) |
| Chat typing and live members | [06-chat-typing-live-members.png](design/submission-screenshots/06-chat-typing-live-members.png) |
| Two-user text chat | [07-chat-two-user-text.png](design/submission-screenshots/07-chat-two-user-text.png) |
| Profile and image | [08-profile.png](design/submission-screenshots/08-profile.png) |
| Group Admin and channel controls | [09-group-admin.png](design/submission-screenshots/09-group-admin.png) |
| Group moderation | [10-group-admin-moderation.png](design/submission-screenshots/10-group-admin-moderation.png) |
| Chat image and sender avatar | [11-chat-image-and-avatar.png](design/submission-screenshots/11-chat-image-and-avatar.png) |
| Super Admin | [12-super-admin.png](design/submission-screenshots/12-super-admin.png) |

Mobile viewport captures (390 x 844) also verify no document-level horizontal overflow on login, dashboard, groups, and chat:

| Mobile screen | Capture |
| --- | --- |
| Login | [mobile-01-login.png](design/submission-screenshots/mobile-01-login.png) |
| Dashboard | [mobile-02-dashboard.png](design/submission-screenshots/mobile-02-dashboard.png) |
| Groups | [mobile-03-groups.png](design/submission-screenshots/mobile-03-groups.png) |
| Chat and live members | [mobile-04-chat.png](design/submission-screenshots/mobile-04-chat.png) |

## 20. Phase 1 to Phase 2

| Area | Phase 1 | Phase 2 |
| --- | --- | --- |
| Persistence | Legacy import source `server/data/data.json` | MongoDB `betterchat`; imported passwords remain bcrypt hashes |
| Chat | Prototype/local interface | Socket.IO rooms, persistent text history, presence events |
| Images | Not implemented | Validated image messages and controlled local upload storage |
| Validation | Basic workflow checks | Client and server validation with safe error responses |
| Testing | Basic Angular tests | Angular/Vitest, Mocha/Chai backend integration, Cypress workflows, and retained Playwright concurrent-user E2E |
| UI | Initial Angular interface | Responsive, accessible navigation and chat polish |

## 21. Security and Design Considerations

- Server-side authorization is used for REST and Socket.IO access.
- Input lengths, IDs, ages, colors, reasons, captions, and messages are bounded.
- Email uniqueness is enforced in application logic and by a MongoDB unique index.
- Image uploads restrict MIME type, actual signatures, size, generated filenames, and public route scope.
- MongoDB indexes support unique IDs, email uniqueness, request lookups, audit ordering, channel lookup, and message history.
- Internal failures are logged on the server and replaced with safe browser messages.
- Socket.IO users cannot join arbitrary rooms without membership and ban checks.
- JWT authentication is suitable for this assignment; it is not presented as a complete enterprise identity platform.

## 22. Known Limitations

- The session token and password-free user record are stored in browser localStorage; XSS protection remains important because scripts running in the origin could access them.
- The in-memory Mongo store snapshot serializes collection writes; it is suitable for this assignment but is not a full transaction/repository layer.
- Chat history loads the latest 100 messages; pagination is not implemented.
- Uploaded files use local server disk storage, so a multi-server deployment would need shared/object storage.
- Relative image URLs use the local API origin selected for the frontend (port 3000 normally, 3100 in the isolated E2E setup).
- The Socket.IO CORS setting is permissive for local development.
- E2E tests use real browser interactions for registration/authentication, profile and image workflows, group membership/admin actions, moderation, two-user chat, typing, and persistence. Backend integration tests additionally cover upload validation and REST/socket authorization cases.
