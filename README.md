# Better Chat - Phase 1

Better Chat is a web application developed for the Phase 1 assessment of 3813ICT Full Stack Development. The application allows users to join groups, access channels and submit different types of requests. Group Admins can manage their own groups, while the Super Admin handles system-level tasks. Phase 1 uses Angular for the frontend, Node.js and Express for the backend, and a JSON file for data storage.

## Technologies Used

- Angular
- TypeScript
- HTML
- CSS
- Node.js
- Express
- JSON file storage
- Git and GitHub

## Features

### Regular User

Regular users can:

- Register and log in
- Log out
- View available groups
- Request to join a group
- Request a new group
- Propose a new channel in a group they belong to
- Report another eligible group member or submit a ban request for Group Admin review
- View their request history and status
- Update their profile
- Access channels in groups they belong to

### Group Admin

Group Admin permissions apply to the groups that the user manages.

Group Admins can:

- Edit group information
- Manage the group's minimum age and theme
- Review join requests
- Approve or reject join requests
- Review channel proposals
- Approve or reject channel proposals
- Promote members to Group Admin
- Demote Group Admins
- Manage group members
- Review member reports and ban requests; approved bans permanently remove the member from that group
- View banned users
- Request group deletion

A group must always have at least one Group Admin.

### Super Admin

The Super Admin can:

- View system users
- View user group memberships
- See which groups users administer
- Review new group requests
- Approve or reject group requests
- Review deletion requests
- Manage users
- View the audit log

## Groups and Channels

Users can view the available groups and request to join them. Groups can have a minimum age requirement. An underage user can still see the group but cannot join it.

Members of a group can propose new channels. The proposal is sent to a Group Admin for approval or rejection. A user cannot approve their own channel proposal, and having a channel proposal approved does not make that user a Group Admin.

## Request System

Better Chat uses requests for actions that require approval. These include:

- Joining a group
- Requesting a new group
- Proposing a new channel
- Group deletion requests
- Reporting a group member
- Requesting a group ban

Requests can have a status of Pending, Approved or Rejected. Rejection reasons are shown where applicable.

When a new group request is approved by the Super Admin, the group is created and the user who requested it becomes the initial member and Group Admin.

Member reports and ban requests are reviewed by a Group Admin of the same group. A report does not automatically ban a user. An approved ban permanently removes the target from that group and prevents rejoining; there is no unban action and the Better Chat account remains active.

## Data Storage

Phase 1 uses a JSON file to store application data.

The data is stored in:

```text
server/data/data.json
```

The Express server reads the data from this file and saves changes back to it when application data is updated.

## Project Structure

The main project structure is:

```text
src/
  app/
    components/
    models/
    pages/
    services/
    app.routes.ts

server/
  server.js
  data/
    data.json
```

The `src/app` folder contains the Angular frontend, including the pages, components, models and services. The `server` folder contains the Express backend and the JSON data used for Phase 1.

## Main Pages

| Route | Purpose |
| --- | --- |
| `/login` | User login |
| `/register` | User registration |
| `/dashboard` | Main page after login |
| `/groups` | View available groups |
| `/requests` | View request history |
| `/request-group` | Request a new group |
| `/profile` | View and update profile |
| `/group-admin/:groupId` | Manage a group |
| `/admin/group-requests` | Review group requests |
| `/super-admin` | Super Admin page |
| `/chat-room/:groupId/:channelId` | Open a group channel |

## Running the Project

Install the project dependencies:

```bash
npm install
```

Start the application:

```bash
npm start
```

The Angular frontend normally runs on:

```text
http://localhost:4200
```

The Express backend runs on:

```text
http://localhost:3000
```

## Testing

The Angular project can be built using:

```bash
npm run build
```

Tests can be run using:

```bash
npm test -- --watch=false
```

The Express server syntax can also be checked using:

```bash
node --check server/server.js
```

## Phase 1

This version of Better Chat is the Phase 1 implementation. It uses Angular, Node.js, Express, REST API endpoints and JSON file storage.

MongoDB, Socket.IO and real-time networked chat are intended for Phase 2 and are not part of the Phase 1 implementation.

## Notes

This project was developed for the Phase 1 assessment of 3813ICT Full Stack Development.