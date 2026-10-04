# Better Chat Phase 2 Current-State Storyboards

These flows describe the implemented application and correspond to the real-browser captures in `design/submission-screenshots/`. The original Phase 1 storyboard remains available as `sb.png`; this file updates the flows for MongoDB persistence, role-specific administration, and Socket.IO chat.

## Regular User

```mermaid
flowchart LR
  A[Register or Login] --> B[Dashboard]
  B --> C[Groups]
  C --> D[Request Membership]
  D --> E[Group Admin Review]
  E --> F[Group Overview]
  F --> G[Authorized Channel]
  G --> H[Text and Image Chat]
  H --> I[Messages Persist in MongoDB]
  B --> J[Profile]
  J --> K[Upload Profile Image]
  K --> H
```

## Group Admin

```mermaid
flowchart LR
  A[Login] --> B[Open Assigned Group Administration]
  B --> C[Review Join Requests]
  B --> D[Create and Manage Channels]
  B --> E[Review Group Reports and Ban Requests]
  B --> F[Manage Members and Group Settings]
  C --> G[Membership State Updated]
  E --> G
  F --> G
```

Group Admin permissions are checked against groups where the identified user ID is in `adminIds`; this does not grant Super Admin access. The numeric ID is client-supplied and does not prove account ownership.

## Super Admin

```mermaid
flowchart LR
  A[Login] --> B[Super Admin Dashboard]
  B --> C[Review Group Requests]
  B --> D[Manage Users and Blocked Emails]
  B --> E[Review System Requests]
  B --> F[Inspect Audit Log]
```

## Two-User Chat

```mermaid
sequenceDiagram
  participant A as User A browser
  participant S as Express and Socket.IO
  participant DB as MongoDB
  participant B as User B browser
  A->>S: Connect with numeric user ID, request channel join
  S->>DB: Load channel history
  S-->>A: channel-history
  S-->>B: user-joined
  A->>S: typing status or send-message
  S->>DB: Persist text before broadcast
  S-->>A: chat-message
  S-->>B: chat-message
  B->>S: Upload image through REST with x-user-id
  S->>DB: Persist image message metadata
  S-->>A: chat-message with image URL
  S-->>B: chat-message with image URL
```