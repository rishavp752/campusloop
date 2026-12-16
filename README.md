# 🟢 CAMPUSLOOP — College Social Hub

> *"Your campus. Your people. Your world."*

A production-quality, Gen-Z-focused social networking platform built for **Asansol Engineering College (AEC)** students. 

**CAMPUSLOOP** merges social discovery, Green/Red Flag peer recognition, anonymous student discussions & polls, secret admirer appreciation, and 1-on-1 private messaging into a responsive dark-mode web application.

---

## ⚡ Core Features

- **🛡️ Public Discovery & Verified Access**:
  - Open web visibility: anyone can browse public profiles, leaderboards, and discussions.
  - Interaction gating: only verified AEC students with single-use invitation codes can register, vote, send tokens, or post.
  - No email, phone number, Google, or third-party social tracking.
- **🚩 Green Flag / Red Flag Reputation**:
  - One active vote per user on any student's profile.
  - Interactive Green Flag (+like) and Red Flag (+dislike) voting.
  - Users can switch or remove (unvote) flags at any time.
  - Real-time rating status (e.g. *Campus Icon ⭐*, *Green Flag Energy ✨*).
  - 100% private voter identities — voter lists are never exposed publicly.
- **💕 Secret Admirer Tokens**:
  - Send an anonymous admiration token to a student.
  - Recipient only sees their admirer count increment (e.g. *"12 people secretly admire this student"*).
  - Sender identity is never revealed in UI, notifications, or public APIs.
- **🎭 Anonymous Campus Discussions & Polls**:
  - 100% anonymous author identity visible to other students.
  - Interactive polls with 2–4 options, expiration dates, and real-time voting percentages.
  - Emoji reaction bar (🔥, 😂, 💀, ❤️, 👀).
  - Comment thread displaying commenter's public profile identity.
  - Internal audit attribution securely stored on server exclusively for severe safety investigations.
- **💬 Mutual Connections & Private Messaging**:
  - Send connection requests from student profiles.
  - Private 1-on-1 chats unlocked **only** after mutual request acceptance.
  - Real database message persistence with unread counters, timestamps, and blocking.
- **🏆 Positive Leaderboard**:
  - Ranks students by Green Flag counts with Green percentage tie-breaking.
  - Minimum 2-vote threshold to guarantee fair statistical rating.
  - Zero Red Flag or "most disliked" ranking policy.
  - Filterable by All Time, This Month, This Week, and individual AEC departments.
- **🔐 Recovery Key Authentication**:
  - Custom Argon2/Scrypt password hashing with unique random salt.
  - One-time master Recovery Key (`LOOP-XXXX-XXXX-XXXX-XXXX`) generated on sign-up for account recovery without phone/email.
  - HTTP-only, SameSite=Lax, Secure session cookies.
- **🛡️ Administrator & Moderation Portal (`/admin`)**:
  - Server-side role-based access control (`role === 'ADMIN'`).
  - Batch AEC single-use invitation code generation and revocation.
  - Student account verification and suspension.
  - Moderation queue for handling community-reported posts and comments.
  - Immutable audit logging of all moderation actions.

---

## 🛠️ Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Frontend**: React 18, TypeScript, Tailwind CSS, Lucide Icons, Canvas Confetti
- **ORM & Database**: Prisma ORM with persistent SQLite (`prisma/dev.db`)
- **Authentication**: Custom scrypt password hashing, SHA-256 session tokens, HTTP-only cookies
- **Testing**: Automated test suite (`scripts/test-runner.mjs`) verifying 17 end-to-end user journeys

---

## 🚀 Quick Start (Local Development)

### 1. Prerequisites
- Node.js v18+ or v20+ LTS

### 2. Install Dependencies
```bash
npm install
```

### 3. Database Setup & Migrations
```bash
npx prisma db push
```

### 4. Seed Fictional Demo Data
```bash
npm run db:seed
```

### 5. Start Development Server
```bash
npm run dev
# Or production build:
npm run build && npm run start
```
Open **[http://localhost:3000](http://localhost:3000)** in your browser.

---

## 🧪 Demo Credentials

### 1. Administrator Account
- **Username**: `admin_aec`
- **Password**: `AdminSecurePassword2026!`
- **Role**: `ADMIN` (Access to `/admin` dashboard)

### 2. Student Demo Account
- **Username**: `rohit_aec`
- **Password**: `StudentPassword2026!`
- **Profile**: [http://localhost:3000/u/rohit_aec](http://localhost:3000/u/rohit_aec)

### 3. Active Registration Invite Codes
- `AEC-TEST-2026` (Pre-seeded test code)
- `AEC-CS-BATCH26`
- `AEC-ECE-FEST26`
- `AEC-IT-CODERS1`

---

## 📋 Running Automated Tests

Run the test suite verifying 17 core user journeys (registration, invite code validation, self-voting prevention, flag voting, unvoting, secret admirer tokens, anonymous posts, polls, comments, recovery key reset, and admin capabilities):

```bash
node scripts/test-runner.mjs
```

---

## ⚖️ Disclaimer

*CAMPUSLOOP is independently operated and built by and for students. It is not an official Asansol Engineering College service and does not claim official affiliation or use the college trademark.*
