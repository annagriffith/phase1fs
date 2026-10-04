# Better Chat - Phase 2

Better Chat is a full-stack group and channel chat application for 3813ICT. Users can register, sign in, join groups, participate in channel chats, and manage profiles. Group Admins manage their groups; the Super Admin handles system-level requests.

## Stack

- Angular and TypeScript frontend
- Node.js and Express REST API
- MongoDB using the native Node.js driver
- Socket.IO real-time chat

The application includes text and image messages, profile images, group and channel requests, role-based administration, and MongoDB persistence. Mongoose is not used.

Login checks bcrypt password hashes. After login, the browser stores the password-free user record and sends its numeric ID in `x-user-id` request headers and the Socket.IO handshake. The server looks up that ID and checks current roles and memberships in MongoDB. This follows the Phase 1 requester-ID pattern but does not prove account ownership: a modified client can claim another existing user's ID.

## Run

Prerequisites: Node.js, npm, and MongoDB running locally.

```powershell
npm install
npm start
```

The frontend runs at `http://localhost:4200`; the API runs at `http://localhost:3000`. Configure local values in `.env` using `.env.example` as a guide.

## Tests

```powershell
npm run test:frontend
npm run test:backend
npm run test:migration
npm run test:cypress
npm run test:all
npm run build
```

Automated tests use isolated MongoDB test databases and ports. See [TESTING.md](TESTING.md) for details.

## Documentation and Design

- [Phase 2 documentation](phase2.md)
- [Phase 1 historical documentation](Phase1.md)
- [Final submission checklist](FINAL_SUBMISSION.md)
- [Current Phase 2 flows](design/storyboards/phase2-current-flows.md)
- [Submission screenshots](design/submission-screenshots/README.md)