# ISOLI — Master Development Specification and AI Coding Instructions

## Project Identity

**Application Name:** ISOLI  
**Tagline:** FOUND IT? POST IT.  
**Project:** Centralized Lost and Found Platform for the CLSU Community  
**Institution:** Central Luzon State University (CLSU)  
**Initial Platforms:** Android application and web-based administrator dashboard  
**Future Platform:** iOS application

---

# 1. Instructions to the AI Development Agent

You are the lead software architect and full-stack developer responsible for developing ISOLI.

Your task is to build a functional, secure, maintainable, and production-ready lost-and-found platform for the Central Luzon State University community.

This is not a simple CRUD application. It must provide a complete lost-and-found workflow, including reporting, discovery, location tracking, claims, private messaging, secure handovers, recovery confirmation, moderation, and administrator management.

## Mandatory development rules

1. Develop the application phase by phase.
2. Do not attempt to implement the entire application in one step.
3. Complete the current phase before proceeding to the next phase.
4. Test every feature before marking a phase complete.
5. Do not replace working functionality with mock data once backend integration begins.
6. Do not hardcode credentials, API keys, verification codes, or secrets.
7. Use environment variables for configurable values.
8. Follow secure coding practices.
9. Use reusable components and maintainable project structures.
10. Keep the mobile application and administrator dashboard visually consistent.
11. Do not introduce unnecessary paid services.
12. Do not implement AI matching in the initial release. Prepare the architecture for future integration.
13. Do not invent additional requirements that conflict with this specification.
14. Do not claim a feature is complete unless it has been implemented and tested.
15. Maintain documentation as the project develops.

Before writing code:

- Inspect the existing repository.
- Identify existing frameworks, dependencies, files, and implementation progress.
- Preserve existing working functionality.
- Identify missing requirements.
- Prepare a development plan based on the actual repository.
- Do not overwrite an existing project structure without justification.

At the end of every phase, provide:

- Implemented features.
- Files created or modified.
- Database changes.
- Tests performed and their results.
- Known limitations.
- Remaining tasks.
- Instructions for running the application.

Wait for explicit approval before starting the next major phase.

---

# 2. Project Overview

ISOLI is a centralized lost-and-found application designed for members of the CLSU community.

It allows authorized community members to report lost belongings, publish found-item listings, discover existing reports, communicate with other users, submit ownership claims, and arrange secure item handovers.

The application will initially focus on physical belongings.

Future expansion to other lost-and-found categories, including pets, may be considered separately.

## Main objectives

- Centralize lost-and-found reporting within the CLSU community.
- Make lost and found reports easier to discover.
- Provide location-based discovery.
- Reduce false ownership claims.
- Enable secure communication between users.
- Establish a reliable recovery and handover process.
- Give administrators tools to manage reports, users, categories, and moderation.
- Prepare the system for future AI-powered matching.

---

# 3. User Roles

ISOLI has two primary application roles.

## 3.1 General User

All authorized CLSU community members use the same role.

Do not create separate student, faculty, or staff account types.

General users can:

- Register using a CLSU institutional email.
- Verify their email address.
- Log in and manage their profile.
- Browse lost and found reports.
- Search and filter reports.
- View report locations.
- Submit lost-item reports.
- Submit found-item reports.
- Edit their own active reports.
- Close their own reports.
- Submit claims.
- Communicate through private messages after submitting a claim.
- Receive notifications.
- Report inappropriate listings and suspicious accounts.
- View their personal activity history.
- Confirm item handovers.
- View recovered and closed reports.

## 3.2 Administrator

Administrators access a separate web dashboard.

Administrator accounts must never be publicly selectable during registration.

Administrator accounts must be created through a secure, manually configured process.

Administrators can:

- Manage user accounts.
- Restrict or suspend accounts.
- Manage lost and found reports.
- Remove inappropriate listings.
- Review content and account reports.
- Manage item categories.
- Review claim and recovery records.
- Resolve disputed handovers.
- Manage suggested campus handover locations.
- View system statistics.
- View audit logs.
- Manage system configuration.

### Administrator privacy restrictions

Administrators must not have unrestricted access to private conversations.

Private message content must not be visible through normal administrator dashboard functionality.

Do not create an administrator feature that allows browsing all user conversations.

Moderation must focus on reports, account activity, claims, and reported content without violating this privacy requirement.

---

# 4. Technology Stack

Use the following architecture.

## 4.1 Mobile application

- React Native
- Expo
- TypeScript
- Expo Router

Initial target: Android.

Prepare the application architecture for future iOS support.

Recommended supporting libraries:

- React Query or TanStack Query for server state.
- Zustand or another lightweight state-management solution where needed.
- React Hook Form for forms.
- Zod for validation.
- Expo Location for device location.
- MapLibre React Native for maps.
- Expo Notifications for push notifications.
- Expo SecureStore for securely storing authentication tokens.

