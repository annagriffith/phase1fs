# 3813ICT Full Stack Development
## Assignment Phase 1

**Student Name:** Anna Seby  
**Student Number:** [Your Student Number]  

---

# 1. Project Overview

BetterCampus Chat is my Phase 1 project for 3813ICT. The goal is to build a campus-style chat app where users can sign up, log in, join groups, and chat in group channels.

The app has three user roles:

- Regular User
- Group Administrator
- Super Administrator

The final version of this project is planned around the MEAN stack:

- MongoDB
- Express
- Angular
- Node.js

Real-time messaging with Socket.IO is planned for Phase 2.

For Phase 1, my focus is:

- Building the frontend structure in Angular
- Setting up basic login/auth flow
- Supporting user, group, and channel management features
- Storing data persistently in server-side JSON files

---

# 2. Git Strategy

I am using Git and GitHub to track progress through the whole assignment. The repository is private and shared with teaching staff.

My Git approach is:

- Commit often in small, meaningful steps
- Use clear commit messages
- Push regularly to avoid losing work
- Keep history readable so development progress is easy to follow

Examples of commit messages:

- Initial Angular project setup
- Add initial Express server
- Add initial server JSON data structure
- Add initial Phase 1 documentation

---

# 3. Functional Requirements

The following functional requirements were identified from the assignment specification, client clarification, and published project specification updates.

| ID | Area | Functional Requirement |
|---|---|---|
| FR01 | Registration | A regular user must be able to register their own account. |
| FR02 | Authentication | Users must be able to log in and log out using basic authentication. |
| FR03 | Authentication | The currently logged-in user's information must be stored locally so that application permissions can be determined. |
| FR04 | Profile | A user can edit their profile information except for their email address. |
| FR05 | Privacy | User profiles are private. |
| FR06 | Roles | The system must support regular users, group administrators and one super administrator. |
| FR07 | Groups | A regular user can request the creation of a new group. |
| FR08 | Groups | A group creation request must contain the required group information including the group name, description, minimum age and theme colour. |
| FR09 | Groups | The super administrator creates a group after receiving and approving a valid user request. |
| FR10 | Groups | The user who requested an approved group becomes its initial group administrator. |
| FR11 | Groups | A group administrator can modify their group's details including its name, description, theme colour and minimum age. |
| FR12 | Groups | A group administrator cannot directly delete a group and must request deletion from the super administrator. |
| FR13 | Groups | A group must always have at least one group administrator. |
| FR14 | Groups | A group may have multiple group administrators. |
| FR15 | Groups | An existing group administrator can promote an existing group member to group administrator. |
| FR16 | Groups | A group administrator may demote another group administrator as long as the group retains at least one administrator. |
| FR17 | Groups | A group administrator may leave the administrator role when another administrator remains. |
| FR18 | Membership | Users may belong to multiple groups. |
| FR19 | Membership | Users request to join groups rather than being directly invited by a group administrator. |
| FR20 | Age Restriction | Each group has a minimum age requirement that applies to the entire group and its channels. |
| FR21 | Age Restriction | Users may view groups even when they do not meet the group's minimum age requirement. |
| FR22 | Age Restriction | A user who does not meet the minimum age requirement must not be allowed to join the group. |
| FR23 | Age Restriction | If a group's minimum age is increased, existing members below the new minimum age must be removed. |
| FR24 | Channels | A group can contain zero or more chat rooms/channels. |
| FR25 | Channels | A regular user can propose/request the creation of a new channel. |
| FR26 | Channels | A group administrator can approve or reject channel requests. |
| FR27 | Channels | A rejected request must contain a rejection reason. |
| FR28 | Channels | A group administrator can create and modify chat room details. |
| FR29 | Channels | The group's theme is also applied to its chat rooms. |
| FR30 | Requests | Once a request has been submitted, the requester cannot cancel the pending request. |
| FR31 | Requests | Users can view their pending requests and previous rejected requests. |
| FR32 | Group Administration | A group administrator can view the allowed members and banned users of their group. |
| FR33 | Group Administration | A group administrator can ban a user from an individual group when the required request/report exists. |
| FR34 | Group Administration | A group ban prevents the user from accessing that group but does not delete their system account. |
| FR35 | User Administration | Only the super administrator can permanently delete/ban a user from the entire system. |
| FR36 | User Administration | Permanent deletion of a user is based on a request from a group administrator. |
| FR37 | User Administration | A group administrator must be replaced before they can be permanently removed if they are the group's only administrator. |
| FR38 | Super Administration | There must be exactly one super administrator. |
| FR39 | Super Administration | The super administrator must action requests rather than arbitrarily creating groups. |
| FR40 | Audit | The super administrator must be able to view audit records. |
| FR41 | Audit | The super administrator must be able to filter audit records by type and view them in date order. |
| FR42 | Chat | Members of a group can access the chat rooms belonging to that group. |
| FR43 | Chat | The chat interface must provide an indication/list of users currently in the room. |
| FR44 | Chat | Users in a room should receive notification when another user joins or leaves. |
| FR45 | Persistence | Users, groups and channels must be persistently stored in a server-side JSON file during Phase 1. |
| FR46 | Permissions | The application interface and available functionality must reflect the logged-in user's permission level. |

## 3.1 Assumptions

The following assumptions will guide the Phase 1 prototype:

- Phase 1 will use server-side JSON persistence rather than MongoDB.
- Basic authentication will be implemented for the Phase 1 prototype.
- Real-time Socket.IO communication will be fully implemented during Phase 2.
- Chat-related screens will still be represented in the Phase 1 user interface.
- Email will be treated as the unique identifier for a user.
- Only one super administrator account will exist.
- A group can have multiple administrators but must always retain at least one administrator.
- Age restrictions are applied at group level and therefore apply to all channels within that group.
- Mock data may be used for functionality that is not required to be fully operational during Phase 1.

---

# 4. Data Structures

This section documents the key data structures used by the system.

Main structures:

- Users
- Groups
- Channels
- Requests
- Audit logs

Field-level details will be expanded as models are finalized.

---

# 5. Angular Architecture

This section will describe the planned Angular architecture, including:

- Components
- Services
- Models
- Routes

The architecture design will be finalized before full UI implementation.

---

# 6. REST API

This section will document proposed backend endpoints.

Each endpoint entry will include:

- HTTP method
- Route
- Parameters
- Request body
- Return values
- Purpose

---

# 7. Design Documents

Responsive wireframes and design documents will be stored in the design folder.

## Wireframe Files

The initial responsive wireframes were created before implementation and are stored in the following locations:

- design/desktop/wireframes.md
- design/mobile/wireframes.md

The desktop and mobile designs establish the planned layout for the main permission levels and application screens.

Planned screens include:

- Login
- Registration
- User dashboard
- Group administration
- Super administrator dashboard
- Group management
- Channel management
- Chat interface
- User profile
- Requests

Both desktop and mobile layouts will be prepared.
