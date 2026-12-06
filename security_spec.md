# Security Specification — Tom Riddle's Diary

## 1. Data Invariants
1. Every document under `/users/{userId}` and its subcollections (`settings`, `entries`, `memories`, `summaries`) is strictly owned by `userId == request.auth.uid` with `request.auth.token.email_verified == true`.
2. PII (`email`, `displayName`, `photoURL`) resides exclusively in `/users/{userId}` and is readable/writable only by the owner.
3. All document IDs (`userId`, `settingId`, `entryId`, `memoryId`, `summaryId`) must match `^[a-zA-Z0-9_\-]+$` and be `<= 128` characters.
4. `ownerId` / `uid` and `createdAt` are immutable after creation.
5. `createdAt` and `updatedAt` are strictly enforced to equal `request.time`.
6. Every string field has a strict upper `.size()` bound; every array (`embedding`, `topics`) is strictly bounded in size and first-element type checked.
7. Ghost/shadow fields are rejected via `keys().hasAll(...) && keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read of `/users/userA/entries/entry1`.
2. Verified User B attempting `get` or `list` on `/users/userA/entries`.
3. Verified User A attempting to create `/users/userA/entries/entry1` with `ownerId: "userB"` (Identity Spoofing).
4. Verified User A attempting to create `/users/userA/entries/entry1` with an extra shadow field `isAdmin: true` (Shadow Update).
5. Unverified email token (`email_verified: false`) attempting write to `/users/userA`.
6. Verified User A attempting `create` with a 200KB `content` field exceeding `maxLength: 20000` (Resource Poisoning).
7. Verified User A attempting `create` with invalid document ID `../../admin` (ID Poisoning).
8. Verified User A attempting `update` on `/users/userA/entries/entry1` modifying `createdAt` or `ownerId` (Immortal Field Violation).
9. Verified User A attempting `create` with client-forged `createdAt` timestamp `!= request.time` (Temporal Integrity Violation).
10. Verified User A attempting `create` on `/users/userA/memories/m1` with `embedding` array of 500 elements (`> 256` limit).
11. Verified User A attempting `create` on `/users/userA/entries/e1` with `author: "system"` (invalid enum).
12. Verified User A attempting `update` on `/users/userA/settings/preferences` with `affectedKeys` containing an unlisted key `role`, or `hogwartsHouse` set to an invalid value outside the 5 allowed house strings, or `wandPerk` exceeding 500 characters.
