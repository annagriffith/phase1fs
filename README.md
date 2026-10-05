# Better Chat - Phase 2

Better Chat is a full-stack group and channel chat application for 3813ICT. Users can register, sign in, join groups, participate in channel chats, and manage profiles. Group Admins manage their groups; the Super Admin handles system-level requests.

## Stack

- Angular and TypeScript frontend
- Node.js and Express REST API
- MongoDB using the native Node.js driver
- Socket.IO real-time chat

The application includes text and chat-image messages, group and channel requests, role-based administration, and MongoDB persistence.

Registration and password changes store the entered password string; login compares it with the stored string for this course-scope project. The browser stores the current user's numeric ID, display name, role, and age. REST requests send the ID in `x-user-id`; Socket.IO sends it in its handshake. Express looks up the user and checks current permissions in MongoDB. A client-supplied ID identifies a requester but does not prove who controls the browser.

## Run

Prerequisites: Node.js, npm, and MongoDB running locally.

```powershell
npm install
```

Run the API and frontend in separate terminals:

```powershell
npm run start:api
npm run start:frontend
```

The frontend runs at `http://localhost:4200`; the API runs at `http://localhost:3000`. Optional MongoDB URI and database values can be set in `.env` using `.env.example` as a guide.

## Tests

```powershell
npm run test:frontend
npm run test:backend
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