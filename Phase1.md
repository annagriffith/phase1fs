# 3813ICT Full Stack Development
## Assignment Phase 1

**Student Name:** Anna Seby  
**Student Number:** s5395868  
**Workshop Time:** To be confirmed  

## 1. Project Overview

Better Chat is an Angular and Express prototype for campus groups. Users can register, log in, request group membership or new groups, and use group and channel administration screens. Phase 1 uses the server-side JSON file at `server/data/data.json`; real-time messaging is outside this phase.

The three roles are `user`, `groupAdmin`, and `superAdmin`. The browser stores the current user in localStorage for the prototype guard. The server performs role and membership checks again.

## 2. Git Strategy

The repository is private on GitHub. I use regular meaningful commits, descriptive messages, and regular pushes. The history records incremental implementation and cleanup work. Before submission I will confirm the teaching staff collaborator, repository link, and final commit/push state.

## 3. Functional Requirements

| ID | Functional requirement | Role | Notes |
|---|---|---|---|
| FR01 | Register, login, and logout | User | New accounts default to `user`. |
| FR02 | Edit a private profile except email | User | Email remains the unique read-only identifier. |
| FR03 | Discover groups and view minimum-age rules | User | Groups remain visible to under-age users. |
| FR04 | Request to join a group | User | Duplicate, age, and permanent-ban checks apply. |
| FR05 | Review join requests | Group Admin | Admins approve or reject requests with reasons. |
| FR06 | Request creation of a new group | User | Users can submit requests; administrators can also create groups directly. |
| FR07 | Approve or reject group creation requests | Super Admin | Approved request creates the group and its first admin. |
| FR08 | Create, edit, or remove an administered group | Group Admin / Super Admin | Name, description, theme, and minimum age can be managed. |
| FR09 | Promote or demote group admins | Group Admin | Existing members only; at least one admin remains. |
| FR10 | Propose, approve, reject, edit, and delete channels | User / Group Admin | Channel proposals require admin approval and rejection reasons. |
| FR11 | Apply age rules to group membership and channels | Server | Increasing age removes under-age members automatically. |
| FR12 | Report and permanently ban a group member | Group Admin | Ban reports require review and do not delete the system account. |
| FR13 | Remove groups and system users | Group Admin / Super Admin | Administrators can remove groups; Super Admin handles system users. |
| FR14 | View pending and past request history | User | Rejected requests include their reasons; requests cannot be cancelled. |
| FR15 | Persist users, groups, channels, requests, and audit logs | Server | Stored in `server/data/data.json`. |
| FR16 | View/filter audit records | Super Admin | Records are returned newest first. |
| FR17 | Access member channels and chat prototype | User | Shows participants, admin indication, and join/leave notices. |

## 4. Data Structures

All IDs are numbers. The same structures are represented in TypeScript and `server/data/data.json`.

### User

| Field | Type | Purpose |
|---|---|---|
| id | number | Unique user ID. |
| email | string | Unique login email. |
| password | string | Basic Phase 1 password value. |
| firstName, lastName | string | User identity and display name. |
| age | number | Age restriction checks. |
| role | `user` \| `groupAdmin` \| `superAdmin` | Permission role. |
| banned | boolean | System ban flag. |

The top-level `bannedEmails` array permanently prevents a deleted account's email from being reused.

## Assumptions

- User age is self-reported for this prototype.
- Phase 1 uses server-side JSON persistence.
- Users can request group membership; administrators can also add or remove members.
- Group age restrictions apply to every channel in that group.
- Chat messages and presence notifications are local/mock prototype behavior; real-time Socket.IO is deferred to Phase 2.
- The seeded datastore contains the single Super Admin account.

### Group

| Field | Type | Purpose |
|---|---|---|
| id | number | Unique group ID. |
| name, description | string | Group information. |
| minimumAge | number | Minimum membership age. |
| themeColor | string | Group display colour. |
| memberIds | number[] | Users in the group. |
| adminIds | number[] | Group administrators. |
| channelIds | number[] | Channels owned by the group. |
| bannedUserIds | number[] | Users blocked from the group. |

### Channel

| Field | Type | Purpose |
|---|---|---|
| id | number | Unique channel ID. |
| groupId | number | Parent group ID. |
| name, description | string | Channel information. |
| memberIds | number[] | Users assigned to the channel. |

### Request

| Field | Type | Purpose |
|---|---|---|
| id | number | Unique request ID. |
| type | `joinGroup` \| `createGroup` \| `createChannel` \| `banMember` \| `deleteUser` \| `deleteGroup` | Request category. |
| requesterId | number | Requesting user. |
| groupId | number, optional | Target group for a join, channel, ban, or deletion request. |
| channelId | number, optional | Related channel where applicable. |
| targetUserId | number, optional | User affected by a ban or deletion request. |
| proposedName, description, themeColor, message | string, optional | New group request details. |
| minimumAge | number, optional | Requested group age rule. |
| status | `pending` \| `approved` \| `rejected` | Request state. |
| rejectionReason | string, optional | Required reason for rejection. |
| createdAt, reviewedAt | string, optional | Request timestamps. |
| reviewedBy | number, optional | Reviewing super admin. |

