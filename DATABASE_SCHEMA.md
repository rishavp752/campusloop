# CAMPUSLOOP — Database Schema Specification

This document details the relational database schema implemented with Prisma ORM in `prisma/schema.prisma`.

---

## 1. Entity-Relationship Overview

```
User (1) ──── (1) UserProfile
User (1) ──── (1) UserSettings
User (1) ──── (N) Session
User (1) ──── (N) Vote (Given & Received)
User (1) ──── (N) SecretLover (Sent & Received)
User (1) ──── (N) Post
User (1) ──── (N) Comment
User (1) ──── (N) ConnectionRequest
User (N) ──── (N) Connection
User (N) ──── (N) Conversation ──── (N) Message
Post (1) ──── (1) Poll ──── (N) PollOption ──── (N) PollVote
Post (1) ──── (N) PostReaction
```

---

## 2. Table Definitions & Constraints

### `User`
Primary identity table storing authentication credentials and platform status.
- `id` (String, Primary Key, cuid)
- `username` (String, Unique, Lowercase Alphanumeric)
- `passwordHash` (String, Salted Scrypt hash)
- `recoveryKeyHash` (String, SHA-256 hash of recovery key)
- `role` (String, default: "STUDENT", enum: "STUDENT" | "ADMIN" | "MODERATOR")
- `status` (String, default: "ACTIVE", enum: "ACTIVE" | "PENDING_APPROVAL" | "SUSPENDED")
- `collegeMembershipStatus` (String, default: "VERIFIED_AEC")
- `createdAt` (DateTime)
- `updatedAt` (DateTime)

### `UserProfile`
Publicly visible profile attributes with field-level visibility flags.
- `id` (String, Primary Key)
- `userId` (String, Foreign Key -> `User.id`, Unique, Cascade delete)
- `displayName` (String)
- `bio` (String, Nullable)
- `college` (String, default: "Asansol Engineering College")
- `department` (String)
- `academicYear` (String)
- `interests` (JSON String Array)
- `skills` (JSON String Array)
- `socialLinks` (JSON String Object)
- `avatarUrl` (String, Nullable)
- `isPublic` (Boolean, default: true)
- `showDepartment` (Boolean, default: true)
- `showYear` (Boolean, default: true)
- `showInterests` (Boolean, default: true)
- `showSkills` (Boolean, default: true)
- `showSocials` (Boolean, default: true)

### `InvitationCode`
Cryptographically secure single-use access vouchers for AEC students.
- `id` (String, Primary Key)
- `code` (String, Unique, e.g. `AEC-XXXX-XXXX`)
- `isUsed` (Boolean, default: false)
- `usedById` (String, Foreign Key -> `User.id`, Unique, Nullable)
- `usedAt` (DateTime, Nullable)
- `createdById` (String, Foreign Key -> `User.id`)
- `note` (String, Nullable)
- `isRevoked` (Boolean, default: false)
- `createdAt` (DateTime)

### `Vote`
Tracks 1-on-1 Green Flag and Red Flag ratings.
- `id` (String, Primary Key)
- `voterId` (String, Foreign Key -> `User.id`, Cascade)
- `targetUserId` (String, Foreign Key -> `User.id`, Cascade)
- `type` (String, "GREEN" | "RED")
- `createdAt` (DateTime)
- `updatedAt` (DateTime)
- **Constraint**: `@@unique([voterId, targetUserId])`

### `SecretLover`
Stores anonymous appreciation tokens.
- `id` (String, Primary Key)
- `senderId` (String, Foreign Key -> `User.id`, Cascade)
- `recipientId` (String, Foreign Key -> `User.id`, Cascade)
- `createdAt` (DateTime)
- **Constraint**: `@@unique([senderId, recipientId])`

### `Post`
Anonymous campus discussions and announcements.
- `id` (String, Primary Key)
- `authorId` (String, Foreign Key -> `User.id`, Cascade) — *Internal only, hidden from users*
- `content` (String, up to 2000 chars)
- `isAnonymous` (Boolean, default: true)
- `isHidden` (Boolean, default: false)
- `createdAt` (DateTime)
- `updatedAt` (DateTime)

### `Poll`, `PollOption`, `PollVote`
- `Poll`: attached 1-to-1 with a Post. Includes `question` and `expiresAt`.
- `PollOption`: 2 to 4 options attached to a Poll.
- `PollVote`: records user vote. **Constraint**: `@@unique([pollId, userId])` (strictly 1 vote per user per poll).

### `ConnectionRequest` & `Connection`
- `ConnectionRequest`: status "PENDING" | "ACCEPTED" | "REJECTED".
- `Connection`: mutual relation created once accepted.
- **Constraint**: `@@unique([userAId, userBId])`.

### `Conversation` & `Message`
- `Conversation`: 1-on-1 thread between two connected users.
- `Message`: text content, `isRead` boolean flag, and timestamp.
- Block check enforced before inserting any message.

### `ModerationAuditLog`
Immutable administrative audit record.
- `adminId` (String, Foreign Key -> `User.id`)
- `action` ("SUSPEND_USER", "APPROVE_USER", "HIDE_POST", "REVOKE_INVITE", "DISMISS_REPORT")
- `targetType` ("USER", "POST", "COMMENT", "INVITATION")
- `targetId` (String)
- `reason` (String)
- `createdAt` (DateTime)
