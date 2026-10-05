# Anna's Better Chat Notes

## Login

1. The Login page sends the email and password to `ApiService`.
2. Express finds the account by normalized email in MongoDB.
3. `bcryptjs` checks the password against the stored hash.
4. The server returns the user without the password hash.
5. `SessionService` stores the user ID, name, role, and age as `currentUser` in localStorage.
6. Logout clears `currentUser` and disconnects Socket.IO.

## REST Request

`Angular page -> ApiService -> Express route -> requester/permission checks -> MongoDB -> response`

For protected requests, ApiService sends the current numeric user ID in `x-user-id`. Express looks up that user before the route checks their role or group membership.

## Chat

`ChatRoomPage -> SocketService -> Socket.IO event -> server checks membership -> channel room -> MongoDB -> broadcast`

When a user joins, the server checks the group and channel, joins the room, sends the recent message history, and updates the connected-user list for that channel. New text messages are saved before they are broadcast.

## Chat Image

1. The user selects a JPEG, PNG, GIF, or WebP image.
2. ChatRoomPage sends it to `ApiService` with the group and channel IDs.
3. Express uses Multer to receive the upload.
4. The server checks the user's channel access and the image size/type.
5. The image file is saved under `server/uploads`; its URL and message details are stored in MongoDB.
6. Socket.IO sends the image message to the channel room.

## Guards

1. `authGuard` reads `currentUser` from localStorage.
2. It asks the API for that user's profile to confirm the account still exists.
3. `roleGuard` checks the stored global role for Super Admin pages.
4. `groupAdminGuard` asks the API for the group and checks its `adminIds`.
5. Express repeats permission checks for protected actions; a frontend guard alone is not security.

## Roles

- **Normal User:** manages their own profile, requests group/channel access, and joins authorized chats.
- **Group Admin:** manages only groups where their ID is in `adminIds`.
- **Super Admin:** reviews system-level group, account, and moderation requests and can view users and audit records.

## MongoDB Collections

- `users`: account details, bcrypt password hash, DOB, and global role.
- `groups`: group details, members, admins, and group bans.
- `channels`: channels and the members allowed in each one.
- `requests`: group, membership, channel, report, ban, and deletion requests.
- `auditLogs`: records important actions and who performed them.
- `bannedEmails`: emails blocked after permanent account deletion.
- `chatMessages`: saved text and image messages for channel history.

The server uses the official MongoDB driver and direct collection operations.

## Signals

Signals hold page state. For example, `GroupAdminPage` uses `feedback = signal('')`; the template displays `feedback()` and a successful or failed action updates it with `feedback.set(...)`.

## Testing

- **Frontend:** `npm run test:frontend` runs Angular TestBed/Vitest tests.
- **Backend and Socket.IO:** `npm run test:backend` runs Mocha/Chai tests against Express, MongoDB, and socket clients.
- **Browser E2E:** `npm run test:cypress` exercises workflows in a browser.
- **All suites:** `npm run test:all` runs the suites in order. Backend and browser tests use `betterchat_test`; they do not use normal `betterchat` data.

## Known Limitation

REST and Socket.IO use a numeric user ID supplied by the browser and looked up in MongoDB. This checks the referenced account and its permissions, but the ID is not cryptographic proof of who controls the browser.

## Questions the Professor May Ask

1. **Why use bcryptjs?** It stores a hash instead of the original password; login checks the entered password against that hash.
2. **Why use `x-user-id`?** It follows the simple requester-ID approach from the earlier project, but the client can spoof the ID.
3. **Why have both guards and server checks?** Guards guide navigation; Express must still protect every operation.
4. **How is a Group Admin identified?** Their numeric ID is in that group's `adminIds` array.
5. **How is a minimum age checked?** The application calculates age from DOB and checks it when joining and when an admin approves.
6. **Why use MongoDB's driver directly?** Routes read and update the collections using the course database library, without Mongoose.
7. **How does a message remain after refresh?** The server inserts it into `chatMessages` before broadcasting; channel history reads it back.
8. **What does a Socket.IO room do?** It sends channel events only to clients that joined that channel room.
9. **How are image messages sent?** REST uploads and checks the image, MongoDB stores its message details, and Socket.IO broadcasts the URL.
10. **How are tests kept away from normal data?** The test runner uses the separate `betterchat_test` database and dedicated ports.
