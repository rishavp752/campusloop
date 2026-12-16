# CAMPUSLOOP — Project Architecture & Engineering Design

This document details the architectural principles, component structure, security boundaries, and data flows of the CAMPUSLOOP platform.

---

## 1. High-Level Architecture Overview

```
                      ┌─────────────────────────────────────────┐
                      │          Client Layer (Next.js)         │
                      │  - App Router (/u/[username], etc.)     │
                      │  - Tailwind CSS + Lucide Icons          │
                      │  - Responsive Mobile / Desktop Layout   │
                      └────────────────────┬────────────────────┘
                                           │ HTTP / JSON
                                           ▼
                      ┌─────────────────────────────────────────┐
                      │         Server & API Route Handlers     │
                      │  - Server Actions & Edge Route Handlers │
                      │  - RBAC Middleware (Student vs. Admin)  │
                      │  - Scrypt / Crypto Authentication       │
                      │  - Privacy & Sanitization Filters       │
                      └────────────────────┬────────────────────┘
                                           │ Typed Queries
                                           ▼
                      ┌─────────────────────────────────────────┐
                      │          Data Layer (Prisma ORM)        │
                      │  - SQLite (Local Development)           │
                      │  - Target: Managed PostgreSQL (Prod)    │
                      │  - Atomic Transactions & Constraints    │
                      └─────────────────────────────────────────┘
```

---

## 2. Directory Structure

```
campusX/
├── prisma/
│   ├── schema.prisma         # Full relational database schema
│   └── dev.db                # Persistent local SQLite database
├── public/                   # Static assets
├── scripts/
│   ├── seed.mjs              # Fictional student seed dataset
│   ├── test-runner.mjs       # Automated 17-point integration test suite
│   └── capture-auth.mjs      # Screenshot capture utility
├── screenshots/              # High-res desktop & mobile screenshots
├── src/
│   ├── app/                  # Next.js 14 App Router routes
│   │   ├── (public)/         # Public landing, guidelines, privacy, terms
│   │   ├── admin/            # Protected administrator portal
│   │   ├── anonymous/        # Anonymous discussions feed
│   │   ├── explore/          # Student search & directory
│   │   ├── home/             # Authenticated campus feed
│   │   ├── leaderboard/      # Green Flag rankings & departments
│   │   ├── login/            # Secure password login
│   │   ├── messages/         # 1-on-1 private messaging
│   │   ├── notifications/    # Alert center
│   │   ├── recover/          # Master Recovery Key password reset
│   │   ├── settings/         # Profile & privacy settings
│   │   ├── signup/           # Invite code registration & key backup
│   │   ├── u/[username]/     # Public student profile
│   │   ├── layout.tsx        # Responsive root layout
│   │   ├── globals.css       # Tailwind & custom glow utilities
│   │   └── api/              # 28 dedicated API routes
│   ├── components/           # Reusable UI component modules
│   │   ├── layout/Navbar.tsx # Desktop sidebar & mobile navigation
│   │   ├── posts/            # PostCard, CreatePostModal
│   │   ├── profile/          # ProfileCard
│   │   └── voting/           # FlagVotingCard, SecretLoverButton
│   ├── config/
│   │   └── site.ts           # Central brand & college configuration
│   ├── context/
│   │   └── AuthContext.tsx   # Client session & unread badge context
│   └── lib/
│       ├── auth.ts           # Scrypt hashing, recovery keys, sessions
│       ├── db.ts             # Prisma singleton client
│       └── utils.ts          # Rating calculations, time formatters
├── tailwind.config.ts        # Dark palette & custom electric lime
├── tsconfig.json             # TypeScript configuration
└── package.json              # Dependencies and run scripts
```

---

## 3. Privacy-By-Design Data Flow

### Green Flag / Red Flag Voting
1. Voter submits vote on target profile via `POST /api/votes`.
2. Database validates `voterId !== targetUserId` and enforces uniqueness on `(voterId, targetUserId)`.
3. If voter submits same type, vote is deleted (unvoted).
4. Profile queries count green and red votes into percentages:
   $$\text{Green Percentage} = \left(\frac{\text{Green Votes}}{\text{Total Votes}}\right) \times 100$$
5. Voter identities are never returned in profile responses.

### Secret Admirer Tokens
1. Sender toggles token via `POST /api/secret-lover`.
2. Database verifies recipient has `allowSecretLovers: true`.
3. Recipient and visitors only see total count: `select count(*) from SecretLover where recipientId = :id`.
4. Senders can withdraw their token at any time. Sender identity is never visible to recipient.

### Anonymous Discussions & Polls
1. Post is created with `isAnonymous: true`.
2. Author ID is recorded in the internal DB for safety moderation.
3. The API response sanitizes `author` into `{ isAnonymous: true, label: "Anonymous Student" }`.

---

## 4. Production Deployment & PostgreSQL Migration

To migrate from local SQLite to a production PostgreSQL database:

1. Update `prisma/schema.prisma`:
   ```prisma
   datasource db {
     provider = "postgresql"
     url      = env("DATABASE_URL")
   }
   ```
2. Update `.env`:
   ```env
   DATABASE_URL="postgresql://user:password@host:5432/campusloop?sslmode=require"
   ```
3. Run Prisma migration:
   ```bash
   npx prisma migrate dev --name init_postgres
   ```
4. All relational constraints, cascade rules, and indices transfer 1-to-1 with zero schema redesign.
