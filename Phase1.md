# 3813ICT Full Stack Development
## Assignment Phase 1

**Student Name:** Anna Seby  
**Student Number:** s5395868  
**Workshop Time:** To be confirmed  

---

# 1. Project Overview

BetterCampus Chat is my Phase 1 project for 3813ICT. It is a campus-style chat app where users can register, log in, join groups, and chat in group channels.

The system has three user roles:

- Regular User
- Group Administrator
- Super Administrator

The planned stack is:

- MongoDB
- Express
- Angular
- Node.js

Phase 1 focus:

- Angular project setup
- Express backend setup
- JSON data storage for users, groups, and channels
- Initial planning and documentation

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

- Phase 1 uses server-side JSON persistence instead of MongoDB.
- Authentication is basic at this stage.
- Socket.IO real-time functionality is planned for Phase 2.
- Email is treated as the unique identifier for user accounts.

---

# 4. Data Structures

Current model documented so far: User.

| Field | Type | Use |
|---|---|---|
| id | number | Unique numeric ID for each user. |
| email | string | User login identity (kept unique). |
| password | string | User password value used for basic auth in Phase 1. |
| firstName | string | User first name for profile/display. |
| lastName | string | User last name for profile/display. |
| age | number | Used for age-restricted group access rules. |
| role | 'user' \| 'groupAdmin' \| 'superAdmin' | Controls permissions in the app. |
| banned | boolean | Indicates whether the user is banned. |

This matches the current user structure in server/data/data.json.

Group fields:

| Field | Type | Purpose |
|---|---|---|
| id | number | Unique numeric ID for the group. |
| name | string | Group display name. |
| description | string | Explains the group purpose. |
| minimumAge | number | Minimum age for group membership. |
| themeColor | string | Colour used for the group theme. |
| memberIds | number[] | IDs of group members. |
| adminIds | number[] | IDs of group administrators. |
| channelIds | number[] | IDs of channels belonging to the group. |
| bannedUserIds | number[] | IDs of users banned from the group. |

Channel fields:

| Field | Type | Purpose |
|---|---|---|
| id | number | Unique numeric ID for the channel. |
| groupId | number | ID of the group containing the channel. |
| name | string | Channel display name. |
| description | string | Explains the channel purpose. |

Request fields:

| Field | Type | Purpose |
|---|---|---|
| id | number | Unique numeric ID for the request. |
| type | 'joinGroup' \| 'createGroup' | Identifies the request type. |
| requesterId | number | ID of the user making the request. |
| groupId | number, optional | Related group ID for a join request. |
| proposedName | string, optional | Proposed group name for a group request. |
| description | string, optional | Proposed group description. |
| minimumAge | number, optional | Proposed group minimum age. |
| themeColor | string, optional | Proposed group theme colour. |
| message | string, optional | Additional request message. |
| status | 'pending' \| 'approved' \| 'rejected' | Current request status. |
| rejectionReason | string, optional | Reason supplied when a request is rejected. |
| createdAt | string | Date/time when the request was created. |
| reviewedAt | string, optional | Date/time when the request was reviewed. |
| reviewedBy | number, optional | ID of the reviewing user. |

AuditLog fields:

| Field | Type | Use |
|---|---|---|
| id | number | Unique ID for each log record. |
| type | string | Log event category (for example request or update). |
| message | string | Short description of what happened. |
| userId | number | User connected to the logged action. |
| createdAt | string | Date/time string for when the event happened. |

---

# 5. Angular Architecture

Current basic page component structure:

- Login component: placeholder page for user sign-in screen.
- Register component: placeholder page for new user sign-up screen.
- Dashboard component: placeholder page for main user landing area.
- Profile component: placeholder page for user profile screen.
- Groups component: placeholder page for group-related screens.
- Group Admin component: placeholder page for group administration screen.
- Super Admin component: placeholder page for super admin management screen.
- Chat Room component: placeholder page for chat interface screen.

Route table:

| Route | Component | Purpose |
|---|---|---|
| /login | LoginPage | Sign-in page placeholder. |
| /register | RegisterPage | Registration page placeholder. |
| /dashboard | DashboardPage | Main interactive dashboard. |
| /dashboard-basic | DashboardBasicPage | Basic dashboard placeholder. |
| /profile | ProfilePage | Profile page placeholder. |
| /groups | GroupsPage | Groups page placeholder. |
| /group-admin | GroupAdminBasicPage | Group admin placeholder page. |
| /group-admin/:groupId | GroupAdminPage | Group administration for a specific group. |
| /request-group | RequestGroupPage | New group request form. |
| /admin/group-requests | AdminGroupRequestsPage | Super admin review page for group requests. |
| /super-admin | SuperAdminPage | Super admin page placeholder. |
| /chat-room | ChatRoomPage | Chat room page placeholder. |
| / | Redirect to /login | Default app entry. |
| /** | Redirect to /login | Fallback for unknown routes. |

These are basic standalone page components and simple routes only. Detailed functionality will be added later.

---

# 6. REST API

Current backend endpoint:

- GET /api/test -> returns a simple server status message
- POST /api/login -> checks basic credentials and returns the matching user without the password
- POST /api/register -> validates and stores a new regular user without returning the password

Additional endpoints will be added in later parts.

---

# 7. Design Documents

Starter responsive wireframes are stored in the design folder:

- Desktop: [login](design/desktop/login.svg), [register](design/desktop/register.svg), [dashboard](design/desktop/dashboard.svg), [groups](design/desktop/groups.svg), [chat room](design/desktop/chat-room.svg), [group admin](design/desktop/group-admin.svg), and [super admin](design/desktop/super-admin.svg).
- Mobile: [login](design/mobile/login-mobile.svg), [register](design/mobile/register-mobile.svg), [dashboard](design/mobile/dashboard-mobile.svg), and [chat room](design/mobile/chat-room-mobile.svg).
- Storyboard: [main user flow](design/storyboards/user-flow.svg).

The desktop and mobile wireframes support responsive planning. The storyboard shows navigation between the main screens. Implementation should generally follow these designs, which may be updated during development if required.