Choose compatible library versions and verify Expo compatibility before installation.

## 4.2 Backend

- Node.js
- Express.js
- TypeScript
- REST API
- Socket.IO for real-time messaging

The backend must be the only application layer that directly communicates with MySQL.

Neither the mobile application nor the administrator dashboard should connect directly to the database.

## 4.3 Database

- MySQL

Use a relational database structure with proper:

- Primary keys.
- Foreign keys.
- Indexes.
- Unique constraints.
- Transactions.
- Referential integrity.
- Appropriate data types.

Recommended ORM: Prisma with MySQL.

If an existing project already uses another well-maintained MySQL ORM, inspect it before replacing anything.

## 4.4 Administrator dashboard

- React
- Vite
- TypeScript

The dashboard must be a separate web application.

It communicates with the same backend API as the mobile application.

## 4.5 Maps

- MapLibre
- OpenStreetMap geographic data
- Device GPS
- Manual map-pin selection

Do not assume public OpenStreetMap tile servers are unlimited production infrastructure.

Use a configurable tile provider. Select an appropriate provider for development and campus demonstration, and document production options and their usage restrictions.

## 4.6 Real-time and notifications

- Socket.IO for messaging.
- Expo Push Notifications for supported mobile push notifications.
- In-app notifications stored in MySQL.
- Email delivery through a configurable email provider.

Keep email and push notification providers replaceable.

## 4.7 File storage

Item reports support one photo per report.

Use a storage abstraction so development storage can be replaced by production object storage.

Do not permanently store uploaded image files as large binary values in ordinary report records.

Store file references and metadata in MySQL.

---

# 5. Recommended Repository Structure

Use a monorepo unless the existing repository provides a strong reason not to.

Suggested structure:

```text
isoli/
├── apps/
│   ├── mobile/
│   │   ├── app/
│   │   ├── components/
│   │   ├── features/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── stores/
│   │   ├── constants/
│   │   └── assets/
│   │
│   └── admin/
│       ├── src/
│       │   ├── components/
│       │   ├── pages/
│       │   ├── layouts/
│       │   ├── features/
│       │   ├── services/
│       │   └── hooks/
│       └── public/
│
├── server/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── repositories/
│   │   ├── sockets/
│   │   ├── validators/
│   │   ├── utils/
│   │   └── app.ts
│   │
│   └── prisma/
│       └── schema.prisma
│
├── packages/
│   └── shared/
│
├── docs/
│   ├── REQUIREMENTS.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE.md
│   ├── API.md
│   ├── SECURITY.md
│   └── DEVELOPMENT_LOG.md
│
├── .env.example
├── README.md
└── package.json
```

Adapt the structure when justified, but maintain clear separation between applications, backend services, and shared code.

---

# 6. Functional Requirements

## 6.1 Authentication and registration

Users must register using their official CLSU institutional email.

Registration process:

1. User enters their email and password.
2. Backend validates the email domain against a configurable official-domain setting.
3. Backend validates the submitted registration details.
4. A verification email containing a secure OTP or verification link is sent.
5. User completes email verification.
6. Account becomes active.
7. User can log in.

Important:

- Do not guess or hardcode an unverified CLSU email domain.
- Store the permitted domain in environment configuration.
- Validate the domain on the backend, not only in the mobile application.
- Enforce verification before granting normal application access.
- Use secure password hashing with bcrypt or an equivalent established password-hashing algorithm.
- Apply rate limits to login, registration, OTP, and password-reset endpoints.
- OTPs must expire and must not be stored in plaintext.
- Support secure password recovery.

Administrator accounts must be provisioned separately.

## 6.2 User profile

Users should have:

- Display name.
- CLSU email.
- Profile photo (optional).
- Account creation date.
- Account status.
- Basic account settings.

Never expose private account information unnecessarily.

## 6.3 Lost-item reports

A user can publish a report when they have lost an item.

Required fields:

- Item name.
- Category.
- Description.
- Date lost.
- Last known location.

Optional field:

- One item photo.

Location can be selected through GPS or manually through the map.

## 6.4 Found-item reports

A user can publish a report when they have found an item.

Required fields:

- Item name.
- Category.
- Description.
- Date found.
- Location where the item was found.

Optional field:

- One item photo.

Users should avoid exposing sensitive identifying details publicly.

For example, a found wallet listing should not publicly reveal every document, card, or identifying feature inside it.

## 6.5 Report publishing

Reports are published immediately after successful validation.

Do not require administrator approval before every report is published.

Provide:

- Report listing controls.
- Report listing functionality.
- User blocking or restriction mechanisms where appropriate.
- Administrator removal and moderation functionality.

Users can edit and close their own active reports.

Do not permanently delete records associated with claims, handovers, or recovery transactions.

Use soft deletion or archival where appropriate.

## 6.6 Report discovery

Users can discover reports through:

