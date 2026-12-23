# Security Specification — IronLog Fitness Tracker

## 1. Data Invariants
1. Every document under `/users/{userId}/...` belongs strictly to `userId` and its `ownerId` field MUST equal `request.auth.uid` on create and remain immutable on update.
2. Only authenticated users with `request.auth.token.email_verified == true` may read or write their own fitness data.
3. No unauthenticated or cross-user reads/lists/writes are permitted anywhere.
4. All document IDs (`userId`, `profileId`, `dateId`, `scheduleId`, `weekId`) are validated with `isValidId()`. Date IDs (`dateId`, `weekId`) must also match `^\d{4}-\d{2}-\d{2}$`.
5. All string fields enforce explicit `.size()` bounds. All list fields enforce explicit `.size() <= MAX` bounds and first-element type validation when non-empty.
6. All `createdAt` timestamps equal `request.time` on create and remain immutable on update. All `updatedAt` timestamps equal `request.time` on create and update.
7. Partial updates use explicit `affectedKeys().hasOnly(...)` allowlists combined with the full entity validation helper.

## 2. The "Dirty Dozen" Attack Payloads
1. **Cross-user profile read**: User B attempts `GET /users/userA/profile/main` -> DENIED.
2. **Owner spoofing on create**: User A creates `/users/userA/dailyLogs/2026-12-22` with `ownerId: "userB"` -> DENIED.
3. **Owner mutation on update**: User A updates `dailyLogs/2026-12-22` changing `ownerId` to `"userB"` -> DENIED.
4. **Shadow field injection**: User A adds `isAdmin: true` to `profile/main` -> DENIED by `hasOnly`.
5. **Unverified email write**: Token with `email_verified: false` writes `dailyLogs/2026-12-22` -> DENIED.
6. **Blanket list query**: User B runs `list` on `/users/userA/dailyLogs` -> DENIED.
7. **ID poisoning**: User A writes to `/users/userA/dailyLogs/` with a 200-char or invalid ID `../evil` -> DENIED by `isValidId` and date regex.
8. **Array overflow / DoW**: User A submits `exercises` array with 100 items -> DENIED by `size() <= 25`.
9. **String overflow / DoW**: User A submits `coachNotes` with 10,000 chars -> DENIED by `size() <= 4000`.
10. **Forged client timestamp**: User A sets `createdAt` to a past timestamp instead of `serverTimestamp()` -> DENIED by `== request.time`.
11. **Value poisoning**: User A updates `weightKg` to a string `"heavy"` or negative `-10` -> DENIED by type and range checks.
12. **Immutable timestamp rewrite**: User A modifies `createdAt` on an existing `reports/2026-12-20` -> DENIED.

## 3. Red Team Audit Summary
- **Identity Spoofing**: Blocked (`isOwner(userId)` + `ownerId == request.auth.uid` + immutability).
- **State Shortcutting / Shadow Updates**: Blocked (`keys().hasAll` + `keys().hasOnly` + `affectedKeys().hasOnly`).
- **Resource Poisoning**: Blocked (`isValidId`, `.size()` caps on every string/list, numeric ranges).
- **Email Spoofing**: Blocked (`request.auth.token.email_verified == true`).
- **PII Leakage**: Blocked (user profile contains no public route; strictly owner-only).
- **Query Trust**: Blocked (all `allow list` rules check `isOwner(userId) && resource.data.ownerId == request.auth.uid`).
