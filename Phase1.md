# 3813ICT Full Stack Development
## Assignment Phase 1

**Student Name:** Anna Seby
**Student Number:** s5395868
**Workshop:** Friday 2:00 PM


---

# 1. Project Overview

Better Chat is my Phase 1 project for 3813ICT. It is a campus-style chat app where users can register, log in, join groups, and chat in group channels.

The system has two global user roles:

- Regular User
- Super Administrator

Group Administrator is not a global role. A user becomes a Group Admin for a specific group only when their user ID is added to that group's adminIds list.

The implemented stack is:

- Express 5.2.1 (Node.js backend)
- Angular 22 (standalone components, no monorepo)
- Node.js server-side JSON persistence
- CORS enabled for local development

**Phase 1 Status: Complete**

Implemented features:

- Angular project with standalone components
- Express backend REST API covering authentication, groups, channels, and moderation requests
- Server-side JSON file persistence (server/data/data.json)
- Complete user authentication and profile management
- Group creation requests with super admin approval
- Group membership requests with age validation
- Channel proposal workflow for normal members; Group Admins can create channels directly in their own group
- Group deletion, member bans, and account deletion are all request-based workflows reviewed by another admin (Super Admin), never performed directly by the requester
- Group bans are permanent once approved (no unban); a separate user report workflow lets Group Admins escalate concerns to the Super Admin
- Comprehensive audit logging
- Role-based access control (user, superAdmin globally; Group Admin is per-group via group.adminIds)
- Prototype chat room interface with REST-loaded participant tracking; real-time messaging remains Phase 2

---

# 2. Git Strategy

I am using Git and GitHub to track progress across the assignment. The repository is private, and I will add my teaching staff member as a collaborator before submission.

My Git approach is:

- Commit often in small, meaningful steps
- Use clear commit messages
- Push regularly to avoid losing work
- Keep history readable so development progress is easy to follow

---

# 3. Functional Requirements

The following requirements are based on the assignment specification and lecturer clarification updates.

| ID | Area | Requirement |
|---|---|---|
| FR01 | Accounts | Users can register their own account. |
| FR02 | Login | Users can log in and log out. |
| FR03 | Login | Logged-in user information is stored locally to check permissions. |
| FR04 | Profile | Users can edit their profile but cannot change their email address. |
| FR05 | Roles | The app has regular users, group admins, and one super admin. |
| FR06 | Groups | Users can request a new group by supplying the required group details. |
| FR07 | Groups | The super admin approves valid group creation requests and the requester becomes the initial group admin. |
| FR08 | Group Admin | Group admins can edit group details and groups must always keep at least one admin. |
| FR09 | Membership | Users can request to join groups and can belong to multiple groups. |
| FR10 | Age | Groups have a minimum age that applies to all channels, and users below that age cannot join. |
| FR11 | Channels | Groups can have zero or more channels, and users can request new channels for admin approval. |
| FR12 | Requests | Rejected requests must include a reason, and submitted requests cannot be cancelled. |
| FR13 | Administration | Group members can submit a ban request against another eligible group member. A Group Admin reviews the request, and the original requester cannot approve their own request. Approved group bans are permanent. Group Admins can request permanent account deletion for abusive members and report users to the Super Admin for review. |
| FR14 | Audit | The super admin can view and filter audit records. |
| FR15 | Chat | Group members can access group channels, see users currently in a room, and receive join/leave notifications. |
| FR16 | Storage | In Phase 1, users, groups, and channels are stored in a server-side JSON file. |
| FR17 | Permissions | Interface options and actions must match the logged-in user's role. |

## 3.1 Phase 1 Scope Notes

- Phase 1 uses server-side JSON persistence (server/data/data.json) instead of MongoDB.
- Authentication is basic username/password; JWT not used.
- Email is treated as the unique identifier for user accounts.
- Real-time chat via Socket.IO is planned for Phase 2.
- Messages are stored in memory during a session (Phase 2 will persist to database).
- Phase 1 prototypes the room participant list and join/leave interface. Real-time presence and Socket.IO events are Phase 2.

---

# 4. Data Structures

The application uses the following data structures, all persisted in server/data/data.json:

## User

