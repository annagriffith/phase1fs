# 3813ICT Full Stack Development
## Assignment Phase 1

**Student Name:** Anna Seby  
**Student Number:** [Your Student Number]  


---

# 1. Project Overview

BetterCampus Chat is my Phase 1 project for 3813ICT. It is a campus-style chat app where users can register, log in, join groups, and chat in group channels.

The system has three user roles:

- Regular User
- Group Administrator
- Super Administrator

The implemented stack is:

- Express 5.2.1 (Node.js backend)
- Angular 22 (standalone components, no monorepo)
- Node.js server-side JSON persistence
- CORS enabled for local development

**Phase 1 Status: Complete**

Implemented features:

- Angular project with standalone components
- Express backend with 50+ REST API endpoints
- Server-side JSON file persistence (server/data/data.json)
- Complete user authentication and profile management
- Group creation requests with super admin approval
- Group membership requests with age validation
- Channel proposal and approval workflows
- Ban reporting and admin approval system
- User deletion with permanent email blocking
- Comprehensive audit logging
- Role-based access control (user, groupAdmin, superAdmin)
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
| FR13 | Administration | Group admins can ban users from their group; only the super admin can permanently remove a user from the system. |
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
- Group members see the current participant list and an entry notification in the chat interface. Real-time join/leave events are Phase 2.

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
| role | 'user' \| 'groupAdmin' \| 'superAdmin' | Controls permissions. Only one superAdmin exists. |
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
| type | string | Request category. | 'joinGroup', 'createGroup', 'createChannel', 'banMember', 'deleteUser', 'deleteGroup' |
| requesterId | number | User ID who initiated the request. | |
| groupId | number | (conditional) Group ID for group-related requests. | joinGroup, createChannel, banMember, deleteGroup |
| targetUserId | number | (conditional) User ID being acted upon. | banMember, deleteUser |
| proposedName | string | (conditional) Proposed name for group or channel. | createGroup, createChannel |
| description | string | (conditional) Description for group or channel. | createGroup, createChannel |
| minimumAge | number | (conditional) Min age for group. | createGroup |
| themeColor | string | (conditional) Color for group. | createGroup |
| message | string | (conditional) Reason or message from requester. | createGroup, banMember, deleteUser, deleteGroup |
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
| email | string | Email permanently blocked from registration after user deletion. |

This structure ensures that deleted users cannot re-register under the same email address.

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
| **GroupAdminPage** | src/app/pages/group-admin.page.ts | Group admin controls: edit group, manage members, approve/reject requests, manage channels. |
| **SuperAdminPage** | src/app/pages/super-admin/super-admin.page.ts | Super admin dashboard: approve/reject group creation, view audit logs, manage bans/deletions. |
| **ChatRoomPage** | src/app/pages/chat-room/chat-room.page.ts | Group channel chat interface; shows participants, displays messages, send message. |

## Services

| Service | File | Purpose |
|---|---|---|
| **ApiService** | src/app/services/api.service.ts | All HTTP calls to Express backend; wraps fetch with proper headers. |
| **SessionService** | src/app/services/session.service.ts | Stores currentUserId in localStorage. |

## Guards

| Guard | File | Purpose |
|---|---|---|
| **authGuard** | src/app/auth.guard.ts | Checks for currentUser in localStorage; redirects to /login if missing. |
| **roleGuard** | src/app/auth.guard.ts | Checks user role against route requirement; redirects to /dashboard if unauthorized. |

## Routes

| Route | Component | Guards | Purpose |
|---|---|---|---|
| / | — | — | Redirect to /login |
| /login | LoginPage | — | Sign-in page |
| /register | RegisterPage | — | Registration page |
| /dashboard | DashboardPage | authGuard | Main user area |
| /profile | ProfilePage | authGuard | User profile |
| /groups | GroupsPage | authGuard | Group discovery |
| /request-group | RequestGroupPage | authGuard | Submit a group creation request |
| /group-admin/:groupId | GroupAdminPage | authGuard | Group admin console |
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

All endpoints except /api/test, /api/login, and /api/register require authentication via:
- **Header**: `x-user-id: <userId>` (for requester identification)
- **localStorage**: currentUser object (for frontend guard checks)

## Endpoints

### Authentication

| Method | Route | Auth | Body | Purpose |
|---|---|---|---|---|
| POST | /api/login | — | { email, password } | Authenticate user; returns user object (no password) |
| POST | /api/register | — | { firstName, lastName, email, age, password } | Create new user account |
| GET | /api/test | — | — | Health check; returns { message: "BetterCampus server is working" } |