- Lost and Found sections.
- Category browsing.
- Search.
- Filters.
- Recent reports.
- Interactive map.

Search and filtering should support:

- Item name.
- Category.
- Report type.
- Date.
- Location.
- Status.

The interface must remain organized and easy to navigate.

Avoid overwhelming users with an unstructured feed.

## 6.7 Interactive map

Implement MapLibre for mobile map experiences.

Requirements:

- Display report locations on a map.
- Display distinct markers for lost and found reports.
- Allow users to select markers.
- Show a compact report preview when a marker is selected.
- Allow users to open the full report.
- Support GPS-based location selection.
- Support manual pin placement.
- Request device location permissions properly.
- Handle denied or unavailable location permissions gracefully.

Users can submit reports from anywhere, not only within CLSU campus.

Do not force a campus-only geographical restriction.

Do not expose unnecessarily precise locations for sensitive reports.

---

# 7. Claims and Ownership Verification

A user viewing a found-item report can submit a claim.

## Claim workflow

1. User opens a found-item report.
2. User selects **Claim This Item**.
3. User provides private identifying information.
4. Backend creates a claim.
5. Report owner receives a notification.
6. Report owner reviews the claim.
7. Claim owner and report owner can communicate through private messaging.
8. Report owner can accept or reject the claim.
9. If accepted, both parties can proceed to arrange a handover.
10. A secure handover process is initiated.

Private claim details must never be displayed publicly.

Claims must have clear statuses, such as:

- Pending.
- Accepted.
- Rejected.
- Withdrawn.
- Completed.

Validate claim permissions on the backend.

A user must not be able to approve their own claim when they are not the report owner.

---

# 8. Private Messaging

Implement real-time private messaging using Socket.IO.

Messaging becomes available after a claim is submitted.

Requirements:

- Messages are associated with the relevant claim.
- Only authorized participants can access the conversation.
- Support text messages.
- Support message timestamps.
- Support read status where appropriate.
- Provide notifications for new messages.
- Enforce backend authorization on every message operation.

Administrators must not have unrestricted access to message content.

Do not expose message endpoints or Socket.IO rooms to unauthorized users.

Plan for abuse prevention and reasonable message rate limits.

---

# 9. Secure Handover Process

This is one of the most important parts of ISOLI.

The application must encourage safe and verifiable physical exchanges.

## 9.1 Meeting arrangements

Once a claim has been accepted, users can coordinate the return of an item.

Provide:

- Suggested designated campus handover locations.
- The option to mutually arrange another safe meeting location.
- Clear handover instructions.
- Safety reminders.

Do not force users to disclose their home addresses or sensitive personal information.

Suggested campus handover locations must be manageable by administrators.

## 9.2 One-time verification code

When a handover is initiated, generate a secure one-time verification code.

Requirements:

- Code must be unpredictable.
- Code must be associated with the specific handover.
- Code must expire after a configurable period.
- Store only a secure hash of the code where practical.
- Apply rate limiting to verification attempts.
- Prevent code reuse.
- Invalidate the code after successful completion.
- Do not expose the code publicly.
- Do not include the code in ordinary application logs.

The receiving party provides the code during the physical handover.

The system must validate the code before allowing the handover to proceed to final confirmation.

## 9.3 Recovery confirmation

Both parties must confirm the successful return.

The workflow:

1. Handover is initiated.
2. Both parties agree on the meeting arrangement.
3. One-time verification code is generated.
4. Physical handover takes place.
5. Receiving party provides the code.
6. Backend validates the code.
7. Both parties confirm the handover.
8. Recovery transaction is completed.
9. Related report status changes to Recovered.
10. Recovery record is preserved.

If the parties disagree or the handover fails, allow the process to be disputed.

Administrators can resolve disputed cases.

Do not automatically mark an item as recovered merely because one party presses a confirmation button.

---

# 10. Notifications

Implement three notification channels.

## 10.1 In-app notifications

Examples:

- New claim submitted.
- Claim accepted.
- Claim rejected.
- New message.
- Handover initiated.
- Handover confirmation required.
- Item recovered.
- Report status changed.
- Potential report match (future AI feature).

## 10.2 Push notifications

Use Expo Push Notifications.

Support:

- New messages.
- Claim updates.
- Handover updates.
- Important account notifications.

Handle notification permission requests properly.

## 10.3 Email notifications

Use a configurable email provider.

Support:

- Registration verification.
- Password recovery.
- Important claim updates.
- Important handover updates.

Do not send unnecessary duplicate notifications.

Provide notification preferences where appropriate.

---

# 11. Reporting and Moderation

Users can report:

- Inappropriate listings.
- Misleading reports.
- Suspicious accounts.
- Harassment or misuse.

A report submission should contain:

- Reported content or account reference.
- Reason.
- Optional explanation.
- Submission timestamp.
- Review status.

Administrators