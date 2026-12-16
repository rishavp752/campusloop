# CAMPUSLOOP — Product Development Roadmap

This document outlines the phased feature rollout for CAMPUSLOOP across subsequent development cycles.

---

## 🟢 Phase 1: MVP Core Platform (COMPLETED)

- [x] AEC-focused branding and central configuration (`src/config/site.ts`)
- [x] Premium dark / electric lime / graphite visual design system
- [x] Responsive layout (Desktop sidebar + Mobile top/bottom app navigation)
- [x] Custom username/password authentication with scrypt hashing
- [x] AEC single-use invitation code generation and enforcement
- [x] One-time master Recovery Key generation, file download, and password reset
- [x] Public student profiles (`/u/[username]`) with field-level visibility controls
- [x] Green Flag / Red Flag voting system with percentage calculation & live unvoting
- [x] Secret Admirer appreciation tokens with complete sender anonymity
- [x] Anonymous campus feed with 2–4 option polls, duration timers, and reactions
- [x] Post comments displaying commenter's public profile identity
- [x] Positive recognition leaderboard with department and timeframe filters
- [x] Connection requests and 1-on-1 private messaging (accepted connections only)
- [x] Real-time notification center (flags, admirers, requests, comments)
- [x] Full administrator & moderation dashboard (`/admin`) with audit logs
- [x] Persistent SQLite database with Prisma ORM
- [x] Automated 17-point integration test suite and local preview

---

## ⚡ Phase 2: Campus Engagement Layer

- [ ] **Daily Campus Question of the Day**: System-prompted daily discussion topic expiring every 24 hours.
- [ ] **Department Battles**: Periodic friendly competition between AEC departments based on aggregated Green Flag counts.
- [ ] **Campus Event Updates & Calendars**: Student club workshops, cultural fest schedules, and hackathon registrations.
- [ ] **Achievement Badges**:
  - *Tech Lead* (received 10+ green flags from CSE/IT)
  - *Campus Icon* (achieved 90%+ green rating across 25+ votes)
  - *Admirer Magnet* (received 10+ secret lover tokens)
- [ ] **Interest-based Swipe Discovery**: Card swipe mechanic to find study partners and hackathon teammates based on mutual skill tags.

---

## 🌐 Phase 3: Social Expansion

- [ ] **24-Hour Ephemeral Stories**: Text and audio snippet updates from verified students.
- [ ] **Campus Clubs & Communities**: Dedicated channels for AEC Robotics Club, GDSC, Music Club, Sports Teams.
- [ ] **Project Partner Finder**: Structured search tool for final-year engineering projects with role matching.
- [ ] **Campus Wrapped**: End-of-semester personalized infographic summarizing votes given, received, and top moments.

---

## 🚀 Phase 4: Multi-Campus Growth

- [ ] **Inter-College Architecture**: Expansion to neighboring engineering institutes (Jadavpur, KGEC, HIT).
- [ ] **College-Specific Scopes**: Subdomain or tenant routing (`aec.campusloop.in`, etc.).
- [ ] **Inter-College Leaderboards & Hackathon Challenges**: Cross-campus engineering competitions.
- [ ] **Campus Ambassador Delegation**: Trusted senior students empowered to generate batch-specific invitation links.
