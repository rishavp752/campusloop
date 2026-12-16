# CAMPUSLOOP — Security & Privacy Architecture

This document outlines the threat model, authentication mechanisms, cryptographic protections, and data minimization practices implemented in CAMPUSLOOP.

---

## 1. Authentication & Credential Storage

### No Third-Party Tracking
CAMPUSLOOP does not rely on OAuth providers (Google, Facebook, Apple) or telecom SMS OTP gateways. Students authenticate using platform-specific credentials.

### Password Hashing
- **Algorithm**: Node.js `crypto.scrypt`
- **Salt**: 16 cryptographically secure random bytes generated via `crypto.randomBytes(16)` per user.
- **Key Length**: 64 bytes.
- **Storage Format**: `salt:derivedKeyHex`
- **Verification**: Timing-safe equality check (`crypto.timingSafeEqual`) to mitigate side-channel timing attacks.

### One-Time Master Recovery Keys
- Format: `LOOP-XXXX-XXXX-XXXX-XXXX` (16 uppercase characters from a high-clarity alphanumeric alphabet excluding confusing glyphs `0`, `1`, `O`, `I`).
- Displayed **exactly once** during registration with explicit copy, file download, and confirmation checkboxes.
- **Storage**: The database never stores raw recovery keys. Only the SHA-256 hash `crypto.createHash('sha256').update(normalizedKey).digest('hex')` is stored.
- **Password Reset**: When resetting a password via `/recover`, the submitted key's SHA-256 hash is checked against the database. On match, all existing session tokens are deleted to prevent session hijacking.

---

## 2. Session Management

- **Session Tokens**: 32 cryptographically secure random bytes (64 hex characters).
- **Session Hashing**: Sessions are stored in the database hashed with SHA-256 (`sessionToken: hashedToken`).
- **Cookies**:
  - `HttpOnly`: true (JavaScript cannot read tokens; prevents XSS session theft).
  - `SameSite`: "Lax" (prevents CSRF exploits during cross-site requests).
  - `Path`: "/"
  - `Max-Age`: 30 days.
  - `Secure`: true in production.

---

## 3. Anonymity & Moderation Balance

### Safe Anonymity
- Normal students and public visitors browsing `/anonymous` never receive author IDs or usernames.
- API route handlers sanitize JSON responses to return:
  ```json
  "author": {
    "isAnonymous": true,
    "label": "Anonymous Student",
    "badge": "AEC Student"
  }
  ```

### Anti-Abuse Attribution
- Completely unmoderated anonymity leads to harassment and doxxing. Therefore, author IDs are preserved in internal database tables.
- In the event of threats or malicious harassment reported by students, authorized administrators can inspect the reported post and issue account suspensions.
- All administrative moderation actions are permanently logged in `ModerationAuditLog`.

---

## 4. Invitation Code Security

- Codes are generated using 8 high-entropy random characters prefixed with college tags (`AEC-XXXX-XXXX`).
- Each code is marked `isUsed = true` and linked to the registered user in an atomic database transaction.
- Codes cannot be guessed or re-used.

---

## 5. Input Validation & Anti-Spam

- Usernames: strictly validated against `/^[a-z0-9_]{3,20}$/`.
- Passwords: min 8 characters required.
- Posts: capped at 2,000 characters.
- Polls: restricted to 2–4 options with length checks.
- Direct messages: restricted to accepted mutual connections only. Unconnected or blocked users cannot insert messages into conversation threads.