| Field | Type | Use |
|---|---|---|
| id | number | Unique numeric ID for each user. |
| email | string | User login identity (unique; also unique across deletion history). |
| password | string | Plaintext password (Phase 1; Phase 2 will use hashing). |
| firstName | string | User first name for profile/display. |
| lastName | string | User last name for profile/display. |
| age | number | Used for age-restricted group access rules. |
| role | 'user' \| 'superAdmin' | Global system role. Group Admin status is per-group via group.adminIds, not a global role. Only one superAdmin exists. |
| banned | boolean | Indicates whether the user is system-banned (deprecated; modern ban is via group.bannedUserIds). |

## Group

| Field | Type | Use |
|---|---|---|
| id | number | Unique group identifier. |
| name | string | Group name (unique). |
| description | string | Purpose/description of the group. |
| minimumAge | number | Minimum age requirement for membership; enforced on join requests. |
| themeColor | string | Hex color for group branding (e.g., '#2563eb'). |
| memberIds | number[] | Array of user IDs who are members. |
| adminIds | number[] | Array of user IDs who are group admins; must always have at least one. |
| channelIds | number[] | Array of channel IDs in this group. |
| bannedUserIds | number[] | Array of user IDs who are permanently banned from this group. |

## Channel

| Field | Type | Use |
|---|---|---|
| id | number | Unique channel identifier. |
| groupId | number | Parent group ID. |
| name | string | Channel name (unique within the group). |
| description | string | Channel topic/purpose. |
| memberIds | number[] | Array of user IDs with access to this channel. |

## Request

| Field | Type | Purpose | Examples |
|---|---|---|---|
| id | number | Unique request identifier. | |
| type | string | Request category. | 'joinGroup', 'createGroup', 'createChannel', 'banMember', 'deleteUser', 'deleteGroup', 'userReport' |
| requesterId | number | User ID who initiated the request. | |
| groupId | number | (conditional) Group ID for group-related requests. | joinGroup, createChannel, banMember, deleteUser, userReport, deleteGroup |
| targetUserId | number | (conditional) User ID being acted upon. | banMember, deleteUser, userReport |
| proposedName | string | (conditional) Proposed name for group or channel. | createGroup, createChannel |
| description | string | (conditional) Description for group or channel. | createGroup, createChannel |
| minimumAge | number | (conditional) Min age for group. | createGroup |
| themeColor | string | (conditional) Color for group. | createGroup |
| message | string | (conditional) Reason or message from requester. | createGroup, deleteGroup |
| reason | string | (conditional) Reason given by a Group Admin for a ban request, account deletion request, or user report. | banMember, deleteUser, userReport |
| status | string | Request state. | 'pending', 'approved', 'rejected' |
| rejectionReason | string | (conditional) Reason for rejection. | (populated if status === 'rejected') |
| reviewedBy | number | (conditional) User ID who reviewed the request. | (populated if status !== 'pending') |
| reviewedAt | string | (conditional) ISO timestamp of review. | (populated if status !== 'pending') |
| createdAt | string | ISO timestamp when request was created. | |

## AuditLog

| Field | Type | Use |
|---|---|---|
| id | number | Unique audit record ID. |
| action | string | Event type (e.g., 'login_attempt', 'group_created', 'user_banned'). |
| actorUserId | number | User ID who performed the action. |
| targetType | string | Type of target ('user', 'group', 'channel', 'request'). |
| targetId | number | ID of the affected entity. |
| details | object | Additional metadata (e.g., { minimumAge: 18, userAge: 14 }). |
| createdAt | string | ISO timestamp. |

## Blocked Emails (bannedEmails)

| Field | Type | Use |
|---|---|---|
| email | string | Email address blocked from re-registration. |

This list stores email addresses belonging to accounts permanently deleted by the Super Admin. Registration checks the list and prevents those email addresses from being used to create another account.

---

# 5. Angular Architecture

Current implementation uses **Angular 22 with standalone components**. No shared modules; all pages and components are standalone.

## Pages (Standalone Components)