### AuditLog

| Field | Type | Purpose |
|---|---|---|
| id | number | Unique audit record ID. |
| action | string | Event name, such as `channel_created`. |
| actorUserId | number | User who performed the action. |
| targetType | string | Type of affected record. |
| targetId | number | Affected record ID. |
| details | `Record<string, unknown>` | Event-specific details. |
| createdAt | string | Event timestamp. |

## 5. Angular Architecture

| Area | Current items | Purpose |
|---|---|---|
| Pages | LoginPage, RegisterPage | Account entry and registration. |
| Pages | DashboardPage, GroupsPage, ProfilePage | Authenticated user views. |
| Pages | RequestGroupPage, ChatRoomPage | Group request form and chat prototype. |
| Pages | GroupAdminPage, AdminGroupRequestsPage, SuperAdminPage | Administration, user membership, audit, and review views. |
| Services | ApiService | HTTP calls to the Express REST API. |
| Services | SessionService | Current user ID in localStorage. |
| Models | User, Group, Channel, AppRequest, AuditLog | Shared data contracts. |
| Guards | authGuard, roleGuard | Login and role protection for routes. |

| Route | Permission | Purpose |
|---|---|---|
| `/login`, `/register` | Public | Account screens. |
| `/dashboard`, `/groups`, `/profile`, `/chat-room` | Logged in | User screens. |
| `/request-group` | Logged in | Submit a group request. |
| `/group-admin/:groupId` | Group admin or super admin | Group, member, and channel administration. |
| `/admin/group-requests`, `/super-admin` | Super admin | Request review and administration. |
| `/` and unknown paths | Public | Redirect to login. |

## 6. REST API

All routes use `http://localhost:3000/api`. Admin routes use the `x-user-id` header.