### User Profile

| Method | Route | Auth | Body | Purpose |
|---|---|---|---|---|
| GET | /api/users | — | — | List all users (no passwords) |
| GET | /api/users/:userId/profile | x-user-id (self) | — | Get own profile |
| PUT | /api/users/:userId/profile | x-user-id (self) | { firstName?, lastName?, age?, password? } | Update own profile; email cannot change |

### Groups (Public & Member Access)

| Method | Route | Auth | Body | Purpose |
|---|---|---|---|---|
| GET | /api/groups | — | — | List all groups (public) |
| GET | /api/groups/my/:userId | x-user-id (self) | — | List groups user belongs to |
| GET | /api/groups/:groupId | x-user-id (admin) | — | Get group details; admin access required |
| PUT | /api/groups/:groupId | x-user-id (admin) | { name, description, minimumAge, themeColor } | Update group |
| DELETE | /api/groups/:groupId | x-user-id (admin) | — | Delete group directly (admin fast-path) |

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

### Group Members (Direct Admin Management)

| Method | Route | Auth | Body | Purpose |
|---|---|---|---|---|
| POST | /api/groups/:groupId/members/:userId | x-user-id (admin) | — | Add user to group |
| DELETE | /api/groups/:groupId/members/:userId | x-user-id (admin) | — | Remove user from group |
| POST | /api/groups/:groupId/admins/:userId/promote | x-user-id (admin) | — | Promote member to group admin |
| POST | /api/groups/:groupId/admins/:userId/demote | x-user-id (admin) | — | Demote group admin to member |

### Channels

| Method | Route | Auth | Body | Purpose |
|---|---|---|---|---|
| GET | /api/groups/:groupId/channels | x-user-id (member) | — | List channels in group |
| GET | /api/groups/:groupId/channels/:channelId | x-user-id (member) | — | Get channel details and member list |
| POST | /api/groups/:groupId/channels/direct | x-user-id (admin) | { name, description } | Create channel directly (admin) |
| PUT | /api/groups/:groupId/channels/:channelId | x-user-id (admin) | { name, description } | Update channel |
| DELETE | /api/groups/:groupId/channels/:channelId | x-user-id (admin) | — | Delete channel |
| POST | /api/groups/:groupId/channels/:channelId/members/:userId | x-user-id (admin) | — | Add user to channel |
| DELETE | /api/groups/:groupId/channels/:channelId/members/:userId | x-user-id (admin) | — | Remove user from channel |
| POST | /api/groups/:groupId/channels/:channelId/join | x-user-id (member) | — | User joins channel |

### Channel Creation Requests (Member Proposals)

| Method | Route | Auth | Body | Purpose |
|---|---|---|---|---|
| POST | /api/groups/:groupId/channel-requests | x-user-id (member) | { name, description } | Propose new channel |
| GET | /api/groups/:groupId/channel-requests | x-user-id (admin) | — | List pending channel proposals |
| POST | /api/groups/:groupId/channel-requests/:requestId/approve | x-user-id (admin) | — | Approve proposal and create channel |
| POST | /api/groups/:groupId/channel-requests/:requestId/reject | x-user-id (admin) | { rejectionReason } | Reject proposal |

### Ban Requests

| Method | Route | Auth | Body | Purpose |
|---|---|---|---|---|
| POST | /api/groups/:groupId/ban-requests | x-user-id (member) | { targetUserId, message } | Report member for ban |
| GET | /api/groups/:groupId/ban-requests | x-user-id (admin) | — | List pending ban reports |
| POST | /api/groups/:groupId/ban-requests/:requestId/approve | x-user-id (admin) | — | Ban user from group |
| POST | /api/groups/:groupId/ban-requests/:requestId/reject | x-user-id (admin) | { rejectionReason } | Reject ban report |

### User Deletion (System-Wide)

| Method | Route | Auth | Body | Purpose |
|---|---|---|---|---|
| POST | /api/groups/:groupId/delete-user-requests | x-user-id (admin) | { targetUserId, message } | Request user system deletion |
| GET | /api/admin/delete-user-requests | x-user-id (superAdmin) | — | List pending user deletion requests |
| POST | /api/admin/delete-user-requests/:requestId/approve | x-user-id (superAdmin) | — | Approve and permanently delete user; email blocked |

### Group Deletion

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

- **design/desktop/**: High-fidelity desktop wireframes showing all key screens
- **design/storyboards/**: User journey storyboards and interaction flows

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