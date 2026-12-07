# ABA Villa Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Public Read Scope**: Guests browsing the QR menu without signing in may only read `menuItems` documents where `isPublic == true` and `venueSettings/general` where `isPublic == true`.
2. **Admin-Only Writes**: All create, update, and delete operations on `menuItems`, `venueSettings`, and `admins` strictly require a verified Firebase Auth user (`email_verified == true`) who is either the bootstrapped primary owner (`eribab213@gmail.com`) or listed in `/admins/{uid}`.
3. **Strict Schema & Bounds**: Every `menuItems` document must conform to exact allowed keys (`name`, `category`, `regularPrice`, `vipPrice`, `isStartingPrice`, `available`, `featured`, `sortOrder`, `isPublic`, `createdAt`, `updatedAt`), bounded string lengths (`name <= 80`), allowlisted category enum, non-negative finite Naira prices (`0 <= price <= 50000000`), and server timestamps (`request.time`).
4. **Immutability**: `createdAt` on `menuItems` and `admins` is immutable after creation (`incoming().createdAt == existing().createdAt`).
5. **PII Isolation**: The `admins` collection (which stores staff email addresses) is never readable by unauthenticated guests or non-admin users.
6. **ID Poisoning Prevention**: Every document ID on single-doc operations (`get`, `create`, `update`, `delete`) must satisfy `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, length `<= 128`).

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)

1. **Unauthenticated Price Tampering**: Anonymous user attempts `update` on `/menuItems/martell` setting `regularPrice: 100`.
2. **Non-Admin Authenticated Create**: Signed-in guest (`guest@example.com`) attempts `create` on `/menuItems/free-drink`.
3. **Email Spoofing (Unverified Email)**: User with `email: "eribab213@gmail.com"` and `email_verified: false` attempts `update` on `/menuItems/jollof-rice`.
4. **Shadow Field Injection on Create**: Admin attempts `create` on `/menuItems/suya` with extra field `discountCode: "FREE"`.
5. **Shadow Field Injection on Update**: Admin attempts `update` on `/menuItems/suya` adding `ghostFlag: true`.
6. **Negative Price Value Poisoning**: Admin attempts `update` setting `vipPrice: -5000`.
7. **Oversized String DoS**: Admin attempts `create` with a 500-character `name` string exceeding `maxLength: 80`.
8. **Invalid Category Injection**: Admin attempts `create` with `category: "unknown-category"`.
9. **Client-Spoofed Timestamp**: Admin attempts `create` with a client-side `createdAt` timestamp not equal to `request.time`.
10. **Immutable Field Overwrite**: Admin attempts `update` altering `createdAt` on an existing `menuItems` document.
11. **Path ID Poisoning**: Admin attempts `create` at `/menuItems/bad$id..with spaces` violating `isValidId()`.
12. **PII Leak Attempt**: Signed-in non-admin user attempts `get` or `list` on `/admins/{adminId}` to harvest staff email addresses.