| Page | Path | Purpose |
|---|---|---|
| **LoginPage** | src/app/pages/login/login.page.ts | User sign-in; email/password authentication. |
| **RegisterPage** | src/app/pages/register/register.page.ts | User registration with validation. |
| **DashboardPage** | src/app/pages/dashboard.page.ts | Main user landing page; shows my groups, pending requests, logout. |
| **ProfilePage** | src/app/pages/profile/profile.page.ts | User profile view/edit; email is read-only. |
| **GroupsPage** | src/app/pages/groups/groups.page.ts | Browse all groups, search, request to join. |
| **GroupOverviewPage** | src/app/pages/group-overview/group-overview.page.ts | Group overview: details, membership status, and list of channels (each with its own Open action). |
| **GroupAdminPage** | src/app/pages/group-admin.page.ts | Group admin controls: edit group, manage members, approve/reject requests, manage channels. |
| **SuperAdminPage** | src/app/pages/super-admin/super-admin.page.ts | Super admin dashboard: approve/reject group creation, view audit logs, manage bans/deletions. |
| **ChatRoomPage** | src/app/pages/chat-room/chat-room.page.ts | Group channel chat interface; shows participants, displays messages, send message. |

## Services

| Service | File | Purpose |
|---|---|---|
| **ApiService** | src/app/services/api.service.ts | All HTTP calls to Express backend; wraps fetch with proper headers. |
| **SessionService** | src/app/services/session.service.ts | Manages the currently authenticated user in localStorage using the `currentUser` key. |

## Guards

| Guard | File | Purpose |
|---|---|---|
| **authGuard** | src/app/auth.guard.ts | Checks for currentUser in localStorage; redirects to /login if missing. |
| **roleGuard** | src/app/auth.guard.ts | Checks user role against route requirement; redirects to /dashboard if unauthorized. |
| **groupAdminGuard** | src/app/auth.guard.ts | Checks that the current user's ID is in the requested group's adminIds; redirects to /dashboard if not. Applies to all users, including Super Admin. |

## Routes

| Route | Component | Guards | Purpose |
|---|---|---|---|
| / | — | — | Redirect to /login |
| /login | LoginPage | — | Sign-in page |
| /register | RegisterPage | — | Registration page |
| /dashboard | DashboardPage | authGuard | Main user area |
| /profile | ProfilePage | authGuard | User profile |
| /groups | GroupsPage | authGuard | Group discovery |
| /groups/:groupId | GroupOverviewPage | authGuard | Group overview and channel list |
| /request-group | RequestGroupPage | authGuard | Submit a group creation request |
| /group-admin/:groupId | GroupAdminPage | authGuard, groupAdminGuard | Group admin console |
| /admin/group-requests | AdminGroupRequestsPage | authGuard, roleGuard | Review group creation requests |
| /super-admin | SuperAdminPage | authGuard, roleGuard | Super admin console |
| /chat-room/:groupId/:channelId | ChatRoomPage | authGuard | Channel chat |
| ** | — | — | Redirect to /login |

## Models

| Model | File | Fields |
|---|---|---|
| User | src/app/models/user.ts | id, email, firstName, lastName, age, role, banned |
| Group | src/app/models/group.ts | id, name, description, minimumAge, themeColor, memberIds, adminIds, channelIds, bannedUserIds |
| Channel | src/app/models/channel.ts | id, groupId, name, description, memberIds |
| Request | src/app/models/request.ts | type-specific fields (see Data Structures above) |
| AuditLog | src/app/models/audit-log.ts | id, action, actorUserId, targetType, targetId, details, createdAt |

---

# 6. REST API

The Express backend (server/server.js) exposes a comprehensive REST API for managing users, groups, channels, and requests.

## Authentication

Most protected endpoints use the `x-user-id` request header for requester identification and permission checks. Public endpoints include `/api/test`, `/api/login`, `/api/register`, and `GET /api/groups`. The Angular frontend stores the authenticated `currentUser` object in localStorage for session persistence and route guards.

## Endpoints

Successful read, update, and review requests return `200`. Successful creation requests return `201`. Invalid input returns `400`, missing requester authentication returns `401`, insufficient permissions returns `403`, and missing resources return `404`. Error responses include a `message` field.

### Authentication

| Method | Route | Auth | Body | Purpose |
|---|---|---|---|---|
| POST | /api/login | — | { email, password } | Authenticate user; returns user object (no password) |
| POST | /api/register | — | { firstName, lastName, email, age, password } | Create new user account |
| GET | /api/test | — | — | Health check; returns { message: "Better Chat server is working" } |

### User Profile

