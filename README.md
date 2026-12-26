# Hive — College Social Network & Arcade

> *"Every campus. Your people. Honest conversation."*

A fast, student-focused social network built for college communities across campuses.

**Hive** combines peer discovery, Green/Red Flag reputation voting, anonymous campus discussions & polls, secret admirer tokens, private groups, real-time 1-on-1 messaging, and **Buggy Blitz 3D** — a full-screen arcade racing game with live multiplayer rooms.

---

## Core Features

- **Public Discovery & Student Accounts**:
  - Browse public student profiles, leaderboards, and campus discussions on the web.
  - Register to vote, post, join groups, send secret admirer tokens, and chat privately.
- **Green Flag / Red Flag Reputation**:
  - One active vote per user on any student's profile with instant switching and unvoting.
  - Voter identities remain completely private.
- **Secret Admirer Tokens**:
  - Send anonymous appreciation tokens to students without revealing your identity.
- **Anonymous Campus Discussions & Polls**:
  - Post anonymously with 2–4 option polls, expiration timers, emoji reactions, and comment threads.
- **Mutual Connections, Groups & Direct Messages**:
  - Accept mutual connection requests to unlock 1-on-1 private chat (Telegram-style mobile overlay).
  - Create private group chats with invite management and admin controls.
- **Positive Leaderboard**:
  - Ranks students by Green Flags and positive rating percentage across departments and timeframes.
- **Buggy Blitz 3D (On-Demand Racing)**:
  - Loaded strictly on `/race` so the rest of the app stays blazing fast.
  - Behind-the-car 3D chase camera, 5 grand circuits including **Skyline Sunset Highway**, nitro boosts, drifting, power-ups, AI bots, mobile landscape HUD, and live multiplayer rooms (WebSocket + automatic HTTP sync fallback).
- **Recovery Key Authentication**:
  - Salted `crypto.scrypt` password hashing, SHA-256 session tokens, HTTP-only cookies, and one-time master Recovery Keys.
- **Admin & Moderation Portal (`/admin`)**:
  - Role-based access control, invite code management, report moderation queue, and audit logging.

---

## Tech Stack

- **Framework**: Next.js 14 (App Router) + Custom HTTP/WebSocket Server (`server.ts`)
- **Frontend**: React 18, TypeScript, Tailwind CSS, Lucide Icons, Three.js
- **Database**: Prisma ORM (SQLite local development `prisma/dev.db`, PostgreSQL production schema)
- **Realtime**: `ws` WebSocket server at `/ws/race` with HTTP API fallback at `/api/race`

---

## Quick Start

```bash
npm install
npx prisma db push
npm run db:seed
npm run dev
```

For production:

```bash
npm run build && npm run start
```

Open **http://localhost:3000** in your browser.

---

## Scripts

- `npm run dev` — Start development server (Next.js + `/ws/race` WebSocket server)
- `npm run build` — Prepare Prisma and build Next.js production bundle
- `npm run start` — Start production server
- `npm run db:push` — Sync Prisma schema to database
- `npm run db:seed` — Seed demo student & admin accounts
- `node scripts/test-runner.mjs` — Run automated API integration tests

---

## Disclaimer

*Hive is independently operated by and for college students across campuses. It is not affiliated with any specific university administration.*