| Method | Route | Body/parameters | Purpose and permission |
|---|---|---|---|
| GET | `/test` | None | Server health check. |
| POST | `/login` | `email`, `password` | Authenticate a non-banned user. |
| POST | `/register` | `firstName`, `lastName`, `email`, `age`, `password` | Create a regular user. |
| GET | `/users` | None | List users without passwords. |
| GET | `/users/:userId/profile` | `x-user-id` | View the authenticated user's private profile. |
| PUT | `/users/:userId/profile` | Profile fields, `x-user-id` | Update the authenticated user's profile without changing email. |
| GET | `/groups` | None | List groups. |
| POST | `/groups` | Group fields, `x-user-id` | Group Admin or Super Admin creates a group directly. |
| DELETE | `/groups/:groupId` | `x-user-id` | Authorized administrator removes a group and its channels. |
| POST | `/groups/:groupId/members/:userId` | `x-user-id` | Authorized administrator adds a user to a group. |
| DELETE | `/groups/:groupId/members/:userId` | `x-user-id` | Authorized administrator removes a user from a group. |
| POST | `/groups` | Group fields, `x-user-id` | Group Admin or Super Admin creates a group directly. |
| DELETE | `/groups/:groupId` | `x-user-id` | Authorized administrator removes a group and its channels. |
| GET | `/groups/my/:userId` | User ID, `x-user-id` | List the authenticated user's groups. |
| GET | `/groups/:groupId` | `x-user-id` | View group details for an admin. |
| POST | `/groups/:groupId/join-request` | `x-user-id` | Request membership with age, ban, and duplicate checks. |
| GET | `/groups/:groupId/join-requests` | `x-user-id` | Group admin lists pending join requests. |
| POST | `/groups/:groupId/join-requests/:requestId/approve` | `x-user-id` | Group admin approves a join request. |
| POST | `/groups/:groupId/join-requests/:requestId/reject` | `rejectionReason`, `x-user-id` | Group admin rejects a join request with a reason. |
| POST | `/groups/:groupId/channel-requests` | `name`, `description`, `x-user-id` | Group member proposes a channel. |
| GET | `/groups/:groupId/channel-requests` | `x-user-id` | Group admin lists pending channel requests. |
| POST | `/groups/:groupId/channel-requests/:requestId/approve` | `x-user-id` | Group admin approves a channel request. |
| POST | `/groups/:groupId/channel-requests/:requestId/reject` | `rejectionReason`, `x-user-id` | Group admin rejects with a reason. |
| POST | `/groups/:groupId/ban-requests` | `targetUserId`, `message`, `x-user-id` | Member reports another member for review. |
| GET | `/groups/:groupId/ban-requests` | `x-user-id` | Group admin lists pending ban reports. |
| POST | `/groups/:groupId/ban-requests/:requestId/approve` | `x-user-id` | A different group admin approves a permanent group ban. |
| POST | `/groups/:groupId/ban-requests/:requestId/reject` | `rejectionReason`, `x-user-id` | Group admin rejects a ban report. |
| POST | `/groups/:groupId/delete-user-requests` | `targetUserId`, `message`, `x-user-id` | Group admin requests system deletion review. |
| POST | `/groups/:groupId/delete-requests` | `message`, `x-user-id` | Group admin requests group deletion review. |
| GET | `/requests/user/:userId` | User ID, `x-user-id` | View the authenticated user's request history. |
| POST | `/requests/group` | Group request fields | Submit a group creation request. |
| GET | `/admin/group-requests` | `x-user-id` | Super admin lists pending requests. |
| POST | `/admin/group-requests/:requestId/approve` | `requesterId` | Super admin approves and creates a group. |
| POST | `/admin/group-requests/:requestId/reject` | `requesterId`, `rejectionReason` | Super admin rejects with a reason. |
| PUT | `/groups/:groupId` | Group fields, `requesterId` | Authorized admin edits a group. |
| POST | `/groups/:groupId/admins/:userId/promote` | `requesterId` | Promote a group member. |
| POST | `/groups/:groupId/admins/:userId/demote` | `requesterId` | Demote an admin if one remains. |
| GET | `/groups/:groupId/channels` | Group ID, `x-user-id` | List channels for a group member. |
| GET | `/groups/:groupId/channels/:channelId` | `x-user-id` | Load an authorized channel room. |
| POST | `/groups/:groupId/channels/:channelId/join` | `x-user-id` | A group member joins a channel. |
| POST | `/groups/:groupId/channels/direct` | Channel fields, `x-user-id` | Group Admin or Super Admin creates a channel directly. |
| POST | `/groups/:groupId/channels/:channelId/join` | `x-user-id` | A group member joins a channel. |
| POST | `/groups/:groupId/channels/direct` | Channel fields, `x-user-id` | Group Admin or Super Admin creates a channel. |
| POST | `/groups/:groupId/channel-requests` | `name`, `description`, `x-user-id` | Group member proposes a channel for admin approval. |
| PUT | `/groups/:groupId/channels/:channelId` | Channel fields, `x-user-id` | Group admin edits a channel. |
| DELETE | `/groups/:groupId/channels/:channelId` | `x-user-id` | Group admin deletes a channel and group link. |
| POST | `/groups/:groupId/channels/:channelId/members/:userId` | `x-user-id` | Assign an existing group member. |
| DELETE | `/groups/:groupId/channels/:channelId/members/:userId` | `x-user-id` | Remove a channel assignment. |
| POST | `/groups/:groupId/members/:userId` | `x-user-id` | Authorized administrator adds a user to a group. |
| DELETE | `/groups/:groupId/members/:userId` | `x-user-id` | Authorized administrator removes a user from a group. |
| GET | `/admin/users` | `x-user-id` | Super admin views users with group and channel membership. |
| GET | `/admin/audit-logs` | `x-user-id` | Super admin views audit records. |
| GET | `/admin/delete-user-requests` | `x-user-id` | Super admin lists pending system deletion requests. |
| POST | `/admin/delete-user-requests/:requestId/approve` | `x-user-id` | Super admin permanently deletes a requested user and blocks the email. |
| GET | `/admin/delete-group-requests` | `x-user-id` | Super admin lists pending group deletion requests. |
| POST | `/admin/delete-group-requests/:requestId/approve` | `x-user-id` | Super admin approves group deletion. |
| POST | `/admin/delete-group-requests/:requestId/reject` | `rejectionReason`, `x-user-id` | Super admin rejects group deletion with a reason. |
| GET | `/admin/banned-emails` | `x-user-id` | Super admin views permanently blocked email addresses. |

Channel mutations are authorized on the server, prevent duplicate names/members, require parent-group membership where applicable, update `data.json`, and write audit records. Regular members propose channels; Group Admins and Super Admins may also create channels directly.

## 7. Design Documents

The desktop references are [BetterCampus wireframes 1](design/desktop/BetterCampus_All_Wireframes_1.jpg) and [BetterCampus wireframes 2](design/desktop/BetterCampus_All_Wireframes_2.jpg). The user flow is documented in [user-flow.svg](design/storyboards/user-flow.svg). The Angular screens generally follow the header, sidebar, cards, requests, administration, and chat-room structures shown in these documents. No mobile wireframe claims are made here.

## 8. Phase 1 Limits and Manual Tasks

Phase 1 deliberately uses JSON persistence and basic authentication. MongoDB, JWT, Socket.IO, and real-time chat are Phase 2 concerns. Passwords are not included in this document.

Manual tasks before submission:

- Leave the workshop time as `To be confirmed` until it is known.
- Add teaching staff as a collaborator to the private GitHub repository.
- Push the final commits and submit the repository link, PDF, and raw `Phase1.md` as required.