| Method | Route | Auth | Body | Purpose |
|---|---|---|---|---|
| GET | /api/users/:userId/profile | x-user-id (self) | — | Get own profile |
| PUT | /api/users/:userId/profile | x-user-id (self) | { firstName?, lastName?, age?, password? } | Update own profile; email cannot change |

### Groups (Public & Member Access)

| Method | Route | Auth | Body | Purpose |
|---|---|---|---|---|
| GET | /api/groups | — | — | List all groups (public) |
| POST | /api/groups | — | — | Returns 405; direct group creation is disabled and groups must be created through an approved request |
| GET | /api/groups/my/:userId | x-user-id (self) | — | List groups user belongs to |
| GET | /api/groups/:groupId | x-user-id (admin) | — | Get group details; admin access required |
| PUT | /api/groups/:groupId | x-user-id (admin) | { name, description, minimumAge, themeColor } | Update group |

### Group Join Requests

| Method | Route | Auth | Body | Purpose |
|---|---|---|---|---|
| POST | /api/groups/:groupId/join-request | x-user-id | — | Create join request; rejected if under age |
| GET | /api/groups/:groupId/join-requests | x-user-id (admin) | — | List pending join requests for group |
| GET | /api/requests/user/:userId | x-user-id (self) | — | List all requests by user |
| POST | /api/groups/:groupId/join-requests/:requestId/approve | x-user-id (admin) | — | Approve join request |
| POST | /api/groups/:groupId/join-requests/:requestId/reject | x-user-id (admin) | { rejectionReason } | Reject join request |

### Group Creation Requests

| Method | Route | Auth | Body | Purpose |
|---|---|---|---|---|
| POST | /api/requests/group | x-user-id | { proposedName, description, minimumAge, themeColor, message } | Create group proposal |
| GET | /api/admin/group-requests | x-user-id (superAdmin) | — | List pending group creation requests |
| POST | /api/admin/group-requests/:requestId/approve | x-user-id (superAdmin) | — | Approve group; requester becomes initial admin |
| POST | /api/admin/group-requests/:requestId/reject | x-user-id (superAdmin) | { rejectionReason } | Reject group request |

### Group Member Administration

| Method | Route | Auth | Body | Purpose |
|---|---|---|---|---|
| DELETE | /api/groups/:groupId/members/:userId | x-user-id (admin) | — | Remove user from group |
| POST | /api/groups/:groupId/admins/:userId/promote | x-user-id (admin of this group) | — | Promote member to group admin (requires the caller to already be an admin of this specific group; Super Admin has no automatic bypass) |
| POST | /api/groups/:groupId/admins/:userId/demote | x-user-id (admin of this group) | — | Demote group admin to member (requires the caller to already be an admin of this specific group; last admin cannot be demoted) |

### Channels

| Method | Route | Auth | Body | Purpose |
|---|---|---|---|---|
| GET | /api/groups/:groupId/channels | x-user-id (member) | — | List channels in group |
| GET | /api/groups/:groupId/channels/:channelId | x-user-id (member) | — | Get channel details and member list |
| POST | /api/groups/:groupId/channels | x-user-id (admin) | { name, description } | Create channel directly (admin) |
| PUT | /api/groups/:groupId/channels/:channelId | x-user-id (admin) | { name, description } | Update channel |
| DELETE | /api/groups/:groupId/channels/:channelId | x-user-id (admin) | — | Delete channel |
| POST | /api/groups/:groupId/channels/:channelId/members/:userId | x-user-id (admin) | — | Add user to channel |
| DELETE | /api/groups/:groupId/channels/:channelId/members/:userId | x-user-id (admin) | — | Remove user from channel |

### Channel Creation Requests (Member Proposals)

| Method | Route | Auth | Body | Purpose |
|---|---|---|---|---|
| POST | /api/groups/:groupId/channel-requests | x-user-id (member) | { name, description } | Propose new channel |
| GET | /api/groups/:groupId/channel-requests | x-user-id (admin) | — | List pending channel proposals |
| POST | /api/groups/:groupId/channel-requests/:requestId/approve | x-user-id (admin) | — | Approve proposal and create channel |
| POST | /api/groups/:groupId/channel-requests/:requestId/reject | x-user-id (admin) | { rejectionReason } | Reject proposal |

### Group Moderation / Ban Requests

