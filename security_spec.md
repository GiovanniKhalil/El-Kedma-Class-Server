# Firestore Security Specification & Adversarial Test Plan

## 1. Data Invariants
1. **Default-Deny Baseline**: Every path not explicitly matched is denied (`allow read, write: if false`).
2. **Verified Identity**: All authenticated operations require `request.auth != null && request.auth.token.email_verified == true`.
3. **Strict PII Isolation & Ownership**: Collections holding personal info (`students`, `servants`, `accounts`, `changeRequests`, `servantLogs`, `admins`) forbid blanket `isSignedIn()` reads. Only a verified admin or the verified document owner (`resource.data.ownerUid == request.auth.uid`) may read or list documents.
4. **No Plaintext Credentials**: The `accounts` collection stores SHA-256 `passwordHash` digests (`size >= 32 && size <= 200`), never plaintext passwords.
5. **Immutable Audit & Ownership Fields**: `ownerUid` and `createdAt` cannot be modified after document creation; `createdAt` must equal `request.time` on create and `updatedAt` must equal `request.time` on both create and update.
6. **Terminal State Locking**: In `changeRequests`, once `status` transitions to `'approved'` or `'rejected'`, non-admin users cannot modify the request.
7. **Anti-Update-Gap & Shadow Field Guard**: Every `create` validates exact required and allowed keys via `hasAll` + `hasOnly` and every `update` validates `affectedKeys().hasOnly(...)` AND calls `isValid[Entity](incoming())`.
8. **Path ID Poisoning & Resource Exhaustion Guard**: Single-doc path IDs must match `^[a-zA-Z0-9_\\-]+$` with length <= 128. Every string has `.size()` bounds and arrays are bounded (`size() <= 100`).
9. **Role-Based Member Access (/members)**: Only admins may create/update/delete `/members/{uid}` role bindings; verified servants and students can only read/mutate documents scoped strictly to their verified role and `linkedEntityId` without self-assigning privileges.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)

1. **Unauthenticated Read/Write**: Read `/students/std-1` with `auth = null`.
2. **Unverified Email Spoof**: Write `/students/std-x` with `{ email: 'giovanni.khalil.12@gmail.com', email_verified: false }`.
3. **Self-Assigned Admin Escalation**: Non-admin authenticated user creates `/admins/attacker_uid` with `{ uid: 'attacker_uid', ... }`.
4. **Shadow Field Injection ("Ghost Field")**: Create `/students/std-99` with valid keys plus `isVerified: true` or `extraAdminFlag: true`.
5. **Plaintext Password / Oversized Account Secret**: Create `/accounts/acc-99` with `passwordHash: "12345"` (< 32 chars) or ghost field `password: "secret"`.
6. **Identity Spoofing on Create**: Verified non-admin user (`uid: userA`) creates `/students/std-55` setting `ownerUid: "userB"`.
7. **Owner Reassignment on Update**: Update `/students/std-1` changing `ownerUid` from `"userA"` to `"userB"`.
8. **Timestamp Forgery**: Create `/announcements/ann-9` with client-forged `createdAt: new Date('2020-01-01')` instead of `request.time`.
9. **Terminal State Bypass**: Non-admin user updates `/changeRequests/req-2` whose existing `status` is `'approved'` back to `'pending'`.
10. **Path ID Poisoning / Resource Poisoning**: Create `/students/invalid..id$$123` or 2KB name string (`name.size() > 120`).
11. **Blanket List Query Scraping**: Verified non-admin user runs `list` query on `/students` without `where('ownerUid', '==', auth.uid)` filter.
12. **PII Cross-Owner Read**: Verified non-admin user (`uid: userB`) executes `get` on `/accounts/acc-1` belonging to `ownerUid: "userA"`.
