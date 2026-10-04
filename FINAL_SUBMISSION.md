# Better Chat Phase 2 Final Preparation

## Current Status

The project uses Angular, Express, the official Node.js `mongodb` driver, Socket.IO, and Multer. The normal database is `betterchat`; automated tests use the separate `betterchat_test` database. No Mongoose implementation is present. Super Admin accounts are existing database records and are not created automatically during application startup.

Profile images are implemented through `POST /api/users/:userId/profile-image`. The generated URL is persisted on the user document, displayed on the Profile page, returned in channel-user data, and displayed beside chat messages. Chat images continue to use `POST /api/chat/images` and the existing Socket.IO room broadcast.

## Demonstration Sequence

1. Start MongoDB at `mongodb://localhost:27017`.
2. Run `npm start` and confirm Express connects to `betterchat`.
3. Log in with an existing demonstration account.
4. Show the protected dashboard and role-aware navigation.
5. Open Profile, select a JPEG/PNG/GIF/WebP under 5 MB, and show the saved avatar.
6. Open Groups and show membership, minimum-age, and action states.
7. Open Group Administration as the group-specific admin.
8. Show members, requests, channels, moderation, and final-admin protection.
9. Open the same channel in two browser windows/users.
10. Show the join notification.
11. Send a text message and show immediate delivery without refresh.
12. Upload a profile/avatar image and show it beside the sender in chat.
13. Upload a chat image with an optional caption and show immediate delivery.
14. Leave the channel and show the leave notification.
15. Open another channel to demonstrate room isolation.
16. Restart Node, reopen the channel, and show MongoDB message history remains.
17. Demonstrate one validation error, such as a blank message or invalid image.
18. Run `npm run test:all`.
19. Open `phase2.md` and explain the architecture, API, sockets, data structures, and limitations.
20. Show `git log --oneline` and the clean repository status.

## Interview Preparation

| Question | Source to understand |
| --- | --- |
| Where is MongoDB connected? | `server/mongodb.js`, `server/server.js` startup |
| What collections exist? | `server/mongo-store.js`, `server/chat-socket.js` |
| How does JSON migration work? | `server/migrate-json-to-mongodb.js` |
| How does login work? | `/api/login` in `server/server.js`, `SessionService` |
| Why are Angular guards insufficient? | `src/app/auth.guard.ts` plus server requester/role checks |
| How is Group Admin authorization determined? | `isGroupAdmin` and `canManageGroup` in `server/server.js` |
| How are users and groups related? | `memberIds`, `adminIds`, `bannedUserIds` in `groups` documents |
| How does Socket.IO authorize a room? | `server/chat-socket.js` `join-channel` handler |
| How are messages stored and broadcast? | `send-message` in `server/chat-socket.js` |
| How are join/leave events implemented? | `user-joined`, `user-left`, `leaveActiveChannel` |
| How are chat images uploaded? | `parseImageUpload` and `/api/chat/images` in `server/server.js` |
| How are profile images uploaded? | `/api/users/:userId/profile-image`, ProfilePage, ApiService |
| How do avatars appear in chat? | `senderProfileImageUrl`, ChatRoomPage |
| What validation is client-side? | Angular form/page handlers and file selectors |
| What validation is server-side? | shared validators, image signature checks, route authorization |
| What automated tests exist? | Vitest 38, Mocha backend 20, Mocha migration 1, Cypress 5; see `TESTING.md` for files and commands |
| What is the identity limitation? | REST `x-user-id` and Socket.IO handshake IDs are client-supplied and spoofable; the server checks the referenced MongoDB user's roles/membership but cannot prove account ownership |
| How is the test database isolated? | `test/backend.test.js` and `test/cypress-runner.js` use `betterchat_test`; `test/password-migration.test.js` uses `betterchat_password_migration_test` |
| What do Mocha and Chai add? | Mocha provides backend test lifecycle/spec structure; Chai provides readable strict assertions while the integration tests still exercise real Express/MongoDB/Socket.IO |
| What is the repository structure? | `phase2.md` Repository Structure section |
| What are the real limitations? | `phase2.md` Known Limitations section |

## Important Source Files

| File | Section/function | Understanding required |
| --- | --- | --- |
| `server/mongodb.js` | connection functions | URI/database defaults and reusable driver client |
| `server/mongo-store.js` | collection initialization and queued saves | MongoDB persistence model and indexes |
| `server/migrate-json-to-mongodb.js` | migration function | Phase 1 backup import and numeric IDs |
| `server/server.js` | startup and REST routes | validation, requester identity, role checks, uploads |
| `server/server.js` | `detectImageType`, `parseImageUpload` | secure upload validation and generated filenames |
| `server/chat-socket.js` | `createChatSocketServer` | room authorization, message persistence, events |
| `src/app/services/api.service.ts` | API methods | REST contracts and requester headers |
| `src/app/services/socket.service.ts` | SocketService | client connection, events, and observables |
| `src/app/pages/chat-room/chat-room.page.ts` | lifecycle/composer | history, messages, avatars, images, cleanup |
| `src/app/pages/profile/profile.page.ts` | profile upload handler | client image validation and upload feedback |
| `src/app/auth.guard.ts` | auth/role/group guards | frontend navigation protection |
| `src/app/services/session.service.ts` | session methods | current-user localStorage behavior |
| `src/app/app.routes.ts` | routes | page-to-guard mapping |
| `test/backend.test.js` | integration tests | isolated DB, REST, upload, authorization, and Socket.IO coverage |
| `cypress/e2e/workflows.cy.js` | browser workflows | login, profile/images, group administration, authorization, chat captures, and mobile layout |
| `phase2.md` | all sections | submitted technical documentation |

## Final Submission Checklist

- [x] Angular application builds
- [x] MongoDB persistence uses the official driver
- [x] No Mongoose
- [x] Login and guards exist
- [x] Server-side authorization exists
- [x] Socket.IO text chat works
- [x] Join/leave events exist
- [x] Profile image upload exists
- [x] Profile images are included in chat user/message data
- [x] Chat image upload exists
- [x] Client/server validation exists
- [x] Frontend tests pass
- [x] Backend/integration tests pass
- [x] Socket.IO tests pass
- [x] E2E tests pass
- [x] `phase2.md` exists and documents the final implementation
- [x] REST API is documented
- [x] Socket.IO events are documented
- [x] Repository structure and version-control approach are documented
- [x] Capture desktop/mobile application screenshots and document their paths in `phase2.md`
- [ ] Export `phase2.md` to the required PDF documentation file
- [ ] Add tutor/teaching staff as a GitHub collaborator if the repository is private
- [ ] Prepare the final GitHub repository link

## Commands

```powershell
npm install
npm start
npm run test:all
npm run build
git status
git log --oneline
```

The PDF can be exported from VS Code by opening `phase2.md` in the Markdown preview, using the preview's print command, and selecting **Microsoft Print to PDF**. Keep `phase2.md` in the repository after exporting. No real credentials should be included in the PDF or repository.
