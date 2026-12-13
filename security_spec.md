# Security Specification — My AI Girlfriend

## 1. Data Invariants
1. Every document under `/users/{userId}` and its subcollections (`private`, `memories`, `threads`, `messages`, `assistantItems`, `appProjects`) belongs exclusively to the authenticated user whose `request.auth.uid == userId`.
2. No unauthenticated user may read or write any document.
3. No authenticated user may read, list, create, update, or delete another user's profile, PII, memories, threads, messages, assistant items, or app builder projects.
4. `uid` / `userId` and `createdAt` are immutable after document creation.
5. `createdAt` and `updatedAt` must strictly equal `request.time` (server timestamps).
6. All strings are strictly bounded in `.size()`, all numeric personality sliders are bounded `[0, 100]`, and all enum fields are restricted to explicit allowlists.
7. Updates use action-specific `affectedKeys().hasOnly(...)` allowlists so shadow/ghost fields are always rejected.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Profile Read**: Anonymous request reads `/users/userA` -> `PERMISSION_DENIED`.
2. **Cross-User PII Leak**: `userB` attempts `get` on `/users/userA/private/contact` -> `PERMISSION_DENIED`.
3. **Cross-User Memory List**: `userB` lists `/users/userA/memories` -> `PERMISSION_DENIED`.
4. **Identity Spoofing on Create**: `userB` creates `/users/userB/memories/m1` with `userId: "userA"` -> `PERMISSION_DENIED`.
5. **Shadow Field Injection**: `userA` creates `/users/userA` with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
6. **Ghost Field on Update**: `userA` updates `/users/userA` with `affectedKeys` including `subscriptionBypass: true` -> `PERMISSION_DENIED`.
7. **Immortal Field Tampering**: `userA` updates `/users/userA/memories/m1` changing `createdAt` -> `PERMISSION_DENIED`.
8. **Client Timestamp Forgery**: `userA` creates `/users/userA/messages/msg1` with a past client timestamp instead of `request.time` -> `PERMISSION_DENIED`.
9. **ID Poisoning**: `userA` creates `/users/userA/memories/<1.5KB junk id>` -> `PERMISSION_DENIED`.
10. **Payload Exhaustion**: `userA` writes a 20KB string into `ChatMessage.text` -> `PERMISSION_DENIED`.
11. **Out-of-Range Personality Slider**: `userA` updates `warmth: 999` -> `PERMISSION_DENIED`.
12. **Subcollection Orphan Without Parent Profile**: `userA` creates a memory without first having a valid `/users/userA` parent profile -> `PERMISSION_DENIED`.