Group bans always go through a request/approval workflow. There is no direct ban action and no unban action. Once a ban request is approved, the member is permanently removed from the group.

| Method | Route | Auth | Body | Purpose |
|---|---|---|---|---|
| POST | /api/groups/:groupId/ban-requests | x-user-id (member) | { targetUserId, reason } | Create a ban request against a group member |
| GET | /api/groups/:groupId/ban-requests | x-user-id (admin) | — | List pending ban requests for the group |
| POST | /api/groups/:groupId/ban-requests/:requestId/approve | x-user-id (admin) | — | Approve ban request; permanently bans the member (self-approval by the original requester is blocked) |
| POST | /api/groups/:groupId/ban-requests/:requestId/reject | x-user-id (admin) | { rejectionReason } | Reject ban request |
| POST | /api/groups/:groupId/reports | x-user-id (member) | { targetUserId, reason } | Submit a moderation report about another eligible group member |
| GET | /api/groups/:groupId/reports | x-user-id (admin) | — | List pending moderation reports for the group |
| POST | /api/groups/:groupId/reports/:requestId/approve | x-user-id (admin) | — | Approve a moderation report |
| POST | /api/groups/:groupId/reports/:requestId/reject | x-user-id (admin) | { rejectionReason } | Reject a moderation report |
| GET | /api/admin/user-reports | x-user-id (superAdmin) | — | List pending user reports |
| POST | /api/admin/user-reports/:requestId/review | x-user-id (superAdmin) | — | Mark a user report as reviewed |

### Account Deletion Requests (System-Wide)

A Group Admin can request that a user's account be permanently deleted from the entire system. Only the Super Admin can approve this; approval hard-deletes the user, removes them from all groups/channels, and permanently blocks their email from re-registering.

| Method | Route | Auth | Body | Purpose |
|---|---|---|---|---|
| POST | /api/groups/:groupId/delete-user-requests | x-user-id (admin) | { targetUserId, reason } | Request permanent deletion of a user's account (blocked if the target is the sole admin of any group with fewer than 2 admins) |
| GET | /api/admin/delete-user-requests | x-user-id (superAdmin) | — | List pending account deletion requests |
| POST | /api/admin/delete-user-requests/:requestId/approve | x-user-id (superAdmin) | — | Approve and permanently delete the user's account; blocks their email from future registration |
| POST | /api/admin/delete-user-requests/:requestId/reject | x-user-id (superAdmin) | { rejectionReason } | Reject account deletion request |

### Group Deletion

Group deletion is always a request/approval workflow; there is no direct-delete endpoint. A Group Admin submits the request and only the Super Admin can approve it.

| Method | Route | Auth | Body | Purpose |
|---|---|---|---|---|
| POST | /api/groups/:groupId/delete-requests | x-user-id (admin) | { message } | Request group deletion |
| GET | /api/admin/delete-group-requests | x-user-id (superAdmin) | — | List pending group deletion requests |
| POST | /api/admin/delete-group-requests/:requestId/approve | x-user-id (superAdmin) | — | Approve and delete group |
| POST | /api/admin/delete-group-requests/:requestId/reject | x-user-id (superAdmin) | { rejectionReason } | Reject deletion request |

### Super Admin

| Method | Route | Auth | Purpose |
|---|---|---|---|
| GET | /api/admin/users | x-user-id (superAdmin) | List all users with group/channel memberships |
| GET | /api/admin/audit-logs | x-user-id (superAdmin) | List all audit log entries (sorted by date desc) |
| GET | /api/admin/banned-emails | x-user-id (superAdmin) | List permanently blocked emails |

---

# 7. Design Documents

Design wireframes, storyboards, and flowcharts are located in:

- [design/desktop/11.png](design/desktop/11.png) — desktop wireframe
- [design/desktop/22.png](design/desktop/22.png) — desktop wireframe
- [design/desktop/33.png](design/desktop/33.png) — desktop wireframe
- [design/storyboards/sb.png](design/storyboards/sb.png) — user journey storyboard

Key screens documented:

- User authentication (login, registration)
- Dashboard (my groups, requests, navigation)
- Group discovery and join workflow
- Group administration interface
- Channel creation and approval workflow
- Chat room with participant list
- User profile
- Super admin console (audit logs, approvals, deletions)

---